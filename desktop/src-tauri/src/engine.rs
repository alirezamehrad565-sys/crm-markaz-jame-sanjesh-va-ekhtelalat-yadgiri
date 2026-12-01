
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use crate::deploy_plan::sha256_hex;
use crate::engine_watchdog::{next_action, now_ms, RestartRecord, WatchdogAction, WatchdogEvent};

const DEFAULT_PORT: u16 = 8787;

const DEFAULT_BIND: &str = "0.0.0.0";

const DEFAULT_GAMES_PORT: u16 = 8788;

const SUPERVISE_POLL_MS: u64 = 500;

const RESTART_HEALTH_TIMEOUT: Duration = Duration::from_secs(30);

const GAMES_DEGRADED_ROUNDS: u32 = 3;

const GAMES_RESTART_ROUNDS: u32 = 6;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const RUNTIME_POLL_EVERY: u32 = 10;

const ENGINE_LOG_ROTATE_BYTES: u64 = 10 * 1024 * 1024;

pub type EngineEventSink = Arc<dyn Fn(WatchdogEvent) + Send + Sync>;

#[derive(Clone)]
pub struct EngineLaunch {
    pub node: PathBuf,
    pub server_js: PathBuf,
    pub data_dir: PathBuf,
    pub main_bundle: PathBuf,
    pub games_bundle: PathBuf,
    pub public_dir: PathBuf,
}

pub struct LocalEngine {
    pub port: u16,
    stop: Arc<AtomicBool>,
    child_slot: Arc<Mutex<Option<EngineChild>>>,
}

pub fn find_node_binary() -> Result<PathBuf, String> {
    if let Ok(from_env) = std::env::var("CENTER_NODE_BIN") {
        let p = PathBuf::from(from_env);
        if p.is_file() {
            return Ok(p);
        }
    }
    let exe_name = if cfg!(windows) { "node.exe" } else { "node" };
    if let Some(exe_dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.to_path_buf())) {
        let mut candidates = vec![exe_dir.join(exe_name), exe_dir.join("binaries").join(exe_name)];
        if let Ok(entries) = std::fs::read_dir(exe_dir.join("binaries")) {
            for entry in entries.flatten() {
                let name = entry.file_name();
                if name.to_string_lossy().starts_with("node") {
                    candidates.push(entry.path());
                }
            }
        }
        for c in &candidates {
            if c.is_file() {
                return Ok(c.clone());
            }
        }
    }
    if std::env::var("CENTER_ENGINE_REPO").is_ok() {
        return Ok(PathBuf::from(exe_name));
    }
    Err("سایدکار node.exe کنار برنامه یافت نشد — نصب رانتایم ناقص است؛ نصاب را دوباره اجرا کنید و اگر تکرار شد «پیام به سازنده» را بزنید.".to_string())
}

pub fn free_port() -> u16 {
    if TcpListener::bind(("127.0.0.1", DEFAULT_PORT)).is_ok() {
        return DEFAULT_PORT;
    }
    TcpListener::bind(("127.0.0.1", 0))
        .and_then(|l| l.local_addr())
        .map(|a| a.port())
        .unwrap_or(DEFAULT_PORT)
}

fn health_once(port: u16) -> bool {
    let Ok(mut stream) = TcpStream::connect(("127.0.0.1", port)) else {
        return false;
    };
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok().unwrap_or(());
    let req = format!("GET /health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut head = [0u8; 256];
    let n = stream.read(&mut head).unwrap_or(0);
    let head = String::from_utf8_lossy(&head[..n]);
    head.starts_with("HTTP/1.1 200") || head.starts_with("HTTP/1.0 200")
}

fn restart_scheduled_once(port: u16) -> bool {
    let Ok(mut stream) = TcpStream::connect(("127.0.0.1", port)) else {
        return false;
    };
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok().unwrap_or(());
    let req = format!("GET /api/system/restart-status HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut buf = [0u8; 1024];
    let n = stream.read(&mut buf).unwrap_or(0);
    let text = String::from_utf8_lossy(&buf[..n]);
    text.contains("\"scheduled\":true")
}

pub fn engine_capabilities_version(port: u16) -> Option<String> {
    let Ok(mut stream) = TcpStream::connect(("127.0.0.1", port)) else {
        return None;
    };
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok().unwrap_or(());
    let req = format!("GET /api/engine/capabilities HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(req.as_bytes()).is_err() {
        return None;
    }
    let mut raw = Vec::new();
    let _ = stream.read_to_end(&mut raw);
    let text = String::from_utf8_lossy(&raw);
    let mut parts = text.splitn(2, "\r\n\r\n");
    let head = parts.next().unwrap_or("");
    let body_raw = parts.next().unwrap_or("");
    let body = if head.to_ascii_lowercase().contains("transfer-encoding: chunked") {
        let mut data = String::new();
        for line in body_raw.split("\r\n") {
            if u32::from_str_radix(line.trim(), 16).is_ok() {
                continue;
            }
            data.push_str(line);
        }
        data
    } else {
        body_raw.to_string()
    };
    let v: serde_json::Value = serde_json::from_str(body.trim()).ok()?;
    v.get("version").and_then(|x| x.as_str()).map(|s| s.to_string())
}

fn wait_engine_config(data_dir: &Path, timeout: Duration) -> Option<(u16, u16)> {
    let path = data_dir.join("engine-config.json");
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if let Ok(text) = std::fs::read_to_string(&path) {
            if let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) {
                let port = v.get("port").and_then(|p| p.as_u64()).map(|p| p as u16);
                let games = v.get("gamesPort").and_then(|p| p.as_u64()).map(|p| p as u16);
                if let (Some(port), Some(games)) = (port, games) {
                    return Some((port, games));
                }
            }
        }
        std::thread::sleep(Duration::from_millis(SUPERVISE_POLL_MS));
    }
    None
}

fn rotate_engine_log(data_dir: &Path, max_bytes: u64) -> Result<(), String> {
    if !data_dir.is_dir() {
        return Ok(());
    }
    let log_path = data_dir.join("engine.log");
    if !log_path.exists() {
        return Ok(());
    }
    let size = std::fs::metadata(&log_path)
        .map_err(|e| format!("خواندن حجم engine.log برای چرخش ناموفق بود: {e}"))?
        .len();
    if size <= max_bytes {
        return Ok(());
    }
    let rotated_path = data_dir.join("engine.log.1");
    if rotated_path.exists() {
        std::fs::remove_file(&rotated_path)
            .map_err(|e| format!("حذف بایگانی قدیمی engine.log.1 برای چرخش ناموفق بود: {e}"))?;
    }
    std::fs::rename(&log_path, &rotated_path).map_err(|e| {
        format!("چرخش engine.log به engine.log.1 ناموفق بود (شاید فایل باز است یا دسترسی نیست): {e}")
    })?;
    Ok(())
}

struct EngineChild {
    child: Child,
    #[cfg(windows)]
    _job: Option<crate::job_object::JobGuard>,
}

impl EngineChild {
    fn try_wait(&mut self) -> std::io::Result<Option<std::process::ExitStatus>> {
        self.child.try_wait()
    }
    #[cfg(windows)]
    fn spawn(child: Child) -> Self {
        let _job = job_guard_for(&child);
        Self { child, _job }
    }
    #[cfg(not(windows))]
    fn spawn(child: Child) -> Self {
        Self { child }
    }
    #[cfg(windows)]
    fn close_job(&mut self) {
        self._job = None;
    }
    #[cfg(not(windows))]
    fn close_job(&mut self) {}
}

#[cfg(windows)]
fn job_guard_for(child: &Child) -> Option<crate::job_object::JobGuard> {
    use std::os::windows::io::AsRawHandle;
    let handle = Ok(child.as_raw_handle());
    match crate::job_object::JobGuard::assign(handle) {
        Ok(g) => Some(g),
        Err(e) => {
            eprintln!("[desktop] انتساب موتور به Job Object ناموفق بود ({e}) — پاک‌سازی یتیم فقط با kill عادی می‌ماند");
            None
        }
    }
}

fn spawn_engine(plan: &EngineLaunch) -> Result<EngineChild, String> {
    rotate_engine_log(&plan.data_dir, ENGINE_LOG_ROTATE_BYTES)?;
    let engine_dir = plan
        .server_js
        .parent()
        .map(|p| p.to_path_buf())
        .ok_or_else(|| "مسیر باندل موتور فاقد پوشهٔ والد است".to_string())?;
    let main_arg = plan
        .server_js
        .file_name()
        .map(|f| f.to_os_string())
        .ok_or_else(|| "نام فایل باندل موتور نامعتبر است".to_string())?;

    let mut cmd = Command::new(&plan.node);
    cmd.arg(&main_arg)
        .arg("--engine")
        .arg("adapter")
        .arg("--data-dir")
        .arg(&plan.data_dir)
        .arg("--port")
        .arg(DEFAULT_PORT.to_string())
        .arg("--bind")
        .arg(DEFAULT_BIND)
        .arg("--games-port")
        .arg(DEFAULT_GAMES_PORT.to_string())
        .arg("--main-bundle")
        .arg(&plan.main_bundle)
        .arg("--games-bundle")
        .arg(&plan.games_bundle)
        .arg("--public-dir")
        .arg(&plan.public_dir)
        .stdout(Stdio::null())
        .current_dir(&engine_dir);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    match std::fs::File::options()
        .create(true)
        .append(true)
        .open(plan.data_dir.join("engine.log"))
    {
        Ok(f) => {
            cmd.stderr(Stdio::from(f));
        }
        Err(_) => {
            cmd.stderr(Stdio::null());
        }
    }
    if let Ok(mut f) = std::fs::File::options()
        .create(true)
        .append(true)
        .open(plan.data_dir.join("engine.log"))
    {
        let _ = writeln!(
            f,
            "[desktop] spawn cwd={} cmd={} {} --engine adapter --data-dir {} --port {} --games-port {} --main-bundle {} --games-bundle {} --public-dir {}",
            engine_dir.display(),
            plan.node.display(),
            main_arg.to_string_lossy(),
            plan.data_dir.display(),
            DEFAULT_PORT,
            DEFAULT_GAMES_PORT,
            plan.main_bundle.display(),
            plan.games_bundle.display(),
            plan.public_dir.display(),
        );
    }
    cmd.spawn()
        .map(EngineChild::spawn)
        .map_err(|e| format!("spawn موتور محلی ناموفق: {e}"))
}

fn verify_runtime_integrity(launch: &EngineLaunch) -> Result<(), String> {
    let engine_dir = launch
        .server_js
        .parent()
        .ok_or_else(|| "مسیر باندل موتور فاقد پوشهٔ والد است".to_string())?;
    let manifest_path = engine_dir.join("engine-runtime-manifest.json");
    if !manifest_path.is_file() {
        return Ok(());
    }
    let manifest: serde_json::Value = serde_json::from_str(
        &std::fs::read_to_string(&manifest_path)
            .map_err(|e| format!("خواندن manifest نصاب ناموفق بود: {e}"))?,
    )
    .map_err(|e| format!("manifest نصاب پارس نشد — نصاب را دوباره اجرا کنید (Repair): {e}"))?;
    let expected = |section: &str, field: &str| -> Result<String, String> {
        manifest
            .get(section)
            .and_then(|s| s.get(field))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .ok_or_else(|| {
                format!("فیلد «{section}.{field}» در manifest نصاب نیست — نصاب را دوباره اجرا کنید (Repair).")
            })
    };
    for (file, label, section, field) in [
        (&launch.server_js, "باندل موتور (engine-server.js)", "engineServer", "sha256"),
        (&launch.main_bundle, "باندل ورکر اصلی (bundles/worker.js)", "bundles", "mainSha256"),
        (&launch.games_bundle, "باندل ورکر بازی‌ها (bundles/games.js)", "bundles", "gamesSha256"),
    ] {
        let want = expected(section, field)?;
        let bytes = std::fs::read(file).map_err(|e| format!("خواندن «{label}» ناموفق بود: {e}"))?;
        if sha256_hex(&bytes) != want {
            return Err(format!(
                "هش «{label}» با manifest نصاب هم‌خوان نیست — نصب رانتایم ناقص یا خراب است؛ نصاب را دوباره اجرا کنید (Repair)."
            ));
        }
    }
    if let Some(want_ver) = manifest.get("nodeVersion").and_then(|v| v.as_str()) {
        let mut cmd = Command::new(&launch.node);
        cmd.arg("--version");
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
        let out = cmd
            .output()
            .map_err(|e| format!("اجرای سایدکار node برای وارسی نسخه ناموفق بود — نصاب را دوباره اجرا کنید (Repair): {e}"))?;
        if !out.status.success() {
            return Err(
                "سایدکار node پاسخ «--version» نداد — نصب رانتایم ناقص است؛ نصاب را دوباره اجرا کنید (Repair)."
                    .to_string(),
            );
        }
        let got = String::from_utf8_lossy(&out.stdout);
        let got = got.trim();
        let got = got.strip_prefix('v').unwrap_or(got);
        if got != want_ver {
            return Err(format!(
                "نسخهٔ سایدکار node ({got}) با نسخهٔ ثبت‌شده در manifest نصاب ({want_ver}) هم‌خوان نیست — نصاب را دوباره اجرا کنید (Repair)."
            ));
        }
    }
    if let Some(want_app) = manifest.get("appVersion").and_then(|v| v.as_str()) {
        let this_app = env!("CARGO_PKG_VERSION");
        if want_app != this_app {
            return Err(format!(
                "نسخهٔ رانتایم موتور ({want_app}) با نسخهٔ برنامهٔ نمایش ({this_app}) هم‌خوان نیست — نصب ارتقا ناقص مانده است؛ نصاب را دوباره اجرا کنید (Repair). دیتای شما دست‌نخورده است."
            ));
        }
    }
    Ok(())
}

impl LocalEngine {
    pub fn start(launch: EngineLaunch, on_event: EngineEventSink) -> Result<Self, String> {
        let mut errs: Vec<String> = Vec::new();
        if !launch.server_js.is_file() {
            errs.push(format!("باندل موتور (engine-server.js) یافت نشد: {}", launch.server_js.display()));
        }
        if !launch.main_bundle.is_file() {
            errs.push(format!("باندل ورکر اصلی یافت نشد: {}", launch.main_bundle.display()));
        }
        if !launch.games_bundle.is_file() {
            errs.push(format!("باندل ورکر بازی‌ها یافت نشد: {}", launch.games_bundle.display()));
        }
        if !launch.public_dir.join("index.html").is_file() {
            errs.push(format!("پوستهٔ کلاینت (public/index.html) یافت نشد: {}", launch.public_dir.display()));
        }
        if !errs.is_empty() {
            return Err(format!(
                "نصب رانتایم ناقص است — «تلاش دوباره» را بزنید و اگر تکرار شد، نصاب را دوباره اجرا کنید؛ جزئیات: {}",
                errs.join(" | ")
            ));
        }
        verify_runtime_integrity(&launch)?;
        std::fs::create_dir_all(&launch.data_dir).map_err(|e| format!("ساخت data dir: {e}"))?;
        let plan = launch;
        let child = spawn_engine(&plan)?;
        let stop = Arc::new(AtomicBool::new(false));
        let child_slot = Arc::new(Mutex::new(Some(child)));
        let Some((port, games_port)) = wait_engine_config(&plan.data_dir, RESTART_HEALTH_TIMEOUT) else {
            kill_child(&child_slot);
            return Err(format!(
                "موتور محلی ظرف {} ثانیه کانفیگ (engine-config.json) نداد — لاگ: dataDir/engine.log",
                RESTART_HEALTH_TIMEOUT.as_secs()
            ));
        };
        supervise(plan, port, games_port, Arc::clone(&stop), Arc::clone(&child_slot), on_event);
        Ok(Self { port, stop, child_slot })
    }

    pub fn wait_healthy(&self, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            if health_once(self.port) {
                return true;
            }
            std::thread::sleep(Duration::from_millis(500));
        }
        false
    }

    pub fn base_url(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }
}

fn supervise(
    plan: EngineLaunch,
    mut port: u16,
    mut games_port: u16,
    stop: Arc<AtomicBool>,
    child_slot: Arc<Mutex<Option<EngineChild>>>,
    on_event: EngineEventSink,
) {
    std::thread::spawn(move || {
        let mut history: Vec<RestartRecord> = Vec::new();
        let mut games_fails: u32 = 0;
        let mut games_degraded = false;
        let mut tick: u32 = 0;
        loop {
            if stop.load(Ordering::SeqCst) {
                return;
            }
            std::thread::sleep(Duration::from_millis(SUPERVISE_POLL_MS));
            tick += 1;
            if tick % RUNTIME_POLL_EVERY == 0 && !stop.load(Ordering::SeqCst) {
                if restart_scheduled_once(port) {
                    eprintln!("[desktop] ری‌استارت سامانه از پنل درخواست شد — خاموشی تمیز و بالا آوردن دوباره");
                    on_event(WatchdogEvent::Restarting { attempt: 0, delay_ms: 0 });
                    kill_child(&child_slot);
                    history.clear();
                    games_fails = 0;
                    games_degraded = false;
                    match spawn_engine(&plan) {
                        Ok(new_child) => {
                            if let Ok(mut guard) = child_slot.lock() {
                                *guard = Some(new_child);
                            }
                            let Some((new_port, new_games_port)) =
                                wait_engine_config(&plan.data_dir, RESTART_HEALTH_TIMEOUT)
                            else {
                                kill_child(&child_slot);
                                eprintln!("[desktop] پس از ری‌استارت پنل کانفیگ نیامد — تلاش دوبارهٔ نگهبان");
                                continue;
                            };
                            port = new_port;
                            games_port = new_games_port;
                            if wait_healthy_while(port, &stop, RESTART_HEALTH_TIMEOUT) {
                                on_event(WatchdogEvent::Restored);
                                eprintln!("[desktop] ری‌استارت پنل کامل شد — موتور دوباره روی پورت {port} آماده است");
                            }
                        }
                        Err(e) => {
                            eprintln!("[desktop] spawn دوبارهٔ موتور پس از ری‌استارت پنل ناموفق بود: {e}");
                        }
                    }
                    continue;
                }
                let main_ok = health_once(port);
                let games_ok = health_once(games_port);
                if games_ok {
                    if games_degraded {
                        eprintln!("[desktop] ورکر بازی‌ها بدون ری‌استارت دوباره سالم است — بازگشت به Ready");
                        on_event(WatchdogEvent::DegradedRecovered);
                    } else if games_fails > 0 {
                        eprintln!("[desktop] سرویس بازی‌ها دوباره سالم است — شمارش نگهبان از صفر");
                    }
                    games_fails = 0;
                    games_degraded = false;
                } else if main_ok {
                    games_fails += 1;
                    if games_fails == GAMES_DEGRADED_ROUNDS {
                        games_degraded = true;
                        eprintln!("[desktop] ورکر بازی‌ها {GAMES_DEGRADED_ROUNDS} دَور پیاپی پاسخ نداد — وضعیت Degraded (سرویس اصلی سالم است)");
                        on_event(WatchdogEvent::Degraded { fails: games_fails });
                    } else if games_fails >= GAMES_RESTART_ROUNDS {
                        eprintln!("[desktop] ورکر بازی‌ها پس از Degraded هم پاسخ نمی‌دهد — ری‌استارت یک‌بارهٔ کودک با همان مسیر موجود");
                        on_event(WatchdogEvent::Restarting { attempt: 1, delay_ms: 0 });
                        kill_child(&child_slot);
                        match spawn_engine(&plan) {
                            Ok(new_child) => {
                                if let Ok(mut guard) = child_slot.lock() {
                                    *guard = Some(new_child);
                                }
                                let Some((new_port, new_games_port)) =
                                    wait_engine_config(&plan.data_dir, RESTART_HEALTH_TIMEOUT)
                                else {
                                    kill_child(&child_slot);
                                    eprintln!("[desktop] پس از ری‌استارت بازی‌ها کانفیگ نیامد — تلاش دوبارهٔ نگهبان");
                                    continue;
                                };
                                port = new_port;
                                games_port = new_games_port;
                                if wait_healthy_while(port, &stop, RESTART_HEALTH_TIMEOUT) {
                                    on_event(WatchdogEvent::Restored);
                                    eprintln!("[desktop] ری‌استارت بازی‌ها کامل شد — موتور دوباره روی پورت {port} آماده است");
                                }
                            }
                            Err(e) => {
                                eprintln!("[desktop] spawn دوبارهٔ موتور برای بازی‌ها ناموفق بود: {e}");
                            }
                        }
                        games_fails = 0;
                        games_degraded = false;
                        continue;
                    }
                }
            }
            let exited = {
                let mut guard = match child_slot.lock() {
                    Ok(g) => g,
                    Err(_) => return,
                };
                match guard.as_mut() {
                    Some(c) => c.try_wait().ok().flatten(),
                    None => None,
                }
            };
            let Some(_status) = exited else { continue };
            if stop.load(Ordering::SeqCst) {
                return;
            }
            handle_unexpected_exit(&plan, port, &stop, &child_slot, &on_event, &mut history);
        }
    });
}

fn handle_unexpected_exit(
    plan: &EngineLaunch,
    port: u16,
    stop: &AtomicBool,
    child_slot: &Mutex<Option<EngineChild>>,
    on_event: &EngineEventSink,
    history: &mut Vec<RestartRecord>,
) {
    let exit_at = now_ms();
    let mut decision = next_action(history, now_ms(), exit_at);
    if let WatchdogAction::ResetWindow = decision {
        *history = Vec::new();
        eprintln!("[desktop] پنجرهٔ ۱۰ دقیقه‌ای نگهبان موتور گذشت — شمارش تلاش‌ها از صفر");
        decision = next_action(history, now_ms(), exit_at);
    }
    match decision {
        WatchdogAction::ResetWindow => {}
        WatchdogAction::Restart(delay_ms) => {
            let attempt = history.len() as u32 + 1;
            eprintln!("[desktop] موتور ناگهانی بسته شد — راه‌اندازی دوباره تا {} ثانیه دیگر", delay_ms / 1000);
            on_event(WatchdogEvent::Restarting { attempt, delay_ms });
            if !sleep_interruptible(Duration::from_millis(delay_ms), stop) {
                return;
            }
            match spawn_engine(plan) {
                Ok(new_child) => {
                    if let Ok(mut guard) = child_slot.lock() {
                        *guard = Some(new_child);
                    }
                    let new_port = wait_engine_config(&plan.data_dir, RESTART_HEALTH_TIMEOUT)
                        .map(|(p, _)| p)
                        .unwrap_or(port);
                    if wait_healthy_while(new_port, stop, RESTART_HEALTH_TIMEOUT) {
                        *history = Vec::new();
                        eprintln!("[desktop] موتور پس از ری‌استارت دوباره روی پورت {new_port} آماده است");
                        on_event(WatchdogEvent::Restored);
                    } else if stop.load(Ordering::SeqCst) {
                        return;
                    } else {
                        kill_child(child_slot);
                        history.push(RestartRecord { exit_at_ms: now_ms(), delay_ms });
                        eprintln!("[desktop] موتور پس از ری‌استارت ظرف ۳۰ ثانیه سالم نشد — تلاش {attempt} ثبت شد");
                    }
                }
                Err(e) => {
                    history.push(RestartRecord { exit_at_ms: now_ms(), delay_ms });
                    eprintln!("[desktop] spawn دوبارهٔ موتور ناموفق بود — تلاش {attempt} ثبت شد: {e}");
                }
            }
        }
        WatchdogAction::GiveUp => {
            let attempts = history.len() as u32;
            eprintln!("[desktop] نگهبان موتور تسلیم شد — {attempts} تلاش در پنجرهٔ ۱۰ دقیقه بی‌نتیجه بود؛ فقط «تلاش دوبارهٔ» دستی اثر می‌کند");
            on_event(WatchdogEvent::Down { attempts });
            while !stop.load(Ordering::SeqCst) {
                std::thread::sleep(Duration::from_millis(200));
            }
        }
    }
}

fn sleep_interruptible(total: Duration, stop: &AtomicBool) -> bool {
    let deadline = Instant::now() + total;
    while Instant::now() < deadline {
        if stop.load(Ordering::SeqCst) {
            return false;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    !stop.load(Ordering::SeqCst)
}

fn wait_healthy_while(port: u16, stop: &AtomicBool, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if stop.load(Ordering::SeqCst) {
            return false;
        }
        if health_once(port) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(500));
    }
    false
}

fn kill_child(child_slot: &Mutex<Option<EngineChild>>) {
    if let Ok(mut guard) = child_slot.lock() {
        if let Some(c) = guard.as_mut() {
            let _ = c.child.kill();
            let _ = c.child.wait();
            c.close_job();
        }
    }
}

impl Drop for LocalEngine {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        kill_child(&self.child_slot);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicU32;

    static TEST_DIR_SEQ: AtomicU32 = AtomicU32::new(0);

    fn temp_test_dir() -> PathBuf {
        let seq = TEST_DIR_SEQ.fetch_add(1, Ordering::SeqCst);
        let dir =
            std::env::temp_dir().join(format!("engine-rust-test-{}-{}", std::process::id(), seq));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("ساخت پوشهٔ موقت آزمون ناموفق بود");
        dir
    }

    fn cleanup_test_dir(dir: &Path) {
        let _ = std::fs::remove_dir_all(dir);
    }

    fn launch_with_dummy_runtime(dir: &Path) -> EngineLaunch {
        let server_js = dir.join("engine-server.js");
        let main_bundle = dir.join("worker.js");
        let games_bundle = dir.join("games.js");
        std::fs::write(&server_js, "// باندل موتور ساختگی برای آزمون\n").unwrap();
        std::fs::write(&main_bundle, "// باندل ورکر اصلی ساختگی\n").unwrap();
        std::fs::write(&games_bundle, "// باندل ورکر بازی‌ها ساختگی\n").unwrap();
        EngineLaunch {
            node: dir.join("node"),
            server_js,
            data_dir: dir.join("data"),
            main_bundle,
            games_bundle,
            public_dir: dir.join("public"),
        }
    }

    #[test]
    fn test_rotates_large_log() {
        let dir = temp_test_dir();
        let log_path = dir.join("engine.log");
        let body = "x".repeat(2048);
        std::fs::write(&log_path, &body).expect("نوشتن لاگ آزمون ناموفق بود");
        rotate_engine_log(&dir, 1024).expect("چرخش لاگ باید موفق باشد");
        assert!(!log_path.exists(), "engine.log پس از چرخش نباید سر جایش باشد");
        let rotated_path = dir.join("engine.log.1");
        let moved = std::fs::read(&rotated_path).expect("engine.log.1 پس از چرخش باید باشد");
        assert_eq!(
            moved.as_slice(),
            body.as_bytes(),
            "بایت‌های لاگ باید دست‌نخورده به بایگانی بروند"
        );
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_small_log_untouched() {
        let dir = temp_test_dir();
        let log_path = dir.join("engine.log");
        std::fs::write(&log_path, "short").expect("نوشتن لاگ آزمون ناموفق بود");
        rotate_engine_log(&dir, 1024).expect("چرخش نباید برای لاگ کوچک خطا بدهد");
        assert!(log_path.exists(), "لاگ کوچک باید سر جایش بماند");
        assert!(!dir.join("engine.log.1").exists(), "برای لاگ کوچک بایگانی نباید ساخته شود");
        let kept = std::fs::read(&log_path).expect("لاگ کوچک باید خوانا باشد");
        assert_eq!(kept.as_slice(), "short".as_bytes(), "محتوای لاگ کوچک نباید عوض شود");
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_second_rotation_replaces_previous_archive() {
        let dir = temp_test_dir();
        let log_path = dir.join("engine.log");
        let first_body = "old-first".repeat(200);
        std::fs::write(&log_path, &first_body).expect("نوشتن لاگ نخست ناموفق بود");
        rotate_engine_log(&dir, 1024).expect("چرخش نخست باید موفق باشد");
        let rotated_path = dir.join("engine.log.1");
        let first_archive = std::fs::read(&rotated_path).expect("بایگانی نخست باید باشد");
        assert_eq!(first_archive.as_slice(), first_body.as_bytes());
        let second_body = "second-log".repeat(300);
        std::fs::write(&log_path, &second_body).expect("نوشتن لاگ دوم ناموفق بود");
        rotate_engine_log(&dir, 1024).expect("چرخش دوم باید موفق باشد");
        assert!(!log_path.exists(), "لاگ تازه پس از چرخش دوم نباید سر جایش باشد");
        let second_archive = std::fs::read(&rotated_path).expect("بایگانی دوم باید باشد");
        assert_ne!(
            second_archive.as_slice(),
            first_archive.as_slice(),
            "بایگانی قبلی باید جایگزین شده باشد"
        );
        assert_eq!(second_archive.as_slice(), second_body.as_bytes());
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_ok_with_matching_manifest() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "engineServer": { "sha256": sha256_hex(&std::fs::read(&launch.server_js).unwrap()) },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
                "gamesSha256": sha256_hex(&std::fs::read(&launch.games_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let res = verify_runtime_integrity(&launch);
        assert!(res.is_ok(), "manifest سالم باید تأیید شود: {res:?}");
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_hash_mismatch_mentions_repair() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "engineServer": { "sha256": sha256_hex(b"not-the-real-server-bundle-bytes") },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
                "gamesSha256": sha256_hex(&std::fs::read(&launch.games_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let err = verify_runtime_integrity(&launch).expect_err("هش ناسازگار باید خطا بدهد");
        assert!(err.contains("Repair"), "پیام خطا باید به Repair هدایت کند: {err}");
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_without_manifest_is_ok() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let res = verify_runtime_integrity(&launch);
        assert!(res.is_ok(), "بدون manifest (حالت توسعه) باید بی‌خطا رد شود: {res:?}");
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_missing_field_names_section_and_field() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "engineServer": { "sha256": sha256_hex(&std::fs::read(&launch.server_js).unwrap()) },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let err = verify_runtime_integrity(&launch).expect_err("فیلد غایب باید خطا بدهد");
        assert!(
            err.contains("bundles.gamesSha256"),
            "خطا باید نام بخش/فیلد غایب را داشته باشد: {err}"
        );
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_appversion_matching_is_ok() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "appVersion": env!("CARGO_PKG_VERSION"),
            "engineServer": { "sha256": sha256_hex(&std::fs::read(&launch.server_js).unwrap()) },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
                "gamesSha256": sha256_hex(&std::fs::read(&launch.games_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let res = verify_runtime_integrity(&launch);
        assert!(res.is_ok(), "appVersion هم‌خوان باید بی‌خطا رد شود: {res:?}");
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_appversion_mismatch_mentions_repair() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "appVersion": "0.0.1-old-engine",
            "engineServer": { "sha256": sha256_hex(&std::fs::read(&launch.server_js).unwrap()) },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
                "gamesSha256": sha256_hex(&std::fs::read(&launch.games_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let err = verify_runtime_integrity(&launch).expect_err("appVersion ناهم‌خوان باید خطا بدهد");
        assert!(err.contains("Repair"), "پیام خطا باید به Repair هدایت کند: {err}");
        assert!(
            err.contains("دست‌نخورده"),
            "پیام باید آرامش «دیتای شما دست‌نخورده است» را داشته باشد: {err}"
        );
        cleanup_test_dir(&dir);
    }

    #[test]
    fn test_verify_integrity_without_appversion_is_ok() {
        let dir = temp_test_dir();
        let launch = launch_with_dummy_runtime(&dir);
        let manifest = serde_json::json!({
            "engineServer": { "sha256": sha256_hex(&std::fs::read(&launch.server_js).unwrap()) },
            "bundles": {
                "mainSha256": sha256_hex(&std::fs::read(&launch.main_bundle).unwrap()),
                "gamesSha256": sha256_hex(&std::fs::read(&launch.games_bundle).unwrap()),
            }
        })
        .to_string();
        std::fs::write(dir.join("engine-runtime-manifest.json"), manifest)
            .expect("نوشتن manifest آزمون ناموفق بود");
        let res = verify_runtime_integrity(&launch);
        assert!(res.is_ok(), "manifest کهنه (بدون appVersion) باید بی‌خطا رد شود: {res:?}");
        cleanup_test_dir(&dir);
    }
}

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, promises as fsPromises, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { createServer } from 'node:net';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildEngineConfig } from './config.mjs';
import { makeWebAssetsReader, startAdapterEngine } from './adapter/server.mjs';
import { REPO_ROOT, d1SqlitePath } from './engine-paths.mjs';
import { applyMigrations } from './apply-migrations.mjs';
import { ensureDbIntegrityOrRestore, takeSnapshot, writeAuditRow } from './db-snapshot.mjs';
import { pushHumanEventDb, drainQueueToLog, rotateFileIfNeeded } from './human-log.mjs';
import { nextAction as gamesNextAction, GAMES_FAIL_THRESHOLD, restartMessage } from './games-watchdog.mjs';

function applyLocalTriggersBestEffort(dbPath) {
  const file = path.join(REPO_ROOT, 'scripts', 'engine', 'local-triggers.sql');
  if (!existsSync(file)) {
    console.log('[engine] local-triggers.sql موجود نیست (باندل نصاب) — مُهر خودکار trigger خاموش؛ رفتار ابر');
    return;
  }
  let db = null;
  try {
    db = new DatabaseSync(dbPath);
    db.exec(readFileSync(file, 'utf8'));
    console.log('[engine] triggerهای فقط-میز اعمال شد (مُهر خودکار updated_at + تومب‌استون حذف در _sync_deleted)');
  } catch (err) {
    console.error(`[engine] هشدار: اعمال triggerهای فقط-میز ناموفق بود — بوت بدون trigger ادامه می‌یابد (هم‌گامی سالم می‌ماند؛ فقط مُهر خودکار ندارد): ${err?.message ?? err}`);
  } finally {
    try { db?.close(); } catch {}
  }
}

function resolveCentralPaths(opts) {
  const bundleDir = path.dirname(opts.mainBundle ?? path.join(REPO_ROOT, 'worker/bundle.js'));
  const centralDir = path.join(bundleDir, '..', 'central');
  const installWorker = path.join(centralDir, 'central-worker.js');
  const installSchema = path.join(centralDir, 'schema.sql');
  const installPublic = path.join(bundleDir, '..', 'public');
  if (existsSync(installWorker) && existsSync(installSchema)) {
    return {
      centralWorkerPath: installWorker,
      centralSchemaPath: installSchema,
      publicDir: existsSync(installPublic) ? installPublic : null,
    };
  }
  const devWorker = path.join(REPO_ROOT, 'worker', 'central-bundle.js');
  if (!existsSync(devWorker)) return { centralWorkerPath: null, centralSchemaPath: null, publicDir: null };
  try {
    const migDir = path.join(REPO_ROOT, 'migrations');
    const migFiles = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
    if (migFiles.length === 0) return { centralWorkerPath: null, centralSchemaPath: null, publicDir: null };
    let schema = `-- schema.sql — تجمیع ${migFiles.length} مایگریشن رسمی (ساخته‌شده در موتور محلی — فقط توسعه)\n`;
    schema += `-- مقصد: پایگاه markaz-central روی حساب کلادفلر کاربر — این فایل را دستی ویرایش نکنید.\n`;
    for (const f of migFiles) {
      schema += `\n-- ===== migration: ${f} =====\n` + readFileSync(path.join(migDir, f), 'utf8') + '\n';
    }
    const tmpSchema = path.join(tmpdir(), `markaz-central-schema-${process.pid}.sql`);
    writeFileSync(tmpSchema, schema, 'utf8');
    return {
      centralWorkerPath: devWorker,
      centralSchemaPath: tmpSchema,
      publicDir: opts.publicDir ?? path.join(REPO_ROOT, 'public'),
    };
  } catch (err) {
    console.error(`[engine] هشدار: دارایی‌های ساخت ورکر ابری حل نشد — CLOUD_PROVISION خاموش می‌ماند (بوت سالم ادامه می‌یابد): ${err?.message ?? err}`);
    return { centralWorkerPath: null, centralSchemaPath: null, publicDir: null };
  }
}

export function parseArgs(argv) {
  const out = { port: 8787, gamesPort: 8788, dataDir: path.join(REPO_ROOT, 'engine-data'), seed: false, engine: 'workerd', bind: '0.0.0.0' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--games-port') out.gamesPort = Number(argv[++i]);
    else if (a === '--data-dir') out.dataDir = path.resolve(argv[++i]);
    else if (a === '--bind') out.bind = String(argv[++i] ?? '').trim();
    else if (a === '--seed') out.seed = true;
    else if (a === '--engine') out.engine = argv[++i];
    else if (a === '--main-bundle') out.mainBundle = path.resolve(argv[++i]);
    else if (a === '--games-bundle') out.gamesBundle = path.resolve(argv[++i]);
    else if (a === '--public-dir') out.publicDir = path.resolve(argv[++i]);
    else if (a === '--help') out.help = true;
  }
  if (!/^[\w.:-]+$/.test(out.bind)) out.bind = '0.0.0.0';
  return out;
}


const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

function lanUrls(port) {
  try {
    return Object.values(networkInterfaces())
      .flat()
      .filter((n) => n && !n.internal && n.family === 'IPv4' && n.address)
      .map((n) => `http://${n.address}:${port}`);
  } catch {
    return [];
  }
}

const MIN_FREE_BYTES = 200 * 1024 * 1024;
const NIGHTLY_CHECKPOINT_MS = 24 * 60 * 60 * 1000;
const RESTART_MARKER_KEY = 'sys_restart_scheduled';
const GAMES_HEALTH_MIRROR_KEY = 'sys_games_health';
const SYNC_MIRROR_KEY = 'nodesync:status-mirror-v1';
const RUNTIME_POLL_MS = 5_000;

function freePort(host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, host, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function isPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, host, () => srv.close(() => resolve(true)));
  });
}

async function resolvePort(requested, service = '', host = '127.0.0.1') {
  if (await isPortFree(requested, host)) return requested;
  const alt = await freePort(host);
  const serviceName = service ? `سرویس ${service}` : 'سرویس';
  console.log(`[engine] پورت ${faNum(requested)} اشغال بود — ${serviceName} روی پورت ${faNum(alt)} راه افتاد`);
  return alt;
}

async function assertDiskFree(dataDir) {
  if (typeof fsPromises.statfs !== 'function') return;
  let stat;
  try {
    stat = await fsPromises.statfs(dataDir);
  } catch {
    return;
  }
  const freeBytes = Number(stat.bavail) * Number(stat.bsize);
  if (freeBytes >= MIN_FREE_BYTES) return;
  const freeMb = Math.floor(freeBytes / (1024 * 1024));
  console.error(`[engine] فضای دیسک کم است: فقط ${faNum(freeMb)} مگابایت آزاد — دست‌کم ۲۰۰ مگابایت آزاد کنید`);
  console.error(`[engine] پوشهٔ داده: ${dataDir}`);
  process.exit(1);
}

function openDbAndAssertIntegrity(dbPath) {
  let db;
  try {
    db = new DatabaseSync(dbPath);
  } catch {
    console.error('[engine] پایگاه داده اصلاً باز نشد — فایل آن‌قدر آسیب دیده که SQLite آن را نمی‌شناسد');
    console.error('[engine] برای ادامه، آخرین پشتیبان را بازگردانید و دوباره تلاش کنید');
    process.exit(1);
  }
  try {
    const row = db.prepare('PRAGMA quick_check').get();
    const status = row ? String(Object.values(row)[0]) : '';
    if (status !== 'ok') {
      console.error(`[engine] پایگاه داده بررسی یکپارچگی را نگذراند (وضعیت: ${status || 'بدون پاسخ'})`);
      console.error('[engine] فایل پایگاه داده سالم نیست — برای ادامه، آخرین پشتیبان را بازگردانید و دوباره تلاش کنید');
      db.close();
      process.exit(1);
    }
  } catch (err) {
    console.error(`[engine] بررسی یکپارچگی پایگاه داده ممکن نشد: ${err.message}`);
    db.close();
    process.exit(1);
  }
  return db;
}

function checkpointWal(db, reason) {
  if (!db) return;
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    console.log(`[engine] چک‌پوینت WAL انجام شد (${reason})`);
  } catch (err) {
    console.error(`[engine] چک‌پوینت WAL (${reason}) ناموفق بود — بی‌خطر و رد شد: ${err.message}`);
  }
}

function resolveAuthSecret(dbPath) {
  const db = new DatabaseSync(dbPath);
  try {
    const row = db.prepare(`SELECT value FROM settings WHERE key = 'sys_auth_secret' LIMIT 1`).get();
    if (row) {
      const parsed = JSON.parse(row.value);
      if (typeof parsed === 'string' && parsed) return parsed;
    }
    const secret = randomBytes(32).toString('hex');
    db.prepare(`INSERT INTO settings (key, value) VALUES ('sys_auth_secret', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(JSON.stringify(secret));
    return secret;
  } finally {
    db.close();
  }
}

function findWorkerdBinary() {
  const candidates = [
    path.join(REPO_ROOT, 'node_modules/workerd/bin/workerd'),
    path.join(REPO_ROOT, 'node_modules/@cloudflare/workerd-linux-64/bin/workerd'),
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error('باینری workerd پیدا نشد — npm install را اجرا کنید');
}

async function waitHealth(url, child, timeoutMs = 30_000) {
  const started = Date.now();
  for (;;) {
    if (child && (child.exitCode !== null || child.signalCode !== null)) {
      throw new Error(`workerd پیش از آماده شدن خارج شد (کد ${child.exitCode}) — لاگ: dataDir/workerd.log`);
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch {
    }
    if (Date.now() - started > timeoutMs) throw new Error(`/health بعد از ${timeoutMs}ms پاسخ نداد — لاگ: dataDir/workerd.log`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

export async function runEngine(opts) {
  const dbPath = d1SqlitePath(opts.dataDir);
  mkdirSync(opts.dataDir, { recursive: true });
  const workerdLogPath = path.join(opts.dataDir, 'workerd.log');
  const eventsLogPath = path.join(opts.dataDir, 'events-fa.log');

  await assertDiskFree(opts.dataDir);

  const pre = ensureDbIntegrityOrRestore(dbPath, opts.dataDir);
  if (pre.restored) {
    pushHumanEventDb(pre.db, pre.restored.message, 'engine');
    console.log(`[engine] ${pre.restored.message}`);
    pre.db.close();
  }

  let mig;
  try {
    mig = applyMigrations(dbPath);
  } catch {
    console.error('[engine] پایگاه داده برای مایگریشن باز نشد — فایل داده سالم نیست');
    console.error('[engine] برای ادامه، آخرین پشتیبان را بازگردانید و دوباره تلاش کنید');
    process.exit(1);
  }
  console.log(`[engine] مایگریشن‌ها: ${mig.appliedCount} اعمال شد (از ${mig.total})`);

  applyLocalTriggersBestEffort(dbPath);

  const walDb = openDbAndAssertIntegrity(dbPath);

  if (opts.seed || !existsSync(dbPath)) {
    const { seedDemo } = await import('./seed-demo.mjs');
    const s = seedDemo(dbPath);
    console.log(`[engine] seed نمایشی: ${s.usersCreated} کاربر (manager/secretary/therapist — رمز ۱۲۳۴)`);
  }

  rotateFileIfNeeded(workerdLogPath);
  const bootSnap = takeSnapshot(dbPath, opts.dataDir);
  if (bootSnap.ok) {
    pushHumanEventDb(walDb, 'پشتیبان فایل‌سطح پایگاه گرفته شد', 'engine');
    try {
      writeAuditRow(walDb, 'db.backup_file', 'database', bootSnap.name, { bytes: bootSnap.bytes, phase: 'boot' });
    } catch {
    }
  }
  drainQueueToLog(walDb, eventsLogPath);

  const port = await resolvePort(opts.port, '', opts.bind);
  const gamesPort = await resolvePort(opts.gamesPort, 'بازی‌ها', opts.bind);
  const base = `http://127.0.0.1:${port}`;
  const lanList = opts.bind === '127.0.0.1' ? [] : lanUrls(port);
  const publicBase = lanList[0] ?? base;
  const authSecret = resolveAuthSecret(dbPath);
  const isAdapter = opts.engine === 'adapter';
  if (isAdapter) {
    const configOut = path.join(opts.dataDir, 'engine-config.json');
    writeFileSync(configOut, JSON.stringify({
      engine: 'adapter',
      port,
      gamesPort,
      dbPath,
      mainBundle: opts.mainBundle ?? path.join(REPO_ROOT, 'worker/bundle.js'),
      gamesBundle: opts.gamesBundle ?? path.join(REPO_ROOT, 'worker/games-bundle.js'),
      publicDir: opts.publicDir ?? path.join(REPO_ROOT, 'public'),
      authSecret,
      pid: process.pid,
      written_at: new Date().toISOString(),
    }, null, 2) + '\n');
  } else {
    const configText = await buildEngineConfig({ port, gamesPort, dataDir: opts.dataDir, authSecret, bind: opts.bind, publicBase });
    writeFileSync(path.join(opts.dataDir, 'workerd.capnp'), configText);
  }

  const gamesBase = `http://127.0.0.1:${gamesPort}`;

  let child = null;
  let handle = null;
  let shuttingDown = false;
  let restartingNow = false;
  let bin = null;
  let logFd = null;
  const spawnChild = () =>
    spawn(bin, ['serve', '--experimental', `--import-path=${path.join(REPO_ROOT, 'node_modules/workerd')}`, path.join(opts.dataDir, 'workerd.capnp')], { stdio: ['ignore', logFd, logFd] });
  const attachChildHandlers = () => {
    child.once('exit', (code, signal) => {
      if (shuttingDown || restartingNow) return;
      console.error(`[engine] workerd ناگهان خارج شد (کد ${code} سیگنال ${signal})`);
      process.exit(1);
    });
  };

  let centralPaths = null;
  const startAdapter = async () => {
    if (centralPaths === null) centralPaths = resolveCentralPaths(opts);
    handle = await startAdapterEngine({
      port,
      gamesPort,
      bind: opts.bind,
      dbPath,
      mainBundle: opts.mainBundle ?? path.join(REPO_ROOT, 'worker/bundle.js'),
      gamesBundle: opts.gamesBundle ?? path.join(REPO_ROOT, 'worker/games-bundle.js'),
      publicDir: opts.publicDir ?? path.join(REPO_ROOT, 'public'),
      bindings: {
        authSecret,
        publicBaseUrl: publicBase,
        gamesHealthUrl: `${gamesBase}/health`,
        engineCloudSecret: process.env.ENGINE_CLOUD_SECRET ?? '',
        dataDir: opts.dataDir,
        centralWorkerPath: centralPaths.centralWorkerPath,
        centralSchemaPath: centralPaths.centralSchemaPath,
        webAssetsReader: makeWebAssetsReader(centralPaths.publicDir),
      },
      log: (m) => console.log(`[engine] ${m}`),
    });
  };
  const stopAdapter = async () => {
    if (!handle) return;
    const h = handle;
    handle = null;
    await h.close();
  };

  if (isAdapter) {
    await startAdapter();
    console.log(`[engine] موتور درون‌پروسه‌ای بالا آمد — اپ: ${base} | بازی‌ها: ${gamesBase} | داده: ${opts.dataDir}`);
    if (lanList.length) console.log(`[engine] دسترسی از شبکهٔ مودم/LAN: ${lanList.join(' | ')} — همان پورت اپ؛ ورود با حساب لازم است`);
  } else {
    bin = findWorkerdBinary();
    logFd = openSync(workerdLogPath, 'a');
    child = spawnChild();
    attachChildHandlers();
    console.log(`[engine] workerd بالا آمد — اپ: ${base} | بازی‌ها: ${gamesBase} | داده: ${opts.dataDir}`);
    if (lanList.length) console.log(`[engine] دسترسی از شبکهٔ مودم/LAN: ${lanList.join(' | ')} — همان پورت اپ؛ ورود با حساب لازم است`);
  }

  let nightlyCheckpoint = null;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[engine] خاموشی تمیز (${signal})...`);
    if (nightlyCheckpoint) clearInterval(nightlyCheckpoint);
    if (isAdapter) {
      void (async () => {
        await stopAdapter();
        checkpointWal(walDb, 'خاموشی تمیز');
        process.exit(0);
      })();
      return;
    }
    child.kill('SIGTERM');
    const forceTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.once('exit', () => {
      clearTimeout(forceTimer);
      console.log('[engine] workerd خاموش شد');
      checkpointWal(walDb, 'خاموشی تمیز');
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  try {
    if (isAdapter) await waitHealth(`${base}/health`, null);
    else await waitHealth(`${base}/health`, child);
  } catch (err) {
    checkpointWal(walDb, 'پس از شکست بوت');
    throw err;
  }
  console.log('[engine] /health سبز است');

  try {
    walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
  } catch {}


  const respawnWorkerd = async (reason) => {
    if (restartingNow || shuttingDown) return;
    restartingNow = true;
    try {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          console.log(`[engine] ری‌استارت تمیز workerd (${reason}) — تلاش ${attempt}/3...`);
          const old = child;
          await new Promise((resolve) => {
            if (old.exitCode !== null || old.signalCode !== null) return resolve();
            const forceTimer = setTimeout(() => { try { old.kill('SIGKILL'); } catch {} }, 5000);
            old.once('exit', () => { clearTimeout(forceTimer); resolve(); });
          });
          checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
          child = spawnChild();
          attachChildHandlers();
          await waitHealth(`${base}/health`, child);
          try {
            walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
          } catch {}
          pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
          drainQueueToLog(walDb, eventsLogPath);
          console.log('[engine] ری‌استارت کامل شد — /health سبز است');
          return;
        } catch (err) {
          console.error(`[engine] تلاش ${attempt}/3 ری‌استارت ناکام ماند: ${err?.message ?? err}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      console.error('[engine] هر ۳ تلاش ری‌استارت ناکام بود — برای مداخلهٔ نگهبان بیرونی (Rust) خارج می‌شود');
      try { writeAuditRow(walDb, 'system.respawn_failed', 'system', 'engine', { reason }); } catch {}
      process.exit(1);
    } finally {
      restartingNow = false;
    }
  };

  let gamesHistory = [];
  let gamesFails = 0;
  let gamesGiveUp = false;
  let lastSyncKey = null;

  const respawnAdapter = async (reason) => {
    if (restartingNow || shuttingDown) return;
    restartingNow = true;
    try {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          console.log(`[engine] ری‌استارت تمیز موتور درون‌پروسه‌ای (${reason}) — تلاش ${attempt}/3...`);
          await stopAdapter();
          checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
          await startAdapter();
          await waitHealth(`${base}/health`, null);
          try {
            walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
          } catch {}
          pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
          drainQueueToLog(walDb, eventsLogPath);
          console.log('[engine] ری‌استارت کامل شد — /health سبز است');
          return;
        } catch (err) {
          console.error(`[engine] تلاش ${attempt}/3 ری‌استارت ناکام ماند: ${err?.message ?? err}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      console.error('[engine] هر ۳ تلاش ری‌استارت ناکام بود — برای مداخلهٔ نگهبان بیرونی (Rust) خارج می‌شود');
      try { writeAuditRow(walDb, 'system.respawn_failed', 'system', 'engine', { reason }); } catch {}
      process.exit(1);
    } finally {
      restartingNow = false;
    }
  };
  const respawnEngine = isAdapter ? respawnAdapter : respawnWorkerd;

  const syncEventMaybe = () => {
    try {
      const row = walDb.prepare('SELECT value FROM settings WHERE key = ?').get(SYNC_MIRROR_KEY);
      if (!row?.value) return;
      const mirror = JSON.parse(row.value);
      const key = `${mirror.state ?? ''}|${mirror.last_error_kind ?? ''}`;
      if (key === lastSyncKey) return;
      const first = lastSyncKey === null;
      lastSyncKey = key;
      if (first) return;
      if (mirror.state === 'synced') pushHumanEventDb(walDb, 'هم‌گام‌سازی با مرکز موفق بود', 'sync');
      else if (mirror.state === 'error' || mirror.state === 'offline') {
        pushHumanEventDb(walDb, 'هم‌گام‌سازی با مرکز قطع شد — ثبت‌ها همین‌جا محفوظ است', 'sync');
      } else if (mirror.state === 'paused_version') {
        pushHumanEventDb(walDb, 'هم‌گام‌سازی متوقف شد — اول مرکز را به‌روزرسانی کنید', 'sync');
      }
    } catch {}
  };

  const runtimePoll = async () => {
    if (shuttingDown || restartingNow) return;
    try {
      const row = walDb.prepare('SELECT value FROM settings WHERE key = ?').get(RESTART_MARKER_KEY);
      if (row) {
        pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
        try {
          writeAuditRow(walDb, 'system.restart', 'system', 'engine', { via: 'panel' });
        } catch {}
        await respawnEngine('درخواست پنل');
        return;
      }
    } catch {}

    let mainOk = false;
    let gamesOk = false;
    try {
      const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2_500) });
      const j = await r.json().catch(() => null);
      mainOk = r.ok && j?.ok === true;
    } catch { mainOk = false; }
    let gamesBootTs = null;
    try {
      const r = await fetch(`${gamesBase}/health`, { signal: AbortSignal.timeout(2_500) });
      const j = await r.json().catch(() => null);
      gamesOk = r.ok && j?.ok === true;
      gamesBootTs = typeof j?.boot_ts === 'string' ? j.boot_ts : null;
    } catch { gamesOk = false; }
    try {
      const snap = JSON.stringify({ ok: gamesOk, boot_ts: gamesBootTs, checked_at: new Date().toISOString(), port: gamesPort });
      walDb
        .prepare(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, datetime('now'))
                  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')`)
        .run(GAMES_HEALTH_MIRROR_KEY, snap);
    } catch {}

    if (gamesOk) {
      if (gamesFails > 0 || gamesHistory.length > 0 || gamesGiveUp) {
        console.log('[engine] ورکر بازی‌ها دوباره سالم است — شمارش نگهبان از صفر');
      }
      gamesFails = 0;
      gamesHistory = [];
      gamesGiveUp = false;
    } else if (mainOk) {
      gamesFails += 1;
      if (gamesFails >= GAMES_FAIL_THRESHOLD && !gamesGiveUp) {
        gamesFails = 0;
        const now = Date.now();
        let decision = gamesNextAction(gamesHistory, now, now);
        if (decision.kind === 'reset_window') {
          gamesHistory = [];
          console.log('[engine] پنجرهٔ ۱۰ دقیقه‌ای نگهبان بازی‌ها گذشت — شمارش تلاش‌ها از صفر');
          decision = gamesNextAction(gamesHistory, now, now);
        }
        if (decision.kind === 'give_up') {
          gamesGiveUp = true;
          console.error('[engine] نگهبان بازی‌ها تسلیم شد — ۳ تلاش در پنجرهٔ ۱۰ دقیقه بی‌نتیجه بود؛ بخش اداری سالم مانده و بازی‌ها تا تلاش دوباره از پنل در دسترس نیست');
          pushHumanEventDb(walDb, 'ورکر بازی‌ها پس از ۳ تلاش بالا نیامد — بقیهٔ سامانه سالم است؛ با پشتیبانی تماس بگیرید', 'engine');
          try {
            writeAuditRow(walDb, 'system.games_worker_down', 'system', 'games', { attempts: gamesHistory.length });
          } catch {}
        } else if (decision.kind === 'restart') {
          const attempt = gamesHistory.length + 1;
          console.log(`[engine] ورکر بازی‌ها ناسالم است — ری‌استارت تا ${decision.delay_ms / 1000} ثانیه دیگر (تلاش ${attempt})`);
          gamesHistory.push({ at_ms: now, delay_ms: decision.delay_ms });
          pushHumanEventDb(walDb, restartMessage(attempt), 'engine');
          try {
            writeAuditRow(walDb, 'system.games_worker_restart', 'system', 'games', { attempt, delay_ms: decision.delay_ms });
          } catch {}
          await new Promise((r) => setTimeout(r, decision.delay_ms));
          if (shuttingDown || restartingNow) return;
          await respawnEngine(`نگهبان بازی‌ها — تلاش ${attempt}`);
          return;
        }
      }
    }

    drainQueueToLog(walDb, eventsLogPath);
    syncEventMaybe();
  };

  const safeRuntimePoll = () => runtimePoll().catch((err) => console.error(`[engine] خطای گذرای پایش نادیده گرفته شد: ${err?.message ?? err}`));
  const runtimePoller = setInterval(safeRuntimePoll, RUNTIME_POLL_MS);
  void safeRuntimePoll();
  runtimePoller.unref();

  nightlyCheckpoint = setInterval(() => {
    checkpointWal(walDb, 'شبانه');
    const snap = takeSnapshot(dbPath, opts.dataDir);
    if (snap.ok) pushHumanEventDb(walDb, 'پشتیبان شبانهٔ پایگاه گرفته شد', 'engine');
    rotateFileIfNeeded(workerdLogPath);
    drainQueueToLog(walDb, eventsLogPath);
  }, NIGHTLY_CHECKPOINT_MS);
  nightlyCheckpoint.unref();
  return isAdapter ? { close: stopAdapter } : child;
}

if (typeof IS_ENGINE_BUNDLE === 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('استفاده: node scripts/engine/engine.mjs --port 8787 --data-dir <مسیر> [--games-port 8788] [--bind 0.0.0.0] [--seed]');
  } else {
    await runEngine(opts);
  }
}

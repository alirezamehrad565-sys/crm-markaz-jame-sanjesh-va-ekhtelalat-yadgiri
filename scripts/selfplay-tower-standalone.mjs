#!/usr/bin/env node
// خودبازی ناظر برای «برج برنامه‌ریزی» (tower-fa) — scripts/selfplay-tower-standalone.mjs
// قرارداد: docs/games/arcade/tower-fa/TESTPLAN.md §5-8 (M1-M5) + رأی ناظر باندبندی (ضمیمهٔ DESIGN رأی ۴).
// دو دور واقعی headless با مرورگر واقعی روی 834×1112: یک دور باند ۳سطحی بدون سن (با پین استقلال از پیشرفت M4)
// و یک دور کامل نردبان شش‌سطحی با ?age=9 (۱۲ مسأله، پایان «۵۴ در ۱۲ مسأله»).
// ورودی کاملاً واقعی: فقط کلیک روی .peg-zone[data-peg]؛ بدون تزریق وضعیت و بدون فراخوان مستقیم onPegTap.
// حل‌گر BFS از روی خود DOM خوانده می‌شود — پورت scripts/tower-selfplay.py با همان قواعد نگاشت هندسی
// (peg = round((x+26)/(width/4))-1، پشته bottom..top با نزولی top، ظرفیت میله‌ها [3,2,1]).
// شواهد: JSON در --out (پیش‌فرض /tmp/tower-selfplay/evidence.json) — exit 0 فقط با pass:true.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_ROOT = path.join(REPO_ROOT, 'public');
const VIEWPORT = { width: 834, height: 1112 };
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const TOWER_STORAGE_KEYS = ['tower-fa-level', 'tower-fa-age', '__arcade_bridge_pending'];
const CAPS = [3, 2, 1];
const COLOR_TO_CODE = { red: 'R', blue: 'B', green: 'G', yellow: 'Y' };
const PROBLEM_MINS = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];
const LEVEL_MIN_SUMS = [4, 6, 8, 10, 12, 14];
const LEVEL_TITLES = ['برج دوتایی', 'برج سه‌توپ', 'نخستین جابه‌جایی', 'برج رنگین‌کمان', 'برج معما', 'مهندس برج'];

function parseArgs(argv) {
  const out = { baseUrl: null, out: '/tmp/tower-selfplay/evidence.json', mode: 'standalone' };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--base-url') { out.baseUrl = argv[++i] ?? null; }
    else if (a === '--out') { out.out = argv[++i] ?? out.out; }
    else if (a === '--mode') { out.mode = argv[++i] ?? out.mode; }
  }
  return out;
}

const args = parseArgs(process.argv);

if (args.mode !== 'standalone') {
  console.error('SELFPLAY-TOWER: فقط --mode standalone در این چرخه پیاده شده است (دور درون‌جلسه پوشش e2e/browser/tower-session.spec.ts است).');
  process.exit(2);
}

const claims = [];
const ok = (name, cond, detail) => {
  claims.push({ name, pass: cond === true, detail: detail ?? '' });
  console.log(`${cond === true ? 'PASS' : 'FAIL'} — ${name}${detail ? ' · ' + detail : ''}`);
  if (cond !== true) process.exitCode = 1;
};

const fa = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
const toLatin = (s) => String(s).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));

// --- سرور استاتیک public/ (بدون وابستگی بیرونی) — مسیر دایرکتوری به index.html می‌رسد.
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json'
};

function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0].split('#')[0]);
        let filePath = path.normalize(path.join(root, urlPath));
        if (!filePath.startsWith(root)) { res.writeHead(403); res.end(); return; }
        let stat = fs.existsSync(filePath) ? fs.statSync(filePath) : null;
        if (stat && stat.isDirectory()) { filePath = path.join(filePath, 'index.html'); stat = fs.existsSync(filePath) ? fs.statSync(filePath) : null; }
        if (!stat) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500); res.end('error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// --- پورت حل‌گر مرجع (tower-selfplay.py) — همان قواعد، TS-free.
function toStacks(balls, boardW) {
  const stacks = [[], [], []];
  const quarter = boardW / 4.0;
  const sorted = [...balls].sort((a, b) => b.top - a.top);
  for (const b of sorted) {
    let peg = Math.round((b.x + 26) / quarter) - 1;
    peg = Math.max(0, Math.min(2, peg));
    stacks[peg].push(COLOR_TO_CODE[b.c] ?? '');
  }
  return stacks;
}

const stacksKey = (s) => JSON.stringify(s);

function bfs(start, goal) {
  if (stacksKey(start) === stacksKey(goal)) return [];
  const seen = new Set([stacksKey(start)]);
  let frontier = [{ s: start, path: [] }];
  while (frontier.length) {
    const next = [];
    for (const { s, path } of frontier) {
      for (let f = 0; f < 3; f += 1) {
        if (s[f].length === 0) continue;
        for (let t = 0; t < 3; t += 1) {
          if (t === f || s[t].length >= CAPS[t]) continue;
          const ns = s.map((st) => [...st]);
          const ball = ns[f].pop();
          ns[t].push(ball);
          const key = stacksKey(ns);
          if (seen.has(key)) continue;
          const npath = [...path, [f, t]];
          if (key === stacksKey(goal)) return npath;
          seen.add(key);
          next.push({ s: ns, path: npath });
        }
      }
    }
    frontier = next;
  }
  throw new Error(`BFS هیچ مسیری از ${stacksKey(start)} به ${stacksKey(goal)} نیافت`);
}

async function dumpBoard(page, sel) {
  return page.$eval(sel, (el) => {
    const board = el;
    const balls = Array.from(board.querySelectorAll('.ball')).map((b) => {
      const m = b.className.match(/ball-(red|blue|green|yellow)/);
      return {
        c: m ? m[1] : '',
        x: Math.round(parseInt(b.style.left, 10)),
        top: parseInt(b.style.top, 10)
      };
    });
    return { width: board.clientWidth, balls };
  });
}

async function movesCount(page) {
  const text = (await page.locator('#tower-moves').textContent()) ?? '';
  const digits = toLatin(text).replace(/[^0-9]/g, '');
  return digits === '' ? -1 : Number(digits);
}

async function waitForCounterIncrease(page, before, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const now = await movesCount(page);
    if (now > before) return now;
    await page.waitForTimeout(60);
  }
  throw new Error(`شمارندهٔ حرکت افزایش نیافت (قبل=${before})`);
}

// حل مسألهٔ جاری با توالی BFS — حرکت پایانی با آشکارشدن نشان «برج ساخته شد» تأیید و شمارندهٔ همان لحظه ثبت می‌شود.
async function solveCurrentProblem(page, problemIndex) {
  const goalDump = await dumpBoard(page, '#tower-goal');
  const playDump = await dumpBoard(page, '#tower-play');
  const goal = toStacks(goalDump.balls, goalDump.width);
  const play = toStacks(playDump.balls, playDump.width);
  const seq = bfs(play, goal);
  const minDeclared = PROBLEM_MINS[problemIndex];
  for (let i = 0; i < seq.length; i += 1) {
    const [f, t] = seq[i];
    const last = i === seq.length - 1;
    const before = await movesCount(page);
    await page.locator(`.peg-zone[data-peg="${f}"]`).click();
    await page.locator(`.peg-zone[data-peg="${t}"]`).click();
    if (!last) {
      await waitForCounterIncrease(page, before);
    } else {
      await page.locator('#tower-solved').waitFor({ state: 'visible', timeout: 3000 });
      const actual = await movesCount(page);
      await page.locator('#tower-solved').waitFor({ state: 'hidden', timeout: 4000 });
      return { minBfs: seq.length, minDeclared, movesActual: actual, match: actual === seq.length && seq.length === minDeclared };
    }
  }
  throw new Error(`مسألهٔ ${problemIndex}: توالی BFS خالی است`);
}

// دور کامل یک باند؛ در پایان هر سطح یادداشت «کمینهٔ ممکن» با جمع دو کمینهٔ همان سطح سنجیده می‌شود.
async function playBand(page, bandSize, run, screenshots) {
  let problemIndex = 0;
  for (let level = 1; level <= bandSize; level += 1) {
    const hint = (await page.locator('#tower-hint').textContent()) ?? '';
    const titleMatch = hint.match(/سطح «(.+?)»/);
    const titleFa = titleMatch ? titleMatch[1] : (LEVEL_TITLES[level - 1] ?? '');
    const levelEntry = { index: level, titleFa, problems: [], noteOk: false };
    for (let prob = 1; prob <= 2; prob += 1) {
      const levelText = (await page.locator('#tower-level').textContent()) ?? '';
      const problemText = (await page.locator('#tower-problem').textContent()) ?? '';
      run.badges.push({ level: levelText.trim(), problem: problemText.trim() });
      const result = await solveCurrentProblem(page, problemIndex);
      levelEntry.problems.push({ index: problemIndex, ...result });
      problemIndex += 1;
      if (screenshots && problemIndex === 4 && typeof screenshots.mid === 'function') {
        try { await screenshots.mid(); } catch { /* اسکرین‌شات اختیاری است */ }
      }
    }
    await page.locator('#tower-level-done').waitFor({ state: 'visible', timeout: 4000 });
    const note = (await page.locator('#tower-level-note').textContent()) ?? '';
    levelEntry.noteOk = note.includes(`کمینهٔ ممکن: ${fa(LEVEL_MIN_SUMS[level - 1])}`);
    run.levels.push(levelEntry);
    run.notes.push(note.trim());
    await page.locator('#tower-next').click();
    await page.locator('#tower-level-done').waitFor({ state: 'hidden', timeout: 4000 });
  }
}

const run = async () => {
  const startedAtIso = new Date().toISOString();
  const t0 = Date.now();
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.mkdirSync('/tmp/tower-selfplay', { recursive: true });

  let server = null;
  let baseUrl = args.baseUrl;
  if (!baseUrl) {
    server = await startStaticServer(PUBLIC_ROOT);
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }
  const evidence = {
    viewport: VIEWPORT,
    baseUrl,
    mode: 'standalone',
    startedAt: startedAtIso,
    durationMs: 0,
    levels: [],
    movesTotalExpected: 54,
    movesTotalActual: null,
    finishNote: null,
    arcadeCalls: [],
    consoleErrors: [],
    screenshots: [],
    runs: [],
    pass: false
  };
  const screenshots = {
    mid: async () => {
      const p = '/tmp/tower-selfplay/02-mid.png';
      await page.screenshot({ path: p });
      evidence.screenshots.push(p);
    }
  };

  const browser = await chromium.launch();
  let page = null;
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, locale: 'fa-IR' });
    await context.addInitScript((keys) => {
      try { for (const k of keys) window.localStorage.removeItem(k); } catch {}
    }, TOWER_STORAGE_KEYS);
    page = await context.newPage();
    page.on('pageerror', (e) => evidence.consoleErrors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') evidence.consoleErrors.push('console: ' + m.text()); });
    page.on('request', (req) => { if (req.url().includes('/api/arcade/')) evidence.arcadeCalls.push(req.method() + ' ' + req.url()); });
    page.on('requestfailed', (req) => evidence.consoleErrors.push('requestfailed: ' + req.url()));

    // ---------- دور ۱: باند ۳سطحی بدون سن + پین استقلال از پیشرفت (M4) ----------
    await context.addInitScript(() => {
      try { window.localStorage.setItem('tower-fa-level', '5'); } catch {}
    });
    await page.goto(`${baseUrl}/arcade/tower-fa/`, { waitUntil: 'load' });
    await page.locator('#tower-open').waitFor({ state: 'visible', timeout: 15000 });
    ok('M4-a پردهٔ آغاز با پیشرفت ذخیره‌شده بارگذاری شد', true);

    const doneNodes = await page.locator('#tower-map-open .play-map__node--done').count();
    const curNodes = await page.locator('#tower-map-open .play-map__node--cur').count();
    const totalNodes = await page.locator('#tower-map-open .play-map__node').count();
    // min(5, اندازهٔ باند ۳) = سه گرهٔ انجام‌شده؛ نمایشی فقط — گرهٔ جاری وقتی doneCount == nodeCount کشیده نمی‌شود.
    ok('M4-b نقشهٔ آغاز پیشرفت ۵ را نمایشی می‌بندد (سه گرهٔ انجام‌شده در باند ۳)', totalNodes === 3 && doneNodes === 3 && curNodes === 0, `nodes=${totalNodes} done=${doneNodes} cur=${curNodes}`);

    await page.locator('#tower-start').click();
    await page.locator('#tower-open').waitFor({ state: 'hidden', timeout: 5000 });
    const levelText = ((await page.locator('#tower-level').textContent()) ?? '').trim();
    const problemText = ((await page.locator('#tower-problem').textContent()) ?? '').trim();
    ok('M4-c شروع، دور تازه از سطح ۱ باند ۳سطحی است', levelText === `سطح ${fa(1)} از ${fa(3)}` && problemText === `مسألهٔ ${fa(1)} از ۲`, `${levelText} / ${problemText}`);

    const run3 = { mode: 'band3-no-age', levels: [], notes: [], badges: [], finishNote: null, movesTotalExpected: 18, movesTotalActual: 0 };
    await playBand(page, 3, run3, null);
    await page.locator('#tower-finish').waitFor({ state: 'visible', timeout: 5000 });
    run3.finishNote = ((await page.locator('#tower-finish-note').textContent()) ?? '').trim();
    run3.movesTotalActual = run3.levels.flatMap((l) => l.problems).reduce((a, p) => a + p.movesActual, 0);
    ok('M1-a باند ۳سطحی: هر شش مسأله با min خودش حل شد', run3.levels.flatMap((l) => l.problems).every((p) => p.match) && run3.levels.length === 3, JSON.stringify(run3.levels.flatMap((l) => l.problems)));
    ok('M1-b باند ۳سطحی: یادداشت هر سطح با جمع کمینه همان سطح هم‌خوان', run3.levels.every((l) => l.noteOk), run3.notes.join(' | '));
    ok('M1-c باند ۳سطحی: پردهٔ پایان «۱۸ در ۶ مسأله»', run3.finishNote === `حرکت‌های تو در این دور: ${fa(18)} در ${fa(6)} مسأله`, run3.finishNote);
    ok('M1-d باند ۳سطحی: شمار کل حرکت واقعی = ۱۸', run3.movesTotalActual === 18, String(run3.movesTotalActual));
    evidence.runs.push(run3);

    // ---------- دور ۲: نردبان کامل شش‌سطحی با ?age=9 (۱۲ مسأله) — M1 + M3 ----------
    const page2 = await context.newPage();
    page2.on('pageerror', (e) => evidence.consoleErrors.push('pageerror: ' + e.message));
    page2.on('console', (m) => { if (m.type() === 'error') evidence.consoleErrors.push('console: ' + m.text()); });
    page2.on('request', (req) => { if (req.url().includes('/api/arcade/')) evidence.arcadeCalls.push(req.method() + ' ' + req.url()); });
    page2.on('requestfailed', (req) => evidence.consoleErrors.push('requestfailed: ' + req.url()));
    await page2.goto(`${baseUrl}/arcade/tower-fa/?age=9`, { waitUntil: 'load' });
    await page2.locator('#tower-open').waitFor({ state: 'visible', timeout: 15000 });
    const ageLine = ((await page2.locator('.play-open__age').textContent()) ?? '').trim();
    ok('M1-e یادداشت سنی پردهٔ آغاز حاضر است', ageLine.includes('۷ سال به بالا'), ageLine);

    const shot01 = '/tmp/tower-selfplay/01-open.png';
    await page2.screenshot({ path: shot01 });
    evidence.screenshots.push(shot01);

    await page2.locator('#tower-start').click();
    await page2.locator('#tower-open').waitFor({ state: 'hidden', timeout: 5000 });
    const levelText2 = ((await page2.locator('#tower-level').textContent()) ?? '').trim();
    ok('M1-f با سن ۹ نردبان کامل شش‌سطحی است («سطح ۱ از ۶»)', levelText2 === `سطح ${fa(1)} از ${fa(6)}`, levelText2);

    const run6 = { mode: 'band6-age9', levels: [], notes: [], badges: [], finishNote: null, movesTotalExpected: 54, movesTotalActual: 0 };
    await playBand(page2, 6, run6, screenshots);
    await page2.locator('#tower-finish').waitFor({ state: 'visible', timeout: 5000 });
    run6.finishNote = ((await page2.locator('#tower-finish-note').textContent()) ?? '').trim();
    run6.movesTotalActual = run6.levels.flatMap((l) => l.problems).reduce((a, p) => a + p.movesActual, 0);
    const shot03 = '/tmp/tower-selfplay/03-finish.png';
    await page2.screenshot({ path: shot03 });
    evidence.screenshots.push(shot03);

    // کلیدهای M5 کانونی از دور کامل نردبان پر می‌شوند
    evidence.levels = run6.levels;
    evidence.movesTotalActual = run6.movesTotalActual;
    evidence.finishNote = run6.finishNote;
    evidence.runs.push(run6);

    ok('M2-a دور کامل: هر دوازده مسأله با min خودش حل شد', run6.levels.flatMap((l) => l.problems).every((p) => p.match) && run6.levels.length === 6, JSON.stringify(run6.levels.flatMap((l) => l.problems)));
    ok('M2-b دور کامل: یادداشت هر شش سطح با جمع کمینه هم‌خوان', run6.levels.every((l) => l.noteOk), run6.notes.join(' | '));
    ok('M2-c پردهٔ پایان «۵۴ در ۱۲ مسأله»', run6.finishNote === `حرکت‌های تو در این دور: ${fa(54)} در ${fa(12)} مسأله`, run6.finishNote);
    ok('M2-d شمار کل حرکت واقعی دور کامل = ۵۴', run6.movesTotalActual === 54, String(run6.movesTotalActual));

    // ---------- ادعاهای عرضی (M2/M3) ----------
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    ok('M3-a صفر فراخوان /api/arcade در هر دو دور مستقل', evidence.arcadeCalls.length === 0, evidence.arcadeCalls.join(' | ') || '—');
    ok('M3-b صف معلق پل خالی ماند', pending === null, String(pending));
    ok('M3-c صفر خطای کنسول/pageerror/درخواست شکسته در کل خودبازی', evidence.consoleErrors.length === 0, evidence.consoleErrors.join(' | ').slice(0, 300));
    ok('M3-d شواهد تصویری ثبت شد (open و mid و finish)', evidence.screenshots.length >= 3, evidence.screenshots.join(' | '));
  } catch (err) {
    evidence.consoleErrors.push('driver: ' + String(err && err.message ? err.message : err));
    console.error('SELFPLAY-TOWER-DRIVER-ERROR', err);
    process.exitCode = 1;
  } finally {
    try { await browser.close(); } catch { /* بی‌اهمیت */ }
    if (server) server.close();
  }

  evidence.durationMs = Date.now() - t0;
  evidence.pass = process.exitCode !== 1 && claims.every((c) => c.pass) && evidence.consoleErrors.length === 0 && evidence.arcadeCalls.length === 0;
  if (!evidence.pass) process.exitCode = 1;
  fs.writeFileSync(args.out, JSON.stringify(evidence, null, 1), 'utf8');
  console.log(`EVIDENCE=${args.out} PASS=${evidence.pass ? 'true' : 'false'} DURATION_MS=${evidence.durationMs}`);
};

run().catch((e) => { console.error('SELFPLAY-TOWER-FAIL', e); process.exit(1); });

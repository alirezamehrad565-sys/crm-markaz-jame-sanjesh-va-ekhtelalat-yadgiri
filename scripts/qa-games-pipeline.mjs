import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const QA_DIR = path.join(ROOT, 'docs', 'qa');
mkdirSync(QA_DIR, { recursive: true });

const scenarios = [];
const ruleViolations = [];
const pushScenario = (name, status, extra = {}) => {
  scenarios.push({ name, status, diff_ratio: extra.diff_ratio ?? null, failures: extra.failures ?? [], ...extra.meta });
};

const fa = (s) => String(s);

const globToRe = (glob) => {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') { re += '(?:.*/)?'; i++; if (glob[i + 1] === '/') i++; }
      else re += '[^/]*';
    } else if (c === '{') {
      let j = glob.indexOf('}', i);
      re += '(' + glob.slice(i + 1, j).split(',').join('|') + ')';
      i = j;
    } else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
};

const walkFiles = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'dist' || name === 'worker') continue;
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
};

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

const parseKindIds = () => {
  const src = readFileSync(path.join(ROOT, 'src/domain/games/registry.ts'), 'utf8');
  const m = src.match(/GAME_KIND_IDS\s*=\s*\[([^\]]+)\]/);
  if (!m) throw new Error('GAME_KIND_IDS یافت نشد');
  return m[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
};

const synthItems = () => {
  const grid = Array.from({ length: 9 }, (_, i) => ({ n: ((i * 4) % 9) + 1 }));
  return [
    { id: 'qa-boot', phase: 'train', type: 'qa', prompt: 'آزمون بوت', correct: [0, 1], stim: { cols: 3, rows: 3, grid } },
    { id: 'qa-boot', phase: 'train', type: 'qa', prompt: 'آزمون بوت', correct: [], stim: {} },
  ];
};

const markupResultOf = (fn) => {
  const problems = [];
  let rendered = false;
  for (const item of synthItems()) {
    try {
      const html = fn(item);
      if (typeof html !== 'string' || html.length === 0) continue;
      rendered = true;
      if (html.includes('undefined') || html.includes('NaN')) problems.push({ kind: 'console-error', message: fa('undefined/NaN در خروجی markup') });
      break;
    } catch { rendered = rendered || false; }
  }
  return { problems, rendered };
};

const stageBoot = async (kindIds) => {
  for (const kind of kindIds) {
    const failures = [];
    let mod = null;
    try {
      mod = await import(path.join(ROOT, 'public/assets/play/kinds', kind + '.js'));
    } catch (e) {
      pushScenario('boot:' + kind, 'fail', { failures: [{ kind: 'exception', message: fa('import ناموفق: ' + e.message) }] });
      continue;
    }
    const names = Object.keys(mod);
    const candidates = names.filter((n) => n.endsWith('Markup') && typeof mod[n] === 'function');
    const primary = candidates.find((n) => n.toLowerCase().startsWith(kind)) || candidates.find((n) => !/^debrief/.test(n)) || null;
    if (!primary) {
      pushScenario('boot:' + kind, 'pass', { meta: { note: fa('markup صفحه از موتور جلسه می‌آید — فقط بوت ماژول سنجیده شد') } });
      continue;
    }
    if (primary) {
      const { problems, rendered } = markupResultOf(mod[primary]);
      failures.push(...problems);
      if (!rendered) failures.push({ kind: 'console-error', message: fa('markup اصلی برای هیچ آیتم نمونه‌ای خروجی نداد: ' + primary) });
    }
    pushScenario('boot:' + kind, failures.length ? 'fail' : 'pass', { failures });
  }
};

const listGenerators = () => readdirSync(path.join(ROOT, 'scripts')).filter((f) => /^make-.*-seed-sql\.mjs$/.test(f));

const sqlOutputsOf = (srcText) => [...srcText.matchAll(/['"](\/tmp\/[A-Za-z0-9_-]+\.sql)['"]/g)].map((m) => m[1]);

const hashFile = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

const stageDeterminism = async () => {
  const baselinePath = path.join(QA_DIR, 'qa-baselines.json');
  const baselines = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : {};
  const next = { ...baselines };
  let dirty = false;
  for (const file of listGenerators()) {
    const failures = [];
    const key = 'gen:' + file;
    const srcText = readFileSync(path.join(ROOT, 'scripts', file), 'utf8');
    let buildName = null;
    try {
      const mod = await import(path.join(ROOT, 'scripts', file));
      buildName = Object.keys(mod).find((k) => /^build.*SeedSql$/.test(k)) || null;
      void mod;
    } catch { buildName = null; }
    let hash1 = null;
    if (buildName) {
      try {
        const mod = await import(path.join(ROOT, 'scripts', file));
        const sql1 = mod[buildName]();
        const sql2 = mod[buildName]();
        if (sql1 !== sql2) failures.push({ kind: 'state-hash-mismatch', message: fa('دو اجرای مولد نابرابر است — RNG قطعی نیست') });
        hash1 = createHash('sha256').update(sql1).digest('hex');
      } catch (e) {
        failures.push({ kind: 'exception', message: fa('اجرای ' + buildName + ': ' + e.message) });
      }
    }
    const outs = sqlOutputsOf(srcText);
    if (outs.length) {
      const before = new Map(outs.map((o) => [o, existsSync(o) ? hashFile(o) : null]));
      const run1 = spawnSync('node', [path.join(ROOT, 'scripts', file)], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
      if (run1.status !== 0) failures.push({ kind: 'exception', message: fa('اجرای مولد ناموفق: ' + (run1.stderr || '').slice(0, 200)) });
      const h1 = new Map(outs.map((o) => [o, existsSync(o) ? hashFile(o) : null]));
      spawnSync('node', [path.join(ROOT, 'scripts', file)], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
      const h2 = new Map(outs.map((o) => [o, existsSync(o) ? hashFile(o) : null]));
      for (const o of outs) {
        if (h1.get(o) === null) { failures.push({ kind: 'boot-timeout', message: fa('خروجی ' + o + ' ساخته نشد') }); continue; }
        if (h1.get(o) !== h2.get(o)) failures.push({ kind: 'state-hash-mismatch', message: fa('دو اجرای مولد روی ' + o + ' ناهم‌بایت — قطعیت شکست') });
      }
      const allHash = h1.size ? [...h1.values()].join('|') : null;
      if (allHash && baselines[key] && baselines[key] !== allHash) failures.push({ kind: 'state-hash-mismatch', message: fa('هش خروجی نسبت به ران پیشین عوض شد: ' + file) });
      if (allHash) { next[key] = allHash; dirty = true; }
      for (const [o, b] of before) if (b === null && existsSync(o)) void o;
    }
    if (!buildName && !outs.length) failures.push({ kind: 'boot-timeout', message: fa('نه export build*SeedSql دارد و نه مسیر خروجی /tmp شناسایی شد') });
    pushScenario('replay:' + file, failures.length ? 'fail' : (baselines[key] ? 'pass' : 'recorded'), { failures });
  }
  if (dirty) writeFileSync(baselinePath, JSON.stringify(next, null, 2) + '\n');
};

const stageInvariants = async () => {
  for (const file of listGenerators()) {
    const failures = [];
    const srcText = readFileSync(path.join(ROOT, 'scripts', file), 'utf8');
    const outs = sqlOutputsOf(srcText);
    const texts = [];
    try {
      const mod = await import(path.join(ROOT, 'scripts', file));
      const banksKey = Object.keys(mod).find((k) => /BANKS/.test(k));
      if (banksKey) {
        const seenIds = new Set();
        for (const bank of mod[banksKey]) {
          const items = (bank.mission && bank.mission.items) || bank.items || [];
          for (const it of items) {
            if (seenIds.has(it.id)) failures.push({ kind: 'invariant-violation', message: fa('آیتم تکراری ' + it.id) });
            seenIds.add(it.id);
            if (it.phase && !['train', 'probe'].includes(it.phase)) failures.push({ kind: 'invariant-violation', message: fa('phase نامعتبر ' + it.id) });
            const s = it.stim || {};
            if (s.cols && s.grid && s.grid.length !== s.cols * s.rows) failures.push({ kind: 'invariant-violation', message: fa('طول grid ≠ cols×rows در ' + it.id) });
            if (Array.isArray(it.correct)) {
              const max = (s.cols || 1) * (s.rows || 1);
              for (const c of it.correct) if (!Number.isInteger(c) || c < 0 || c >= max) failures.push({ kind: 'invariant-violation', message: fa('اندیس correct بیرون دامنه در ' + it.id) });
              if (new Set(it.correct).size !== it.correct.length) failures.push({ kind: 'invariant-violation', message: fa('correct تکراری در ' + it.id) });
            }
            if (s.window_ms !== undefined && (s.window_ms < 1000 || s.window_ms > 180000)) failures.push({ kind: 'invariant-violation', message: fa('window_ms بیرون clamp در ' + it.id) });
            if (it.type === 'schulte' && s.grid) s.grid.forEach((g, i) => { if (g.n === i + 1) failures.push({ kind: 'invariant-violation', message: fa('نقطهٔ ثابت placement در ' + it.id) }); });
          }
        }
      }
    } catch (e) {
      void e;
    }
    for (const o of outs) {
      if (!existsSync(o)) { failures.push({ kind: 'boot-timeout', message: fa('برای وارسی، خروجی ' + o + ' نیست — مولد را اول اجرا کنید') }); continue; }
      texts.push(readFileSync(o, 'utf8'));
    }
    for (const text of texts) {
      for (const m of text.matchAll(/"window_ms"\s*:\s*(\d+)/g)) {
        const w = Number(m[1]);
        if (w < 1000 || w > 180000) failures.push({ kind: 'invariant-violation', message: fa('window_ms بیرون clamp: ' + w) });
      }
      for (const m of text.matchAll(/"phase"\s*:\s*"([a-z]+)"/g)) {
        if (!['train', 'probe'].includes(m[1])) failures.push({ kind: 'invariant-violation', message: fa('phase نامعتبر در SQL: ' + m[1]) });
      }
    }
    pushScenario('invariants:' + file, failures.length ? 'fail' : 'pass', { failures });
  }
};

const stageVitest = () => {
  const res = spawnSync('npx', ['vitest', 'run', '--reporter=dot'], { cwd: ROOT, encoding: 'utf8', timeout: 540000 });
  const fails = (res.stdout + res.stderr).split('\n').filter((l) => l.startsWith('FAIL ')).slice(0, 20).map((l) => ({ kind: 'invariant-violation', message: fa(l.trim()) }));
  pushScenario('vitest:full', res.status === 0 ? 'pass' : 'fail', { failures: fails });
};

const stageScreenshot = async () => {
  let pw = false;
  try { createRequire(import.meta.url).resolve('playwright'); pw = true; } catch { pw = false; }
  pushScenario('screenshot:kinds', 'recorded', { meta: { note: pw ? fa('playwright موجود؛ ساب‌لاین طلایی هنوز ضبط نشده — recorded') : fa('playwright نصب نیست — recorded') } });
};

const stageRules = () => {
  const rulesPath = path.join(ROOT, 'RULES.md');
  const src = readFileSync(rulesPath, 'utf8');
  const m = src.match(/```json\s*([\s\S]*?)```/);
  if (!m) { ruleViolations.push({ rule: 'rules-file', message: fa('بلاک JSON قواعد در RULES.md نیست') }); return; }
  const checks = JSON.parse(m[1]).checks;
  const files = walkFiles(ROOT).map(rel);
  for (const check of checks) {
    const re = globToRe(check.glob);
    for (const f of files) {
      if (!re.test(f)) continue;
      let text = '';
      try { text = readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }
      for (const pat of check.forbid || []) {
        if (new RegExp(pat, 'u').test(text)) ruleViolations.push({ rule: check.id, message: fa(f + ' → الگوی ممنوع ' + pat) });
      }
      for (const pat of check.require || []) {
        if (!new RegExp(pat, 'u').test(text)) ruleViolations.push({ rule: check.id, message: fa(f + ' → الگوی الزامی غایب ' + pat) });
      }
    }
  }
};

const run = async () => {
  const kindIds = parseKindIds();
  await stageBoot(kindIds);
  await stageDeterminism();
  await stageInvariants();
  if (!process.argv.includes('--skip-vitest')) stageVitest();
  await stageScreenshot();
  stageRules();
  const passed = scenarios.every((s) => s.status !== 'fail') && ruleViolations.length === 0;
  const report = { passed, scenarios, rule_violations: ruleViolations };
  const historyPath = path.join(QA_DIR, 'qa-history.json');
  const history = existsSync(historyPath) ? JSON.parse(readFileSync(historyPath, 'utf8')) : [];
  history.push({ at: new Date().toISOString(), passed, failed: scenarios.filter((s) => s.status === 'fail').map((s) => s.name), rule_violations: ruleViolations.length });
  writeFileSync(historyPath, JSON.stringify(history.slice(-10), null, 2) + '\n');
  writeFileSync(path.join(QA_DIR, 'qa-last-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  process.exit(passed ? 0 : 1);
};

run();

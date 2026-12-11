import { pathToFileURL } from 'node:url';

function mulberry32(seedNum) {
  let a = seedNum >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MATHFACTS_SEED = 0x4D4631;
const STAMP = '2026-12-03T00:00:00.000Z';
const RELEASE = '۱.۲۷.۱۳۳';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faNum(n) {
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

const OP_GLYPH = { '+': '+', '-': '−', '×': '×' };

const WINDOW_MS_BASE = 6000;
const WINDOW_MS_STEPS = 10;

const BAND_FA = { a: 'جمع تا ۱۰', b: 'جمع تا ۲۰', c: 'تفریق', d: 'ضرب کوچک' };
const BAND_PRIMARY = {
  a: ['off_by_one', 'off_by_one'],
  b: ['off_by_one', 'operand_swap'],
  c: ['off_by_one', 'plus_ten'],
  d: ['plus_ten', 'operand_swap']
};
const BAND_AVAILABLE = {
  a: ['off_by_one'],
  b: ['off_by_one', 'operand_swap'],
  c: ['off_by_one', 'plus_ten', 'operand_swap'],
  d: ['plus_ten', 'operand_swap', 'off_by_one']
};

const EQUATIONS = [
  { band: 'a', phase: 'train', op: '+', a: 2, b: 3 },
  { band: 'a', phase: 'train', op: '+', a: 6, b: 2 },
  { band: 'a', phase: 'train', op: '+', a: 1, b: 6 },
  { band: 'a', phase: 'train', op: '+', a: 5, b: 5 },
  { band: 'a', phase: 'train', op: '+', a: 4, b: 2 },
  { band: 'a', phase: 'train', op: '+', a: 7, b: 2 },
  { band: 'a', phase: 'train', op: '+', a: 3, b: 1 },
  { band: 'b', phase: 'train', op: '+', a: 9, b: 2 },
  { band: 'b', phase: 'train', op: '+', a: 12, b: 4 },
  { band: 'b', phase: 'train', op: '+', a: 8, b: 5 },
  { band: 'b', phase: 'train', op: '+', a: 15, b: 3 },
  { band: 'b', phase: 'train', op: '+', a: 11, b: 6 },
  { band: 'b', phase: 'train', op: '+', a: 10, b: 9 },
  { band: 'b', phase: 'train', op: '+', a: 13, b: 7 },
  { band: 'c', phase: 'train', op: '-', a: 9, b: 4 },
  { band: 'c', phase: 'train', op: '-', a: 12, b: 5 },
  { band: 'c', phase: 'train', op: '-', a: 14, b: 6 },
  { band: 'c', phase: 'train', op: '-', a: 16, b: 7 },
  { band: 'c', phase: 'train', op: '-', a: 18, b: 5 },
  { band: 'c', phase: 'train', op: '-', a: 10, b: 6 },
  { band: 'd', phase: 'train', op: '×', a: 2, b: 3 },
  { band: 'd', phase: 'train', op: '×', a: 4, b: 5 },
  { band: 'd', phase: 'train', op: '×', a: 3, b: 4 },
  { band: 'd', phase: 'train', op: '×', a: 5, b: 5 },
  { band: 'd', phase: 'train', op: '×', a: 2, b: 2 },
  { band: 'd', phase: 'train', op: '×', a: 3, b: 5 },
  { band: 'a', phase: 'probe', op: '+', a: 6, b: 3 },
  { band: 'b', phase: 'probe', op: '+', a: 12, b: 7 },
  { band: 'c', phase: 'probe', op: '-', a: 15, b: 8 },
  { band: 'c', phase: 'probe', op: '-', a: 13, b: 4 },
  { band: 'd', phase: 'probe', op: '×', a: 2, b: 4 },
  { band: 'd', phase: 'probe', op: '×', a: 5, b: 4 }
];

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۱٫۰ (موج افزایش زمان تمرین‌ها — 0155):
// آموزش هر باند ۷/۷/۶/۶ → ۱۰ و پروب ۶ → ۸ — بار هر مرحله ۱٫۴ تا ۱٫۵ برابر؛
// پنجرهٔ پاسخ این بازی در موتور از response_window_extended_ms (۳۰ثانیه) می‌آید
// و مستقل از stim.window_ms بانک است؛ پس زمانِ جلسه با شمار تمرین‌ها بالا می‌رود.
// آیتم‌های پایهٔ 1.0.0 (0151) عیناً می‌مانند و آیتم‌های تازه با ادامهٔ salt ماژول
// ساخته می‌شوند (الگوی 0149 schulte).
// ---------------------------------------------------------------------------
const DUR_EQUATIONS_EXTRA = [
  { band: 'a', phase: 'train', op: '+', a: 2, b: 4 },
  { band: 'a', phase: 'train', op: '+', a: 3, b: 5 },
  { band: 'a', phase: 'train', op: '+', a: 6, b: 4 },
  { band: 'b', phase: 'train', op: '+', a: 14, b: 5 },
  { band: 'b', phase: 'train', op: '+', a: 16, b: 3 },
  { band: 'b', phase: 'train', op: '+', a: 9, b: 8 },
  { band: 'c', phase: 'train', op: '-', a: 11, b: 3 },
  { band: 'c', phase: 'train', op: '-', a: 17, b: 9 },
  { band: 'c', phase: 'train', op: '-', a: 15, b: 6 },
  { band: 'c', phase: 'train', op: '-', a: 13, b: 7 },
  { band: 'd', phase: 'train', op: '×', a: 5, b: 2 },
  { band: 'd', phase: 'train', op: '×', a: 4, b: 3 },
  { band: 'd', phase: 'train', op: '×', a: 2, b: 5 },
  { band: 'd', phase: 'train', op: '×', a: 3, b: 2 },
  { band: 'a', phase: 'probe', op: '+', a: 7, b: 2 },
  { band: 'd', phase: 'probe', op: '×', a: 4, b: 4 }
];

function answerOf(op, a, b) {
  return op === '+' ? a + b : op === '-' ? a - b : a * b;
}

function swapValueOf(eq, ans) {
  if (eq.op === '+') return eq.a - eq.b;
  if (eq.op === '-') return eq.a + eq.b;
  return (eq.a + 1) * eq.b;
}

function candidatesOf(family, eq, ans, used) {
  const pool = family === 'off_by_one'
    ? [ans + 1, ans - 1]
    : family === 'plus_ten'
      ? [ans + 10, ans - 10]
      : [swapValueOf(eq, ans)];
  return pool.filter((v) => Number.isInteger(v) && v >= 0 && v !== ans && !used.has(v));
}

let salt = 0;

function packGroup(group, startIndex = 0) {
  const groupRand = mulberry32(MATHFACTS_SEED ^ (++salt * 2654435761));
  const offset = Math.floor(groupRand() * 3);
  const items = [];
  group.forEach((eq, k) => {
    const rand = mulberry32(MATHFACTS_SEED ^ (++salt * 2654435761));
    const ans = answerOf(eq.op, eq.a, eq.b);
    const windowMs = WINDOW_MS_BASE + Math.floor(rand() * WINDOW_MS_STEPS) * 1000;
    const used = new Set([ans]);
    const values = [];
    for (let slot = 0; slot < 2; slot++) {
      const primary = BAND_PRIMARY[eq.band][slot];
      const order = [primary, ...BAND_AVAILABLE[eq.band].filter((f) => f !== primary)];
      let picked = null;
      for (const family of order) {
        const cands = candidatesOf(family, eq, ans, used);
        if (cands.length === 0) continue;
        const idx = cands.length > 1 ? Math.floor(rand() * cands.length) : 0;
        picked = { family, value: cands[idx] };
        break;
      }
      if (!picked) throw new Error('پریشان‌ساز برای ' + eq.band + ' ساخته نشد');
      used.add(picked.value);
      values.push(picked);
    }
    const distractors = [values[0].value, values[1].value];
    const correct = (k + offset) % 3;
    const options = [];
    let d = 0;
    for (let i = 0; i < 3; i++) {
      options.push({ label: faNum(i === correct ? ans : distractors[d++]) });
    }
    const num = String(k + 1 + startIndex).padStart(2, '0');
    items.push({
      id: 'mf1-' + eq.phase + '-' + eq.band + num,
      phase: eq.phase,
      type: 'choice',
      prompt: faNum(eq.a) + ' ' + OP_GLYPH[eq.op] + ' ' + faNum(eq.b) + ' = ؟',
      options,
      correct,
      stim: { band: eq.band, op: eq.op, a: eq.a, b: eq.b, window_ms: windowMs },
      _families: [values[0].family, values[1].family]
    });
  });
  return { band: group[0].band, phase: group[0].phase, offset, items };
}

const GROUPS = [];
for (const band of ['a', 'b', 'c', 'd']) {
  GROUPS.push(packGroup(EQUATIONS.filter((e) => e.band === band && e.phase === 'train')));
}
GROUPS.push(packGroup(EQUATIONS.filter((e) => e.phase === 'probe')));

const packed = GROUPS;
const allItems = packed.flatMap((p) => p.items);

function assertItem(it) {
  const s = it.stim;
  const ans = answerOf(s.op, s.a, s.b);
  const shapeOk = ['a', 'b', 'c', 'd'].includes(s.band) && ['+', '-', '×'].includes(s.op) &&
    Number.isInteger(s.a) && Number.isInteger(s.b) && s.a >= 1 && s.b >= 1 &&
    Number.isInteger(s.window_ms) && s.window_ms >= 6000 && s.window_ms <= 15000 &&
    Array.isArray(it.options) && it.options.length === 3 &&
    it.options.every((o) => /^[۰-۹]+$/.test(o.label)) &&
    new Set(it.options.map((o) => o.label)).size === 3 &&
    Number.isInteger(it.correct) && it.correct >= 0 && it.correct <= 2 &&
    it.options[it.correct].label === faNum(ans) &&
    (s.band === 'a' ? s.op === '+' && s.a + s.b <= 10
      : s.band === 'b' ? s.op === '+' && s.a + s.b <= 20 && s.a > s.b
        : s.band === 'c' ? s.op === '-' && s.a > s.b && ans >= 1
          : s.op === '×' && s.a >= 2 && s.a <= 5 && s.b >= 2 && s.b <= 5 && ans <= 25);
  if (!shapeOk) throw new Error('ناسالم آیتم (شکل): ' + it.id);
  const distractors = it.options.map((o) => o.label).filter((_, i) => i !== it.correct)
    .map((l) => [...l].map((ch) => FA_DIGITS.indexOf(ch)).join('')).map(Number);
  for (const v of distractors) {
    if (!Number.isInteger(v) || v < 0 || v === ans) throw new Error('پریشان‌ساز ناسالم در ' + it.id);
  }
  if (distractors[0] === distractors[1]) throw new Error('پریشان‌ساز تکراری در ' + it.id);
  if (it._families === undefined) return true;
  for (let i = 0; i < 2; i++) {
    const fam = it._families[i];
    const v = distractors[i];
    const ok = fam === 'off_by_one' ? Math.abs(v - ans) === 1
      : fam === 'plus_ten' ? Math.abs(v - ans) === 10
        : v === swapValueOf(s, ans);
    if (!ok) throw new Error('خانوادهٔ پریشان‌ساز ناهم‌خوان در ' + it.id);
  }
  return true;
}

allItems.forEach(assertItem);

const cleanItems = allItems.map(({ _families, ...rest }) => rest);

// ---------------------------------------------------------------------------
// ساخت بانک آهستهٔ کودک — گروه‌های تازه با ادامهٔ salt ماژول؛ آیتم‌های پایه
// (salt ۱ تا پایان گروه‌های پایه) دست‌نخورده می‌مانند.
// ---------------------------------------------------------------------------
const DUR_BASE_TRAIN_COUNT = { a: 7, b: 7, c: 6, d: 6 };
const durTrainGroups = ['a', 'b', 'c', 'd'].map((band) =>
  packGroup(DUR_EQUATIONS_EXTRA.filter((e) => e.band === band && e.phase === 'train'), DUR_BASE_TRAIN_COUNT[band])
);
const durProbeGroup = packGroup(DUR_EQUATIONS_EXTRA.filter((e) => e.phase === 'probe'), 6);

const durItemsRaw = [
  ...['a', 'b', 'c', 'd'].flatMap((band) => [
    ...cleanItems.filter((it) => it.stim.band === band && it.phase === 'train'),
    ...durTrainGroups.find((g) => g.band === band).items.map(({ _families, ...rest }) => rest)
  ]),
  ...cleanItems.filter((it) => it.phase === 'probe'),
  ...durProbeGroup.items.map(({ _families, ...rest }) => rest)
];

durItemsRaw.forEach(assertItem);

if (new Set(durItemsRaw.map((it) => it.id)).size !== durItemsRaw.length) {
  throw new Error('شناسهٔ تکراری آیتم بانک آهسته');
}
if (!durItemsRaw.slice(-8).every((it) => it.phase === 'probe')) {
  throw new Error('پروب‌های بانک آهسته در انتهای مأموریت نیستند');
}
for (const base of cleanItems) {
  const keep = durItemsRaw.find((it) => it.id === base.id);
  if (!keep || keep.correct !== base.correct || JSON.stringify(keep.stim) !== JSON.stringify(base.stim)) {
    throw new Error('آیتم پایهٔ 1.0.0 در بانک آهسته تغییر کرده: ' + base.id);
  }
}
const durItems = durItemsRaw;

function missionFor() {
  return {
    id: 'mathfacts_m1',
    game: 'mathfacts',
    goal: 'math_facts',
    metric: 'accuracy_facts_math',
    metrics: ['accuracy_facts_math'],
    title: 'قطار حساب',
    probe: { items: 6, feedback: false, position: 'end' },
    mastery: { threshold: 65, sessions: 2 },
    items: cleanItems
  };
}

function bankFor() {
  return {
    package_id: 'mathfacts1',
    version: '1.0.0',
    title_fa: 'حس عدد — قطار حساب',
    evidence_level: 'B',
    status: 'published',
    dose: { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 },
    body: {
      package_id: 'mathfacts1',
      goals: ['math_facts'],
      mode: 'training',
      age: { min: 6, max: 8 },
      stages_enabled: true,
      adaptive_enabled: true,
      mastery: { threshold: 65, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [missionFor()],
      parent_copy: {
        before: 'این بازی تمرین حساب ذهنی آرام است، نه درمان.',
        after: 'فردا ۱۰ دقیقه قطار حساب کافی است.'
      }
    }
  };
}

export const MATHFACTS_BANKS = [bankFor()];

function durMissionFor() {
  return {
    id: 'mathfacts_m1',
    game: 'mathfacts',
    goal: 'math_facts',
    metric: 'accuracy_facts_math',
    metrics: ['accuracy_facts_math'],
    title: 'قطار حساب',
    probe: { items: 8, feedback: false, position: 'end' },
    mastery: { threshold: 65, sessions: 2 },
    items: durItems
  };
}

export const MATHFACTS_DURATION_BANK = {
  package_id: 'mathfacts1',
  version: '1.1.0',
  title_fa: 'حس عدد — قطار حساب',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    package_id: 'mathfacts1',
    goals: ['math_facts'],
    mode: 'training',
    age: { min: 6, max: 8 },
    stages_enabled: true,
    adaptive_enabled: true,
    mastery: { threshold: 65, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [durMissionFor()],
    parent_copy: {
      before: 'این بازی تمرین حساب ذهنی آرام است، نه درمان.',
      after: 'فردا ۱۵ دقیقه قطار حساب کافی است.'
    }
  }
};

export function buildMathfactsDurationSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = MATHFACTS_DURATION_BANK;
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0155 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۱٫۰ بانک mathfacts1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — آموزش هر باند ۷/۷/۶/۶ → ۱۰ و پروب ۶ → ۸ — بار هر مرحله: s1 سیزده→هجده، s2 بیست→بیست‌وهشت، s3 بیست‌وشش→سی‌وهشت، s4/s5 سی‌ودو→چهل‌وهشت؛ پنجرهٔ پاسخ موتور برای choice عمومی ۳۰ثانیه است و مستقل از بانک.',
    '-- بانک ۴۸ آیتمی: ۳۲ آیتم نسخهٔ 1.0.0 (0151) عیناً با همان شناسه/معادله/گزینه‌ها می‌مانند + ۱۴ آموزش و ۲ پروب تازه (mf1-train-a08..a10، b08..b10، c07..c10، d07..d10 و mf1-probe-a07 و d08) با همان پریشان‌سازهای قاعده‌دار و چرخش متوازن جایگاه پاسخ.',
    '-- تولید قطعی: scripts/make-mathfacts-seed-sql.mjs --duration-v110 (mulberry32 تک‌منبع، seed ثابت + salt per item — salt آیتم‌های پایه دست‌نخورده، گروه‌های تازه ادامهٔ salt)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0155_mathfacts_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخهٔ 1.0.0 سرجایش می‌ماند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    '-- پیوند هدف با بسته (همان UPDATE گارددار 0151 — no-op روی نصب موجود):',
    "UPDATE game_goals SET package_id = 'mathfacts1'",
    "  WHERE id = 'math_facts' AND package_id <> 'mathfacts1';",
    ''
  ].join('\n');
}

export function buildMathfactsSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = MATHFACTS_BANKS[0];
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0151 — ' + RELEASE + ' — seed بانک بازی «قطار حساب» (mathfacts1 شش‌تا‌هشت‌سال — نسخهٔ ۱.۰.۰) — idempotent',
    '-- ردیف هدف math_facts از 0087 با package_id=\'numsense\' آویزان بود (بستهٔ numsense هرگز ساخته نشد)؛ UPDATE گارددار همان ردیف واژه‌نامهٔ ثابت را به mathfacts1 می‌بندد — ردیف یا id تازه‌ای ساخته نمی‌شود تا FK تجویزها سالم بماند.',
    '-- سنجهٔ accuracy_facts_math از 0087 حاضر است؛ سطر تازهٔ game_metrics لازم نیست (افزودن مجدد فقط ریسک واگرایی متن دارد).',
    '-- تولید قطعی: scripts/make-mathfacts-seed-sql.mjs (mulberry32 تک‌منبع، seed ثابت + salt per item؛ باندهای قطار: a جمع تا ۱۰ · b جمع تا ۲۰ · c تفریق با a>b · d ضرب ۲..۵ · پروب آمیخته؛ پریشان‌ساز off_by_one/operand_swap/plus_ten بر پایهٔ باند + چرخش متوازن جایگاه پاسخ)؛ گیت طلایی هم‌بایتی: src/__tests__/mathfacts-bank-golden.test.ts ↔ migrations/0151_mathfacts_bank.sql',
    '-- نقشهٔ تجویز: mathfacts1 ← هدف math_facts (ستون package_id ردیف هدف).',
    "UPDATE game_goals SET package_id = 'mathfacts1'",
    "  WHERE id = 'math_facts' AND package_id <> 'mathfacts1';",
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    ''
  ].join('\n');
}

function isMain() {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
}

if (isMain() && process.argv.includes('--duration-v110')) {
  const sql = buildMathfactsDurationSeedSql();
  process.stdout.write(sql);
  const counts = {};
  for (const it of durItems) counts[it.stim.band] = (counts[it.stim.band] ?? 0) + 1;
  process.stderr.write('SQL ready — bytes: ' + Buffer.byteLength(sql) + ' items: ' + durItems.length +
    ' (train ' + durItems.filter((i) => i.phase === 'train').length +
    ' / probe ' + durItems.filter((i) => i.phase === 'probe').length + ')\n');
  process.stderr.write('per-band: ' + JSON.stringify(counts) + '\n');
} else if (isMain()) {
  const sql = buildMathfactsSeedSql();
  const bandSummary = packed.map((p) => p.band + '=' + p.items.length + '(pos' + p.offset + ')').join('  ');
  const counts = {};
  for (const it of allItems) counts[it.stim.band] = (counts[it.stim.band] ?? 0) + 1;
  process.stdout.write(sql);
  process.stderr.write('SQL ready — bytes: ' + Buffer.byteLength(sql) + ' items: ' + allItems.length +
    ' (train ' + allItems.filter((i) => i.phase === 'train').length +
    ' / probe ' + allItems.filter((i) => i.phase === 'probe').length + ')\n');
  process.stderr.write('bands: ' + bandSummary + ' | per-band: ' + JSON.stringify(counts) +
    ' | windows: ' + [...new Set(allItems.map((i) => i.stim.window_ms))].sort((x, y) => x - y).join(',') + '\n');
}

import { writeFileSync } from 'node:fs';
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

const PROMPT = 'گرگ‌های قلابی سرک می‌کشند؛ فقط نگاهِ گرگِ وسط را دنبال کن.';

const BANDS = {
  a: { n: 3, win: 3500, mode: 'congruent' },
  b: { n: 5, win: 3000, mode: 'mostly_con' },
  c: { n: 5, win: 3000, mode: 'mostly_incon' },
  d: { n: 5, win: 2600, mode: 'incongruent', jit: true },
  p: { n: 5, win: 2800, mode: 'mixed' }
};

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۱٫۰ (موج افزایش زمان تمرین‌ها — 0156):
// آموزش هر باند ۸/۶/۶/۶ → ۱۲/۱۰/۱۰/۱۰ و پروب ۱۰ → ۱۲ (۳۴ → ۵۴ آیتم)؛
// پنجرهٔ محرک هر باند برای کودک نقص‌توجه بلندتر می‌شود (شیب سختی a→d حفظ می‌شود):
// a ۳۵۰۰→۴۲۰۰ · b ۳۰۰۰→۳۸۰۰ · c ۳۰۰۰→۳۶۰۰ · d ۲۶۰۰→۳۲۰۰ · p ۲۸۰۰→۳۶۰۰
// (موتور پنجرهٔ بانک را تا سقف ۸۰۰۰ms می‌پذیرد — engine/session.js شاخهٔ choice زمان‌دار).
// آیتم‌های پایه با همان salt بازتولید می‌شوند و فقط window_ms بر پایهٔ جدول
// نسخه عوض می‌شود؛ آیتم‌های تازه با saltهای ۶۱ به بعد ساخته می‌شوند.
// ---------------------------------------------------------------------------
const DUR_BANDS = {
  a: { n: 3, win: 4200, mode: 'congruent' },
  b: { n: 5, win: 3800, mode: 'mostly_con' },
  c: { n: 5, win: 3600, mode: 'mostly_incon' },
  d: { n: 5, win: 3200, mode: 'incongruent', jit: true },
  p: { n: 5, win: 3600, mode: 'mixed' }
};

const DUR_TRAIN_TOTAL = { a: 12, b: 10, c: 10, d: 10 };
const DUR_PROBE_TOTAL = 12;
// saltهای آیتم‌های تازه — بیرون از بازهٔ ۱..۵۰ پایه
const DUR_SALT_BASE = 61;

const other = (d) => (d === 'L' ? 'R' : 'L');

function pack(id, phase, band, salt, bands = BANDS) {
  const b = bands[band];
  const rand = mulberry32(0x464C41 ^ (salt * 2654435761));
  const pi = salt - 40;
  const n = band === 'p' ? (pi % 5 === 4 ? 3 : 5) : b.n;
  const mid = (n - 1) / 2;
  const center = salt % 2 === 0 ? 'L' : 'R';
  const opp = other(center);
  const arrows = Array.from({ length: n }, () => center);
  let flips = 0;
  if (b.mode === 'mostly_con') flips = rand() < 0.5 ? 0 : 1;
  if (b.mode === 'mostly_incon') flips = rand() < 0.5 ? 3 : 4;
  if (b.mode === 'incongruent') flips = n - 1;
  if (b.mode === 'mixed') flips = pi % 2 === 1 ? 0 : n - 1;
  const sides = Array.from({ length: n }, (_, i) => i).filter((i) => i !== mid);
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  for (const i of sides.slice(0, flips)) arrows[i] = opp;
  const same = arrows.filter((d) => d === center).length;
  const cond = same >= n - same ? 'congruent' : 'incongruent';
  const stim = { arrows, window_ms: b.win, cond, band };
  if (b.jit) {
    stim.jitter = arrows.map((_, i) =>
      i === mid ? 0 : (rand() < 0.5 ? -1 : 1) * (2 + Math.round(rand() * 3))
    );
  }
  return {
    id, phase, type: 'flanker', prompt: PROMPT,
    correct: center === 'L' ? 0 : 1,
    stim
  };
}

function assertItem(it) {
  const s = it.stim;
  const mid = (s.arrows.length - 1) / 2;
  const ok = s.arrows.length >= 3 && s.arrows.length % 2 === 1 &&
    s.arrows.every((v) => v === 'L' || v === 'R') &&
    it.correct === (s.arrows[mid] === 'L' ? 0 : 1) &&
    s.window_ms >= 800 && s.window_ms <= 8000;
  if (!ok) throw new Error('ناسالم آیتم: ' + it.id);
}

const items = [
  pack('fla1', 'train', 'a', 1), pack('fla2', 'train', 'a', 2), pack('fla3', 'train', 'a', 3), pack('fla4', 'train', 'a', 4),
  pack('fla5', 'train', 'a', 5), pack('fla6', 'train', 'a', 6), pack('fla7', 'train', 'a', 7), pack('fla8', 'train', 'a', 8),
  pack('flb1', 'train', 'b', 11), pack('flb2', 'train', 'b', 12), pack('flb3', 'train', 'b', 13),
  pack('flb4', 'train', 'b', 14), pack('flb5', 'train', 'b', 15), pack('flb6', 'train', 'b', 16),
  pack('flc1', 'train', 'c', 21), pack('flc2', 'train', 'c', 22), pack('flc3', 'train', 'c', 23),
  pack('flc4', 'train', 'c', 24), pack('flc5', 'train', 'c', 25), pack('flc6', 'train', 'c', 26),
  pack('fld1', 'train', 'd', 31), pack('fld2', 'train', 'd', 32), pack('fld3', 'train', 'd', 33),
  pack('fld4', 'train', 'd', 34), pack('fld5', 'train', 'd', 35), pack('fld6', 'train', 'd', 36),
  pack('flp1', 'probe', 'p', 41), pack('flp2', 'probe', 'p', 42), pack('flp3', 'probe', 'p', 43), pack('flp4', 'probe', 'p', 44),
  pack('flp5', 'probe', 'p', 45), pack('flp6', 'probe', 'p', 46), pack('flp7', 'probe', 'p', 47), pack('flp8', 'probe', 'p', 48),
  pack('flp9', 'probe', 'p', 49), pack('flp10', 'probe', 'p', 50)
];
items.forEach(assertItem);

// ---------------------------------------------------------------------------
// ساخت بانک آهسته: بازتولید پایه با جدول پنجرهٔ نسخه (همان salt، فقط win عوض
// می‌شود — rand مستقل از window است) + آیتم‌های تازه با saltهای ۶۱+.
// ---------------------------------------------------------------------------
const BASE_TRAIN_COUNT = { a: 8, b: 6, c: 6, d: 6 };
const BASE_PROBE_COUNT = 10;
const DUR_SALTS = { a: 1, b: 11, c: 21, d: 31, p: 41 };

function durItemsOf() {
  const rebuilt = [
    ...['a', 'b', 'c', 'd'].flatMap((band) =>
      Array.from({ length: BASE_TRAIN_COUNT[band] }, (_, k) =>
        pack('fl' + band + (k + 1), 'train', band, DUR_SALTS[band] + k, DUR_BANDS))),
    ...Array.from({ length: BASE_PROBE_COUNT }, (_, k) =>
      pack('flp' + (k + 1), 'probe', 'p', DUR_SALTS.p + k, DUR_BANDS))
  ];
  for (let i = 0; i < items.length; i++) {
    if (rebuilt[i].id !== items[i].id || rebuilt[i].correct !== items[i].correct ||
      JSON.stringify(rebuilt[i].stim.arrows) !== JSON.stringify(items[i].stim.arrows) ||
      JSON.stringify(rebuilt[i].stim.jitter ?? null) !== JSON.stringify(items[i].stim.jitter ?? null)) {
      throw new Error('آیتم پایه در بازتولید نسخهٔ آهسته تغییر کرده: ' + items[i].id);
    }
  }
  const extras = [];
  for (const band of ['a', 'b', 'c', 'd']) {
    for (let k = BASE_TRAIN_COUNT[band]; k < DUR_TRAIN_TOTAL[band]; k++) {
      extras.push(pack('fl' + band + (k + 1), 'train', band, DUR_SALT_BASE + extras.length, DUR_BANDS));
    }
  }
  for (let k = BASE_PROBE_COUNT; k < DUR_PROBE_TOTAL; k++) {
    extras.push(pack('flp' + (k + 1), 'probe', 'p', DUR_SALT_BASE + extras.length, DUR_BANDS));
  }
  const dur = [
    ...['a', 'b', 'c', 'd'].flatMap((band) => [
      ...rebuilt.filter((it) => it.stim.band === band && it.phase === 'train'),
      ...extras.filter((it) => it.stim.band === band && it.phase === 'train')
    ]),
    ...rebuilt.filter((it) => it.phase === 'probe'),
    ...extras.filter((it) => it.phase === 'probe')
  ];
  dur.forEach(assertItem);
  if (new Set(dur.map((it) => it.id)).size !== dur.length) throw new Error('شناسهٔ تکراری آیتم بانک آهسته');
  if (!dur.slice(-12).every((it) => it.phase === 'probe')) throw new Error('پروب‌های بانک آهسته در انتها نیستند');
  return dur;
}

const DUR_ITEMS = durItemsOf();

// ---------------------------------------------------------------------------
// بانک «تداخل» نسخهٔ ۱٫۲٫۰ (موج گسترش بانک تداخل — 0164):
// گیت پذیرش سنجهٔ تداخل (G5، سند متخصص D3.1 — pure.ts INTERFERENCE_MIN_CONGRUENT_RT=8)
// در نسخهٔ ۱٫۱٫۰ هرگز برقرار نمی‌شد: پروب ۱۲ آیتمی فقط ۶ هم‌خوان دارد (flp1,3,5,7,9,11)
// و شمار هم‌خوانِ سنجش‌پذیر سقف ۶ است. نسخهٔ تجویز کامنت G5 «حداقل ۱۲ هم‌خوان» است و
// سمت ناهم‌خوان هم به همان تراز می‌رود تا هر دو سرِ interferenceRtCountOf(s, true/false)
// با اطمینان پاس شوند: پروب ۱۲ → ۲۴ (۱۲ هم‌خوان + ۱۲ ناهم‌خوان؛ بانک ۵۴ → ۶۶ آیتم).
// آیتم‌های پایه و آهسته عیناً می‌مانند؛ تازه‌ها flp13..flp24 با saltهای ۷۹ به بعد
// (ادامهٔ دنبالهٔ ۶۱+ موج آهسته که در flp12 روی ۷۹ خاتمه یافته) ساخته می‌شوند؛
// الگوی باند p دست‌نخورده: ناهم‌سویی از parity هم‌گام salt (pi زوج → ناهم‌خوان) و
// آرایهٔ سه‌پیکانه در pi≡۴ (mod 5) — فلانکرها/جهت مرکزی/پنجره از همان salt می‌آیند.
// ---------------------------------------------------------------------------
const INTER_PROBE_TOTAL = 24;
const INTER_SALT_BASE = 79;
const INTER_STAMP = '2026-12-12T00:00:00.000Z';

function interItemsOf() {
  const probes = [];
  for (let k = DUR_PROBE_TOTAL; k < INTER_PROBE_TOTAL; k++) {
    probes.push(pack('flp' + (k + 1), 'probe', 'p', INTER_SALT_BASE + probes.length, DUR_BANDS));
  }
  probes.forEach(assertItem);
  const inter = [...DUR_ITEMS, ...probes];
  for (let i = 0; i < DUR_ITEMS.length; i++) {
    if (JSON.stringify(inter[i]) !== JSON.stringify(DUR_ITEMS[i])) {
      throw new Error('آیتم بانک آهسته در نسخهٔ تداخل تغییر کرده: ' + DUR_ITEMS[i].id);
    }
  }
  inter.forEach(assertItem);
  if (new Set(inter.map((it) => it.id)).size !== inter.length) throw new Error('شناسهٔ تکراری آیتم بانک تداخل');
  if (!inter.slice(-INTER_PROBE_TOTAL).every((it) => it.phase === 'probe')) throw new Error('پروب‌های بانک تداخل در انتها نیستند');
  const pInter = inter.filter((it) => it.phase === 'probe');
  const cong = pInter.filter((it) => it.stim.cond === 'congruent').length;
  const inc = pInter.filter((it) => it.stim.cond === 'incongruent').length;
  if (cong < 12 || inc < 12) throw new Error('تراز تداخل بانک ناکافی است: هم‌خوان ' + cong + ' ناهم‌خوان ' + inc);
  return inter;
}

const INTER_ITEMS = interItemsOf();

function bodyOf(missionItems) {
  return {
    package_id: 'flanker1',
    goals: ['flanker_attention'],
    mastery: { threshold: 78, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [{
      id: 'flanker_v1', game: 'flanker', goal: 'flanker_attention', metric: 'accuracy_flanker',
      metrics: ['accuracy_flanker', 'flanker_congruent_acc_pct', 'flanker_incongruent_acc_pct', 'median_rt_flanker'],
      title: 'گلهٔ فریبکار',
      mastery: { threshold: 78, sessions: 2 },
      items: missionItems
    }],
    parent_copy: { before: 'این بازی تمرین توجه و تمرکز است، نه درمان.', after: 'فردا ۱۰ دقیقه کافی است.' }
  };
}

const body = bodyOf(items);
const dose = { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 };
const now = '2026-01-01T00:00:00.000Z';

const DUR_STAMP = '2026-12-11T00:00:00.000Z';

export const FLANKER_BANKS = [{
  package_id: 'flanker1',
  version: '1.0.0',
  title_fa: 'توجه و تمرکز — گلهٔ فریبکار',
  evidence_level: 'B',
  status: 'published',
  dose,
  body
}];

export const FLANKER_DURATION_BANK = {
  package_id: 'flanker1',
  version: '1.1.0',
  title_fa: 'توجه و تمرکز — گلهٔ فریبکار',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    ...bodyOf(DUR_ITEMS),
    parent_copy: { before: 'این بازی تمرین توجه و تمرکز است، نه درمان.', after: 'فردا ۱۵ دقیقه کافی است.' }
  }
};

const esc = (s) => s.replace(/'/g, "''");

export function buildFlankerSeedSql() {
  const b = FLANKER_BANKS[0];
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + now + "', '" + now + "')";
  return `-- seed flanker1 ۱.۰.۰ «توجه و تمرکز — گلهٔ فریبکار» (idempotent) — ۱.۲۵.۳۲
INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES
  ('accuracy_flanker', 'دقت دنبال‌کردن نگاه گرگِ وسط', 'percent', 1, 'auto', 'accuracy'),
  ('median_rt_flanker', 'میانهٔ زمان پاسخ به گرگِ وسط', 'ms', 0, 'auto', 'median_rt');
INSERT OR REPLACE INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES
  ('flanker_attention', 'توجه و تمرکز — دنبال‌کردن نگاه گرگ', 'flanker1', 'accuracy_flanker', 4, 12);
INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES
${pkgRow};
`;
}

export function buildFlankerDurationSeedSql() {
  const b = FLANKER_DURATION_BANK;
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + DUR_STAMP + "', '" + DUR_STAMP + "')";
  return [
    '-- 0156 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۱٫۰ بانک flanker1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — آموزش هر باند ۸/۶/۶/۶ → ۱۲/۱۰/۱۰/۱۰ و پروب ۱۰ → ۱۲ — بار هر مرحله: s1 هجده→بیست‌وچهار، s2 بیست‌وچهار→سی‌وچهار، s3 سی→چهل‌وچهار، s4/s5 سی‌وچهار→پنجاه‌وچهار.',
    '-- پنجرهٔ محرک هر باند برای کودک نقص‌توجه بلندتر شد و شیب سختی a→d حفظ شد: a ۳۵۰۰→۴۲۰۰ · b ۳۰۰۰→۳۸۰۰ · c ۳۰۰۰→۳۶۰۰ · d ۲۶۰۰→۳۲۰۰ · p ۲۸۰۰→۳۶۰۰ (موتور سقف ۸۰۰۰ms — engine/session.js شاخهٔ choice زمان‌دار)؛ ترکیب فلانکرها/جهت مرکزی/جیتر هر آیتم پایه با همان salt عیناً برقرار است.',
    '-- بانک ۵۴ آیتمی — شناسه‌های آیتم‌های پایه (fla1..fla8، flb1..flb6، flc1..flc6، fld1..fld6، flp1..flp10) عیناً حفظ شده و تازه‌ها fla9..fla12، flb7..flb10، flc7..flc10، fld7..fld10، flp11 و flp12 با saltهای ۶۱+ ساخته می‌شوند.',
    '-- تولید قطعی: scripts/make-flanker-seed-sql.mjs --duration-v110 (mulberry32 تک‌منبع، seed ثابت + salt per item)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0156_flanker_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخهٔ 1.0.0 سرجایش می‌ماند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    "-- پیوند هدف با بسته (همان ردیف هدف موج ۰ — UPDATE گارددار، no-op روی نصب موجود):",
    "UPDATE game_goals SET package_id = 'flanker1'",
    "  WHERE id = 'flanker_attention' AND package_id <> 'flanker1';",
    ''
  ].join('\n');
}

export const FLANKER_INTERFERENCE_BANK = {
  package_id: 'flanker1',
  version: '1.2.0',
  title_fa: 'توجه و تمرکز — گلهٔ فریبکار',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    ...bodyOf(INTER_ITEMS),
    parent_copy: { before: 'این بازی تمرین توجه و تمرکز است، نه درمان.', after: 'فردا ۱۵ دقیقه کافی است.' }
  }
};

function isMain() {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
}

if (isMain() && process.argv.includes('--duration-v110')) {
  const sql = buildFlankerDurationSeedSql();
  process.stdout.write(sql);
  console.error('SQL ready — bytes:', sql.length, 'items:', DUR_ITEMS.length,
    '(train', DUR_ITEMS.filter((i) => i.phase === 'train').length,
    '/ probe', DUR_ITEMS.filter((i) => i.phase === 'probe').length + ')',
    'windows:', [...new Set(DUR_ITEMS.map((i) => i.stim.window_ms))].join(','));
} else if (isMain()) {
  const sql = buildFlankerSeedSql();
  writeFileSync('/tmp/seed-flanker.sql', sql, 'utf8');
  const train = items.filter((i) => i.phase === 'train').length;
  const probe = items.filter((i) => i.phase === 'probe').length;
  const left = items.filter((i) => i.correct === 0).length;
  console.log('SQL ready — bytes:', sql.length, 'items:', items.length, '(train', train, '/ probe', probe + ')',
    'centers L/R:', left + '/' + (items.length - left),
    'windows:', [...new Set(items.map((i) => i.stim.window_ms))].join(','));
}

import { pathToFileURL } from 'node:url';

// مولد قطعی seed نسخهٔ ۱٫۱٫۰ بانک numline1 (مرحلهٔ ششم «جادهٔ هزارها») — الگوی make-schulte-seed-sql.mjs:
// mulberry32 تک‌منبع، seed ثابت + salt per item، بدون Date و بدون Math.random؛ خروجی فقط با اجرای مولد بازتولید می‌شود
// و ویرایش دستی migrations/0148_numline_bank_s6.sql ممنوع است (گیت طلایی هم‌بایتی: src/__tests__/numline-bank-wave2.test.ts).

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

const NUMLINE_SEED = 0x4E4C3130;
const STAMP = '2026-12-05T00:00:00.000Z';
const RELEASE = '۱.۲۷.۱۳۳';

const PROMPT = 'این عدد کجای جاده است؟';

// باند a تا d هم‌قرارداد شالودهٔ e2e (src/application/__tests__/e2e-games-numline.test.ts numlineBody):
// گسترهٔ [0,max] و tolerance a=۰٫۵ / b=۱ / c=۲ / d=۴ — باند e ادامهٔ زنجیرهٔ ۴درصدی: [0,1000] با tolerance ۴۰.
// هر باند: ۶ آموزش + ۲ پروب (باند e: ۸ آموزش + ۲ پروب) — اعداد داخلی جاده (نه سر و ته)، بی‌تکرار درون باند.
const BANDS = [
  { key: 'a', max: 10, tolerance: 0.5, train: 6, probe: 2, anchorStep: 0, probeAnchorStep: 0 },
  { key: 'b', max: 20, tolerance: 1, train: 6, probe: 2, anchorStep: 10, probeAnchorStep: 10 },
  { key: 'c', max: 50, tolerance: 2, train: 6, probe: 2, anchorStep: 10, probeAnchorStep: 10 },
  { key: 'd', max: 100, tolerance: 4, train: 6, probe: 2, anchorStep: 10, probeAnchorStep: 10 },
  { key: 'e', max: 1000, tolerance: 40, train: 8, probe: 2, anchorStep: 100, probeAnchorStep: 50 }
];

// الگوی پوشش سه‌سومی جاده — ثابت و قطعی (بدون RNG): هر یک‌سوم دست‌کم یک عدد آموزشی دارد
// (سند طراحی §۶-۳: اعداد پراکنده، هر یک‌سوم جاده پوشش می‌شود؛ پروب‌ها عدد رُند ندارند — مضرب نیم‌گام هم ممنوع).
const TRAIN_THIRDS = {
  a: [0, 1, 2, 0, 1, 2],
  b: [2, 0, 1, 2, 1, 0],
  c: [1, 2, 0, 1, 0, 2],
  d: [0, 2, 1, 2, 0, 1],
  e: [0, 1, 2, 0, 1, 2, 2, 0]
};
const PROBE_THIRDS = { a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1], e: [0, 2] };

function thirdBounds(max, third) {
  const lo = third === 0 ? 1 : Math.floor((max * third) / 3) + 1;
  const hi = third === 2 ? max - 1 : Math.floor((max * (third + 1)) / 3);
  return [lo, hi];
}

let salt = 0;

function drawNumber(rand, lo, hi, anchorSteps, used) {
  for (let tries = 0; tries < 10000; tries++) {
    const n = lo + Math.floor(rand() * (hi - lo + 1));
    if (anchorSteps.some((step) => step > 0 && n % step === 0)) continue;
    if (used.has(n)) continue;
    used.add(n);
    return n;
  }
  throw new Error('نمونه‌گیری عدد شکست خورد (بازهٔ تنگ‌تر از نیاز)');
}

function itemOf(band, phase, index, number) {
  const k = String(index + 1);
  return {
    id: (phase === 'train' ? 't' : 'p') + band.key + k,
    phase,
    type: 'numline',
    prompt: PROMPT,
    stim: { number },
    range: [0, band.max],
    correct: number,
    tolerance: band.tolerance
  };
}

function assertItem(it, band, usedAll) {
  const [lo, hi] = it.range;
  const shapeOk = it.type === 'numline' &&
    it.prompt === PROMPT &&
    Array.isArray(it.range) && lo === 0 && hi === band.max &&
    it.stim.number === it.correct &&
    it.correct > 0 && it.correct < hi &&
    it.tolerance === band.tolerance;
  if (!shapeOk) throw new Error('ناسالم آیتم (شکل): ' + it.id);
  if (band.anchorStep > 0 && it.correct % band.anchorStep === 0) {
    throw new Error('لنگر جاده در آیتم: ' + it.id);
  }
  if (it.phase === 'probe' && band.probeAnchorStep > 0 && it.correct % band.probeAnchorStep === 0) {
    throw new Error('عدد رُند پروب: ' + it.id);
  }
  if (!usedAll.has(it.correct)) throw new Error('عدد خارج از نمونه‌گیری: ' + it.id);
  return true;
}

function buildItems() {
  const items = [];
  const perBandNumbers = new Map();
  for (const phase of ['train', 'probe']) {
    for (const band of BANDS) {
      const count = phase === 'train' ? band.train : band.probe;
      const thirds = phase === 'train' ? TRAIN_THIRDS[band.key] : PROBE_THIRDS[band.key];
      const used = perBandNumbers.get(band.key) ?? new Set();
      perBandNumbers.set(band.key, used);
      const probeAnchor = phase === 'probe' ? [band.probeAnchorStep, band.anchorStep] : [band.anchorStep];
      const generated = [];
      for (let k = 0; k < count; k++) {
        const rand = mulberry32(NUMLINE_SEED ^ (++salt * 2654435761));
        const [lo, hi] = thirdBounds(band.max, thirds[k]);
        const number = drawNumber(rand, lo, hi, probeAnchor, used);
        generated.push({ band, phase, index: k, number });
      }
      for (const g of generated) items.push(itemOf(g.band, g.phase, g.index, g.number));
    }
  }
  return { items, perBandNumbers };
}

const built = buildItems();
const ALL_ITEMS = built.items;
const PER_BAND_NUMBERS = built.perBandNumbers;

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۲٫۰ (موج افزایش زمان تمرین‌ها — 0153):
// بار هر مرحله تقریباً دوبرابر می‌شود تا جلسهٔ تمرین برای کودک اختلال یادگیری
// به زمان تثبیت برسد — بدون تغییر گستره/tolerance و بدون بازنشستگی نسخه‌های قدیمی.
// باند a تا d: آموزش ۶→۱۲ و پروب ۲→۳؛ باند e: آموزش ۸→۱۲ و پروب ۲→۳.
// تمام ۴۲ آیتم نسخهٔ 1.1.0 عیناً در بانک تازه می‌مانند (هم‌شناسه و هم‌عدد — الگوی
// 0149 schulte) و ۳۳ آیتم تازه از salt ۴۳ ادامه می‌یابند؛ قاعدهٔ بی‌تکراری درون
// باند برای باندهای b تا e حفظ می‌شود (ادامهٔ مجموعهٔ اعداد مصرف‌شدهٔ 1.1.0).
// باند a فقط ۹ عدد مجاز دارد و برای رسیدن به ۱۲+۳ آیتم، تکرار عدد با فاصلهٔ
// دست‌کم سه موقعیت مجاز می‌شود (تثبیت با تکرار — ارقام authored قطعی).
// ---------------------------------------------------------------------------
const DUR_EXTRA_TRAIN = { a: 6, b: 6, c: 6, d: 6, e: 4 };
const DUR_EXTRA_PROBE = { a: 1, b: 1, c: 1, d: 1, e: 1 };

const DUR_TRAIN_THIRDS_EXTRA = {
  a: [1, 2, 0, 2, 0, 1],
  b: [0, 2, 1, 1, 0, 2],
  c: [2, 0, 1, 0, 2, 1],
  d: [1, 0, 2, 2, 1, 0],
  e: [1, 2, 0, 1]
};
const DUR_PROBE_THIRDS_EXTRA = { a: [1], b: [0], c: [2], d: [1], e: [1] };

// ارقام authored باند a (تنها باندی که تکرار دارد): ta7..ta12 تازه — هیچ عددی در
// پنجرهٔ سه موقعیتی همسایهٔ دنبالهٔ ta1..ta12 تکرار نمی‌شود (پایه: 2,4,8,1,5,9).
const DUR_BAND_A_TRAIN_EXTRA = [3, 7, 2, 6, 4, 8];
const DUR_BAND_A_PROBE_EXTRA = [6];

function buildDurationItems() {
  let localSalt = ALL_ITEMS.length;
  const extras = [];
  const seenAByPhase = {
    train: ALL_ITEMS.filter((it) => it.id[1] === 'a' && it.phase === 'train').map((it) => it.correct),
    probe: ALL_ITEMS.filter((it) => it.id[1] === 'a' && it.phase === 'probe').map((it) => it.correct)
  };
  for (const phase of ['train', 'probe']) {
    for (const band of BANDS) {
      const count = phase === 'train' ? DUR_EXTRA_TRAIN[band.key] : DUR_EXTRA_PROBE[band.key];
      const thirds = phase === 'train' ? DUR_TRAIN_THIRDS_EXTRA[band.key] : DUR_PROBE_THIRDS_EXTRA[band.key];
      const used = PER_BAND_NUMBERS.get(band.key) ?? new Set();
      const probeAnchor = phase === 'probe' ? [band.probeAnchorStep, band.anchorStep] : [band.anchorStep];
      const generated = [];
      for (let k = 0; k < count; k++) {
        if (band.key === 'a') {
          const number = phase === 'train' ? DUR_BAND_A_TRAIN_EXTRA[k] : DUR_BAND_A_PROBE_EXTRA[k];
          if (!number || number < 1 || number > 9) throw new Error('عدد authored باند a ناسالم');
          const seenA = seenAByPhase[phase];
          if (seenA.slice(-3).includes(number)) {
            throw new Error('تکرار زودهنگام باند a: ' + number);
          }
          seenA.push(number);
          used.add(number);
          generated.push({ band, phase, index: k, number });
          continue;
        }
        localSalt += 1;
        const rand = mulberry32(NUMLINE_SEED ^ (localSalt * 2654435761));
        const [lo, hi] = thirdBounds(band.max, thirds[k]);
        const number = drawNumber(rand, lo, hi, probeAnchor, used);
        generated.push({ band, phase, index: k, number });
      }
      const baseCount = ALL_ITEMS.filter((it) => it.id[1] === band.key && it.phase === phase).length;
      for (const g of generated) {
        extras.push(itemOf(band, phase, baseCount + g.index, g.number));
      }
    }
  }
  const train = ALL_ITEMS.filter((it) => it.phase === 'train')
    .concat(extras.filter((it) => it.phase === 'train'));
  const probe = ALL_ITEMS.filter((it) => it.phase === 'probe')
    .concat(extras.filter((it) => it.phase === 'probe'));
  return { items: [...train, ...probe], extras };
}

for (const it of ALL_ITEMS) {
  const band = BANDS.find((b) => it.id.startsWith((it.phase === 'train' ? 't' : 'p') + b.key));
  assertItem(it, band, PER_BAND_NUMBERS.get(band.key));
}

// پوشش هر یک‌سوم جاده در آیتم‌های آموزشی هر باند
for (const band of BANDS) {
  const nums = ALL_ITEMS.filter((it) => it.phase === 'train' && it.id[1] === band.key).map((it) => it.correct);
  for (let t = 0; t < 3; t++) {
    const [lo, hi] = thirdBounds(band.max, t);
    if (!nums.some((n) => n >= lo && n <= hi)) {
      throw new Error('یک‌سوم ' + t + ' باند ' + band.key + ' بی‌پوشش ماند');
    }
  }
}

if (new Set(ALL_ITEMS.map((it) => it.id)).size !== ALL_ITEMS.length) {
  throw new Error('شناسهٔ تکراری آیتم');
}

const MISSION = {
  id: 'numline_v1',
  game: 'numline',
  goal: 'numline',
  metric: 'pct_error_numline',
  metrics: ['pct_error_numline', 'accuracy_numline'],
  title: 'جادهٔ عددها',
  items: ALL_ITEMS
};

const DUR_BUILT = buildDurationItems();
const DUR_ITEMS = DUR_BUILT.items;

for (const it of DUR_ITEMS) {
  const band = BANDS.find((b) => it.id.startsWith((it.phase === 'train' ? 't' : 'p') + b.key));
  assertItem(it, band, PER_BAND_NUMBERS.get(band.key));
}
for (const band of BANDS) {
  const nums = DUR_ITEMS.filter((it) => it.phase === 'train' && it.id[1] === band.key).map((it) => it.correct);
  for (let t = 0; t < 3; t++) {
    const [lo, hi] = thirdBounds(band.max, t);
    if (!nums.some((n) => n >= lo && n <= hi)) {
      throw new Error('یک‌سوم ' + t + ' باند ' + band.key + ' در بانک آهسته بی‌پوشش ماند');
    }
  }
  const bandNums = DUR_ITEMS.filter((it) => it.id[1] === band.key).map((it) => it.correct);
  if (band.key !== 'a' && new Set(bandNums).size !== bandNums.length) {
    throw new Error('عدد تکراری درون باند ' + band.key + ' بانک آهسته');
  }
}
if (new Set(DUR_ITEMS.map((it) => it.id)).size !== DUR_ITEMS.length) {
  throw new Error('شناسهٔ تکراری آیتم بانک آهسته');
}
// تمام آیتم‌های 1.1.0 عیناً در بانک آهسته‌اند (هم‌شناسه، هم‌عدد، هم‌گستره)
for (const base of ALL_ITEMS) {
  const keep = DUR_ITEMS.find((it) => it.id === base.id);
  if (!keep || keep.correct !== base.correct || keep.tolerance !== base.tolerance) {
    throw new Error('آیتم پایهٔ 1.1.0 در بانک آهسته تغییر کرده: ' + base.id);
  }
}
// پروب‌ها در انتهای مأموریت (قرارداد numline)
if (!DUR_ITEMS.slice(-15).every((it) => it.phase === 'probe')) {
  throw new Error('پروب‌های بانک آهسته در انتهای مأموریت نیستند');
}

export const NUMLINE_BANK = {
  package_id: 'numline1',
  version: '1.1.0',
  title_fa: 'حس عدد — جادهٔ عددها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    package_id: 'numline1',
    goals: ['numline'],
    mastery: { threshold: 30, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [MISSION],
    parent_copy: {
      before: 'این بازی تمرین مهارت است، نه درمان.',
      after: 'فردا ۱۰ دقیقه کافی است.'
    }
  }
};

const DUR_MISSION = {
  id: 'numline_v1',
  game: 'numline',
  goal: 'numline',
  metric: 'pct_error_numline',
  metrics: ['pct_error_numline', 'accuracy_numline'],
  title: 'جادهٔ عددها',
  items: DUR_ITEMS
};

export const NUMLINE_DURATION_BANK = {
  package_id: 'numline1',
  version: '1.2.0',
  title_fa: 'حس عدد — جادهٔ عددها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    package_id: 'numline1',
    goals: ['numline'],
    mastery: { threshold: 30, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [DUR_MISSION],
    parent_copy: {
      before: 'این بازی تمرین مهارت است، نه درمان.',
      after: 'فردا ۱۵ دقیقه کافی است.'
    }
  }
};

export function buildNumlineDurationSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = NUMLINE_DURATION_BANK;
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0153 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۲٫۰ بانک numline1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — مخاطب کودک اختلال یادگیری (ضعف حافظه، نقص توجه)؛ بار هر مرحلهٔ numline تقریباً دوبرابر می‌شود تا جلسه به زمان تثبیت برسد؛ نوار تایمر مرئی برنمی‌گردد (chrome آرام کودک دست‌نخورده) و هیچ countdownی اضافه نمی‌شود.',
    '-- بانک ۷۵ آیتمی: ۴۲ آیتم نسخهٔ 1.1.0 (0148) عیناً با همان شناسه/عدد/tolerance می‌مانند + ۲۸ آموزش و ۵ پروب تازه (ta7..ta12، tb7..tb12، tc7..tc12، td7..td12، te9..te12 و pa3 تا pe3) — بار هر مرحله: s1 هشت→پانزده، s2 شانزده→سی، s3 بیست‌وچهار→چهل‌وپنج، s4/s5 سی‌ودو→شصت، s6 چهل‌ودو→هفتادوپنج.',
    '-- قاعدهٔ بی‌تکراری عدد درون باند برای باندهای b تا e حفظ شد؛ باند a (جادهٔ ۰تا۱۰) فقط ۹ عدد مجاز دارد و ارقام authored با فاصلهٔ دست‌کم سه موقعیت تکرار می‌شوند (تثبیت با تکرار برای ضعف حافظه)؛ پوشش هر یک‌سوم جاده و قواعد لنگر/عدد رُند پروب همان 0148.',
    '-- تولید قطعی: scripts/make-numline-seed-sql.mjs --duration-v120 (mulberry32 تک‌منبع، seed ثابت + salt per item — salt آیتم‌های پایه دست‌نخورده، آیتم‌های تازه از salt ۴۳)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0153_numline_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخه‌های 1.0.0 و 1.1.0 سرجایشان می‌مانند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    '-- پیوند هدف با بسته (همان UPDATE گارددار 0148 — روی نصب تازه و موجود no-op می‌ماند):',
    'UPDATE game_goals SET package_id = \'numline1\' WHERE id = \'numline\' AND package_id <> \'numline1\';',
    ''
  ].join('\n');
}

export function buildNumlineSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = NUMLINE_BANK;
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0148 — ' + RELEASE + ' — seed نسخهٔ ۱٫۱٫۰ بانک numline1 (مرحلهٔ ششم جاده تا ۱۰۰۰) — idempotent',
    '-- تولید قطعی: scripts/make-numline-seed-sql.mjs (mulberry32 تک‌منبع، seed ثابت + salt per item)؛ گیت طلایی هم‌بایتی: src/__tests__/numline-bank-wave2.test.ts ↔ migrations/0148_numline_bank_s6.sql',
    '-- بانک کامل ۴۲ آیتمی (هم‌قرارداد شالودهٔ e2e-games-numline): باندهای a تا d هر یک ۶ آموزش + ۲ پروب با گسترهٔ [0,10]/[0,20]/[0,50]/[0,100] و tolerance ۰٫۵/۱/۲/۴ + باند تازهٔ e با ۸ آموزش و ۲ پروب (شناسه‌های te1..te8 و pe1 و pe2) با گسترهٔ [0,1000] و tolerance ۴۰ (ادامهٔ زنجیرهٔ ۴درصدی)؛ اعداد داخلی، بی‌تکرار درون باند، پوشش هر یک‌سوم جاده، بدون مضرب ۱۰۰ (لنگرهای طبیعی جاده) و پروب‌ها بدون مضرب ۵۰ (بدون عدد رُند)؛ آیتم‌های پروب phase:\'probe\' درون آیتم‌های مأموریت و در انتها (قرارداد numline).',
    '-- ترمیم هدف بی‌بسته (dangling goal): migrations/0087 هدف‌های numline و inhibition را با package_id های numsense/attention بسته بند که هرگز به‌عنوان بسته وجود نداشتند (پروداکشن با API رجیستری ترمیم شده بود)؛ دو UPDATE گارددار زیر همین ترمیم را برای نصب تازه نیز قطعی می‌کند — ستون package_id game_goals قید REFERENCES ندارد (0087) پس ریسک FK صفر است؛ اجرای دوباره no-op می‌ماند.',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخهٔ 1.0.0 سرجایش می‌ماند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    '-- سنجهٔ ثانویهٔ accuracy_numline (فقط-افزودنی): فهرست metrics مأموریت به آن ارجاع می‌دهد (قرارداد 1.0.0 پروداکشن) اما در 0087 ثبت نشده بود؛ فرمول accuracy در CHECK 0087 مجاز است و اجرای دوباره با OR IGNORE بی‌اثر می‌ماند.',
    'INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES',
    '  (\'accuracy_numline\', \'دقت جای‌گذاری عدد روی خط\', \'percent\', 1, \'auto\', \'accuracy\');',
    'UPDATE game_goals SET package_id = \'numline1\' WHERE id = \'numline\' AND package_id <> \'numline1\';',
    'UPDATE game_goals SET package_id = \'attention2\' WHERE id = \'inhibition\' AND package_id <> \'attention2\';',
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

if (isMain() && process.argv.includes('--duration-v120')) {
  const sql = buildNumlineDurationSeedSql();
  process.stdout.write(sql);
  const bandSummary = BANDS.map((b) =>
    b.key + '=' + DUR_ITEMS.filter((it) => it.id[1] === b.key).length +
    ' (train ' + DUR_ITEMS.filter((it) => it.phase === 'train' && it.id[1] === b.key).length +
    '/probe ' + DUR_ITEMS.filter((it) => it.phase === 'probe' && it.id[1] === b.key).length +
    ' [0,' + b.max + '] tol ' + b.tolerance + ')').join('  ');
  console.error('SQL ready — bytes:', sql.length, 'items:', DUR_ITEMS.length,
    '(train', DUR_ITEMS.filter((i) => i.phase === 'train').length,
    '/ probe', DUR_ITEMS.filter((i) => i.phase === 'probe').length + ')');
  console.error('bands:', bandSummary);
  console.error('extras band-a:', DUR_ITEMS.filter((it) => it.id[1] === 'a').map((it) => it.id + ':' + it.correct).join(', '));
} else if (isMain()) {
  process.stdout.write(buildNumlineSeedSql());
  const bandSummary = BANDS.map((b) =>
    b.key + '=' + ALL_ITEMS.filter((it) => it.id[1] === b.key).length +
    ' (train ' + ALL_ITEMS.filter((it) => it.phase === 'train' && it.id[1] === b.key).length +
    '/probe ' + ALL_ITEMS.filter((it) => it.phase === 'probe' && it.id[1] === b.key).length +
    ' [0,' + b.max + '] tol ' + b.tolerance + ')').join('  ');
  console.error('SQL ready — bytes:', buildNumlineSeedSql().length, 'items:', ALL_ITEMS.length,
    '(train', ALL_ITEMS.filter((i) => i.phase === 'train').length,
    '/ probe', ALL_ITEMS.filter((i) => i.phase === 'probe').length + ')');
  console.error('bands:', bandSummary);
  console.error('band-e numbers:', ALL_ITEMS.filter((it) => it.id[1] === 'e').map((it) => it.id + ':' + it.correct).join(', '));
}

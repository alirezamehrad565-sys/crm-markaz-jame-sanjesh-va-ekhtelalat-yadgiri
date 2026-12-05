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

if (isMain()) {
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

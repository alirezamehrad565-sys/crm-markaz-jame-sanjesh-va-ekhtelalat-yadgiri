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

const NC_SEED = 0x4E6341;
const STAMP = '2026-12-10T00:00:00.000Z';
const RELEASE = '۱.۲۷.۱۳۳';

const PROMPT = 'کدام گله بزرگ‌تر است؟';
const OPT_LABELS = ['گلهٔ اول', 'گلهٔ دوم'];
const VIEW_W = 100;
const VIEW_H = 70;
const DOT_MIN = 9;
const DOT_MAX = 17;
const COUNT_MIN = 2;
const COUNT_MAX = 24;
const AREA_TOL = 0.12;
const CORRELATION_FLOOR = 1.15;
const PROBE_RATIO_LO = 1.4;
const PROBE_RATIO_HI = 3.0;

const BANDS = {
  a: { lo: 3.2, hi: 4.6 },
  b: { lo: 2.2, hi: 3.2 },
  c: { lo: 1.6, hi: 2.2, equal: true },
  d: { lo: 1.3, hi: 1.6, equal: true }
};

const BAND_PAIRS = {
  a: [[3, 10], [3, 11], [3, 12], [3, 13], [4, 13], [4, 14], [4, 15], [4, 16], [5, 16], [5, 17], [5, 18], [5, 19]],
  b: [[3, 8], [3, 9], [4, 10], [4, 11], [4, 12], [5, 12], [5, 13], [5, 14], [5, 15], [6, 14], [6, 15], [6, 16], [6, 17], [7, 17], [7, 18], [7, 19], [8, 19]],
  c: [[5, 9], [5, 10], [6, 11], [6, 12], [7, 12], [7, 13], [8, 14], [8, 15], [9, 15], [9, 16], [10, 17], [11, 18]],
  d: [[7, 10], [7, 11], [8, 11], [8, 12], [9, 13], [9, 14], [10, 14], [10, 15], [11, 15], [11, 16], [12, 17], [13, 18], [13, 19], [14, 19]]
};

const BAND_TRAIN_COUNT = { a: 7, b: 7, c: 6, d: 6 };

const PROBE_SPECS = [
  { m: 4, M: 10, equal: false },
  { m: 6, M: 10, equal: true },
  { m: 7, M: 14, equal: true },
  { m: 5, M: 12, equal: false },
  { m: 9, M: 13, equal: true },
  { m: 3, M: 9, equal: false }
];

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۱٫۰ (موج افزایش زمان تمرین‌ها — 0154):
// آموزش هر باند ۷/۷/۶/۶ → ۱۰ و پروب ۶ → ۸ — بار هر مرحله ۱٫۴ تا ۱٫۵ برابر تا
// جلسهٔ کودک اختلال یادگیری به زمان تثبیت برسد؛ نسبت و باند و قواعد هم‌وسعت‌سازی
// همان 1.0.0 است (0150) و هیچ آیتم پایه‌ای بازتولید یا ویرایش نمی‌شود — آیتم‌های
// تازه با ادامهٔ salt ماژول (بعد از ۳۴) ساخته می‌شوند. پنجرهٔ پاسخ این بازی در
// موتور از response_window_extended_ms (۳۰ثانیه) می‌آید و مستقل از بانک است.
// ---------------------------------------------------------------------------
const DUR_TRAIN_TOTAL = { a: 10, b: 10, c: 10, d: 10 };
const DUR_PROBE_SPECS_EXTRA = [
  { m: 6, M: 15, equal: false },
  { m: 8, M: 12, equal: true }
];

const BIG_DOTS = [15, 16, 17];
const SMALL_DOTS = [9, 10, 11, 12];

function round1(v) {
  return Math.round(v * 10) / 10;
}

function shuffle(cells, rand) {
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells;
}

function slotsOf(dot) {
  const margin = dot / 2 + 1;
  const sx = dot + 7;
  const sy = (dot + 6) * 0.9;
  const slots = [];
  for (let j = 0; ; j++) {
    const y = round1(margin + j * sy);
    if (y > VIEW_H - margin) break;
    const off = (j % 2) * (sx / 2);
    for (let i = 0; ; i++) {
      const x = round1(margin + i * sx + off);
      if (x > VIEW_W - margin) break;
      slots.push([x, y]);
    }
  }
  return slots;
}

function capacityOf(dot) {
  return slotsOf(dot).length;
}

function herdLayout(count, dot, rand) {
  const slots = slotsOf(dot).map((p) => p.slice());
  if (slots.length < count) return null;
  shuffle(slots, rand);
  let pts = slots.slice(0, count);
  if (rand() < 0.5) pts = pts.map((p) => [p[0], round1(VIEW_H - p[1])]);
  return pts;
}

function freeDotPair(m, M, rand) {
  const d1Pool = BIG_DOTS.filter((d) => capacityOf(d) >= m);
  const d2Pool = SMALL_DOTS.filter((d) => capacityOf(d) >= M);
  const correlated = [];
  const all = [];
  for (const d1 of d1Pool) {
    for (const d2 of d2Pool) {
      all.push([d1, d2]);
      if (M * d2 * d2 >= CORRELATION_FLOOR * m * d1 * d1) correlated.push([d1, d2]);
    }
  }
  const pool = correlated.length > 0 ? correlated : all;
  return pool[Math.floor(rand() * pool.length)];
}

function equalDotPair(m, M) {
  let best = null;
  for (let d1 = DOT_MIN; d1 <= DOT_MAX; d1++) {
    if (capacityOf(d1) < m) continue;
    for (let d2 = DOT_MIN; d2 <= DOT_MAX; d2++) {
      if (capacityOf(d2) < M) continue;
      const dev = Math.abs((m * d1 * d1) / (M * d2 * d2) - 1);
      const key = [dev, d1 + d2, d2, d1];
      if (best === null || lexLess(key, best.key)) best = { pair: [d1, d2], key };
    }
  }
  if (best === null) throw new Error('جفت نقطهٔ هم‌وسعت برای ' + m + '/' + M + ' یافت نشد');
  return best.pair;
}

function lexLess(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

function bandByRatio(r) {
  if (r <= BANDS.d.hi + 1e-9) return 'd';
  if (r <= BANDS.c.hi + 1e-9) return 'c';
  return 'b';
}

let salt = 0;

function nextRand() {
  return mulberry32(NC_SEED ^ (++salt * 2654435761));
}

function buildTrainItem(band, idx, correctIdx) {
  const pairIdx = Math.floor((idx * BAND_PAIRS[band].length) / BAND_TRAIN_COUNT[band]);
  const pair = BAND_PAIRS[band][pairIdx];
  const equal = band === 'c' || band === 'd';
  return buildItem('nc1-train-' + band + String(idx + 1).padStart(2, '0'), 'train', band, pair, correctIdx, equal, nextRand());
}

function buildItem(id, phase, band, pair, correctIdx, equal, rand) {
  const m = pair[0];
  const M = pair[1];
  const dots = equal ? equalDotPair(m, M) : freeDotPair(m, M, rand);
  const smallHerd = { count: m, dot_mm: dots[0], pts: herdLayout(m, dots[0], rand) };
  const bigHerd = { count: M, dot_mm: dots[1], pts: herdLayout(M, dots[1], rand) };
  if (!smallHerd.pts || !bigHerd.pts) throw new Error('چیدمان گله برای ' + id + ' نگنجید');
  const herds = correctIdx === 0 ? [bigHerd, smallHerd] : [smallHerd, bigHerd];
  const ratio = round1(M / m);
  return {
    id,
    phase,
    type: 'choice',
    prompt: PROMPT,
    options: OPT_LABELS.map((label) => ({ label })),
    correct: correctIdx,
    stim: { band, ratio, herd: herds }
  };
}

const trainRandCorrect = shuffle([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], nextRand());
const probeRandCorrect = shuffle([0, 0, 0, 1, 1, 1], nextRand());

const trainItems = [];
for (const band of ['a', 'b', 'c', 'd']) {
  for (let k = 0; k < BAND_TRAIN_COUNT[band]; k++) {
    trainItems.push(buildTrainItem(band, k, trainRandCorrect[trainItems.length]));
  }
}

const probeItems = [];
PROBE_SPECS.forEach((spec, k) => {
  const m = spec.m;
  const M = spec.M;
  const ratio = round1(M / m);
  if (ratio < PROBE_RATIO_LO - 1e-9 || ratio > PROBE_RATIO_HI + 1e-9) {
    throw new Error('نسبت پروب بیرون پراکندگی: ' + m + '/' + M);
  }
  const id = 'nc1-probe-p' + String(k + 1).padStart(2, '0');
  probeItems.push(buildItem(id, 'probe', bandByRatio(ratio), [m, M], probeRandCorrect[k], spec.equal, nextRand()));
});

const allItems = [...trainItems, ...probeItems];

function areaOf(herd) {
  return herd.count * herd.dot_mm * herd.dot_mm;
}

function minPairDistance(pts) {
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[i][0] - pts[j][0];
      const dy = pts[i][1] - pts[j][1];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < min) min = d;
    }
  }
  return min;
}

function assertHerd(h, label, id) {
  if (!Number.isInteger(h.count) || h.count < COUNT_MIN || h.count > COUNT_MAX) {
    throw new Error('شمار گلهٔ بیرون دامنه در ' + label + ' آیتم ' + id);
  }
  if (!Number.isInteger(h.dot_mm) || h.dot_mm < DOT_MIN || h.dot_mm > DOT_MAX) {
    throw new Error('اندازهٔ نقطه بیرون دامنه در ' + label + ' آیتم ' + id);
  }
  if (!Array.isArray(h.pts) || h.pts.length !== h.count) {
    throw new Error('طول pts ≠ count در ' + label + ' آیتم ' + id);
  }
  const margin = h.dot_mm / 2;
  for (const p of h.pts) {
    if (p[0] < margin || p[0] > VIEW_W - margin || p[1] < margin || p[1] > VIEW_H - margin) {
      throw new Error('نقطه بیرون شبکهٔ viewBox در ' + label + ' آیتم ' + id);
    }
  }
  const need = h.dot_mm + 6;
  if (minPairDistance(h.pts) < need - 1e-6) {
    throw new Error('فاصلهٔ نقاط زیر کف در ' + label + ' آیتم ' + id);
  }
}

function assertItem(it) {
  if (!/^nc1-(train-[abcd]|probe-p)\d{2}$/.test(it.id)) {
    throw new Error('الگوی شناسه نادرست: ' + it.id);
  }
  if (it.type !== 'choice' || it.prompt !== PROMPT) throw new Error('قرارداد آیتم نادرست: ' + it.id);
  if (!Array.isArray(it.options) || it.options.length !== 2 ||
    it.options[0].label !== OPT_LABELS[0] || it.options[1].label !== OPT_LABELS[1]) {
    throw new Error('گزینه‌های آیتم نادرست: ' + it.id);
  }
  if (it.correct !== 0 && it.correct !== 1) throw new Error('correct بیرون {0,1}: ' + it.id);
  const s = it.stim;
  if (s.window_ms !== undefined) throw new Error('stim.window_ms ممنوع است: ' + it.id);
  if (!(s.band in BANDS)) throw new Error('باند ناشناخته: ' + it.id);
  const h = s.herd;
  if (!Array.isArray(h) || h.length !== 2) throw new Error('herd دوتایی نیست: ' + it.id);
  assertHerd(h[0], 'herd0', it.id);
  assertHerd(h[1], 'herd1', it.id);
  const bigIdx = h[0].count > h[1].count ? 0 : 1;
  if (h[0].count === h[1].count) throw new Error('تساوی شمار گله‌ها: ' + it.id);
  if (it.correct !== bigIdx) throw new Error('correct با گلهٔ بزرگ‌تر نمی‌خواند: ' + it.id);
  const big = h[bigIdx];
  const small = h[1 - bigIdx];
  const actualRatio = round1(big.count / small.count);
  if (Math.abs(s.ratio - actualRatio) > 1e-9) throw new Error('ratio ثبت‌شده ناهم‌خوان: ' + it.id);
  const band = BANDS[s.band];
  if (s.ratio < band.lo - 1e-9 || s.ratio > band.hi + 1e-9) throw new Error('ratio بیرون پنجرهٔ باند: ' + it.id);
  if (it.phase === 'probe' && (s.ratio < PROBE_RATIO_LO - 1e-9 || s.ratio > PROBE_RATIO_HI + 1e-9)) {
    throw new Error('ratio پروب بیرون پراکندگی: ' + it.id);
  }
  const aBig = areaOf(big);
  const aSmall = areaOf(small);
  const probeSpec = (PROBE_SPECS.concat(DUR_PROBE_SPECS_EXTRA))[Number(it.id.slice(-2)) - 1] ?? null;
  const equalized = band.equal === true || (it.phase === 'probe' && probeSpec?.equal === true);
  if (equalized) {
    if (Math.abs(aBig / aSmall - 1) > AREA_TOL + 1e-9) throw new Error('هم‌وسعت ±۱۲٪ رعایت نشد: ' + it.id);
  } else if (aBig < CORRELATION_FLOOR * aSmall - 1e-9) {
    throw new Error('هم‌بستگی وسعت با تعداد در باند آزاد شکست: ' + it.id);
  }
  return true;
}

allItems.forEach(assertItem);

// ---------------------------------------------------------------------------
// ساخت بانک آهستهٔ کودک — آیتم‌های تازه با ادامهٔ salt ماژول (۳۵ به بعد)؛
// آیتم‌های پایه (salt ۱..۳۴) دست‌نخورده می‌مانند (الگوی 0149 schulte).
// ---------------------------------------------------------------------------
const durTrainRandCorrect = shuffle([0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1], nextRand());
const durProbeRandCorrect = shuffle([0, 1], nextRand());

const durTrainExtras = [];
for (const band of ['a', 'b', 'c', 'd']) {
  for (let k = BAND_TRAIN_COUNT[band]; k < DUR_TRAIN_TOTAL[band]; k++) {
    const pairIdx = Math.floor((k * BAND_PAIRS[band].length) / DUR_TRAIN_TOTAL[band]);
    const pair = BAND_PAIRS[band][pairIdx];
    const equal = band === 'c' || band === 'd';
    durTrainExtras.push(buildItem(
      'nc1-train-' + band + String(k + 1).padStart(2, '0'), 'train', band, pair,
      durTrainRandCorrect[durTrainExtras.length], equal, nextRand()
    ));
  }
}

const durProbeExtras = [];
DUR_PROBE_SPECS_EXTRA.forEach((spec, j) => {
  const k = PROBE_SPECS.length + j;
  const ratio = round1(spec.M / spec.m);
  if (ratio < PROBE_RATIO_LO - 1e-9 || ratio > PROBE_RATIO_HI + 1e-9) {
    throw new Error('نسبت پروب تازه بیرون پراکندگی: ' + spec.m + '/' + spec.M);
  }
  durProbeExtras.push(buildItem(
    'nc1-probe-p' + String(k + 1).padStart(2, '0'), 'probe', bandByRatio(ratio),
    [spec.m, spec.M], durProbeRandCorrect[j], spec.equal, nextRand()
  ));
});

const durItems = [
  ...['a', 'b', 'c', 'd'].flatMap((band) => [
    ...trainItems.filter((it) => it.stim.band === band),
    ...durTrainExtras.filter((it) => it.stim.band === band)
  ]),
  ...probeItems,
  ...durProbeExtras
];

durItems.forEach(assertItem);

if (new Set(durItems.map((it) => it.id)).size !== durItems.length) {
  throw new Error('شناسهٔ تکراری آیتم بانک آهسته');
}
if (!durItems.slice(-8).every((it) => it.phase === 'probe')) {
  throw new Error('پروب‌های بانک آهسته در انتهای مأموریت نیستند');
}
for (const base of allItems) {
  const keep = durItems.find((it) => it.id === base.id);
  if (!keep || keep.correct !== base.correct || JSON.stringify(keep.stim) !== JSON.stringify(base.stim)) {
    throw new Error('آیتم پایهٔ 1.0.0 در بانک آهسته تغییر کرده: ' + base.id);
  }
}

function missionFor() {
  return {
    id: 'numcompare_m1',
    game: 'numcompare',
    goal: 'numcompare',
    metric: 'accuracy_numcompare',
    metrics: ['accuracy_numcompare'],
    title: 'مقایسهٔ گله‌ها',
    probe: { items: 6, feedback: false, position: 'end' },
    mastery: { threshold: 78, sessions: 2 },
    items: allItems
  };
}

function bankFor() {
  return {
    package_id: 'numcompare1',
    version: '1.0.0',
    title_fa: 'حس عدد — مقایسهٔ گله‌ها',
    evidence_level: 'B',
    status: 'published',
    dose: { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 },
    body: {
      package_id: 'numcompare1',
      goals: ['numcompare'],
      mode: 'training',
      age: { min: 6, max: 8 },
      stages_enabled: true,
      adaptive_enabled: true,
      mastery: { threshold: 78, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [missionFor()],
      parent_copy: {
        before: 'این بازی تمرین حس عدد تقریبی است؛ کودک بدون شمردن، گلهٔ بزرگ‌تر را می‌بیند. تمرین مهارت است، نه درمان.',
        after: 'فردا ۱۰ دقیقه کافی است؛ از او بپرسید کدام گله بیشتر بوده و چه چیزی به چشمش آمده.'
      }
    }
  };
}

export const NUMCOMPARE_BANKS = [bankFor()];

function durMissionFor() {
  return {
    id: 'numcompare_m1',
    game: 'numcompare',
    goal: 'numcompare',
    metric: 'accuracy_numcompare',
    metrics: ['accuracy_numcompare'],
    title: 'مقایسهٔ گله‌ها',
    probe: { items: 8, feedback: false, position: 'end' },
    mastery: { threshold: 78, sessions: 2 },
    items: durItems
  };
}

export const NUMCOMPARE_DURATION_BANK = {
  package_id: 'numcompare1',
  version: '1.1.0',
  title_fa: 'حس عدد — مقایسهٔ گله‌ها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: {
    package_id: 'numcompare1',
    goals: ['numcompare'],
    mode: 'training',
    age: { min: 6, max: 8 },
    stages_enabled: true,
    adaptive_enabled: true,
    mastery: { threshold: 78, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [durMissionFor()],
    parent_copy: {
      before: 'این بازی تمرین حس عدد تقریبی است؛ کودک بدون شمردن، گلهٔ بزرگ‌تر را می‌بیند. تمرین مهارت است، نه درمان.',
      after: 'فردا ۱۵ دقیقه کافی است؛ از او بپرسید کدام گله بیشتر بوده و چه چیزی به چشمش آمده.'
    }
  }
};

export function buildNumcompareDurationSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = NUMCOMPARE_DURATION_BANK;
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0154 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۱٫۰ بانک numcompare1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — مخاطب کودک اختلال یادگیری؛ آموزش هر باند ۷/۷/۶/۶ → ۱۰ و پروب ۶ → ۸ — بار هر مرحله: s1 سیزده→هجده، s2 بیست→بیست‌وهشت، s3 بیست‌وشش→سی‌وهشت، s4/s5 سی‌ودو→چهل‌وهشت.',
    '-- بانک ۴۸ آیتمی: ۳۲ آیتم نسخهٔ 1.0.0 (0150) عیناً با همان شناسه/نسبت/چیدمان گله می‌مانند + ۱۴ آموزش و ۲ پروب تازه (nc1-train-a08..a10، b08..b10، c07..c10، d07..d10 و nc1-probe-p07 و p08)؛ آیتم p07 نسبت ۶/۱۵ (باند b) و p08 نسبت ۸/۱۲ هم‌وسعت (باند d)؛ پنجرهٔ پاسخ این بازی در موتور از response_window_extended_ms (۳۰ثانیه کش‌دار) می‌آید و مستقل از بانک است.',
    '-- تولید قطعی: scripts/make-numcompare-seed-sql.mjs --duration-v110 (mulberry32 تک‌منبع، seed ثابت + salt per item — salt آیتم‌های پایه دست‌نخورده، آیتم‌های تازه ادامهٔ salt)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0154_numcompare_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخهٔ 1.0.0 سرجایش می‌ماند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRow + ';',
    '-- پیوند هدف با بسته (همان UPDATE گارددار 0150 — no-op روی نصب موجود):',
    'UPDATE game_goals SET package_id = \'numcompare1\'',
    '  WHERE id = \'numcompare\' AND package_id <> \'numcompare1\';',
    ''
  ].join('\n');
}

export function buildNumcompareSeedSql() {
  const esc = (s) => s.replace(/'/g, "''");
  const b = NUMCOMPARE_BANKS[0];
  const pkgRow = "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + STAMP + "', '" + STAMP + "')";
  return [
    '-- 0150 — ' + RELEASE + ' — seed بانک بازی «حس عدد — مقایسهٔ گله‌ها» (numcompare1 شش‌تا‌هشت‌سال — نسخهٔ ۱.۰.۰) — idempotent',
    '-- سه‌گانهٔ رجیستری بازی: سنجه + هدف + بسته؛ فقط-افزودنی — هدف numcompare از ۰۰۸۷ با UPDATE گارددار به این بسته می‌پیوندد (ردیف معلق package_id=numsense بدون حذف و بدون بازنشستگی ترمیم می‌شود).',
    '-- تولید قطعی: scripts/make-numcompare-seed-sql.mjs (mulberry32 تک‌منبع، seed ثابت + salt per item؛ مختصات نقاط هر گله authored در شبکهٔ viewBox ۱۰۰×۷۰ و بدون RNG سمت کلاینت)؛ گیت طلایی هم‌بایتی: src/__tests__/numcompare-bank-golden.test.ts ↔ migrations/0150_numcompare_bank.sql',
    '-- نقشهٔ تجویز: numcompare1 ← هدف numcompare؛ سنجهٔ accuracy_numcompare از ۰۰۸۷ حاضر است — بدون سطر تازهٔ game_metrics.',
    'UPDATE game_goals SET package_id = \'numcompare1\'',
    '  WHERE id = \'numcompare\' AND package_id <> \'numcompare1\';',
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
  const sql = buildNumcompareDurationSeedSql();
  process.stdout.write(sql);
  const bandSummary = ['a', 'b', 'c', 'd'].map((band) => {
    const items = durItems.filter((it) => it.stim.band === band);
    return band + '=' + items.length;
  }).join('  ');
  console.error('SQL ready — bytes:', sql.length, 'items:', durItems.length,
    '(train', durItems.filter((i) => i.phase === 'train').length,
    '/ probe', durItems.filter((i) => i.phase === 'probe').length + ')');
  console.error('bands:', bandSummary);
} else if (isMain()) {
  const sql = buildNumcompareSeedSql();
  const bandSummary = Object.keys(BAND_TRAIN_COUNT).map((band) => {
    const items = trainItems.filter((it) => it.stim.band === band);
    const ratios = items.map((it) => it.stim.ratio);
    return band + '=' + items.length + ' (نسبت ' + Math.min(...ratios) + '..' + Math.max(...ratios) + ')';
  }).join('  ');
  console.log('SQL ready — bytes:', sql.length, 'items:', allItems.length,
    '(train', trainItems.length, '/ probe', probeItems.length + ')');
  console.log('bands:', bandSummary, ' probe ratios:', probeItems.map((it) => it.stim.ratio).join(','));
  console.log('correct left/right:', allItems.filter((it) => it.correct === 0).length + '/' + allItems.filter((it) => it.correct === 1).length,
    '| dot range:', Math.min(...allItems.flatMap((it) => it.stim.herd.map((h) => h.dot_mm))) + '..' +
    Math.max(...allItems.flatMap((it) => it.stim.herd.map((h) => h.dot_mm))),
    '| count range:', Math.min(...allItems.flatMap((it) => it.stim.herd.map((h) => h.count))) + '..' +
    Math.max(...allItems.flatMap((it) => it.stim.herd.map((h) => h.count))));
}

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

const PALETTE = [
  { key: 'red', fa: 'قرمز' },
  { key: 'blue', fa: 'آبی' },
  { key: 'green', fa: 'سبز' },
  { key: 'yellow', fa: 'زرد' },
  { key: 'orange', fa: 'نارنجی' },
  { key: 'purple', fa: 'بنفش' }
];
const KEYS = PALETTE.map((c) => c.key);
const FA_OF = Object.fromEntries(PALETTE.map((c) => [c.key, c.fa]));

const PROMPT = 'حقه‌باز رنگِ واژه را عوض می‌کند؛ تو رنگِ واقعی را لمس کن.';

const BANDS = {
  a: { window: 3000, opts: 3, cong: 'rare', count: 8, phase: 'train' },
  b: { window: 2800, opts: 4, cong: 'rare', count: 6, phase: 'train' },
  c: { window: 2600, opts: 5, cong: 'none', count: 6, phase: 'train' },
  d: { window: 2400, opts: 6, cong: 'none', count: 6, phase: 'train' },
  p: { window: 2800, opts: 'mixed46', cong: 'some', count: 8, phase: 'probe' }
};

// ---------------------------------------------------------------------------
// بانک «آهستهٔ کودک» نسخهٔ ۱٫۲٫۰ (موج افزایش زمان تمرین‌ها — 0157):
// آموزش هر باند ۸/۶/۶/۶ → ۱۲/۱۰/۱۰/۱۰ و پروب ۸ → ۱۲ (۳۴ → ۵۴ آیتم)؛
// پنجرهٔ محرک هر باند برای کودک نقص‌توجه بلندتر می‌شود (شیب سختی a→d حفظ می‌شود):
// a ۳۰۰۰→۳۸۰۰ · b ۲۸۰۰→۳۵۰۰ · c ۲۶۰۰→۳۲۰۰ · d ۲۴۰۰→۳۰۰۰ · p ۲۸۰۰→۳۴۰۰
// (موتور پنجرهٔ بانک را تا سقف ۸۰۰۰ms می‌پذیرد — engine/session.js شاخهٔ choice زمان‌دار).
// آیتم‌های پایه با همان salt بازتولید می‌شوند (فقط window_ms از جدول نسخه می‌آید)
// و آیتم‌های تازه با saltهای ۶۱ به بعد ساخته می‌شوند.
// ---------------------------------------------------------------------------
const DUR_BANDS = {
  a: { window: 3800, opts: 3, cong: 'rare', count: 12, phase: 'train' },
  b: { window: 3500, opts: 4, cong: 'rare', count: 10, phase: 'train' },
  c: { window: 3200, opts: 5, cong: 'none', count: 10, phase: 'train' },
  d: { window: 3000, opts: 6, cong: 'none', count: 10, phase: 'train' },
  p: { window: 3400, opts: 'mixed46', cong: 'some', count: 12, phase: 'probe' }
};

const DUR_SALT_BASE = 61;

function isCongruent(band, i) {
  if (band.cong === 'all') return true;
  if (band.cong === 'none') return false;
  if (band.cong === 'half') return i % 2 === 0;
  if (band.cong === 'rare') return i === 2;
  return i === 0 || i === 3 || i === 5 || (i >= 12 && i % 4 !== 1);
}

function optionCount(band, i) {
  return band.opts === 'mixed46' ? (i % 3 === 1 ? 6 : 4) : band.opts;
}

function card(id, band, bandKey, salt, i, bands = BANDS) {
  const rand = mulberry32(0x57200D ^ (salt * 2654435761));
  const cong = isCongruent(band, i);
  const wordKey = KEYS[Math.floor(rand() * KEYS.length)];
  let inkKey = wordKey;
  if (!cong) {
    const others = KEYS.filter((k) => k !== wordKey);
    inkKey = others[Math.floor(rand() * others.length)];
  }
  const n = optionCount(band, i);
  const set = new Set([inkKey]);
  if (!cong && n >= 3) set.add(wordKey);
  const rest = KEYS.filter((k) => !set.has(k));
  while (set.size < n && rest.length > 0) {
    set.add(rest.splice(Math.floor(rand() * rest.length), 1)[0]);
  }
  const options = [...set];
  for (let k = options.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [options[k], options[j]] = [options[j], options[k]];
  }
  return {
    id, phase: band.phase, type: 'stroop', prompt: PROMPT,
    correct: options.indexOf(inkKey),
    options,
    stim: { word: FA_OF[wordKey], ink: inkKey, window_ms: band.window, congruent: cong, band: bandKey }
  };
}

const items = [];
const counters = { a: 0, b: 0, c: 0, d: 0, p: 0 };
let salt = 1;
for (const bandKey of ['a', 'b', 'c', 'd', 'p']) {
  const band = BANDS[bandKey];
  for (let i = 0; i < band.count; i++) {
    counters[bandKey] += 1;
    items.push(card('st' + bandKey + counters[bandKey], band, bandKey, salt++, i));
  }
}

for (const it of items) {
  if (!(it.correct >= 0 && it.correct < it.options.length)) throw new Error('correct خارج از گزینه‌ها: ' + it.id);
  if (new Set(it.options).size !== it.options.length) throw new Error('گزینهٔ تکراری: ' + it.id);
  if (!(it.stim.window_ms >= 800 && it.stim.window_ms <= 8000)) throw new Error('پنجرهٔ خارج از کرانهٔ ۸۰۰..۸۰۰۰: ' + it.id);
  if (!FA_OF[it.stim.ink]) throw new Error('جوهر ناشناخته: ' + it.id);
  if (it.stim.congruent !== (it.stim.word === FA_OF[it.stim.ink])) throw new Error('پرچم congruent ناهم‌خوان با واژه/جوهر: ' + it.id);
}

// ---------------------------------------------------------------------------
// ساخت بانک آهسته: بازتولید پایه با جدول پنجرهٔ نسخه (همان salt و همان i) +
// آیتم‌های تازه با saltهای ۶۱+؛ سپس بازبینی اینکه هیچ آیتم پایه‌ای جز پنجره
// عوض نشده است.
// ---------------------------------------------------------------------------
const DUR_SALTS = { a: 1, b: 9, c: 15, d: 21, p: 27 };
const BASE_COUNTS = { a: 8, b: 6, c: 6, d: 6, p: 8 };

function durItemsOf() {
  const rebuilt = [];
  for (const bandKey of ['a', 'b', 'c', 'd', 'p']) {
    const band = DUR_BANDS[bandKey];
    for (let i = 0; i < BASE_COUNTS[bandKey]; i++) {
      rebuilt.push(card('st' + bandKey + (i + 1), band, bandKey, DUR_SALTS[bandKey] + i, i, DUR_BANDS));
    }
  }
  for (let i = 0; i < items.length; i++) {
    const base = items[i];
    const reb = rebuilt[i];
    if (reb.id !== base.id || reb.correct !== base.correct || reb.stim.congruent !== base.stim.congruent ||
      reb.stim.word !== base.stim.word || reb.stim.ink !== base.stim.ink ||
      JSON.stringify(reb.options) !== JSON.stringify(base.options)) {
      throw new Error('آیتم پایه در بازتولید نسخهٔ آهسته تغییر کرده: ' + base.id);
    }
    if (reb.stim.window_ms <= base.stim.window_ms) {
      throw new Error('پنجرهٔ آهستهٔ آیتم پایه بلندتر نشده: ' + base.id);
    }
  }
  const extras = [];
  for (const bandKey of ['a', 'b', 'c', 'd', 'p']) {
    const band = DUR_BANDS[bandKey];
    for (let i = BASE_COUNTS[bandKey]; i < band.count; i++) {
      extras.push(card('st' + bandKey + (i + 1), band, bandKey, DUR_SALT_BASE + extras.length, i, DUR_BANDS));
    }
  }
  const dur = [];
  for (const bandKey of ['a', 'b', 'c', 'd']) {
    dur.push(...rebuilt.filter((it) => it.stim.band === bandKey && it.phase === 'train'));
    dur.push(...extras.filter((it) => it.stim.band === bandKey && it.phase === 'train'));
  }
  dur.push(...rebuilt.filter((it) => it.phase === 'probe'));
  dur.push(...extras.filter((it) => it.phase === 'probe'));
  for (const it of dur) {
    if (!(it.correct >= 0 && it.correct < it.options.length)) throw new Error('correct خارج از گزینه‌ها: ' + it.id);
    if (new Set(it.options).size !== it.options.length) throw new Error('گزینهٔ تکراری: ' + it.id);
    if (!(it.stim.window_ms >= 800 && it.stim.window_ms <= 8000)) throw new Error('پنجرهٔ خارج از کرانه: ' + it.id);
    if (!FA_OF[it.stim.ink]) throw new Error('جوهر ناشناخته: ' + it.id);
    if (it.stim.congruent !== (it.stim.word === FA_OF[it.stim.ink])) throw new Error('پرچم congruent ناهم‌خوان: ' + it.id);
  }
  if (new Set(dur.map((it) => it.id)).size !== dur.length) throw new Error('شناسهٔ تکراری آیتم بانک آهسته');
  if (!dur.slice(-12).every((it) => it.phase === 'probe')) throw new Error('پروب‌های بانک آهسته در انتها نیستند');
  return dur;
}

const DUR_ITEMS = durItemsOf();

// ---------------------------------------------------------------------------
// بانک «تداخل» نسخهٔ ۱٫۳٫۰ (موج گسترش بانک تداخل — 0164):
// گیت پذیرش سنجهٔ تداخل (G5، سند متخصص D3.1 — pure.ts INTERFERENCE_MIN_CONGRUENT_RT=8)
// در نسخهٔ ۱٫۲٫۰ هرگز برقرار نمی‌شد: پروب ۱۲ آیتمی فقط ۳ هم‌خوان دارد (stp1,4,6 —
// الگوی rare 'some' فقط اندیس‌های ۰/۳/۵ را هم‌خوان می‌کند) و شمار هم‌خوانِ سنجش‌پذیر
// سقف ۳ است. نسخهٔ تجویز کامنت G5 «حداقل ۱۲ هم‌خوان» است و سمت ناهم‌خوان هم به همان
// تراز می‌رود: پروب ۱۲ → ۲۴ (۱۲ هم‌خوان + ۱۲ ناهم‌خوان؛ بانک ۵۴ → ۶۶ آیتم).
// الگوی هم‌خوانی پروب فقط برای اندیس‌های ۱۲ به بعد گسترش یافت (i>=12 → هم‌خوان مگر
// i≡۱ mod 4 — نه هم‌خوان، نه rare) تا هیچ آیتم موجودی عوض نشود؛ شمار گزینه همچنان
// mixed46 با همان parity و آیتم‌های تازه stp13..stp24 با saltهای ۸۱ به بعد
// (ادامهٔ دنبالهٔ ۶۱+ موج آهسته که در stp12 روی ۸۰ خاتمه یافته) ساخته می‌شوند.
// ---------------------------------------------------------------------------
const INTER_PROBE_TOTAL = 24;
const INTER_SALT_BASE = 81;
const INTER_STAMP = '2026-12-12T00:00:00.000Z';

function interItemsOf() {
  const probes = [];
  for (let i = DUR_BANDS.p.count; i < INTER_PROBE_TOTAL; i++) {
    probes.push(card('stp' + (i + 1), DUR_BANDS.p, 'p', INTER_SALT_BASE + probes.length, i, DUR_BANDS));
  }
  for (const it of probes) {
    if (!(it.correct >= 0 && it.correct < it.options.length)) throw new Error('correct خارج از گزینه‌ها: ' + it.id);
    if (new Set(it.options).size !== it.options.length) throw new Error('گزینهٔ تکراری: ' + it.id);
    if (!(it.stim.window_ms >= 800 && it.stim.window_ms <= 8000)) throw new Error('پنجرهٔ خارج از کرانه: ' + it.id);
    if (!FA_OF[it.stim.ink]) throw new Error('جوهر ناشناخته: ' + it.id);
    if (it.stim.congruent !== (it.stim.word === FA_OF[it.stim.ink])) throw new Error('پرچم congruent ناهم‌خوان: ' + it.id);
  }
  const inter = [...DUR_ITEMS, ...probes];
  for (let k = 0; k < DUR_ITEMS.length; k++) {
    if (JSON.stringify(inter[k]) !== JSON.stringify(DUR_ITEMS[k])) {
      throw new Error('آیتم بانک آهسته در نسخهٔ تداخل تغییر کرده: ' + DUR_ITEMS[k].id);
    }
  }
  if (new Set(inter.map((it) => it.id)).size !== inter.length) throw new Error('شناسهٔ تکراری آیتم بانک تداخل');
  if (!inter.slice(-INTER_PROBE_TOTAL).every((it) => it.phase === 'probe')) throw new Error('پروب‌های بانک تداخل در انتها نیستند');
  const pInter = inter.filter((it) => it.phase === 'probe');
  const cong = pInter.filter((it) => it.stim.congruent === true).length;
  const inc = pInter.filter((it) => it.stim.congruent === false).length;
  if (cong < 12 || inc < 12) throw new Error('تراز تداخل بانک ناکافی است: هم‌خوان ' + cong + ' ناهم‌خوان ' + inc);
  return inter;
}

const INTER_ITEMS = interItemsOf();

function bodyOf(missionItems, afterCopy) {
  return {
    package_id: 'stroop1',
    goals: ['stroop_attention'],
    mastery: { threshold: 78, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [{
      id: 'stroop_v1', game: 'stroop', goal: 'stroop_attention', metric: 'accuracy_stroop',
      metrics: ['accuracy_stroop', 'median_rt_stroop', 'stroop_congruent_pct', 'stroop_incongruent_pct', 'stroop_interference_ms'],
      title: 'حقه‌باز رنگ‌ها',
      mastery: { threshold: 78, sessions: 2 },
      items: missionItems
    }],
    parent_copy: { before: 'این بازی تمرین توجه و دقت است، نه درمان.', after: afterCopy }
  };
}

const body = bodyOf(items, 'فردا ۱۰ دقیقه کافی است.');
const dose = { days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 };
const now = '2026-01-01T00:00:00.000Z';
const DUR_STAMP = '2026-12-11T00:00:00.000Z';

export const STROOP_BANKS = [{
  package_id: 'stroop1',
  version: '1.1.0',
  title_fa: 'توجه و تمرکز — حقه‌باز رنگ‌ها',
  evidence_level: 'B',
  status: 'published',
  dose,
  body
}];

export const STROOP_DURATION_BANK = {
  package_id: 'stroop1',
  version: '1.2.0',
  title_fa: 'توجه و تمرکز — حقه‌باز رنگ‌ها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: bodyOf(DUR_ITEMS, 'فردا ۱۵ دقیقه کافی است.')
};

const esc = (s) => s.replace(/'/g, "''");

function pkgRowOf(b, stamp) {
  return "  ('" + b.package_id + "', '" + b.version + "', '" + b.title_fa + "', '" + b.evidence_level +
    "', '" + esc(JSON.stringify(b.dose)) + "', '" + b.status + "', '" + esc(JSON.stringify(b.body)) +
    "', NULL, '" + stamp + "', '" + stamp + "')";
}

export function buildStroopSeedSql() {
  return `-- seed stroop1 ۱.۱.۰ «توجه و تمرکز — حقه‌باز رنگ‌ها» (idempotent) — ۱.۲۵.۵۱ سخت‌سازی میدانی
INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES
  ('accuracy_stroop', 'دقت لمس رنگ جوهر', 'percent', 1, 'auto', 'accuracy'),
  ('median_rt_stroop', 'میانهٔ زمان نخستین لمس', 'ms', 0, 'auto', 'median_rt');
INSERT OR REPLACE INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES
  ('stroop_attention', 'توجه و تمرکز — رنگ جوهر را بگیر', 'stroop1', 'accuracy_stroop', 4, 12);
INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES
${pkgRowOf(STROOP_BANKS[0], now)};
`;
}

export function buildStroopDurationSeedSql() {
  return [
    '-- 0157 — موج افزایش زمان تمرین‌ها — seed نسخهٔ ۱٫۲٫۰ بانک stroop1 «آهستهٔ کودک» — idempotent',
    '-- دستور کارفرما: «زمان تمرین‌ها کمه، مناسب بچه‌ها مخاطب ما نیست؛ زمان میتونه بیشتر بشه» — آموزش هر باند ۸/۶/۶/۶ → ۱۲/۱۰/۱۰/۱۰ و پروب ۸ → ۱۲ — بار هر مرحله: s1 شانزده→بیست‌وچهار، s2 بیست‌ودو→سی‌وچهار، s3 بیست‌وهشت→چهل‌وچهار، s4/s5 سی‌وچهار→پنجاه‌وچهار.',
    '-- پنجرهٔ محرک هر باند برای کودک نقص‌توجه بلندتر شد و شیب سختی a→d حفظ شد: a ۳۰۰۰→۳۸۰۰ · b ۲۸۰۰→۳۵۰۰ · c ۲۶۰۰→۳۲۰۰ · d ۲۴۰۰→۳۰۰۰ · p ۲۸۰۰→۳۴۰۰ (موتور سقف ۸۰۰۰ms — engine/session.js شاخهٔ choice زمان‌دار)؛ واژه/جوهر/گزینه‌ها هر آیتم پایه با همان salt عیناً برقرار است.',
    '-- بانک ۵۴ آیتمی — شناسه‌های پایه (sta1..8، stb1..6، stc1..6، std1..6، stp1..8) حفظ شده و تازه‌ها sta9..12، stb7..10، stc7..10، std7..10، stp9..12 با saltهای ۶۱+ ساخته می‌شوند.',
    '-- تولید قطعی: scripts/make-stroop-seed-sql.mjs --duration-v120 (mulberry32 تک‌منبع، seed ثابت + salt per item)؛ گیت طلایی: src/__tests__/duration-banks-golden.test.ts ↔ migrations/0157_stroop_bank_duration.sql',
    '-- کلید یکتای game_packages زوج (id,version) است — نسخه‌های 1.0.0 و 1.1.0 سرجایشان می‌مانند و تجویزهای قفل‌برنسخه باز می‌مانند؛ بدون حذف و بدون بازنشستگی (الگوی D7).',
    'INSERT OR REPLACE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at) VALUES',
    pkgRowOf(STROOP_DURATION_BANK, DUR_STAMP) + ';',
    "-- پیوند هدف با بسته (UPDATE گارددار، no-op روی نصب موجود):",
    "UPDATE game_goals SET package_id = 'stroop1'",
    "  WHERE id = 'stroop_attention' AND package_id <> 'stroop1';",
    ''
  ].join('\n');
}

export const STROOP_INTERFERENCE_BANK = {
  package_id: 'stroop1',
  version: '1.3.0',
  title_fa: 'توجه و تمرکز — حقه‌باز رنگ‌ها',
  evidence_level: 'B',
  status: 'published',
  dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 2, min_weeks: 4 },
  body: bodyOf(INTER_ITEMS, 'فردا ۱۵ دقیقه کافی است.')
};

function isMain() {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
}

if (isMain() && process.argv.includes('--duration-v120')) {
  const sql = buildStroopDurationSeedSql();
  process.stdout.write(sql);
  console.error('SQL ready — bytes:', sql.length, 'items:', DUR_ITEMS.length,
    '(train', DUR_ITEMS.filter((i) => i.phase === 'train').length,
    '/ probe', DUR_ITEMS.filter((i) => i.phase === 'probe').length + ')',
    'windows:', [...new Set(DUR_ITEMS.map((i) => i.stim.window_ms))].sort((a, b) => a - b).join(','));
} else if (isMain()) {
  const sql = buildStroopSeedSql();
  writeFileSync('/tmp/seed-stroop.sql', sql, 'utf8');
  console.log('SQL ready — bytes:', sql.length, 'items:', items.length,
    'windows:', [...new Set(items.map((i) => i.stim.window_ms))].join(','));
}

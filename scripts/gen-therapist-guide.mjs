#!/usr/bin/env node
/*
  gen-therapist-guide.mjs — مولد کاتالوگ ایستای «راهنمای درمانگر»
  خروجی: public/arcade/therapist-guide/index.html (کامیت می‌شود؛ صفحهٔ بدون JS با CSS درون‌خطی)
  قرارداد: docs/games/design/RECOMMENDER-AND-THERAPIST-GUIDE.fa.md بخش ب (ب-۱ تا ب-۶)
           + §۱.۹ و §۷ قرارداد موج (agent-ctx/wave-19-spec.md)
  ورودی‌های زنده: rehacom.js (REHACOM_GROUPS / ARCADE_GAMES ۴۸ / ROLE_LABELS / PATHWAY_SUGGEST)
                 + sd-exercises.js (SD_EXERCISES برای پاریتی tier/گروه/مدت)
                 + package.json (نسخهٔ مبدأ؛ بدون زمانِ اجرا تا خروجی متعین بماند)
  اجرا: node scripts/gen-therapist-guide.mjs — اجرای دوباره = بایت‌به‌بایت یکسان.
*/
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public/arcade/therapist-guide');
const OUT = join(OUT_DIR, 'index.html');

function fail(msg) {
  throw new Error('gen-therapist-guide: ' + msg);
}

/* ---------- تبدیل ارقام فارسی (متعین؛ عین faNum در rehacom.js) ---------- */
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function fa(input) {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------- ثابت‌های قراردادی (عین سند طراحی؛ مولد حدس نمی‌زند) ---------- */

/* نقشهٔ سنجهٔ اصلی — عین §۴ قرارداد موج و بند الف-۵ سند طراحی (۶ ردیف قدیمی؛ ۴۰ تمرین
   باشگاه روی ردیف مشترک score_raw می‌نشینند) */
const METRIC_MAP = {
  'alertness-fa': { key: 'srt_median_ms', label: 'میانهٔ زمان واکنش ساده', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  'vigilance-fa': { key: 'vg_inhib_rate', label: 'نرخ بازداری پاسخ نادرست', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'stop-signal-fa': { key: 'ssrt_ms', label: 'سرعت توقف پاسخ', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  'spatial-nback-fa': { key: 'nb_accuracy', label: 'دقت حافظهٔ مکان', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'trail-fa': { key: 'tr_wrong_taps', label: 'شمار ضربهٔ اشتباه', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  'pursuit-rotor-fa': { key: 'pr_on_target_mean', label: 'نرخ ماندن روی هدف', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'pinball-recall-fa': { key: 'pb_accuracy', label: 'نرخ پیش‌گویی درست مسیر', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'train-of-thoughts-fa': { key: 'tt_accuracy', label: 'دقت رساندن قطار', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  /* موج ۱.۲۷.۱۶۰ — دو شولتهٔ تازه؛ سنجهٔ اصلی شمار لمس نادرست (مثل اصلِ بازی: شمارش خطاها، بدون تایمر) */
  'schulte-table-fa': { key: 'st_wrong_taps', label: 'شمار لمس نادرست', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  'rotating-schulte-fa': { key: 'rs_wrong_taps', label: 'شمار لمس نادرست', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی؛ هم‌بایت با PRIMARY_METRIC در progress.ts */
  'baby-animal-fa': { key: 'bm_moves', label: 'شمار حرکت جفت‌یابی', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' },
  'fish-trace-fa': { key: 'ft_hits', label: 'ماهی هدف پیدا شده', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'frog-memory-fa': { key: 'fg_top_level', label: 'بالاترین مرحلهٔ پرش قورباغه', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'peripheral-speed-fa': { key: 'ps_both_correct', label: 'آزمود کامل مرکز و پیرامون', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی؛ هم‌بایت با PRIMARY_METRIC در progress.ts */
  'counting-boxes-fa': { key: 'cb_correct', label: 'پاسخ درست شمارش مکعب‌ها', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' },
  'challenge-10-seconds-fa': { key: 'c10_error_ms', label: 'خطای زمان در توقف ده ثانیه', dir: 'lower', dirFa: 'بهبود یعنی کاهش این عدد', dirCol: 'کاهش' }
};
const SD_METRIC = { key: 'score_raw', label: 'امتیاز تمرین', dir: 'higher', dirFa: 'بهبود یعنی افزایش این عدد', dirCol: 'افزایش' };

/* توصیف‌های گروهی «چه چیزی را تمرین می‌کند» — عین بند ب-۲ (۱۰ متن قطعی؛ موج ۱.۲۷.۱۶۳: نُه گروه زنده) */
const GROUP_TRAIN_DESC = {
  attention: 'تمرکز روی محرک هدف، بی‌اعتنایی به مزاحم‌ها، بازداری پاسخ نادرست و دنبال‌کردن هم‌زمان چند شیء.',
  speed: 'کوتاه‌کردن فاصلهٔ دیدن تا واکنش؛ تصمیم و پاسخ سریع در برابر محرک ساده یا انتخابی.',
  memory: 'نگه‌داشتن و به‌روزرسانی اطلاعات در حافظهٔ فعال، جاانداختن مکان و ترتیب، و بازیابی جفت‌ها، واژه‌ها و داستان‌ها.',
  executive: 'برنامه‌ریزی گام‌به‌گام، تغییر قانون در لحظه، بازداری پاسخ نادرست و حل مسئلهٔ منطقی و دنباله‌یابی.',
  spatial: 'چرخاندن شکل در ذهن، ساختن الگو از قطعه‌ها و خواندن ماتریس‌ها و شبکه‌های فضایی.',
  visualmotor: 'هماهنگی چشم و دست، هم‌کاری دو دست با هم و حفظ ریتم، دقت و کنترل حرکت.',
  numeric: 'حس عددی، تخمین کمیت، محاسبهٔ ذهنی و استنتاج منطقی روی الگوها.',
  reading: 'روانی کلامی و بازیابی سریع واژه، ساخت واژه از حروف درهم و تندخوانی.',
  family: 'فعالیت‌های تکمیلی پایبندی خانواده — در کاتالوگ فعلی تمرینی ندارد.',
  general: 'ادراک زمان و شمارش درونی؛ به‌کارگیری توجه پایدار و بازداری توقف شتاب‌زده بدون نشانهٔ بیرونی.'
};

/* مأخذ پارادایم ۴۰ تمرین باشگاه ذهن — عین ستون «مبنای علمی» §۴ سند
   docs/games/SCIENTIFIC-TAXONOMY.fa.md (تست طلایی ۴۰ مقدار را می‌بندد) */
const PARADIGM_REFS = {
  glance: 'UFOV — Ball & Owsley 1993 · کارآزمایی ACTIVE',
  reaction: 'زمان واکنش ساده — Donders 1868',
  reflex: 'زمان واکنش انتخابی — Donders 1868',
  path: 'Trail Making — Reitan 1958',
  binding: 'اتصال ویژگی — Treisman & Gelade 1980',
  flanker: 'فلنکر — Eriksen & Eriksen 1974',
  gonogo: 'بازداری پاسخ برو/نرو — Donders (c-task)',
  msit: 'MSIT — Bush 2003/2006 (فعال‌سازی ACC)',
  pilot: 'پارادایم چندکارگی — تقسیم توجه',
  radar: 'تعقیب چندشیء — Pylyshyn & Storm 1988',
  clash: 'استروپ — Stroop 1935',
  switch: 'تغییر برداری — Monsell 2003',
  sorting: 'WCST — Grant & Berg 1948',
  towers: 'برج لندن — Shallice 1982',
  resources: 'برنامه‌ریزی عملی — بودجه‌بندی',
  echo: 'ن‌پشت دوتایی — Jaeggi 2008',
  grid: 'بلوک‌های کورسی — Corsi 1972',
  digits: 'فراخنای جاری — به‌روزرسانی حافظهٔ کاری',
  span: 'فراخنای ارقام — Wechsler (WAIS)',
  vault: 'حافظهٔ کلامی واژه‌محور — RAVLT‌گونه',
  pairs: 'جفت‌انجام — Paired Associates',
  stories: 'حافظهٔ روایی — RBMT',
  memoria: 'شناخت دیداری — حافظهٔ کارت',
  rotate: 'چرخش ذهنی — Shepard & Metzler 1971',
  matrix: 'فراخنای فضایی — کورسی‌گونه',
  nonogram: 'نونوگرام — استدلال فضایی‌عددی',
  tangram: 'تنگرام — ساخت دیداری‌ساختنی',
  odd: 'استدلال سیال — odd-one-out (Gf)',
  crackTheCode: 'استنتاج منطقی — Mastermind‌گونه',
  game2048: 'برنامه‌ریزی عددی — 2048',
  dots: 'حاسهٔ تقریبی — ANS',
  math: 'حساب ذهنی — بازیابی واقعیت حساب',
  anagrams: 'واژه‌سازی — روانی کلامی',
  fluency: 'روانی کلامی — آوایی/معنایی',
  reading: 'سرعت خواندن — واژگانی',
  crossMove: 'هماهنگی دوسویه — عبور خط میانی',
  dualTask: 'دوکارگی دوسویه — موتور-موتور',
  rhythm: 'هم‌زمان‌سازی ریتمی دوسویه',
  swipePattern: 'کنترل موتور دوسویه',
  tapSeq: 'توالی ضربهٔ دوسویه — دیادیکوکینزی'
};

/* عنوان فعالیت kind — نقشهٔ هفت‌کلیدی بند الف-۲-۲ (معادل KIND_RECIPE_TITLES) */
const KIND_RECIPE_TITLES = {
  gonogo: 'برو / نرو',
  scan: 'جست‌وجوی توجه',
  stroop: 'تداخل رنگ-واژه (استروپ)',
  flanker: 'حذف مزاحم (فلانکر)',
  nback: 'حافظهٔ کاری توالی (ان‌بک)',
  corsi: 'بلوک‌های مکان (کورسی)',
  span: 'فراخنای ارقام'
};

/* جدول معنای اسلات‌ها — ثابتِ SLOT_RANGE/SLOT_CAPACITY در session-mode (بند ب-۳؛
   تغییر آیندهٔ آن ثابت‌ها باید با به‌روزرسانی همین جدول همراه شود — تست طلایی سطرها را می‌بندد) */
const SLOT_SEMANTICS = [
  { slot: 'warmup', label: 'گرم‌کردن', range: '۲ تا ۴ دقیقه', capacity: '۱ فعالیت', role: 'آماده‌سازی و بیدارسازی؛ بازی کوتاه با بار خطا کم' },
  { slot: 'main', label: 'بلوک اصلی', range: '۱۰ تا ۲۰ دقیقه', capacity: 'حداکثر ۲ فعالیت', role: 'هستهٔ درمان؛ تمرین‌های گروه‌های هدف پرونده' },
  { slot: 'closing', label: 'خاتمه‌کننده', range: '۲ تا ۴ دقیقه', capacity: '۱ فعالیت', role: 'پایان‌بندی رضایت‌بخش؛ معمولاً بازی دیداری‌حرکتی' }
];

/* عنوان چهار جدول مسیر باندی (مبدأ داده: PATHWAY_SUGGEST زندهٔ rehacom.js) */
const BAND_TITLES = {
  all: 'همهٔ سن‌ها (بر پایهٔ نردبان ۷ تا ۱۲ سال)',
  band4_6: '۴ تا ۶ سال',
  band7_12: '۷ تا ۱۲ سال',
  band13_15: '۱۳ تا ۱۵ سال (روی نردبان ۷ تا ۱۲)'
};
const BAND_ORDER = ['all', 'band4_6', 'band7_12', 'band13_15'];

/* گیت پاریتی داده — عدد tier در rehacom ↔ حرف tier در sd-exercises (داده‌ها پابرجا؛ نمایش UI حذف شده است) */
const NUM2TIER = { 1: 'A', 2: 'B', 3: 'C' };

/* سه فایل فونت وارسی‌شدهٔ public/assets/fonts (الگوی sd-shell.css) */
const FONT_FILES = ['vazirmatn-fa-regular.woff2', 'vazirmatn-fa-bold.woff2', 'Vazirmatn-Variable.woff2'];

/* ---------- ورودی‌های زنده ---------- */
for (const f of FONT_FILES) {
  if (!existsSync(join(ROOT, 'public/assets/fonts', f))) fail('فایل فونت یافت نشد: public/assets/fonts/' + f);
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version ?? '')) fail('نسخهٔ package.json نامعتبر است: ' + pkg.version);
const versionFa = fa(pkg.version);

const rehacom = await import(pathToFileURL(join(ROOT, 'public/assets/js/rehacom.js')).href);
const sdMod = await import(pathToFileURL(join(ROOT, 'public/assets/js/sd-exercises.js')).href);
const { REHACOM_GROUPS, REHACOM_GROUP_BY_ID, ARCADE_GAMES, ROLE_LABELS, ROLE_RANK, PATHWAY_SUGGEST } = rehacom;
const { SD_EXERCISES } = sdMod;

const GROUP_TITLE = Object.fromEntries(REHACOM_GROUPS.map((g) => [g.id, g.title]));
const ARCADE_BY_SLUG = new Map(ARCADE_GAMES.map((g) => [g.slug, g]));
const SD_BY_ID = new Map(SD_EXERCISES.map((e) => [e.id, e]));
const SLOT_BY_ID = Object.fromEntries(SLOT_SEMANTICS.map((s) => [s.slot, s]));
const ROLE_ORDER = Object.keys(ROLE_RANK).sort((a, b) => ROLE_RANK[a] - ROLE_RANK[b]);

/* metric هر اسلاگ: ۶ قدیمی از ردیف خودش، ۴۰ باشگاه از ردیف مشترک score_raw */
function metricOf(slug) {
  return METRIC_MAP[slug] ?? SD_METRIC;
}

/* ---------- گیت‌های ساخت (fail-hard) ---------- */
if (ARCADE_GAMES.length !== 56) fail('طول ARCADE_GAMES = ' + ARCADE_GAMES.length + ' — قرارداد موج ۵۶ است (۵۰ + چهار بازی موج ۱۶۲ + دو بازی میانهٔ موج ۱۶۳)');
if (SD_EXERCISES.length !== 40) fail('طول SD_EXERCISES = ' + SD_EXERCISES.length + ' — انتظار ۴۰ تمرین باشگاه');

const seenSlugs = new Set();
for (const g of ARCADE_GAMES) {
  if (seenSlugs.has(g.slug)) fail('اسلاگ تکراری در ARCADE_GAMES: ' + g.slug);
  seenSlugs.add(g.slug);
  if (!GROUP_TITLE[g.group]) fail('گروه ناشناختهٔ REHACOM_GROUPS: ' + g.slug + ' → ' + g.group);
  if (!Number.isInteger(g.minutes?.min) || !Number.isInteger(g.minutes?.max) || g.minutes.min > g.minutes.max) {
    fail('شکل minutes نامعتبر: ' + g.slug);
  }
  if (!metricOf(g.slug)) fail('سنجهٔ ناشناخته در نقشهٔ §۴: ' + g.slug);
  const m = g.slug.match(/^sd-(.+)-fa$/);
  if (m) {
    const ex = SD_BY_ID.get(m[1]);
    if (!ex) fail('اسلاگ در sd-exercises.js یافت نشد: ' + g.slug);
    if (NUM2TIER[g.tier] !== ex.tier) {
      fail('ناهم‌پاریتی tier (عدد rehacom ↔ حرف sd-exercises): ' + g.slug + ' — ' + g.tier + ' ↔ ' + ex.tier);
    }
    if (g.group !== ex.group) fail('ناهم‌پاریتی گروه: ' + g.slug + ' — ' + g.group + ' ↔ ' + ex.group);
    if (g.minutes.min !== ex.minutes[0] || g.minutes.max !== ex.minutes[1]) {
      fail('ناهم‌پاریتی مدت: ' + g.slug + ' — [' + g.minutes.min + ',' + g.minutes.max + '] ↔ [' + ex.minutes[0] + ',' + ex.minutes[1] + ']');
    }
    if (!PARADIGM_REFS[m[1]]) fail('PARADIGM_REFS بدون تمرین: ' + g.slug);
    if (g.roles.some((r) => !ROLE_LABELS[r])) fail('نقش ناشناخته: ' + g.slug);
  } else {
    if (!g.reha) fail('فیلد reha خالی برای بازی قدیمی: ' + g.slug);
    if (!g.source) fail('فیلد source خالی برای بازی قدیمی: ' + g.slug);
    if (!Number.isInteger(g.ages?.min) || !Number.isInteger(g.ages?.max)) fail('شکل ages نامعتبر: ' + g.slug);
    if (!Array.isArray(g.roles) || !g.roles.length || g.roles.some((r) => !ROLE_LABELS[r])) fail('نقش‌های نامعتبر: ' + g.slug);
  }
}
const expectedSdIds = ARCADE_GAMES
  .filter((g) => /^sd-(.+)-fa$/.test(g.slug))
  .map((g) => g.slug.match(/^sd-(.+)-fa$/)[1])
  .sort();
const actualSdIds = Object.keys(PARADIGM_REFS).sort();
if (JSON.stringify(expectedSdIds) !== JSON.stringify(actualSdIds)) {
  fail('PARADIGM_REFS ناهم‌پوشان با ۴۰ تمرین باشگاه — تفاوت: ' +
    expectedSdIds.filter((x) => !actualSdIds.includes(x)).concat(actualSdIds.filter((x) => !expectedSdIds.includes(x))).join(', '));
}
for (const [band, rows] of Object.entries(PATHWAY_SUGGEST)) {
  if (!BAND_TITLES[band]) fail('باند ناشناخته در PATHWAY_SUGGEST: ' + band);
  if (!Array.isArray(rows) || !rows.length) fail('مسیر باندی خالی: ' + band);
  for (const r of rows) {
    if (!SLOT_BY_ID[r.slot]) fail('اسلات ناشناخته در مسیر ' + band + ': ' + r.slot);
    if (r.type === 'arcade') {
      if (!ARCADE_BY_SLUG.has(r.ref)) fail('ref بازی ناشناخته در مسیر ' + band + ': ' + r.ref);
    } else if (r.type === 'kind') {
      if (!KIND_RECIPE_TITLES[r.ref]) fail('ref kind ناشناخته در مسیر ' + band + ': ' + r.ref);
    } else {
      fail('نوع ناشناخته در مسیر ' + band + ': ' + r.type);
    }
    if (!Number.isInteger(r.minutes?.[0]) || !Number.isInteger(r.minutes?.[1]) || r.minutes[0] > r.minutes[1]) {
      fail('شکل minutes نامعتبر در مسیر ' + band + ': ' + r.ref);
    }
  }
}

/* ---------- قالب‌بندی رشته‌های مشترک ---------- */
function minutesFa(min, max) {
  return min === max ? 'حدود ' + fa(min) + ' دقیقه' : fa(min) + ' تا ' + fa(max) + ' دقیقه';
}
function rolesFa(roles) {
  const ordered = ROLE_ORDER.filter((r) => roles.includes(r));
  return ordered.map((r) => ROLE_LABELS[r]).join('، ');
}
function kindTitleOf(ref) {
  return KIND_RECIPE_TITLES[ref] ?? 'فعالیت بستهٔ هم‌نقش';
}

/* ---------- کارت هر تمرین (قالب بند ب-۲) ---------- */
function exerciseCard(g) {
  const metric = metricOf(g.slug);
  const sd = /^sd-(.+)-fa$/.exec(g.slug);
  const facts = [
    '<span class="ex__group">گروه: ' + esc(GROUP_TITLE[g.group]) + '</span>',
    '<span class="ex__minutes">' + esc(minutesFa(g.minutes.min, g.minutes.max)) + '</span>'
  ];

  const agesLine = sd
    ? '<p class="ex__ages">مناسب همهٔ سنین</p>'
    : '<p class="ex__ages">باند سنی: ' + fa(g.ages.min) + ' تا ' + fa(g.ages.max) + ' سال · نقش در جلسه: ' + esc(rolesFa(g.roles)) + '</p>';

  const refText = sd
    ? PARADIGM_REFS[sd[1]]
    : g.reha + ' · ' + g.source;

  return [
    '<article class="ex" id="ex-' + esc(g.slug) + '">',
    '  <h3 class="ex__name">' + esc(g.titleFa) + '</h3>',
    '  <p class="ex__facts">' + facts.join(' ') + '</p>',
    '  <p class="ex__train"><b>چه چیزی را تمرین می‌کند:</b> ' + esc(GROUP_TRAIN_DESC[g.group]) + '</p>',
    '  <p class="ex__metric"><b>سنجهٔ کلیدی و جهت بهبود:</b> ' + esc(metric.label) + ' — ' + esc(metric.dirFa) + '</p>',
    agesLine,
    '  <p class="ex__ref">مأخذ پارادایم: <span dir="ltr">' + esc(refText) + '</span></p>',
    '</article>'
  ].join('\n');
}

/* ---------- بخش ۴: هشت زیربخش گروه (به‌ترتیب رسمی REHACOM_GROUPS) ---------- */
function groupSections() {
  const out = [];
  for (const grp of REHACOM_GROUPS) {
    const games = ARCADE_GAMES.filter((g) => g.group === grp.id);
    if (!games.length) continue; // فقط گروه‌های دارای تمرین
    out.push([
      '<section class="g" id="g-' + esc(grp.id) + '">',
      '  <h3 class="g-title">' + esc(grp.title) + '</h3>',
      '  <p class="g-desc">' + esc(grp.desc).replace(/([A-Za-z][A-Za-z]*)/g, '<span dir="ltr">$1</span>') + ' · ' + fa(games.length) + ' تمرین</p>',
      games.map(exerciseCard).join('\n'),
      '</section>'
    ].join('\n'));
  }
  return out.join('\n');
}

/* ---------- بخش ۳: جدول اسلات‌ها + چهار جدول باندی از PATHWAY_SUGGEST زنده ---------- */
function layoutSection() {
  const slotRows = SLOT_SEMANTICS.map((s) =>
    '<tr><td><span dir="ltr">' + s.slot + '</span></td><td>' + esc(s.label) + '</td><td>' + s.range + '</td><td>' + esc(s.capacity) + '</td><td>' + esc(s.role) + '</td></tr>'
  ).join('\n');
  const slotTable = [
    '<h3>معنای اسلات‌ها</h3>',
    '<table class="slot-table" data-rows="3">',
    '  <thead><tr><th>اسلات</th><th>برچسب</th><th>بازهٔ زمانی</th><th>ظرفیت</th><th>نقش در جلسه</th></tr></thead>',
    '  <tbody>',
    slotRows,
    '  </tbody>',
    '</table>'
  ].join('\n');

  const tables = BAND_ORDER.map((band) => {
    const rows = PATHWAY_SUGGEST[band];
    const trs = rows.map((r) => {
      const title = r.type === 'arcade' ? ARCADE_BY_SLUG.get(r.ref).titleFa : kindTitleOf(r.ref);
      const typeFa = r.type === 'arcade' ? 'تمرین مستقل' : 'بستهٔ تمرین بانک';
      return '<tr><td>' + esc(SLOT_BY_ID[r.slot].label) + '</td><td>' + esc(title) + '</td><td>' + typeFa + '</td><td>' + esc(minutesFa(r.minutes[0], r.minutes[1])) + '</td></tr>';
    }).join('\n');
    return [
      '<table class="slot-table" data-band="' + band + '" data-rows="' + rows.length + '">',
      '  <caption>' + esc(BAND_TITLES[band]) + '</caption>',
      '  <thead><tr><th>اسلات</th><th>فعالیت</th><th>نوع</th><th>مدت</th></tr></thead>',
      '  <tbody>',
      trs,
      '  </tbody>',
      '</table>'
    ].join('\n');
  }).join('\n');

  return [
    slotTable,
    '<h3>مسیر پیشنهادی بر پایهٔ باند سنی</h3>',
    tables,
    '<p>این جدول‌ها همان پیشنهادی است که «حالت جلسه» با دکمهٔ «پیشنهاد خودکار» و کارت «پیشنهاد تمرین بر پایهٔ پرونده» در پرونده‌های بی‌سابقه می‌چینند؛ انتخاب نهایی با درمانگر است.</p>',
    '<p class="note">یادداشت: هر اسلات تا ظرفیت خودش از بالای جدول پر می‌شود؛ سطرهای سرریزِ یک اسلات (مثلاً دو سطر خاتمه‌کننده در جدول ۴ تا ۶ سال) «جایگزینِ تمرین اول» هستند و اگر فعالیت سطر اول در بانک موجود نباشد به‌جای آن می‌نشینند.</p>'
  ].join('\n');
}

/* ---------- بخش ۵: خواندن گزارش پیشرفت ---------- */
function readingSection() {
  const oldSlugs = ['alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'spatial-nback-fa', 'trail-fa', 'pursuit-rotor-fa', 'pinball-recall-fa', 'train-of-thoughts-fa'];
  const metricRows = oldSlugs.map((slug) => {
    const g = ARCADE_BY_SLUG.get(slug);
    const m = metricOf(slug);
    return '<tr><td>' + esc(g.titleFa) + '</td><td>' + esc(m.label) + '</td><td>' + esc(m.dirCol) + '</td></tr>';
  });
  metricRows.push('<tr><td>تمام تمرین‌های باشگاه ذهن (' + fa(40) + ' تمرین)</td><td>' + esc(SD_METRIC.label) + '</td><td>' + esc(SD_METRIC.dirCol) + '</td></tr>');

  const flags = [
    { kind: 'long_gap', msg: '۲ هفته از آخرین تمرین گذشته است', mean: 'سه اجرا یا بیشتر ثبت شده و دست‌کم ۱۴ روز از آخرین تمرین گذشته است.' },
    { kind: 'abandoned_streak', msg: 'دو اجرای آخر ناتمام مانده‌اند', mean: 'دو اجرای پیاپیِ آخر بدون پایان‌بردن تمرین رها شده‌اند.' },
    { kind: 'no_history', msg: 'هنوز نتیجه‌ای برای این پرونده ثبت نشده است', mean: 'هیچ اجرایی از طریق «حالت جلسه» برای این پرونده ثبت نشده است.' }
  ];
  const flagRows = flags.map((f) =>
    '<tr data-kind="' + f.kind + '"><td>' + esc(f.msg) + '</td><td>' + esc(f.mean) + '</td></tr>'
  ).join('\n');

  return [
    '<p>سنجهٔ اصلی هر فعالیت و جهت بهبودش در جدول زیر آمده است. در سنجه‌های زمانی و خطا، بهبود یعنی کوچک‌شدن عدد؛ در دقت و امتیاز، بزرگ‌شدن.</p>',
    '<table class="metric-table" data-rows="9">',
    '  <thead><tr><th>تمرین</th><th>سنجهٔ کلیدی</th><th>جهت بهبود</th></tr></thead>',
    '  <tbody>',
    metricRows.join('\n'),
    '  </tbody>',
    '</table>',
    '<h3>پرچم‌های دیده‌بانی</h3>',
    '<table class="flag-table" data-rows="3">',
    '  <thead><tr><th>جملهٔ پرچم</th><th>معنی برای درمانگر</th></tr></thead>',
    '  <tbody>',
    flagRows,
    '  </tbody>',
    '</table>',
    '<p>تاریخ‌ها در گزارش پیشرفت جلالی‌اند و مقادیر با واحد فارسی (میلی‌ثانیه، درصد، ضربه، امتیاز) نمایش داده می‌شوند.</p>',
    '<p class="pinned">این گزارش ابزار پیگیری است، نه تشخیص.</p>'
  ].join('\n');
}

/* ---------- فهرست محتوا (بند ب-۶ — در چاپ می‌ماند) ---------- */
function toc() {
  const groups = REHACOM_GROUPS
    .filter((g) => ARCADE_GAMES.some((x) => x.group === g.id))
    .map((g) => '<li><a href="#g-' + esc(g.id) + '">' + esc(g.title) + '</a></li>')
    .join('\n');
  return [
    '<nav class="toc" aria-label="فهرست">',
    '  <p class="toc__title">فهرست</p>',
    '  <ul>',
    '    <li><a href="#sec-audience">این کاتالوگ برای چه کسی است</a></li>',
    '    <li><a href="#sec-record">نتیجه چگونه ثبت می‌شود</a></li>',
    '    <li><a href="#sec-layout">چیدمان جلسه</a></li>',
    '    <li><a href="#sec-exercises">تمرین‌های کاتالوگ بر پایهٔ گروه</a>',
    '      <ul>',
    groups,
    '      </ul>',
    '    </li>',
    '    <li><a href="#sec-reading">خواندن گزارش پیشرفت</a></li>',
    '    <li><a href="#sec-caution">محتاط باشید</a></li>',
    '  </ul>',
    '</nav>'
  ].join('\n');
}

/* ---------- CSS درون‌خطی (بند ب-۱ و ب-۶؛ بدون فایل بیرونی) ---------- */
function inlineCss() {
  return `    @font-face { font-family: 'Vazirmatn'; font-style: normal; font-weight: 400; font-display: swap;
      src: url('/assets/fonts/vazirmatn-fa-regular.woff2') format('woff2'); }
    @font-face { font-family: 'Vazirmatn'; font-style: normal; font-weight: 700; font-display: swap;
      src: url('/assets/fonts/vazirmatn-fa-bold.woff2') format('woff2'); }
    @font-face { font-family: 'Vazirmatn'; font-style: normal; font-weight: 100 900; font-display: swap;
      src: url('/assets/fonts/Vazirmatn-Variable.woff2') format('woff2-variations'); }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; background: #f4f5fb; color: #1f2430; font-family: Vazirmatn, Tahoma, system-ui, sans-serif; font-size: 15px; line-height: 1.9; }
    .wrap { max-width: 960px; margin-inline: auto; padding: 24px 16px 72px; }
    h1 { font-size: 22px; margin: 0 0 6px; }
    h2 { font-size: 18px; margin: 0 0 12px; padding-inline-start: 10px; border-inline-start: 4px solid #E4AA46; }
    h3 { font-size: 16px; margin: 20px 0 8px; }
    .stamp { color: #555b6e; font-size: 13px; margin: 0 0 20px; }
    .toc { background: #fff; border: 1px solid #d9dce6; border-radius: 12px; padding: 14px 18px; margin: 0 0 22px; }
    .toc__title { margin: 0 0 6px; font-weight: 700; }
    .toc ul { margin: 0; padding-inline-start: 22px; }
    .toc a { color: #1f2430; }
    section { background: #fff; border: 1px solid #d9dce6; border-radius: 12px; padding: 18px 20px; margin: 0 0 18px; }
    section section { background: transparent; border: 0; border-top: 1px dashed #d9dce6; border-radius: 0; padding: 14px 0 0; margin: 18px 0 8px; }
    .g-title { margin: 0 0 4px; }
    .g-desc { color: #555b6e; font-size: 14px; margin: 0 0 14px; }
    article.ex { border: 1px solid #d9dce6; border-radius: 10px; padding: 12px 16px; margin: 0 0 12px; background: #fbfbfe; }
    .ex__name { margin: 0 0 8px; }
    .ex__facts { margin: 0 0 8px; display: flex; flex-wrap: wrap; gap: 6px; }
    .ex__facts span { border: 1px solid #c9cdda; border-radius: 999px; padding: 1px 10px; font-size: 12.5px; background: #fff; }
    .ex__train, .ex__metric, .ex__ages { margin: 4px 0; }
    .ex__ref { color: #555b6e; font-size: 13px; margin: 6px 0 0; }
    .pinned { border: 1px solid #c9cdda; border-radius: 10px; padding: 10px 14px; margin: 16px 0 0; background: #fbfbfe; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: 14px; }
    caption { caption-side: top; text-align: start; font-weight: 700; padding: 4px 0; }
    th, td { border: 1px solid #c9cdda; padding: 6px 10px; text-align: start; vertical-align: top; }
    th { background: #eef0f6; }
    .note { color: #555b6e; font-size: 13.5px; }
    ol.steps { margin: 8px 0; padding-inline-start: 24px; }
    @media print {
      body { background: #fff; font-size: 11.5pt; }
      h1 { font-size: 16pt; }
      h2 { font-size: 13pt; }
      h3 { font-size: 12pt; }
      table { font-size: 10.5pt; }
      article.ex, tr, .slot-table { break-inside: avoid; }
      section { break-before: auto; background: #fff; border: 0; padding: 0; margin: 0 0 14px; }
      .toc a { text-decoration: none; color: inherit; }
      .stamp { color: inherit; }
    }
    @page { margin: 14mm; }`;
}

/* ---------- مونتاژ سند نهایی ---------- */
const doc = `<!doctype html>
<html lang="fa" dir="rtl">
<!-- خروجیِ مولد scripts/gen-therapist-guide.mjs — دستی ویرایش نشود؛ با اجرای مولد بازتولید می‌شود -->
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>راهنمای درمانگر — کاتالوگ تمرین‌های مرکز</title>
  <style>
${inlineCss()}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>راهنمای درمانگر — کاتالوگ تمرین‌های مرکز</h1>
    <p class="stamp">نسخهٔ مبدأ: ${versionFa} · منبع داده: rehacom.js + sd-exercises.js · ${fa(ARCADE_GAMES.length)} تمرین زنده</p>
${toc()}
    <section id="sec-audience">
      <h2>این کاتالوگ برای چه کسی است</h2>
      <p>این کاتالوگ برای درمانگرِ مرکز نوشته شده است؛ فهرست کامل ${fa(ARCADE_GAMES.length)} فعالیت زندهٔ کاتالوگ تمرین‌ها و باشگاه ذهن با گروه علمی، مدت و سنجهٔ اصلی هر تمرین. گردش کار درمانگر سه گام است: انتخاب تمرین از همین کاتالوگ بر پایهٔ هدف پرونده؛ صدور آن برای کودک از «حالت جلسه» در صفحهٔ بازی‌ها؛ و پیگیری روند در کارت «گزارش پیشرفت» پروندهٔ دانش‌آموز. این صفحه بدون اسکریپت است و برای همراه‌بردن به جلسه چاپ می‌شود.</p>
    </section>
    <section id="sec-record">
      <h2>نتیجه چگونه ثبت می‌شود</h2>
      <ol class="steps">
        <li>صدور جلسه: درمانگر در «حالت جلسه» صفحهٔ بازی‌ها اسلات‌های گرم‌کردن، بلوک اصلی و خاتمه‌کننده را با فعالیت‌های همین کاتالوگ پر می‌کند و جلسه را صادر می‌کند.</li>
        <li>اجرای کودک: فعالیت روی همان دستگاه مرکز و در قالب پخش‌کنندهٔ جلسه اجرا می‌شود.</li>
        <li>ثبت خودکار نتیجه: با پایان هر فعالیت، نتیجهٔ استاندارد (سنجهٔ اصلی، مدت و وضعیت اتمام) بی‌هیچ ثبت دستی در پرونده می‌نشیند.</li>
        <li>گزارش پیشرفت: روند جلسه‌به‌جلسه در کارت «گزارش پیشرفت» پروندهٔ دانش‌آموز دیده می‌شود.</li>
      </ol>
      <p class="note">نتیجهٔ تمرین‌های باشگاه ذهن فقط از طریق جلسهٔ درمانگر در پرونده می‌نشیند؛ هیچ ثبت دستی لازم نیست.</p>
    </section>
    <section id="sec-layout">
      <h2>چیدمان جلسه</h2>
      <p>هر جلسهٔ تمرین از سه اسلات ساخته می‌شود: گرم‌کردن، بلوک اصلی و خاتمه‌کننده.</p>
${layoutSection()}
    </section>
    <section id="sec-exercises">
      <h2>تمرین‌های کاتالوگ بر پایهٔ گروه</h2>
      <p>${fa(ARCADE_GAMES.length)} فعالیت زنده در ${fa(REHACOM_GROUPS.filter((g) => ARCADE_GAMES.some((x) => x.group === g.id)).length)} گروه علمی مرکز؛ ترتیب تمرین‌ها در هر گروه همان ترتیب کاتالوگ است.</p>
${groupSections()}
    </section>
    <section id="sec-reading">
      <h2>خواندن گزارش پیشرفت</h2>
${readingSection()}
    </section>
    <section id="sec-caution">
      <h2>محتاط باشید</h2>
      <p>هیچ تمرینی «درمان» قلمداد نمی‌شود؛ سنجه‌ها و پرچم‌های این راهنما فقط ابزار پیگیری روند هستند و انتخاب نهایی تمرین و تفسیر گزارش همیشه با درمانگر است.</p>
      <p class="pinned">این گزارش ابزار پیگیری است، نه تشخیص.</p>
    </section>
  </div>
</body>
</html>
`;

/* ---------- خودوارسی‌های خروجی (گیت طلایی پیش از نوشتن) ---------- */
if (doc.length < 1000) fail('خروجی غیرعادی کوتاه است');
if (/&lt;script/i.test(doc) || /<script/i.test(doc)) fail('خروجی نباید تگ script داشته باشد');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2705}\u{274C}\u{26A0}\u{FE0F}\u{2B50}\u{2728}\u{2764}\u{2139}\u{23E9}-\u{23FA}\u{25AA}\u{25AB}\u{25B6}\u{25C0}\u{2934}\u{2935}\u{3030}\u{303D}\u{3297}\u{3299}]/u;
if (EMOJI.test(doc)) fail('خروجی نباید اموجی داشته باشد (گیت ضد-slop ریشهٔ public/arcade را می‌پیماید)');
if ((doc.match(/@font-face/g) ?? []).length !== 3) fail('شمار @font-face باید ۳ باشد');
if ((doc.match(/data-band="/g) ?? []).length !== 4) fail('چهار جدول باندی باید رندر شود');

for (const g of ARCADE_GAMES) {
  if (!doc.includes('>' + g.titleFa + '<')) fail('عنوان در خروجی یافت نشد: ' + g.slug + ' (' + g.titleFa + ')');
}
const SECTION_HEADINGS = [
  'این کاتالوگ برای چه کسی است',
  'نتیجه چگونه ثبت می‌شود',
  'چیدمان جلسه',
  'تمرین‌های کاتالوگ بر پایهٔ گروه',
  'خواندن گزارش پیشرفت',
  'محتاط باشید'
];
for (const h of SECTION_HEADINGS) {
  if (!doc.includes('<h2>' + h + '</h2>')) fail('سربرگ بخش در خروجی یافت نشد: ' + h);
}
for (const grp of REHACOM_GROUPS) {
  if (!ARCADE_GAMES.some((g) => g.group === grp.id)) continue;
  if (!doc.includes('<h3 class="g-title">' + esc(grp.title) + '</h3>')) fail('سربرگ گروه در خروجی یافت نشد: ' + grp.title);
}
for (const [id, ref] of Object.entries(PARADIGM_REFS)) {
  if (!doc.includes('>' + esc(ref) + '</span>')) fail('مأخذ پارادایم در خروجی یافت نشد: ' + id);
}
for (const [_, m] of Object.entries(METRIC_MAP)) {
  if (!doc.includes(m.label)) fail('برچسب سنجه در خروجی یافت نشد: ' + m.label);
}
if (!doc.includes('این گزارش ابزار پیگیری است، نه تشخیص.')) fail('جملهٔ پین‌شدهٔ گزارش پیشرفت یافت نشد');
if (/@media print/.test(doc) === false) fail('قاعدهٔ چاپ @media print یافت نشد');
if (/@page \{ margin: 14mm; \}/.test(doc) === false) fail('قاعدهٔ @page یافت نشد');

/* وارسی «صفر حرف لاتین در متن نمایان» — به‌جز ارجاع‌های dir="ltr" و خط نسخهٔ قراردادی */
function visibleLatinAudit(html) {
  let s = html
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<span dir="ltr">[\s\S]*?<\/span>/g, '')
    .replace(/<p class="stamp">[\s\S]*?<\/p>/g, '');
  const bad = [];
  for (const m of s.matchAll(/>([^<>]*)</g)) {
    if (/[A-Za-z]/.test(m[1])) bad.push(JSON.stringify(m[1].trim().slice(0, 80)));
  }
  if (bad.length) fail('حرف لاتین در متن نمایان (خارج از ارجاع dir="ltr"): ' + bad.join(' | '));
}
visibleLatinAudit(doc);

if (!doc.endsWith('\n') || doc.includes('\r')) fail('خروجی باید با LF پایان یابد و CR نداشته باشد');

/* ---------- نوشتن ---------- */
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, doc, 'utf8');
console.log('OK — therapist-guide نوشته شد: ' + OUT);
console.log('تمرین‌ها: ' + ARCADE_GAMES.length + ' · گروه‌ها: ' + REHACOM_GROUPS.filter((g) => ARCADE_GAMES.some((x) => x.group === g.id)).length + ' · نسخهٔ مبدأ: ' + versionFa);

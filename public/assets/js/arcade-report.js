/*
  arcade-report.js — آمار توصیفی تمرین‌های مستقل (آرکید و باشگاه سیناپس‌دوجو) برای پنل گزارش درمانگر
  ماژول خالص و بدون DOM (الگوی arcade-lines.js) تا در Vitest محیط Node هم ایمپورت شود؛
  مصرف‌کنندهٔ مرورگری: games-console.js (پنل «گزارش» میز بازی‌ها، بخش «تمرین‌های باشگاه و آرکید»).
  مرز گزارش — قرارداد ثابت: فقط داده و آمار توصیفی و پرچم کیفیت؛ هیچ تفسیر بالینی خودکاری انجام
  نمی‌شود؛ تفسیر با درمانگر است. روند فقط توصیف جهت تغییر عدد است: بدون آستانه، بدون رنگ خوب/بد.
  ورودی: ردیف‌های خام GET /api/games/children/:childId/arcade-results (نزولی بر created_at، سقف ۵۰).
  نام فارسی اسلاگ‌ها — کپی محلی با ارجاع به منبع، چون ایمپورت از views/rehacom در این ماژول خالص
  ممکن نیست: ۱۰ آرکید از ARCADE_GAMES در public/assets/js/rehacom.js (titleFa) و ۴۰ تمرین باشگاه از
  SD_EXERCISES در public/assets/js/sd-exercises.js (name، تولید scripts/gen-sd-exercises.mjs).
  هم‌ارزی این نقشه با تک‌منبع سرور (SESSION_ARCADE_GAMES در src/domain/games/types.ts) در آزمون
  src/__tests__/games-report-arcade.test.ts گارد می‌شود.
*/

import { fa } from './format.js';
import { arcadeLineOf } from './arcade-lines.js';

/* ---------- نام فارسی اسلاگ (کپی محلی — منابع بالا) ---------- */

const ARCADE_NAME_FA = {
  'alertness-fa': 'چراغ واکنش',
  'vigilance-fa': 'نگهبان توجه',
  /* موج ۱.۲۷.۱۷۶ — ترمز/بساط بازار/ماهی درخشان/نگاه پیرامون بازنشسته شدند؛ عنوان قدیمی نتایج می‌ماند */
  'stop-signal-fa': 'ترمز (بازنشسته)',
  'memory-match-fa': 'جفت‌یاب چهره‌ها',
  'spatial-nback-fa': 'حافظهٔ مکان',
  'tower-fa': 'برج برنامه‌ریزی',
  'trail-fa': 'مسیر پیوند',
  'tangram-fa': 'تنگرام',
  'pursuit-rotor-fa': 'دنبال‌رو',
  'pinball-recall-fa': 'آینه‌های پنهان',
  'train-of-thoughts-fa': 'قطار افکار: مسیرگردان',
  '2048-fa': 'عددخانه',
  'sd-glance-fa': 'یک نگاه',
  'sd-path-fa': 'مسیر اعداد',
  'sd-reaction-fa': 'واکنش ساده',
  'sd-reflex-fa': 'واکنش انتخابی',
  'sd-binding-fa': 'رنگ و شکل',
  'sd-flanker-fa': 'آزمون فلنکر',
  'sd-gonogo-fa': 'برو / نرو',
  'sd-msit-fa': 'رقم فریبکار',
  'sd-pilot-fa': 'خلبان',
  'sd-radar-fa': 'رادار',
  'sd-digits-fa': 'رقم‌های آخر',
  'sd-echo-fa': 'پژواک مکان',
  'sd-grid-fa': 'شبکهٔ نور',
  'sd-span-fa': 'فراخنای ارقام',
  'sd-memoria-fa': 'کارت‌های حافظه',
  'sd-pairs-fa': 'جفت‌ها',
  'sd-stories-fa': 'حافظهٔ داستان',
  'sd-vault-fa': 'گنجینهٔ واژه‌ها',
  'sd-clash-fa': 'تداخل رنگ‌ها',
  'sd-sorting-fa': 'دسته‌بندی کارت‌ها',
  'sd-switch-fa': 'تغییر قانون',
  'sd-matrix-fa': 'ماتریس فضایی',
  'sd-nonogram-fa': 'نونوگرام',
  'sd-rotate-fa': 'چرخش‌ها',
  'sd-tangram-fa': 'تانگرام',
  'sd-crackTheCode-fa': 'رمزگشایی',
  'sd-game2048-fa': '2048',
  'sd-odd-fa': 'مورد متفاوت',
  'sd-resources-fa': 'بساط بازار (بازنشسته)',
  'sd-towers-fa': 'برج‌ها',
  'sd-anagrams-fa': 'حروف درهم',
  'sd-dots-fa': 'تخمین نقطه‌ها',
  'sd-fluency-fa': 'شکار واژه',
  'sd-math-fa': 'حساب سریع',
  'sd-reading-fa': 'تندخوانی',
  'sd-crossMove-fa': 'حرکات ضربدری',
  'sd-dualTask-fa': 'تکلیف دوگانهٔ دوطرفه',
  'sd-rhythm-fa': 'ریتم دوطرفه',
  'sd-swipePattern-fa': 'کشیدن دوطرفه',
  'sd-tapSeq-fa': 'ضربهٔ دوطرفه',
  /* موج ۱.۲۷.۱۶۰ — دو شولتهٔ تازه */
  'schulte-table-fa': 'جدول شولته',
  'rotating-schulte-fa': 'شولتهٔ چرخان',
  'baby-animal-fa': 'جفت‌یابی بچه‌جانوران',
  'fish-trace-fa': 'ردیابی ماهی درخشان (بازنشسته)',
  'frog-memory-fa': 'پرش قورباغه',
  'peripheral-speed-fa': 'نگاه مرکز، نشانهٔ پیرامون (بازنشسته)',
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی */
  'counting-boxes-fa': 'شمارش مکعب‌ها',
  'challenge-10-seconds-fa': 'توقف در ده ثانیه'
};

/** نام فارسی تمرین؛ اسلاگ ناشناخته خودش برمی‌گردد (بدون حدس و بدون تفسیر) */
export function arcadeSlugNameFa(slug) {
  if (typeof slug !== 'string' || slug === '') return '';
  return ARCADE_NAME_FA[slug] ?? slug;
}

/* ---------- دسته‌بندی ردیف‌ها ---------- */

function metricsOf(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const m = JSON.parse(raw);
    return m && typeof m === 'object' && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
}

function slugOf(row) {
  return typeof row?.game_slug === 'string' && row.game_slug !== '' ? row.game_slug : null;
}

/* ردهٔ هر ردیف از همان قرارداد arcadeLineOf: done / abandoned / idle */
function rowKind(row) {
  return arcadeLineOf(row.end_state, row.metrics_json).kind;
}

function ascByCreatedAt(rows) {
  return rows.slice().sort((a, b) => String(a?.created_at ?? '').localeCompare(String(b?.created_at ?? '')));
}

/* ---------- گروه‌بندی بر پایهٔ اسلاگ ---------- */

/**
 * خلاصهٔ هر تمرین: شمارش جلسات، کامل/ناتمام/بی‌نتیجه، آخرین اجرا و خط توصیفی آخرین سنجه.
 * «کامل» = پایان موفق با معیار؛ «ناتمام» = رهاشده؛ «بی‌نتیجه» = پایان بدون معیار ثبت‌شده.
 * ترتیب خروجی: تازه‌ترین فعالیت اول (هم‌راستا با جدول پنل).
 * lastMetricFa خطِ «آخرین سنجه» از تازه‌ترین اجرای کامل است (قطعه‌های arcadeLineOf با « · »).
 */
export function arcadePerSlugSummary(rows) {
  const groups = new Map();
  for (const row of ascByCreatedAt(Array.isArray(rows) ? rows : [])) {
    const slug = slugOf(row);
    if (!slug) continue;
    const g = groups.get(slug) ?? {
      slug,
      humanName: arcadeSlugNameFa(slug),
      sessions: 0,
      done: 0,
      abandoned: 0,
      idle: 0,
      lastPlayedIso: null,
      lastMetricFa: ''
    };
    g.sessions += 1;
    const kind = rowKind(row);
    if (kind === 'abandoned') g.abandoned += 1;
    else if (kind === 'done') {
      g.done += 1;
      const parts = arcadeLineOf(row.end_state, row.metrics_json).parts;
      if (parts.length > 0) g.lastMetricFa = parts.join(' · ');
    } else {
      g.idle += 1;
    }
    if (typeof row.created_at === 'string' && row.created_at !== '') g.lastPlayedIso = row.created_at;
    groups.set(slug, g);
  }
  return Array.from(groups.values())
    .sort((a, b) => String(b.lastPlayedIso ?? '').localeCompare(String(a.lastPlayedIso ?? '')) || a.slug.localeCompare(b.slug));
}

/* ---------- روند توصیفی سنجه‌های عددی ---------- */

/* سنجه‌هایی که روندشان معنادار است؛ برای هر تمرین نخستین سنجهٔ این فهرست که در دو اجرای کامل
   مقدار عددی معتبر داشته باشد انتخاب می‌شود:
   - srt_median_ms و ssrt_ms: میلی‌ثانیه، سنجهٔ سرعت (عدد کوچک‌تر = نمایش روان‌تر؛ بدون آستانه و بدون رنگ)
   - vg_inhib_rate و nb_accuracy و pr_on_target_mean و pb_accuracy و tt_accuracy: کسر ۰ تا ۱ که در نمایش به درصد گرد می‌شود
   - sd_level: سطح تمرین‌های باشگاه سیناپس‌دوجو
   برچسب فارسی هر سنجه در ARCADE_TREND_METRIC_LABELS — هم‌واژه با گزارش سرور (میر پین‌شده). */
export const ARCADE_TREND_METRICS = ['srt_median_ms', 'vg_inhib_rate', 'nb_accuracy', 'sd_level', 'ssrt_ms', 'tr_wrong_taps', 'pr_on_target_mean', 'pb_accuracy', 'tt_accuracy', 'bm_moves', 'ft_hits', 'fg_top_level', 'ps_both_correct', 'cb_correct', 'c10_error_ms'];

export const ARCADE_TREND_METRIC_LABELS = {
  srt_median_ms: 'میانهٔ زمان واکنش (RT)',
  vg_inhib_rate: 'نرخ مهار پاسخ نادرست',
  nb_accuracy: 'دقت ان‌بک',
  sd_level: 'سطح تمرین باشگاه',
  ssrt_ms: 'زمان ایست پاسخ (SSRT)',
  tr_wrong_taps: 'خطای لمس نادرست مسیر',
  pr_on_target_mean: 'میانهٔ ماندن روی هدف',
  pb_accuracy: 'دقت پیش‌گویی مسیر',
  tt_accuracy: 'دقت رساندن قطار',
  bm_moves: 'شمار حرکت جفت‌یابی',
  ft_hits: 'ماهی هدف پیدا شده',
  fg_top_level: 'بالاترین مرحلهٔ پرش قورباغه',
  ps_both_correct: 'آزمود کامل مرکز و پیرامون',
  cb_correct: 'پاسخ درست شمارش مکعب‌ها',
  c10_error_ms: 'خطای زمان در توقف ده ثانیه'
};

/** برچسب فارسی سنجهٔ روند — کلید ناشناخته هرگز خام نشان داده نمی‌شود */
export function arcadeTrendMetricLabelFa(metric) {
  return ARCADE_TREND_METRIC_LABELS[metric] ?? 'سنجهٔ جانبی';
}

/**
 * روند هر تمرین — فقط با دست‌کم دو اجرای کاملِ دارای همان سنجه؛ خروجی ندارد اگر کمتر باشد.
 * first کهنه‌ترین مقدار و last تازه‌ترین مقدار است؛ sessions شمار اجراهای کاملِ حامل سنجه.
 */
export function arcadeTrendOf(rows) {
  const perSlug = new Map();
  for (const row of ascByCreatedAt(Array.isArray(rows) ? rows : [])) {
    const slug = slugOf(row);
    if (!slug || rowKind(row) !== 'done') continue;
    const m = metricsOf(row.metrics_json);
    if (!m) continue;
    const rec = perSlug.get(slug) ?? { lastAt: '', values: [] };
    rec.lastAt = typeof row.created_at === 'string' ? row.created_at : '';
    rec.values.push(m);
    perSlug.set(slug, rec);
  }
  const out = [];
  for (const [slug, rec] of perSlug) {
    for (const metric of ARCADE_TREND_METRICS) {
      const vals = rec.values.map((m) => m[metric]).filter((v) => typeof v === 'number' && Number.isFinite(v));
      if (vals.length < 2) continue;
      out.push({
        slug,
        humanName: arcadeSlugNameFa(slug),
        metric,
        first: vals[0],
        last: vals[vals.length - 1],
        sessions: vals.length,
        lastAt: rec.lastAt
      });
      break;
    }
  }
  /* هم‌ترازی با جدول خلاصه: تمرین با تازه‌ترین فعالیت اول */
  return out.sort((a, b) => String(b.lastAt ?? '').localeCompare(String(a.lastAt ?? '')) || a.slug.localeCompare(b.slug));
}

/** مقدار سنجه در جملهٔ روند؛ واحد از خود سنجه می‌آید — بدون قضاوت
    (هم‌واژه با arcadeTrendValueFa سرور در report.ts: pr_on_target_mean عدد ۰ تا ۱۰۰ است
    و شمار لمس نادرست با واژهٔ «شمار» می‌آید) */
export function arcadeTrendValueFa(metric, v) {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  if (metric === 'srt_median_ms' || metric === 'ssrt_ms' || metric === 'c10_error_ms') return `${fa(Math.round(n))} میلی‌ثانیه`;
  if (metric === 'pr_on_target_mean') return `${fa(Math.round(n))} درصد`;
  if (metric === 'vg_inhib_rate' || metric === 'nb_accuracy' || metric === 'pb_accuracy' || metric === 'tt_accuracy') return `${fa(Math.round(n * 100))} درصد`;
  if (metric === 'tr_wrong_taps' || metric === 'bm_moves' || metric === 'ft_hits' || metric === 'ps_both_correct' || metric === 'cb_correct') return `${fa(Math.round(n))} شمار`;
  if (metric === 'fg_top_level') return `سطح ${fa(Math.round(n))}`;
  if (metric === 'sd_level') return `سطح ${fa(Math.round(n))}`;
  return fa(Math.round(n));
}

/** جملهٔ خنثای روند: «از X به Y در n جلسه» */
export function arcadeTrendFa(trend) {
  if (!trend) return '';
  return `از ${arcadeTrendValueFa(trend.metric, trend.first)} به ${arcadeTrendValueFa(trend.metric, trend.last)} در ${fa(trend.sessions)} جلسه`;
}

/** جهت عددی روند — فقط توصیف؛ برای انتخاب گلیف آیکون، بدون رنگ خوب/بد */
export function arcadeTrendDirOf(trend) {
  if (!trend || trend.last === trend.first) return 'flat';
  return trend.last > trend.first ? 'up' : 'down';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    arcadeSlugNameFa, arcadePerSlugSummary, arcadeTrendOf,
    arcadeTrendValueFa, arcadeTrendFa, arcadeTrendDirOf, ARCADE_TREND_METRICS,
    ARCADE_TREND_METRIC_LABELS, arcadeTrendMetricLabelFa
  };
}

/* توصیه‌گر بازی (موج ۱۹، قرارداد §۴) — خالص و نسخه‌دار؛ بدون وابستگی اجرایی به rehacom.js
 * (باندل سرور rehacom.js را import نمی‌کند؛ هم‌ارزی با آزمون پاریتی بسته می‌شود).
 *
 * قواعد امتیاز (عین §۴؛ ضعف اجرایی از موج بازخورد درمانگر با مقایسه روند خودِ کودک):
 *  · نیاز حوزه‌ای: گروه‌های دارای هدفِ پرونده (student_focus_links → FOCUS_GROUP_MAP) +۲
 *  · ضعف اجرایی: با ≥۲ اجرای ثبت‌شده یک سنجه، مقایسه با روند خودِ کودک (جهت‌دار) —
 *    تازه‌ترین مقدار بدتر از نخستین اجرا +۳؛ سنجه بی‌تاریخچه کافی (کمتر از دو اجرا) با
 *    باند مرجع METRIC_NORM — گروهِ با میانگین زیر ۵۰ +۳؛ گروهِ هرگز تمرین‌نشده (وقتی سابقه اجرا هست) +۲
 *  · تازگی: بازی‌های دو اجرای آخر حذف؛ بازیِ هرگز-اجرا‌شده +۱؛ در امتیاز برابر،
 *    کمترین تازگی مطلق (قدیمی‌ترین آخرین اجرا؛ هرگز-اجرا = بی‌نهایت قدیمی) اولویت دارد
 *  · تناسب سنی: بازی‌های قدیمی خارج از بازه سنی حذف؛ sd همیشه سازگار
 *  · شواهد: درجه ۱ (A) +۱  ·  نسخه فعال درمانگر روی همان ref +۲
 */

import { primaryMetricOf, SLUG_GROUP, type ProgressRow } from './progress';

export const RECOMMENDER_VERSION = '19.1.0';

export const RECOMMENDER_DISCLAIMER_FA = 'پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.';

/** عنوان فارسی ۱۰ گروه REHACOM — عین REHACOM_GROUPS در rehacom.js (آزمون پاریتی می‌بندد). */
export const GROUP_TITLES_FA: Record<string, string> = {
  attention: 'توجه',
  speed: 'سرعت پردازش',
  memory: 'حافظه',
  executive: 'کارکردهای اجرایی',
  spatial: 'دیداری‌ساختنی و فضایی',
  visualmotor: 'دیداری‌حرکتی',
  numeric: 'عدد و استدلال',
  reading: 'خواندن و آگاهی واجی',
  family: 'خانواده و پایبندی',
  general: 'عمومی'
};

/* نگاشت کلیدهای هدف شناختی پرونده (درخت focus در src/domain/exercise-bank/focus.ts) → گروه REHACOM.
 * نگاشت جزئی است — کلید بدون نگاشت خنثی می‌ماند. انتخاب‌ها:
 *  · خانواده توجه/بازداری (ef_inhibition هم) → attention — هم‌الگوی REHACOM_GROUP_BY_GOAL در rehacom.js
 *  · برنامه‌ریزی، سازماندهی، انعطاف، استدلال → executive (کدز گروه: Planning · Trail Making · Logical Reasoning · Inhibition)
 *  · خانواده حافظه (کاری/کوتاه‌مدت/دیداری/شنیداری/ترتیبی/تثبیت) → memory
 *  · روابط/چرخش/مسیریابی فضایی و ادراک دیداری → spatial؛ ادراک دیداری-حرکتی و تمیزی خط → visualmotor
 *  · آگاهی واجی، خواندن/نوشتن/املا، درک و بیان، کار ترتیبیِ PASS (پایه صدا-واژه) → reading
 *  · حس عدد، حقایق حساب، مسئله کلامی → numeric؛ نام‌بردن سریع/سرعت پردازش → speed
 */
export const FOCUS_GROUP_MAP: Record<string, string> = {
  attention: 'attention',
  attention_sustained: 'attention',
  attention_selective: 'attention',
  attention_divided: 'attention',
  ef_inhibition: 'attention',
  control: 'attention',
  ef_flexibility: 'executive',
  ef_planning: 'executive',
  ef_org_materials: 'executive',
  ef_org_thoughts: 'executive',
  ef_time: 'executive',
  ef_initiation: 'executive',
  ef_monitoring: 'executive',
  ef_persistence: 'executive',
  reasoning: 'executive',
  reason_verbal: 'executive',
  reason_problem: 'executive',
  memory: 'memory',
  memory_working: 'memory',
  memory_shortterm: 'memory',
  memory_visual: 'memory',
  memory_auditory: 'memory',
  memory_sequence: 'memory',
  memory_longterm: 'memory',
  proc_successive: 'memory',
  spatial: 'spatial',
  spatial_relations: 'spatial',
  spatial_rotation: 'spatial',
  spatial_maze: 'spatial',
  perception_visual: 'spatial',
  proc_simultaneous: 'spatial',
  reason_nonverbal: 'spatial',
  perception_visomotor: 'visualmotor',
  handwriting_tidy: 'visualmotor',
  perception_auditory: 'reading',
  language: 'reading',
  lang_phonology: 'reading',
  lang_comprehension: 'reading',
  lang_expression: 'reading',
  reading: 'reading',
  reading_decode: 'reading',
  reading_multisyllable: 'reading',
  writing: 'reading',
  spelling: 'reading',
  written_expr: 'reading',
  fluency_auto: 'reading',
  math: 'numeric',
  number_sense: 'numeric',
  calc_facts: 'numeric',
  word_problems: 'numeric',
  fluency: 'speed',
  speed_processing: 'speed',
  lang_ran: 'speed'
};

/** عنوان فارسی فقط کلیدهای نگاشت‌شده — برای جمله «هدف پرونده: …». */
export const FOCUS_TITLES_FA: Record<string, string> = {
  attention: 'توجه',
  attention_sustained: 'توجه پایدار',
  attention_selective: 'توجه انتخابی',
  attention_divided: 'توجه دوگانه',
  ef_inhibition: 'مهار تکانه',
  control: 'مهار و خودتنظیمی',
  ef_flexibility: 'انعطاف فکری',
  ef_planning: 'برنامه‌ریزی',
  ef_org_materials: 'مرتب‌کردن وسایل و تکلیف',
  ef_org_thoughts: 'مرتب‌کردن فکر و مطلب',
  ef_time: 'مدیریت زمان',
  ef_initiation: 'آغازگری',
  ef_monitoring: 'خودپایشی',
  ef_persistence: 'پیگیری تا سرانجام',
  reasoning: 'تفکر و استدلال',
  reason_verbal: 'استدلال کلامی',
  reason_problem: 'حل مسئله',
  memory: 'حافظه',
  memory_working: 'حافظه کاری',
  memory_shortterm: 'نگهداری کوتاه',
  memory_visual: 'حافظه دیداری',
  memory_auditory: 'حافظه شنیداری',
  memory_sequence: 'حافظه ترتیبی',
  memory_longterm: 'تثبیت و یادماندن',
  proc_successive: 'کار ترتیبی',
  spatial: 'دیداری-فضایی',
  spatial_relations: 'روابط فضایی',
  spatial_rotation: 'چرخش ذهنی',
  spatial_maze: 'مسیریابی فضایی',
  perception_visual: 'ادراک دیداری',
  proc_simultaneous: 'کار هم‌زمان',
  reason_nonverbal: 'استدلال غیرکلامی',
  perception_visomotor: 'هماهنگی چشم و دست',
  handwriting_tidy: 'تمیزی و خوانایی خط',
  perception_auditory: 'ادراک شنیداری',
  language: 'زبان',
  lang_phonology: 'بازی با صداهای واژه',
  lang_comprehension: 'درک مطلب',
  lang_expression: 'ساختن جمله و بیان',
  reading: 'خواندن',
  reading_decode: 'واژه‌خوانی دقیق',
  reading_multisyllable: 'واژه‌های چندبخشی',
  writing: 'نوشتن',
  spelling: 'املای واژه',
  written_expr: 'نوشتن جمله و متن',
  fluency_auto: 'روان شدن',
  math: 'حساب',
  number_sense: 'حس عدد',
  calc_facts: 'حقایق پایه حساب',
  word_problems: 'مسئله کلامی',
  fluency: 'سرعت و روانی',
  speed_processing: 'سرعت پردازش',
  lang_ran: 'نام‌بردن سریع'
};

export interface RecoCatalogEntry {
  ref: string;
  group: string;
  /** درجه شواهد فقط برای ۴۰ تمرین sd (۱=A پایه آزمون استاندارد / ۲=B پارادایم شناخته‌شده / ۳=C بازی الهام‌گرفته).
   *  هشت بازی قدیمی tier خودشان «گام نردبان توجه» است نه درجه شواهد → null تا با شواهد اشتباه نشود. */
  tier: 1 | 2 | 3 | null;
  ages: { min: number; max: number } | null;
  /** نماینده مدت = کف بازه minutes در rehacom.js (برای سنجش «کوتاه بودن» گرم‌کردن/خاتمه). */
  minutes: number;
}

/* کاتالوگ امتیازدهی = ۵۶ ردیف ARCADE_GAMES (rehacom.js) — ستون‌های group/tier/ages/minutes.
 * tier: هشت بازی قدیمی null؛ sd از ستون tier همان ردیف. ages/minutes هم‌بایت با rehacom.js.
 * آزمون پاریتی هر چهار ستون را ردیف‌به‌ردیف با rehacom.js می‌بندد. */
export const RECO_CATALOG: RecoCatalogEntry[] = [
  { ref: 'alertness-fa', group: 'attention', tier: null, ages: { min: 4, max: 15 }, minutes: 2 },
  { ref: 'vigilance-fa', group: 'attention', tier: null, ages: { min: 7, max: 15 }, minutes: 6 },
  /* موج ۱.۲۷.۱۷۶ — ردیف‌های ترمز/بساط بازار/ماهی/پیرامون با حذف بازی‌ها از کاتالوگ پیشنهاد رفتند */
  { ref: 'spatial-nback-fa', group: 'memory', tier: null, ages: { min: 7, max: 15 }, minutes: 5 },
  { ref: 'trail-fa', group: 'executive', tier: null, ages: { min: 7, max: 15 }, minutes: 4 },
  { ref: 'pursuit-rotor-fa', group: 'visualmotor', tier: null, ages: { min: 5, max: 12 }, minutes: 2 },
  { ref: 'pinball-recall-fa', group: 'memory', tier: null, ages: { min: 7, max: 15 }, minutes: 5 },
  { ref: 'train-of-thoughts-fa', group: 'attention', tier: null, ages: { min: 7, max: 15 }, minutes: 4 },
  { ref: 'sd-glance-fa', group: 'speed', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-path-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reaction-fa', group: 'speed', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reflex-fa', group: 'speed', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-binding-fa', group: 'attention', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-flanker-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-gonogo-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-msit-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-pilot-fa', group: 'attention', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-radar-fa', group: 'attention', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-digits-fa', group: 'memory', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-echo-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-grid-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-span-fa', group: 'memory', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-memoria-fa', group: 'memory', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-pairs-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-stories-fa', group: 'memory', tier: 2, ages: null, minutes: 3 },
  { ref: 'sd-vault-fa', group: 'memory', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-clash-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-sorting-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-switch-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-matrix-fa', group: 'spatial', tier: 2, ages: null, minutes: 3 },
  { ref: 'sd-nonogram-fa', group: 'spatial', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-rotate-fa', group: 'spatial', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-tangram-fa', group: 'spatial', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-crackTheCode-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-game2048-fa', group: 'numeric', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-odd-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-towers-fa', group: 'executive', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-anagrams-fa', group: 'reading', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-dots-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-fluency-fa', group: 'reading', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-math-fa', group: 'numeric', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reading-fa', group: 'reading', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-crossMove-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-dualTask-fa', group: 'visualmotor', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-rhythm-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-swipePattern-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-tapSeq-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  /* موج ۱.۲۷.۱۶۰ — دو شولته تازه؛ هم‌بایت با rehacom.js (گروه/سن/مدت/درجه شواهد) */
  { ref: 'schulte-table-fa', group: 'attention', tier: 2, ages: { min: 5, max: 15 }, minutes: 2 },
  { ref: 'rotating-schulte-fa', group: 'attention', tier: 2, ages: { min: 8, max: 15 }, minutes: 3 },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازه §۸ سند ممیزی (ستون‌ها هم‌بایت با rehacom.js) —
     موج ۱.۲۷.۱۷۶: ماهی درخشان و نگاه پیرامون بازنشسته شدند؛ پرش قورباغه پابرجاست */
  { ref: 'baby-animal-fa', group: 'memory', tier: 3, ages: { min: 4, max: 15 }, minutes: 2 },
  { ref: 'frog-memory-fa', group: 'memory', tier: 2, ages: { min: 4, max: 15 }, minutes: 3 },
  /* موج ۱.۲۷.۱۶۳ — کاندید میانه §۸ سند ممیزی (ستون‌ها هم‌بایت با rehacom.js) */
  { ref: 'counting-boxes-fa', group: 'numeric', tier: 2, ages: { min: 5, max: 15 }, minutes: 3 },
  { ref: 'challenge-10-seconds-fa', group: 'general', tier: 2, ages: { min: 8, max: 15 }, minutes: 2 }
];

/* موج ۱.۲۷.۱۵۸ — CL-6 سند نقد پله کودک: سه تمرین نامناسب ۶-۷ سال در چیدمان کودک کنار می‌روند
 * (§۴-۹ بساط بازار فقط حذف؛ §۵-۲ تکلیف دوگانه → ضربه دوطرفه؛ §۵-۶ تندخوانی → شکار واژه).
 * جانشین‌ها جایگزین کدشده نیستند — هم‌گروهِ همان قاعده امتیازدهی طبیعتاً جای آن‌ها می‌نشینند
 * (tapSeq/fluency خودشان در همین کاتالوگ رتبه می‌گیرند). برای ۸+ هیچ چیز عوض نمی‌شود.
 * این فهرست با UNSUITABLE_UNDER8 در rehacom.js هم‌ارز است — آزمون پاریتی می‌بندد. */
export const CHILD_LAYOUT_MAX_AGE = 7;

export const CHILD_LAYOUT_UNDER8_EXCLUDES: ReadonlySet<string> = new Set(['sd-dualTask-fa', 'sd-reading-fa']);

export function isChildLayoutAge(ageYears: number | null): boolean {
  return Number.isInteger(ageYears) && (ageYears as number) <= CHILD_LAYOUT_MAX_AGE;
}

/* باند مرجع نرمال‌سازی سنجه اصلی به ۰-۱ — فقط برای سنجه‌های با کمتر از دو اجرای ثبت‌شده
 * (بدون روند خودِ کودک) مبنای «ضعف نسبی» می‌ماند.
 * این بازه‌ها معیار بالینی نیستند — مرجع نسبیِ ثابت برای مقایسه درون‌گروهی‌اند
 * (کف/سقف از schema پل نتایج: srt ۸۰..۳۰۰۰، tr تا ۲۰۰، score_raw تا ۳M — اینجا بازه متعارف کودک). */
const METRIC_NORM: Record<string, { min: number; max: number; direction: 'lower' | 'higher' }> = {
  srt_median_ms: { min: 200, max: 2000, direction: 'lower' },
  vg_inhib_rate: { min: 0, max: 1, direction: 'higher' },
  ssrt_ms: { min: 50, max: 1000, direction: 'lower' },
  nb_accuracy: { min: 0, max: 1, direction: 'higher' },
  pb_accuracy: { min: 0, max: 1, direction: 'higher' },
  tr_wrong_taps: { min: 0, max: 30, direction: 'lower' },
  pr_on_target_mean: { min: 0, max: 100, direction: 'higher' },
  score_raw: { min: 0, max: 1000, direction: 'higher' },
  /* موج «توسعهٔ موتور تحلیل» — پر کردن شکاف ۵ سنجه‌ای: تا این موج norm01 برای این کلیدها
   * تهی برمی‌گشت و حکم ضعف باندی بی‌صدا حذف می‌شد (فقط روند خودِ کودک می‌ماند).
   * بازه‌ها مرجع نسبی درون‌گروهی‌اند، نه معیار بالینی — هم‌قرارداد بقیهٔ جدول. */
  tt_accuracy: { min: 0, max: 1, direction: 'higher' },
  bm_moves: { min: 8, max: 60, direction: 'lower' },
  fg_top_level: { min: 1, max: 9, direction: 'higher' },
  cb_correct: { min: 0, max: 6, direction: 'higher' },
  c10_error_ms: { min: 200, max: 10000, direction: 'lower' }
};

const WEAKNESS_THRESHOLD_01 = 0.5;
/* حداقل اجرای ثبت‌شده یک سنجه تا مقایسه با روند خودِ کودک جای باند مرجع را بگیرد (بازخورد درمانگر). */
const OWN_HISTORY_MIN_RUNS = 2;

/* دستور جلسه باندی پرونده‌های بی‌سابقه = نخستین ردیف‌های PATHWAY_SUGGEST (rehacom.js) تا ظرفیت
 * اسلات‌ها (۱/۲/۱): گرم‌کردن + دو اصلی + خاتمه، با حفظ ردیف‌های kind برای نقشه بند الف-۲-۲ سند A3.
 * آزمون پاریتی این جدول‌ها را با PATHWAY_SUGGEST می‌بندد — اینجا هاردکد است چون باندل سرور
 * نباید rehacom.js را import کند. */
export const BAND_RECIPE: Record<string, Array<{ slot: 'warmup' | 'main' | 'closing'; ref: string; type: 'arcade' | 'kind' }>> = {
  band4_6: [
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade' },
    { slot: 'main', ref: 'sd-memoria-fa', type: 'arcade' },
    { slot: 'main', ref: 'nback', type: 'kind' },
    { slot: 'closing', ref: 'pursuit-rotor-fa', type: 'arcade' }
  ],
  band7_12: [
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade' },
    { slot: 'main', ref: 'vigilance-fa', type: 'arcade' },
    { slot: 'main', ref: 'spatial-nback-fa', type: 'arcade' },
    { slot: 'closing', ref: 'pursuit-rotor-fa', type: 'arcade' }
  ],
  band13_15: [
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade' },
    { slot: 'main', ref: 'spatial-nback-fa', type: 'arcade' },
    { slot: 'main', ref: 'sd-towers-fa', type: 'arcade' },
    { slot: 'closing', ref: 'sd-game2048-fa', type: 'arcade' }
  ],
  all: [
    { slot: 'warmup', ref: 'alertness-fa', type: 'arcade' },
    { slot: 'main', ref: 'vigilance-fa', type: 'arcade' },
    { slot: 'main', ref: 'spatial-nback-fa', type: 'arcade' },
    { slot: 'closing', ref: 'pursuit-rotor-fa', type: 'arcade' }
  ]
};

const BAND_RECIPE_REASON_FA = 'بر پایه باند سنی';
const BAND_FALLBACK_REASON_FA = 'هم‌باند پیشنهادی';
const RECENCY_REASON_FA = 'دیرهنگام‌ترین حوزه';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function faNum(input: number | string): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export interface RecipeItem {
  slot: 'warmup' | 'main' | 'closing';
  ref: string;
  type: 'arcade' | 'kind';
  reason_fa: string;
}

export interface PracticeItem {
  ref: string;
  type: 'arcade';
  group: string;
  reason_fa: string;
}

export interface RecommendationSet {
  age_years: number | null;
  band: string | null;
  inputs: { focus_keys: string[]; runs_count: number; distinct_games: number };
  session_recipe: RecipeItem[];
  practice_items: PracticeItem[];
  disclaimer_fa: string;
  version: string;
}

/** بسته کامل endpoint توصیه‌گر (service دو کلید child_id/generated_at را می‌افزاید). */
export interface ChildRecommendationPayload extends RecommendationSet {
  child_id: string;
  generated_at: string;
}

export interface RecommendationInput {
  ageYears: number | null;
  band: string | null;
  focusKeys: string[];
  arcadeRows: ProgressRow[];
  prescriptions: Array<{ ref: string; status: string }>;
}

export interface RunFacts {
  slug: string;
  group: string;
  ts: number;
  norm: number | null;
  metricKey: string;
  value: number | null;
  direction: 'lower' | 'higher';
}

function metricsOf(row: ProgressRow): Record<string, unknown> {
  const raw = row.metrics_json;
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function tsOf(iso: unknown): number {
  if (typeof iso !== 'string' || iso === '') return 0;
  // بدون منطقه زمانی (قالب datetime('now') اسکیولایت) → UTC، متعین در هر منطقه‌ای.
  if (/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(iso)) {
    const t = Date.parse(`${iso.replace(' ', 'T')}Z`);
    return Number.isFinite(t) ? t : 0;
  }
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

function norm01(key: string, value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const band = METRIC_NORM[key];
  if (!band || band.max <= band.min) return null;
  const raw01 = (value - band.min) / (band.max - band.min);
  const clamped = Math.min(1, Math.max(0, raw01));
  return band.direction === 'lower' ? 1 - clamped : clamped;
}

function ageFits(ages: { min: number; max: number } | null, ageYears: number | null): boolean {
  if (!ages || ageYears === null || !Number.isFinite(ageYears)) return true;
  return ageYears >= ages.min && ageYears <= ages.max;
}

export interface Scored {
  ref: string;
  group: string;
  score: number;
  lastTs: number | null;
  order: number;
  focusTitle: string | null;
  weaknessRuns: number | null;
  ownTrend: boolean;
  recency: boolean;
  prescription: boolean;
}

export function reasonOf(item: Scored): string {
  if (item.focusTitle) return `هدف پرونده: ${item.focusTitle}`;
  if (item.weaknessRuns !== null && item.weaknessRuns > 0) {
    const title = GROUP_TITLES_FA[item.group] ?? item.group;
    if (item.ownTrend) return `نسبت به روند خودش، ${title} افت نشان می‌دهد — بر پایه ${faNum(item.weaknessRuns)} اجرا`;
    return `ضعف نسبی در ${title} بر پایه ${faNum(item.weaknessRuns)} اجرا`;
  }
  if (item.recency) return RECENCY_REASON_FA;
  return BAND_FALLBACK_REASON_FA;
}

export interface RunContext {
  focusTitlesByGroup: Map<string, string>;
  slugRuns: Map<string, number>;
  slugLastTs: Map<string, number>;
  weakGroups: Map<string, number>;
  ownTrendWeakGroups: Set<string>;
  neverTrainedGroups: Set<string>;
  recencyGroup: string | null;
  freshExcluded: Set<string>;
  activeRx: Set<string>;
}

export function factsOf(rows: ProgressRow[]): RunFacts[] {
  return rows.map((r) => {
    const pk = primaryMetricOf(r.game_slug);
    const metrics = metricsOf(r);
    const value = pk.key === 'score_raw'
      ? (typeof r.score_raw === 'number' && Number.isFinite(r.score_raw) ? r.score_raw : null)
      : (() => {
          const v = metrics[pk.key];
          return typeof v === 'number' && Number.isFinite(v) ? v : null;
        })();
    return {
      slug: r.game_slug,
      group: SLUG_GROUP[r.game_slug] ?? 'general',
      ts: tsOf(r.created_at),
      norm: norm01(pk.key, value),
      metricKey: pk.key,
      value,
      direction: pk.direction
    };
  });
}

export function focusTitlesOf(focusKeys: string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const key of focusKeys) {
    const g = FOCUS_GROUP_MAP[key];
    if (g && !map.has(g)) map.set(g, FOCUS_TITLES_FA[key] ?? key);
  }
  return map;
}

/** آمار تجمعی از اجراهای مرتب زمانی — پشتوانه حکم ضعف و تازگی. */
type GroupStat = { runs: number; normSum: number; normCount: number; lastTs: number | null };
type MetricRun = { direction: 'lower' | 'higher'; values: number[]; normSum: number; normCount: number };

function collectRunStats(sortedFacts: RunFacts[]): {
  groupStats: Map<string, GroupStat>;
  slugRuns: Map<string, number>;
  slugLastTs: Map<string, number>;
  metricRuns: Map<string, Map<string, MetricRun>>;
} {
  const groupStats = new Map<string, GroupStat>();
  const slugRuns = new Map<string, number>();
  const slugLastTs = new Map<string, number>();
  // مقایسه با روند خودِ کودک — مقادیر سنجه اصلی هر (گروه، کلید سنجه) به ترتیب صعودی زمان
  const metricRuns = new Map<string, Map<string, MetricRun>>();
  for (const f of sortedFacts) {
    const g = groupStats.get(f.group) ?? { runs: 0, normSum: 0, normCount: 0, lastTs: null as number | null };
    g.runs += 1;
    if (f.norm !== null) {
      g.normSum += f.norm;
      g.normCount += 1;
    }
    g.lastTs = f.ts;
    groupStats.set(f.group, g);
    slugRuns.set(f.slug, (slugRuns.get(f.slug) ?? 0) + 1);
    slugLastTs.set(f.slug, f.ts);
    if (f.value !== null) {
      const byMetric = metricRuns.get(f.group) ?? new Map();
      const rec = byMetric.get(f.metricKey) ?? { direction: f.direction, values: [], normSum: 0, normCount: 0 };
      rec.values.push(f.value);
      if (f.norm !== null) {
        rec.normSum += f.norm;
        rec.normCount += 1;
      }
      byMetric.set(f.metricKey, rec);
      metricRuns.set(f.group, byMetric);
    }
  }
  return { groupStats, slugRuns, slugLastTs, metricRuns };
}

/** حکم ضعف هر گروه: سنجه با ≥۲ اجرا فقط با روند خودِ کودک، بی‌سابقه با باند مرجع. */
function weaknessVerdictOf(
  groupStats: Map<string, GroupStat>,
  metricRuns: Map<string, Map<string, MetricRun>>
): { weakGroups: Map<string, number>; ownTrendWeakGroups: Set<string> } {
  const weakGroups = new Map<string, number>(); // group → شمار اجرای مبنای جمله ضعف
  const ownTrendWeakGroups = new Set<string>();
  for (const [g, st] of groupStats) {
    // سنجه با ≥۲ اجرای ثبت‌شده فقط با روند خودِ کودک سنجیده می‌شود: تازه‌ترین بدتر از نخستین = ضعف (جهت‌دار).
    let ownWeak = false;
    let hasOwnHistory = false;
    let bandSum = 0;
    let bandCount = 0;
    const byMetric = metricRuns.get(g);
    if (byMetric) {
      for (const rec of byMetric.values()) {
        if (rec.values.length >= OWN_HISTORY_MIN_RUNS) {
          hasOwnHistory = true;
          const last = rec.values[rec.values.length - 1];
          const first = rec.values[0];
          if (rec.direction === 'lower' ? last > first : last < first) ownWeak = true;
        } else {
          bandSum += rec.normSum;
          bandCount += rec.normCount;
        }
      }
    }
    if (ownWeak) {
      weakGroups.set(g, st.runs);
      ownTrendWeakGroups.add(g);
    } else if (!hasOwnHistory && bandCount > 0 && bandSum / bandCount < WEAKNESS_THRESHOLD_01) {
      weakGroups.set(g, st.runs);
    }
  }
  return { weakGroups, ownTrendWeakGroups };
}

/** آمار گروهی از اجراهای مرتب زمانی: ضعف، گروه‌های بی‌سابقه، دیرهنگام‌ترین حوزه، تازگی هر اسلاگ. */
export function runContextOf(sortedFacts: RunFacts[], focusTitlesByGroup: Map<string, string>): RunContext {
  const { groupStats, slugRuns, slugLastTs, metricRuns } = collectRunStats(sortedFacts);
  const { weakGroups, ownTrendWeakGroups } = weaknessVerdictOf(groupStats, metricRuns);
  // گروه‌های هرگز تمرین‌نشده فقط وقتی سابقه اجرا هست +۲ می‌گیرند (در بی‌داده، نیاز حوزه‌ای حاکم است).
  const neverTrainedGroups = new Set<string>();
  if (sortedFacts.length > 0) {
    for (const entry of RECO_CATALOG) {
      if (!groupStats.has(entry.group)) neverTrainedGroups.add(entry.group);
    }
  }
  // دیرهنگام‌ترین حوزه = گروهِ دارای اجرا با کهنه‌ترین آخرین اجرا.
  let recencyGroup: string | null = null;
  let oldestTs = Number.POSITIVE_INFINITY;
  for (const [g, st] of groupStats) {
    if (st.lastTs !== null && st.lastTs < oldestTs) {
      oldestTs = st.lastTs;
      recencyGroup = g;
    }
  }
  return {
    focusTitlesByGroup,
    slugRuns,
    slugLastTs,
    weakGroups,
    ownTrendWeakGroups,
    neverTrainedGroups,
    recencyGroup,
    freshExcluded: new Set(sortedFacts.slice(-2).map((f) => f.slug)),
    activeRx: new Set<string>()
  };
}

export function scoreCatalog(ctx: RunContext, ageYears: number | null): Scored[] {
  const scored: Scored[] = [];
  const childLayout = isChildLayoutAge(ageYears);
  for (let i = 0; i < RECO_CATALOG.length; i++) {
    const entry = RECO_CATALOG[i];
    if (ctx.freshExcluded.has(entry.ref)) continue;
    if (childLayout && CHILD_LAYOUT_UNDER8_EXCLUDES.has(entry.ref)) continue;
    if (!ageFits(entry.ages, ageYears)) continue;
    let score = 0;
    const focusTitle = ctx.focusTitlesByGroup.get(entry.group) ?? null;
    if (focusTitle) score += 2;
    const weaknessRuns = ctx.weakGroups.get(entry.group) ?? null;
    if (weaknessRuns !== null) score += 3;
    if (ctx.neverTrainedGroups.has(entry.group)) score += 2;
    if (!(ctx.slugRuns.get(entry.ref) ?? 0)) score += 1;
    if (ctx.activeRx.has(entry.ref)) score += 2;
    if (entry.tier === 1) score += 1;
    scored.push({
      ref: entry.ref,
      group: entry.group,
      score,
      lastTs: ctx.slugLastTs.get(entry.ref) ?? null,
      order: i,
      focusTitle,
      weaknessRuns,
      ownTrend: ctx.ownTrendWeakGroups.has(entry.group),
      recency: ctx.recencyGroup !== null && entry.group === ctx.recencyGroup && focusTitle === null && weaknessRuns === null,
      prescription: ctx.activeRx.has(entry.ref)
    });
  }
  return scored;
}

/** رتبه‌بندی: امتیاز نزولی؛ هم‌امتیاز = کمترین تازگی مطلق (هرگز-اجرا اول، بعد کهنه‌ترین)؛ بعد ترتیب کاتالوگ. */
export function rankScored(scored: Scored[]): Scored[] {
  return [...scored].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aTs = a.lastTs ?? Number.NEGATIVE_INFINITY;
    const bTs = b.lastTs ?? Number.NEGATIVE_INFINITY;
    if (aTs !== bTs) return aTs - bTs;
    return a.order - b.order;
  });
}

function recipeItemOf(slot: RecipeItem['slot'], ref: string, reason: string): RecipeItem {
  return { slot, ref, type: 'arcade', reason_fa: reason };
}

function fixedReasonOf(ctx: RunContext, group: string): string {
  const title = ctx.focusTitlesByGroup.get(group);
  return title ? `هدف پرونده: ${title}` : BAND_FALLBACK_REASON_FA;
}

function buildRecipe(ranked: Scored[], ctx: RunContext, ageYears: number | null): RecipeItem[] {
  const usedRefs = new Set<string>();
  const recipe: RecipeItem[] = [];

  // گرم‌کردن: چراغ واکنش اگر سن ۴-۱۵ سازگار، وگرنه واکنش ساده باشگاه.
  const warmupRef = ageFits(RECO_CATALOG[0].ages, ageYears) ? 'alertness-fa' : 'sd-reaction-fa';
  const warmupGroup = SLUG_GROUP[warmupRef] ?? 'general';
  recipe.push(recipeItemOf('warmup', warmupRef, fixedReasonOf(ctx, warmupGroup)));
  usedRefs.add(warmupRef);

  // دو اصلی: دو تمرین برتر از دو گروه متفاوت.
  const pickedGroups = new Set<string>();
  for (const item of ranked) {
    if (recipe.filter((r) => r.slot === 'main').length >= 2) break;
    if (usedRefs.has(item.ref) || pickedGroups.has(item.group)) continue;
    pickedGroups.add(item.group);
    usedRefs.add(item.ref);
    recipe.push(recipeItemOf('main', item.ref, reasonOf(item)));
  }

  // خاتمه: دنبال‌رو (۵-۱۲)؛ جبرانی sd-path-fa / sd-tapSeq-fa.
  const closingCandidates: Array<{ ref: string; group: string }> = [];
  if (ageFits({ min: 5, max: 12 }, ageYears)) closingCandidates.push({ ref: 'pursuit-rotor-fa', group: 'visualmotor' });
  closingCandidates.push({ ref: 'sd-path-fa', group: 'executive' }, { ref: 'sd-tapSeq-fa', group: 'visualmotor' });
  const closing = closingCandidates.find((c) => !usedRefs.has(c.ref));
  if (closing) {
    usedRefs.add(closing.ref);
    recipe.push(recipeItemOf('closing', closing.ref, fixedReasonOf(ctx, closing.group)));
  }
  return recipe;
}

function buildPractice(ranked: Scored[], usedRefs: Set<string>): PracticeItem[] {
  const practice: PracticeItem[] = [];
  for (const item of ranked) {
    if (practice.length >= 6) break;
    if (usedRefs.has(item.ref)) continue;
    usedRefs.add(item.ref);
    practice.push({ ref: item.ref, type: 'arcade', group: item.group, reason_fa: reasonOf(item) });
  }
  return practice;
}

export function recommendGames(input: RecommendationInput): RecommendationSet {
  const focusKeys = (Array.isArray(input.focusKeys) ? input.focusKeys : []).filter((k) => typeof k === 'string' && k !== '');
  const rows = (Array.isArray(input.arcadeRows) ? input.arcadeRows : []).filter((r) => r && typeof r.game_slug === 'string');
  const ageYears = typeof input.ageYears === 'number' && Number.isFinite(input.ageYears) ? input.ageYears : null;
  const band = typeof input.band === 'string' && input.band !== '' ? input.band : null;

  const inputs = {
    focus_keys: focusKeys,
    runs_count: rows.length,
    distinct_games: new Set(rows.map((r) => r.game_slug)).size
  };

  const set = (session_recipe: RecipeItem[], practice_items: PracticeItem[]): RecommendationSet => ({
    age_years: ageYears,
    band,
    inputs,
    session_recipe,
    practice_items,
    disclaimer_fa: RECOMMENDER_DISCLAIMER_FA,
    version: RECOMMENDER_VERSION
  });

  // حالت بی‌داده: صفر اجرا و صفر هدف → دستور جلسه باندی PATHWAY_SUGGEST.
  if (rows.length === 0 && focusKeys.length === 0) {
    const recipe = (BAND_RECIPE[band ?? 'all'] ?? BAND_RECIPE.all).map((r) => ({ ...r, reason_fa: BAND_RECIPE_REASON_FA }));
    return set(recipe, []);
  }

  const sortedFacts = [...factsOf(rows)].sort((a, b) => a.ts - b.ts);
  const ctx = runContextOf(sortedFacts, focusTitlesOf(focusKeys));
  ctx.activeRx = new Set(
    (Array.isArray(input.prescriptions) ? input.prescriptions : [])
      .filter((p) => p && typeof p.ref === 'string' && p.status === 'active')
      .map((p) => p.ref)
  );
  const ranked = rankScored(scoreCatalog(ctx, ageYears));
  const recipe = buildRecipe(ranked, ctx, ageYears);
  const usedRefs = new Set(recipe.map((r) => r.ref));
  return set(recipe, buildPractice(ranked, usedRefs));
}

/* ---------- موج ۱.۲۷.۱۶۶ — واژگان موضوعی واحد کاتالوگ (فاز ۱ حکم داوری مسابقهٔ طراحی) ----------
   ماژول مستقل نقشهٔ موضوعی: rehacom.js فقط re-export می‌کند تا مرز LOC گیت کمپلکسیتی و تک‌منبع‌شدن
   ایمپورت‌ها هر دو حفظ شوند. مأخذ چینش: §۲ سند «کاتالوگ موضوعی کشویی (آکاردئونی)» + §۵ حکم داوری
   (مسیر دوفازی؛ سربرگ‌های همین آکاردئون دقیقاً سطح ۱ درخت آینده‌اند). هشت گروه موضوعی + «خانواده و
   پایبندی» به‌عنوان گروه جانبی که فقط با آیتم زنده رندر می‌شود. نگاشت صرفاً داده‌ای است: هیچ اسلاگی
   جابه‌جا یا حذف نمی‌شود و REHACOM_GROUPS برای توصیه‌گر/راهنمای درمانگر/پیشرفت دست‌نخورده می‌ماند —
   فقط کاتالوگ واژگان تازه را می‌خواند. دو جای‌گذاری مرزی (ترمز و تداخل رنگ‌ها در «مهار پاسخ و
   تداخل») تا حکم درمان‌شناس طبق سند داوری همین‌جا می‌مانند. رنگ چیپ هر گروه از توکن‌های hue مرکز —
   نه گروه تکراری در یک صفحه. */
export const CATALOG_THEMES = [
  { id: 't-attention', title: 'توجه و تمرکز', cls: 'gmk-chip--d2', desc: 'هوشیاری، توجه پایدار و تقسیم‌شده، جست‌وجوی دیداری' },
  { id: 't-inhibition', title: 'مهار پاسخ و تداخل', cls: 'gmk-chip--d6', desc: 'بازداری پاسخ و مهار تداخل — گو/نوگو، فلنکر، استروپ' },
  { id: 't-memory', title: 'حافظهٔ کاری و حافظه', cls: 'gmk-chip--d9', desc: 'فراخنای، ن‌پشت، کورسی و جفت‌انجام — سنجه‌های معیار حافظه' },
  { id: 't-executive', title: 'حل مسئله و انعطاف', cls: 'gmk-chip--d8', desc: 'دنباله‌یابی، کشف قاعده، برنامه‌ریزی و تغییر برداری' },
  { id: 't-numeric', title: 'عدد، حساب و استدلال', cls: 'gmk-chip--d3', desc: 'حس عدد، محاسبهٔ ذهنی و استدلال سیال' },
  { id: 't-spatial', title: 'تجسم فضایی', cls: 'gmk-chip--d5', desc: 'چرخش ذهنی، فراخنای فضایی و ساخت دیداری‌ساختنی' },
  { id: 't-reading', title: 'زبان و روانی کلامی', cls: 'gmk-chip--d7', desc: 'روانی کلامی، واژه‌سازی و سرعت خواندن' },
  { id: 't-speed', title: 'سرعت و هماهنگی حرکتی', cls: 'gmk-chip--d1', desc: 'سرعت پردازش، زمان واکنش و هماهنگی دوسویه' },
  { id: 't-family', title: 'خانواده و پایبندی', cls: 'gmk-chip--d4', desc: 'تمرین‌های همراهی خانواده و پایبندی' }
];

export const CATALOG_THEME_BY_ID = Object.fromEntries(CATALOG_THEMES.map((t) => [t.id, t]));

/* نگاشت اسلاگ → گروه موضوعی؛ پوشش دقیقاً برابر کاتالوگ ۵۶تایی (آزمون پاریتی می‌بندد: نه کم، نه زیاد).
   تمرین‌های باشگاه با اسلاگ کامل کلید خورده‌اند تا بانک و باشگاه با یک واژگان خوانده شوند —
   بدون بازتولید sd-exercises.js و بدون دست‌زدن به مولد آن. */
export const THEME_BY_SLUG = {
  /* توجه و تمرکز */
  'alertness-fa': 't-attention', 'vigilance-fa': 't-attention', 'train-of-thoughts-fa': 't-attention',
  'schulte-table-fa': 't-attention', 'rotating-schulte-fa': 't-attention', 'challenge-10-seconds-fa': 't-attention',
  'sd-binding-fa': 't-attention', 'sd-pilot-fa': 't-attention', 'sd-radar-fa': 't-attention',
  /* مهار پاسخ و تداخل */
  'stop-signal-fa': 't-inhibition',
  'sd-flanker-fa': 't-inhibition', 'sd-gonogo-fa': 't-inhibition', 'sd-msit-fa': 't-inhibition', 'sd-clash-fa': 't-inhibition',
  /* حافظهٔ کاری و حافظه */
  'spatial-nback-fa': 't-memory', 'pinball-recall-fa': 't-memory', 'baby-animal-fa': 't-memory', 'frog-memory-fa': 't-memory',
  'sd-digits-fa': 't-memory', 'sd-echo-fa': 't-memory', 'sd-grid-fa': 't-memory', 'sd-span-fa': 't-memory',
  'sd-memoria-fa': 't-memory', 'sd-pairs-fa': 't-memory', 'sd-stories-fa': 't-memory', 'sd-vault-fa': 't-memory',
  /* حل مسئله و انعطاف */
  'trail-fa': 't-executive',
  'sd-path-fa': 't-executive', 'sd-sorting-fa': 't-executive', 'sd-switch-fa': 't-executive', 'sd-towers-fa': 't-executive', 'sd-resources-fa': 't-executive',
  /* عدد، حساب و استدلال */
  'counting-boxes-fa': 't-numeric',
  'sd-crackTheCode-fa': 't-numeric', 'sd-game2048-fa': 't-numeric', 'sd-odd-fa': 't-numeric', 'sd-dots-fa': 't-numeric', 'sd-math-fa': 't-numeric',
  /* تجسم فضایی */
  'sd-matrix-fa': 't-spatial', 'sd-nonogram-fa': 't-spatial', 'sd-rotate-fa': 't-spatial', 'sd-tangram-fa': 't-spatial',
  /* زبان و روانی کلامی */
  'sd-anagrams-fa': 't-reading', 'sd-fluency-fa': 't-reading', 'sd-reading-fa': 't-reading',
  /* سرعت و هماهنگی حرکتی */
  'pursuit-rotor-fa': 't-speed', 'fish-trace-fa': 't-speed', 'peripheral-speed-fa': 't-speed',
  'sd-glance-fa': 't-speed', 'sd-reaction-fa': 't-speed', 'sd-reflex-fa': 't-speed', 'sd-crossMove-fa': 't-speed',
  'sd-dualTask-fa': 't-speed', 'sd-rhythm-fa': 't-speed', 'sd-swipePattern-fa': 't-speed', 'sd-tapSeq-fa': 't-speed'
};

/* نگاشت kind → گروه موضوعی؛ پوشش کامل KIND_TIER_ROLE (آزمون پاریتی می‌بندد) + simon که در رجیستری
   هست اما در KIND_TIER_ROLE بازنشسته شده — بستهٔ قدیمی اگر روزی دیده شود بی‌گروه نمی‌ماند. */
export const THEME_BY_KIND = {
  scan: 't-attention',
  gonogo: 't-inhibition', stroop: 't-inhibition', flanker: 't-inhibition',
  nback: 't-memory', corsi: 't-memory', span: 't-memory', simon: 't-memory',
  numline: 't-numeric', numcompare: 't-numeric', mathfacts: 't-numeric', math_facts: 't-numeric',
  pa: 't-reading', letter_sound: 't-reading',
  adherence: 't-family'
};

/** گروه موضوعی اسلاگ؛ اسلاگ ناشناخته به کف ورود «توجه و تمرکز» می‌رود تا رابط زنده بماند (پاریتی پوشش را می‌بندد) */
export function themeOfSlug(slug) {
  return THEME_BY_SLUG[slug] ?? 't-attention';
}

/** گروه موضوعی kind بستهٔ بانک؛ kind ناشناخته به کف ورود می‌رود */
export function themeOfKind(kindRef) {
  return THEME_BY_KIND[kindRef] ?? 't-attention';
}

export const REHACOM_GROUPS = [
  {
    id: 'attention',
    title: 'توجه',
    icon: 'target',
    cls: 'gmk-chip--d2',
    codes: 'ALTA · VIG2 · AUFM · GEA2 · SUSA · REVE',
    desc: 'هوشیاری، توجه پایدار و انتخابی، بازداری پاسخ، تعقیب چندشیء'
  },
  {
    id: 'speed',
    title: 'سرعت پردازش',
    icon: 'zap',
    cls: 'gmk-chip--d1',
    codes: 'Reaction Time · UFOV (موج ۱.۲۷.۱۳۷ — سیناپس‌دوجو)',
    desc: 'سرعت پردازش پایه و زمان واکنش ساده و انتخابی'
  },
  {
    id: 'memory',
    title: 'حافظه',
    icon: 'brain',
    // رنگ یکتا — d1 پیش‌تر با «سرعت پردازش» تصادم داشت؛ در این نقشه d1 تا d8 همه گرفته شده‌اند، پس hue تازهٔ d9
    cls: 'gmk-chip--d9',
    codes: 'WOME · VERB · WORT · GESI · BILD · MEMO',
    desc: 'حافظهٔ فعال، کلامی، تجسمی، توپولوژیک و چهره'
  },
  {
    id: 'executive',
    title: 'کارکردهای اجرایی',
    icon: 'puzzle',
    cls: 'gmk-chip--d8',
    codes: 'Planning · Trail Making · Logical Reasoning · Inhibition',
    desc: 'برنامه‌ریزی، حل مسئله، تفکر منطقی و جست‌وجوی دیداری دنباله‌دار'
  },
  {
    id: 'spatial',
    title: 'دیداری‌ساختنی و فضایی',
    icon: 'layers',
    cls: 'gmk-chip--d5',
    codes: 'KONS · RO3D · SPOT · VRO1',
    desc: 'ساخت دیداری، عملیات فضایی و چرخش ذهنی'
  },
  {
    id: 'visualmotor',
    title: 'دیداری‌حرکتی',
    icon: 'compass',
    cls: 'gmk-chip--d6',
    codes: "Captain's Log: Visual Motor Skills",
    desc: 'هماهنگی چشم و دست و تعقیب دیداری'
  },
  {
    id: 'numeric',
    title: 'عدد و استدلال',
    icon: 'grid',
    cls: 'gmk-chip--d3',
    codes: 'Numbers · Logic Skills',
    desc: 'حس عددی، خط اعداد و استدلال منطقی'
  },
  {
    id: 'reading',
    title: 'خواندن و آگاهی واجی',
    icon: 'book',
    cls: 'gmk-chip--d7',
    codes: '',
    desc: 'مداخله‌های خواندن و آگاهی واجی + روانی کلامی و واژگان (تکمیلی)'
  },
  {
    id: 'family',
    title: 'خانواده و پایبندی',
    icon: 'heart',
    cls: 'gmk-chip--d4',
    codes: '',
    desc: 'دستهٔ تکمیلی پایبندی خانواده'
  },
  {
    id: 'general',
    title: 'عمومی',
    icon: 'gamepad',
    cls: '',
    codes: '',
    desc: 'فعالیت‌های فاقد دستهٔ مشخص'
  }
];

export const REHACOM_GROUP_BY_ID = Object.fromEntries(REHACOM_GROUPS.map((g) => [g.id, g]));

export const REHACOM_GROUP_BY_GOAL = {
  inhibition: 'attention',
  scan_attention: 'attention',
  flanker_attention: 'attention',
  stroop_attention: 'attention',
  trail_attention: 'attention',
  numline: 'numeric',
  numline_road: 'numeric',
  numcompare: 'numeric',
  math_facts: 'numeric',
  pa: 'reading',
  letter_sound: 'reading',
  adherence: 'family'
};

const GOAL_TITLE_HINTS = [
  ['حافظه', 'memory'],
  ['توجه', 'attention'],
  ['بازداری', 'attention'],
  ['عدد', 'numeric'],
  ['محاسبه', 'numeric'],
  ['خواندن', 'reading'],
  ['واج', 'reading'],
  ['خانواده', 'family'],
  ['فضا', 'spatial'],
  ['دیداری', 'spatial']
];

export function rehacomGroupOfGoal(goalId, goalTitle) {
  if (REHACOM_GROUP_BY_GOAL[goalId]) return REHACOM_GROUP_BY_GOAL[goalId];
  const t = goalTitle ?? '';
  for (const [needle, gid] of GOAL_TITLE_HINTS) {
    if (t.includes(needle)) return gid;
  }
  return null;
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faNum(input) {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export const TIER_LABELS = ['بیداری', 'پایدار', 'انتخابی', 'دوگانه'];

export const TIER_STEP_LABELS = TIER_LABELS.map((t, i) => `${t} — گام ${faNum(i + 1)} از ${faNum(TIER_LABELS.length)}`);

export const ROLE_LABELS = { warmup: 'گرم‌کردن', main: 'بلوک اصلی', closing: 'خاتمه‌کننده' };

export const ROLE_RANK = { warmup: 0, main: 1, closing: 2 };

export const AGE_BANDS = [
  { id: 'all', label: 'همهٔ سن‌ها', min: null, max: null },
  { id: '۴تا۶', label: `${faNum(4)} تا ${faNum(6)} سال`, min: 4, max: 6 },
  { id: '۷تا۹', label: `${faNum(7)} تا ${faNum(9)} سال`, min: 7, max: 9 },
  { id: '۱۰تا۱۲', label: `${faNum(10)} تا ${faNum(12)} سال`, min: 10, max: 12 },
  { id: '۱۳تا۱۵', label: `${faNum(13)}+ — روی نردبان ${faNum(7)} تا ${faNum(12)}`, min: 13, max: 15 }
];

/* موج ۱.۲۷.۱۷۶ — «برو / نرو» بانکی (gonogo) و «قطار حساب» (mathfacts) به حکم کارفرما از
   عرضهٔ تازه کنار می‌روند: ردیف‌های game_packages با مایگریشن ۰۱۶۳ بازنشسته می‌شوند و
   ردیف‌های پیشنهاد مسیر هم برداشته شدند. موتور kind و نگاشت‌های نتایج قدیمی (MIND_BY_KIND،
   progress-lines) سر جایشان می‌مانند تا تجویزهای باز و تاریخچه دست‌نخورده بمانند. */
export const KIND_TIER_ROLE = {
  scan: { tier: 2, roles: ['main'], group: 'attention' },
  stroop: { tier: 2, roles: ['main'], group: 'attention' },
  flanker: { tier: 2, roles: ['main'], group: 'attention' },
  nback: { tier: null, roles: ['main'], group: 'memory' },
  corsi: { tier: null, roles: ['main'], group: 'memory' },
  span: { tier: null, roles: ['main'], group: 'memory' },
  numline: { tier: null, roles: ['main'], group: 'numeric' },
  numcompare: { tier: null, roles: ['main'], group: 'numeric' },
  pa: { tier: null, roles: ['main'], group: 'reading' },
  letter_sound: { tier: null, roles: ['main'], group: 'reading' },
  adherence: { tier: null, roles: ['main'], group: 'family' }
};

export const KIND_TIER_ROLE_DEFAULT = { tier: null, roles: ['main'], group: null };

export function kindTierRoleOfPkg(pkg) {
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  const keys = [];
  for (const m of missions) {
    if (m?.game) keys.push(m.game);
    if (Array.isArray(m?.items)) for (const it of m.items) if (it?.type) keys.push(it.type);
  }
  const goals = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  keys.push(...goals);
  for (const k of keys) {
    if (KIND_TIER_ROLE[k]) return KIND_TIER_ROLE[k];
  }
  return KIND_TIER_ROLE_DEFAULT;
}

export function pkgMatchesKind(pkg, kindRef) {
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  for (const m of missions) {
    if (m?.game === kindRef) return true;
    if (Array.isArray(m?.items)) for (const it of m.items) if (it?.type === kindRef) return true;
  }
  const goals = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  return goals.includes(kindRef);
}

/* موج ۱.۲۷.۱۴۱ — چهار تکراری قدیمی حذف شدند (نسخهٔ زندهٔ پارادایم در باشگاه ذهن:
   sd-memoria/sd-towers/sd-tangram/sd-game2048). عناوین نتایجِ قدیمیِ ثبت‌شده با همین نقشه خوانده
   می‌شود تا خط نتایج پرونده گراسیا از بین نرود — داده‌های D1 هرگز پاک نمی‌شوند. */
/* موج ۱.۲۷.۱۷۶ — چهار بازنشستگی به حکم کارفرما پس از بازی کامل همهٔ بازی‌ها: ترمز، بساط بازار،
   ردیابی ماهی درخشان و نگاه مرکز/نشانهٔ پیرامون از کاتالوگ حذف شدند؛ ردیف‌های قدیمی
   arcade_results با همین نقشه خوانده می‌شوند — داده‌ها هرگز پاک نمی‌شوند. */
export const LEGACY_ARCADE_TITLES = {
  '2048-fa': 'عددخانه (بازنشسته)',
  'tangram-fa': 'تنگرام (بازنشسته)',
  'tower-fa': 'برج برنامه‌ریزی (بازنشسته)',
  'memory-match-fa': 'جفت‌یاب چهره‌ها (بازنشسته)',
  'stop-signal-fa': 'ترمز (بازنشسته)',
  'sd-resources-fa': 'بساط بازار (بازنشسته)',
  'fish-trace-fa': 'ردیابی ماهی درخشان (بازنشسته)',
  'peripheral-speed-fa': 'نگاه مرکز، نشانهٔ پیرامون (بازنشسته)'
};

export const ARCADE_GAMES = [
  {
    slug: 'alertness-fa',
    titleFa: 'چراغ واکنش',
    group: 'attention',
    reha: 'ALTA — بیداری',
    desc: 'نور که روشن شد، در اسرع وقت لمس کن؛ تمرین واکنش ساده با دو دور فاصله‌های متفاوت.',
    source: 'پورت پارادایم واکنش ساده — پیاده‌سازی آزاد مرکز',
    tier: 0,
    roles: ['warmup'],
    ages: { min: 4, max: 15 },
    minutes: { min: 2, max: 4 }
  },
  {
    slug: 'vigilance-fa',
    titleFa: 'نگهبان توجه',
    group: 'attention',
    reha: 'SUSA / VIG2 — توجه پایدار',
    desc: 'به همهٔ ستاره‌ها ضربه بزن؛ فقط ستارهٔ خواب‌آلود ۳ را بگذار بخوابد (پارادایم SART).',
    source: 'پورت مفهومی پارادایم توجه پایدار — پیاده‌سازی آزاد مرکز',
    tier: 1,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 6, max: 10 }
  },
  /* موج ۱.۲۷.۱۷۶ — «ترمز» (stop-signal-fa) به حکم کارفرما حذف شد؛ ردیف‌های قدیمی با LEGACY_ARCADE_TITLES خوانده می‌شوند. */
  {
    slug: 'spatial-nback-fa',
    titleFa: 'حافظهٔ مکان',
    group: 'memory',
    reha: 'WOME — حافظهٔ فعال',
    desc: 'مکانِ محرکِ چند گامِ عقب را به خاطر بسپار و هنگام تکرار اعلام کن؛ سطح‌ها با موفقیت بالا می‌روند.',
    source: 'پورت پارادایم یادآوری به‌عقب — پیاده‌سازی آزاد مرکز',
    tier: null,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 5, max: 10 }
  },
  {
    slug: 'trail-fa',
    titleFa: 'مسیر پیوند',
    group: 'executive',
    reha: 'Trail Making — دنباله‌یابی',
    desc: 'نقاط را به ترتیب به هم برسان و مسیر را کامل کن؛ با ترکیب رقم و حرف سخت‌تر می‌شود.',
    source: 'پورت پارادایم دنباله‌یابی — پیاده‌سازی آزاد مرکز',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 7, max: 15 },
    minutes: { min: 4, max: 8 }
  },
  {
    slug: 'pursuit-rotor-fa',
    titleFa: 'دنبال‌رو',
    group: 'visualmotor',
    reha: 'Pursuit Rotor — دیداری‌حرکتی',
    desc: 'انگشتت را همراه نورِ در حال چرخش نگه دار؛ مسیر دورها سخت‌تر می‌شود.',
    source: 'پورت پارادایم دیداری‌حرکتی — پیاده‌سازی آزاد مرکز',
    tier: null,
    roles: ['closing'],
    ages: { min: 5, max: 12 },
    minutes: { min: 2, max: 4 }
  },
  {
    slug: 'pinball-recall-fa',
    titleFa: 'آینه‌های پنهان',
    group: 'memory',
    reha: 'WOME — حافظهٔ فعال',
    desc: 'آینه‌ها را یک‌بار ببین و در ذهنت نگه دار؛ بعد مسیر توپ را دنبال کن و جای خروجش را پیش‌گویی کن.',
    source: 'open-pinball-recall (ISC) — پورت پارادایم',
    tier: null,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 5, max: 8 }
  },
  {
    slug: 'train-of-thoughts-fa',
    titleFa: 'قطار افکار: مسیرگردان',
    group: 'attention',
    reha: 'توجه تقسیم‌شده — قطارها',
    desc: 'جریان پیوستهٔ قطارها همه‌بار بیشتر می‌شود؛ با کلیدهای راه‌آهن هر قطار را به ایستگاه هم‌رنگ خودش برسان.',
    source: 'پورت پارادایم تقسیم توجه — پیاده‌سازی آزاد مرکز',
    tier: null,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 4, max: 10 }
  },
/* موج ۱.۲۷.۱۳۷ — ۴۰ تمرین باشگاه ذهن؛ هم‌بایت با SESSION_ARCADE_GAMES در types.ts (قرارداد تک‌منبع).
   tier = درجهٔ شواهد علمی (A=1 پایهٔ آزمون استاندارد / B=2 پارادایم شناخته‌شده / C=3 بازی الهام‌گرفته).
   سند: docs/games/SCIENTIFIC-TAXONOMY.fa.md؛ بانک اصلی این اسلاگ‌ها را به باشگاه ذهن واگذار می‌کند؛
   ages نال است چون ردیف‌های sd هم‌بایت با SESSION_ARCADE_GAMES می‌مانند؛ باند سنی واقعی این
   تمرین‌ها در نقشه SD_AGE_BANDS پایین صفحه است (فقط تمرین‌های با سند صریح؛ بقیه مرز باز) */
  { slug: 'sd-glance-fa', titleFa: 'یک نگاه', group: 'speed', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 3, max: 4 } },
  { slug: 'sd-path-fa', titleFa: 'مسیر اعداد', group: 'executive', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-reaction-fa', titleFa: 'واکنش ساده', group: 'speed', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-reflex-fa', titleFa: 'واکنش انتخابی', group: 'speed', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-binding-fa', titleFa: 'رنگ و شکل', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-flanker-fa', titleFa: 'آزمون فلنکر', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-gonogo-fa', titleFa: 'برو / نرو', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-msit-fa', titleFa: 'رقم فریبکار', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-pilot-fa', titleFa: 'خلبان', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-radar-fa', titleFa: 'رادار', group: 'attention', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 3, max: 5 } },
  { slug: 'sd-digits-fa', titleFa: 'رقم‌های آخر', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 3, max: 5 } },
  { slug: 'sd-echo-fa', titleFa: 'پژواک مکان', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-grid-fa', titleFa: 'شبکهٔ نور', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-span-fa', titleFa: 'فراخنای ارقام', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 3, max: 5 } },
  { slug: 'sd-memoria-fa', titleFa: 'کارت‌های حافظه', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-pairs-fa', titleFa: 'جفت‌ها', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-stories-fa', titleFa: 'حافظهٔ داستان', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 3, max: 7 } },
  { slug: 'sd-vault-fa', titleFa: 'گنجینهٔ واژه‌ها', group: 'memory', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-clash-fa', titleFa: 'تداخل رنگ‌ها', group: 'executive', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-sorting-fa', titleFa: 'دسته‌بندی کارت‌ها', group: 'executive', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-switch-fa', titleFa: 'تغییر قانون', group: 'executive', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-matrix-fa', titleFa: 'ماتریس فضایی', group: 'spatial', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 3, max: 4 } },
  { slug: 'sd-nonogram-fa', titleFa: 'نونوگرام', group: 'spatial', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-rotate-fa', titleFa: 'چرخش‌ها', group: 'spatial', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-tangram-fa', titleFa: 'تانگرام', group: 'spatial', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-crackTheCode-fa', titleFa: 'رمزگشایی', group: 'numeric', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-game2048-fa', titleFa: '2048', group: 'numeric', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-odd-fa', titleFa: 'مورد متفاوت', group: 'numeric', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  /* موج ۱.۲۷.۱۷۶ — «بساط بازار» (sd-resources-fa) به حکم کارفرما حذف شد؛ ردیف‌های قدیمی با LEGACY_ARCADE_TITLES خوانده می‌شوند. */
  { slug: 'sd-towers-fa', titleFa: 'برج‌ها', group: 'executive', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 3, max: 7 } },
  { slug: 'sd-anagrams-fa', titleFa: 'حروف درهم', group: 'reading', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-dots-fa', titleFa: 'تخمین نقطه‌ها', group: 'numeric', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-fluency-fa', titleFa: 'شکار واژه', group: 'reading', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-math-fa', titleFa: 'حساب سریع', group: 'numeric', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-reading-fa', titleFa: 'تندخوانی', group: 'reading', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-crossMove-fa', titleFa: 'حرکات ضربدری', group: 'visualmotor', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-dualTask-fa', titleFa: 'تکلیف دوگانهٔ دوطرفه', group: 'visualmotor', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-rhythm-fa', titleFa: 'ریتم دوطرفه', group: 'visualmotor', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-swipePattern-fa', titleFa: 'کشیدن دوطرفه', group: 'visualmotor', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-tapSeq-fa', titleFa: 'ضربهٔ دوطرفه', group: 'visualmotor', reha: 'باشگاه ذهن (کپی وفادار)', desc: 'تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.', source: 'پیاده‌سازی اختصاصی مرکز — نسخهٔ باشگاه ذهن', tier: 3, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  /* موج ۱.۲۷.۱۶۰ — دو شولتهٔ تازه؛ پورت وفادار FreeFocusGames (loethen/freefocusgames، AGPL-3.0) —
     پیاده‌سازی پاک‌اسکریپت از مشخصات مکانیک (بدون کپی کد)، بدون تایمر به فرمان کارفرما،
     ارقام با فونت فارسی وزیرمتن (واریانت FD). تایر ۲ = پارادایم شناخته‌شدهٔ جدول شولته (۱۹۵۷). */
  { slug: 'schulte-table-fa', titleFa: 'جدول شولته', group: 'attention', reha: 'شولته — جست‌وجوی دیداری', desc: 'جدول ۵×۵ شماره‌ها را به ترتیب از ۱ تا ۲۵ پیدا کن؛ بدون تایمر، با آرامش و تمرکز.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 2, roles: ['main'], ages: { min: 5, max: 15 }, minutes: { min: 2, max: 4 } },
  { slug: 'rotating-schulte-fa', titleFa: 'شولتهٔ چرخان', group: 'attention', reha: 'شولتهٔ چرخان — جست‌وجوی دیداری پویا', desc: 'سه حلقهٔ چرخان با ۴۲ عدد؛ آن‌ها را به ترتیب پیدا کن؛ جست‌وجو در حال حرکت.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 2, roles: ['main'], ages: { min: 8, max: 15 }, minutes: { min: 3, max: 6 } },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی کتابخانه؛ پورت مشاهده‌محور FreeFocusGames */
  { slug: 'baby-animal-fa', titleFa: 'جفت‌یابی بچه‌جانوران', group: 'memory', reha: 'جفت‌یابی کارت — حافظهٔ دیداری', desc: 'دو کارت برگردان تا جفت هر بچه‌جانور را پیدا کنی؛ حرکت کمتر یعنی حافظهٔ بهتر.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 3, roles: ['main'], ages: { min: 4, max: 15 }, minutes: { min: 2, max: 4 } },
  /* موج ۱.۲۷.۱۷۶ — «ردیابی ماهی درخشان» و «نگاه مرکز، نشانهٔ پیرامون» به حکم کارفرما حذف شدند؛
     ردیف‌های قدیمی با LEGACY_ARCADE_TITLES خوانده می‌شوند. پرش قورباغه پابرجاست. */
  { slug: 'frog-memory-fa', titleFa: 'پرش قورباغه', group: 'memory', reha: 'حافظهٔ ترتیب — مسیر نیلوفرها', desc: 'مسیر پرش قورباغه روی نیلوفرها را به خاطر بسپار و به همان ترتیب لمس کن.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 2, roles: ['main'], ages: { min: 4, max: 15 }, minutes: { min: 3, max: 5 } },
  /* موج ۱.۲۷.۱۶۳ — کاندید میانهٔ §۸ سند ممیزی کتابخانه؛ پورت مشاهده‌محور FreeFocusGames */
  { slug: 'counting-boxes-fa', titleFa: 'شمارش مکعب‌ها', group: 'numeric', reha: 'حس عددی — شمارش تصویری', desc: 'مکعب‌ها را در یک نگاه ببین؛ بعد از پنهان شدن، شمارشان را بگو.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 2, roles: ['main'], ages: { min: 5, max: 15 }, minutes: { min: 3, max: 5 } },
  /* موج ۱.۲۷.۱۶۳ — کاندید میانهٔ §۸ سند ممیزی؛ نمایش زمان اینجا جزئِ مکانیک است و با قاعدهٔ بی‌تایمر شولته تفاوت دارد */
  { slug: 'challenge-10-seconds-fa', titleFa: 'توقف در ده ثانیه', group: 'general', reha: 'ادراک زمان — شمارش درونی', desc: 'زمان را در دل خودت بشمار و درست روی ده ثانیه متوقف کن؛ در حالت پنهان بدون نگاه کردن.', source: 'پورت وفادار FreeFocusGames — پیاده‌سازی آزاد مرکز', tier: 2, roles: ['main'], ages: { min: 8, max: 15 }, minutes: { min: 2, max: 4 } }
];

const SCHOOL_PATH_ROWS = [
  { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
  /* موج ۱.۲۷.۱۷۶ — ردیف گرم‌کردن gonogo با بازنشستگی بانک گو/نوگو حذف شد. */
  { slot: 'main', type: 'arcade', ref: 'vigilance-fa', minutes: [10, 20] },
  { slot: 'main', type: 'arcade', ref: 'spatial-nback-fa', minutes: [10, 20] },
  { slot: 'main', type: 'arcade', ref: 'sd-towers-fa', minutes: [10, 20] },
  { slot: 'main', type: 'arcade', ref: 'trail-fa', minutes: [10, 20] },
  { slot: 'main', type: 'arcade', ref: 'sd-tangram-fa', minutes: [10, 20] },
  { slot: 'main', type: 'kind', ref: 'nback', minutes: [10, 20] },
  { slot: 'main', type: 'kind', ref: 'scan', minutes: [10, 20] },
  { slot: 'closing', type: 'arcade', ref: 'pursuit-rotor-fa', minutes: [2, 4] },
  { slot: 'closing', type: 'arcade', ref: 'sd-game2048-fa', minutes: [2, 4] },
  { slot: 'closing', type: 'arcade', ref: 'sd-tangram-fa', minutes: [2, 4] }
];

/* موج بازنشستگی منطقی: چهار فعالیت بازنشستهٔ کاتالوگ (2048-fa، tangram-fa، tower-fa،
   memory-match-fa) از پیشنهاد مسیر سشن حذف و به هم‌پارادایمِ باشگاه سیناپس‌دوجو
   بازنگاشت شدند: tower-fa → sd-towers-fa، tangram-fa → sd-tangram-fa،
   2048-fa → sd-game2048-fa، memory-match-fa → sd-memoria-fa — شامل SCHOOL_PATH_ROWS
   (باند ۷ تا ۱۲ و all)، band4_6 و band13_15. سطرهای vigilance-fa، spatial-nback-fa،
   trail-fa، alertness-fa و pursuit-rotor-fa دست‌نخورده‌اند و ARCADE_GAMES (whitelist
   تک‌منبع با سرور) هیچ اسلاگی از دست نداده — صفحه‌ها و نتایج قدیمی زنده می‌مانند. */
export const PATHWAY_SUGGEST = {
  band4_6: [
    { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
    { slot: 'main', type: 'arcade', ref: 'sd-memoria-fa', minutes: [10, 20] },
    { slot: 'main', type: 'kind', ref: 'nback', minutes: [10, 20] },
    { slot: 'main', type: 'kind', ref: 'corsi', minutes: [10, 20] },
    { slot: 'closing', type: 'arcade', ref: 'pursuit-rotor-fa', minutes: [2, 4] },
    { slot: 'closing', type: 'arcade', ref: 'sd-memoria-fa', minutes: [2, 4] }
  ],
  band7_12: SCHOOL_PATH_ROWS,
  band13_15: [
    { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
    { slot: 'main', type: 'arcade', ref: 'spatial-nback-fa', minutes: [10, 20] },
    { slot: 'main', type: 'arcade', ref: 'sd-towers-fa', minutes: [10, 20] },
    { slot: 'main', type: 'arcade', ref: 'sd-game2048-fa', minutes: [10, 20] },
    { slot: 'main', type: 'kind', ref: 'nback', minutes: [10, 20] },
    { slot: 'closing', type: 'arcade', ref: 'sd-game2048-fa', minutes: [2, 4] },
    { slot: 'closing', type: 'arcade', ref: 'trail-fa', minutes: [2, 4] }
  ],
  all: SCHOOL_PATH_ROWS
};

const PATHWAY_BAND_KEY_BY_ID = {
  all: 'all',
  band4_6: 'band4_6',
  band7_12: 'band7_12',
  band13_15: 'band13_15',
  '۴تا۶': 'band4_6',
  '۷تا۹': 'band7_12',
  '۱۰تا۱۲': 'band7_12',
  '۱۳تا۱۵': 'band13_15'
};

export function pathwaySuggestOf(bandId) {
  const rows = PATHWAY_SUGGEST[PATHWAY_BAND_KEY_BY_ID[bandId] ?? 'all'];
  return Array.isArray(rows) ? rows : PATHWAY_SUGGEST.all;
}

/* موج ۱.۲۷.۱۵۸ — CL-6 سند نقد پلهٔ کودک (§۴-۹، §۵-۲، §۵-۶): سه تمرین باشگاه برای کودک ۶ تا ۷ سال
   نامناسب است و در چیدمان پیش‌فرض کودک کنار می‌رود؛ نشان صادقانهٔ «از ۸ سالگی» روی کارت و انتخابگر
   جلسه می‌نشیند. جانشین‌ها فقط همان‌هایی که سند گفته: تکلیف دوگانه → ضربهٔ دوطرفهٔ بدون قفل (tapSeq)،
   تندخوانی → شکار واژه (fluency)؛ بساط بازار فقط حذف می‌شود و جایگزین ساختگی ممنوع است. برای ۸+
   هیچ چیز عوض نمی‌شود؛ هیچ عدد سختی تازه‌ای نیست — فقط برچسب و چیدمان. */
const UNSUITABLE_UNDER8 = {
  /* موج ۱.۲۷.۱۷۶ — «بساط بازار» از کاتالوگ حذف شد؛ ردیفش از این نقشه هم رفت (پاریتی با CHILD_LAYOUT_UNDER8_EXCLUDES). */
  'sd-dualTask-fa': { chip: 'از ۸ سالگی', title: 'نامناسب ۶ تا ۷ سال', insteadOf: 'sd-tapSeq-fa' },
  'sd-reading-fa': { chip: 'از ۸ سالگی', title: 'نامناسب ۶ تا ۷ سال', insteadOf: 'sd-fluency-fa' }
};

function unsuitableUnder8SlugOf(exId) {
  const key = String(exId ?? '').trim().replace(/^sd-/, '').replace(/-fa$/, '');
  return key ? 'sd-' + key + '-fa' : '';
}

/* موج ۱.۲۸.۲ — نقشه باند سنی واقعی تمرین‌های باشگاه ذهن (حکم کارفرما: «فیلتر سنی هدفمند شود،
   نه حذف فیلتر»). مأخذ: جدول §۱ سند competition/r8-sd1.md، جدول نهایی r8-sd2.md و جدول §۶
   r8-sd3.md — فقط باندهایی که سند صراحتاً گفته است ثبت می‌شوند؛ بقیه تمرین‌ها بی‌داده سنی
   می‌مانند و صادقانه «همه سنین» خوانده می‌شوند و همیشه از فیلتر می‌گذرند.
   - sd-radar-fa: «باتری تعقیب چندشیء برای ۷+» (r8-sd1 §۱)
   - sd-msit-fa: چیپ «از ۸ سالگی» + «برای نوجوان+» (r8-sd1 §۱)
   - sd-math-fa: «آزمون ثانویه عددی (۷+)» (r8-sd2 جدول نهایی)
   - sd-dualTask-fa: «چالش فقط ۸+» با چیپ موجود (r8-sd2 جدول نهایی؛ هم‌نوا با UNSUITABLE_UNDER8)
   - sd-reading-fa: «چیپ ۸+» (r8-sd3 §۶؛ هم‌نوا با UNSUITABLE_UNDER8)
   سقف ۱۵ هم‌باند با ردیف‌های بازی‌های مستقل کاتالوگ است. */
const SD_AGE_BANDS = {
  'sd-radar-fa': { min: 7, max: 15 },
  'sd-msit-fa': { min: 8, max: 15 },
  'sd-math-fa': { min: 7, max: 15 },
  'sd-dualTask-fa': { min: 8, max: 15 },
  'sd-reading-fa': { min: 8, max: 15 }
};

export function sdAgeBandOf(slug) {
  return SD_AGE_BANDS[slug] ?? null;
}

/* CL-6: هم شناسه لخت کارت باشگاه ('dualTask') و هم اسلاگ کامل ردیف جلسه ('sd-dualTask-fa') می‌پذیرد */
export function unsuitableUnder8EntryOf(exId) {
  const slug = unsuitableUnder8SlugOf(exId);
  return Object.prototype.hasOwnProperty.call(UNSUITABLE_UNDER8, slug) ? UNSUITABLE_UNDER8[slug] : null;
}

export function isUnsuitableUnder8(exId) {
  return unsuitableUnder8EntryOf(exId) !== null;
}

/* CL-6: گیت سن چیدمان کودک — سن دقیق ≤۷ حاکم است؛ بی‌تاریخچه، فقط باندی که سراسر زیرِ ۸ است (۴تا۶) با سقف ۶ می‌گذرد */
export function childLayoutAgeOf(ageYears, bandId) {
  if (Number.isInteger(ageYears)) return ageYears;
  return (bandId === '۴تا۶' || bandId === 'band4_6') ? 6 : null;
}

/* CL-6: چیدمان سن‌گوش ردیف‌های مسیر — برای کودک ≤۷ سه اسلاگ کنار می‌روند و جانشین‌های سند می‌نشینند؛
   ورودی جهش نمی‌کند و برای سن بزرگ‌تر/null خروجی همان ورودی است */
export function ageLayoutOf(rows, ageYears) {
  if (!Array.isArray(rows) || !Number.isInteger(ageYears) || ageYears > 7) return rows;
  const out = [];
  for (const row of rows) {
    const entry = unsuitableUnder8EntryOf(row && row.ref);
    if (!entry) { out.push(row); continue; }
    if (!entry.insteadOf) continue;
    out.push(Object.assign({}, row, { ref: entry.insteadOf }));
  }
  return out;
}

export function ageFitsBand(age, band) {
  if (!band || band.min == null || band.max == null) return true;
  if (!age || age.min == null || age.max == null) return true;
  return age.min <= band.max && band.min <= age.max;
}

/* موج ۱.۲۷.۱۴۴ — شناسنامهٔ شناختی هر بازی (دستور کارفرما: «برای هر بازی یه شناسنامه درست کن
   که داره چه چیزی از مغز رو هدف میگیره — توجه، حافظه، کدوم کارکرد اجرایی و …»).
   واژگان واحد هدف‌های شناختی برای سه خانوادهٔ کاتالوگ: تمرین‌های باشگاه ذهن (شناسهٔ وندور)，
   بانک بازی‌ها (نوع/kind) و شش بازی زندهٔ قدیمی (اسلاگ). شناسنامه روی کارت‌ها چیپ می‌شود و
   هم‌زمان در فیلتر «هدف تمرین» بانک+باشگاه به کار می‌رود. برچسب‌ها کودک‌درمان‌محور و بدون
   اصطلاح تشخیصی‌اند — شناسنامه ابزار انتخاب درمانگر است، نه برچسب کودک. */
export const MIND_TARGETS = [
  { id: 'att-selective', title: 'توجه انتخابی', desc: 'دامن‌زدن روی هدف و گذشتن از مزاحم‌های کناری.' },
  { id: 'att-sustained', title: 'توجه پایدار', desc: 'نگه‌داشتن تمرکز در کشِ زمان، بدون جاانداختن.' },
  { id: 'att-divided', title: 'توجه تقسیم‌شده', desc: 'پیگیری دو جریان هم‌زمان و جابه‌جایی به‌موقع.' },
  { id: 'att-visual', title: 'جست‌وجوی دیداری', desc: 'یافتن سریع هدف در شلوغی میدان بینایی.' },
  { id: 'inh-response', title: 'بازداری پاسخ', desc: 'جلوگیری از لمس شتاب‌زده؛ «نگرد» را رعایت کردن.' },
  { id: 'inh-interference', title: 'مهار تداخل', desc: 'مقاومت در برابر محرک متعارض (حقهٔ رنگ یا همسایه‌ها).' },
  { id: 'wm-visual', title: 'حافظهٔ کاری دیداری–فضایی', desc: 'نگه‌داشتن و کارکردن با تصویر و مکان در ذهن.' },
  { id: 'wm-verbal', title: 'حافظهٔ کاری شنیداری', desc: 'نگه‌داشتن رقم و واژهٔ شنیده‌شده برای پردازش.' },
  { id: 'wm-update', title: 'به‌روزرسانی حافظهٔ کاری', desc: 'تازه‌سازی پیوستهٔ محتوای ذهن با هر محرک تازه.' },
  { id: 'mem-sequence', title: 'حافظهٔ توالی', desc: 'به‌خاطر سپردن ترتیب درست اجزا.' },
  { id: 'mem-paired', title: 'یادگیری جفتی', desc: 'بستن و بازیابی جفت‌های نماد–واژه.' },
  { id: 'mem-episodic', title: 'حافظهٔ رویدادی', desc: 'به‌خاطر سپردن آنچه کجا و در چه زمینه‌ای دید.' },
  { id: 'exec-plan', title: 'برنامه‌ریزی و حل مسئله', desc: 'چیدن گام‌ها پیش از حرکت برای رسیدن به هدف.' },
  { id: 'exec-shift', title: 'انعطاف شناختی', desc: 'تغییر روان قاعده و مسیر وقتی قانون عوض می‌شود.' },
  { id: 'exec-rule', title: 'کشف قاعده و دسته‌بندی', desc: 'استنتاج قاعدهٔ پنهان از بازخورد و رده‌بندی درست.' },
  { id: 'speed-processing', title: 'سرعت پردازش', desc: 'پردازش سریع و مطمئن اطلاعات دیداری.' },
  { id: 'speed-reaction', title: 'زمان واکنش', desc: 'پاسخ تند و دقیق به نشانه.' },
  { id: 'motor-coord', title: 'هماهنگی دیداری–حرکتی', desc: 'هم‌گامی چشم و دست؛ کنترل دقیق حرکت.' },
  { id: 'spatial-vis', title: 'تجسم فضایی و چرخش ذهنی', desc: 'چرخاندن و سرهم‌کردن شکل‌ها در ذهن.' },
  { id: 'num-sense', title: 'حس عدد و خط عددی', desc: 'جایگاه عدد، مقایسهٔ اندازه و چگالی خط عددی.' },
  { id: 'num-calc', title: 'محاسبهٔ ذهنی', desc: 'بازیابی واقعیت‌های حساب و حساب ذهنِ روان.' },
  { id: 'lang-lit', title: 'روانی خواندن و واژگان', desc: 'دسترسی سریع به واژه و بازآرایی حروف.' }
];

const MIND_BY_SD = {
  glance: ['att-visual', 'speed-processing'],
  reaction: ['speed-reaction'],
  reflex: ['speed-reaction', 'inh-response'],
  path: ['att-visual', 'exec-shift', 'speed-processing'],
  binding: ['att-selective', 'wm-visual'],
  flanker: ['att-selective', 'inh-interference'],
  gonogo: ['inh-response', 'att-sustained'],
  msit: ['inh-interference', 'att-selective'],
  pilot: ['att-divided', 'speed-processing'],
  radar: ['att-divided', 'wm-visual'],
  digits: ['wm-update', 'wm-verbal'],
  echo: ['wm-update', 'wm-verbal'],
  grid: ['wm-visual', 'mem-sequence'],
  span: ['wm-verbal', 'mem-sequence'],
  vault: ['mem-episodic'],
  pairs: ['mem-paired'],
  stories: ['mem-episodic'],
  memoria: ['mem-episodic', 'wm-visual'],
  clash: ['inh-interference', 'att-selective'],
  switch: ['exec-shift'],
  sorting: ['exec-rule', 'exec-shift'],
  rotate: ['spatial-vis'],
  matrix: ['wm-visual', 'spatial-vis'],
  nonogram: ['exec-rule', 'spatial-vis'],
  tangram: ['spatial-vis', 'exec-plan'],
  towers: ['exec-plan'],
  odd: ['exec-rule'],
  game2048: ['exec-plan', 'spatial-vis'],
  crackTheCode: ['exec-rule'],
  math: ['num-calc'],
  reading: ['lang-lit'],
  dots: ['num-sense'],
  anagrams: ['lang-lit', 'wm-verbal'],
  fluency: ['att-visual', 'lang-lit'],
  tapSeq: ['motor-coord', 'mem-sequence'],
  swipePattern: ['motor-coord'],
  rhythm: ['motor-coord', 'att-sustained'],
  crossMove: ['motor-coord', 'inh-response'],
  dualTask: ['att-divided', 'motor-coord']
};

const MIND_BY_KIND = {
  gonogo: ['inh-response', 'att-sustained'],
  scan: ['att-selective', 'inh-response'],
  stroop: ['inh-interference', 'att-selective'],
  flanker: ['att-selective', 'inh-interference'],
  nback: ['wm-update', 'wm-visual'],
  corsi: ['wm-visual', 'mem-sequence'],
  span: ['wm-verbal', 'mem-sequence'],
  simon: ['mem-sequence', 'motor-coord'],
  numline: ['num-sense'],
  numcompare: ['num-sense'],
  mathfacts: ['num-calc'],
  math_facts: ['num-calc'],
  pa: ['mem-paired'],
  letter_sound: ['lang-lit']
};

const MIND_BY_ARCADE = {
  'alertness-fa': ['speed-reaction', 'att-sustained'],
  'vigilance-fa': ['att-sustained'],
  /* موج ۱.۲۷.۱۷۶ — ردیف‌های ترمز/ماهی/پیرامون با حذف بازی‌ها برداشته شدند؛ نتایج قدیمی بدون شناسنامه هم رندر می‌شوند. */
  'spatial-nback-fa': ['wm-update', 'wm-visual'],
  'trail-fa': ['att-visual', 'exec-shift'],
  'pursuit-rotor-fa': ['motor-coord'],
  'pinball-recall-fa': ['wm-visual', 'spatial-vis'],
  'train-of-thoughts-fa': ['att-divided', 'att-sustained'],
  /* موج ۱.۲۷.۱۶۰ — دو شولتهٔ تازه؛ شناسنامهٔ شناختی همان att-visual شولتهٔ قدیمی (حذف‌شده از MIND_BY_KIND) */
  'schulte-table-fa': ['att-visual'],
  'rotating-schulte-fa': ['att-visual', 'att-sustained'],
  'baby-animal-fa': ['mem-episodic', 'wm-visual'],
  'frog-memory-fa': ['mem-sequence', 'wm-visual'],
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی */
  'counting-boxes-fa': ['num-sense', 'wm-visual'],
  /* موج ۱.۲۷.۱۶۳ — توقف در ده ثانیه؛ شمارش درونی در کشِ زمان + بازداری توقف شتاب‌زده */
  'challenge-10-seconds-fa': ['att-sustained', 'inh-response']
};

/** شناسنامهٔ شناختی تمرین باشگاه ذهن بر اساس شناسهٔ وندور (مثل 'flanker') */
export function mindOfSd(exId) {
  return MIND_BY_SD[exId] ?? [];
}

/** شناسنامهٔ شناختی بستهٔ بانک بر اساس نوع/هدف آن (مثل 'numline') */
export function mindOfKind(kindRef) {
  return MIND_BY_KIND[kindRef] ?? [];
}

/** شناسنامهٔ شناختی بازی قدیمی زنده بر اساس اسلاگ (مثل 'alertness-fa') */
export function mindOfArcade(slug) {
  return MIND_BY_ARCADE[slug] ?? [];
}

/* ---------- موج ۱.۲۷.۱۶۶ — واژگان موضوعی واحد کاتالوگ (فاز ۱ حکم داوری مسابقهٔ طراحی) ----------
   دادهٔ نگاشت در ماژول مستقل catalog-themes.js است (مرز LOC گیت کمپلکسیتی) و این‌جا فقط برای
   حفظ تک‌ایمپورت بازی‌ها re-export می‌شود؛ مأخذ چینش و قرارداد پاریتی در همان ماژول مستند است. */
export {
  CATALOG_THEMES,
  CATALOG_THEME_BY_ID,
  THEME_BY_SLUG,
  THEME_BY_KIND,
  themeOfSlug,
  themeOfKind
} from './catalog-themes.js';

/* موج ۱.۲۷.۱۴۴ — بانک تک‌نسخه‌ای (دستور کارفرما: «از این‌ها فقط یک نسخه نگه دار»).
   بانک‌های نسخه‌دار (موج زمان کودک 0153..0159) نسخه‌های 1.0.0/1.1.0 را برای باز ماندن
   تجویزهای قفل‌برنسخه نگه داشتند و صفحه هر نسخه را یک کارت جدا می‌ساخت؛ از این پس در
   همهٔ نمای درمانگر فقط «نمایندهٔ» هر بسته می‌آید: نسخهٔ منتشرِ تازه‌تر، وگرنه تازه‌ترین
   نسخهٔ غیربازنشسته، وگرنه تازه‌ترین نسخهٔ موجود. پایگاه دست‌نخورده می‌ماند (صفر
   مایگریشن)؛ ارسال‌های قفل‌برنسخه و کنسول مدیریت به فهرست کامل سرور دست دارند. */
const PACKAGE_STATUS_RANK = { published: 0, review: 1, draft: 2, retired: 3 };

function versionParts(v) {
  return String(v ?? '0.0.0').split('.').map((p) => parseInt(p, 10) || 0);
}

function isNewerRepresentative(cand, cur) {
  const cr = PACKAGE_STATUS_RANK[cand.status] ?? 9;
  const cu = PACKAGE_STATUS_RANK[cur.status] ?? 9;
  if (cr !== cu) return cr < cu;
  const cv = versionParts(cand.version);
  const pv = versionParts(cur.version);
  for (let i = 0; i < 3; i++) {
    if (cv[i] !== pv[i]) return cv[i] > pv[i];
  }
  return false;
}

/** فهرست همهٔ نسخه‌های سرور → یک نماینده به‌ازای هر شناسهٔ بسته */
export function latestPackageOf(packages) {
  const byId = new Map();
  for (const p of Array.isArray(packages) ? packages : []) {
    if (!p?.id) continue;
    const cur = byId.get(p.id);
    if (!cur || isNewerRepresentative(p, cur)) byId.set(p.id, p);
  }
  return [...byId.values()];
}

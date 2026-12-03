// دسته‌بندی ماژول گیم بر پایهٔ دسته‌ها و ماژول‌های رسمی RehaCom (hasomed GmbH)
// منبع نگاشت: docs/games/PIVOT-REHACOM-CAPTAINSLOG.md — راستی‌آزمایی rehacom.com (۲۰۲۶-۱۲-۰۳)
// کدهای ماژول (ALTA، WOME و…) همان کدهای رسمی کاتالوگ RehaCom هستند؛ فعالیت‌های
// «مستقل» (سطح صفر خط تولید کپی-اول) در public/arcade/<slug>/ میزبانی می‌شوند.

export const REHACOM_GROUPS = [
  {
    id: 'attention',
    title: 'توجه',
    icon: 'target',
    cls: 'gmk-chip--d2',
    codes: 'ALTA · VIG2 · AUFM · GEA2 · SUSA · REVE',
    desc: 'هوشیاری، توجه پایدار و انتخابی، بازداری پاسخ'
  },
  {
    id: 'memory',
    title: 'حافظه',
    icon: 'brain',
    cls: 'gmk-chip--d1',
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
    desc: 'دستهٔ تکمیلی مداخله‌های خواندن (خارج از کاتالوگ RehaCom)'
  },
  {
    id: 'family',
    title: 'خانواده و پایبندی',
    icon: 'heart',
    cls: 'gmk-chip--d4',
    codes: '',
    desc: 'دستهٔ تکمیلی پایبندی خانواده (خارج از کاتالوگ RehaCom)'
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

// نگاشت شناسهٔ هدف‌های درمانی بانک بازی‌ها به دستهٔ RehaCom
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

// واژگان عنوان هدف → دسته (برای هدف‌هایی که شناسهٔ صریح در نگاشت بالا ندارند)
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

/** شناسهٔ دستهٔ RehaCom برای یک هدف درمانی؛ ناشناخته → null */
export function rehacomGroupOfGoal(goalId, goalTitle) {
  if (REHACOM_GROUP_BY_GOAL[goalId]) return REHACOM_GROUP_BY_GOAL[goalId];
  const t = goalTitle ?? '';
  for (const [needle, gid] of GOAL_TITLE_HINTS) {
    if (t.includes(needle)) return gid;
  }
  return null;
}

// فعالیت‌های مستقل (سطح صفر خط تولید کپی-اول — docs/games/PIVOT-REHACOM-CAPTAINSLOG.md بند ۵)
// سطح صفر: صفحهٔ خودکفا، فارسی/RTL، بدون ثبت نتیجه؛ آمادهٔ اجرای مستقیم روی تبلت درمانگر.
export const ARCADE_GAMES = [
  {
    slug: 'alertness-fa',
    titleFa: 'چراغ واکنش',
    group: 'attention',
    reha: 'ALTA — بیداری',
    desc: 'نور که روشن شد، در اسرع وقت لمس کن؛ تمرین واکنش ساده با دو دور فاصله‌های متفاوت.',
    source: 'jspsych (MIT) — پورت پارادایم'
  },
  {
    slug: 'vigilance-fa',
    titleFa: 'نگهبان توجه',
    group: 'attention',
    reha: 'SUSA / VIG2 — توجه پایدار',
    desc: 'به همهٔ ستاره‌ها ضربه بزن؛ فقط ستارهٔ خواب‌آلود ۳ را بگذار بخوابد (پارادایم SART).',
    source: 'پارادایم SART (Robertson 1997) — پورت مفهومی'
  },
  {
    slug: 'stop-signal-fa',
    titleFa: 'ترمز',
    group: 'executive',
    reha: 'Inhibition — بازداری پاسخ',
    desc: 'جهت حرکت را لمس کن؛ نگاهِ نشان «ایست» باش و لمس را نگه دار؛ نقطهٔ ایست شخصی‌ات بالا می‌رود.',
    source: 'jspsych-contrib/plugin-stop-signal (MIT)'
  },
  {
    slug: 'memory-match-fa',
    titleFa: 'جفت‌یاب چهره‌ها',
    group: 'memory',
    reha: 'GESI — حافظهٔ چهره',
    desc: 'کارت‌ها را برگردان و جفت‌های چهرهٔ همسان را پیدا کن؛ سه سطح با جفت‌های بیشتر.',
    source: 'JitenRajpurohit/Memory-Matching-Game (MIT)'
  },
  {
    slug: 'spatial-nback-fa',
    titleFa: 'ن‌پشت فضایی',
    group: 'memory',
    reha: 'WOME — حافظهٔ فعال',
    desc: 'خانهٔ درخشانِ «ن خانهٔ قبل» را به خاطر بسپار و در لحظهٔ تکرار اعلام کن؛ سطح‌ها با موفقیت بالا می‌روند.',
    source: 'jspsych-contrib/plugin-spatial-nback (MIT)'
  },
  {
    slug: 'tower-fa',
    titleFa: 'برج برنامه‌ریزی',
    group: 'executive',
    reha: 'Planning — برج لندن',
    desc: 'برج هدف را با کمترین حرکت ممکن بساز؛ هشت مسئله از دو تا پنج حرکت.',
    source: 'jspsych-contrib/plugin-tower-of-london (MIT)'
  },
  {
    slug: 'trail-fa',
    titleFa: 'مسیر پیوند',
    group: 'executive',
    reha: 'Trail Making — دنباله‌یابی',
    desc: 'نقاط را به ترتیب به هم برسان و مسیر را کامل کن؛ با ترکیب رقم و حرف سخت‌تر می‌شود.',
    source: 'jspsych-contrib/plugin-trail-making (MIT)'
  },
  {
    slug: 'tangram-fa',
    titleFa: 'تنگرام',
    group: 'spatial',
    reha: 'KONS — دیداری‌ساختنی',
    desc: 'هفت قطعهٔ تنگرام را بچرخان و در جای درستشان بنشان تا سیلوئت کامل شود.',
    source: 'jspsych-contrib/plugin-tangram-game (MIT) — پورت مفهومی'
  },
  {
    slug: 'pursuit-rotor-fa',
    titleFa: 'دنبال‌رو',
    group: 'visualmotor',
    reha: 'Pursuit Rotor — دیداری‌حرکتی',
    desc: 'انگشتت را همراه نورِ در حال چرخش نگه دار؛ مسیر دورها سخت‌تر می‌شود.',
    source: 'jspsych-contrib/plugin-pursuit-rotor (MIT)'
  },
  {
    slug: '2048-fa',
    titleFa: 'عددخانه',
    group: 'numeric',
    reha: 'Logical Reasoning — استدلال',
    desc: 'کاشی‌های هم‌عدد را به هم برسان و کاشی ۲۰۴۸ را بساز؛ با کشیدن انگشت روی صفحه.',
    source: 'gabrielecirulli/2048 (MIT) — کپی عیناً'
  }
];

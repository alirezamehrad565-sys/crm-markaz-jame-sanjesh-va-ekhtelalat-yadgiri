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
    desc: 'مداخله‌های خواندن و آگاهی واجی + روانی کلامی و واژگان (تکمیلی؛ خارج از کاتالوگ RehaCom)'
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

export const KIND_TIER_ROLE = {
  gonogo: { tier: 2, roles: ['warmup', 'main'], group: 'attention' },
  scan: { tier: 2, roles: ['main'], group: 'attention' },
  stroop: { tier: 2, roles: ['main'], group: 'attention' },
  flanker: { tier: 2, roles: ['main'], group: 'attention' },
  nback: { tier: null, roles: ['main'], group: 'memory' },
  corsi: { tier: null, roles: ['main'], group: 'memory' },
  span: { tier: null, roles: ['main'], group: 'memory' },
  numline: { tier: null, roles: ['main'], group: 'numeric' },
  numcompare: { tier: null, roles: ['main'], group: 'numeric' },
  mathfacts: { tier: null, roles: ['main'], group: 'numeric' },
  math_facts: { tier: null, roles: ['main'], group: 'numeric' },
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

export const ARCADE_GAMES = [
  {
    slug: 'alertness-fa',
    titleFa: 'چراغ واکنش',
    group: 'attention',
    reha: 'ALTA — بیداری',
    desc: 'نور که روشن شد، در اسرع وقت لمس کن؛ تمرین واکنش ساده با دو دور فاصله‌های متفاوت.',
    source: 'jspsych (MIT) — پورت پارادایم',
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
    source: 'پارادایم SART (Robertson 1997) — پورت مفهومی',
    tier: 1,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 6, max: 10 }
  },
  {
    slug: 'stop-signal-fa',
    titleFa: 'ترمز',
    group: 'executive',
    reha: 'Inhibition — بازداری پاسخ',
    desc: 'جهت حرکت را لمس کن؛ نگاهِ نشان «ایست» باش و لمس را نگه دار؛ نقطهٔ ایست شخصی‌ات بالا می‌رود.',
    source: 'jspsych-contrib/plugin-stop-signal (MIT)',
    tier: null,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 5, max: 10 }
  },
  {
    slug: 'memory-match-fa',
    /* بازنشستگی منطقی — هم‌پوشانی پارادایم با باشگاه سیناپس‌دوجو (sd-memoria-fa)؛ صفحه و نتایج قدیمی زنده می‌مانند */
    retired: true,
    titleFa: 'جفت‌یاب چهره‌ها',
    group: 'memory',
    reha: 'GESI — حافظهٔ چهره',
    desc: 'کارت‌ها را برگردان و جفت‌های چهرهٔ همسان را پیدا کن؛ سه سطح با جفت‌های بیشتر.',
    source: 'JitenRajpurohit/Memory-Matching-Game (MIT)',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 4, max: 12 },
    minutes: { min: 4, max: 8 }
  },
  {
    slug: 'spatial-nback-fa',
    titleFa: 'ن‌پشت فضایی',
    group: 'memory',
    reha: 'WOME — حافظهٔ فعال',
    desc: 'خانهٔ درخشانِ «ن خانهٔ قبل» را به خاطر بسپار و در لحظهٔ تکرار اعلام کن؛ سطح‌ها با موفقیت بالا می‌روند.',
    source: 'jspsych-contrib/plugin-spatial-nback (MIT)',
    tier: null,
    roles: ['main'],
    ages: { min: 7, max: 15 },
    minutes: { min: 5, max: 10 }
  },
  {
    slug: 'tower-fa',
    /* بازنشستگی منطقی — هم‌پوشانی پارادایم با باشگاه سیناپس‌دوجو (sd-towers-fa)؛ صفحه و نتایج قدیمی زنده می‌مانند */
    retired: true,
    titleFa: 'برج برنامه‌ریزی',
    group: 'executive',
    reha: 'Planning — برج لندن',
    desc: 'برج هدف را با کمترین حرکت ممکن بساز؛ دوازده مسأله از دو تا هفت حرکت.',
    source: 'jspsych-contrib/plugin-tower-of-london (MIT)',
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
    source: 'jspsych-contrib/plugin-trail-making (MIT)',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 7, max: 15 },
    minutes: { min: 4, max: 8 }
  },
  {
    slug: 'tangram-fa',
    /* بازنشستگی منطقی — هم‌پوشانی پارادایم با باشگاه سیناپس‌دوجو (sd-tangram-fa)؛ صفحه و نتایج قدیمی زنده می‌مانند */
    retired: true,
    titleFa: 'تنگرام',
    group: 'spatial',
    reha: 'KONS — دیداری‌ساختنی',
    desc: 'هفت قطعهٔ تنگرام را بچرخان و در جای درستشان بنشان تا سیلوئت کامل شود.',
    source: 'jspsych-contrib/plugin-tangram-game (MIT) — پورت مفهومی',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 6, max: 12 },
    minutes: { min: 4, max: 8 }
  },
  {
    slug: 'pursuit-rotor-fa',
    titleFa: 'دنبال‌رو',
    group: 'visualmotor',
    reha: 'Pursuit Rotor — دیداری‌حرکتی',
    desc: 'انگشتت را همراه نورِ در حال چرخش نگه دار؛ مسیر دورها سخت‌تر می‌شود.',
    source: 'jspsych-contrib/plugin-pursuit-rotor (MIT)',
    tier: null,
    roles: ['closing'],
    ages: { min: 5, max: 12 },
    minutes: { min: 2, max: 4 }
  },
  {
    slug: '2048-fa',
    /* بازنشستگی منطقی — هم‌پوشانی پارادایم با باشگاه سیناپس‌دوجو (sd-game2048-fa)؛ صفحه و نتایج قدیمی زنده می‌مانند */
    retired: true,
    titleFa: 'عددخانه',
    group: 'numeric',
    reha: 'Logical Reasoning — استدلال',
    desc: 'کاشی‌های هم‌عدد را به هم برسان و کاشی ۲۰۴۸ را بساز؛ با کشیدن انگشت روی صفحه.',
    source: 'gabrielecirulli/2048 (MIT) — کپی عیناً',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 8, max: 15 },
    minutes: { min: 5, max: 10 }
  },
/* موج ۱.۲۷.۱۳۷ — ۴۰ تمرین سیناپس‌دوجو؛ هم‌بایت با SESSION_ARCADE_GAMES در types.ts (قرارداد تک‌منبع).
   tier = درجهٔ شواهد علمی (A=1 پایهٔ آزمون استاندارد / B=2 پارادایم شناخته‌شده / C=3 بازی الهام‌گرفته).
   سند: docs/games/SCIENTIFIC-TAXONOMY.fa.md؛ بانک اصلی در games.js این اسلاگ‌ها را به باشگاه واگذار می‌کند؛
   ages نال است چون وندور مرز سنی تعریف نمی‌کند — فیلتر باند سنی این فعالیت‌ها را پنهان نمی‌کند */
  { slug: 'sd-glance-fa', titleFa: 'یک نگاه', group: 'speed', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-path-fa', titleFa: 'مسیر اعداد', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-reaction-fa', titleFa: 'واکنش ساده', group: 'speed', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-reflex-fa', titleFa: 'واکنش انتخابی', group: 'speed', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-binding-fa', titleFa: 'رنگ و شکل', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-flanker-fa', titleFa: 'آزمون فلنکر', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-gonogo-fa', titleFa: 'برو / نرو', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-msit-fa', titleFa: 'رقم فریبکار', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-pilot-fa', titleFa: 'خلبان', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-radar-fa', titleFa: 'رادار', group: 'attention', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-digits-fa', titleFa: 'رقم‌های آخر', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-echo-fa', titleFa: 'پژواک (شنیداری)', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-grid-fa', titleFa: 'شبکهٔ نور', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-span-fa', titleFa: 'فراخنای ارقام', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-memoria-fa', titleFa: 'کارت‌های حافظه', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-pairs-fa', titleFa: 'جفت‌ها', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-stories-fa', titleFa: 'حافظهٔ داستان', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 5 } },
  { slug: 'sd-vault-fa', titleFa: 'گنجینهٔ واژه‌ها', group: 'memory', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-clash-fa', titleFa: 'تداخل رنگ‌ها', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-sorting-fa', titleFa: 'دسته‌بندی کارت‌ها', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-switch-fa', titleFa: 'تغییر قانون', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-matrix-fa', titleFa: 'ماتریس فضایی', group: 'spatial', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 3 } },
  { slug: 'sd-nonogram-fa', titleFa: 'نونوگرام', group: 'spatial', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-rotate-fa', titleFa: 'چرخش‌ها', group: 'spatial', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-tangram-fa', titleFa: 'تانگرام', group: 'spatial', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-crackTheCode-fa', titleFa: 'رمزگشایی', group: 'numeric', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-game2048-fa', titleFa: '2048', group: 'numeric', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-odd-fa', titleFa: 'مورد متفاوت', group: 'numeric', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-resources-fa', titleFa: 'بساط بازار', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 2, max: 4 } },
  { slug: 'sd-towers-fa', titleFa: 'برج‌ها', group: 'executive', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 2, max: 5 } },
  { slug: 'sd-anagrams-fa', titleFa: 'حروف درهم', group: 'reading', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 3 } },
  { slug: 'sd-dots-fa', titleFa: 'تخمین نقطه‌ها', group: 'numeric', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-fluency-fa', titleFa: 'شکار واژه', group: 'reading', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-math-fa', titleFa: 'حساب سریع', group: 'numeric', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 1, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-reading-fa', titleFa: 'تندخوانی', group: 'reading', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-crossMove-fa', titleFa: 'حرکات ضربدری', group: 'visualmotor', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-dualTask-fa', titleFa: 'تکلیف دوگانهٔ دوطرفه', group: 'visualmotor', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 2, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-rhythm-fa', titleFa: 'ریتم دوطرفه', group: 'visualmotor', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-swipePattern-fa', titleFa: 'کشیدن دوطرفه', group: 'visualmotor', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
  { slug: 'sd-tapSeq-fa', titleFa: 'ضربهٔ دوطرفه', group: 'visualmotor', reha: 'سیناپس‌دوجو (کپی وفادار)', desc: 'تمرین وندور سیناپس‌دوجو — اجرا از مسیر یکنواخت arcade با پل نتیجه.', source: 'Synapse-Dojo v0.29.2 @ e1f1a4b (PolyForm NC)', tier: 3, roles: ['main'], ages: null, minutes: { min: 1, max: 2 } },
];

const SCHOOL_PATH_ROWS = [
  { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
  { slot: 'warmup', type: 'kind', ref: 'gonogo', minutes: [2, 4] },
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
    { slot: 'warmup', type: 'kind', ref: 'gonogo', minutes: [2, 4] },
    { slot: 'main', type: 'arcade', ref: 'sd-memoria-fa', minutes: [10, 20] },
    { slot: 'main', type: 'kind', ref: 'nback', minutes: [10, 20] },
    { slot: 'main', type: 'kind', ref: 'corsi', minutes: [10, 20] },
    { slot: 'closing', type: 'arcade', ref: 'pursuit-rotor-fa', minutes: [2, 4] },
    { slot: 'closing', type: 'arcade', ref: 'sd-memoria-fa', minutes: [2, 4] }
  ],
  band7_12: SCHOOL_PATH_ROWS,
  band13_15: [
    { slot: 'warmup', type: 'arcade', ref: 'alertness-fa', minutes: [2, 4] },
    { slot: 'warmup', type: 'kind', ref: 'gonogo', minutes: [2, 4] },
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

export function ageFitsBand(age, band) {
  if (!band || band.min == null || band.max == null) return true;
  if (!age || age.min == null || age.max == null) return true;
  return age.min <= band.max && band.min <= age.max;
}

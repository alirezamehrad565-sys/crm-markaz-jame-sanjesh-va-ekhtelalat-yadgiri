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
  { id: '۴تا۶', label: `${faNum(4)} تا ${faNum(6)}`, min: 4, max: 6 },
  { id: '۷تا۹', label: `${faNum(7)} تا ${faNum(9)}`, min: 7, max: 9 },
  { id: '۱۰تا۱۲', label: `${faNum(10)} تا ${faNum(12)}`, min: 10, max: 12 },
  { id: '۱۳تا۱۵', label: `${faNum(13)} تا ${faNum(15)}`, min: 13, max: 15 }
];

export const KIND_TIER_ROLE = {
  gonogo: { tier: 2, roles: ['warmup', 'main'], group: 'attention' },
  scan: { tier: 2, roles: ['main'], group: 'attention' },
  stroop: { tier: 2, roles: ['main'], group: 'attention' },
  flanker: { tier: 2, roles: ['main'], group: 'attention' },
  schulte: { tier: 2, roles: ['main'], group: 'attention' },
  nback: { tier: null, roles: ['main'], group: 'memory' },
  corsi: { tier: null, roles: ['main'], group: 'memory' },
  span: { tier: null, roles: ['main'], group: 'memory' },
  simon: { tier: null, roles: ['main'], group: 'memory' },
  numline: { tier: null, roles: ['main'], group: 'numeric' },
  numcompare: { tier: null, roles: ['main'], group: 'numeric' },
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
    titleFa: 'برج برنامه‌ریزی',
    group: 'executive',
    reha: 'Planning — برج لندن',
    desc: 'برج هدف را با کمترین حرکت ممکن بساز؛ هشت مسئله از دو تا پنج حرکت.',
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
    titleFa: 'عددخانه',
    group: 'numeric',
    reha: 'Logical Reasoning — استدلال',
    desc: 'کاشی‌های هم‌عدد را به هم برسان و کاشی ۲۰۴۸ را بساز؛ با کشیدن انگشت روی صفحه.',
    source: 'gabrielecirulli/2048 (MIT) — کپی عیناً',
    tier: null,
    roles: ['main', 'closing'],
    ages: { min: 8, max: 15 },
    minutes: { min: 5, max: 10 }
  }
];

export const PATHWAY_SUGGEST = {
  '۴تا۶': {
    warmup: [{ type: 'arcade', ref: 'alertness-fa' }, { type: 'kind', ref: 'gonogo' }],
    main: [{ type: 'arcade', ref: 'memory-match-fa' }, { type: 'kind', ref: 'simon' }, { type: 'kind', ref: 'corsi' }],
    closing: [{ type: 'arcade', ref: 'pursuit-rotor-fa' }, { type: 'arcade', ref: 'memory-match-fa' }]
  },
  '۷تا۹': {
    warmup: [{ type: 'arcade', ref: 'alertness-fa' }, { type: 'kind', ref: 'gonogo' }],
    main: [{ type: 'arcade', ref: 'vigilance-fa' }, { type: 'arcade', ref: 'spatial-nback-fa' }, { type: 'arcade', ref: 'trail-fa' }],
    closing: [{ type: 'arcade', ref: 'pursuit-rotor-fa' }, { type: 'arcade', ref: 'tangram-fa' }]
  },
  '۱۰تا۱۲': {
    warmup: [{ type: 'arcade', ref: 'alertness-fa' }, { type: 'kind', ref: 'gonogo' }],
    main: [{ type: 'arcade', ref: 'vigilance-fa' }, { type: 'arcade', ref: 'tower-fa' }, { type: 'arcade', ref: 'tangram-fa' }],
    closing: [{ type: 'arcade', ref: '2048-fa' }, { type: 'arcade', ref: 'tangram-fa' }]
  },
  '۱۳تا۱۵': {
    warmup: [{ type: 'arcade', ref: 'alertness-fa' }, { type: 'kind', ref: 'gonogo' }],
    main: [{ type: 'arcade', ref: 'spatial-nback-fa' }, { type: 'arcade', ref: 'tower-fa' }, { type: 'arcade', ref: '2048-fa' }],
    closing: [{ type: 'arcade', ref: '2048-fa' }, { type: 'arcade', ref: 'trail-fa' }]
  }
};

export function ageFitsBand(age, band) {
  if (!band || band.min == null || band.max == null) return true;
  if (!age || age.min == null || age.max == null) return true;
  return age.min <= band.max && band.min <= age.max;
}

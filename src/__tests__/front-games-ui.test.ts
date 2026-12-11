import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const gamesView = readFileSync(join(ROOT, 'public/assets/js/views/games.js'), 'utf8');
const gamesConsole = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8');
const viewsCss = readFileSync(join(ROOT, 'public/assets/css/views.css'), 'utf8');
const rehacomModule = readFileSync(join(ROOT, 'public/assets/js/rehacom.js'), 'utf8');

describe('گیت UI میز بازی‌ها (فاز ۱ بازطراحی)', () => {
  test('نمای بازی‌ها سه تب را به ترتیب بانک/گزارش/جلسه می‌سازد — بدون تب ارسال (موج ۱.۲۷.۱۵۰)', () => {
    expect(gamesView).toMatch(/label: 'کاتالوگ تمرین‌ها'[\s\S]*label: 'گزارش'[\s\S]*label: 'حالت جلسه'/);
    expect(gamesView).not.toMatch(/label: 'ارسال به دانش‌آموز'/);
    expect(gamesView).toMatch(/'بازی‌های تعاملی — میز درمانگر'/);
    expect(gamesView).not.toMatch(/تجویز تازه|'تجویز'/);
    expect(gamesConsole).not.toMatch(/label: 'تجویز تازه'/);
  });

  test('کارت بازی سلسله‌مراتب تازه را دارد — نه چیدمان flex درون‌خطی قدیمی', () => {
    expect(gamesView).toMatch(/'card', 'gmk-card'[\s\S]*gmk-card__title[\s\S]*gmk-card__desc[\s\S]*gmk-card__facts[\s\S]*gmk-card__actions/);
    expect(gamesView).not.toMatch(/class: 'card-body', style: 'display:flex|'gmk-card__meta'/);
    /* موج ۱.۲۷.۱۵۸ — ممنوعیت card-body به کنسول بازی‌ها هم کشیده شد: ریشهٔ چسبیدن سرچ دانش‌آموز
       به لبهٔ کارت گزارش همین کلاسِ بی‌پدینگ بود (الگوی استاندارد اپ card__body است) */
    expect(gamesConsole).not.toContain("class: 'card-body'");
  });

  test('شناسهٔ بسته هرگز فارسی‌نما نمی‌شود و ایزولهٔ لترال است (رفع سرریز موبایل)', () => {
    expect(gamesView).toMatch(/'شناسهٔ بسته', el\('span', \{ class: 'gmk-ltr' \}, pkg\.id\)/);
    expect(gamesView).not.toMatch(/fa\(pkg\.id\)/);
    expect(gamesConsole).not.toMatch(/fa\(rx\.packageId\)/);
  });

  test('کارت فیلتر واحد: gmk-filterbar سه‌ردیفی — جست‌وجو+شمارش واحد، دو سلکت برچسب‌دار «گروه موضوعی» و «هدف تمرین»، چیپ باند سنی؛ بدون به‌روزرسانی و فیلتر وضعیت (موج ۱.۲۷.۱۶۶ واژگان موضوعی)', () => {
    /* موج ۱۵۸ ساختار سه‌ردیفی را ساخت؛ موج ۱۶۶ سلکت گروه به «گروه موضوعی» (واژگان واحد) و شمارش بانک به
       شمارندهٔ واحد با زیرشمارش باشگاه تبدیل شد؛ هوک‌ها حفظ شده: class 'gmk-toolbar'، 'data-count'، 'data-sd-count' */
    expect(gamesView).toMatch(/'فیلتر هدف تمرین از شناسنامهٔ شناختی'[\s\S]*'جست‌وجوی تمرین‌ها'[\s\S]*'فیلتر گروه موضوعی کاتالوگ'[\s\S]*'همهٔ گروه‌ها'[\s\S]*'data-count': ''[\s\S]*class: 'card gmk-filterbar'[\s\S]*class: 'gmk-toolbar'[\s\S]*'گروه موضوعی'[\s\S]*'هدف تمرین'[\s\S]*ageBarEl\)/);
    expect(gamesView).not.toMatch(/mindBarEl|'gmk-mindbar|'فیلتر وضعیت انتشار'|'به‌روزرسانی فهرست'|statusSel|'فیلتر حوزهٔ شناختی'|'همهٔ حوزه‌ها'|state\.domain|'فیلتر گروه علمی مرکز'/);
  });

  test('دسته‌بندی موضوعی کاتالوگ: واژگان واحد، نگاشت مدخل، گروه‌بندی واقعی در آکاردئون (موج ۱.۲۷.۱۶۶)', () => {
    expect(gamesView).toMatch(/CATALOG_THEMES[\s\S]*function domainOf[\s\S]*function themeOfEntry[\s\S]*function difficultyOf[\s\S]*مرحلهٔ پیشرفتی[\s\S]*function accordionDeck/);
  });

  test('مودال جزئیات تمرین: مشخصات نسخه + هدف‌ها + مأموریت‌ها + افزودن به جلسه (دکمهٔ ارسال حذف شده — موج ۱.۲۷.۱۵۰)', () => {
    expect(gamesView).toMatch(/function openPkgDetails[\s\S]*'سطح دشواری'[\s\S]*'گروه سنی'[\s\S]*'هدف‌های درمانی'[\s\S]*'افزودن به جلسهٔ درمانی'[\s\S]*جزئیات تمرین/);
    expect(gamesView).not.toMatch(/prescribeModal|'ارسال به دانش‌آموز'/);
  });

  test('قابلیت‌های پیشین حذف نشده‌اند: انتشار/بازنشستگی در مودال جزئیات + پیش‌نمایش/دیپ‌لینک — بدون منوی سه‌نقطه', () => {
    expect(gamesView).toMatch(/function isManager[\s\S]*api\.post\('\/api\/games\/preview'[\s\S]*\/publish`[\s\S]*\/retire`[\s\S]*icon\('eye', 15\), 'پیش‌نمایش'[\s\S]*publishPkg\(pkg, onDone\)[\s\S]*retirePkg\(pkg, onDone\)[\s\S]*params\.get\('child'\)/);
    expect(gamesView).not.toMatch(/rowMenu/);
  });

  test('میز ارسال: خلاصهٔ سه‌سنجه‌ای + تول‌بار یکدست + پیگیری منظم', () => {
    expect(gamesConsole).toMatch(/^(?=.*kpi\('ارسال فعال')(?=.*kpi\('مأموریت در جریان')(?=.*kpi\('نیازمند پیگیری')(?=.*'data-rx-summary': '')(?=.*class: 'gmk-toolbar')(?=.*class: 'gmk-followup__row')/s);
  });

  test('گزارش بدون کودک: وضعیت خالی آموزنده — صفحهٔ خالی ممنوع', () => {
    expect(gamesConsole).toMatch(/^(?=.*class: 'gmk-guides')(?=.*چه چیزی گزارش می‌شود)(?=.*سه سنجهٔ کیفیت جلسه)(?=.*renderGamesReportPanel\(container, \{ childId: s\.id)/s);
  });

  test('CSS فضانام gmk با رسپانسیو موبایل مستقل، اکشن ۴۴px و بدون fallback hex (کارت فیلتر موج ۱.۲۷.۱۵۸)', () => {
    /* موج ۱.۲۷.۱۵۸ — پین CSS نوار به ساختار تازه بازنویسی شد: کارت gmk-filterbar ستونی + ردیف‌های
       تمام‌عرض ≤۶۴۰px + قواعد دکٔ گمک‌دک که سر جایشان مانده‌اند؛ قواعد مردهٔ toolbar__actions حذف شدند */
    expect(viewsCss).toMatch(/\.gmk-filterbar \{ display: flex; flex-direction: column;[\s\S]*\.gmk-filterbar__field \{ flex-basis: 100%; \}[\s\S]*\.gmk-deck \{ display: grid; gap: var\(--sp-3\); grid-template-columns: repeat\(auto-fill, minmax\(330px, 1fr\)\); \}[\s\S]*\.gmk-deck \{ grid-template-columns: 1fr; \}/);
    const gmkBlock = viewsCss.slice(viewsCss.indexOf('.gmk-filterbar {'));
    expect(gmkBlock).not.toMatch(/var\(--[\w-]+,\s*#|font-size:\s*\d+px/);
    expect(gmkBlock).toContain('.gmk-filterbar { display: flex; flex-direction: column;');
    expect(gmkBlock).toContain('.gmk-filterbar .gmk-toolbar { padding: 0;');
    /* موج ۱۵۸ (تیم ۱-ا) — «دکمه ها زیادی بزرگه دکمه جزئیات روی کار ها از لبه کارت تو موبایل بیرون میزنه»:
       پایهٔ دسکتاپ ۴۴px می‌ماند؛ در ≤۶۴۰px nowrap حذف (wrap طبیعی) و ردیف کنش هر سه کارت + معرفی باشگاه جمع‌وجور می‌شود —
       مین‌ارتفاع ۴۰px، پدینگ افقی sp-2، قلم fs-xs، گپ sp-1/6px و سه دکمهٔ flex 1 1 auto با متن nowrap در دو ردیف مرتب؛
       استدلال عددی ۳۶۰px کنار قاعده در views.css — پین بازنویسی شد اما شمارش خالص پین تازه نساخت */
    expect(gmkBlock).toMatch(/^(?![\s\S]*\.gmk-card__actions \{ flex-wrap: nowrap; \})[\s\S]*\.gmk-card__actions \.btn \{ min-height: 44px; \}[\s\S]*?\.gmk-card__actions \.btn \{\s*min-height: 40px;\s*padding: 6px var\(--sp-2\);\s*font-size: var\(--fs-xs\);\s*flex: 1 1 auto;\s*\}/);
    for (const cls of [
      '.gmk-agetab', '.gmk-agetab--on',
      '.gmk-role--warm', '.gmk-role--close',
      '.gmk-card--agefit', '.gmk-card--dim', '.gmk-card__fit',
      '.gmk-card__desc', '.gmk-drafts', '.gmk-drafts__summary', '.gmk-outband__wrap', '.gmk-pagehead',
      '.gmk-sd__bar'
    ]) {
      expect(gmkBlock).toContain(cls);
    }
    for (const gone of ['.gmk-rehacom-note', '.gmk-group__codes', '.gmk-group__order', '.gmk-tierrow', '.gmk-tier--empty', '.gmk-card__meta', '.gmk-card__dose', '.gmk-agetabs__label', 'min-height: 38px',
      '.gmk-sd__chips', '.gmk-sd-chip', '.gmk-sd-tier', '.gmk-sd__legend', '.gmk-path']) {
      expect(gmkBlock).not.toContain(gone);
    }
    for (const mq of ['@media (max-width: 920px)', '@media (pointer: coarse)', 'min-height: 48px']) {
      expect(gmkBlock).toContain(mq);
    }
  });

  test('برچسب‌های عملیاتی میز که قفل هستند — پس از بازنشستگی ارسال (DC-1) بدون لیبل ارسال', () => {
    expect(gamesConsole).toMatch(/^(?=.*نیازمند پیگیری)(?=.*این گزارش فقط داده و پرچم کیفیت است)/s);
  });

  test('دسته‌بندی RehaCom (hasomed): ماژول دسته‌ها + گروه‌بندی بانک بر پایهٔ آن', () => {
    expect(rehacomModule).toMatch(/export const REHACOM_GROUPS[\s\S]*title: 'توجه'[\s\S]*ALTA[\s\S]*title: 'حافظه'[\s\S]*WOME[\s\S]*GESI[\s\S]*title: 'کارکردهای اجرایی'[\s\S]*title: 'دیداری‌ساختنی و فضایی'[\s\S]*KONS[\s\S]*title: 'دیداری‌حرکتی'[\s\S]*export function rehacomGroupOfGoal[\s\S]*export const ARCADE_GAMES/);
    /* پین ساختاری نگاشت گروه‌های موضوعی در نمای کاتالوگ (موج ۱.۲۷.۱۶۶)؛ نگاشت گروه مرکز برای چیپ کارت‌ها و توصیه‌گر می‌ماند */
    expect(gamesView).toMatch(/CATALOG_THEMES[\s\S]*ARCADE_GAMES[\s\S]*themeOfSlug[\s\S]*DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL/);
  });

  test('کارت arcade برای شش بازی زندهٔ قدیمی: لانچ یکدست درون‌اپی، بدون window.open و بادج ثابت', () => {
    /* موج یکدست‌سازی کارت‌ها: الگوی لانچ قدیمی `window.open(/arcade/<slug>/)` به
       پخش‌کنندهٔ درون‌اپی رفت — «شروع تمرین» با arcadePlayerSrc(game.slug) باز می‌شود
       و هیچ window.openی در نمای بانک باقی نمانده است */
    expect(gamesView).toMatch(/function arcadeCard[\s\S]*gmk-card--arcade[\s\S]*'aria-label': `شروع تمرین \$\{game\.titleFa\}`[\s\S]*openGamePlayer\(\{ title: game\.titleFa, chip: d\.title, chipCls: d\.cls, src: arcadePlayerSrc\(game\.slug\) \}\)[\s\S]*icon\('play', 14\), 'شروع تمرین'/);
    expect(gamesView).not.toMatch(/window\.open/);
    /* استثنای تب تازهٔ «راهنمای درمانگر» در موج ۱.۲۷.۱۶۸ حذف شد (دستور کارفرما: صفحهٔ قدیمی حذف شد) —
       هیچ target: '_blank'ای در نمای بانک باقی نمی‌ماند و همهٔ لانچ‌ها درون‌اپی‌اند */
    expect(gamesView).not.toMatch(/target: '_blank'/);
    expect(gamesView).not.toMatch(/'فعالیت مستقل'|'سطح صفر'/);
    expect(viewsCss).toMatch(/\.gmk-chip--d5[\s\S]*\.gmk-chip--d6[\s\S]*\.gmk-arcade__desc/);
    expect(viewsCss).not.toMatch(/\.gmk-rehacom-note|\.gmk-group__codes/);
  });
});

describe('دادهٔ تیر، نقش و باند سنی (تک‌منبع rehacom.js — بند ۲-۶ سند طراحی)', () => {
  const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
  let R: any;
  beforeAll(async () => {
    R = await import(REHACOM_SPEC);
  });

  test('ترتیب دسته‌ها عین سلسله‌مراتب RehaCom است و عمومی آخر می‌نشیند', () => {
    expect(R.REHACOM_GROUPS.map((g: any) => g.title)).toEqual([
      'توجه', 'سرعت پردازش', 'حافظه', 'کارکردهای اجرایی', 'دیداری‌ساختنی و فضایی', 'دیداری‌حرکتی',
      'عدد و استدلال', 'خواندن و آگاهی واجی', 'خانواده و پایبندی', 'عمومی'
    ]);
    expect(R.TIER_LABELS).toEqual(['بیداری', 'پایدار', 'انتخابی', 'دوگانه']);
    expect(R.TIER_STEP_LABELS[0]).toBe('بیداری — گام ۱ از ۴');
    expect(R.TIER_STEP_LABELS[3]).toBe('دوگانه — گام ۴ از ۴');
    expect(R.faNum('13')).toBe('۱۳');
    expect(Object.values(R.ROLE_LABELS)).toEqual(['گرم‌کردن', 'بلوک اصلی', 'خاتمه‌کننده']);
    expect(R.ROLE_RANK).toEqual({ warmup: 0, main: 1, closing: 2 });
  });

  test('هر فعالیت مستقل تیر، نقش، بازهٔ سنی و مدت دارد — چراغ واکنش گام بیداری، نگهبان گام پایدار و «حافظهٔ مکان» با عنوان تازه', () => {
    const bySlug = Object.fromEntries(R.ARCADE_GAMES.map((g: any) => [g.slug, g]));
    expect(bySlug['alertness-fa']).toMatchObject({ tier: 0, roles: ['warmup'], ages: { min: 4, max: 15 }, minutes: { min: 2, max: 4 } });
    expect(bySlug['vigilance-fa']).toMatchObject({ tier: 1, roles: ['main'], ages: { min: 7, max: 15 } });
    /* موج ۱.۲۷.۱۴۱ — تغییر نام بدون تغییر اسلاگ */
    expect(bySlug['spatial-nback-fa'].titleFa).toBe('حافظهٔ مکان');
    expect(bySlug['pursuit-rotor-fa']).toMatchObject({ roles: ['closing'] });
    for (const g of R.ARCADE_GAMES) {
      expect(g.tier === null || [0, 1, 2, 3].includes(g.tier as number)).toBe(true);
      expect(g.roles.length).toBeGreaterThan(0);
      for (const r of g.roles) expect(r in R.ROLE_LABELS).toBe(true);
      if (g.ages) expect(g.ages.min).toBeLessThan(g.ages.max);
      else expect(g.slug.startsWith('sd-')).toBe(true);
      expect(g.minutes.min).toBeLessThan(g.minutes.max);
    }
  });

  test('نگاشت kind ها: گونوگو و قطار حساب با بازنشستگی بانک‌ها از نگاشت عرضه کنار رفتند؛ شولته و هم‌صداها هم بازنشسته‌اند', () => {
    expect(R.KIND_TIER_ROLE.gonogo).toBeUndefined();
    expect(R.KIND_TIER_ROLE.mathfacts).toBeUndefined();
    expect(R.KIND_TIER_ROLE.math_facts).toBeUndefined();
    expect(R.KIND_TIER_ROLE.schulte).toBeUndefined();
    expect(R.KIND_TIER_ROLE.simon).toBeUndefined();
    expect(R.KIND_TIER_ROLE.adherence).toEqual({ tier: null, roles: ['main'], group: 'family' });
    expect(R.KIND_TIER_ROLE.scan).toEqual({ tier: 2, roles: ['main'], group: 'attention' });
  });

  test('مسیر جلسهٔ هر باند سنی: کلیدهای لاتین باند و سه اسلات با ارجاع‌های قابل‌حل و گرم‌کردن ثابت', () => {
    expect(Object.keys(R.PATHWAY_SUGGEST)).toEqual(['band4_6', 'band7_12', 'band13_15', 'all']);
    const slugs = new Set(R.ARCADE_GAMES.map((g: any) => g.slug));
    for (const bandKey of ['band4_6', 'band7_12', 'band13_15', 'all']) {
      const rows = R.PATHWAY_SUGGEST[bandKey];
      expect(rows.length).toBeGreaterThanOrEqual(6);
      for (const rec of rows) {
        expect(['warmup', 'main', 'closing']).toContain(rec.slot);
        expect(['arcade', 'kind']).toContain(rec.type);
        expect(Array.isArray(rec.minutes) && rec.minutes.length === 2).toBe(true);
        if (rec.type === 'arcade') expect(slugs.has(rec.ref)).toBe(true);
        else expect(rec.ref in R.KIND_TIER_ROLE).toBe(true);
      }
      expect(rows.find((rec: any) => rec.slot === 'warmup').ref).toBe('alertness-fa');
    }
    expect(R.PATHWAY_SUGGEST.band13_15.find((rec: any) => rec.slot === 'main').ref).toBe('spatial-nback-fa');
    expect(R.pathwaySuggestOf('۱۰تا۱۲')).toBe(R.PATHWAY_SUGGEST.band7_12);
    expect(R.pathwaySuggestOf('۷تا۹')).toBe(R.PATHWAY_SUGGEST.band7_12);
  });

  test('قرارداد حذف واقعی: چهار تکراری موج ۱۴۱ و چهار بازی حکم کارفرمای موج ۱۷۶ فقط با نقشهٔ میراث نام می‌گیرند', () => {
    const RETIRED = ['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa', 'stop-signal-fa', 'sd-resources-fa', 'fish-trace-fa', 'peripheral-speed-fa'];
    const SD_REPLACEMENTS = ['sd-towers-fa', 'sd-tangram-fa', 'sd-game2048-fa', 'sd-memoria-fa'];
    expect(R.ARCADE_GAMES.length).toBe(52); // موج ۱۶۰: ۴۸ + دو شولته؛ موج ۱۶۲: + چهار بازی §۸؛ موج ۱۶۳: + دو کاندید میانهٔ §۸؛ موج ۱۷۶: − چهار بازی حکم کارفرما
    for (const slug of RETIRED) {
      expect(R.ARCADE_GAMES.some((g: any) => g.slug === slug)).toBe(false);   // حذف واقعی، نه پرچم
      expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toContain(slug);
      expect(R.LEGACY_ARCADE_TITLES[slug].endsWith('(بازنشسته)')).toBe(true);
    }
    expect(Object.keys(R.LEGACY_ARCADE_TITLES).length).toBe(8);
    const refs = Object.values(R.PATHWAY_SUGGEST).flat().map((r: any) => r.ref);
    for (const slug of RETIRED) expect(refs).not.toContain(slug);
    for (const ref of SD_REPLACEMENTS) expect(refs).toContain(ref);
    /* بانک گو/نوگو و قطار حساب: ردیف گرم‌کردن kind از مسیرهای پیشنهاد رفت */
    const kinds = Object.values(R.PATHWAY_SUGGEST).flat().filter((r: any) => r.type === 'kind').map((r: any) => r.ref);
    for (const k of ['gonogo', 'mathfacts', 'math_facts']) expect(kinds).not.toContain(k);
  });

  test('باندهای سنی با کران عددی و تناسب اشتراک بازه‌ها — هیچ کارتی حذف نمی‌شود؛ برچسب نوجوان صادق است', () => {
    expect(R.AGE_BANDS.map((b: any) => b.id)).toEqual(['all', '۴تا۶', '۷تا۹', '۱۰تا۱۲', '۱۳تا۱۵']);
    expect(R.AGE_BANDS[1]).toMatchObject({ min: 4, max: 6 });
    expect(R.AGE_BANDS[4]).toMatchObject({ min: 13, max: 15 });
    expect(R.AGE_BANDS[4].label).toBe('۱۳+ — روی نردبان ۷ تا ۱۲');
    expect(R.AGE_BANDS[2].label).toBe('۷ تا ۹ سال');
    expect(R.ageFitsBand({ min: 4, max: 15 }, R.AGE_BANDS[2])).toBe(true);
    expect(R.ageFitsBand({ min: 4, max: 6 }, R.AGE_BANDS[3])).toBe(false);
    expect(R.ageFitsBand(null, R.AGE_BANDS[1])).toBe(true);
  });

  test('نقشهٔ باند سنی باشگاه ذهن (مأخذ r8-sd1/sd2/sd3): فقط تمرین‌های با سند صریح؛ بقیه مرز باز', () => {
    expect(R.sdAgeBandOf('sd-radar-fa')).toEqual({ min: 7, max: 15 });
    expect(R.sdAgeBandOf('sd-msit-fa')).toEqual({ min: 8, max: 15 });
    expect(R.sdAgeBandOf('sd-math-fa')).toEqual({ min: 7, max: 15 });
    expect(R.sdAgeBandOf('sd-dualTask-fa')).toEqual({ min: 8, max: 15 });
    expect(R.sdAgeBandOf('sd-reading-fa')).toEqual({ min: 8, max: 15 });
    expect(R.sdAgeBandOf('sd-glance-fa')).toBeNull();
    expect(R.sdAgeBandOf('sd-flanker-fa')).toBeNull();
    expect(R.sdAgeBandOf('sd-unknown-fa')).toBeNull();
    expect(R.sdAgeBandOf('vigilance-fa')).toBeNull();
    const slugs = new Set(R.ARCADE_GAMES.map((g: any) => g.slug));
    for (const slug of ['sd-radar-fa', 'sd-msit-fa', 'sd-math-fa', 'sd-dualTask-fa', 'sd-reading-fa']) {
      expect(slugs.has(slug)).toBe(true);
    }
  });
});

describe('باشگاه ذهن و نوار واحد فیلتر — موج ۱.۲۷.۱۴۱', () => {
  const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
  let R: any;
  beforeAll(async () => {
    R = await import(REHACOM_SPEC);
  });

  test('T1 — کاتالوگ ۵۲تایی هم‌ترتیب با types.ts، صفر retired و نقشهٔ میراث هشت‌کلیدی', async () => {
    const EXPECTED_52 = [
      /* هفت بازی زندهٔ قدیمی */
      'alertness-fa', 'vigilance-fa', 'spatial-nback-fa', 'trail-fa', 'pursuit-rotor-fa', 'pinball-recall-fa', 'train-of-thoughts-fa',
      /* ۴۰ تمرین باشگاه ذهن */
      'sd-glance-fa', 'sd-path-fa', 'sd-reaction-fa', 'sd-reflex-fa', 'sd-binding-fa', 'sd-flanker-fa', 'sd-gonogo-fa', 'sd-msit-fa',
      'sd-pilot-fa', 'sd-radar-fa', 'sd-digits-fa', 'sd-echo-fa', 'sd-grid-fa', 'sd-span-fa', 'sd-memoria-fa', 'sd-pairs-fa', 'sd-stories-fa', 'sd-vault-fa',
      'sd-clash-fa', 'sd-sorting-fa', 'sd-switch-fa', 'sd-matrix-fa', 'sd-nonogram-fa', 'sd-rotate-fa', 'sd-tangram-fa', 'sd-crackTheCode-fa', 'sd-game2048-fa',
      'sd-odd-fa', 'sd-towers-fa', 'sd-anagrams-fa', 'sd-dots-fa', 'sd-fluency-fa', 'sd-math-fa', 'sd-reading-fa', 'sd-crossMove-fa',
      'sd-dualTask-fa', 'sd-rhythm-fa', 'sd-swipePattern-fa', 'sd-tapSeq-fa',
      /* موج ۱۶۰ — دو شولتهٔ تازه */
      'schulte-table-fa', 'rotating-schulte-fa',
      /* موج ۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی */
      'baby-animal-fa', 'frog-memory-fa',
      /* موج ۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی کتابخانه */
      'counting-boxes-fa', 'challenge-10-seconds-fa'
    ];
    expect(R.ARCADE_GAMES.map((g: any) => g.slug)).toEqual(EXPECTED_52);
    /* قرارداد تک‌منبع با سرور — هم‌ترتیبی بایت‌به‌بایت با SESSION_ARCADE_GAMES (types.ts) */
    const { SESSION_ARCADE_GAMES } = await import('../domain/games/types');
    expect(R.ARCADE_GAMES.map((g: any) => g.slug)).toEqual(SESSION_ARCADE_GAMES.map((g: { slug: string }) => g.slug));
    expect(R.ARCADE_GAMES.some((g: any) => g.retired === true)).toBe(false);
    expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toEqual(['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa', 'stop-signal-fa', 'sd-resources-fa', 'fish-trace-fa', 'peripheral-speed-fa']);
    expect(R.LEGACY_ARCADE_TITLES['2048-fa']).toBe('عددخانه (بازنشسته)');
    expect(R.LEGACY_ARCADE_TITLES['memory-match-fa']).toBe('جفت‌یاب چهره‌ها (بازنشسته)');
    expect(R.LEGACY_ARCADE_TITLES['stop-signal-fa']).toBe('ترمز (بازنشسته)');
    expect(R.LEGACY_ARCADE_TITLES['peripheral-speed-fa']).toBe('نگاه مرکز، نشانهٔ پیرامون (بازنشسته)');
    /* هر ۴۰ ردیف sd: توضیح یکسان و بی‌جارگون */
    for (const g of R.ARCADE_GAMES.filter((g: any) => g.slug.startsWith('sd-'))) {
      expect(g.desc).toBe('تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.');
    }
  });

  test('T2 — برند «باشگاه ذهن»: کپی کارت معرفی با شمار مشتق‌شده — راهنمای درمانگر قدیمی حذف شده (موج ۱.۲۷.۱۶۸)', () => {
    expect(gamesView).toMatch(/^(?=.*'باشگاه ذهن')(?=.*'تشخیص هدف، چیدن جلسه و پیگیری پیشرفت — کاتالوگ بر پایهٔ گروه‌های موضوعی.')(?=.*'تمرین‌های کوتاه و بچه‌پسند برای کودکان — درون جلسه اجرا می‌شود و نتیجه‌اش در پرونده می‌ماند.')(?=.*`\$\{fa\(SD_EXERCISES\.length\)\} تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده)(?=.*'اجرای باشگاه ذهن درون اپ')/s);
    /* برند کهنه، لینک وندور، برچسب «راهنمای کامل»، شمار هاردکد و صفحهٔ حذف‌شدهٔ راهنما صفر شده‌اند */
    expect(gamesView).not.toMatch(/باشگاه سیناپس‌دوجو|\/play\/sd\/guide\.html|'راهنمای کامل'|۴۰ تمرین|therapist-guide/);
  });

  test('T3 — نوار واحد مشترک: کلیدهای پایداری، سلکت گروه موضوعی، جست‌وجوی مشترک و شمارندهٔ زندهٔ واحد', () => {
    expect(gamesView).toMatch(/^(?=.*const state = \{ q: '', group: sdLoadGroup\(\), band: 'all', showOut: false \})(?=.*const SD_CLUB_DOMAIN_KEY = 'gmk_sd_domain')(?=.*const SD_CLUB_MIND_KEY = 'gmk_sd_mind')/s);
    expect(gamesView).toMatch(/^(?=.*'aria-label': 'فیلتر گروه موضوعی کاتالوگ')(?=.*title: 'همهٔ تمرین‌های کاتالوگ هم‌زمان بر پایهٔ گروه موضوعی فیلتر می‌شوند')(?=.*placeholder: 'جست‌وجوی تمرین…')(?=.*'aria-label': 'جست‌وجوی تمرین‌ها')(?=.*'data-count': '', 'aria-live': 'polite')(?=.*if \(state\.group && themeOfEntry\(entry\) !== state\.group\) return false;)(?=.*const ACC_OPEN_KEY = 'gmk_cat_acc')/s);
  });

  test('T4 — سیستم درجهٔ شواهد حذف شده: هیچ چیپ، فیلتر، کلید یا واژگان شواهد در نمای بانک نیست', () => {
    expect(gamesView).not.toMatch(/همهٔ درجه‌ها|فقط A|A و B|gmk-sd-tier|gmk-sd-chip|SD_TIER_FILTERS|درجهٔ شواهد|شواهد \$\{ex\.tier\}|SD_TIER_LABEL|SD_TIER_RANK|SD_CLUB_TIER_KEY|sdLoadTier|sdState|evidenceLevel/);
  });

  test('T5 — آکاردئون موضوعی (فاز ۱ حکم داوری): سربرگ details با شمارنده، مرتب‌سازی نام فارسی باشگاه، پایداری باز/بسته و شمارندهٔ واحد با زیرشمارش باشگاه', () => {
    expect(gamesView).toMatch(/^(?=.*function accordionDeck)(?=.*id: `gmk-cat-\$\{t\.id\}`)(?=.*localeCompare\(b\.name, 'fa'\))(?=.*class: 'gmk-acc__summary')(?=.*class: 'gmk-acc__count')(?=.*class: 'gmk-acc__arrow')(?=.*function accLoadOpen)(?=.*function accSaveOpen)(?=.*const ACC_OPEN_KEY = 'gmk_cat_acc')(?=.*function defaultOpenThemeId)(?=.*'بازکردن همه')(?=.*'جمع‌کردن همه')(?=.*setToggle: \(all\))/s);
    expect(gamesView).toMatch(/'با این فیلترها تمرینی پیدا نشد'[\s\S]*'گروه موضوعی یا باند سنی را کمی بازتر کنید، یا واژهٔ جست‌وجو را ساده‌تر بنویسید\.'/);
  });

  test('T6 — کارت sd: نشان شواهد حذف شده؛ چیپ «همهٔ سنین» می‌ماند', () => {
    expect(gamesView).toMatch(/icon\('student', 12\), 'همهٔ سنین'/);
    expect(gamesView).not.toMatch(/شواهد \$\{ex\.tier\}|مبنای علمی: \$\{ex\.ref\}/);
  });

  test('T7 — میراث در resolveRef (اول نقشهٔ میراث) و گروه پیش‌فرض باز از مسیر باند جاری (§۳-۱ — موج ۱.۲۸٫۲)', () => {
    expect(gamesView).toMatch(/LEGACY_ARCADE_TITLES\[rec\.ref\] \?\? null[\s\S]*function defaultOpenThemeId[\s\S]*pathwaySlotsOf\(currentBand\(\)\.id\)[\s\S]*themeOfKind\(res\.ref\) : themeOfSlug\(res\.ref\)/);
  });

  test('T8 — واژگان موضوعی (فاز ۱ آکاردئون): نه گروه، پوشش دقیق ۵۲ اسلاگ، پوشش کل kind ها و جمع شمارش‌ها', async () => {
    expect(R.CATALOG_THEMES.length).toBe(9); // هشت گروه موضوعی + خانوادهٔ جانبی که فقط با آیتم زنده رندر می‌شود
    expect(R.CATALOG_THEMES.map((t: { id: string }) => t.id)).toEqual([
      't-attention', 't-inhibition', 't-memory', 't-executive', 't-numeric', 't-spatial', 't-reading', 't-speed', 't-family'
    ]);
    for (const t of R.CATALOG_THEMES) {
      expect(t.title.length).toBeGreaterThanOrEqual(4);
      expect(R.CATALOG_THEME_BY_ID[t.id]).toBe(t);
    }
    /* پاریتی پوشش: هر اسلاگ کاتالوگ دقیقاً یک گروه و هیچ کلید اضافه‌ای در نگاشت نیست */
    const slugs = R.ARCADE_GAMES.map((g: any) => g.slug);
    expect(Object.keys(R.THEME_BY_SLUG).sort()).toEqual([...slugs].sort());
    for (const slug of slugs) expect(R.CATALOG_THEME_BY_ID[R.THEME_BY_SLUG[slug]]).toBeTruthy();
    for (const kind of Object.keys(R.KIND_TIER_ROLE)) expect(R.THEME_BY_KIND[kind]).toBeTruthy();
    expect(R.THEME_BY_KIND.simon).toBeTruthy();
    expect(R.themeOfKind('unknown-kind')).toBe('t-attention');
    expect(R.themeOfSlug('unknown-slug')).toBe('t-attention');
    /* جمع شمارش‌ها: ۹+۴+۱۲+۵+۶+۴+۳+۹ = ۵۲ — مأخذ چینش: §۲ سند آکاردئونی؛ موج ۱۷۶ −ترمز/بساط/ماهی/پیرامون */
    const tally: Record<string, number> = {};
    for (const s of slugs) tally[R.THEME_BY_SLUG[s]] = (tally[R.THEME_BY_SLUG[s]] ?? 0) + 1;
    expect(tally).toEqual({ 't-attention': 9, 't-inhibition': 4, 't-memory': 12, 't-executive': 5, 't-numeric': 6, 't-spatial': 4, 't-reading': 3, 't-speed': 9 });
  });
});

describe('بازنویسی کاتالوگ تمرین‌ها — باند سنی، مسیر جلسه و تب حالت جلسه (بند ۲ و ۳ سند طراحی)', () => {
  test('تب چهارم «حالت جلسه» با ورود استاتیک ماژول به باندل (بدون import پویا) و بازیابی خطا', () => {
    expect(gamesView).toMatch(/^(?=.*import \{ renderSessionMode \} from '\.\/session-mode\.js')(?=.*key: 'session')(?=.*label: 'حالت جلسه')(?=.*params\.get\('session'\))/s);
    expect(gamesView).toMatch(/renderSessionMode\(host, \{ childId: childId \|\| null \}\)/);
    expect(gamesView).not.toContain('SESSION_MODULE_SPEC');
    expect(gamesView).not.toMatch(/import\([^)]*session-mode/);
  });

  test('قرارداد پیش‌نویس جلسه: کلید gmk_session_draft و آیتم‌های اسلات/نوع/ارجاع', () => {
    expect(gamesView).toMatch(/^(?=.*const SESSION_DRAFT_KEY = 'gmk_session_draft')(?=.*sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(items\)\))(?=.*goSession\?\.\(\))(?=.*type: 'kind', ref: kindRefOfPkg\(pkg\))(?=.*type: 'arcade', ref: game\.slug)(?=.*type: 'arcade', ref: 'sd-' \+ ex\.id \+ '-fa')/s);
  });

  test('نوار باند سنی: فیلترِ واقعی فقط بانک + لینک نمایشِ بیرون از باند، نشان تناسب و کم‌رنگی', () => {
    expect(gamesView).toMatch(/^(?=.*ageFitsBand)(?=.*class: 'gmk-agetabs', role: 'group', 'aria-label': 'انتخاب باند سنی برای کاتالوگ تمرین‌ها')(?=.*'gmk-card--agefit')(?=.*'gmk-card--dim')(?=.*مناسب \$\{band\.label\})(?=.*'بیرون از این باند')(?=.*const state = \{ q: '', group: sdLoadGroup\(\), band: 'all', showOut: false \})(?=.*function matchesFilters\(entry, state, goalNames, goals\) \{\s*if \(!matchesBase\(entry, state, goalNames\)\) return false;\s*if \(!state\.showOut && bandHides\(entry, bandOfState\(state\), goals\)\) return false;)(?=.*'aria-pressed': String\(state\.showOut === true\))(?=.*'پنهان‌کردن تمرین‌های خارج از باند')(?=.*`نمایشِ \$\{fa\(hiddenCount\)\} تمرینِ خارج از این باند سنی`)/s);
    expect(gamesView).not.toContain("'سن کودک'");
  });

  test('حذف کارت مسیر: پنل «مسیر جلسهٔ پیشنهادی» برداشته شد؛ پیوند مسیر فقط با بازشدن خودکار گروه پیشنهادی باند در آکاردئون می‌ماند (موج ۱.۲۸٫۲)', () => {
    expect(gamesView).toMatch(/^(?=.*function defaultOpenThemeId)(?=.*pathwaySlotsOf\(currentBand\(\)\.id\))(?=.*const FALLBACK_THEME)(?=.*function slotMinutesFa)/s);
    expect(gamesView).not.toMatch(/class: 'gmk-path'|مسیر جلسهٔ پیشنهادی|gmk-path__item--norec|چیدن این مسیر در جلسه/);
  });

  test('ترتیب درون‌گروه موضوعی با نقش و تناسب باند — سربرگ آکاردئون چیپ+شمارنده، بدون کد و ردیف تیر (موج ۱.۲۷.۱۶۶)', () => {
    expect(gamesView).toMatch(/function roleRankOf[\s\S]*function accordionDeck[\s\S]*id: `gmk-cat-\$\{t\.id\}`[\s\S]*function compareEntries/);
    expect(gamesView).not.toMatch(/'gmk-group__codes'|'gmk-group__order'|'gmk-tierrow'|در صف موج بعد|function tierLegend|`\$\{fa\(rows\.length\)\} بازی`/);
  });

  test('کارت‌ها: برچسب نقش و تیر، مدت فعالیت مستقل، توضیح تمرین و دکمهٔ افزودن به جلسه', () => {
    expect(gamesView).toMatch(/حدود \$\{fa\(mid\)\} دقیقه[\s\S]*gmk-role \$\{ROLE_CLASS[\s\S]*gmk-tier\b[\s\S]*افزودن به جلسهٔ درمانی[\s\S]*icon\('plus', 14\), 'افزودن به جلسه'[\s\S]*icon\('clock', 12\), mins/);
    expect(gamesView).toContain('`تمرینِ ${goalTitle || domain.title}`');
  });

  test('افزودن به جلسه از کارت بسته: یک‌کلیکی مستقیم بدون مودال؛ جزئیات دکمهٔ پیدای کارت', () => {
    const pkgCardSrc = gamesView.slice(gamesView.indexOf('function pkgCard'), gamesView.indexOf('function arcadeCard'));
    expect(pkgCardSrc).toMatch(/addToSession\(\[\{ slot: primaryRole\(tr\.roles\), type: 'kind', ref: kindRefOfPkg\(pkg\) \}\], goSession\)/);
    expect(pkgCardSrc).not.toContain('پیش‌نمایش');
    expect(pkgCardSrc).toMatch(/published \? null : el\('div', \{ class: 'gmk-card__badges' \}/);
  });

  test('اکشن‌های یکنواخت کارت‌ها: هر سه کارت شروع/افزودن/جزئیات — بدون منوی سه‌نقطه؛ مودال جزئیات arcade و sd', () => {
    const trioRe = /'شروع تمرین'[\s\S]*'افزودن به جلسه'[\s\S]*'جزئیات'/;
    expect(gamesView.slice(gamesView.indexOf('function pkgCard'), gamesView.indexOf('function arcadeCard'))).toMatch(trioRe);
    expect(gamesView.slice(gamesView.indexOf('function arcadeCard'), gamesView.indexOf('function openArcadeDetails'))).toMatch(trioRe);
    expect(gamesView.slice(gamesView.indexOf('function sdCard'), gamesView.indexOf('function openSdDetails'))).toMatch(trioRe);
    expect(gamesView).toMatch(/function openArcadeDetails\(entry, goSession\)[\s\S]*function openSdDetails\(ex, goSession\)/);
    const arcadeModal = gamesView.slice(gamesView.indexOf('function openArcadeDetails'), gamesView.indexOf('const SD_CLUB_DOMAIN_KEY'));
    const sdModal = gamesView.slice(gamesView.indexOf('function openSdDetails'), gamesView.indexOf('function accordionDeck'));
    expect(arcadeModal).toMatch(/arcadePlayerSrc\(game\.slug\)[\s\S]*'شروع تمرین'[\s\S]*'افزودن به جلسه'/);
    expect(sdModal).toMatch(/همهٔ سنین[\s\S]*sdPlayerSrc\(ex\.id\)[\s\S]*'شروع تمرین'[\s\S]*'افزودن به جلسه'/);
  });

  test('پیش‌نویس‌ها و در بازبینی: گروه جمع‌شونده فقط برای مدیر و در پایان دک', () => {
    expect(gamesView).toMatch(/const publishedPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'published'\);[\s\S]*const draftPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'draft' \|\| e\.pkg\.status === 'review'\);[\s\S]*function draftGroup\(\) \{\s*if \(!isManager\(\) \|\| !draftPkgs\.length\) return null;[\s\S]*class: 'gmk-drafts'[\s\S]*`پیش‌نویس‌ها و در بازبینی \(\$\{fa\(draftPkgs\.length\)\}\)`/);
    expect(gamesView).not.toContain('state.status');
  });

  test('شمارندهٔ واحد نتیجه فیلتر: شمار دیده‌شده با ارقام فارسی — شمارش یکپارچه بانک+باشگاه (موج ۱.۲۸٫۲)', () => {
    expect(gamesView).toMatch(/setCount: \(shown, total\) => \{[\s\S]*shown === total \? `\$\{fa\(total\)\} فعالیت` : `\$\{fa\(shown\)\} از \$\{fa\(total\)\} فعالیت`/s);
    expect(gamesView).toContain('toolbar.setCount(shown.length + sdShown.length, entries.length + SD_EXERCISES.length)');
  });

  test('حالت خالی فیلترها: راهنمای گروه موضوعی+باند سنی جای متن‌های قدیمی بانک و باشگاه', () => {
    expect(gamesView).toContain('گروه موضوعی یا باند سنی را کمی بازتر کنید، یا واژهٔ جست‌وجو را ساده‌تر بنویسید');
    expect(gamesView).not.toMatch(/جست‌وجو یا فیلترها را ساده‌تر کنید\.|گروه را روی «همهٔ گروه‌های مرکز» برگردانید|باند سنی را روی همهٔ سن‌ها برگردانید/);
  });
});

describe('شناسنامهٔ شناختی و بانک تک‌نسخه‌ای — موج ۱.۲۷.۱۴۴', () => {
  const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
  const sessionMode = readFileSync(join(ROOT, 'public/assets/js/views/session-mode.js'), 'utf8');
  let R: any;
  beforeAll(async () => {
    R = await import(REHACOM_SPEC);
  });

  test('M1 — واژگان هدف: تک‌منبع MIND_TARGETS با هدف‌های یکتا و پوشش سه خانوادهٔ کاتالوگ', () => {
    const ids = R.MIND_TARGETS.map((t: { id: string }) => t.id);
    expect(ids.length).toBe(22);
    expect(new Set(ids).size).toBe(22);
    expect(R.MIND_TARGETS.every((t: { title: string; desc: string }) => t.title.length >= 4 && t.desc.length >= 10)).toBe(true);
    for (const id of R.mindOfSd('flanker')) expect(ids).toContain(id);
    for (const id of R.mindOfKind('numline')) expect(ids).toContain(id);
    for (const id of R.mindOfArcade('stop-signal-fa')) expect(ids).toContain(id);
    expect(R.mindOfSd('flanker')).toContain('att-selective');
    expect(R.mindOfSd('towers')).toContain('exec-plan');
    expect(R.mindOfSd('grid')).toContain('wm-visual');
    expect(R.mindOfKind('numline')).toContain('num-sense');
    expect(R.mindOfKind('scan')).toContain('att-selective');
    expect(R.mindOfArcade('spatial-nback-fa')).toContain('wm-update');
    expect(R.mindOfSd('unknown-ex')).toEqual([]);
    /* پوشش کامل: هر ۴۰ تمرین باشگاه شناسنامه دارد و شش بازی قدیمی زنده هم */
    for (const g of R.ARCADE_GAMES.filter((g: any) => g.slug.startsWith('sd-'))) {
      expect(R.mindOfSd(g.slug.slice(3, -3)).length).toBeGreaterThan(0);
    }
    for (const g of R.ARCADE_GAMES.filter((g: any) => !g.slug.startsWith('sd-'))) {
      expect(R.mindOfArcade(g.slug).length).toBeGreaterThan(0);
    }
  });

  test('M2 — بانک تک‌نسخه‌ای: latestPackageOf یک نمایندهٔ درست به‌ازای هر بسته برمی‌گرداند', () => {
    const rows = [
      { id: 'numline1', version: '1.2.0', status: 'published' },
      { id: 'numline1', version: '1.0.0', status: 'published' },
      { id: 'numline1', version: '1.1.0', status: 'published' },
      { id: 'stroop1', version: '1.0.0', status: 'retired' },
      { id: 'stroop1', version: '1.2.0', status: 'published' },
      { id: 'stroop1', version: '1.1.0', status: 'published' },
      { id: 'mixed', version: '1.0.0', status: 'published' },
      { id: 'mixed', version: '1.1.0', status: 'draft' }
    ];
    const rep = R.latestPackageOf(rows);
    expect(rep.length).toBe(3);
    const byId = Object.fromEntries(rep.map((p: any) => [p.id, p]));
    expect(byId['numline1'].version).toBe('1.2.0');
    expect(byId['stroop1'].version).toBe('1.2.0');
    expect(byId['mixed'].version).toBe('1.0.0');
    expect(R.latestPackageOf(null)).toEqual([]);
    expect(R.latestPackageOf([])).toEqual([]);
  });

  test('M3 — نمای بازی‌ها: dedupe تب بانک + نوار هدف تمرین + چیپ شناسنامه روی هر سه کارت + بخش شناسنامه در جزئیات', () => {
    expect(gamesView).toMatch(/packages = latestPackageOf\(pkgsRes\.data \?\? \[\]\);/);
    /* موج ۱.۲۷.۱۵۸ — کارت فیلتر واحد جای دو نوار: mindBar جدا از زنجیرهٔ رندر حذف شد */
    expect(gamesView).toMatch(/const toolbar = pkgFilterbar\(state, ageBar, apply\);[\s\S]*container\.replaceChildren\(toolbar\.root, bandToggleWrap, sdWrap, listWrap\);/);
    /* موج ۱.۲۷.۱۵۸ — سه پین پراکندهٔ نوار هدف در یک قطعه: کلید پایداری + سلکت برچسب‌دار درون کارت فیلتر */
    expect(gamesView).toMatch(/const SD_CLUB_MIND_KEY = 'gmk_sd_mind'[\s\S]*'aria-label': 'فیلتر هدف تمرین از شناسنامهٔ شناختی'[\s\S]*el\('option', \{ value: '' \}, 'همهٔ هدف‌ها'\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfKind\(kindRefOfPkg\(pkg\)\)\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfArcade\(game\.slug\)\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfSd\(ex\.id\), 'gmk-card__mind--sd'\)/);
    expect(gamesView).toMatch(/'شناسنامهٔ شناختی'/);
    expect(gamesView).toMatch(/if \(!mindPasses\(mindOfSd\(ex\.id\)\)\) return false;/);
    expect(gamesView).toMatch(/if \(entry\.kind === 'pkg' && !mindPasses\(mindOfKind\(kindRefOfPkg\(entry\.pkg\)\)\)\) return false;/);
    expect(gamesView).toMatch(/if \(entry\.kind === 'arcade' && !mindPasses\(mindOfArcade\(entry\.game\.slug\)\)\) return false;/);
    /* مرز نام‌گذاری قدیمی (گیت موج ۱.۲۷.۱۴۱) همچنان برقرار — برچسب تازه «هدف تمرین» است */
    expect(gamesView).not.toMatch(/'فیلتر حوزهٔ شناختی'|'همهٔ حوزه‌ها'/);
  });

  test('M4 — حالت جلسه: نمایندهٔ تازه‌ترین نسخه؛ میز ارسال پس از DC-1 فقط سابقهٔ قفل‌برنسخه را می‌خواند', () => {
    expect(sessionMode).toMatch(/for \(const p of latestPackageOf\(catalog\.pkgs\)\) \{/);
    /* موج ۱.۲۷.۱۵۲ — فهرست ارسال تازه (packageSendForm) حذف شد؛ نسخهٔ دقیق فقط برای سابقهٔ مأموریت می‌آید */
    expect(gamesConsole).toMatch(/pkgs\.find\(\(p\) => p\.id === rx\.packageId && p\.version === rx\.packageVersion\)/);
  });

  test('M5 — CSS شناسنامه و کارت فیلتر واحد (موج ۱.۲۷.۱۵۸): نوار هدف در کارت فیلتر ادغام شد؛ چیپ‌ها توکن‌محور مانده‌اند', () => {
    const gmkBlock = viewsCss.slice(viewsCss.indexOf('.gmk-filterbar'));
    expect(gmkBlock).toContain('.gmk-filterbar { display: flex; flex-direction: column;');
    for (const cls of ['.gmk-filterbar__label', '.gmk-card__mind', '.gmk-mind-chip', '.gmk-mindlist', '.gmk-mindlist__row']) {
      expect(gmkBlock).toContain(cls);
    }
    expect(gmkBlock).not.toMatch(/var\(--[\w-]+,\s*#|font-size:\s*\d+px/);
    /* قواعد مردهٔ دو نوار قدیمی حذف شده‌اند — سلکتورها نبوده‌اند، نه فقط بی‌استفاده (موج ۱.۲۷.۱۵۸) */
    expect(viewsCss).not.toMatch(/\.gmk-mindbar|\.gmk-toolbar__actions/);
  });
});

describe('گیت UI ارسال تمرین مستقل (موج ۱.۲۷.۱۴۹)', () => {
  test('موج ۱.۲۷.۱۴۹ تا موج ۱.۲۷.۱۵۲ کامل بازنشسته شد — زنجیرهٔ ارسال قطع و جایگزینِ رسمی، مودال خانوادهٔ حالت جلسه است (DC-1)', () => {
    /* قطع کامل زنجیرهٔ قدیم: کنسول بدون prescribeModal/arcadeSendForm/arcadeLinkModal/loadCatalog/DOSE_KEYS؛
       مسیرهای سرور برای دادهٔ سابقه دست‌نخورده‌اند؛ مودال مأموریتِ ارسال‌های سابقه زنده می‌ماند (missionsModal). */
    expect(gamesConsole).not.toMatch(/prescribeModal|sendTrackChooser|packageSendForm|arcadeSendForm|arcadeLinkModal|openChildPickModal|openChildPickGate|loadCatalog|ARCADE_SEND_MAX|DOSE_KEYS/);
    expect(gamesConsole).toMatch(/export async function missionsModal[\s\S]*function openMissionForm[\s\S]*async function openLinkIssue/);
    expect(gamesConsole).toMatch(/export function renderRxPanel[\s\S]*export function renderGamesReportPanel/);
    expect(gamesView).not.toMatch(/prescribeModal|'ارسال به دانش‌آموز'|icon\('send'/);
    expect(gamesView).not.toContain('renderPrescriptionsTab');
  });
});

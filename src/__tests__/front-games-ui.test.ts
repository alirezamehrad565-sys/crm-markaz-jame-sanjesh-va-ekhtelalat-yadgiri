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

  test('کارت فیلتر واحد (موج ۱.۲۷.۱۵۸): gmk-filterbar سه‌ردیفی — جست‌وجو+شمارش، دو سلکت برچسب‌دار «گروه علمی» و «هدف تمرین»، چیپ باند سنی؛ بدون به‌روزرسانی و فیلتر وضعیت', () => {
    /* ساختار تازهٔ موج ۱۵۸: دو نوار قدیمی (gmk-toolbar کاتالوگ + gmk-mindbar) در یک کارت ادغام شدند؛
       هوک‌های آزمون حفظ شده: class 'gmk-toolbar' روی ردیف جست‌وجو و 'data-count' روی شمارش بانک */
    expect(gamesView).toMatch(/'فیلتر هدف تمرین از شناسنامهٔ شناختی'[\s\S]*'جست‌وجوی تمرین‌ها'[\s\S]*'فیلتر گروه علمی مرکز'[\s\S]*'همهٔ گروه‌ها'[\s\S]*'data-count': ''[\s\S]*class: 'card gmk-filterbar'[\s\S]*class: 'gmk-toolbar'[\s\S]*'گروه علمی'[\s\S]*'هدف تمرین'[\s\S]*ageBarEl\)/);
    expect(gamesView).not.toMatch(/mindBarEl|'gmk-mindbar|'فیلتر وضعیت انتشار'|'به‌روزرسانی فهرست'|statusSel|'فیلتر حوزهٔ شناختی'|'همهٔ حوزه‌ها'|state\.domain/);
  });

  test('دسته‌بندی حوزهٔ شناختی: نقشهٔ هدف‌ها، ترتیب پایدار، گروه‌بندی واقعی', () => {
    expect(gamesView).toMatch(/DOMAIN_BY_GOAL[\s\S]*DOMAIN_ORDER[\s\S]*function domainOf[\s\S]*function difficultyOf[\s\S]*مرحلهٔ پیشرفتی[\s\S]*function groupedDeck/);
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
      '.gmk-path__summary', '.gmk-path__body', '.gmk-path__steps', '.gmk-path__step--warm', '.gmk-path__step--main', '.gmk-path__step--close',
      '.gmk-path__kicker', '.gmk-path__time', '.gmk-path__list', '.gmk-path__item--norec', '.gmk-path__arrow', '.gmk-path__actions', '.gmk-path__cta',
      '.gmk-path__band', '.gmk-path__peek',
      '.gmk-role--warm', '.gmk-role--close',
      '.gmk-card--agefit', '.gmk-card--dim', '.gmk-card__fit',
      '.gmk-card__desc', '.gmk-drafts', '.gmk-drafts__summary', '.gmk-outband__wrap', '.gmk-pagehead',
      '.gmk-sd__bar'
    ]) {
      expect(gmkBlock).toContain(cls);
    }
    for (const gone of ['.gmk-rehacom-note', '.gmk-group__codes', '.gmk-group__order', '.gmk-tierrow', '.gmk-tier--empty', '.gmk-card__meta', '.gmk-card__dose', '.gmk-agetabs__label', 'min-height: 38px',
      '.gmk-sd__chips', '.gmk-sd-chip', '.gmk-sd-tier', '.gmk-sd__legend']) {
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
    /* پین ساختاری نگاشت دسته‌های RehaCom در نمای بانک می‌ماند */
    expect(gamesView).toMatch(/REHACOM_GROUPS[\s\S]*ARCADE_GAMES[\s\S]*DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL/);
  });

  test('کارت arcade برای شش بازی زندهٔ قدیمی: لانچ یکدست درون‌اپی، بدون window.open و بادج ثابت', () => {
    /* موج یکدست‌سازی کارت‌ها: الگوی لانچ قدیمی `window.open(/arcade/<slug>/)` به
       پخش‌کنندهٔ درون‌اپی رفت — «شروع تمرین» با arcadePlayerSrc(game.slug) باز می‌شود
       و هیچ window.openی در نمای بانک باقی نمانده است */
    expect(gamesView).toMatch(/function arcadeCard[\s\S]*gmk-card--arcade[\s\S]*'aria-label': `شروع تمرین \$\{game\.titleFa\}`[\s\S]*openGamePlayer\(\{ title: game\.titleFa, chip: d\.title, chipCls: d\.cls, src: arcadePlayerSrc\(game\.slug\) \}\)[\s\S]*icon\('play', 14\), 'شروع تمرین'/);
    expect(gamesView).not.toMatch(/window\.open/);
    /* تنها استثنای تب تازه در نمای بانک: لینک راهنمای درمانگر (موج ۱.۲۷.۱۴۱) — لینک وندور guide.html حذف شد */
    expect(gamesView).toMatch(/target: '_blank', rel: 'noopener'/);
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

  test('نگاشت kind ها: گونوگو گام انتخابی با نقش گرم‌کردن؛ شولته و هم‌صداها بازنشسته و از نگاشت حذف‌شده', () => {
    expect(R.KIND_TIER_ROLE.gonogo).toEqual({ tier: 2, roles: ['warmup', 'main'], group: 'attention' });
    expect(R.KIND_TIER_ROLE.schulte).toBeUndefined();
    expect(R.KIND_TIER_ROLE.simon).toBeUndefined();
    expect(R.KIND_TIER_ROLE.adherence).toEqual({ tier: null, roles: ['main'], group: 'family' });
    const pkg = { body: { missions: [{ game: 'gonogo', items: [{ type: 'gonogo' }] }] } };
    expect(R.kindTierRoleOfPkg(pkg)).toMatchObject({ tier: 2 });
    expect(R.pkgMatchesKind(pkg, 'gonogo')).toBe(true);
    expect(R.pkgMatchesKind({ body: { goals: ['sustained_attention'] } }, 'gonogo')).toBe(false);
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

  test('قرارداد حذف واقعی: چهار بازی تکراری از کاتالوگ خارج‌اند و فقط با نقشهٔ میراث نام می‌گیرند', () => {
    const RETIRED = ['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa'];
    const SD_REPLACEMENTS = ['sd-towers-fa', 'sd-tangram-fa', 'sd-game2048-fa', 'sd-memoria-fa'];
    expect(R.ARCADE_GAMES.length).toBe(56); // موج ۱۶۰: ۴۸ + دو شولته؛ موج ۱۶۲: + چهار بازی §۸؛ موج ۱۶۳: + دو کاندید میانهٔ §۸
    for (const slug of RETIRED) {
      expect(R.ARCADE_GAMES.some((g: any) => g.slug === slug)).toBe(false);   // حذف واقعی، نه پرچم
      expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toContain(slug);
      expect(R.LEGACY_ARCADE_TITLES[slug].endsWith('(بازنشسته)')).toBe(true);
    }
    expect(Object.keys(R.LEGACY_ARCADE_TITLES).length).toBe(4);
    const refs = Object.values(R.PATHWAY_SUGGEST).flat().map((r: any) => r.ref);
    for (const slug of RETIRED) expect(refs).not.toContain(slug);
    for (const ref of SD_REPLACEMENTS) expect(refs).toContain(ref);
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
});

describe('باشگاه ذهن و نوار واحد فیلتر — موج ۱.۲۷.۱۴۱', () => {
  const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
  let R: any;
  beforeAll(async () => {
    R = await import(REHACOM_SPEC);
  });

  test('T1 — کاتالوگ ۵۴تایی هم‌ترتیب با types.ts، صفر retired و نقشهٔ میراث دقیقاً چهارکلیدی', async () => {
    const EXPECTED_50 = [
      /* هفت بازی زندهٔ قدیمی */
      'alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'spatial-nback-fa', 'trail-fa', 'pursuit-rotor-fa', 'pinball-recall-fa', 'train-of-thoughts-fa',
      /* ۴۰ تمرین باشگاه ذهن */
      'sd-glance-fa', 'sd-path-fa', 'sd-reaction-fa', 'sd-reflex-fa', 'sd-binding-fa', 'sd-flanker-fa', 'sd-gonogo-fa', 'sd-msit-fa',
      'sd-pilot-fa', 'sd-radar-fa', 'sd-digits-fa', 'sd-echo-fa', 'sd-grid-fa', 'sd-span-fa', 'sd-memoria-fa', 'sd-pairs-fa', 'sd-stories-fa', 'sd-vault-fa',
      'sd-clash-fa', 'sd-sorting-fa', 'sd-switch-fa', 'sd-matrix-fa', 'sd-nonogram-fa', 'sd-rotate-fa', 'sd-tangram-fa', 'sd-crackTheCode-fa', 'sd-game2048-fa',
      'sd-odd-fa', 'sd-resources-fa', 'sd-towers-fa', 'sd-anagrams-fa', 'sd-dots-fa', 'sd-fluency-fa', 'sd-math-fa', 'sd-reading-fa', 'sd-crossMove-fa',
      'sd-dualTask-fa', 'sd-rhythm-fa', 'sd-swipePattern-fa', 'sd-tapSeq-fa',
      /* موج ۱۶۰ — دو شولتهٔ تازه */
      'schulte-table-fa', 'rotating-schulte-fa',
      /* موج ۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی */
      'baby-animal-fa', 'fish-trace-fa', 'frog-memory-fa', 'peripheral-speed-fa',
      /* موج ۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی کتابخانه */
      'counting-boxes-fa', 'challenge-10-seconds-fa'
    ];
    expect(R.ARCADE_GAMES.map((g: any) => g.slug)).toEqual(EXPECTED_50);
    /* قرارداد تک‌منبع با سرور — هم‌ترتیبی بایت‌به‌بایت با SESSION_ARCADE_GAMES (types.ts) */
    const { SESSION_ARCADE_GAMES } = await import('../domain/games/types');
    expect(R.ARCADE_GAMES.map((g: any) => g.slug)).toEqual(SESSION_ARCADE_GAMES.map((g: { slug: string }) => g.slug));
    expect(R.ARCADE_GAMES.some((g: any) => g.retired === true)).toBe(false);
    expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toEqual(['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa']);
    expect(R.LEGACY_ARCADE_TITLES['2048-fa']).toBe('عددخانه (بازنشسته)');
    expect(R.LEGACY_ARCADE_TITLES['memory-match-fa']).toBe('جفت‌یاب چهره‌ها (بازنشسته)');
    /* هر ۴۰ ردیف sd: توضیح یکسان و بی‌جارگون */
    for (const g of R.ARCADE_GAMES.filter((g: any) => g.slug.startsWith('sd-'))) {
      expect(g.desc).toBe('تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.');
    }
  });

  test('T2 — برند «باشگاه ذهن»: کپی کارت معرفی با شمار مشتق‌شده و لینک هم‌مبدأ راهنمای درمانگر در تب تازه', () => {
    expect(gamesView).toMatch(/^(?=.*'باشگاه ذهن')(?=.*'تشخیص هدف، چیدن جلسه و پیگیری پیشرفت — کاتالوگ بر پایهٔ گروه‌های علمی مرکز.')(?=.*'تمرین‌های شناختی فارسی‌سازی‌شده برای کودکان — اجرا در جلسهٔ درمانگر و ثبت نتیجه در پرونده.')(?=.*`\$\{fa\(SD_EXERCISES\.length\)\} تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده)(?=.*'اجرای باشگاه ذهن درون اپ')(?=.*'راهنمای درمانگر در تب تازه')(?=.*icon\('book', 14\), 'راهنمای درمانگر')(?=.*href: '\/arcade\/therapist-guide\/', target: '_blank', rel: 'noopener')/s);
    /* برند کهنه، لینک وندور، برچسب «راهنمای کامل» و شمار هاردکد صفر شده‌اند */
    expect(gamesView).not.toMatch(/باشگاه سیناپس‌دوجو|\/play\/sd\/guide\.html|'راهنمای کامل'|۴۰ تمرین/);
  });

  test('T3 — نوار واحد مشترک: کلیدهای پایداری، سلکت گروه idمحور، جست‌وجوی مشترک و شمارندهٔ زندهٔ بانک', () => {
    expect(gamesView).toMatch(/^(?=.*const state = \{ q: '', group: sdLoadGroup\(\), band: 'all', showOut: false \})(?=.*const SD_CLUB_DOMAIN_KEY = 'gmk_sd_domain')(?=.*const SD_CLUB_MIND_KEY = 'gmk_sd_mind')/s);
    expect(gamesView).toMatch(/^(?=.*'aria-label': 'فیلتر گروه علمی مرکز')(?=.*title: 'کاتالوگ تمرین‌ها و باشگاه ذهن هم‌زمان فیلتر می‌شوند')(?=.*placeholder: 'جست‌وجوی تمرین…')(?=.*'aria-label': 'جست‌وجوی تمرین‌ها')(?=.*'data-count': '', 'aria-live': 'polite')(?=.*if \(state\.group && domain\.id !== state\.group\) return false;)(?=.*domain\.title\}`)/s);
  });

  test('T4 — سیستم درجهٔ شواهد حذف شده: هیچ چیپ، فیلتر، کلید یا واژگان شواهد در نمای بانک نیست', () => {
    expect(gamesView).not.toMatch(/همهٔ درجه‌ها|فقط A|A و B|gmk-sd-tier|gmk-sd-chip|SD_TIER_FILTERS|درجهٔ شواهد|شواهد \$\{ex\.tier\}|SD_TIER_LABEL|SD_TIER_RANK|SD_CLUB_TIER_KEY|sdLoadTier|sdState|evidenceLevel/);
  });

  test('T5 — گروه‌بندی دکٔ باشگاه با سربرگ جداشده، مرتب‌سازی نام فارسی و شمارندهٔ قلمروش‌دار «تمرین باشگاه»', () => {
    expect(gamesView).toMatch(/^(?=.*id: `gmk-cat-sd-\$\{g\.id\}`)(?=.*localeCompare\(b\.name, 'fa'\))(?=.*class: 'gmk-deck gmk-sd__deck')(?=.*`\$\{fa\(filtered\.length\)\} از \$\{fa\(SD_EXERCISES\.length\)\} تمرین باشگاه`)(?=.*'data-sd-count': '', 'aria-live': 'polite')/s);
    expect(gamesView).toMatch(/'تمرینی با این فیلتر پیدا نشد'[\s\S]*'گروه یا هدف را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید\.'/);
  });

  test('T6 — کارت sd: نشان شواهد حذف شده؛ چیپ «همهٔ سنین» می‌ماند', () => {
    expect(gamesView).toMatch(/icon\('student', 12\), 'همهٔ سنین'/);
    expect(gamesView).not.toMatch(/شواهد \$\{ex\.tier\}|مبنای علمی: \$\{ex\.ref\}/);
  });

  test('T7 — میراث در resolveRef (اول نقشهٔ میراث) و پرش دو‌لنگره به لنگرهای جداشدهٔ بانک/باشگاه', () => {
    expect(gamesView).toMatch(/LEGACY_ARCADE_TITLES\[rec\.ref\] \?\? null[\s\S]*function jumpToGroup\(gid, preferClub\)[\s\S]*gmk-cat-sd-\$\{gid\}/);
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
    expect(gamesView).toMatch(/^(?=.*const SESSION_DRAFT_KEY = 'gmk_session_draft')(?=.*sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(items\)\))(?=.*goSession\?\.\(\))(?=.*type: 'kind', ref: kindRefOfPkg\(pkg\))(?=.*type: 'arcade', ref: game\.slug)(?=.*sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(draft\)\))(?=.*\{ slot: s\.slot, type: r\.type, ref: r\.ref \})/s);
  });

  test('نوار باند سنی: فیلترِ واقعی فقط بانک + لینک نمایشِ بیرون از باند، نشان تناسب و کم‌رنگی', () => {
    expect(gamesView).toMatch(/^(?=.*ageFitsBand)(?=.*class: 'gmk-agetabs', role: 'group', 'aria-label': 'انتخاب باند سنی برای کاتالوگ تمرین‌ها')(?=.*'gmk-card--agefit')(?=.*'gmk-card--dim')(?=.*مناسب \$\{band\.label\})(?=.*'بیرون از این باند')(?=.*const state = \{ q: '', group: sdLoadGroup\(\), band: 'all', showOut: false \})(?=.*function matchesFilters\(entry, state, goalNames, goals\) \{\s*if \(!matchesBase\(entry, state, goalNames\)\) return false;\s*if \(!state\.showOut && bandHides\(entry, bandOfState\(state\), goals\)\) return false;)(?=.*'aria-pressed': String\(state\.showOut === true\))(?=.*'پنهان‌کردن تمرین‌های خارج از باند')(?=.*`نمایشِ \$\{fa\(hiddenCount\)\} تمرینِ خارج از این باند سنی`)/s);
    expect(gamesView).not.toContain("'سن کودک'");
  });

  test('پنل مسیر جلسه: سه اسلات با مدت از ردیف‌های مسیر، پرش دو‌لنگره به دسته و دکمهٔ چیدن مسیر', () => {
    expect(gamesView).toMatch(/^(?=.*pathwaySlotsOf)(?=.*slotMinutesFa)(?=.*class: 'gmk-path')(?=.*مسیر جلسهٔ پیشنهادی)(?=.*href: `#gmk-cat-\$\{res\.sd \? 'sd-' : ''\}\$\{res\.groupId\}`)(?=.*jumpToGroup\(res\.groupId, res\.sd\))(?=.*gmk-path__item--norec)(?=.*فعالیت هم‌نقش دیگری از دستهٔ)(?=.*چیدن این مسیر در جلسه)/s);
  });

  test('ترتیب درون‌دسته با نقش و تناسب باند — هدر گروه فقط chip و خط، بدون شمارش و کد و ردیف تیر', () => {
    expect(gamesView).toMatch(/function roleRankOf[\s\S]*function compareEntries[\s\S]*id: `gmk-cat-\$\{g\.gid\}`/);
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
    const sdModal = gamesView.slice(gamesView.indexOf('function openSdDetails'), gamesView.indexOf('function sdGroupedDeck'));
    expect(arcadeModal).toMatch(/arcadePlayerSrc\(game\.slug\)[\s\S]*'شروع تمرین'[\s\S]*'افزودن به جلسه'/);
    expect(sdModal).toMatch(/همهٔ سنین[\s\S]*sdPlayerSrc\(ex\.id\)[\s\S]*'شروع تمرین'[\s\S]*'افزودن به جلسه'/);
  });

  test('پیش‌نویس‌ها و در بازبینی: گروه جمع‌شونده فقط برای مدیر و در پایان دک', () => {
    expect(gamesView).toMatch(/const publishedPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'published'\);[\s\S]*const draftPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'draft' \|\| e\.pkg\.status === 'review'\);[\s\S]*function draftGroup\(\) \{\s*if \(!isManager\(\) \|\| !draftPkgs\.length\) return null;[\s\S]*class: 'gmk-drafts'[\s\S]*`پیش‌نویس‌ها و در بازبینی \(\$\{fa\(draftPkgs\.length\)\}\)`/);
    expect(gamesView).not.toContain('state.status');
  });

  test('شمارندهٔ نتیجه فیلتر، شمار دیده‌شده را با ارقام فارسی و قلمرو صریح «بانک» می‌گوید', () => {
    expect(gamesView).toMatch(/\$\{fa\(total\)\} تمرین بانک[\s\S]*\$\{fa\(shown\)\} از \$\{fa\(total\)\} تمرین بانک[\s\S]*toolbar\.setCount\(shown\.length, entries\.length\)/);
  });

  test('حالت خالی فیلترها: راهنمای گروه+باند سنی جای متن‌های قدیمی بانک و باشگاه', () => {
    expect(gamesView).toContain('گروه یا باند سنی را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید');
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
    expect(gamesView).toMatch(/const toolbar = pkgFilterbar\(state, ageBar, apply\);[\s\S]*container\.replaceChildren\(pathWrap, toolbar\.root, bandToggleWrap, sdWrap, listWrap\);/);
    /* موج ۱.۲۷.۱۵۸ — سه پین پراکندهٔ نوار هدف در یک قطعه: کلید پایداری + سلکت برچسب‌دار درون کارت فیلتر */
    expect(gamesView).toMatch(/const SD_CLUB_MIND_KEY = 'gmk_sd_mind'[\s\S]*'aria-label': 'فیلتر هدف تمرین از شناسنامهٔ شناختی'[\s\S]*el\('option', \{ value: '' \}, 'همهٔ هدف‌ها'\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfKind\(kindRefOfPkg\(pkg\)\)\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfArcade\(game\.slug\)\)/);
    expect(gamesView).toMatch(/mindChipsOf\(mindOfSd\(ex\.id\), 'gmk-card__mind--sd'\)/);
    expect(gamesView).toMatch(/'شناسنامهٔ شناختی'/);
    expect(gamesView).toMatch(/if \(!mindPasses\(mindOfSd\(e\.id\)\)\) return false;/);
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

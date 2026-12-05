import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const gamesView = readFileSync(join(ROOT, 'public/assets/js/views/games.js'), 'utf8');
const gamesConsole = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8');
const viewsCss = readFileSync(join(ROOT, 'public/assets/css/views.css'), 'utf8');
const rehacomModule = readFileSync(join(ROOT, 'public/assets/js/rehacom.js'), 'utf8');

describe('گیت UI میز بازی‌ها (فاز ۱ بازطراحی)', () => {
  test('نمای بازی‌ها هر چهار تب را به ترتیب بانک/ارسال/گزارش/جلسه می‌سازد', () => {
    expect(gamesView).toMatch(/label: 'بانک بازی‌ها'[\s\S]*label: 'ارسال به دانش‌آموز'[\s\S]*label: 'گزارش'[\s\S]*label: 'حالت جلسه'/);
    expect(gamesView).not.toMatch(/تجویز تازه|'تجویز'/);
    expect(gamesConsole).not.toMatch(/label: 'تجویز تازه'/);
  });

  test('کارت بازی سلسله‌مراتب تازه را دارد — نه چیدمان flex درون‌خطی قدیمی', () => {
    expect(gamesView).toMatch(/'card', 'gmk-card'[\s\S]*gmk-card__title[\s\S]*gmk-card__desc[\s\S]*gmk-card__facts[\s\S]*gmk-card__actions/);
    expect(gamesView).not.toMatch(/class: 'card-body', style: 'display:flex|'gmk-card__meta'/);
  });

  test('شناسهٔ بسته هرگز فارسی‌نما نمی‌شود و ایزولهٔ لترال است (رفع سرریز موبایل)', () => {
    expect(gamesView).toMatch(/'شناسهٔ بسته', el\('span', \{ class: 'gmk-ltr' \}, pkg\.id\)/);
    expect(gamesView).not.toMatch(/fa\(pkg\.id\)/);
    expect(gamesConsole).not.toMatch(/fa\(rx\.packageId\)/);
  });

  test('نوار ابزار بانک: یک ردیف — جست‌وجو + فیلتر حوزه + باند سنی + شمارنده؛ بدون به‌روزرسانی و فیلتر وضعیت', () => {
    expect(gamesView).toMatch(/'جست‌وجوی بازی'[\s\S]*'فیلتر حوزهٔ شناختی'[\s\S]*'data-count': ''[\s\S]*class: 'gmk-toolbar'[\s\S]*gmk-toolbar__filters' \}, domainSel\),\s*ageBarEl,\s*count/);
    expect(gamesView).not.toMatch(/'فیلتر وضعیت انتشار'|'به‌روزرسانی فهرست'|statusSel/);
  });

  test('دسته‌بندی حوزهٔ شناختی: نقشهٔ هدف‌ها، ترتیب پایدار، گروه‌بندی واقعی', () => {
    expect(gamesView).toMatch(/DOMAIN_BY_GOAL[\s\S]*DOMAIN_ORDER[\s\S]*function domainOf[\s\S]*function difficultyOf[\s\S]*مرحلهٔ پیشرفتی[\s\S]*function groupedDeck/);
  });

  test('مودال جزئیات بازی: مشخصات نسخه + هدف‌ها + مأموریت‌ها + ارسال به دانش‌آموز', () => {
    expect(gamesView).toMatch(/function openPkgDetails[\s\S]*'سطح دشواری'[\s\S]*'گروه سنی'[\s\S]*'هدف‌های درمانی'[\s\S]*جزئیات بازی/);
    expect(gamesView).toMatch(/prescribeModal\(\{ childId: null, childName: '', onCreated: onDone \}\)/);
  });

  test('قابلیت‌های پیشین حذف نشده‌اند: پیش‌نمایش/انتشار/بازنشستگی/مدیریت/دیپ‌لینک', () => {
    expect(gamesView).toMatch(/function isManager[\s\S]*api\.post\('\/api\/games\/preview'[\s\S]*\/publish`[\s\S]*\/retire`[\s\S]*rowMenu\(\{ label: 'مدیریت بازی'[\s\S]*params\.get\('child'\)/);
  });

  test('میز ارسال: خلاصهٔ سه‌سنجه‌ای + تول‌بار یکدست + پیگیری منظم', () => {
    expect(gamesConsole).toContain("'data-rx-summary': ''");
    expect(gamesConsole).toContain("kpi('ارسال فعال'");
    expect(gamesConsole).toContain("kpi('مأموریت در جریان'");
    expect(gamesConsole).toContain("kpi('نیازمند پیگیری'");
    expect(gamesConsole).toContain("class: 'gmk-toolbar'");
    expect(gamesConsole).toContain("class: 'gmk-followup__row'");
  });

  test('گزارش بدون کودک: وضعیت خالی آموزنده — صفحهٔ خالی ممنوع', () => {
    expect(gamesConsole).toContain("class: 'gmk-guides'");
    expect(gamesConsole).toContain('چه چیزی گزارش می‌شود');
    expect(gamesConsole).toContain('سه سنجهٔ کیفیت جلسه');
    expect(gamesConsole).toMatch(/renderGamesReportPanel\(container, \{ childId: s\.id/);
  });

  test('CSS فضانام gmk با رسپانسیو موبایل مستقل، اکشن ۴۴px و بدون fallback hex', () => {
    expect(viewsCss).toMatch(/\.gmk-deck \{ display: grid; gap: var\(--sp-3\); grid-template-columns: repeat\(auto-fill, minmax\(330px, 1fr\)\); \}[\s\S]*\.gmk-deck \{ grid-template-columns: 1fr; \}[\s\S]*\.gmk-toolbar__actions \.btn \{ flex: 1; justify-content: center; \}/);
    const gmkBlock = viewsCss.slice(viewsCss.indexOf('.gmk-toolbar {'));
    expect(gmkBlock).not.toMatch(/var\(--[\w-]+,\s*#|font-size:\s*\d+px/);
    expect(gmkBlock).toContain('.gmk-toolbar { display: flex; flex-wrap: nowrap;');
    expect(gmkBlock).toContain('.gmk-card__actions .btn { min-height: 44px; }');
    for (const cls of [
      '.gmk-agetab', '.gmk-agetab--on',
      '.gmk-path__summary', '.gmk-path__body', '.gmk-path__steps', '.gmk-path__step--warm', '.gmk-path__step--main', '.gmk-path__step--close',
      '.gmk-path__kicker', '.gmk-path__time', '.gmk-path__list', '.gmk-path__item--norec', '.gmk-path__arrow', '.gmk-path__actions', '.gmk-path__cta',
      '.gmk-path__band', '.gmk-path__peek',
      '.gmk-role--warm', '.gmk-role--close',
      '.gmk-card--agefit', '.gmk-card--dim', '.gmk-card__fit',
      '.gmk-card__desc', '.gmk-drafts', '.gmk-drafts__summary', '.gmk-outband__wrap', '.gmk-pagehead'
    ]) {
      expect(gmkBlock).toContain(cls);
    }
    for (const gone of ['.gmk-rehacom-note', '.gmk-group__codes', '.gmk-group__order', '.gmk-tierrow', '.gmk-tier--empty', '.gmk-card__meta', '.gmk-card__dose', '.gmk-agetabs__label', 'min-height: 38px']) {
      expect(gmkBlock).not.toContain(gone);
    }
    for (const mq of ['@media (max-width: 920px)', '@media (pointer: coarse)', 'min-height: 48px']) {
      expect(gmkBlock).toContain(mq);
    }
  });

  test('برچسب‌های عملیاتی میز که قفل هستند دست‌نخورده مانده‌اند', () => {
    expect(gamesConsole).toContain("'مأموریت‌ها و لینک'");
    expect(gamesConsole).toContain("'ارسال به دانش‌آموز'");
    expect(gamesConsole).toContain('نیازمند پیگیری');
    expect(gamesConsole).toContain('این گزارش فقط داده و پرچم کیفیت است');
  });

  test('دسته‌بندی RehaCom (hasomed): ماژول دسته‌ها + گروه‌بندی بانک بر پایهٔ آن', () => {
    expect(rehacomModule).toMatch(/export const REHACOM_GROUPS[\s\S]*title: 'توجه'[\s\S]*ALTA[\s\S]*title: 'حافظه'[\s\S]*WOME[\s\S]*GESI[\s\S]*title: 'کارکردهای اجرایی'[\s\S]*title: 'دیداری‌ساختنی و فضایی'[\s\S]*KONS[\s\S]*title: 'دیداری‌حرکتی'[\s\S]*export function rehacomGroupOfGoal[\s\S]*export const ARCADE_GAMES/);
    expect(gamesView).toMatch(/REHACOM_GROUPS[\s\S]*ARCADE_GAMES[\s\S]*DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL[\s\S]*کاتالوگ RehaCom/);
  });

  test('فعالیت‌های مستقل سطح صفر: کارت arcade برای هر ۱۰ بازی کپی‌شده — لانچ یکدست درون‌اپی، بدون window.open و بادج ثابت', () => {
    /* موج یکدست‌سازی کارت‌ها: الگوی لانچ قدیمی `window.open(/arcade/<slug>/)` به
       پخش‌کنندهٔ درون‌اپی رفت — «شروع تمرین» با arcadePlayerSrc(game.slug) باز می‌شود
       و هیچ window.openی در نمای بانک باقی نمانده است */
    expect(gamesView).toMatch(/function arcadeCard[\s\S]*gmk-card--arcade[\s\S]*openGamePlayer\(\{ title: game\.titleFa, chip: d\.title, chipCls: d\.cls, src: arcadePlayerSrc\(game\.slug\) \}\)/);
    expect(gamesView).toMatch(/'aria-label': `شروع تمرین \$\{game\.titleFa\}`[\s\S]*icon\('play', 14\), 'شروع تمرین'/);
    expect(gamesView).not.toMatch(/window\.open/);
    /* تنها استثنای تب تازه در نمای بانک: لینک مستندات راهنما */
    expect(gamesView).toMatch(/target: '_blank', rel: 'noopener'/);
    expect(gamesView).not.toMatch(/'فعالیت مستقل'|'سطح صفر'/);
    for (const slug of [
      'alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'memory-match-fa', 'spatial-nback-fa',
      'tower-fa', 'trail-fa', 'tangram-fa', 'pursuit-rotor-fa', '2048-fa'
    ]) {
      expect(rehacomModule).toContain(`slug: '${slug}'`);
    }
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

  test('هر فعالیت مستقل تیر، نقش، بازهٔ سنی و مدت دارد — چراغ واکنش گام بیداری و نگهبان گام پایدار', () => {
    const bySlug = Object.fromEntries(R.ARCADE_GAMES.map((g: any) => [g.slug, g]));
    expect(bySlug['alertness-fa']).toMatchObject({ tier: 0, roles: ['warmup'], ages: { min: 4, max: 15 }, minutes: { min: 2, max: 4 } });
    expect(bySlug['vigilance-fa']).toMatchObject({ tier: 1, roles: ['main'], ages: { min: 7, max: 15 } });
    expect(bySlug['memory-match-fa']).toMatchObject({ tier: null, roles: ['main', 'closing'], ages: { min: 4, max: 12 } });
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

  test('قرارداد بازنشستگی منطقی: دقیقاً چهار فعالیت بازنشسته — از پیشنهاد مسیر حذف، اما در کاتالوگ زنده', () => {
    const RETIRED = ['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa'];
    const SD_REPLACEMENTS = ['sd-towers-fa', 'sd-tangram-fa', 'sd-game2048-fa', 'sd-memoria-fa'];
    /* دقیقاً همین چهار اسلاگ پرچم retired=true دارند و هیچ دیگری ندارد */
    expect(R.ARCADE_GAMES.filter((g: any) => g.retired === true).map((g: any) => g.slug).sort())
      .toEqual([...RETIRED].sort());
    /* اسلاگ بازنشسته از کاتالوگ حذف نشده است — لینک‌ها و نتایج قدیمی همچنان می‌شکنند */
    for (const slug of RETIRED) {
      expect(R.ARCADE_GAMES.some((g: any) => g.slug === slug)).toBe(true);
    }
    /* هیچ ردیف پیشنهاد مسیر به فعالیت بازنشسته ارجاع نمی‌دهد؛ هم‌پارادایم sd جای آن را گرفته */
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

describe('بازنویسی بانک بازی‌ها — باند سنی، مسیر جلسه و تب حالت جلسه (بند ۲ و ۳ سند طراحی)', () => {
  test('تب چهارم «حالت جلسه» با ورود استاتیک ماژول به باندل (بدون import پویا) و بازیابی خطا', () => {
    expect(gamesView).toMatch(/^(?=.*import \{ renderSessionMode \} from '\.\/session-mode\.js')(?=.*key: 'session')(?=.*label: 'حالت جلسه')(?=.*params\.get\('session'\))/s);
    expect(gamesView).toMatch(/renderSessionMode\(host, \{ childId: childId \|\| null \}\)/);
    expect(gamesView).not.toContain('SESSION_MODULE_SPEC');
    expect(gamesView).not.toMatch(/import\([^)]*session-mode/);
  });

  test('قرارداد پیش‌نویس جلسه: کلید gmk_session_draft و آیتم‌های اسلات/نوع/ارجاع', () => {
    expect(gamesView).toMatch(/^(?=.*const SESSION_DRAFT_KEY = 'gmk_session_draft')(?=.*sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(items\)\))(?=.*goSession\?\.\(\))(?=.*type: 'kind', ref: kindRefOfPkg\(pkg\))(?=.*type: 'arcade', ref: game\.slug)(?=.*sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(draft\)\))(?=.*\{ slot: s\.slot, type: r\.type, ref: r\.ref \})/s);
  });

  test('نوار باند سنی: فیلترِ واقعی + لینک نمایشِ بیرون از باند، نشان تناسب و کم‌رنگی', () => {
    expect(gamesView).toMatch(/^(?=.*ageFitsBand)(?=.*class: 'gmk-agetabs', role: 'group', 'aria-label': 'انتخاب باند سنی')(?=.*'gmk-card--agefit')(?=.*'gmk-card--dim')(?=.*مناسب \$\{band\.label\})(?=.*'بیرون از این باند')/s);
    expect(gamesView).not.toContain("'سن کودک'");
    expect(gamesView).toContain("const state = { q: '', domain: '', band: 'all', showOut: false }");
    expect(gamesView).toMatch(/function matchesFilters\(entry, state, goalNames, goals\) \{\s*if \(!matchesBase\(entry, state, goalNames\)\) return false;\s*if \(!state\.showOut && bandHides\(entry, bandOfState\(state\), goals\)\) return false;/);
    expect(gamesView).toMatch(/'aria-pressed': String\(state\.showOut === true\)[\s\S]*'پنهان‌کردن بازی‌های خارج از باند'[\s\S]*`نمایشِ \$\{fa\(hiddenCount\)\} بازیِ خارج از این باند سنی`/);
  });

  test('پنل مسیر جلسه: سه اسلات با مدت از ردیف‌های مسیر، پرش به دسته و دکمهٔ چیدن مسیر', () => {
    expect(gamesView).toMatch(/^(?=.*pathwaySlotsOf)(?=.*slotMinutesFa)(?=.*class: 'gmk-path')(?=.*مسیر جلسهٔ پیشنهادی)(?=.*href: `#gmk-cat-\$\{res\.groupId\}`)(?=.*gmk-path__item--norec)(?=.*فعالیت هم‌نقش دیگری از دستهٔ)(?=.*چیدن این مسیر در جلسه)/s);
  });

  test('ترتیب درون‌دسته با نقش و تناسب باند — هدر گروه فقط chip و خط، بدون شمارش و کد و ردیف تیر', () => {
    expect(gamesView).toMatch(/function roleRankOf[\s\S]*function compareEntries[\s\S]*id: `gmk-cat-\$\{g\.gid\}`/);
    expect(gamesView).not.toMatch(/'gmk-group__codes'|'gmk-group__order'|'gmk-tierrow'|در صف موج بعد|function tierLegend|`\$\{fa\(rows\.length\)\} بازی`/);
  });

  test('کارت‌ها: برچسب نقش و تیر، مدت فعالیت مستقل، توضیح تمرین و دکمهٔ افزودن به جلسه', () => {
    expect(gamesView).toMatch(/حدود \$\{fa\(mid\)\} دقیقه[\s\S]*gmk-role \$\{ROLE_CLASS[\s\S]*gmk-tier\b/);
    expect(gamesView).toMatch(/افزودن به جلسهٔ درمانی[\s\S]*icon\('plus', 14\), 'افزودن به جلسه'[\s\S]*icon\('clock', 12\), mins/);
    expect(gamesView).toContain('`تمرینِ ${goalTitle || domain.title}`');
  });

  test('افزودن به جلسه از کارت بسته: یک‌کلیکی مستقیم بدون مودال؛ جزئیات دکمهٔ جدا', () => {
    const pkgCardSrc = gamesView.slice(gamesView.indexOf('function pkgCard'), gamesView.indexOf('function arcadeCard'));
    expect(pkgCardSrc).toMatch(/addToSession\(\[\{ slot: primaryRole\(tr\.roles\), type: 'kind', ref: kindRefOfPkg\(pkg\) \}\], goSession\)/);
    expect(pkgCardSrc).toContain("'جزئیات'");
    expect(pkgCardSrc).toContain('افزودن به جلسه');
    expect(pkgCardSrc).not.toContain('پیش‌نمایش');
    expect(pkgCardSrc).toMatch(/published \? null : el\('div', \{ class: 'gmk-card__badges' \}/);
    expect(gamesView).toMatch(/function openPkgDetails[\s\S]*icon\('eye', 15\), 'پیش‌نمایش'/);
  });

  test('پیش‌نویس‌ها و در بازبینی: گروه جمع‌شونده فقط برای مدیر و در پایان دک؛ بازنشسته هرگز فهرست نمی‌شود', () => {
    expect(gamesView).toMatch(/const publishedPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'published'\);[\s\S]*const draftPkgs = pkgEntries\.filter\(\(e\) => e\.pkg\.status === 'draft' \|\| e\.pkg\.status === 'review'\);[\s\S]*function draftGroup\(\) \{\s*if \(!isManager\(\) \|\| !draftPkgs\.length\) return null;/);
    expect(gamesView).toContain('`پیش‌نویس‌ها و در بازبینی (${fa(draftPkgs.length)})`');
    expect(gamesView).toContain("class: 'gmk-drafts'");
    expect(gamesView).not.toContain('state.status');
  });

  test('شمارندهٔ نتیجه فیلتر، شمار دیده‌شده را با ارقام فارسی می‌گوید', () => {
    expect(gamesView).toMatch(/\$\{fa\(shown\)\} از \$\{fa\(total\)\} بازی[\s\S]*toolbar\.setCount\(shown\.length, entries\.length\)/);
  });

  test('حالت خالی فیلترها: راهنمای باند سنی جای متن قدیمی', () => {
    expect(gamesView).toContain('باند سنی را روی همهٔ سن‌ها برگردانید یا فیلترها را ساده‌تر کنید');
    expect(gamesView).not.toContain('جست‌وجو یا فیلترها را ساده‌تر کنید.');
  });
});

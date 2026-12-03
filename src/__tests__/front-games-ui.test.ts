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
    expect(gamesView).toMatch(/'card', 'gmk-card'[\s\S]*gmk-card__title[\s\S]*gmk-card__facts[\s\S]*gmk-card__meta[\s\S]*gmk-card__actions/);
    expect(gamesView).not.toContain("el('div', { class: 'card-body', style: 'display:flex");
  });

  test('شناسهٔ بسته هرگز فارسی‌نما نمی‌شود و ایزولهٔ لترال است (رفع سرریز موبایل)', () => {
    expect(gamesView).toContain("class: 'gmk-id'");
    expect(gamesView).not.toMatch(/fa\(pkg\.id\)/);
    expect(gamesConsole).not.toMatch(/fa\(rx\.packageId\)/);
  });

  test('نوار ابزار بانک: جست‌وجو + فیلتر حوزه + فیلتر وضعیت + شمارنده', () => {
    expect(gamesView).toContain("class: 'gmk-toolbar'");
    expect(gamesView).toContain("'جست‌وجوی بازی'");
    expect(gamesView).toContain("'فیلتر حوزهٔ شناختی'");
    expect(gamesView).toContain("'فیلتر وضعیت انتشار'");
    expect(gamesView).toContain("'data-count': ''");
  });

  test('دسته‌بندی حوزهٔ شناختی: نقشهٔ هدف‌ها، ترتیب پایدار، گروه‌بندی واقعی', () => {
    expect(gamesView).toMatch(/DOMAIN_BY_GOAL[\s\S]*DOMAIN_ORDER[\s\S]*function domainOf[\s\S]*function difficultyOf[\s\S]*مرحلهٔ پیشرفتی[\s\S]*function groupedDeck/);
  });

  test('مودال جزئیات بازی: مشخصات نسخه + هدف‌ها + مأموریت‌ها + ارسال به دانش‌آموز', () => {
    expect(gamesView).toContain('function openPkgDetails');
    expect(gamesView).toContain('گروه سنی');
    expect(gamesView).toContain('سطح دشواری');
    expect(gamesView).toContain('هدف‌های درمانی');
    expect(gamesView).toContain('جزئیات بازی');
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

  test('CSS فضانام gmk با رسپانسیو موبایل مستقل و بدون fallback hex', () => {
    expect(viewsCss).toMatch(/\.gmk-deck \{ display: grid; gap: var\(--sp-3\); grid-template-columns: repeat\(auto-fill, minmax\(330px, 1fr\)\); \}[\s\S]*\.gmk-deck \{ grid-template-columns: 1fr; \}[\s\S]*\.gmk-toolbar__actions \.btn \{ flex: 1; justify-content: center; \}/);
    const gmkBlock = viewsCss.slice(viewsCss.indexOf('.gmk-toolbar {'));
    expect(gmkBlock).not.toMatch(/var\(--[\w-]+,\s*#|font-size:\s*\d+px/);
    for (const cls of [
      '.gmk-agetabs__label', '.gmk-agetab', '.gmk-agetab--on',
      '.gmk-path__summary', '.gmk-path__body', '.gmk-path__steps', '.gmk-path__step--warm', '.gmk-path__step--main', '.gmk-path__step--close',
      '.gmk-path__kicker', '.gmk-path__time', '.gmk-path__list', '.gmk-path__item--norec', '.gmk-path__arrow', '.gmk-path__actions', '.gmk-path__cta',
      '.gmk-role--warm', '.gmk-role--close',
      '.gmk-tier--empty', '.gmk-group__order', '.gmk-card--agefit', '.gmk-card--dim', '.gmk-card__fit'
    ]) {
      expect(gmkBlock).toContain(cls);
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
    expect(gamesView).toMatch(/REHACOM_GROUPS[\s\S]*ARCADE_GAMES[\s\S]*DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL[\s\S]*ماژول‌های مرجع RehaCom[\s\S]*کاتالوگ رسمی RehaCom/);
  });

  test('فعالیت‌های مستقل سطح صفر: کارت arcade برای هر ۱۰ بازی کپی‌شده', () => {
    expect(gamesView).toMatch(/function arcadeCard[\s\S]*gmk-card--arcade[\s\S]*فعالیت مستقل[\s\S]*`\/arcade\/\$\{game\.slug\}\/`/);
    for (const slug of [
      'alertness-fa', 'vigilance-fa', 'stop-signal-fa', 'memory-match-fa', 'spatial-nback-fa',
      'tower-fa', 'trail-fa', 'tangram-fa', 'pursuit-rotor-fa', '2048-fa'
    ]) {
      expect(rehacomModule).toContain(`slug: '${slug}'`);
    }
    expect(viewsCss).toContain('.gmk-chip--d5');
    expect(viewsCss).toContain('.gmk-chip--d6');
    expect(viewsCss).toContain('.gmk-group__codes');
    expect(viewsCss).toContain('.gmk-arcade__desc');
    expect(viewsCss).toContain('.gmk-rehacom-note');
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
      'توجه', 'حافظه', 'کارکردهای اجرایی', 'دیداری‌ساختنی و فضایی', 'دیداری‌حرکتی',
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
      expect(g.ages.min).toBeLessThan(g.ages.max);
      expect(g.minutes.min).toBeLessThan(g.minutes.max);
    }
  });

  test('نگاشت kind ها: گونوگو گام انتخابی با نقش گرم‌کردن و بستهٔ شولته در بلوک اصلی', () => {
    expect(R.KIND_TIER_ROLE.gonogo).toEqual({ tier: 2, roles: ['warmup', 'main'], group: 'attention' });
    expect(R.KIND_TIER_ROLE.schulte).toEqual({ tier: 2, roles: ['main'], group: 'attention' });
    expect(R.KIND_TIER_ROLE.simon).toEqual({ tier: null, roles: ['main'], group: 'memory' });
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
    expect(gamesView).toContain("import { renderSessionMode } from './session-mode.js'");
    expect(gamesView).toContain("key: 'session'");
    expect(gamesView).toContain("label: 'حالت جلسه'");
    expect(gamesView).toContain("params.get('session')");
    expect(gamesView).toMatch(/renderSessionMode\(host, \{ childId: childId \|\| null \}\)/);
    expect(gamesView).not.toContain('SESSION_MODULE_SPEC');
    expect(gamesView).not.toMatch(/import\([^)]*session-mode/);
  });

  test('قرارداد پیش‌نویس جلسه: کلید gmk_session_draft و آیتم‌های اسلات/نوع/ارجاع', () => {
    expect(gamesView).toContain("const SESSION_DRAFT_KEY = 'gmk_session_draft'");
    expect(gamesView).toMatch(/sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(items\)\)/);
    expect(gamesView).toContain('goSession?.()');
    expect(gamesView).toContain("type: 'kind', ref: kindRefOfPkg(pkg)");
    expect(gamesView).toContain("type: 'arcade', ref: game.slug");
    expect(gamesView).toMatch(/sessionStorage\.setItem\(SESSION_DRAFT_KEY, JSON\.stringify\(draft\)\)/);
    expect(gamesView).toContain('{ slot: s.slot, type: r.type, ref: r.ref }');
  });

  test('نوار باند سنی: نشان تناسب و کم‌رنگی، بدون پنهان‌کردن کارت', () => {
    expect(gamesView).toContain('ageFitsBand');
    expect(gamesView).toContain("'gmk-agetabs'");
    expect(gamesView).toContain("'انتخاب باند سنی'");
    expect(gamesView).toContain("'سن کودک'");
    expect(gamesView).toContain("'gmk-card--agefit'");
    expect(gamesView).toContain("'gmk-card--dim'");
    expect(gamesView).toMatch(/مناسب \$\{band\.label\}/);
    expect(gamesView).toContain('بیرون از این باند');
  });

  test('پنل مسیر جلسه: سه اسلات با مدت از ردیف‌های مسیر، پرش به دسته و دکمهٔ چیدن مسیر', () => {
    expect(gamesView).toContain('pathwaySlotsOf');
    expect(gamesView).toContain('slotMinutesFa');
    expect(gamesView).toContain("class: 'gmk-path'");
    expect(gamesView).toContain('مسیر جلسهٔ پیشنهادی');
    expect(gamesView).toMatch(/href: `#gmk-cat-\$\{res\.groupId\}`/);
    expect(gamesView).toContain('gmk-path__item--norec');
    expect(gamesView).toContain('فعالیت هم‌نقش دیگری از دستهٔ');
    expect(gamesView).toContain('چیدن این مسیر در جلسه');
  });

  test('ترتیب درون‌دسته: تیر ← نقش ← تناسب باند ← وضعیت ← شناسه', () => {
    expect(gamesView).toMatch(/ترتیب ارائه در جلسه[\s\S]*کاندید خاتمه‌کنندهٔ جلسه[\s\S]*این دسته در بلوک اصلی جلسه می‌نشیند[\s\S]*function roleRankOf[\s\S]*function compareEntries[\s\S]*gmk-tier--empty[\s\S]*در صف موج بعد[\s\S]*id: `gmk-cat-\$\{g\.gid\}`[\s\S]*'gmk-group__order'/);
  });

  test('کارت‌ها: برچسب نقش و تیر، مدت فعالیت مستقل و دکمهٔ افزودن به جلسه', () => {
    expect(gamesView).toMatch(/حدود \$\{fa\(mid\)\} دقیقه[\s\S]*gmk-role \$\{ROLE_CLASS[\s\S]*gmk-tier[\s\S]*افزودن به جلسهٔ درمانی[\s\S]*icon\('clock', 12\), mins[\s\S]*icon\('plus', 14\), 'افزودن به جلسه'/);
  });

  test('حالت خالی فیلترها: راهنمای باند سنی جای متن قدیمی', () => {
    expect(gamesView).toContain('باند سنی را روی همهٔ سن‌ها برگردانید یا فیلترها را ساده‌تر کنید');
    expect(gamesView).not.toContain('جست‌وجو یا فیلترها را ساده‌تر کنید.');
  });
});

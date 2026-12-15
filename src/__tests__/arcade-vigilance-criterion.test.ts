/* موج ۱.۲۷.۱۶۷ — پنجره واکنش نگهبان توجه (دستور کارفرما): «غیر قابل بازیه، زمان واکنش بسیار کمه»
   زمان‌بندی بازی بازسازی شد: نمایش محرّک از STIM_MS ثابت ۲۵۰ میلی‌ثانیه به ستون سطوحی stim (۱۶۰۰..۹۰۰)
   و پنجره واکنش مؤثر (soa هر آزمون) از نردبان ۱۴۰۰..۱۰۰۰ به نردبان ۲۶۰۰..۱۳۰۰ رسید؛
   سخت‌ترین سطح هرگز زیر ~۱۱۰۰ نمی‌رود. قاعده SART و تمام ادعاهای پیلودِ این فایل دست‌نخورده ماندند؛
   تنها پین‌های تازه همین موج، زمان‌بندی تازه را مهار می‌کنند (بخش انتهایی فایل).
   یادداشت موج در js این بازی نمی‌نشیند چون گیت «صفر کامنت» موج ۲ آن را منع می‌کند؛
   رونوشت کامل یادداشت در سربرگ style/vigilance.css همین بازی هست. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const vigilanceJs = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/js/vigilance.js'), 'utf8');

type VigilanceMainBlock = {
  hit: number;
  commission: number;
  omission: number;
  nogo: number;
};

type VigilancePayloadInput = {
  mains: VigilanceMainBlock[];
  inhibRate: number;
  omissionRate: number;
  stars: number;
  passed: number;
  levelIndex: number;
  ageYears: number | null;
};

type VigilancePayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    vg_hits: number;
    vg_commissions: number;
    vg_omissions: number;
    vg_nogo: number;
    vg_inhib_rate: number;
    vg_omission_rate: number;
    vg_rounds: Array<{ h: number; c: number; o: number; n: number; g: number }>;
    stars: number;
    passed: number;
  };
};

type VigilanceCoreApi = {
  buildPayload: (input: VigilancePayloadInput) => VigilancePayload;
};

const loadCore = (): VigilanceCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', vigilanceJs)(box.module, undefined, undefined);
  const core = box.module.exports as VigilanceCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('VigilanceCore صادر نشد'); }
  return core;
};

const core = loadCore();

const soasOf = (src: string): number[] => (src.match(/soa: (\d+)/g) ?? []).map((m) => Number(m.match(/soa: (\d+)/)![1]));
const stimsOf = (src: string): number[] => (src.match(/stim: (\d+)/g) ?? []).map((m) => Number(m.match(/stim: (\d+)/)![1]));

const inhibOf = (block: VigilanceMainBlock): number => block.nogo > 0 ? (block.nogo - block.commission) / block.nogo : 0;

const omissionRateOf = (block: VigilanceMainBlock): number => {
  const go = block.hit + block.omission;
  return go > 0 ? block.omission / go : 0;
};

type VigilanceRule = {
  inhibRate: number;
  omissionRate: number;
  stars: number;
  passed: number;
};

const vigilanceRuleOf = (mains: VigilanceMainBlock[]): VigilanceRule => {
  let inhibAll = 0;
  let omissionAll = 0;
  let eachHigh = mains.length > 0;
  for (const block of mains) {
    const inhib = inhibOf(block);
    inhibAll += inhib;
    if (omissionRateOf(block) > omissionAll) { omissionAll = omissionRateOf(block); }
    if (inhib < 0.9) { eachHigh = false; }
  }
  inhibAll = mains.length > 0 ? inhibAll / mains.length : 0;
  const passed = inhibAll >= 0.75 && omissionAll <= 0.1 ? 1 : 0;
  let stars = 0;
  if (passed === 1 && eachHigh) {
    stars = 3;
  } else if (passed === 1 && inhibAll >= 0.85) {
    stars = 2;
  } else if (passed === 1) {
    stars = 1;
  }
  return { inhibRate: inhibAll, omissionRate: omissionAll, stars, passed };
};

describe('اتصال نگهبان توجه (vigilance-fa) به پل نتیجه arcade — هسته خالص VigilanceCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ mains: [{ hit: 35, commission: 0, omission: 0, nogo: 5 }], inhibRate: 1, omissionRate: 0, stars: 3, passed: 1, levelIndex: 1, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'stars', 'vg_commissions', 'vg_hits', 'vg_inhib_rate', 'vg_nogo', 'vg_omission_rate', 'vg_omissions', 'vg_rounds']);
    expect(payload.metrics.vg_rounds).toEqual([{ h: 35, c: 0, o: 0, n: 5, g: 0 }]);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('vigilance-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی سه‌ستاره مرحله ۶ با سه دور اصلی بی‌نقص: مهار ۱ و حذف صفر — score_raw ۳', () => {
    const mains: VigilanceMainBlock[] = [
      { hit: 35, commission: 0, omission: 0, nogo: 5 },
      { hit: 35, commission: 0, omission: 0, nogo: 5 },
      { hit: 35, commission: 0, omission: 0, nogo: 5 }
    ];
    const rule = vigilanceRuleOf(mains);
    expect(rule.stars).toBe(3);
    expect(rule.passed).toBe(1);
    const payload = core.buildPayload({
      mains,
      inhibRate: rule.inhibRate,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 6,
      ageYears: null
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'vigilance-fa',
      level_index: 6,
      end_state: 'completed',
      score_raw: 3,
      age_years: null,
      metrics: {
        vg_hits: 105,
        vg_commissions: 0,
        vg_omissions: 0,
        vg_nogo: 15,
        vg_inhib_rate: 1,
        vg_omission_rate: 0,
        vg_rounds: [{ h: 35, c: 0, o: 0, n: 5, g: 0 }, { h: 35, c: 0, o: 0, n: 5, g: 0 }, { h: 35, c: 0, o: 0, n: 5, g: 0 }],
        stars: 3,
        passed: 1
      }
    });
  });

  test('مهار ۸/۹ در هر دور بالای ۰٫۸۵ ولی زیر ۰٫۹۰ — دو ستاره با score_raw ۲', () => {
    const mains: VigilanceMainBlock[] = [
      { hit: 31, commission: 1, omission: 0, nogo: 9 },
      { hit: 31, commission: 1, omission: 0, nogo: 9 }
    ];
    const rule = vigilanceRuleOf(mains);
    expect(rule.stars).toBe(2);
    expect(rule.passed).toBe(1);
    expect(rule.inhibRate).toBe(8 / 9);
    const payload = core.buildPayload({
      mains,
      inhibRate: rule.inhibRate,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 2,
      ageYears: 8
    });
    expect(payload.score_raw).toBe(2);
    expect(payload.level_index).toBe(2);
    expect(payload.metrics).toEqual({
      vg_hits: 62,
      vg_commissions: 2,
      vg_omissions: 0,
      vg_nogo: 18,
      vg_inhib_rate: 8 / 9,
      vg_omission_rate: 0,
      vg_rounds: [{ h: 31, c: 1, o: 0, n: 9, g: 0 }, { h: 31, c: 1, o: 0, n: 9, g: 0 }],
      stars: 2,
      passed: 1
    });
  });

  test('مهار میانگین ۰٫۸ زیر آستانه ستاره دوم ولی بالای گذر — یک ستاره', () => {
    const mains: VigilanceMainBlock[] = [
      { hit: 30, commission: 2, omission: 0, nogo: 10 },
      { hit: 30, commission: 2, omission: 0, nogo: 10 }
    ];
    const rule = vigilanceRuleOf(mains);
    expect(rule.stars).toBe(1);
    expect(rule.passed).toBe(1);
    const payload = core.buildPayload({
      mains,
      inhibRate: rule.inhibRate,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: null
    });
    expect(payload.score_raw).toBe(1);
    expect(payload.metrics).toEqual({
      vg_hits: 60,
      vg_commissions: 4,
      vg_omissions: 0,
      vg_nogo: 20,
      vg_inhib_rate: 0.8,
      vg_omission_rate: 0,
      vg_rounds: [{ h: 30, c: 2, o: 0, n: 10, g: 0 }, { h: 30, c: 2, o: 0, n: 10, g: 0 }],
      stars: 1,
      passed: 1
    });
  });

  test('ناگذر: مهار ۰٫۶ زیر ۰٫۷۵ با حذف بدترین دور ۰٫۲ — صفر ستاره و passed ۰', () => {
    const mains: VigilanceMainBlock[] = [
      { hit: 27, commission: 4, omission: 3, nogo: 10 },
      { hit: 24, commission: 4, omission: 6, nogo: 10 }
    ];
    const rule = vigilanceRuleOf(mains);
    expect(rule.stars).toBe(0);
    expect(rule.passed).toBe(0);
    expect(rule.inhibRate).toBe(0.6);
    expect(rule.omissionRate).toBe(0.2);
    const payload = core.buildPayload({
      mains,
      inhibRate: rule.inhibRate,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: null
    });
    expect(payload.score_raw).toBe(0);
    expect(payload.metrics).toEqual({
      vg_hits: 51,
      vg_commissions: 8,
      vg_omissions: 9,
      vg_nogo: 20,
      vg_inhib_rate: 0.6,
      vg_omission_rate: 0.2,
      vg_rounds: [{ h: 27, c: 4, o: 3, n: 10, g: 0 }, { h: 24, c: 4, o: 6, n: 10, g: 0 }],
      stars: 0,
      passed: 0
    });
    const roundTrip = JSON.parse(JSON.stringify(payload)) as VigilancePayload;
    expect(roundTrip).toEqual(payload);
    expect(JSON.stringify(payload)).not.toContain('NaN');
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  test('بدون هیچ دور اصلی: جمع سنجه‌ها صفر و passed صفر — payload سری‌شدنی و بدون کلید گمشده', () => {
    const rule = vigilanceRuleOf([]);
    expect(rule.stars).toBe(0);
    expect(rule.passed).toBe(0);
    const payload = core.buildPayload({
      mains: [],
      inhibRate: rule.inhibRate,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: null
    });
    expect(payload.metrics).toEqual({
      vg_hits: 0,
      vg_commissions: 0,
      vg_omissions: 0,
      vg_nogo: 0,
      vg_inhib_rate: 0,
      vg_omission_rate: 0,
      vg_rounds: [],
      stars: 0,
      passed: 0
    });
    const roundTrip = JSON.parse(JSON.stringify(payload)) as VigilancePayload;
    expect(roundTrip).toEqual(payload);
    expect(JSON.stringify(payload)).not.toContain('NaN');
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  test('مرزهای دامنه اسکیمای routes.ts روی طلایی سه‌ستاره و مورد ناگذر برقرار است', () => {
    const golden = core.buildPayload({ mains: [{ hit: 35, commission: 0, omission: 0, nogo: 5 }, { hit: 35, commission: 0, omission: 0, nogo: 5 }, { hit: 35, commission: 0, omission: 0, nogo: 5 }], inhibRate: 1, omissionRate: 0, stars: 3, passed: 1, levelIndex: 6, ageYears: 10 });
    expect(golden.metrics.vg_hits).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_hits).toBeLessThanOrEqual(300);
    expect(golden.metrics.vg_commissions).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_commissions).toBeLessThanOrEqual(300);
    expect(golden.metrics.vg_omissions).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_omissions).toBeLessThanOrEqual(300);
    expect(golden.metrics.vg_nogo).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_nogo).toBeLessThanOrEqual(200);
    expect(golden.metrics.vg_inhib_rate).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_inhib_rate).toBeLessThanOrEqual(1);
    expect(golden.metrics.vg_omission_rate).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.vg_omission_rate).toBeLessThanOrEqual(1);
    expect(golden.metrics.stars).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.stars).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(3);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(6);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const failed = core.buildPayload({ mains: [{ hit: 27, commission: 4, omission: 3, nogo: 10 }, { hit: 24, commission: 4, omission: 6, nogo: 10 }], inhibRate: 0.6, omissionRate: 0.2, stars: 0, passed: 0, levelIndex: 1, ageYears: null });
    expect(failed.metrics.stars).toBe(0);
    expect(failed.metrics.passed).toBe(0);
    expect(failed.score_raw).toBe(0);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: VigilancePayloadInput = { mains: [{ hit: 33, commission: 1, omission: 1, nogo: 7 }], inhibRate: 6 / 7, omissionRate: 1 / 34, stars: 2, passed: 1, levelIndex: 4, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});

describe('موج ۱.۲۷.۱۶۷ — پین‌های پنجره واکنش نگهبان توجه (دستور کارفرما: زمان واکنش بسیار کم بود) — بازپذیر برای کودک ۷ تا ۱۰ ساله روی موبایل', () => {
  test('موج ۱.۲۸.۱۳/۱۷ — نردبان پنجره واکنش (soa هر آزمون): پایه ۲۶۰۰ در بازه توصیه‌شده ۲۲۰۰..۲۸۰۰؛ سقف قهرمان ۸۰۰ میلی‌ثانیه (پایه پنجم/ششم)؛ تنش تدریجی است', () => {
    const soas = soasOf(vigilanceJs);
    expect(soas).toEqual([2600, 2400, 2200, 1900, 1600, 1300, 1150, 1000, 900, 850, 800]);
    expect(soas[0]).toBeGreaterThanOrEqual(2200);
    expect(soas[0]).toBeLessThanOrEqual(2800);
    expect(Math.min(...soas)).toBeGreaterThanOrEqual(800);
    for (let i = 1; i < soas.length; i++) {
      expect(soas[i]).toBeLessThan(soas[i - 1]);
    }
  });

  test('نمایش محرّک سطوحی شد: STIM_MS ثابت ۲۵۰ حذف و ستون stim جای آن نشسته — نه سطح پایه ≥۱۵۰۰، پله‌های قهرمان ۱۱+/۱۲+ تنگ‌تر ولی همیشه کوتاه‌تر از پنجره همان سطح', () => {
    expect(vigilanceJs).not.toContain('STIM_MS');
    const stims = stimsOf(vigilanceJs);
    const soas = soasOf(vigilanceJs);
    expect(stims).toEqual([1600, 1500, 1400, 1200, 1050, 900, 850, 800, 750, 720, 700]);
    expect(stims[0]).toBeGreaterThanOrEqual(1500);
    expect(stims).toHaveLength(soas.length);
    for (let i = 0; i < stims.length; i++) {
      expect(stims[i]).toBeLessThan(soas[i]);
    }
    expect(vigilanceJs).toContain('later(hideCard, stimFor());');
    expect(vigilanceJs).toContain('function stimFor()');
    expect(vigilanceJs).toContain('function isiFor()');
    expect(vigilanceJs).toContain('later(finishTrial, isiFor());');
  });

  test('موج ۱.۲۸.۱۳/۱۷ — نردبان مراحل و قاعده SART دست‌نخورده ماند: یازده سطح با نردبان سنی ۴..۴..۴..۷..۷..۷..۸..۹..۱۰..۱۱..۱۲ و ستاره خواب‌آلود همان «۳»', () => {
    const minAges = (vigilanceJs.match(/minAge: (\d+)/g) ?? []).map((m) => Number(m.match(/minAge: (\d+)/)![1]));
    expect(minAges).toEqual([4, 4, 4, 7, 7, 7, 8, 9, 10, 11, 12]);
    expect((vigilanceJs.match(/title: '/g) ?? []).length).toBe(11);
    expect(vigilanceJs).toContain('NO_GO: 3');
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان نگهبان توجه (entryLevelNum)', () => {
  const entryOf = (core as VigilanceCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(4);
    expect(entryOf(8)).toBe(4);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(7);
    expect(entryOf(11)).toBe(8);
    expect(entryOf(12)).toBe(9);
    expect(entryOf(15)).toBe(11);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — فلاش سبز/قرمز و شمار خطای پایانی ----------
   حکم: «باید همون لحظه صفحه با سبز و قرمز بشه… اینکه چند بار اشتباه بزنی… آدم متوجه اشتباهش نمی‌شه».
   فلاش کل صحنه با همان عرف شولته‌ها (سبز ۱۵۰ / قرمز ۳۰۰)؛ مهار درست روی «۳» هم سبز؛
   کلیدهای پیلود vg_* و نردبان‌های soa/stim بایت‌به‌بیت دست‌نخورده. */
describe('موج بازخورد خانم زمان‌زاری — نگهبان توجه', () => {
  test('فلاش کل صحنه هم‌عرف شولته‌ها', () => {
    expect(vigilanceJs).toContain('HIT_FLASH_MS: 150');
    expect(vigilanceJs).toContain('ERR_FLASH_MS: 300');
    expect(vigilanceJs).toContain("flashStage('bad')");
    expect(vigilanceJs).toContain("flashStage('good')");
  });
  test('مهار درست روی سه هم همان لحظه سبز است', () => {
    expect(vigilanceJs).toContain("if (!trial.responded) { flashStage('good'); }");
  });
  test('پایان دور: شمار ضربه روی سه نمایش می‌یابد', () => {
    expect(vigilanceJs).toContain("endErrors: $('vg-end-errors')");
    expect(vigilanceJs).toContain('ضربه روی سه: ');
  });
  test('کلیدهای پیلود و نردبان‌ها دست‌نخورده', () => {
    expect(vigilanceJs).toContain('vg_commissions');
    expect(vigilanceJs).toContain('NO_GO: 3');
  });
});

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

describe('اتصال نگهبان توجه (vigilance-fa) به پل نتیجهٔ arcade — هستهٔ خالص VigilanceCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ mains: [{ hit: 35, commission: 0, omission: 0, nogo: 5 }], inhibRate: 1, omissionRate: 0, stars: 3, passed: 1, levelIndex: 1, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'stars', 'vg_commissions', 'vg_hits', 'vg_inhib_rate', 'vg_nogo', 'vg_omission_rate', 'vg_omissions']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('vigilance-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی سه‌ستارهٔ مرحلهٔ ۶ با سه دور اصلی بی‌نقص: مهار ۱ و حذف صفر — score_raw ۳', () => {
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
      stars: 2,
      passed: 1
    });
  });

  test('مهار میانگین ۰٫۸ زیر آستانهٔ ستارهٔ دوم ولی بالای گذر — یک ستاره', () => {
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
      stars: 0,
      passed: 0
    });
    const roundTrip = JSON.parse(JSON.stringify(payload)) as VigilancePayload;
    expect(roundTrip).toEqual(payload);
    expect(JSON.stringify(payload)).not.toContain('NaN');
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  test('مرزهای دامنهٔ اسکیمای routes.ts روی طلایی سه‌ستاره و مورد ناگذر برقرار است', () => {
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

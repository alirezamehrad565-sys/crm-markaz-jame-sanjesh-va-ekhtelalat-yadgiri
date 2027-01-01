import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { DIFF_META, SCREEN_KEYS, SPECIFIC_KEYS, TOOL_GUIDES, EVENT_KEY_ITEM_LABELS } from '../../public/assets/js/clinical-content.js';
// @ts-ignore
import { PROBE_TREND_KEYS } from '../../public/assets/js/profile/insights-cards.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const insights = read('public/assets/js/clinical-insights.js');
const sheet = read('public/assets/js/feedback-sheet.js');
const typesView = read('public/assets/js/views/case-event-types.js');

const V2_PROBE_KEYS = ['ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2'];
const V1_PROBE_KEYS = ['ce-probe-read-v1', 'ce-probe-write-v1', 'ce-probe-calc-v1'];

describe('بازنشستگی پروب نسخهٔ ۱ — کارت‌های ثبت جدید فقط نسخهٔ دوم', () => {
  it('فهرست v1 کارت‌ها، مودال اندپوینت قدیمی و مسیر POST پروب از clinical-insights حذف شده‌اند', () => {
    expect(insights.includes('PROBE_AREAS')).toBe(false);
    expect(insights.includes('openProbeModal')).toBe(false);
    expect(insights.includes('case-events/probe')).toBe(false);
    expect(insights.includes('PROBE_GRADE_OPTS')).toBe(false);
    expect(insights.includes('PROBE_SUPPORT_OPTS')).toBe(false);
  });

  it('گام مهارت‌ها فقط کارت‌های v2 را می‌سازد؛ گیت مهارت و خط درمان از کلیدهای v2 می‌خوانند', () => {
    expect(insights).toContain('PROBE_V2_AREAS.map((area) => probeV2CardOf');
    expect(insights).toContain('openProbeV2RunModal({ area: nextProbe, student, onDone: refresh })');
    expect(insights).toContain('probeTypeKeys: PROBE_V2_AREAS.map((a) => a.typeKey)');
    expect(insights).not.toContain('case-events/probe');
  });

  it('شمارش «آزمون عملکرد مرکزی» سطح‌محور است — هر حیطه با v1 یا v2 پر می‌شود', () => {
    expect(insights).toContain("'ce-probe-read-v2'");
    expect(insights).toContain('clxProbeAreasDoneOf');
    for (const pair of [['ce-probe-read-v1', 'ce-probe-read-v2'], ['ce-probe-write-v1', 'ce-probe-write-v2'], ['ce-probe-calc-v1', 'ce-probe-calc-v2']]) {
      expect(insights).toContain(`['${pair[0]}', '${pair[1]}']`);
    }
  });
});

describe('فهرست‌های کلید سمت کلاینت — کلیدهای v2 کنار v1', () => {
  it('ردیف افتراق اضطراب هر دو کلید SCARED را دارد — دکمه با نسخهٔ فعال می‌شیند', () => {
    const anxiety = DIFF_META.rows.find((r: { key: string }) => r.key === 'anxiety');
    expect(anxiety).toBeTruthy();
    expect(anxiety.formKeys).toContain('ce-scared-p-v1');
    expect(anxiety.formKeys).toContain('ce-scared-p-v2');
  });

  it('چک‌لیست‌های مشخص: SCARED و ODD نسخهٔ دوم کنار نسخهٔ یک؛ غربالگری دست‌نخورده', () => {
    expect(SPECIFIC_KEYS).toContain('ce-scared-p-v1');
    expect(SPECIFIC_KEYS).toContain('ce-scared-p-v2');
    expect(SPECIFIC_KEYS).toContain('ce-odd-criteria-v1');
    expect(SPECIFIC_KEYS).toContain('ce-odd-criteria-v2');
    expect(SCREEN_KEYS).toEqual(['sdq-parent', 'ce-sdq-t-v1']);
    for (const k of V1_PROBE_KEYS) expect(SPECIFIC_KEYS).not.toContain(k);
    for (const k of V2_PROBE_KEYS) expect(SPECIFIC_KEYS).not.toContain(k);
  });

  it('راهنمای علمی SCARED نسخهٔ ۲ با متن همان خانواده ابزار؛ راهنمای پروب نسخهٔ دوم اضافه شد؛ ODD نسخهٔ ۲ عمداً بدون راهنمای v1', () => {
    expect(TOOL_GUIDES['ce-scared-p-v2']?.items?.length).toBeGreaterThan(0);
    expect(TOOL_GUIDES['ce-scared-p-v2'].items).toEqual(TOOL_GUIDES['ce-scared-p-v1'].items);
    for (const k of V2_PROBE_KEYS) {
      expect(TOOL_GUIDES[k]?.items?.length).toBeGreaterThan(0);
      expect(TOOL_GUIDES[k].items.join(' ')).toContain('نسخهٔ دوم');
    }
    expect(TOOL_GUIDES['ce-odd-criteria-v2']).toBeUndefined();
  });
});

describe('برچسب‌های برگه بازخورد خانواده برای کلیدهای نسخهٔ دوم', () => {
  it('پنج کلید v2 و چک‌لیست ساخت‌یافته برچسب فارسی غیرخالی دارند؛ برچسب‌های v1 برای تاریخچه مانده‌اند', () => {
    for (const key of [...V2_PROBE_KEYS, 'ce-scared-p-v2', 'ce-odd-criteria-v2', 'ce-dx-structured-v1']) {
      expect(new RegExp(`'${key.replace(/-/g, '\\-')}':\\s*'[^']+'`).test(sheet)).toBe(true);
    }
    for (const key of ['ce-scared-p-v1', 'ce-odd-criteria-v1', ...V1_PROBE_KEYS]) {
      expect(new RegExp(`'${key.replace(/-/g, '\\-')}':\\s*'[^']+'`).test(sheet)).toBe(true);
    }
    expect(sheet).toContain("'ce-scared-p-v2': 'پرسش‌نامه نگرانی و ترس‌ها (نسخهٔ ۲)'");
    expect(sheet).toContain("'ce-probe-read-v2': 'آزمون کوتاه روان‌خوانی (نسخهٔ ۲)'");
  });
});

describe('گروه‌بندی کتابخانه فرم‌ها برای کلیدهای تازه (case-event-types.js)', () => {
  // @ts-ignore
  let V: typeof import('../../public/assets/js/views/case-event-types.js');

  beforeAll(async () => {
    (globalThis as Record<string, unknown>).sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    (globalThis as Record<string, unknown>).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    // @ts-ignore
    V = await import('../../public/assets/js/views/case-event-types.js');
  });
  afterAll(() => {
    delete (globalThis as Record<string, unknown>).sessionStorage;
    delete (globalThis as Record<string, unknown>).localStorage;
  });

  const t = (key: string) => ({ key, category: 'checklist', isSystem: true, audience: 'family', active: true, title: `قالب آزمون ${key}` });

  it('هر کلید تازه به دستهٔ هم‌خانوادهٔ خودش می‌نشیند — dx-structured بدون درج صریح به monitor می‌افتاد', () => {
    expect(V.formCategoryOf(t('ce-scared-p-v2'))).toBe('scales');
    expect(V.formCategoryOf(t('ce-odd-criteria-v2'))).toBe('comorbid');
    expect(V.formCategoryOf(t('ce-probe-read-v2'))).toBe('sld');
    expect(V.formCategoryOf(t('ce-probe-write-v2'))).toBe('sld');
    expect(V.formCategoryOf(t('ce-probe-calc-v2'))).toBe('sld');
    expect(V.formCategoryOf(t('ce-dx-structured-v1'))).toBe('comorbid');
    expect(V.formCategoryOf(t('ce-asd-criteria-v1'))).toBe('comorbid');
  });

  it('نقشهٔ صریح KEY_CATEGORY کلیدهای تازه را دارد — سد منبع', () => {
    expect(typesView).toContain("'ce-scared-p-v2': 'scales'");
    expect(typesView).toContain("'ce-odd-criteria-v2': 'comorbid'");
    expect(typesView).toContain("'ce-dx-structured-v1': 'comorbid'");
    for (const k of V2_PROBE_KEYS) expect(typesView).toContain(`'${k}': 'sld'`);
    expect(typesView).toContain("/^ce-(sld|probe)-/.test(key)");
  });
});

describe('خوانش تاریخی دست‌نخورده — روند و برچسب کارت جلسه', () => {
  it('PROBE_TREND_KEYS هر دو نسل v1 و v2 را می‌خواند — روند تاریخچه از کلیدهای قدیمی نمی‌افتد', () => {
    for (const k of [...V1_PROBE_KEYS, ...V2_PROBE_KEYS]) expect(PROBE_TREND_KEYS).toContain(k);
    expect(PROBE_TREND_KEYS).toHaveLength(6);
  });

  it('برچسب کارت جلسه برای پروب v2 اضافه شد و برچسب v1 سرجایش است', () => {
    expect(EVENT_KEY_ITEM_LABELS['ce-probe-read-v1']).toBe('آزمون کوتاه روان‌خوانی');
    expect(EVENT_KEY_ITEM_LABELS['ce-probe-read-v2']).toBe('آزمون کوتاه روان‌خوانی (نسخهٔ ۲)');
    expect(EVENT_KEY_ITEM_LABELS['ce-probe-write-v2']).toBe('آزمون کوتاه نوشتن (نسخهٔ ۲)');
    expect(EVENT_KEY_ITEM_LABELS['ce-probe-calc-v2']).toBe('آزمون کوتاه حساب (نسخهٔ ۲)');
  });
});

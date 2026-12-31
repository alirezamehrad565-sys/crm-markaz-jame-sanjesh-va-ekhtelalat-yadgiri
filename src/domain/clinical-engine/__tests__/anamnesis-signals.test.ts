import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ANAM_V3_EVENT_KEY,
  ANAM_V3_LABEL_KEYS,
  ANAM_V3_SIGNALS,
  anamV3ValueOf,
  anamnesisSignalsOf
} from '../anamnesis-signals';
import { anamnesisSignalsOf as inferAnamnesisSignalsOf, anamV3ValueOf as inferAnamV3ValueOf, ANAMNESIS_V2_KEY } from '../infer';
import type { EvidenceEvent } from '../types';

interface SeedField {
  key: string;
  type: string;
  options?: string[];
}

function seedFieldsOf(): SeedField[] {
  const sql = readFileSync(new URL('../../../../migrations/0060_anamnesis_v3.sql', import.meta.url), 'utf8');
  const match = sql.match(/'(\[\{"key":"sec1"[^\n]*\])',/);
  expect(match).not.toBeNull();
  return JSON.parse(match![1]) as SeedField[];
}

function anamEvent(payload: Record<string, string>, toolKey = ANAM_V3_EVENT_KEY): EvidenceEvent {
  const p: EvidenceEvent['payload'] = {};
  for (const [k, v] of Object.entries(payload)) p[k] = { value: v, label: k };
  return {
    eventId: 'a3',
    toolKey,
    typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)',
    status: 'completed',
    occurredAt: '2026-10-03T07:00:00.000Z',
    payload: p,
    analysis: null,
    bands: null,
    subscales: null
  };
}

const FULL_V3 = anamEvent({
  chief_complaint: 'خواندن و نوشتنش از اول مهر افت کرده',
  sld_read_concern: 'زیاد — نگران‌کننده',
  sld_write_concern: 'متوسط',
  sld_calc_concern: 'بدون نگرانی',
  attention_concern: 'کم',
  hyper_concern: 'متوسط',
  exam_anxiety: 'کم',
  morning_somatic: 'گاهی',
  crisis_event: 'بله — برای خود کودک',
  sensory_concern: 'کم',
  home_language: 'دوزبانه',
  decline_scope: 'بیشترِ درس‌ها افت کرده‌اند',
  absence_level: 'یک تا سه ماه',
  school_change: 'یک بار'
});

describe('شرح‌حال v3 — جدول ۱۳ سیگنال ساخت‌یافته', () => {
  it('۱۳ فیلد با کلیدهای دقیق سیید؛ همه از نوع select', () => {
    const keys = ANAM_V3_SIGNALS.map((s) => s.fieldKey);
    expect(keys).toEqual([
      'sld_read_concern',
      'sld_write_concern',
      'sld_calc_concern',
      'attention_concern',
      'hyper_concern',
      'exam_anxiety',
      'morning_somatic',
      'crisis_event',
      'sensory_concern',
      'home_language',
      'decline_scope',
      'absence_level',
      'school_change'
    ]);
    expect(new Set(keys).size).toBe(13);
    expect(ANAM_V3_LABEL_KEYS).toEqual(keys);
    const seed = seedFieldsOf();
    for (const spec of ANAM_V3_SIGNALS) {
      const field = seed.find((f) => f.key === spec.fieldKey);
      expect(field, spec.fieldKey).toBeDefined();
      expect(field!.type).toBe('select');
      expect(spec.faHead.length).toBeGreaterThan(1);
      expect(spec.sigKey).toMatch(/^anam\.[a-z_]+$/);
    }
  });

  it('دامنه‌ها مطابق سند: تحصیلی / توجه / هیجانی / حرکتی / زبان', () => {
    const domainOf = Object.fromEntries(ANAM_V3_SIGNALS.map((s) => [s.fieldKey, s.domain]));
    expect(domainOf).toEqual({
      sld_read_concern: 'academic',
      sld_write_concern: 'academic',
      sld_calc_concern: 'academic',
      attention_concern: 'attention',
      hyper_concern: 'attention',
      exam_anxiety: 'emotional',
      morning_somatic: 'emotional',
      crisis_event: 'emotional',
      sensory_concern: 'motor',
      home_language: 'language',
      decline_scope: 'academic',
      absence_level: 'academic',
      school_change: 'academic'
    });
  });

  it('هر گزینهٔ واقعی سیید عدد می‌دهد؛ گزینهٔ اول (بدون نگرانی) صفر؛ گزینهٔ خارج از قرارداد null', () => {
    const seed = seedFieldsOf();
    for (const spec of ANAM_V3_SIGNALS) {
      const options = seed.find((f) => f.key === spec.fieldKey)!.options!;
      expect(options!.length).toBeGreaterThanOrEqual(3);
      for (const opt of options!) {
        const v = anamV3ValueOf(spec.fieldKey, opt);
        expect(v, `${spec.fieldKey}: ${opt}`).not.toBeNull();
        expect(v!).toBeGreaterThanOrEqual(0);
        expect(v!).toBeLessThanOrEqual(1);
      }
      expect(anamV3ValueOf(spec.fieldKey, options![0])).toBe(0);
      expect(anamV3ValueOf(spec.fieldKey, 'گزینه آینده')).toBeNull();
      expect(anamV3ValueOf('chief_complaint', 'متن آزاد')).toBeNull();
    }
  });

  it('پین سیید: نگاشت هر ۱۳ فیلد بایت‌به‌بایت با برچسب‌های فرم', () => {
    expect(Object.fromEntries(ANAM_V3_SIGNALS.map((s) => [s.fieldKey, s.faHead]))).toEqual({
      sld_read_concern: 'خواندن',
      sld_write_concern: 'نوشتن و املا',
      sld_calc_concern: 'ریاضی',
      attention_concern: 'توجه و تمرکز',
      hyper_concern: 'بی‌قراری و تکانش',
      exam_anxiety: 'اضطراب امتحان',
      morning_somatic: 'نشانه جسمانی صبحگاهی',
      crisis_event: 'رویداد بحرانی اخیر',
      sensory_concern: 'حساسیت حسی',
      home_language: 'زبان گفت‌وگوی خانه',
      decline_scope: 'دامنه افت تحصیلی',
      absence_level: 'غیبت از مدرسه',
      school_change: 'تغییر مدرسه (سه سال اخیر)'
    });
    expect([anamV3ValueOf('decline_scope', 'افت محسوسی ندارم'), anamV3ValueOf('decline_scope', 'فقط یکی دو درس مشخص'), anamV3ValueOf('decline_scope', 'بیشترِ درس‌ها افت کرده‌اند'), anamV3ValueOf('decline_scope', 'همه درس‌ها با هم افت کرده‌اند')]).toEqual([0, 0.33, 0.67, 1]);
    expect([anamV3ValueOf('morning_somatic', 'نه'), anamV3ValueOf('morning_somatic', 'گاهی'), anamV3ValueOf('morning_somatic', 'بیشتر روزها — بدون علت پزشکی')]).toEqual([0, 0.5, 1]);
    expect([anamV3ValueOf('crisis_event', 'نه'), anamV3ValueOf('crisis_event', 'بله — برای خود کودک'), anamV3ValueOf('crisis_event', 'بله — برای خانواده'), anamV3ValueOf('crisis_event', 'نمی‌خواهم بگویم')]).toEqual([0, 1, 0.75, 0.5]);
    expect([anamV3ValueOf('home_language', 'فارسی'), anamV3ValueOf('home_language', 'دوزبانه'), anamV3ValueOf('home_language', 'غیرفارسی')]).toEqual([0, 0.5, 1]);
    expect([anamV3ValueOf('absence_level', 'ندارد'), anamV3ValueOf('absence_level', 'کمتر از یک ماه'), anamV3ValueOf('absence_level', 'یک تا سه ماه'), anamV3ValueOf('absence_level', 'بیش از سه ماه')]).toEqual([0, 0.33, 0.67, 1]);
    expect([anamV3ValueOf('school_change', 'هیچ'), anamV3ValueOf('school_change', 'یک بار'), anamV3ValueOf('school_change', 'دو بار'), anamV3ValueOf('school_change', 'سه بار یا بیشتر')]).toEqual([0, 0.33, 0.67, 1]);
    for (const k of ['sld_read_concern', 'sld_write_concern', 'sld_calc_concern', 'attention_concern', 'hyper_concern', 'exam_anxiety', 'sensory_concern']) {
      expect([anamV3ValueOf(k, 'بدون نگرانی'), anamV3ValueOf(k, 'کم'), anamV3ValueOf(k, 'متوسط'), anamV3ValueOf(k, 'زیاد — نگران‌کننده')], k).toEqual([0, 0.33, 0.67, 1]);
    }
  });
});

describe('شرح‌حال v3 — anamnesisSignalsOf', () => {
  it('v3 کامل → ۱۳ سیگنال مرتب با قرارداد ClinicalSignal (legacy T4)', () => {
    const sig = anamnesisSignalsOf(FULL_V3);
    expect(sig).toHaveLength(13);
    expect(sig.map((s) => s.key)).toEqual([...sig.map((s) => s.key)].sort());
    for (const s of sig) {
      expect(s.source).toBe('anamnesis');
      expect(s.value).toBeGreaterThanOrEqual(0);
      expect(s.value).toBeLessThanOrEqual(1);
      expect(s.fa).toContain(': ');
    }
    const byKey = Object.fromEntries(sig.map((s) => [s.key, s]));
    expect(byKey['anam.sld_read']).toMatchObject({ domain: 'academic', value: 1, fa: 'خواندن: زیاد — نگران‌کننده' });
    expect(byKey['anam.sld_write']).toMatchObject({ domain: 'academic', value: 0.67 });
    expect(byKey['anam.sld_calc']).toMatchObject({ domain: 'academic', value: 0 });
    expect(byKey['anam.attention']).toMatchObject({ domain: 'attention', value: 0.33 });
    expect(byKey['anam.hyper']).toMatchObject({ domain: 'attention', value: 0.67 });
    expect(byKey['anam.morning_somatic']).toMatchObject({ domain: 'emotional', value: 0.5 });
    expect(byKey['anam.crisis_event']).toMatchObject({ domain: 'emotional', value: 1 });
    expect(byKey['anam.sensory']).toMatchObject({ domain: 'motor', value: 0.33 });
    expect(byKey['anam.home_language']).toMatchObject({ domain: 'language', value: 0.5 });
    expect(byKey['anam.decline_scope']).toMatchObject({ domain: 'academic', value: 0.67, fa: 'دامنه افت تحصیلی: بیشترِ درس‌ها افت کرده‌اند' });
    expect(byKey['anam.absence']).toMatchObject({ domain: 'academic', value: 0.67 });
    expect(byKey['anam.school_change']).toMatchObject({ domain: 'academic', value: 0.33 });
    expect(byKey['anam.exam_anxiety']).toMatchObject({ domain: 'emotional', value: 0.33 });
  });

  it('هم‌ارز با تابع قدیمی infer.ts — خروجی و مقدارها بایت‌به‌بایت یکسان', () => {
    expect(anamnesisSignalsOf(FULL_V3)).toEqual(inferAnamnesisSignalsOf(FULL_V3));
    for (const spec of ANAM_V3_SIGNALS) {
      for (const label of ['بدون نگرانی', 'کم', 'متوسط', 'زیاد — نگران‌کننده', 'نه', 'گاهی', 'فارسی', 'هیچ', 'ندارد', 'گزینه آینده', '']) {
        expect(anamV3ValueOf(spec.fieldKey, label), `${spec.fieldKey}: ${label}`).toEqual(inferAnamV3ValueOf(spec.fieldKey, label));
      }
      expect(anamV3ValueOf(spec.fieldKey, 'constructor'), spec.fieldKey).toBeNull();
      expect(anamV3ValueOf(spec.fieldKey, 'toString'), spec.fieldKey).toBeNull();
    }
  });

  it('پرچم‌های قدیمی: decline_scope ≥ ۰٫۶۷ و morning_somatic ≥ ۰٫۵ آستانهٔ شاهد هستند', () => {
    for (const scope of ['بیشترِ درس‌ها افت کرده‌اند', 'همه درس‌ها با هم افت کرده‌اند']) {
      expect(anamV3ValueOf('decline_scope', scope)!).toBeGreaterThanOrEqual(0.67);
    }
    expect(anamV3ValueOf('decline_scope', 'فقط یکی دو درس مشخص')!).toBeLessThan(0.67);
    expect(anamV3ValueOf('morning_somatic', 'گاهی')).toBe(0.5);
    expect(anamV3ValueOf('morning_somatic', 'نه')).toBe(0);
    expect(anamV3ValueOf('morning_somatic', 'بیشتر روزها — بدون علت پزشکی')).toBe(1);
  });

  it('ورودی نامعتبر: بدون رویداد / v2 / گزینهٔ خارج از قرارداد / payload خالی → []', () => {
    expect(anamnesisSignalsOf(undefined)).toEqual([]);
    expect(anamnesisSignalsOf(anamEvent({ sld_read_concern: 'گزینه آینده', chief_complaint: 'x' }))).toEqual([]);
    expect(anamnesisSignalsOf(anamEvent({ sld_read_concern: 'کم' }, ANAMNESIS_V2_KEY))).toEqual([]);
    expect(anamnesisSignalsOf({ ...FULL_V3, payload: null })).toEqual([]);
    expect(anamnesisSignalsOf({ ...FULL_V3, payload: {} })).toEqual([]);
  });
});

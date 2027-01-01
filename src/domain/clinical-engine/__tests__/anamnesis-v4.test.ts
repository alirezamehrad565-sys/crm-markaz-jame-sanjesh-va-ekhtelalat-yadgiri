import { describe, expect, it } from 'vitest';
import { batteryDef } from '../instruments';
import { ANAMNESIS_V3_KEY, ANAMNESIS_V4_KEY } from '../infer';
import { CaseEventTypeInputSchema, validateTypeDefinition } from '@domain/case-events/pure';

const V4_FIELD_KEYS = ['onset_before_12', 'duration_months', 'school_onset', 'impairment_visible', 'multi_setting'];

describe('شرح‌حال نسخه ۴ — بلوک باتری (m173)', () => {
  const v4 = batteryDef(ANAMNESIS_V4_KEY);

  it('نسخهٔ ۴ پس از نسخهٔ ۳ — جلسهٔ مصاحبهٔ بالینی، مخاطب هر دو، بدون باند و بدون زیرمقیاس و بدون آیکون', () => {
    expect(v4).toBeTruthy();
    expect(ANAMNESIS_V4_KEY).toBe('ce-anamnesis-v4');
    expect(ANAMNESIS_V3_KEY).toBe('ce-anamnesis-v3');
    expect(v4?.category).toBe('session');
    expect(v4?.familyFillable).toBe(false);
    expect(v4?.audience).toBe('both');
    expect(v4?.icon ?? null).toBeNull();
    expect(v4?.bands ?? null).toBeNull();
    expect(v4?.subscales ?? null).toBeNull();
    expect(v4?.batteryCategory).toBe('غربگری');
    expect(v4?.title).toBe('گفت‌وگوی اول — شرح‌حال کودک (نسخه ۴)');
  });

  it('دقیقاً پنج فیلد با کلیدهای ثابت موتور و ترتیب پین‌شده', () => {
    expect(v4?.fields?.map((f) => f.key)).toEqual(V4_FIELD_KEYS);
    expect(v4?.fields?.length).toBe(5);
    expect(v4?.fields?.find((f) => f.key === 'onset_before_12')?.label).toBe('آیا نشانه‌ها پیش از ۱۲ سالگی شروع شده‌اند؟');
    expect(v4?.fields?.find((f) => f.key === 'duration_months')?.label).toBe('شمار ماه‌هایی که نشانه‌ها ادامه دارد');
    expect(v4?.fields?.find((f) => f.key === 'school_onset')?.label).toBe('آیا دشواری از سال‌های دبستان آغاز شده؟');
    expect(v4?.fields?.find((f) => f.key === 'impairment_visible')?.label).toBe('آیا این دشواری کارکرد درسی یا اجتماعی را مختل کرده؟');
    expect(v4?.fields?.find((f) => f.key === 'multi_setting')?.label).toBe('نشانه‌ها هم در خانه و هم در مدرسه دیده می‌شود؟');
  });

  it('چهار سؤال مقیاس ۰–۲ با لنگرهای پین‌شده و مدت از نوع عدد nullable', () => {
    const scaleOf = (k: string) => v4?.fields?.find((f) => f.key === k);
    for (const k of ['onset_before_12', 'school_onset', 'multi_setting']) {
      expect(scaleOf(k)?.type, k).toBe('scale');
      expect(scaleOf(k)?.scaleMax, k).toBe(2);
      expect(scaleOf(k)?.scaleLabels, k).toEqual(['نه', 'نمی‌دانم', 'بله']);
      expect(scaleOf(k)?.required, k).toBe(true);
    }
    expect(scaleOf('impairment_visible')?.type).toBe('scale');
    expect(scaleOf('impairment_visible')?.scaleLabels).toEqual(['آشکار نیست', 'کم و گاهی', 'آشکار و مکرر']);
    const duration = v4?.fields?.find((f) => f.key === 'duration_months');
    expect(duration?.type).toBe('number');
    expect(duration?.required ?? false).toBe(false);
  });

  it('از اسکیمای Zod نوع رویداد و اعتبارسنجی معنایی می‌گذرد', () => {
    expect(v4).toBeTruthy();
    const parsed = CaseEventTypeInputSchema.safeParse({
      title: v4!.title,
      category: v4!.category,
      icon: v4!.icon ?? null,
      familyFillable: v4!.familyFillable,
      fields: v4!.fields ?? [],
      bands: v4!.bands ?? null,
      subscales: v4!.subscales ?? null,
      tags: v4!.tags,
      audience: v4!.audience
    });
    expect(parsed.success, JSON.stringify(parsed.success ? [] : parsed.error?.issues)).toBe(true);
    expect(() =>
      validateTypeDefinition({
        category: v4!.category,
        fields: v4!.fields ?? [],
        bands: v4!.bands ?? null,
        familyFillable: v4!.familyFillable,
        subscales: v4!.subscales ?? null
      })
    ).not.toThrow();
  });
});

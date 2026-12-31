import { describe, it, expect } from 'vitest';
// @ts-ignore
import { wechslerFromEvent, ageYearsFromBirthDate, jalaliYearAt, __tables } from '../engine.js';

type WResult = { ok?: boolean; snapshot?: { fsiq?: number; indexScatter?: number; indices?: Record<string, { scaled?: number }> } } | null;

describe('مرزهای موتور صورت‌بندی (testing-007 — ۱.۲۷.۸۳)', () => {
  it('wechslerFromEvent — مسیر engine_output معتبر: کل پاکت ok دار برگردانده می‌شود (ورودی = خود payload)', () => {
    const payload = {
      engine_output: { value: JSON.stringify({
        ok: true,
        snapshot: { indices: { VCI: 13, PRI: 12, WMI: 10, PSI: 9 }, fsiq: 105 }
      }) }
    };
    const w = wechslerFromEvent(payload) as unknown as WResult;
    expect(w?.ok).toBe(true);
    expect(w?.snapshot?.fsiq).toBe(105);
  });

  it('wechslerFromEvent — مسیر فیلدهای دستی (payload[key].value): snapshot.fsiq', () => {
    const payload = { vci: { value: '11' }, pri: { value: '8' }, wmi: { value: '9' }, psi: { value: '12' }, fsiq: { value: '98' } };
    const w = wechslerFromEvent(payload) as unknown as WResult;
    expect(w?.snapshot?.fsiq).toBe(98);
    expect(w?.snapshot?.indexScatter).toBeGreaterThan(0);
    expect(w?.snapshot?.indices?.VCI?.scaled).toBe(11);
  });

  it('wechslerFromEvent — پراکندگی دستی وقتی فقط دو مقدار مانده باشد', () => {
    const payload = { vci: { value: '6' }, pri: { value: '15' } };
    const w = wechslerFromEvent(payload) as unknown as WResult;
    expect(w?.snapshot?.indexScatter).toBeGreaterThan(0);
  });

  it('wechslerFromEvent — همه‌null → null (بی‌کرش)', () => {
    expect(wechslerFromEvent({})).toBeNull();
    expect(wechslerFromEvent(null)).toBeNull();
  });

  it('ageYearsFromBirthDate — میلادی دقیق با مرز ماه/روز و بازه مجاز (تاریخ‌نسبی؛ ضد بمب تاریخ)', () => {
    const iso = (t: Date): string =>
      `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const now = new Date();
    // تولد دقیقاً ۸ سال پیش (همین روز) → ۸ سال؛ مرز ماه/روز: روز تولد هنوز سن را کم نمی‌کند
    expect(ageYearsFromBirthDate(iso(new Date(now.getFullYear() - 8, now.getMonth(), now.getDate())))).toBe(8);
    // تولد ۸ سال و یک روز پیش → ۸ سال (مرز گذشته)
    expect(ageYearsFromBirthDate(iso(new Date(now.getFullYear() - 8, now.getMonth(), now.getDate() - 1)))).toBe(8);
    // تولد فردا ۸ سال پیش → هنوز ۷ سال (مرز ماه/روز: هنوز نرسیده)
    expect(ageYearsFromBirthDate(iso(new Date(now.getFullYear() - 8, now.getMonth(), now.getDate() + 1)))).toBe(7);
    // تولد ۷.۵ سال پیش → ۷ سال، دور از مرز و پایدار
    expect(ageYearsFromBirthDate(iso(new Date(now.getFullYear() - 8, now.getMonth(), now.getDate() + 183)))).toBe(7);
    // تولد در آینده → خارج بازهٔ مجاز
    expect(ageYearsFromBirthDate(iso(new Date(now.getFullYear() + 3, now.getMonth(), now.getDate())))).toBeUndefined();
    expect(ageYearsFromBirthDate('نامعتبر')).toBeUndefined();
  });

  it('ageYearsFromBirthDate — جلالی با تخمین سال', () => {
    const y = ageYearsFromBirthDate('1397/05/10');
    expect(y).toBeGreaterThanOrEqual(8);
    expect(y).toBeLessThanOrEqual(9);
    expect(ageYearsFromBirthDate('1400/01/01')).toBeGreaterThanOrEqual(5);
  });

  it('پین مرزی بمب سنی جلالی — سال جلالیِ امروز از تبدیل درست می‌آید (رفع شرط هاردکد gy<=2026)', () => {
    expect(jalaliYearAt(new Date('2026-12-12T12:00:00Z'))).toBe(1405);
    expect(jalaliYearAt(new Date('2027-01-01T12:00:00Z'))).toBe(1405);
    expect(jalaliYearAt(new Date('2027-03-20T12:00:00Z'))).toBe(1405);
    expect(jalaliYearAt(new Date('2027-03-21T12:00:00Z'))).toBe(1406);
  });

  it('جدول‌های آستانه از __tables — تک‌منبعِ level/اجماع/سقف نمره', () => {
    const tables = (__tables ?? {}) as Record<string, unknown>;
    expect(JSON.stringify(tables)).toContain('border');
  });
});

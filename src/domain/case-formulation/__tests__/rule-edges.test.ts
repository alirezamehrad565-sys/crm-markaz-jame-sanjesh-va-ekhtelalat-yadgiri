import { describe, it, expect, vi } from 'vitest';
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

  it('ageYearsFromBirthDate — میلادی دقیق با مرز ماه/روز و بازه مجاز (زمان سیستم پین‌شده)', () => {
    vi.useFakeTimers({ now: new Date('2026-09-01T12:00:00') });
    try {
    expect(ageYearsFromBirthDate('2018-06-15')).toBe(8);
    expect(ageYearsFromBirthDate('2018-05-20')).toBe(8);
    expect(ageYearsFromBirthDate('2018-12-31')).toBe(7);
    expect(ageYearsFromBirthDate('2025-01-01')).toBe(1);
    expect(ageYearsFromBirthDate('2030-01-01')).toBeUndefined();
    expect(ageYearsFromBirthDate('نامعتبر')).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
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

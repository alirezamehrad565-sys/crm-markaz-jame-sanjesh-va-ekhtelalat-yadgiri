import { describe, it, expect } from 'vitest';
// @ts-ignore
import { normalizePhoneValue, pickActiveLinkCode, relationLabel, TIMELINE_PHASE_META, arcadeRowLineFa } from '../../public/assets/js/views/student-profile.js';

describe('منطق خالص پروندهٔ دانش‌آموز (student-profile.js — behavioral)', () => {
  it('normalizePhoneValue — ارقام فارسی/عربی به لاتین، حذف هر جداکننده، حفظ + بین‌المللی', () => {
    expect(normalizePhoneValue('۰۹۱۲-۳۴۵ ۶۷۸۹')).toBe('09123456789');
    expect(normalizePhoneValue('+98 912 345 6789')).toBe('+989123456789');
    expect(normalizePhoneValue('tel: ۰۹۱۲/۳۴۵۶۷۸۹')).toBe('09123456789');
    expect(normalizePhoneValue('')).toBe('');
    expect(normalizePhoneValue(null)).toBe('');
    expect(normalizePhoneValue(undefined)).toBe('');
  });

  it('pickActiveLinkCode — اولویت قراردادی: pending > linked > نخستین > null', () => {
    const mk = (code: string, status: string) => ({ code, status });
    expect(pickActiveLinkCode([mk('L', 'linked'), mk('P', 'pending')])).toBe('P');
    expect(pickActiveLinkCode([mk('L1', 'linked'), mk('L2', 'linked')])).toBe('L1');
    expect(pickActiveLinkCode([mk('R', 'revoked'), mk('X', 'expired')])).toBe('R');
    expect(pickActiveLinkCode([])).toBeNull();
  });

  it('relationLabel — نگاشت فارسی + fallback هویت‌ساز', () => {
    expect(relationLabel('father')).toBe('پدر');
    expect(relationLabel('mother')).toBe('مادر');
    expect(relationLabel('other')).toBe('سایر');
    expect(relationLabel('guardian')).toBe('guardian');
    expect(relationLabel(undefined)).toBe('—');
  });

  it('TIMELINE_PHASE_META — پنج فاز قراردادی خط زمانی با برچسب فارسی (۱.۲۷.۱۲۱: بدون «پراکنده»)', () => {
    const phases = Object.keys(TIMELINE_PHASE_META);
    expect(phases).toEqual(['screening', 'assessment', 'plan', 'treatment', 'review']);
    for (const p of phases) {
      expect(TIMELINE_PHASE_META[p as keyof typeof TIMELINE_PHASE_META].label.length).toBeGreaterThan(0);
      expect(TIMELINE_PHASE_META[p as keyof typeof TIMELINE_PHASE_META].icon.length).toBeGreaterThan(0);
    }
    expect(TIMELINE_PHASE_META.treatment.label).toBe('دورهٔ درمان');
  });
});

describe('خط نتیجهٔ arcade در پروفایل دانش‌آموز (arcadeRowLineFa — ADADKHANEH-SERVER-CONTRACT بند ۴)', () => {
  const rowOf = (metricsJson: string, endState = 'completed') => ({
    created_at: '2026-12-05T08:30:00Z',
    end_state: endState,
    metrics_json: metricsJson
  });

  it('پایان موفق عددخانه: تاریخ · عنوان · کاشی · حرکت — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ best_tile: 64, moves_count: 312, stars: 2, passed: 1 })), 'عددخانه');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · عددخانه · کاشی ۶۴ · ۳۱۲ حرکت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('ناتمام عددخانه: همان خط بازی‌ناخنژاد «عنوان — ناتمام»', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ best_tile: 8, moves_count: 3 }), 'abandoned'), 'عددخانه');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · عددخانه — ناتمام');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('ترمز دست‌نخورده: تاریخ · عنوان · زمان ایست · نرخ ایست — ستاره همچنان نمی‌آید', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    })), 'ترمز');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · ترمز · زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد');
    expect(line).not.toContain('ستاره');
  });

  it('پایان موفق برج: تاریخ · عنوان · سطح · حرکت — بدون ستاره و بدون رقم لاتین (TOWER-SERVER-CONTRACT مورد ۱۰)', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ moves_total: 14, perfect_problems: 2, levels_done: 3, stars: 2, passed: 1 })), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی · ۳ سطح · ۱۴ حرکت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('ناتمام برج: همان خط بازی‌ناخنژاد «تاریخ · عنوان — ناتمام»', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ moves_total: 9, levels_done: 2, stars: 2 }), 'abandoned'), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی — ناتمام');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('برج تخریب‌شدهٔ پروفایل: بدون levels_done و moves_total خط کوتاه تاریخ · عنوان می‌ماند', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ stars: 2, passed: 1 })), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴ · برج برنامه‌ریزی');
    expect(line).not.toContain('ستاره');
  });
});

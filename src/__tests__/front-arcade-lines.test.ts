import { describe, it, expect } from 'vitest';
// @ts-ignore
import { arcadeLineOf } from '../../public/assets/js/arcade-lines.js';
// @ts-ignore
import { arcadeResultLineOf } from '../../public/assets/js/views/session-mode.js';
// @ts-ignore
import { arcadeRowLineFa } from '../../public/assets/js/views/student-profile.js';

type Line = { kind: string; parts: string[] };
const lineOf = arcadeLineOf as (endState: unknown, metricsRaw: unknown) => Line;
const sessLineOf = arcadeResultLineOf as (title: string, r: unknown) => string | null;
const profileLineOf = arcadeRowLineFa as (row: unknown, title: string) => string;

const STOP_METRICS = { ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, stars: 2, passed: 1 };

describe('تابع خالص مشترک خط نتیجهٔ فعالیت مستقل (arcade-lines.js — منبع یگانه دو نما)', () => {
  it('رده‌بندی سه‌گانه: ناتمام / بی‌نتیجه / پایان موفق', () => {
    expect(lineOf('abandoned', JSON.stringify(STOP_METRICS))).toEqual({ kind: 'abandoned', parts: [] });
    expect(lineOf('completed', null)).toEqual({ kind: 'idle', parts: [] });
    expect(lineOf('completed', 'not-json')).toEqual({ kind: 'idle', parts: [] });
    expect(lineOf(undefined, JSON.stringify(STOP_METRICS))).toEqual({ kind: 'idle', parts: [] });
    const done = lineOf('completed', JSON.stringify(STOP_METRICS));
    expect(done.kind).toBe('done');
    expect(done.parts).toEqual(['زمان ایست ۱۸۷ میلی‌ثانیه', 'نرخ ایست ۷۳ درصد']);
  });

  it('metrics هم رشتهٔ JSON و هم شیء آماده می‌پذیرد — خروجی یکسان', () => {
    expect(lineOf('completed', JSON.stringify({ tg_levels_done: 4, tg_pieces_total: 12, tg_pieces_placed: 12 })))
      .toEqual(lineOf('completed', { tg_levels_done: 4, tg_pieces_total: 12, tg_pieces_placed: 12 }));
  });

  it('قطعهٔ ستاره در خروجی مشترک نیست — نمایش ستاره تنها در خلاصهٔ جلسه افزوده می‌شود', () => {
    const done = lineOf('completed', JSON.stringify({ moves_total: 14, levels_done: 3, stars: 2, passed: 1 }));
    expect(done.parts.join(' · ')).toBe('۳ سطح · ۱۴ حرکت');
    expect(done.parts.join(' ')).not.toContain('ستاره');
  });

  it('هم‌دو نمای مصرف‌کننده از یک معیار، قطعه‌های یکسان می‌سازند — فقط چیدمان پیشوند/عنوان فرق دارد', () => {
    const metrics = JSON.stringify(STOP_METRICS);
    const parts = lineOf('completed', metrics).parts;
    const sess = sessLineOf('ترمز', { result: { end_state: 'completed', metrics_json: metrics } });
    expect(sess).toBe(`ترمز — ${parts.join(' · ')} · ستاره‌ها ۲ از ۳`);
    const row = { created_at: '2026-12-05T08:30:00Z', end_state: 'completed', metrics_json: metrics };
    const prof = profileLineOf(row, 'ترمز');
    expect(prof.endsWith(parts.join(' · '))).toBe(true);
    expect(prof.startsWith('۱۴۰۵/۰۹/۱۴ · ترمز · ')).toBe(true);
    expect(prof).not.toContain('ستاره');
  });

  it('ارقام فارسی در همهٔ قطعه‌ها — بدون رقم لاتین', () => {
    const done = lineOf('completed', JSON.stringify({ srt_median_ms: 876, srt_omission_rate: 0.04, sd_detail: 'خلاصهٔ وندور', sd_level: 3 }));
    for (const p of done.parts) {
      expect(p).toMatch(/[۰-۹]/);
      expect(p).not.toMatch(/[0-9]/);
    }
  });
});

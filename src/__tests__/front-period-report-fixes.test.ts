import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore — ماژول مرورگری بدون تعریف تایپ (الگوی front-arcade-lines.test.ts)
import { arcadeRowsInPeriod } from '../../public/assets/js/arcade-report.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

type Row = { game_slug: string; created_at: string; end_state: string; metrics_json: string; score_raw?: number | null };

function row(created_at: string, over: Partial<Row> = {}): Row {
  return { game_slug: 'alertness-fa', created_at, end_state: 'completed', metrics_json: JSON.stringify({ srt_median_ms: 820, srt_omission_rate: 0.08 }), score_raw: null, ...over };
}

describe('arcadeRowsInPeriod — تمرین‌های مستقل در بازه گزارش دوره', () => {
  const rows = [
    row('2026-01-08 10:00:00'),
    row('2026-01-04 20:30:00'), // ساعت تهران → روز ۰۵ ژانویه
    row('2026-01-03 10:00:00', { end_state: 'abandoned', metrics_json: '' }),
    row('نه-تاریخ', { metrics_json: '' })
  ];

  it('بازه بسته — فقط ردیف‌های داخل بازه با مرزهای داخل‌شونده؛ خروجی تازه‌به‌کهن', () => {
    const out = arcadeRowsInPeriod(rows, { from: '2026-01-05', to: '2026-01-10' }) as Row[];
    expect(out.map((r) => r.created_at)).toEqual(['2026-01-08 10:00:00', '2026-01-04 20:30:00']);
  });

  it('بازه باز (کل دوره) — همه ردیف‌ها؛ ردیف بی‌تاریخ حذف می‌شود', () => {
    const out = arcadeRowsInPeriod(rows, {}) as Row[];
    expect(out.map((r) => r.created_at)).toEqual(['2026-01-08 10:00:00', '2026-01-04 20:30:00', '2026-01-03 10:00:00']);
    expect(arcadeRowsInPeriod(rows, null)).toEqual(arcadeRowsInPeriod(rows, {}));
  });

  it('ورودی خراب — آرایه نیست یا تهی است → خروجی تهی؛ روز مرز دقیقاً داخل می‌ماند', () => {
    expect(arcadeRowsInPeriod(null, {})).toEqual([]);
    expect(arcadeRowsInPeriod('nope', {})).toEqual([]);
    expect(arcadeRowsInPeriod([row('2026-01-05 00:00:00')], { from: '2026-01-05', to: '2026-01-05' }).length).toBe(1);
    expect(arcadeRowsInPeriod([row('2026-01-06 00:00:00')], { from: '2026-01-05', to: '2026-01-05' })).toEqual([]);
  });
});

describe('پین منبع — گزارش دوره، سنجه با عنوان فارسی و تمرین‌های مسیر (موج ۶)', () => {
  const view = read('public/assets/js/views/progress-report.js');
  const clx = read('public/assets/js/clinical-insights.js');

  it('گزارش دوره کارت اختیاری «تمرین‌های مستقل دوره» را از نقطه خواندن arcade-results می‌سازد — شکست فراخوانی کارت را حذف می‌کند', () => {
    expect(view).toContain("import { arcadeRowsInPeriod, arcadeSlugNameFa } from '../arcade-report.js';");
    expect(view).toContain("import { arcadeLineOf } from '../arcade-lines.js';");
    expect(view).toContain('`/api/games/children/${encodeURIComponent(id)}/arcade-results`');
    expect(view).toMatch(/catch \{\s*standaloneArcadeRows = \[\];\s*\}/);
    expect(view).toContain("'تمرین‌های مستقل دوره'");
    expect(view).toContain('buildStandaloneArcadeCard(standaloneArcadeRows)');
    expect(view).toContain('const standaloneCard = buildStandaloneArcadeCard(standaloneArcadeRows);\n  if (standaloneCard) parts.push(standaloneCard);');
  });

  it('سنجه پایش با عنوان فارسی چاپ می‌شود — شناسه خام فقط fallback؛ شکل عبارت «سنجه «…»» حفظ است', () => {
    expect(view).toContain('m.metricTitle ?? m.metric');
    expect(view).not.toContain('سنجه «${m.metric}»');
    expect(view).toMatch(/سنجه «\$\{m\.metricTitle \?\? m\.metric\}» با/);
  });

  it('قواعد اطلاع‌رسانی زنجیره — عنوان تمرین‌ها جای شمارنده خام؛ فال‌بک شمارنده برای payload کهنه حفظ شده', () => {
    expect(clx).toContain('p.exerciseTitles');
    expect(clx).toMatch(/exTitles\.slice\(0, 3\)/);
    expect(clx).toMatch(/تمرین دیگر/);
    expect(clx.split('تمرین روی مسیر ثبت است').length - 1).toBe(1);
  });
});

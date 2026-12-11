import { describe, it, expect } from 'vitest';
import {
  buildProgressReport,
  LIVE_GROUP_ORDER,
  PRIMARY_METRIC,
  PROGRESS_FLAG_MESSAGES_FA,
  PROGRESS_VERSION,
  SLUG_GROUP,
  primaryMetricOf,
  type ProgressRow
} from '../progress';

const NOW = '2026-01-20T12:00:00.000Z';

function row(slug: string, at: string, opts: Partial<ProgressRow> = {}): ProgressRow {
  return {
    game_slug: slug,
    end_state: 'completed',
    duration_ms: 120_000,
    score_raw: null,
    metrics_json: {},
    created_at: at,
    ...opts
  };
}

describe('گزارش پیشرفت — پرونده خالی', () => {
  it('صفر اجرا: totals صفر، پرچم no_history با پیام دقیق، gap تهی، by_domain پوشش کامل گروه‌های زنده', () => {
    const report = buildProgressReport([], { now: NOW });
    expect(report.version).toBe(PROGRESS_VERSION);
    expect(report.weeks).toBe(12);
    expect(report.totals).toEqual({
      runs: 0,
      completed: 0,
      abandoned: 0,
      abandoned_rate_pct: 0,
      minutes_total: 0,
      first_run_at: null,
      last_run_at: null,
      gap_days_since_last: null,
      runs_per_week_avg: 0
    });
    expect(report.games).toEqual([]);
    expect(report.flags).toEqual([{ kind: 'no_history', message_fa: PROGRESS_FLAG_MESSAGES_FA.no_history }]);
    expect(report.by_domain.map((d) => d.group)).toEqual([...LIVE_GROUP_ORDER]);
    expect(report.by_domain.every((d) => d.runs === 0 && d.minutes_total === 0 && d.last_run_at === null)).toBe(true);
  });

  it('پارامتر weeks با گیره ۱..۲۶ حفاظت می‌شود', () => {
    expect(buildProgressReport([], { weeks: 40, now: NOW }).weeks).toBe(26);
    expect(buildProgressReport([], { weeks: 0, now: NOW }).weeks).toBe(1);
    expect(buildProgressReport([], { weeks: Number.NaN, now: NOW }).weeks).toBe(12);
  });
});

describe('گزارش پیشرفت — حساب پنجره و دوز', () => {
  it('totals روی پنجره ۱۲ هفته: نرخ گردشده، دقیقه گردشده، میانگین هفتگی یک‌اعشار، gap از آخرین اجرای مطلق', () => {
    const rows = [
      row('alertness-fa', '2025-12-30T10:00:00.000Z', { duration_ms: 1_800_000, metrics_json: { srt_median_ms: 900 } }),
      row('alertness-fa', '2026-01-18 09:30:00', { end_state: 'abandoned', duration_ms: 900_000, metrics_json: { srt_median_ms: 820 } })
    ];
    const report = buildProgressReport(rows, { weeks: 12, now: NOW });
    expect(report.totals.runs).toBe(2);
    expect(report.totals.completed).toBe(1);
    expect(report.totals.abandoned).toBe(1);
    expect(report.totals.abandoned_rate_pct).toBe(50);
    expect(report.totals.minutes_total).toBe(45);
    expect(report.totals.first_run_at).toBe('2025-12-30T10:00:00.000Z');
    expect(report.totals.last_run_at).toBe('2026-01-18 09:30:00');
    expect(report.totals.gap_days_since_last).toBe(2);
    expect(report.totals.runs_per_week_avg).toBe(0.2);
  });

  it('گرد کردن دقیقه و نرخ: ۳٫۵ دقیقه → ۴ و ۱ از ۳ ناتمام → ۳۳٪', () => {
    const rows = [
      row('sd-glance-fa', '2026-01-19T10:00:00.000Z', { duration_ms: 90_000, score_raw: 10, end_state: 'abandoned' }),
      row('sd-glance-fa', '2026-01-19T11:00:00.000Z', { duration_ms: 60_000, score_raw: 20 }),
      row('sd-glance-fa', '2026-01-19T12:00:00.000Z', { duration_ms: 60_000, score_raw: 30 })
    ];
    const report = buildProgressReport(rows, { now: NOW });
    expect(report.totals.minutes_total).toBe(4);
    expect(report.totals.abandoned_rate_pct).toBe(33);
    expect(report.totals.runs_per_week_avg).toBe(0.3);
  });

  it('اجرای بیرون از پنجره از totals/by_domain بیرون می‌افتد ولی در games و last_run_at می‌ماند', () => {
    const rows = [
      row('trail-fa', '2025-06-01T10:00:00.000Z', { duration_ms: 300_000, metrics_json: { tr_wrong_taps: 2 } }),
      row('trail-fa', '2026-01-18T10:00:00.000Z', { duration_ms: 120_000, metrics_json: { tr_wrong_taps: 3 } })
    ];
    const report = buildProgressReport(rows, { weeks: 12, now: NOW });
    expect(report.totals.runs).toBe(1);
    expect(report.totals.minutes_total).toBe(2);
    expect(report.totals.last_run_at).toBe('2026-01-18T10:00:00.000Z');
    const game = report.games.find((g) => g.slug === 'trail-fa')!;
    expect(game.runs).toBe(2);
    expect(game.series).toHaveLength(2);
    const domain = report.by_domain.find((d) => d.group === 'executive')!;
    expect(domain.runs).toBe(1);
    expect(domain.minutes_total).toBe(2);
  });
});

describe('گزارش پیشرفت — سنجه اصلی و جهت', () => {
  it('کمتر-بهتر (alertness): value_best = کمینه، value_last = آخرین', () => {
    const rows = [
      row('alertness-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { srt_median_ms: 900 } }),
      row('alertness-fa', '2026-01-14T10:00:00.000Z', { metrics_json: { srt_median_ms: 820 } }),
      row('alertness-fa', '2026-01-18T10:00:00.000Z', { metrics_json: { srt_median_ms: 950 } })
    ];
    const game = buildProgressReport(rows, { now: NOW }).games[0];
    expect(game.primary).toEqual({ key: 'srt_median_ms', value_last: 950, value_best: 820, direction: 'lower' });
  });

  it('بیشتر-بهتر (حافظه مکان): value_best = بیشینه؛ level_index از nb_n_level درمی‌آید', () => {
    const rows = [
      row('spatial-nback-fa', '2026-01-12T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.6, nb_n_level: 1 } }),
      row('spatial-nback-fa', '2026-01-16T10:00:00.000Z', { metrics_json: { nb_accuracy: 0.4, nb_n_level: 1 } })
    ];
    const game = buildProgressReport(rows, { now: NOW }).games[0];
    expect(game.primary).toEqual({ key: 'nb_accuracy', value_last: 0.4, value_best: 0.6, direction: 'higher' });
    expect(game.series.map((p) => p.level_index)).toEqual([1, 1]);
  });

  it('sd: سنجه اصلی score_raw از ستون خوانده می‌شود؛ sd_level به level_index می‌رود', () => {
    const r = row('sd-digits-fa', '2026-01-15T10:00:00.000Z', { score_raw: 120, metrics_json: { sd_level: 3 } });
    const game = buildProgressReport([r], { now: NOW }).games[0];
    expect(game.primary).toEqual({ key: 'score_raw', value_last: 120, value_best: 120, direction: 'higher' });
    expect(game.series[0].level_index).toBe(3);
  });

  it('اسلاگ میراث خارج از کاتالوگ: پیش‌فرض score_raw/higher و گروه legacy', () => {
    expect(SLUG_GROUP['memory-match-fa']).toBeUndefined();
    expect(primaryMetricOf('memory-match-fa')).toEqual({ key: 'score_raw', direction: 'higher' });
    expect(PRIMARY_METRIC['memory-match-fa']).toBeUndefined();
    const r = row('memory-match-fa', '2026-01-15T10:00:00.000Z', { score_raw: 5 });
    const report = buildProgressReport([r], { now: NOW });
    const game = report.games[0];
    expect(game.primary).toEqual({ key: 'score_raw', value_last: 5, value_best: 5, direction: 'higher' });
    const legacy = report.by_domain[report.by_domain.length - 1];
    expect(legacy).toEqual({ group: 'legacy', runs: 1, minutes_total: 2, last_run_at: r.created_at });
    expect(report.by_domain.slice(0, -1).map((d) => d.group)).toEqual([...LIVE_GROUP_ORDER]);
  });
});

describe('گزارش پیشرفت — پرچم‌ها و ترتیب', () => {
  it('long_gap: ≥۳ اجرا و ≥۱۴ روز از آخرین تمرین با پیام دقیق', () => {
    const rows = [
      row('alertness-fa', '2025-11-01T10:00:00.000Z'),
      row('alertness-fa', '2025-11-03T10:00:00.000Z'),
      row('alertness-fa', '2025-11-05T10:00:00.000Z')
    ];
    const report = buildProgressReport(rows, { now: NOW });
    expect(report.flags).toContainEqual({ kind: 'long_gap', message_fa: '۲ هفته از آخرین تمرین گذشته است' });
  });

  it('long_gap در ۱۳ روز یا با دو اجرا نمی‌گیرد', () => {
    const rows13 = [
      row('alertness-fa', '2026-01-05T10:00:00.000Z'),
      row('alertness-fa', '2026-01-06T10:00:00.000Z'),
      row('alertness-fa', '2026-01-07T10:00:00.000Z')
    ];
    expect(buildProgressReport(rows13, { now: NOW }).flags).toEqual([]);
    const rows2 = [
      row('alertness-fa', '2025-12-01T10:00:00.000Z'),
      row('alertness-fa', '2025-12-02T10:00:00.000Z')
    ];
    expect(buildProgressReport(rows2, { now: NOW }).flags).toEqual([]);
  });

  it('abandoned_streak: دو اجرای آخر ناتمام با پیام دقیق؛ اجرای کامل در انتها پرچم را می‌شکند', () => {
    const streak = [
      row('sd-glance-fa', '2026-01-04T10:00:00.000Z', { score_raw: 8 }),
      row('trail-fa', '2026-01-10T10:00:00.000Z', { end_state: 'abandoned' }),
      row('trail-fa', '2026-01-12T10:00:00.000Z', { end_state: 'abandoned' })
    ];
    expect(buildProgressReport(streak, { now: NOW }).flags).toEqual([
      { kind: 'abandoned_streak', message_fa: 'دو اجرای آخر ناتمام مانده‌اند' }
    ]);
    const broken = [...streak, row('sd-glance-fa', '2026-01-16T10:00:00.000Z', { score_raw: 9 })];
    expect(buildProgressReport(broken, { now: NOW }).flags).toEqual([]);
  });

  it('سری هر بازی صعودی زمانی است حتی اگر ورودی به‌هم‌ریخته باشد؛ games بر last_played_at نزولی', () => {
    const rows = [
      row('alertness-fa', '2026-01-18T10:00:00.000Z', { metrics_json: { srt_median_ms: 800 } }),
      row('trail-fa', '2026-01-10T10:00:00.000Z', { metrics_json: { tr_wrong_taps: 1 } }),
      row('alertness-fa', '2026-01-12T10:00:00.000Z', { metrics_json: { srt_median_ms: 900 } }),
      row('trail-fa', '2026-01-14T10:00:00.000Z', { metrics_json: { tr_wrong_taps: 2 } })
    ];
    const report = buildProgressReport(rows, { now: NOW });
    const alertness = report.games.find((g) => g.slug === 'alertness-fa')!;
    expect(alertness.series.map((p) => p.at)).toEqual(['2026-01-12T10:00:00.000Z', '2026-01-18T10:00:00.000Z']);
    expect(alertness.last_played_at).toBe('2026-01-18T10:00:00.000Z');
    expect(alertness.gap_days).toBe(2);
    expect(report.games.map((g) => g.slug)).toEqual(['alertness-fa', 'trail-fa']);
  });

  it('metrics_json رشته‌ای و خراب: بدون استثنا به {} می‌رسد', () => {
    const rows = [
      /* موج ۱.۲۷.۱۷۶ — ترمز بازنشسته شد؛ سنجه خراب روی «مسیر پیوند» زنده آزموده می‌شود */
      row('trail-fa', '2026-01-15T10:00:00.000Z', { metrics_json: '{"tr_wrong_taps":3}' }),
      row('trail-fa', '2026-01-16T10:00:00.000Z', { metrics_json: 'نه-جی‌سون' })
    ];
    const game = buildProgressReport(rows, { now: NOW }).games[0];
    expect(game.series[0].metrics).toEqual({ tr_wrong_taps: 3 });
    expect(game.series[1].metrics).toEqual({});
    expect(game.primary).toEqual({ key: 'tr_wrong_taps', value_last: 3, value_best: 3, direction: 'lower' });
  });
});

describe('گزارش پیشرفت — قرارداد payload §۴', () => {
  it('کلیدهای بالاتیک و تو در تو دقیقاً طبق قرارداد', () => {
    const report = buildProgressReport([
      row('pursuit-rotor-fa', '2026-01-17T10:00:00.000Z', { metrics_json: { pr_on_target_mean: 78.5 } })
    ], { weeks: 8, now: NOW });
    /* موج موتور تحلیل — کلید افزودهٔ analysis به قرارداد §۴ اضافه شد (فقط-افزودنی) */
    expect(Object.keys(report).sort()).toEqual(['analysis', 'by_domain', 'flags', 'games', 'totals', 'version', 'weeks']);
    const analysis = report.analysis[0];
    expect(analysis.slug).toBe('pursuit-rotor-fa');
    expect(Object.keys(analysis).sort()).toEqual([
      'abandoned', 'completed', 'engine_version', 'has_detail', 'headline_fa', 'lines_fa', 'runs', 'signals',
      'slug', 'status_fa', 'status_kind', 'summary_fa'
    ]);
    expect(Object.keys(report.totals).sort()).toEqual([
      'abandoned', 'abandoned_rate_pct', 'first_run_at', 'gap_days_since_last', 'last_run_at', 'minutes_total', 'runs', 'runs_per_week_avg', 'completed'
    ].sort());
    const game = report.games[0];
    expect(Object.keys(game).sort()).toEqual(['abandoned', 'completed', 'gap_days', 'last_played_at', 'primary', 'runs', 'series', 'slug']);
    expect(Object.keys(game.series[0]).sort()).toEqual(['at', 'duration_ms', 'end_state', 'level_index', 'metrics', 'score_raw']);
    expect(Object.keys(game.primary).sort()).toEqual(['direction', 'key', 'value_best', 'value_last']);
    expect(Object.keys(report.by_domain[0]).sort()).toEqual(['group', 'last_run_at', 'minutes_total', 'runs']);
    expect(report.flags).toEqual([]);
  });
});

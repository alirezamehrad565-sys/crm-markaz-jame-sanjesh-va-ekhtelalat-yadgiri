import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  reportToCsv, arcadePerSlugSummary, arcadeTrendOf, arcadeHtmlSection, arcadeSlugNameFa, arcadeLastMetricFa,
  arcadeTrendFa, arcadeTrendValueFa, ARCADE_CSV_HEADER, ARCADE_TREND_METRICS, CALIBRATION_CSV_HEADER, calibrationOf,
  type ChildGameReport, type ArcadeTrend
} from '../domain/games/report';
import { TERM_FA } from '../domain/games/glossary';
import { SESSION_ARCADE_GAMES } from '../domain/games/types';
import { createTestApp, Api, asRole, createStudent } from '../test/harness';

// @ts-ignore — ماژول مرورگری بدون تعریف تایپ، الگوی front-arcade-lines.test.ts
import { arcadeSlugNameFa as feNameOf, arcadePerSlugSummary as feSummary, arcadeTrendOf as feTrend, arcadeTrendFa as feTrendFa, arcadeTrendValueFa as feTrendValueFa, arcadeTrendDirOf as feTrendDirOf, ARCADE_TREND_METRICS as feTrendMetrics, arcadeTrendMetricLabelFa as feTrendLabelOf } from '../../public/assets/js/arcade-report.js';

const ROOT = join(import.meta.dirname, '../..');

/* ---------- ابزار فیکسچر ---------- */

type ArcadeRow = import('../domain/games/types').ArcadeResultRow;

function row(
  slug: string,
  createdAt: string,
  endState: 'completed' | 'abandoned',
  metrics: unknown,
  overrides: Partial<ArcadeRow> = {}
): ArcadeRow {
  return {
    id: `r-${slug}-${createdAt}`,
    group_id: 'g',
    child_id: 'c',
    game_slug: slug,
    activity_index: 0,
    end_state: endState,
    duration_ms: 120000,
    score_raw: null,
    age_years: 8,
    /* ردیف abandoned پل حداقلی metrics خالی می‌فرستد؛ ردیف idle با metrics_json خالی ساخته می‌شود */
    metrics_json: endState === 'completed' ? JSON.stringify(metrics) : '',
    metrics_version: '1',
    updated_at: createdAt,
    created_at: createdAt,
    ...overrides
  };
}

function mixedRows(): ArcadeRow[] {
  return [
    /* ترتیب ورودی عین پاسخ endpoint است: created_at نزولی — تابع خالص باید خودش مرتب کند */
    row('alertness-fa', '2020-01-05 10:00:00', 'completed', { srt_median_ms: 800, srt_trials: 30 }),
    row('alertness-fa', '2020-01-04 10:00:00', 'abandoned', {}),
    row('spatial-nback-fa', '2020-02-02 10:00:00', 'completed', { nb_n_level: 2, nb_accuracy: 0.81 }),
    row('spatial-nback-fa', '2020-02-01 10:00:00', 'completed', { nb_n_level: 1, nb_accuracy: 0.64 }),
    row('alertness-fa', '2020-01-03 10:00:00', 'completed', ''),
    row('alertness-fa', '2020-01-02 10:00:00', 'completed', { srt_median_ms: 850, srt_omission_rate: 0.1 }),
    row('alertness-fa', '2020-01-01 10:00:00', 'completed', { srt_median_ms: 900, srt_trials: 30 }),
    row('trail-fa', '2020-01-06 10:00:00', 'completed', { levels_done: 3, moves_total: 14 })
  ];
}

function baseReport(): ChildGameReport {
  return {
    child_id: 'child-1',
    generated_at: '2026-01-01T00:00:00Z',
    session_count: 1,
    review: [],
    review_rules: {
      version: '1.0.0',
      stage_rules_version: '1.9.2',
      failing_sessions_for_review: 2,
      calibration_excluded: 1,
      disclaimer_fa: 'آموزشی، نه بالینی — تصمیم بازنگری با درمانگر است.'
    },
    sessions: [{
      session_id: 'sess-1',
      mission_ref: 'm1',
      mission_title: 'مأموریت نمونه',
      purpose: 'training',
      started_at: '2026-01-01T08:00:00Z',
      computed: {
        session_id: 'sess-1',
        purpose: 'training',
        validity: 'valid',
        quality_verdict: 'explainable',
        started_at: '2026-01-01T08:00:00Z',
        ended_at: '2026-01-01T08:12:00Z',
        summary: {
          totals: { total: 20 },
          pct: { correct_go: 90, correct_nogo: 80, commission: 10, omission: 5 },
          rt: { median: 520 },
          stage: { title_fa: 'مرحله دوم', stars: 2 }
        },
        metrics: null
      },
      raw: { attempt_count: 20, attempts: [], sequence: null },
      adaptive: null
    }],
    comparison: { by_metric: [] },
    disclaimer: 'no_clinical_conclusion'
  };
}

/* سرستون ثابت جدول نشست‌ها — قرارداد پین‌شده؛ هر جابه‌جایی رگرسیون است */
const LEGACY_CSV_HEADER =
  'session_id,mission_ref,mission_title,purpose,validity,quality_verdict,started_at,ended_at,total,' +
  'correct_go_pct,correct_nogo_pct,commission_pct,omission_pct,median_rt_ms,stage_title,stage_stars,' +
  'attempt_count,nback_match_pct,nback_false_alarm_pct,nback_miss_pct';

/* ---------- توابع خالص سرور (report.ts) ---------- */

describe('گروه‌بندی هر اسلاگ (arcadePerSlugSummary) — ریاضی شمارش‌ها', () => {
  it('شمارش کامل/ناتمام/بی‌نتیجه از قرارداد سه‌رده arcade-lines پیروی می‌کند', () => {
    const s = arcadePerSlugSummary(mixedRows());
    const alertness = s.find((g) => g.slug === 'alertness-fa');
    expect(alertness).toBeDefined();
    expect(alertness!.sessions).toBe(5);
    expect(alertness!.done).toBe(3);
    expect(alertness!.abandoned).toBe(1);
    expect(alertness!.idle).toBe(1);
    expect(alertness!.last_played_iso).toBe('2020-01-05 10:00:00');
    /* آخرین سنجه از تازه‌ترین اجرای کامل می‌آید — نه از ردیف ناتمام یا بی‌نتیجه */
    expect(alertness!.last_metric_fa).toBe('میانه زمان واکنش (RT) ۸۰۰ میلی‌ثانیه');
    expect(alertness!.name_fa).toBe('چراغ واکنش');
  });

  it('ترتیب خروجی تازه‌ترین فعالیت اول است — مستقل از ترتیب ورودی نزولی endpoint', () => {
    const s = arcadePerSlugSummary(mixedRows());
    expect(s.map((g) => g.slug)).toEqual(['spatial-nback-fa', 'trail-fa', 'alertness-fa']);
  });

  it('نام فارسی از تک‌منبع سرور (SESSION_ARCADE_GAMES) می‌آید و اسلاگ ناشناخته خودش برمی‌گردد', () => {
    expect(arcadeSlugNameFa('vigilance-fa')).toBe('نگهبان توجه');
    expect(arcadeSlugNameFa('sd-glance-fa')).toBe('یک نگاه');
    expect(arcadeSlugNameFa('unknown-slug')).toBe('unknown-slug');
    for (const g of SESSION_ARCADE_GAMES) {
      expect(arcadeSlugNameFa(g.slug)).toBe(g.titleFa);
    }
  });
});

describe('خط «آخرین سنجه» شش خانواده موج ۱۶۰/۱۶۲ — پین رفع باگ خطِ خالی (موج ۱.۲۷.۱۶۵)', () => {
  /* پیش از این موج این شش بازی شاخه‌ای در arcadeLastMetricFa نداشتند و خطِ آخرین سنجه
     گزارش درمانگر برای پایان‌های موفق‌شان خالی می‌شد — آینه arcade-lines.js اکنون کامل است. */
  it('شاخه‌های st/rs/bm/ft/fg/ps هم‌واژه با metricPartsFa و با ارقام فارسی', () => {
    const cases: Array<[string, unknown, string]> = [
      ['schulte-table-fa', { st_wrong_taps: 0, passed: 1 }, 'جدول کامل شد، بی‌خطا'],
      ['schulte-table-fa', { st_wrong_taps: 3, passed: 1 }, '۳ لمس نادرست'],
      ['rotating-schulte-fa', { rs_wrong_taps: 2, passed: 1 }, '۲ لمس نادرست'],
      ['baby-animal-fa', { bm_moves: 9, bm_pairs: 4, bm_level: 3, passed: 1 }, '۴ جفت در ۹ حرکت'],
      ['fish-trace-fa', { ft_hits: 12, ft_wrong: 1, ft_missed: 2, ft_rounds: 3, ft_level: 7, passed: 1 }, '۱۲ ماهی هدف درست · ۲ جاافتاده'],
      ['frog-memory-fa', { fg_top_level: 6, fg_rounds_done: 6, fg_wrong_taps: 0, passed: 1 }, 'تا مرحله ۶ از ۹'],
      ['peripheral-speed-fa', { ps_trials: 20, ps_both_correct: 17, ps_vehicle_correct: 18, ps_location_correct: 18, ps_field_level: 3, ps_fastest_ms: 900, passed: 1 }, '۱۷ از ۲۰ آزمودِ کامل']
    ];
    for (const [slug, metrics, expected] of cases) {
      const line = arcadeLastMetricFa(row(slug, '2020-03-01 10:00:00', 'completed', metrics));
      expect(line, slug).toBe(expected);
    }
  });

  it('ترتیب شاخه‌ها: سنجه صفرِ جدول شولته «بی‌خطا» می‌دهد نه افتادن به شاخه بعدی', () => {
    const zero = arcadeLastMetricFa(row('schulte-table-fa', '2020-03-02 10:00:00', 'completed', { st_wrong_taps: 0, stars: 2, passed: 1 }));
    expect(zero).toBe('جدول کامل شد، بی‌خطا');
  });
});

describe('روند توصیفی سنجه‌ها (arcadeTrendOf) — فقط با دو اجرای کامل', () => {
  it('با دست‌کم دو اجرای کامل، کهنه‌ترین و تازه‌ترین مقدار را می‌دهد؛ اجرای کاملِ تکی روند ندارد', () => {
    const trends = arcadeTrendOf(mixedRows());
    const alertness = trends.find((t) => t.slug === 'alertness-fa');
    expect(alertness).toMatchObject({ metric: 'srt_median_ms', first: 900, last: 800, sessions: 3 });
    const nback = trends.find((t) => t.slug === 'spatial-nback-fa');
    expect(nback).toMatchObject({ metric: 'nb_accuracy', first: 0.64, last: 0.81, sessions: 2 });
    /* trail-fa فقط یک اجرای کامل دارد — روند ندارد */
    expect(trends.find((t) => t.slug === 'trail-fa')).toBeUndefined();
  });

  it('ردیف‌های ناتمام و بی‌نتیجه در روند بی‌اثرند و سنجه هر تمرین با اولویت ثابت انتخاب می‌شود', () => {
    const rows: ArcadeRow[] = [
      row('sd-glance-fa', '2020-03-01 10:00:00', 'completed', { sd_detail: 'یک نگاه انجام شد', sd_level: 2 }),
      row('sd-glance-fa', '2020-03-02 10:00:00', 'completed', { sd_detail: 'یک نگاه انجام شد', sd_level: 3 }),
      row('sd-glance-fa', '2020-03-03 10:00:00', 'abandoned', {}),
      row('vigilance-fa', '2020-04-01 10:00:00', 'completed', { vg_inhib_rate: 0.7, vg_omission_rate: 0.2 }),
      row('vigilance-fa', '2020-04-02 10:00:00', 'completed', { vg_inhib_rate: 0.9, vg_omission_rate: 0.1 })
    ];
    const trends = arcadeTrendOf(rows);
    expect(trends.find((t) => t.slug === 'sd-glance-fa')).toMatchObject({ metric: 'sd_level', first: 2, last: 3, sessions: 2 });
    expect(trends.find((t) => t.slug === 'vigilance-fa')).toMatchObject({ metric: 'vg_inhib_rate', first: 0.7, last: 0.9, sessions: 2 });
    expect(arcadeTrendOf([])).toEqual([]);
  });

  it('جمله روند خنثاست و واحد از خود سنجه می‌آید (اعداد با ارقام فارسی)', () => {
    const t: ArcadeTrend = { slug: 'alertness-fa', name_fa: 'چراغ واکنش', metric: 'srt_median_ms', first: 900, last: 800, sessions: 3 };
    expect(arcadeTrendFa(t)).toBe('از ۹۰۰ میلی‌ثانیه به ۸۰۰ میلی‌ثانیه در ۳ جلسه');
    expect(arcadeTrendValueFa('nb_accuracy', 0.8123)).toBe('۸۱ درصد');
    expect(arcadeTrendValueFa('vg_inhib_rate', 0.7)).toBe('۷۰ درصد');
    expect(arcadeTrendValueFa('sd_level', 3)).toBe('سطح ۳');
    /* پنج سنجه تازه روند — واحد از واژه‌نامه گزارش */
    expect(arcadeTrendValueFa('ssrt_ms', 320)).toBe('۳۲۰ میلی‌ثانیه');
    expect(arcadeTrendValueFa('tr_wrong_taps', 5)).toBe('۵ شمار');
    expect(arcadeTrendValueFa('pr_on_target_mean', 78)).toBe('۷۸ درصد');
    expect(arcadeTrendValueFa('pb_accuracy', 0.75)).toBe('۷۵ درصد');
    expect(arcadeTrendValueFa('tt_accuracy', 0.8)).toBe('۸۰ درصد');
    expect(arcadeTrendValueFa('c10_error_ms', 120.6)).toBe('۱۲۱ میلی‌ثانیه');
  });

  it('پوشش کامل ۱۴ سنجه روند — سنجه اصلی هر تمرین، هر کدام برچسب واژه‌نامه دارند', () => {
    expect(ARCADE_TREND_METRICS).toEqual([
      'srt_median_ms', 'vg_inhib_rate', 'nb_accuracy', 'sd_level',
      'ssrt_ms', 'tr_wrong_taps', 'pr_on_target_mean', 'pb_accuracy', 'tt_accuracy',
      'bm_moves', 'ft_hits', 'fg_top_level', 'ps_both_correct', 'cb_correct', 'c10_error_ms'
    ]);
    for (const key of ARCADE_TREND_METRICS) {
      expect(TERM_FA[key], `برچسب واژه‌نامه برای ${key}`).toBeTruthy();
    }
  });

  it('روند پنج تمرین تازه — جمله مقایسه خود با واحد درست برای هر سنجه اصلی', () => {
    const rows: ArcadeRow[] = [
      row('stop-signal-fa', '2020-05-01 10:00:00', 'completed', { ssrt_ms: 320, stop_rate: 0.7 }),
      row('stop-signal-fa', '2020-05-02 10:00:00', 'completed', { ssrt_ms: 300, stop_rate: 0.8 }),
      row('trail-fa', '2020-05-03 10:00:00', 'completed', { tr_wrong_taps: 5, tr_steps_total: 12 }),
      row('trail-fa', '2020-05-04 10:00:00', 'completed', { tr_wrong_taps: 3, tr_steps_total: 12 }),
      row('pursuit-rotor-fa', '2020-05-05 10:00:00', 'completed', { pr_on_target_mean: 78 }),
      row('pursuit-rotor-fa', '2020-05-06 10:00:00', 'completed', { pr_on_target_mean: 85 }),
      row('pinball-recall-fa', '2020-05-07 10:00:00', 'completed', { pb_accuracy: 0.6, pb_rounds: 8 }),
      row('pinball-recall-fa', '2020-05-08 10:00:00', 'completed', { pb_accuracy: 0.75, pb_rounds: 8 }),
      row('train-of-thoughts-fa', '2020-05-09 10:00:00', 'completed', { tt_accuracy: 0.7, tt_correct: 7, tt_trains: 10 }),
      row('train-of-thoughts-fa', '2020-05-10 10:00:00', 'completed', { tt_accuracy: 0.8, tt_correct: 8, tt_trains: 10 })
    ];
    const trends = arcadeTrendOf(rows);
    expect(trends.find((t) => t.slug === 'stop-signal-fa')).toMatchObject({ metric: 'ssrt_ms', first: 320, last: 300, sessions: 2 });
    expect(trends.find((t) => t.slug === 'trail-fa')).toMatchObject({ metric: 'tr_wrong_taps', first: 5, last: 3, sessions: 2 });
    expect(trends.find((t) => t.slug === 'pursuit-rotor-fa')).toMatchObject({ metric: 'pr_on_target_mean', first: 78, last: 85, sessions: 2 });
    expect(trends.find((t) => t.slug === 'pinball-recall-fa')).toMatchObject({ metric: 'pb_accuracy', first: 0.6, last: 0.75, sessions: 2 });
    expect(trends.find((t) => t.slug === 'train-of-thoughts-fa')).toMatchObject({ metric: 'tt_accuracy', first: 0.7, last: 0.8, sessions: 2 });
    expect(arcadeTrendFa(trends.find((t) => t.slug === 'stop-signal-fa')!)).toBe('از ۳۲۰ میلی‌ثانیه به ۳۰۰ میلی‌ثانیه در ۲ جلسه');
    expect(arcadeTrendFa(trends.find((t) => t.slug === 'trail-fa')!)).toBe('از ۵ شمار به ۳ شمار در ۲ جلسه');
    expect(arcadeTrendFa(trends.find((t) => t.slug === 'pursuit-rotor-fa')!)).toBe('از ۷۸ درصد به ۸۵ درصد در ۲ جلسه');
    expect(arcadeTrendFa(trends.find((t) => t.slug === 'pinball-recall-fa')!)).toBe('از ۶۰ درصد به ۷۵ درصد در ۲ جلسه');
    expect(arcadeTrendFa(trends.find((t) => t.slug === 'train-of-thoughts-fa')!)).toBe('از ۷۰ درصد به ۸۰ درصد در ۲ جلسه');
  });
});

describe('CSV گزارش تمرین — ستون‌های تازه فقط پس از جدول نشست‌ها', () => {
  it('بدون ردیف arcade: خروجی با قبلی بیت‌به‌بیت برابر است (سرستون ثابت)', () => {
    const csv = reportToCsv(baseReport());
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.replace(/^\uFEFF/, '').replace(/\r\n$/, '').split('\r\n');
    expect(lines[0]).toBe(LEGACY_CSV_HEADER);
    expect(lines).toHaveLength(2);
    expect(reportToCsv(baseReport(), [])).toBe(csv);
  });

  it('با ردیف arcade: جدول نشست‌ها دست‌نخورده می‌ماند و بخش تازه پس از خط خالی می‌نشیند', () => {
    const withArcade = reportToCsv(baseReport(), mixedRows());
    const withoutArcade = reportToCsv(baseReport());
    expect(withArcade.startsWith(withoutArcade)).toBe(true);
    const lines = withArcade.replace(/^\uFEFF/, '').replace(/\r\n$/, '').split('\r\n');
    expect(lines[0]).toBe(LEGACY_CSV_HEADER);
    expect(lines[1]).toBe(withoutArcade.replace(/^\uFEFF/, '').replace(/\r\n$/, '').split('\r\n')[1]);
    expect(lines[2]).toBe('');
    expect(lines[3]).toBe(ARCADE_CSV_HEADER.join(','));
    /* ترتیب ردیف‌های بخش arcade = ترتیب خلاصه: تازه‌ترین فعالیت اول */
    expect(lines[4]).toBe('spatial-nback-fa,حافظه مکان,2,2,0,0,2020-02-02 10:00:00,دوپشتی (ان‌بک) · دقت ۸۱ درصد,nb_accuracy,0.64,0.81,2,,,1,—');
    expect(lines[5]).toBe('trail-fa,مسیر پیوند,1,1,0,0,2020-01-06 10:00:00,۳ سطح · ۱۴ حرکت,,,,,,,,—');
    expect(lines[6]).toBe('alertness-fa,چراغ واکنش,5,3,1,1,2020-01-05 10:00:00,میانه زمان واکنش (RT) ۸۰۰ میلی‌ثانیه,srt_median_ms,900,800,3,50,,1,—');
  });

  it('هر شانزده ستون تازه در سرستون بخش تمرین‌های مستقل هست', () => {
    expect(ARCADE_CSV_HEADER).toEqual([
      'arcade_slug', 'arcade_name_fa', 'arcade_sessions', 'arcade_done', 'arcade_abandoned', 'arcade_idle',
      'arcade_last_played_at', 'arcade_last_metric_fa',
      'arcade_trend_metric', 'arcade_trend_from', 'arcade_trend_to', 'arcade_trend_sessions',
      'arcade_trend_sd', 'arcade_stable_level', 'arcade_metrics_version', 'arcade_time_gate'
    ]);
  });

  it('بخش کالیبراسیون: نشست برچسب‌دار پس از بخش arcade با سرستون اختصاصی می‌نشیند', () => {
    const report = baseReport();
    const sum = report.sessions[0].computed!.summary as Record<string, unknown>;
    sum.calibration = {
      stage_id: 's1', stage_index: 1, title_fa: 'گرم‌کردن', goal_fa: 'آشنایی با بازی',
      rules_version: '1.9.2', source: 'R8-BL'
    };
    const lines = reportToCsv(report).replace(/^\uFEFF/, '').replace(/\r\n$/, '').split('\r\n');
    expect(lines[0]).toBe(LEGACY_CSV_HEADER);
    expect(lines).toContain(CALIBRATION_CSV_HEADER.join(','));
    expect(lines[lines.length - 1]).toBe('sess-1,2026-01-01T08:00:00Z,گرم‌کردن,1,1.9.2,R8-BL');
    expect(calibrationOf(sum)).toEqual({ stageId: 's1', stageIndex: '1', titleFa: 'گرم‌کردن', rulesVersion: '1.9.2', source: 'R8-BL' });
  });

  it('نشست بی‌برچسب و خلاصه خراب: بخش کالیبراسیون ساخته نمی‌شود و خروجی با پیشین هم‌بایت است', () => {
    const plain = reportToCsv(baseReport());
    expect(plain).not.toContain('calibration_session_id');
    const broken = baseReport();
    (broken.sessions[0].computed!.summary as Record<string, unknown>).calibration = 'nope';
    expect(calibrationOf({ calibration: 'nope' })).toBeNull();
    expect(calibrationOf(null)).toBeNull();
    expect(calibrationOf({ calibration: { stage_id: 's1' } })).toBeNull();
    expect(reportToCsv(broken)).toBe(plain);
  });
});

describe('بخش HTML گزارش چاپی (arcadeHtmlSection)', () => {
  it('بدون ردیف: رشته خالی — جدول نشست‌ها همان ساختار قبلی می‌ماند', () => {
    expect(arcadeHtmlSection([])).toBe('');
  });

  it('با ردیف: عنوان بخش، جمله روند و مرز «تفسیر با درمانگر» رندر می‌شود', () => {
    const html = arcadeHtmlSection(mixedRows());
    expect(html).toContain('<h2>تمرین‌های مستقل</h2>');
    expect(html).toContain('از ۹۰۰ میلی‌ثانیه به ۸۰۰ میلی‌ثانیه در ۳ جلسه');
    expect(html).toContain('از ۶۴ درصد به ۸۱ درصد در ۲ جلسه');
    expect(html).toContain('هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است');
    expect(html).toContain('<td>حافظه مکان</td>');
  });

  it('موج «به‌شدت ساده» — جدول وضعیت سه‌ستونی جای پاراگراف‌های چندخطی تحلیل را می‌گیرد', () => {
    const html = arcadeHtmlSection(mixedRows());
    expect(html).toContain('<h2>وضعیت تمرین‌ها به زبان ساده</h2>');
    expect(html).toContain('<th>تمرین</th><th>وضعیت</th><th>جملهٔ ساده</th>');
    /* چراغ واکنش ۹۰۰→۸۰۰ میلی‌ثانیه — روند بهتر با جملهٔ بی‌اصطلاح */
    expect(html).toContain('<td>روند خوب</td>');
    expect(html).toContain('<td>سرعت پاسخ بهتر شده است</td>');
    /* پاراگراف قدیمی تحلیل چندخطی دیگر نیست */
    expect(html).not.toContain('تحلیل بازی‌به‌بازی');
    expect(html).not.toContain('<p><strong>');
  });
});

/* ---------- توابع خالص ماژول فرانت (arcade-report.js) در Node ---------- */

describe('ماژول خالص arcade-report.js — گروه‌بندی و روند با ارقام فارسی', () => {
  it('گروه‌بندی و خط آخرین سنجه با ارقام فارسی', () => {
    const s = feSummary(mixedRows()) as Array<Record<string, unknown>>;
    const alertness = s.find((g) => g.slug === 'alertness-fa') as Record<string, unknown>;
    expect(alertness.sessions).toBe(5);
    expect(alertness.done).toBe(3);
    expect(alertness.abandoned).toBe(1);
    expect(alertness.idle).toBe(1);
    expect(alertness.humanName).toBe('چراغ واکنش');
    expect(alertness.lastMetricFa).toBe('میانه زمان واکنش (RT) ۸۰۰ میلی‌ثانیه');
    expect(alertness.lastPlayedIso).toBe('2020-01-05 10:00:00');
  });

  it('روند: دو اجرای کامل لازم است؛ یک اجرا روند ندارد؛ جمله با ارقام فارسی', () => {
    const trends = feTrend(mixedRows()) as Array<Record<string, unknown>>;
    const alertness = trends.find((t) => t.slug === 'alertness-fa') as Record<string, unknown>;
    expect(alertness.metric).toBe('srt_median_ms');
    expect(alertness.first).toBe(900);
    expect(alertness.last).toBe(800);
    expect(alertness.sessions).toBe(3);
    expect(feTrendFa(alertness)).toBe('از ۹۰۰ میلی‌ثانیه به ۸۰۰ میلی‌ثانیه در ۳ جلسه');
    expect(feTrendFa(null)).toBe('');
    const oneDone = feTrend([row('trail-fa', '2020-01-01 10:00:00', 'completed', { levels_done: 2 })]) as unknown[];
    expect(oneDone).toEqual([]);
    expect(feTrendValueFa('nb_accuracy', 0.8123)).toBe('۸۱ درصد');
    expect(feTrendValueFa('sd_level', 3)).toBe('سطح ۳');
  });

  it('جهت عددی روند: صعودی/نزولی/بی‌تغییر — بدون رنگ خوب/بد', () => {
    expect(feTrendDirOf({ metric: 'srt_median_ms', first: 900, last: 800, sessions: 2 })).toBe('down');
    expect(feTrendDirOf({ metric: 'nb_accuracy', first: 0.6, last: 0.8, sessions: 2 })).toBe('up');
    expect(feTrendDirOf({ metric: 'sd_level', first: 3, last: 3, sessions: 2 })).toBe('flat');
    expect(feTrendDirOf(null)).toBe('flat');
  });

  it('روند ۹ سنجه‌ای — شامل سنجه‌های تازه و واحد فارسی هر کلید (پین میر سرور)', () => {
    expect(feTrendMetrics).toEqual(['srt_median_ms', 'vg_inhib_rate', 'nb_accuracy', 'sd_level', 'ssrt_ms', 'tr_wrong_taps', 'pr_on_target_mean', 'pb_accuracy', 'tt_accuracy', 'bm_moves', 'ft_hits', 'fg_top_level', 'ps_both_correct', 'cb_correct', 'c10_error_ms']);
    /* پین میر سرور: برچسب فارسی هر سنجه روند — باید با report.ts سرور بیت‌به‌بیت برابر باشد */
    expect(feTrendLabelOf('srt_median_ms')).toBe('میانه زمان واکنش (RT)');
    expect(feTrendLabelOf('vg_inhib_rate')).toBe('نرخ مهار پاسخ نادرست');
    expect(feTrendLabelOf('nb_accuracy')).toBe('دقت ان‌بک');
    expect(feTrendLabelOf('sd_level')).toBe('سطح تمرین باشگاه');
    expect(feTrendLabelOf('ssrt_ms')).toBe('زمان ایست پاسخ (SSRT)');
    expect(feTrendLabelOf('tr_wrong_taps')).toBe('خطای لمس نادرست مسیر');
    expect(feTrendLabelOf('pr_on_target_mean')).toBe('میانه ماندن روی هدف');
    expect(feTrendLabelOf('pb_accuracy')).toBe('دقت پیش‌گویی مسیر');
    expect(feTrendLabelOf('tt_accuracy')).toBe('دقت رساندن قطار');
    expect(feTrendLabelOf('unknown_key')).toBe('سنجه جانبی');
    expect(feTrendLabelOf('c10_error_ms')).toBe('خطای زمان در توقف ده ثانیه');
    expect(feTrendValueFa('tt_accuracy', 0.8)).toBe('۸۰ درصد');
    expect(feTrendValueFa('ssrt_ms', 340.6)).toBe('۳۴۱ میلی‌ثانیه');
    expect(feTrendValueFa('tr_wrong_taps', 5)).toBe('۵ شمار');
    expect(feTrendValueFa('pr_on_target_mean', 71.2)).toBe('۷۱ درصد');
    expect(feTrendValueFa('pb_accuracy', 0.9)).toBe('۹۰ درصد');
    expect(feTrendValueFa('c10_error_ms', 120.6)).toBe('۱۲۱ میلی‌ثانیه');
  });

  it('روند قطار افکار با tt_accuracy — دو اجرای کامل کافی است', () => {
    const rows: ArcadeRow[] = [
      row('train-of-thoughts-fa', '2020-05-01 10:00:00', 'completed', { tt_trains: 10, tt_correct: 6, tt_accuracy: 0.6 }),
      row('train-of-thoughts-fa', '2020-05-02 10:00:00', 'completed', { tt_trains: 10, tt_correct: 8, tt_accuracy: 0.8 })
    ];
    const trends = feTrend(rows) as Array<Record<string, unknown>>;
    expect(trends.find((t) => t.slug === 'train-of-thoughts-fa')).toMatchObject({ metric: 'tt_accuracy', first: 0.6, last: 0.8, sessions: 2 });
  });

  it('نقشه نام فرانت با تک‌منبع سرور هم‌ارز است — موج ۱۷۶: ۵۲ ورودی زنده', () => {
    expect(SESSION_ARCADE_GAMES.length).toBe(52);
    for (const g of SESSION_ARCADE_GAMES) {
      expect(feNameOf(g.slug)).toBe(g.titleFa);
    }
    expect(feNameOf('not-in-map')).toBe('not-in-map');
  });
});

/* ---------- سیم‌کشی endpoint گزارش (html / csv / json) ---------- */

describe('endpoint گزارش با بخش تمرین‌های مستقل', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let kid: string;

  const insertRow = (i: number, slug: string, createdAt: string, endState: string, metrics: unknown): void => {
    A.sql
      .prepare(
        `INSERT INTO arcade_results (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        `rep-row-${i}`, `rep-grp-${i}`, kid, slug, 0, endState, 200000, null, 8,
        endState === 'completed' ? JSON.stringify(metrics) : '', '1', createdAt, createdAt
      );
  };

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    kid = (await createStudent(mgr)).id;
    insertRow(1, 'alertness-fa', '2020-01-01 10:00:00', 'completed', { srt_median_ms: 900, srt_trials: 30 });
    insertRow(2, 'alertness-fa', '2020-01-02 10:00:00', 'completed', { srt_median_ms: 850, srt_trials: 30 });
    insertRow(3, 'alertness-fa', '2020-01-03 10:00:00', 'abandoned', {});
    insertRow(4, 'spatial-nback-fa', '2020-02-01 10:00:00', 'completed', { nb_n_level: 1, nb_accuracy: 0.64 });
    insertRow(5, 'spatial-nback-fa', '2020-02-02 10:00:00', 'completed', { nb_n_level: 1, nb_accuracy: 0.81 });
    insertRow(6, 'sd-glance-fa', '2020-03-01 10:00:00', 'completed', { sd_detail: 'یک نگاه — خلاصه وندور', sd_level: 2 });
    insertRow(7, 'sd-glance-fa', '2020-03-02 10:00:00', 'completed', { sd_detail: 'یک نگاه — خلاصه وندور', sd_level: 3 });
  });

  it('CSV: جدول نشست‌ها با سرستون ثابت می‌ماند و بخش arcade پس از خط خالی می‌آید', async () => {
    const res = await mgr.get(`/api/games/children/${kid}/report?format=csv`);
    expect(res.status).toBe(200);
    /* بایت‌های BOM در سطح ترابرد در e2e-games-console.test.ts پین شده‌اند؛
       متد text() ابزار آزمون BOM ابتدای متن را حذف می‌کند — اینجا ساختار منطقی بررسی می‌شود */
    const csv = String(res.body).replace(/^\uFEFF/, '');
    const lines = csv.replace(/\r\n$/, '').split('\r\n');
    expect(lines[0]).toBe(LEGACY_CSV_HEADER);
    expect(lines).toContain('');
    expect(lines).toContain(ARCADE_CSV_HEADER.join(','));
    /* آخرین اجرا شامل اجرای ناتمام هم می‌شود — ناتمامِ ۰۱-۰۳ تازه‌ترین اجرای این تمرین است */
    expect(csv).toContain('alertness-fa,چراغ واکنش,3,2,1,0,2020-01-03 10:00:00,میانه زمان واکنش (RT) ۸۵۰ میلی‌ثانیه,srt_median_ms,900,850,2,,,1,—');
    expect(csv).toContain('sd-glance-fa,یک نگاه,2,2,0,0,2020-03-02 10:00:00,یک نگاه — خلاصه وندور · سطح ۳,sd_level,2,3,2,,,1,—');
    expect(csv).toContain('spatial-nback-fa,حافظه مکان,2,2,0,0,2020-02-02 10:00:00,یک‌پشتی (ان‌بک) · دقت ۸۱ درصد,nb_accuracy,0.64,0.81,2,,,1,—');
  });

  it('HTML: بخش تمرین‌های مستقل با مرز گزارش در نمای چاپی هست؛ سرستون جلسه‌ها برچسب واژه‌نامه دارد', async () => {
    const res = await mgr.get(`/api/games/children/${kid}/report?format=html`);
    expect(res.status).toBe(200);
    const html = String(res.body);
    expect(html).toContain('<h2>تمرین‌های مستقل</h2>');
    expect(html).toContain('از ۹۰۰ میلی‌ثانیه به ۸۵۰ میلی‌ثانیه در ۲ جلسه');
    expect(html).toContain('هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است');
    expect(html).toContain('<th>خطای پاسخ به غیرهدف (کمیسیون)٪</th>');
    expect(html).toContain('<th>خطای حذف (اومیشن)٪</th>');
  });

  it('JSON: قرارداد پاسخ دست‌نخورده است — هیچ کلید تازه‌ای اضافه نمی‌شود', async () => {
    const res = await mgr.get(`/api/games/children/${kid}/report`);
    expect(res.status).toBe(200);
    const data = (res.body as { data: Record<string, unknown> }).data;
    expect(data.child_id).toBe(kid);
    expect(Array.isArray(data.sessions)).toBe(true);
    expect('arcade' in data).toBe(false);
    expect('arcade_rows' in data).toBe(false);
  });

  it('کودک بی‌ردیف: CSV همچنان ۲۰۰ با جدول نشست‌هاست و بخش arcade ساخته نمی‌شود', async () => {
    const res = await mgr.get('/api/games/children/ffffffff-ffff-4fff-8fff-ffffffffffff/report?format=csv');
    expect(res.status).toBe(200);
    const csv = String(res.body);
    expect(csv).toContain(LEGACY_CSV_HEADER);
    expect(csv).not.toContain('arcade_slug');
  });
});

/* ---------- پین‌های پنل گزارش (games-console.js) ---------- */

describe('پنل گزارش درمانگر — بخش تمرین‌های مستقل', () => {
  const src = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8');

  it('بخش با عنوان ثابت و از نقطه خواندن موجود arcade-results تغذیه می‌شود', () => {
    expect(src).toContain("from './arcade-report.js'");
    expect(src).toContain('تمرین‌های مستقل');
    expect(src).toContain('/arcade-results`');
  });

  it('شکست یا خالی بودن arcade-results گزارش را نمی‌شکند — گارد catch و حالت خالی', () => {
    expect(src).toMatch(/catch \{\s*arcadeRows = \[\];/);
    expect(src).toContain('اجرای مستقلی ثبت نشده');
  });

  it('ستون‌ها و مرز گزارش: روند خنثا، بدون تفسیر خودکار', () => {
    for (const label of ["'تمرین'", "'جلسات'", "'کامل/ناتمام'", "'آخرین اجرا'", "'آخرین سنجه'", "'روند'"]) {
      expect(src).toContain(label);
    }
    expect(src).toContain('هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است');
    expect(src).toContain('arcadeTrendFa(trend)');
  });

  it('واژگان شفاف: برچسب‌های تازه، fallback افسانه نمودار بدون کلید خام و واحد میلی‌ثانیه', () => {
    expect(src).toContain("'خطای پاسخ به غیرهدف (کمیسیون) ٪'");
    expect(src).toContain("'خطای حذف (اومیشن) ٪'");
    expect(src).toContain("METRIC_LABELS[m.metric_id] ?? 'سنجه جانبی'");
    expect(src).not.toContain('?? m.metric_id');
    expect(src).not.toContain('اُمیشن');
    expect(src).not.toContain("'کمیسیون ٪'");
    expect(src).toContain('میانه زمان واکنش (RT)');
    expect(src).toContain('`${fa(rt)} میلی‌ثانیه`');
    expect(src).not.toContain(' ms`');
    /* روند هر تمرین با برچسب فارسی سنجه پیش می‌رود — کلید خام نشان داده نمی‌شود */
    expect(src).toContain('arcadeTrendMetricLabelFa(trend.metric)');
  });

  it('بخش «پیشنهاد بازنگری تجویز» از review گزارش می‌خواند و خالی را بی‌صدا رد می‌کند', () => {
    expect(src).toContain('پیشنهاد بازنگری تجویز');
    expect(src).toContain('reviewSectionOf(report)');
    expect(src).toMatch(/review\.length === 0\) return null/);
    expect(src).toContain('message_fa');
  });

  it('ستون «پله کالیبراسیون» از summary.calibration می‌خواند — نشست سوم زنجیره در جدول پنل نمایان است', () => {
    expect(src).toContain("'پله کالیبراسیون'");
    expect(src).toContain('summary?.calibration');
    expect(src).toMatch(/cal\.title_fa === ''\) return '—'/);
  });
});

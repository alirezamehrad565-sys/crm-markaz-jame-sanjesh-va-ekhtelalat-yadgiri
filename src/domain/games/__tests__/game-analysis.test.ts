/* آزمون‌های موتور تحلیل بازی‌به‌بازی — موج «توسعهٔ موتور تحلیل»
 * پوشش: هسته (دلتا/روند/d′)، تحلیلگرهای خانوادهٔ توجه/شناخت/جریان، دادهٔ درون‌جلسه،
 * حالت بی‌داده و ردیف ناتمام، مدخل buildProgressReport و پر بودن شکاف METRIC_NORM توصیه‌گر.
 */
import { describe, it, expect } from 'vitest';
import {
  buildGameAnalyses,
  analyzeGameOf,
  dPrimeOf,
  probitOf,
  type AnalysisInputRow
} from '../analysis/index';
import { buildProgressReport, PROGRESS_VERSION } from '../progress';
import { factsOf } from '../recommender';

function row(slug: string, opts: {
  at?: string;
  end?: 'completed' | 'abandoned';
  score?: number | null;
  metrics?: Record<string, unknown>;
} = {}): AnalysisInputRow {
  return {
    game_slug: slug,
    end_state: opts.end ?? 'completed',
    score_raw: opts.score ?? null,
    duration_ms: 120000,
    metrics_json: opts.metrics ?? {},
    created_at: opts.at ?? '2026-01-01T10:00:00.000Z'
  };
}

describe('هستهٔ موتور تحلیل — buildGameAnalyses', () => {
  it('تاریخچهٔ خالی → آرایهٔ خالی، بدون استثنا', () => {
    expect(buildGameAnalyses([])).toEqual([]);
    expect(buildGameAnalyses([null as unknown as AnalysisInputRow])).toEqual([]);
  });

  it('روی چند اسلاگ تحلیل می‌سازد و تازه‌ترین فعالیت اول می‌نشیند', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', score: 2, metrics: { srt_median_ms: 980, srt_omission_rate: 0.1 } }),
      row('sd-glance-fa', { at: '2026-01-03T10:00:00Z', score: 1200, metrics: { sd_detail: 'دقت ۹۰٪ در سطح ۲', sd_level: 2 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', score: 3, metrics: { srt_median_ms: 850, srt_omission_rate: 0.05 } })
    ];
    const out = buildGameAnalyses(rows);
    expect(out.map((a) => a.slug)).toEqual(['sd-glance-fa', 'alertness-fa']);
    const alert = out[1];
    expect(alert.runs).toBe(2);
    expect(alert.completed).toBe(2);
    expect(alert.abandoned).toBe(0);
    expect(alert.engine_version).toBe('1.1.0');
  });

  it('ردیف ناتمام در شمار اجرا می‌آید ولی در سری سنجه نیست', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', metrics: { srt_median_ms: 900, srt_omission_rate: 0.1 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', end: 'abandoned', metrics: { srt_median_ms: 100 } })
    ];
    const a = analyzeGameOf('alertness-fa', rows)!;
    expect(a.runs).toBe(2);
    expect(a.completed).toBe(1);
    expect(a.abandoned).toBe(1);
  });
});

describe('چراغ واکنش', () => {
  it('روند میانهٔ واکنش را با ارقام فارسی جمله می‌سازد و چیپ روند بهتر می‌دهد', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', metrics: { srt_median_ms: 980, srt_omission_rate: 0.1, srt_rounds: [] } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', metrics: { srt_median_ms: 800, srt_omission_rate: 0.05, srt_rounds: [] } })
    ];
    const a = analyzeGameOf('alertness-fa', rows)!;
    expect(a.summary_fa).toContain('از ۹۸۰ میلی‌ثانیه به ۸۰۰ میلی‌ثانیه در ۲ جلسه');
    expect(a.signals.some((s) => s.kind === 'positive' && s.label_fa === 'روند بهتر')).toBe(true);
  });

  it('با دادهٔ دور-به-دور، کند شدن نیمهٔ دوم را پایش می‌کند', () => {
    const rounds = [
      { median_ms: 800, fastest_ms: 600, count: 12, omissions: 0 },
      { median_ms: 800, fastest_ms: 610, count: 12, omissions: 0 },
      { median_ms: 1000, fastest_ms: 700, count: 12, omissions: 1 },
      { median_ms: 1100, fastest_ms: 690, count: 12, omissions: 1 }
    ];
    const a = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { metrics: { srt_median_ms: 950, srt_omission_rate: 0.08, srt_rounds: rounds } })
    ])!;
    expect(a.has_detail).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('کندتر می‌شود'))).toBe(true);
    expect(a.signals.some((s) => s.label_fa === 'پایش خستگی درون‌جلسه')).toBe(true);
  });

  it('بدون دادهٔ دور-به-دور هم بی‌صدا سبک میانه می‌ماند', () => {
    const a = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { metrics: { srt_median_ms: 950, srt_omission_rate: 0.08 } })
    ])!;
    expect(a.has_detail).toBe(false);
  });

  it('حذفی‌های بالای آستانهٔ خود بازی (۲۰٪) پرچم پایش می‌گیرند', () => {
    const a = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { metrics: { srt_median_ms: 950, srt_omission_rate: 0.35 } })
    ])!;
    expect(a.signals.some((s) => s.label_fa === 'پایش حذفی‌ها')).toBe(true);
  });
});

describe('نگهبان توجه', () => {
  it('d′ کشف سیگنال با تصحیح لگ-خطی در بازهٔ مورد انتظار است', () => {
    const metrics = { vg_hits: 9, vg_commissions: 1, vg_omissions: 1, vg_nogo: 10, vg_inhib_rate: 0.9, vg_omission_rate: 0.1, vg_rounds: [] };
    const a = analyzeGameOf('vigilance-fa', [row('vigilance-fa', { score: 2, metrics })])!;
    const dpLine = a.lines_fa.find((l) => l.includes('d′'));
    expect(dpLine).toBeDefined();
    const expected = dPrimeOf(9, 1, 1, 9);
    expect(expected).toBeGreaterThan(1.8);
    expect(expected).toBeLessThan(2.6);
    expect(dpLine).toContain('d′');
  });

  it('افت مهار دور دوم نسبت به دور نخست را پایش می‌کند', () => {
    const metrics = {
      vg_hits: 14, vg_commissions: 0, vg_omissions: 2, vg_nogo: 10, vg_inhib_rate: 1, vg_omission_rate: 0.1,
      vg_rounds: [
        { h: 9, c: 0, o: 0, n: 5, g: 10 },
        { h: 5, c: 3, o: 2, n: 5, g: 10 }
      ]
    };
    const a = analyzeGameOf('vigilance-fa', [row('vigilance-fa', { metrics })])!;
    expect(a.has_detail).toBe(true);
    expect(a.signals.some((s) => s.label_fa === 'پایش خستگی درون‌جلسه')).toBe(true);
  });
});

describe('دو شولته — دادهٔ خانه-به-خانه', () => {
  it('کند شدن یک‌سوم پایانی جدول را پایش می‌کند', () => {
    const detail: Array<{ rt: number; err: number }> = [];
    for (let i = 0; i < 24; i++) detail.push({ rt: 1000, err: 0 });
    for (let i = 0; i < 1; i++) detail.push({ rt: 2000, err: 0 });
    const metrics = { st_wrong_taps: 1, st_detail: detail };
    const a = analyzeGameOf('schulte-table-fa', [row('schulte-table-fa', { score: 96, metrics })])!;
    expect(a.has_detail).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('کندتر'))).toBe(true);
  });

  it('شولته چرخان با rs_detail هم‌مسیر می‌شود', () => {
    const detail = [ { rt: 900, err: 1 }, { rt: 950, err: 0 }, { rt: 920, err: 0 }, { rt: 910, err: 0 }, { rt: 930, err: 0 }, { rt: 940, err: 0 } ];
    const a = analyzeGameOf('rotating-schulte-fa', [row('rotating-schulte-fa', { score: 97, metrics: { rs_wrong_taps: 1, rs_detail: detail } })])!;
    expect(a.lines_fa.length).toBeGreaterThan(0);
    expect(a.lines_fa.some((l) => l.includes('میانگین لمس نادرست'))).toBe(true);
  });
});

describe('حافظه مکان و شمارش مکعب‌ها', () => {
  it('ترکیب خطا و پلهٔ n را گزارش می‌کند', () => {
    const metrics = { nb_n_level: 2, nb_scored: 40, nb_correct: 30, nb_hits: 12, nb_misses: 8, nb_false_alarms: 3, nb_accuracy: 0.75 };
    const a = analyzeGameOf('spatial-nback-fa', [row('spatial-nback-fa', { score: 120, metrics })])!;
    expect(a.lines_fa.some((l) => l.includes('n=۲'))).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('فراموشی'))).toBe(true);
  });

  it('الگوی کم‌شماری/بیش‌شماری از cb_detail بیرون می‌آید', () => {
    const detail = [
      { l: 3, u: 7, a: 6, ok: false, rt: 5000 },
      { l: 4, u: 9, a: 11, ok: false, rt: 6000 },
      { l: 2, u: 5, a: 5, ok: true, rt: 4200 },
      { l: 5, u: 12, a: 12, ok: true, rt: 7000 }
    ];
    const a = analyzeGameOf('counting-boxes-fa', [row('counting-boxes-fa', { score: 2, metrics: { cb_correct: 2, cb_rounds: 4, cb_blocks: 10, cb_level: 3, cb_detail: detail } })])!;
    expect(a.has_detail).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('کم‌شماری') && l.includes('بیش‌شماری'))).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('میانهٔ زمان شمارش'))).toBe(true);
  });
});

describe('باشگاه ذهن و اسلاگ ناشناخته', () => {
  it('پلهٔ تکرارشده و پنجرهٔ آرام را گزارش می‌کند', () => {
    const rows = [
      row('sd-glance-fa', { at: '2026-01-01T10:00:00Z', score: 900, metrics: { sd_detail: 'دقت ۸۰٪', sd_level: 3 } }),
      row('sd-glance-fa', { at: '2026-01-02T10:00:00Z', score: 950, metrics: { sd_detail: 'دقت ۸۵٪', sd_level: 3, sd_relaxed: true } })
    ];
    const a = analyzeGameOf('sd-glance-fa', rows)!;
    expect(a.lines_fa.some((l) => l.includes('پلهٔ سطح ۳'))).toBe(true);
    expect(a.lines_fa.some((l) => l.includes('پنجرهٔ آرام'))).toBe(true);
  });

  it('اسلاگ ناشناخته به تحلیلگر عمومی امتیاز خام می‌رود', () => {
    const rows = [
      row('legacy-game-fa', { at: '2026-01-01T10:00:00Z', score: 40, metrics: {} }),
      row('legacy-game-fa', { at: '2026-01-02T10:00:00Z', score: 80, metrics: {} })
    ];
    const a = analyzeGameOf('legacy-game-fa', rows)!;
    expect(a.lines_fa[0]).toContain('امتیاز خام');
  });
});

describe('ریاضیات d′', () => {
  it('probit(0.5) نزدیک صفر است و d′ خنثی نزدیک صفر می‌ماند', () => {
    expect(Math.abs(probitOf(0.5)!)).toBeLessThan(0.01);
    expect(Math.abs(dPrimeOf(0, 0, 0, 0)!)).toBeLessThan(0.01);
  });
  it('ورودی تهی‌پذیر — مقسوم‌علیه منفی یا نامعین', () => {
    expect(dPrimeOf(-1, 0, 0, 0)).toBeNull();
    expect(probitOf(0)).toBeNull();
    expect(probitOf(1)).toBeNull();
  });
});

describe('مدخل گزارش پیشرفت', () => {
  it('کلید افزودهٔ analysis در گزارش هست و کلیدهای قبلی دست‌نخورده‌اند', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', score: 2, metrics: { srt_median_ms: 900, srt_omission_rate: 0.1 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', score: 3, metrics: { srt_median_ms: 700, srt_omission_rate: 0.05 } })
    ];
    const report = buildProgressReport(rows, { weeks: 4, now: '2026-01-10T00:00:00.000Z' });
    expect(report.version).toBe(PROGRESS_VERSION);
    expect(report.version).toBe('19.1.0');
    expect(Array.isArray(report.analysis)).toBe(true);
    expect(report.analysis.length).toBe(1);
    expect(report.analysis[0].slug).toBe('alertness-fa');
    expect(report.games.length).toBe(1);
    expect(report.totals.runs).toBe(2);
  });

  it('metrics_json رشته‌ای هم پارس می‌شود', () => {
    const r: AnalysisInputRow = {
      game_slug: 'vigilance-fa',
      end_state: 'completed',
      score_raw: 2,
      duration_ms: 90000,
      metrics_json: JSON.stringify({ vg_hits: 8, vg_omissions: 2, vg_commissions: 0, vg_nogo: 8, vg_inhib_rate: 1, vg_omission_rate: 0.2 }),
      created_at: '2026-01-01T10:00:00.000Z'
    };
    const a = analyzeGameOf('vigilance-fa', [r])!;
    expect(a.lines_fa.some((l) => l.includes('ستاره‌های دیده‌شده ۸ از ۱۰'))).toBe(true);
  });
});

describe('سرخط ساده و وضعیت تک‌واژه‌ای — موج «نتایج برای درمانگر به‌شدت ساده»', () => {
  it('روند بهتر چراغ واکنش → وضعیت «روند خوب» و جملهٔ بی‌اصطلاح', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', metrics: { srt_median_ms: 980, srt_omission_rate: 0.1 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', metrics: { srt_median_ms: 800, srt_omission_rate: 0.05 } })
    ];
    const a = analyzeGameOf('alertness-fa', rows)!;
    expect(a.headline_fa).toBe('سرعت پاسخ بهتر شده است');
    expect(a.status_kind).toBe('good');
    expect(a.status_fa).toBe('روند خوب');
  });

  it('سرخط هیچ اصطلاح فنی ندارد — نه میلی‌ثانیه و نه d′ و نه CV و نه درصد آستانه', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', metrics: { srt_median_ms: 980, srt_omission_rate: 0.1 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', metrics: { srt_median_ms: 800, srt_omission_rate: 0.05 } })
    ];
    const a = analyzeGameOf('alertness-fa', rows)!;
    expect(a.headline_fa).not.toContain('میلی');
    expect(a.headline_fa).not.toContain('d′');
    expect(a.headline_fa).not.toContain('CV');
    expect(a.headline_fa.split(' ').length).toBeLessThanOrEqual(5);
  });

  it('حذفی‌های بالای آستانهٔ خود بازی → وضعیت «جای دیده‌بانی» و جملهٔ مشاهده‌محور', () => {
    const a = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { metrics: { srt_median_ms: 950, srt_omission_rate: 0.35 } })
    ])!;
    expect(a.headline_fa).toBe('گاهی چراغ‌ها را از دست می‌دهد');
    expect(a.status_kind).toBe('watch');
    expect(a.status_fa).toBe('جای دیده‌بانی');
  });

  it('تک‌اجرا → «دادهٔ کم» با جملهٔ پایه؛ فقط ناتمام → جملهٔ بی‌داده', () => {
    const one = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { metrics: { srt_median_ms: 950, srt_omission_rate: 0.08 } })
    ])!;
    expect(one.headline_fa).toBe('پایه‌اش ساخته می‌شود');
    expect(one.status_kind).toBe('nodata');
    expect(one.status_fa).toBe('دادهٔ کم');
    const none = analyzeGameOf('alertness-fa', [
      row('alertness-fa', { end: 'abandoned', metrics: {} })
    ])!;
    expect(none.completed).toBe(0);
    expect(none.headline_fa).toBe('اجرای کامل ثبت نشده است');
    expect(none.status_kind).toBe('nodata');
  });

  it('الگوی کم‌شماری مکعب‌ها جملهٔ سادهٔ مشاهده‌محور می‌گیرد', () => {
    const detail = [
      { l: 3, u: 7, a: 6, ok: false, rt: 5000 },
      { l: 4, u: 9, a: 8, ok: false, rt: 6000 },
      { l: 2, u: 5, a: 5, ok: true, rt: 4200 }
    ];
    const a = analyzeGameOf('counting-boxes-fa', [row('counting-boxes-fa', { score: 1, metrics: { cb_correct: 1, cb_detail: detail } })])!;
    expect(a.headline_fa).toBe('گاهی کمتر از واقعی می‌شمارد');
    expect(a.status_kind).toBe('watch');
  });

  it('باشگاه ذهن روند سطح بالا → «سطح تمرین‌هایش بالاتر رفته است»', () => {
    const rows = [
      row('sd-glance-fa', { at: '2026-01-01T10:00:00Z', score: 900, metrics: { sd_level: 2 } }),
      row('sd-glance-fa', { at: '2026-01-02T10:00:00Z', score: 950, metrics: { sd_level: 4 } })
    ];
    const a = analyzeGameOf('sd-glance-fa', rows)!;
    expect(a.headline_fa).toBe('سطح تمرین‌هایش بالاتر رفته است');
    expect(a.status_kind).toBe('good');
  });

  it('روند افت مسیر پیوند → وضعیت watch با جملهٔ افت', () => {
    const rows = [
      row('trail-fa', { at: '2026-01-01T10:00:00Z', metrics: { tr_wrong_taps: 2, tr_steps_total: 30, tr_long_pauses: 0 } }),
      row('trail-fa', { at: '2026-01-02T10:00:00Z', metrics: { tr_wrong_taps: 9, tr_steps_total: 30, tr_long_pauses: 0 } })
    ];
    const a = analyzeGameOf('trail-fa', rows)!;
    expect(a.headline_fa).toBe('خطای مسیرش بیشتر شده است');
    expect(a.status_kind).toBe('watch');
  });

  it('کلیدهای افزوده در گزارش پیشرفت می‌آیند و قرارداد قبلی دست‌نخورده است', () => {
    const rows = [
      row('alertness-fa', { at: '2026-01-01T10:00:00Z', score: 2, metrics: { srt_median_ms: 900, srt_omission_rate: 0.1 } }),
      row('alertness-fa', { at: '2026-01-02T10:00:00Z', score: 3, metrics: { srt_median_ms: 700, srt_omission_rate: 0.05 } })
    ];
    const report = buildProgressReport(rows, { weeks: 4, now: '2026-01-10T00:00:00.000Z' });
    expect(report.analysis[0].headline_fa).toBe('سرعت پاسخ بهتر شده است');
    expect(report.analysis[0].status_kind).toBe('good');
    expect(report.analysis[0].status_fa).toBe('روند خوب');
    expect(Array.isArray(report.analysis[0].lines_fa)).toBe(true);
    expect(report.analysis[0].lines_fa.length).toBeGreaterThan(0);
  });
});

describe('پر بودن شکاف METRIC_NORM توصیه‌گر', () => {
  it('پنج سنجهٔ پیش‌تر بی‌باند اکنون norm می‌گیرند', () => {
    const at = '2026-01-01T10:00:00.000Z';
    const cases: Array<{ slug: string; metrics: Record<string, unknown>; expectNorm: number }> = [
      { slug: 'train-of-thoughts-fa', metrics: { tt_accuracy: 1 }, expectNorm: 1 },
      { slug: 'baby-animal-fa', metrics: { bm_moves: 8 }, expectNorm: 1 },
      { slug: 'frog-memory-fa', metrics: { fg_top_level: 14 }, expectNorm: 1 },
      { slug: 'counting-boxes-fa', metrics: { cb_correct: 11 }, expectNorm: 1 },
      { slug: 'challenge-10-seconds-fa', metrics: { c10_error_ms: 200 }, expectNorm: 1 }
    ];
    for (const c of cases) {
      const facts = factsOf([{ game_slug: c.slug, end_state: 'completed', score_raw: null, duration_ms: null, metrics_json: c.metrics, created_at: at }]);
      expect(facts[0].norm).toBe(c.expectNorm);
    }
  });
});

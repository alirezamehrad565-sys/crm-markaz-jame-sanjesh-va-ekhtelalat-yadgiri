import { describe, expect, it } from 'vitest';
import { aggregateActivity, activityLineFa } from '../domain/games/results';
import { buildEvidenceDossier, EVIDENCE_RULES_VERSION } from '../domain/games/evidence';
import { buildReviewItems, REVIEW_RULES_VERSION, REVIEW_RULE, type ReportSession } from '../domain/games/report';
import { computeMetricValue, interferenceCongruentCountOf, INTERFERENCE_MIN_CONGRUENT_RT, type ScoredAttempt } from '../domain/games/pure';
import { summarizeAttempts } from '../domain/games/scoring';

/* موج ۱.۲۷.۱۵۴ — بستهٔ نقد افزودنی متخصص (G2..G5):
 *  · قاعدهٔ بازنگری تجویز با استثنای کالیبراسیون (G2/G3)
 *  · خستگی دوشرطی: افت دقت یا کشیدگی RT (G4)
 *  · گیت نمونهٔ سنجهٔ تداخل — «نامعتبر — نمونهٔ کم» (G5)
 */

function attempt(partial: Partial<ScoredAttempt> & { itemId: string; correct: boolean; rtMs: number | null }): ScoredAttempt {
  return { phase: 'probe', rtValid: partial.rtMs !== null, ...partial } as ScoredAttempt;
}

function session(partial: Partial<ReportSession> & { session_id: string; mission_ref: string }): ReportSession {
  return {
    mission_title: '',
    purpose: 'training',
    started_at: null,
    computed: null,
    raw: { attempt_count: 0, attempts: [], sequence: null },
    adaptive: null,
    ...partial
  } as ReportSession;
}

function stagedSession(
  id: string,
  missionRef: string,
  stageId: string,
  passed: boolean,
  startedAt: string,
  validity: 'valid' | 'partial' = 'valid'
): ReportSession {
  return session({
    session_id: id,
    mission_ref: missionRef,
    started_at: startedAt,
    computed: {
      session_id: id,
      purpose: 'training',
      validity,
      quality_verdict: 'ok',
      started_at: startedAt,
      ended_at: startedAt,
      summary: { stage: { id: stageId, title_fa: stageId, passed } },
      metrics: null
    }
  });
}

describe('قاعدهٔ بازنگری تجویز — دو جلسهٔ پیاپی زیر ملاک گذار (G2)', () => {
  it('دو شکست پایانی در یک پله → یک ردیف بازنگری با پیام فارسی و برچسب آموزشی', () => {
    const sessions = [
      stagedSession('c0', 'gonogo-fa', 'st1', false, '2026-11-30T10:00:00Z'),
      stagedSession('s1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z'),
      stagedSession('s2', 'gonogo-fa', 'st1', false, '2026-12-02T10:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.length).toBe(1);
    expect(items[0].mission_ref).toBe('gonogo-fa');
    expect(items[0].failing_sessions).toBe(2);
    expect(items[0].session_ids).toEqual(['s1', 's2']);
    expect(items[0].message_fa).toContain('بازنگری تجویز');
    expect(items[0].message_fa).toContain('آموزشی');
  });

  it('استثنای کالیبراسیون: نخستین جلسهٔ کامل تمرین شمرده نمی‌شود — دو شکست با یک کالیبراسیون → بی‌ردیف', () => {
    const sessions = [
      stagedSession('c1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z'),
      stagedSession('s2', 'gonogo-fa', 'st1', false, '2026-12-02T10:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.length).toBe(0);
  });

  it('سه شکست پیاپی با کالیبراسیون حذف‌شده → ردیف با دنبالهٔ ۲', () => {
    const sessions = [
      stagedSession('c1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z'),
      stagedSession('s2', 'gonogo-fa', 'st1', false, '2026-12-02T10:00:00Z'),
      stagedSession('s3', 'gonogo-fa', 'st1', false, '2026-12-03T10:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.length).toBe(1);
    expect(items[0].failing_sessions).toBe(2);
    expect(items[0].session_ids).toEqual(['s2', 's3']);
  });

  it('گذرِ موفق دنبالهٔ شکست را می‌بندد — شکست، گذر، شکست → بی‌ردیف', () => {
    const sessions = [
      stagedSession('c1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z'),
      stagedSession('s2', 'gonogo-fa', 'st1', true, '2026-12-02T10:00:00Z'),
      stagedSession('s3', 'gonogo-fa', 'st1', false, '2026-12-03T10:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.length).toBe(0);
  });

  it('جلسهٔ ناقص (partial) از شمارش بیرون است', () => {
    const sessions = [
      stagedSession('s1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z', 'partial'),
      stagedSession('s2', 'gonogo-fa', 'st1', false, '2026-12-02T10:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.length).toBe(0);
  });

  it('کالیبراسیون به‌ازای هر تمرین است — دو تمرین مستقل، هر یک با کالیبراسیون + دو شکست → دو ردیف', () => {
    const sessions = [
      stagedSession('a0', 'gonogo-fa', 'st1', false, '2026-11-30T10:00:00Z'),
      stagedSession('a1', 'gonogo-fa', 'st1', false, '2026-12-01T10:00:00Z'),
      stagedSession('a2', 'gonogo-fa', 'st1', false, '2026-12-02T10:00:00Z'),
      stagedSession('b0', 'flanker-fa', 'st1', false, '2026-11-30T11:00:00Z'),
      stagedSession('b1', 'flanker-fa', 'st1', false, '2026-12-01T11:00:00Z'),
      stagedSession('b2', 'flanker-fa', 'st1', false, '2026-12-02T11:00:00Z')
    ];
    const items = buildReviewItems(sessions);
    expect(items.map((i) => i.mission_ref).sort()).toEqual(['flanker-fa', 'gonogo-fa']);
    expect(items.every((i) => i.failing_sessions === 2)).toBe(true);
  });

  it('ثبت‌های قاعده نسخه‌دار است — دو شکاف، استثنای کالیبراسیون، برچسب', () => {
    expect(REVIEW_RULES_VERSION).toBe('1.0.0');
    expect(REVIEW_RULE.failing_sessions_for_review).toBe(2);
    expect(REVIEW_RULE.calibration_excluded).toBe(1);
  });
});

describe('خستگی دوشرطی — کشیدگی RT (G4)', () => {
  function summaryOf(blockRts: Array<number[]>, blockAccuracy: Array<Array<boolean>>) {
    const scored: ScoredAttempt[] = [];
    blockAccuracy.forEach((flags, b) => {
      flags.forEach((c, i) => {
        scored.push(attempt({ itemId: `t${b}-${i}`, correct: c, rtMs: blockRts[b][i] ?? 600 }));
      });
    });
    return summarizeAttempts(scored, [], 6);
  }

  it('نسخهٔ قواعد به ۱.۱.۰ ارتقا یافت', () => {
    expect(EVIDENCE_RULES_VERSION).toBe('1.1.0');
  });

  it('RT ثابت + دقت ثابت → بدون خستگی', () => {
    const acc = [true, true, true, true, true, true, true, true, true, true, true, true];
    const rts = [[600, 610, 600, 610, 600, 610], [600, 610, 600, 610, 600, 610]];
    const summary = summaryOf(rts, [acc.slice(0, 6), acc.slice(6)]);
    const dossier = buildEvidenceDossier('gonogo', summary, true);
    expect(dossier.flags.fatigue).toBe(false);
    const drift = dossier.signals.find((s) => s.id === 'rt_drift_pp');
    expect(drift?.value).not.toBeNull();
    expect(drift?.flag).toBe('ok');
  });

  it('کشیدگی RT ≥۲۵٪ با دقت بالا → خستگی یک‌شرطی؛ سیگنال poor و نگه‌داشتن پله', () => {
    const acc = [true, true, true, true, true, true, true, true, true, true, true, true];
    const rts = [[500, 500, 500, 500, 500, 500], [700, 700, 700, 700, 700, 700]];
    const summary = summaryOf(rts, [acc.slice(0, 6), acc.slice(6)]);
    const dossier = buildEvidenceDossier('gonogo', summary, true);
    expect(dossier.flags.fatigue).toBe(true);
    expect(dossier.signals.find((s) => s.id === 'rt_drift_pp')?.flag).toBe('poor');
    expect(dossier.recommendation.action).toBe('hold');
  });

  it('با یک بلوک، کشیدگی تعریف‌نشده می‌ماند و خستگی از RT نمی‌آید', () => {
    const acc = [true, true, true];
    const rts = [[500, 500, 500]];
    const summary = summaryOf(rts, [acc]);
    const dossier = buildEvidenceDossier('gonogo', summary, true);
    expect(dossier.signals.find((s) => s.id === 'rt_drift_pp')?.value).toBeNull();
    expect(dossier.flags.fatigue).toBe(false);
  });
});

describe('گیت نمونهٔ سنجهٔ تداخل استروپ (G5/D3.1)', () => {
  function stroopScored(congruentCorrect: number, congruentRt: number, incongruentCount: number, incRt: number): ScoredAttempt[] {
    const out: ScoredAttempt[] = [];
    for (let i = 0; i < congruentCorrect; i++) out.push(attempt({ itemId: `c${i}`, correct: true, rtMs: congruentRt, congruent: true }));
    for (let i = 0; i < incongruentCount; i++) out.push(attempt({ itemId: `i${i}`, correct: true, rtMs: incRt, congruent: false }));
    return out;
  }

  it('شمار هم‌خوانِ سنجش‌پذیر به‌عنوان سنجهٔ پشتیبان محاسبه می‌شود', () => {
    const scored = stroopScored(10, 800, 6, 1300);
    expect(interferenceCongruentCountOf(scored)).toBe(10);
    expect(computeMetricValue('interference_congruent_n', scored)).toBe(10);
  });

  it('کف پذیرش ۸ هم‌خوان — ثابت مستند', () => {
    expect(INTERFERENCE_MIN_CONGRUENT_RT).toBe(8);
  });

  it('نمونهٔ کم: خط گزارش «نامعتبر — نمونهٔ کم» می‌گیرد، نه عدد تداخل', () => {
    const scored = stroopScored(3, 800, 6, 1300);
    const agg = aggregateActivity({
      kind: 'stroop',
      mission_ref: 'stroop-fa',
      mission_title_fa: null,
      scored,
      evidence: [],
      stage: null
    });
    const line = activityLineFa({ ...agg, band: '7-12' } as unknown as Parameters<typeof activityLineFa>[0]);
    expect(line).toContain('نامعتبر — نمونهٔ کم');
    expect(line).not.toContain('هزینهٔ تداخل ۵۰۰');
  });

  it('نمونهٔ کافی (≥۸ هم‌خوان): عدد تداخل در گزارش می‌آید', () => {
    const scored = stroopScored(10, 800, 6, 1300);
    const agg = aggregateActivity({
      kind: 'stroop',
      mission_ref: 'stroop-fa',
      mission_title_fa: null,
      scored,
      evidence: [],
      stage: null
    });
    const line = activityLineFa({ ...agg, band: '7-12' } as unknown as Parameters<typeof activityLineFa>[0]);
    expect(line).toContain('هزینهٔ تداخل');
    expect(line).not.toContain('نامعتبر');
  });
});

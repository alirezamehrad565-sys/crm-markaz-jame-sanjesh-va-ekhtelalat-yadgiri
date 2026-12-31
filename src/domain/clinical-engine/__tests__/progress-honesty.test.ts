import { describe, expect, it, beforeAll } from 'vitest';
import { createAuditWriter } from '@core/audit';
import { createTestApp, asRole, createStudent, MANAGER_ID, silentLogger } from '../../../test/harness';
import type { Api } from '../../../test/harness';
import { createClinicalEngineService } from '../service';
import {
  evaluateProbeSeries,
  fourPointRuleOf,
  goalLineOf,
  GOAL_LINE_WINDOW_WEEKS,
  olsSlopeOf,
  PROBE_SERIES_WINDOW,
  PROBE_TREND_MIN_POINTS,
  PROBE_TRUNCATION_NOTICE,
  probeVerdictOf
} from '../progress';
import type { ProbePointLike } from '../progress';

const OLD_LABEL = 'داده کافی نیست';
const TREND_LABEL = 'داده کافی نیست — روند از ۴ نقطه به بعد سنجیده می‌شود';

function seriesOf(values: number[]): ProbePointLike[] {
  return values.map((value, i) => ({ value, takenAt: new Date(Date.parse('2025-01-01T09:00:00.000Z') + i * 86400000).toISOString() }));
}

describe('صداقت روند: داوری روند فقط از ۴ نقطه', () => {
  it('ثابت دکترین: حداقل نقاط روند ۴ است', () => {
    expect(PROBE_TREND_MIN_POINTS).toBe(4);
  });

  it('۰ و ۱ نقطه → همان برچسب قبلی «داده کافی نیست»، بدون داوری و بدون پیشنهاد دوز', () => {
    for (const s of [seriesOf([]), seriesOf([42])]) {
      const ev = evaluateProbeSeries(s);
      expect(ev.verdict.key).toBe('insufficient');
      expect(ev.verdict.label).toBe(OLD_LABEL);
      expect(ev.verdict.good).toBe(0);
      expect(ev.monitor.stall.key).toBe('none');
      expect(ev.monitor.stall.label).toBe(OLD_LABEL);
    }
  });

  it('۲ و ۳ نقطه → روند سنجیده نمی‌شود: insufficient با برچسب جدید و بدون پیکان (حتی با شیب تند صعودی)', () => {
    for (const values of [[40, 90], [40, 60, 90]]) {
      const ev = evaluateProbeSeries(seriesOf(values));
      expect(ev.verdict.key).toBe('insufficient');
      expect(ev.verdict.label).toBe(TREND_LABEL);
      expect(ev.verdict.good).toBe(0);
      expect(ev.monitor.stall.key).toBe('none');
    }
    expect(probeVerdictOf(6, 100, 2).key).toBe('insufficient');
    expect(probeVerdictOf(6, 100, 3).key).toBe('insufficient');
    expect(probeVerdictOf(6, 100, 4).key).toBe('improving');
    expect(probeVerdictOf(6, 100, 3).label).toBe(TREND_LABEL);
    expect(probeVerdictOf(6, 100, 1).label).toBe(OLD_LABEL);
  });

  it('تسلط همچنان از دو نقطه پیاپی سنجیده می‌شود و بر «داده کافی نیست» مقدم است', () => {
    const ev = evaluateProbeSeries(seriesOf([80, 82]));
    expect(ev.verdict.key).toBe('insufficient');
    expect(ev.mastery.achieved).toBe(true);
    expect(ev.monitor.stall.key).toBe('none');
    expect(ev.monitor.stall.label).toBe('تسلط تأییدشده');
  });

  it('۴ نقطه → روند مثل قبل سنجیده می‌شود (شیب OLS خام و داوری improving)', () => {
    const values = [45, 52, 60, 68];
    const ev = evaluateProbeSeries(seriesOf(values));
    expect(ev.count).toBe(4);
    expect(ev.slope).toBeCloseTo(olsSlopeOf(values), 12);
    expect(ev.slope).toBeGreaterThan(0);
    expect(ev.verdict.key).toBe('improving');
    expect(ev.verdict.good).toBe(1);
    expect(ev.monitor.fourPoint.key).toBe('insufficient');
    const seven = evaluateProbeSeries(seriesOf([45, 52, 60, 68, 75, 82, 84]));
    expect(seven.verdict.key).toBe('improving');
    expect(seven.mastery.sinceAt).toBe(seriesOf([45, 52, 60, 68, 75, 82, 84])[5].takenAt);
  });

  it('۵ نقطه → روند سنجیده می‌شود ولی قاعدهٔ ۴-نقطه (آخرین چهار نقطه) تا شش داده ناکافی می‌ماند', () => {
    const five = evaluateProbeSeries(seriesOf([40, 41, 40, 41, 55]));
    expect(five.verdict.key).toBe('improving');
    expect(five.monitor.fourPoint.key).toBe('insufficient');
    const eight = fourPointRuleOf(seriesOf([40, 41, 40, 41, 55, 56, 57, 58]));
    expect(eight).toEqual({ key: 'rising', label: '۴-نقطه: صعود', window: 8, above: 4, baseline: 40.5 });
    const lower = evaluateProbeSeries(seriesOf([12, 10, 9, 8]), 3, { direction: 'lower_better' });
    expect(lower.verdict.key).toBe('improving');
    expect(lower.direction).toBe('lower_better');
  });

  it('خط هدف برای هر دو جهت بدون تغییر (از ۲ نقطه، همان گام هفتگی قبلی)', () => {
    const up = goalLineOf(seriesOf([40, 46]), 70);
    expect(up).toEqual({ startAt: seriesOf([40, 46])[0].takenAt, startValue: 40, weeklyGain: 5, windowWeeks: GOAL_LINE_WINDOW_WEEKS, criterion: 70, direction: 'higher_better' });
    const down = goalLineOf(seriesOf([25, 20]), 5, GOAL_LINE_WINDOW_WEEKS, 'lower_better');
    expect(down!.weeklyGain).toBeCloseTo(-20 / 6, 2);
    expect(down!.direction).toBe('lower_better');
    expect(goalLineOf(seriesOf([40]), 70)).toBeNull();
  });
});

interface BadgeBody {
  count: number;
  masteredMetric: string | null;
  truncated?: true;
  truncatedNotice?: string;
}

interface NarrativeBody {
  truncated?: true;
  truncatedNotice?: string;
  paths: { probeTrend: { count: number; first: number | null; last: number | null } | null }[];
}

const METRIC = 'واژه در دقیقه';

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('صداقت روند: پرچم برش پنجرهٔ ۴۰۰ ثبتی در سرویس', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let clinical: ReturnType<typeof createClinicalEngineService>;

  function seedPath(studentId: string): string {
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?, ?, 'dyslexia', 'active', '[]', '[]', ?)`
    ).run(pathId, studentId, MANAGER_ID);
    return pathId;
  }

  function seedProbes(pathId: string, n: number): void {
    const at = '2025-01-01T00:00:00.000Z';
    const insert = A.sql.prepare(
      `INSERT INTO pathway_probes (id, pathway_id, target_key, metric, value, unit, taken_at, taken_by, created_at, updated_at)
       VALUES (?, ?, 'dyslexia', ?, ?, 'واژه', ?, ?, ?, ?)`
    );
    for (let i = 1; i <= n; i++) {
      insert.run(`${pathId}-${i}`, pathId, METRIC, i, new Date(Date.parse('2025-01-06T09:00:00.000Z') + i * 3600000).toISOString(), MANAGER_ID, at, at);
    }
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    clinical = createClinicalEngineService({ db: A.db, audit: createAuditWriter(A.db), logger: silentLogger('probe-window') });
  });

  it('۴۰۱ ثبت → فقط ۴۰۰ ثبت آخر (قدیمی‌ترین حذف) و truncated:true با یک هشدار در بج مسیر، روایت و برگهٔ خانواده', async () => {
    const kid = (await createStudent(mgr)).id;
    const pathId = seedPath(kid);
    seedProbes(pathId, PROBE_SERIES_WINDOW + 1);
    expect(PROBE_SERIES_WINDOW).toBe(400);

    const paths = dataOf<{ probeSummary: BadgeBody | null }[]>(await mgr.get(`/api/students/${kid}/clinical-paths`));
    expect(paths).toHaveLength(1);
    expect(paths[0].probeSummary!.count).toBe(400);
    expect(paths[0].probeSummary!.truncated).toBe(true);
    expect(paths[0].probeSummary!.truncatedNotice).toBe(PROBE_TRUNCATION_NOTICE);

    const narrative = dataOf<NarrativeBody>(await mgr.get(`/api/students/${kid}/clinical-narrative`));
    expect(narrative.truncated).toBe(true);
    expect(narrative.truncatedNotice).toBe(PROBE_TRUNCATION_NOTICE);
    expect(narrative.paths[0].probeTrend!.count).toBe(400);
    expect(narrative.paths[0].probeTrend!.first).toBe(2);
    expect(narrative.paths[0].probeTrend!.last).toBe(401);

    const sheet = await clinical.getFamilyProgressSheet(kid, null);
    expect(sheet.truncated).toBe(true);
    expect(sheet.truncatedNotice).toBe(PROBE_TRUNCATION_NOTICE);
    expect(sheet.paths).toHaveLength(1);
    expect(sheet.paths[0].points).toHaveLength(400);
    expect(sheet.paths[0].points[0].value).toBe(2);
    expect(sheet.paths[0].points[399].value).toBe(401);

    const single = dataOf<{ metrics: { points: unknown[] }[]; total: number }>(await mgr.get(`/api/clinical-paths/${pathId}/probes`));
    expect(single.total).toBe(401);
    expect(single.metrics[0].points).toHaveLength(401);
  });

  it('دقیقاً ۴۰۰ ثبت → مرز بدون پرچم؛ سری کوتاه (۳ ثبت) هم بدون پرچم', async () => {
    const edgeKid = (await createStudent(mgr)).id;
    seedProbes(seedPath(edgeKid), PROBE_SERIES_WINDOW);
    const edgePaths = dataOf<{ probeSummary: BadgeBody | null }[]>(await mgr.get(`/api/students/${edgeKid}/clinical-paths`));
    expect(edgePaths[0].probeSummary!.count).toBe(400);
    expect(edgePaths[0].probeSummary).not.toHaveProperty('truncated');
    const edgeSheet = await clinical.getFamilyProgressSheet(edgeKid, null);
    expect(edgeSheet.paths[0].points).toHaveLength(400);
    expect(edgeSheet).not.toHaveProperty('truncated');

    const smallKid = (await createStudent(mgr)).id;
    seedProbes(seedPath(smallKid), 3);
    const smallPaths = dataOf<{ probeSummary: BadgeBody | null }[]>(await mgr.get(`/api/students/${smallKid}/clinical-paths`));
    expect(smallPaths[0].probeSummary!.count).toBe(3);
    expect(smallPaths[0].probeSummary).not.toHaveProperty('truncated');
    const smallNarrative = dataOf<NarrativeBody>(await mgr.get(`/api/students/${smallKid}/clinical-narrative`));
    expect(smallNarrative).not.toHaveProperty('truncated');
    expect(smallNarrative.paths[0].probeTrend!.count).toBe(3);
  });
});

import { describe, it, expect } from 'vitest';
import { bandCapOf, gameKindOf, itemInStageFor, stageByIndex, stageOutcomeFor } from '../stages';
import { GAME_KIND_IDS, GAME_KINDS } from '../registry';
import type { StageItemLike } from '../registry';
import type { GameKind } from '../stages';
import { activityLineFa, scoreActivityForAge } from '../results';
import type { ActivityAggregate, ActivityMetricValue, AgeScoredActivity } from '../results';

const metric = (id: string, value: number): ActivityMetricValue => ({
  metric_id: id,
  title_fa: id,
  value,
  unit: 'percent',
  higher_is_better: true,
  probe_count: 6,
  defined: true
});

const aggOf = (kind: GameKind, metrics: ActivityMetricValue[]): ActivityAggregate => ({
  kind,
  mission_ref: 'numsense_m1',
  mission_title_fa: 'مأموریت حس عدد',
  activity_index: null,
  attempt_count: 6,
  probe_count: 6,
  metrics,
  zero_denominator: [],
  rt: { median: null, mean: null, sd: null, cv: null, count: 0 },
  stage: null
});

const agedOf = (kind: GameKind, metrics: ActivityMetricValue[]): AgeScoredActivity => scoreActivityForAge(aggOf(kind, metrics), 9);

describe('حس‌عدد کامل — دو نوع‌بازی تازه در رجیستری', () => {
  it('numcompare و mathfacts شناسنامه دارند و با gameKindOf شناخته می‌شوند', () => {
    expect((GAME_KIND_IDS as readonly string[])).toContain('numcompare');
    expect((GAME_KIND_IDS as readonly string[])).toContain('mathfacts');
    expect(gameKindOf('numcompare')).toBe('numcompare');
    expect(gameKindOf('mathfacts')).toBe('mathfacts');
    expect(GAME_KINDS.numcompare.rt_floor_ms).toBe(200);
    expect(GAME_KINDS.mathfacts.rt_floor_ms).toBe(200);
    expect(GAME_KINDS.numcompare.timed_choice).toBe(true);
    expect(GAME_KINDS.mathfacts.timed_choice).toBe(true);
    expect(GAME_KINDS.numcompare.engine_metrics).toEqual([]);
    expect(GAME_KINDS.mathfacts.engine_metrics).toEqual([]);
  });

  it('قاعدهٔ گذار هر دو ACCURACY_STAGE_RULE است — ۶۵ گذار، ۷۸ دوستاره، ۸۸ سه‌ستاره', () => {
    const kinds = ['numcompare', 'mathfacts'] as const;
    for (const kind of kinds) {
      const rule = GAME_KINDS[kind].stage_rule;
      expect(rule.pass.value).toBe(65);
      expect(rule.star2.value).toBe(78);
      expect(rule.star3.value).toBe(88);
      const summary = { pct: { correct_go: null, correct_nogo: null, accuracy: 88 } };
      expect(stageOutcomeFor(kind, summary).stars).toBe(3);
      expect(stageOutcomeFor(kind, { ...summary, pct: { correct_go: null, correct_nogo: null, accuracy: 70 } }).stars).toBe(1);
      expect(stageOutcomeFor(kind, { ...summary, pct: { correct_go: null, correct_nogo: null, accuracy: 60 } }).passed).toBe(false);
    }
  });

  it('نردبان هر دو پنج‌مرحله‌ای با overrides تهی — و سقف باند ۴–۶ روی s3', () => {
    expect(GAME_KINDS.numcompare.stageList('7-12').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    expect(GAME_KINDS.mathfacts.stageList('7-12').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    for (const s of GAME_KINDS.numcompare.stageList('7-12')) expect(s.overrides).toEqual({});
    for (const s of GAME_KINDS.mathfacts.stageList('7-12')) expect(s.overrides).toEqual({});
    expect(stageByIndex('7-12', 5, 'numcompare')!.title_fa).toBe('قهرمان گله‌ها');
    expect(stageByIndex('7-12', 5, 'mathfacts')!.title_fa).toBe('قهرمان قطار');
    expect(bandCapOf('numcompare', '4-6')).toBe(3);
    expect(bandCapOf('mathfacts', '4-6')).toBe(3);
    expect(bandCapOf('numcompare', '7-12')).toBeNull();
    expect(bandCapOf('mathfacts', '7-12')).toBeNull();
  });

  it('پیش‌ماندهٔ آیتم: پروب همه‌جا، باند train طبق جدول، آیتم بی‌باند همه‌جا', () => {
    const banded = (band: string, phase = 'train'): StageItemLike => ({ stim: { band }, phase });
    const kinds = ['numcompare', 'mathfacts'] as const;
    for (const kind of kinds) {
      expect(itemInStageFor(kind, banded('a'), 's1')).toBe(true);
      expect(itemInStageFor(kind, banded('b'), 's1')).toBe(false);
      expect(itemInStageFor(kind, banded('b'), 's2')).toBe(true);
      expect(itemInStageFor(kind, banded('d'), 's4')).toBe(true);
      expect(itemInStageFor(kind, { stim: {}, phase: 'train' } as StageItemLike, 's1')).toBe(true);
      expect(itemInStageFor(kind, banded('a', 'probe'), 's1')).toBe(true);
      expect(itemInStageFor(kind, banded('a'), null)).toBe(true);
      expect(itemInStageFor(kind, banded('a'), 'unknown')).toBe(true);
    }
  });
});

describe('خط گزارش و امتیاز باندی دو بازی تازه — هرگز به شاخهٔ شولته نمی‌افتند', () => {
  it('خط فعالیت numcompare با دقت و هویت فارسی خودش', () => {
    const line = activityLineFa(agedOf('numcompare', [metric('accuracy_numcompare', 90)]));
    expect(line).toContain('مقایسهٔ گله‌ها');
    expect(line).toContain('دقت ۹۰٪');
    expect(line).not.toContain('شولته');
    expect(line).not.toContain('undefined');
  });

  it('خط فعالیت mathfacts با نگاشت accuracy_facts_math', () => {
    const line = activityLineFa(agedOf('mathfacts', [metric('accuracy_facts_math', 82)]));
    expect(line).toContain('قطار حساب');
    expect(line).toContain('دقت ۸۲٪');
    expect(line).not.toContain('شولته');
    expect(line).not.toContain('undefined');
  });

  it('امتیاز اصلی از دقت همان بازی می‌آید — accuracy_schulte تهی نمره را صفر نمی‌کند', () => {
    const nc = agedOf('numcompare', [metric('accuracy_numcompare', 90)]);
    expect(nc.band_score).toBe(91.67);
    const mf = agedOf('mathfacts', [metric('accuracy_facts_math', 82)]);
    expect(mf.band_score).toBe(81);
    expect(nc.band_label_fa).not.toBeNull();
  });

  it('بی‌سنجه: خط فعالیت «تعریف‌نشده» با نام فارسی خود بازی — نه شولته', () => {
    const line = activityLineFa(agedOf('numcompare', []));
    expect(line).toContain('سنجه‌های مقایسهٔ گله‌ها تعریف‌نشده');
    const lineMf = activityLineFa(agedOf('mathfacts', []));
    expect(lineMf).toContain('سنجه‌های قطار حساب تعریف‌نشده');
  });
});

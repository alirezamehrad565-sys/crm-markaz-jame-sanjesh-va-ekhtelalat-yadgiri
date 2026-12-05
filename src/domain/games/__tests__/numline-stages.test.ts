import { describe, it, expect } from 'vitest';
import {
  NUMLINE_STAGE_THRESHOLDS,
  NUMLINE_STAGE_MAX,
  STAGE_RULES_VERSION,
  bandCapOf,
  gameKindOf,
  numlineItemInStage,
  stageOutcomeFor,
  stageOutcomeNumline,
  stageProgressOfKind,
  stageByIndex,
  stageById,
  currentStageOf,
  stageProgressOf
} from '../stages';
import { GAME_KINDS } from '../registry';
import type { StageHistoryRow } from '../stages';

const row = (over: Partial<StageHistoryRow>): StageHistoryRow =>
  ({ stage_id: 's1', validity: 'valid', correct_go_pct: null, correct_nogo_pct: null, ...over });

describe('آستانه‌های گذار خط عددی — وضعیت proposed تا پیلوت مرکز', () => {
  it('نتیجهٔ مرحله از دقت — سه‌ستاره/دوستاره/یک‌ستاره/عدم‌گذار', () => {
    expect(stageOutcomeNumline(90).stars).toBe(3);
    expect(stageOutcomeNumline(80).stars).toBe(2);
    expect(stageOutcomeNumline(70).stars).toBe(1);
    expect(stageOutcomeNumline(70).passed).toBe(true);
    expect(stageOutcomeNumline(60).passed).toBe(false);
    expect(stageOutcomeNumline(60).stars).toBe(0);
    expect(stageOutcomeNumline(null).stars).toBe(0);
    expect(stageOutcomeNumline(88).stars).toBe(3);
    expect(stageOutcomeNumline(65).passed).toBe(true);
  });

  it('راهنمای نوع‌بازی — گونوگو و خط عددی ملاک‌های خودشان را می‌گیرند، هرگز مخلوط نمی‌شوند', () => {
    const summaryNum = { pct: { correct_go: null, correct_nogo: null, accuracy: 92 } };
    expect(stageOutcomeFor('numline', summaryNum).stars).toBe(3);
    expect(stageOutcomeFor('gonogo', summaryNum).stars).toBe(0);
    const summaryGo = { pct: { correct_go: 95, correct_nogo: 90, accuracy: 95 } };
    expect(stageOutcomeFor('gonogo', summaryGo).stars).toBe(3);
    expect(stageOutcomeFor('numline', summaryGo).stars).toBe(3);
  });

  it('بامپ نسخهٔ قواعد — ۱.۹.۲ با نردبان شش‌مرحله‌ای (s6 سه‌گانه: گونوگو/خط عددی/شولته، باند ۷–۱۲)؛ آستانه‌های خط عددی عیناً مانده', () => {
    expect(STAGE_RULES_VERSION).toBe('1.9.2');
    expect(NUMLINE_STAGE_THRESHOLDS).toEqual({ pass: 65, star2: 78, star3: 88 });
  });
});

describe('پیش‌ماندهٔ آیتم در جادهٔ مرحله', () => {
  const ranged = (max: number) => ({ range: [0, max] } as { range: [number, number] });

  it('سقف جادهٔ هر مرحله — s1..s6؛ s5 هم‌سقف s4 می‌ماند تا استخر «قهرمان‌ها» عیناً امروز بماند', () => {
    expect(NUMLINE_STAGE_MAX).toEqual({ s1: 10, s2: 20, s3: 50, s4: 100, s5: 100, s6: 1000 });
  });

  it('آیتم‌ها با گسترهٔ خود در مرحله می‌مانند — سقف شامل، بیش‌سقف حذف', () => {
    expect(numlineItemInStage(ranged(10), 's1')).toBe(true);
    expect(numlineItemInStage(ranged(20), 's1')).toBe(false);
    expect(numlineItemInStage(ranged(20), 's2')).toBe(true);
    expect(numlineItemInStage(ranged(100), 's4')).toBe(true);
    expect(numlineItemInStage(ranged(100), 's5')).toBe(true);
    expect(numlineItemInStage(ranged(10), 's5')).toBe(true);
    expect(numlineItemInStage(ranged(100), 's6')).toBe(true);
    expect(numlineItemInStage(ranged(1000), 's5')).toBe(false);
    expect(numlineItemInStage(ranged(1000), 's6')).toBe(true);
  });

  it('بی‌مرحله/مرحلهٔ ناشناخته = همهٔ آیتم‌ها (سازگاری جلسه‌های قدیمی)', () => {
    expect(numlineItemInStage(ranged(100), null)).toBe(true);
    expect(numlineItemInStage(ranged(100), 'unknown')).toBe(true);
    expect(numlineItemInStage({ range: undefined }, 's2')).toBe(false);
  });
});

describe('پیشرفت مسیر خط عددی از تاریخچه', () => {
  it('گذار مرحله‌ای با دقت — قدم‌به‌قدم بدون پرش؛ بهترین ستاره حفظ می‌شود', () => {
    const history: StageHistoryRow[] = [
      row({ stage_id: 's1', accuracy: 92 }),
      row({ stage_id: 's2', accuracy: 66 }),
      row({ stage_id: 's2', accuracy: 80 }),
      row({ stage_id: 's2', accuracy: 55 }),
      row({ stage_id: 's3', accuracy: 70, validity: 'partial' })
    ];
    const prog = stageProgressOfKind('numline', history);
    expect(prog.unlocked_index).toBe(3);
    expect(prog.best.s1.stars).toBe(3);
    expect(prog.best.s2.stars).toBe(2);
    expect(prog.best.s3).toBeUndefined();
    expect(prog.stars_total).toBe(5);
  });

  it('تاریخچهٔ بدون دقت (جلسه‌های گونوگو) برای خط عددی ستاره نمی‌سازد — ملاک مخلوط ممنوع', () => {
    const history: StageHistoryRow[] = [
      row({ stage_id: 's1', correct_go_pct: 95, correct_nogo_pct: 90 })
    ];
    const prog = stageProgressOfKind('numline', history);
    expect(prog.unlocked_index).toBe(1);
    expect(prog.stars_total).toBe(0);
    expect(stageProgressOf(history).unlocked_index).toBe(2);
  });
});

describe('عنوان‌های جاده‌ها — مرحله‌های نوع‌بازی‌آگاه', () => {
  it('خط عددی: جادهٔ کوچک تا جادهٔ قهرمان‌ها؛ گونوگو: گرم‌کردن تا قهرمان', () => {
    expect(stageByIndex('7-12', 1, 'numline')?.title_fa).toBe('جادهٔ کوچک');
    expect(stageByIndex('7-12', 5, 'numline')?.title_fa).toBe('جادهٔ قهرمان‌ها');
    expect(stageByIndex('7-12', 6, 'numline')?.title_fa).toBe('جادهٔ هزارها');
    expect(stageByIndex('7-12', 1)?.title_fa).toBe('گرم‌کردن');
    expect(stageById('7-12', 's3', 'numline')?.title_fa).toBe('جادهٔ بلند');
    expect(stageById('7-12', 's3')?.title_fa).toBe('تندتر');
  });

  it('مرحلهٔ فعال از نوع‌بازی — کلید خاموشی بالاتر از این توابع نیست این‌جا', () => {
    const prog = stageProgressOfKind('numline', [row({ stage_id: 's1', accuracy: 90 })]);
    expect(currentStageOf(prog, '7-12', 'numline')?.title_fa).toBe('جادهٔ شهر');
  });

  it('نوع‌بازی از mission.game — ناشناخته = گونوگو (سازگاری بسته‌های قدیمی)', () => {
    expect(gameKindOf('numline')).toBe('numline');
    expect(gameKindOf('gonogo')).toBe('gonogo');
    expect(gameKindOf(undefined)).toBe('gonogo');
    expect(gameKindOf('xyz')).toBe('gonogo');
  });

  it('آستانه‌های خط عددی پیشنهاد کارشناس‌اند — honest proposed', () => {
    expect(NUMLINE_STAGE_THRESHOLDS).toEqual({ pass: 65, star2: 78, star3: 88 });
  });

  it('سقف باند خط عددی — کودک ۴–۶ تا جادهٔ بلند (سقف ۵۰)؛ باند ۷–۱۲ تا سقف بانک', () => {
    expect(GAME_KINDS.numline.levers.band_caps).toEqual({ '4-6': 3, '7-12': null });
    expect(bandCapOf('numline', '4-6')).toBe(3);
    expect(bandCapOf('numline', '7-12')).toBeNull();
  });
});

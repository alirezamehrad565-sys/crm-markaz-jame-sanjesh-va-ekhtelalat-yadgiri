import { describe, expect, it } from 'vitest';
import {
  answerDisplayOf,
  computeMetricValue,
  interferenceMsOf,
  scoreAttempt,
  type ScoredAttempt
} from '../pure';
import {
  flankerItemInStage,
  gameKindOf,
  scanStageWaveMs,
  stageOutcomeFor,
  stroopItemInStage,
  type GameKind
} from '../stages';
import { buildEvidenceDossier, EVIDENCE_RULES_VERSION } from '../evidence';
import { summarizeAttempts } from '../scoring';
import type { MissionConfig, MissionItem } from '../types';

const MISSION: MissionConfig = { id: 'm1', game: 'stroop', goal: 'stroop_attention', metric: 'accuracy_stroop', items: [] };


const stroopItem: MissionItem = {
  id: 'st1', phase: 'probe', type: 'stroop',
  prompt: 'رنگ جوهر را لمس کن.',
  options: ['blue', 'red'] as unknown as MissionItem['options'],
  correct: 0,
  stim: { word: 'قرمز', ink: 'blue', window_ms: 3600, congruent: false, band: 'c' }
};

describe('نمره‌دهی استروپ (۱.۲۵.۳۲)', () => {
  it('لمس رنگ جوهر درست', () => {
    const s = scoreAttempt(stroopItem, MISSION, { option: 0 }, 1450);
    expect(s.correct).toBe(true);
    expect(s.omission).toBe(false);
    expect(s.timedOut).toBe(false);
    expect(s.congruent).toBe(false);
    expect(s.rtValid).toBe(true);
  });

  it('لمس معنی واژه (تله) = نادرست؛ بی‌پاسخ پنجره = اُمیشن و timedOut', () => {
    const wrong = scoreAttempt(stroopItem, MISSION, { option: 1 }, 1800);
    expect(wrong.correct).toBe(false);
    const miss = scoreAttempt(stroopItem, MISSION, { option: null, timed_out: true }, null);
    expect(miss.correct).toBe(false);
    expect(miss.omission).toBe(true);
    expect(miss.timedOut).toBe(true);
    expect(miss.rtMs).toBeNull();
  });

  it('کنگرنت از stim.congruent پرچم می‌خورد — مبنای سنجهٔ تداخل', () => {
    const cong: MissionItem = { ...stroopItem, id: 'st2', stim: { ...stroopItem.stim, congruent: true, word: 'آبی', ink: 'blue' } };
    const s = scoreAttempt(cong, MISSION, { option: 0 }, 900);
    expect(s.congruent).toBe(true);
    expect(s.correct).toBe(true);
  });

  it('کف ۲۰۰ms — زیر کف = rt نامعتبر', () => {
    const s = scoreAttempt(stroopItem, MISSION, { option: 0 }, 120);
    expect(s.rtValid).toBe(false);
  });
});


const flankerItem: MissionItem = {
  id: 'fl1', phase: 'probe', type: 'flanker',
  prompt: 'فقط نگاه گرگ وسط را دنبال کن.',
  correct: 1,
  stim: { arrows: ['L', 'R', 'L', 'R', 'L'], window_ms: 2800, cond: 'incongruent' }
};

describe('نمره‌دهی فلانکر (۱.۲۵.۳۲)', () => {
  it('پاسخ به جهت مرکز درست؛ فلانکر مخالف مرکز = ناهم‌خوان', () => {
    const s = scoreAttempt(flankerItem, MISSION, { option: 1 }, 1100);
    expect(s.correct).toBe(true);
    expect(s.congruent).toBe(false);
  });
  it('فریب فلانکرها = نادرست؛ بی‌پاسخ = اُمیشن', () => {
    expect(scoreAttempt(flankerItem, MISSION, { option: 0 }, 1500).correct).toBe(false);
    const miss = scoreAttempt(flankerItem, MISSION, { option: null, timed_out: true }, null);
    expect(miss.correct).toBe(false);
    expect(miss.omission).toBe(true);
  });
});


describe('سنجه‌های تداخل استروپ/فلانکر (۱.۲۵.۳۲)', () => {
  const mk = (id: string, congruent: boolean, rt: number | null, correct: boolean): ScoredAttempt => ({
    itemId: id, phase: 'probe', correct, rtMs: rt, rtValid: rt === null || rt >= 200, congruent
  });

  it('interference_ms = میانهٔ ناهم‌خوان − میانهٔ هم‌خوان؛ هر سمت ≥۲ RT', () => {
    const scored: ScoredAttempt[] = [
      mk('a1', true, 800, true), mk('a2', true, 1000, true),
      mk('b1', false, 1300, true), mk('b2', false, 1500, true)
    ];
    expect(interferenceMsOf(scored)).toBe(500);
  });

  it('یک سمت کم‌داده = null (قاعدهٔ صادقانه)', () => {
    expect(interferenceMsOf([mk('a1', true, 800, true), mk('b1', false, 1300, true)])).toBeNull();
    expect(interferenceMsOf([])).toBeNull();
  });

  it('فرمول‌های congruent_acc/incongruent_acc در رجیستری محاسبه می‌شوند', () => {
    const scored: ScoredAttempt[] = [
      mk('a1', true, 800, true), mk('a2', true, 900, false), mk('a3', true, 1000, true),
      mk('b1', false, 1300, true), mk('b2', false, 1500, true)
    ];
    expect(computeMetricValue('congruent_acc', scored)).toBe(66.67);
    expect(computeMetricValue('incongruent_acc', scored)).toBe(100);
    expect(computeMetricValue('interference_ms', scored)).toBe(500);
  });
});


describe('answerDisplayOf سه بازی تازه', () => {
  it('استروپ: برچسب فارسی رنگ جوهر', () => {
    expect(answerDisplayOf(stroopItem)).toBe('آبی');
  });
  it('فلانکر: چپ/راست', () => {
    expect(answerDisplayOf(flankerItem)).toBe('راست');
    expect(answerDisplayOf({ ...flankerItem, correct: 0 })).toBe('چپ');
  });
});


describe('نوع‌بازی و ملاک گذار سه بازی تازه', () => {
  it('gameKindOf نوع‌های شناخته‌شده را می‌شناسد — trail حذف‌شده به گونوگو برمی‌گردد', () => {
    expect(gameKindOf('stroop')).toBe('stroop');
    expect(gameKindOf('flanker')).toBe('flanker');
    expect(gameKindOf('trail')).toBe('gonogo');
    expect(gameKindOf('maghrur')).toBe('gonogo');
  });

  it('ملاک گذار نوع‌ها بر دقت — ۶۵/۷۸/۸۸؛ گذار ن‌پشت دومرحله‌ای است (دقت «و» نرخ hit همسان‌ها ≥۵۰٪)', () => {
    const pct = (a: number | null) => ({ correct_go: null, correct_nogo: null, accuracy: a });
    const nb = (acc: number | null, hit: number | null) => ({ pct: pct(acc), nback: { match_pct: hit } });
    expect(stageOutcomeFor('stroop', { pct: pct(64) }).passed).toBe(false);
    expect(stageOutcomeFor('flanker', { pct: pct(65) }).passed).toBe(true);
    expect(stageOutcomeFor('nback', nb(78, 60)).stars).toBe(2);
    expect(stageOutcomeFor('nback', nb(88, 100)).stars).toBe(3);
    expect(stageOutcomeFor('nback', nb(78, 40)).passed).toBe(false);
    expect(stageOutcomeFor('nback', { pct: pct(78) }).passed).toBe(false);
  });

  it('فیلتر بانک استروپ بر گروه stim.band', () => {
    const a = { stim: { band: 'a' } };
    const d = { stim: { band: 'd' } };
    expect(stroopItemInStage(a, 's1')).toBe(true);
    expect(stroopItemInStage(d, 's1')).toBe(false);
    expect(stroopItemInStage(d, 's4')).toBe(true);
    expect(stroopItemInStage(d, 's5')).toBe(true);
    expect(stroopItemInStage({ stim: {} }, 's1')).toBe(true);
  });

  it('فیلتر فلانکر بر گروه stim.band + بازگشت ساختاری برای بانک بی‌گروه', () => {
    const calm = { stim: { arrows: ['L', 'L', 'L'] } };
    const one = { stim: { arrows: ['R', 'L', 'R', 'R', 'R'] } };
    const three = { stim: { arrows: ['L', 'L', 'R', 'L', 'R'] } };
    const four = { stim: { arrows: ['L', 'L', 'R', 'L', 'L'] } };
    expect(flankerItemInStage(calm, 's1')).toBe(true);
    expect(flankerItemInStage(one, 's1')).toBe(false);
    expect(flankerItemInStage(one, 's2')).toBe(true);
    expect(flankerItemInStage(three, 's3')).toBe(true);
    expect(flankerItemInStage(three, 's2')).toBe(false);
    expect(flankerItemInStage(four, 's4')).toBe(true);
    expect(flankerItemInStage(four, 's3')).toBe(false);
    const bandA = { stim: { arrows: ['L', 'R', 'L'], band: 'a' } };
    const bandP = { stim: { arrows: ['L', 'L', 'L'], band: 'p' } };
    expect(flankerItemInStage(bandA, 's1')).toBe(true);
    expect(flankerItemInStage(bandP, 's1')).toBe(true);
    expect(flankerItemInStage(bandP, 's3')).toBe(true);
    expect(flankerItemInStage(bandP, 's5')).toBe(true);
  });
});


describe('scanStageWaveMs (۱.۲۵.۳۲)', () => {
  // موج ۱.۲۷.۱۶۷ — حملهٔ جاسوس‌ها محصول نهایی (دستور کارفرما «مراحل پیشرفته‌تر بشن»): سقف پنجرهٔ مرحله‌ای متناسب با نردبان تراکم
  // سخاوتمندانه بالا رفت (۲۲/۱۹/۱۷/۱۵/۱۳ → ۲۴/۲۶/۲۸/۳۰/۳۰ هزارم‌ثانیه) — هیچ موج authored بانک کنونی دیگر قیچی نمی‌شود؛ قاعدهٔ min(authored, سقف) ثابت.
  it('کمینهٔ زمان authored و سقف مرحله — کودک هرگز سریع‌تر از بانک نمی‌شود', () => {
    expect(scanStageWaveMs(25000, 's1')).toBe(24000);
    expect(scanStageWaveMs(16000, 's1')).toBe(16000);
    expect(scanStageWaveMs(20000, 's5')).toBe(20000);
  });
  it('بی‌مرحله/مرحلهٔ ناشناخته = null — عیناً آیتم authored', () => {
    expect(scanStageWaveMs(20000, null)).toBeNull();
    expect(scanStageWaveMs(20000, 's9')).toBeNull();
  });
});


describe('buildEvidenceDossier (۱.۲۵.۳۲)', () => {
  const baseSummary = summarizeAttempts([
    { itemId: 'p1', phase: 'probe', correct: true, rtMs: 900, rtValid: true, isGo: true, commission: false, omission: false }
  ], [], 24);

  it('نسخهٔ قواعد ثبت می‌شود و توصیهٔ گذار بی‌رقارت است', () => {
    const d = buildEvidenceDossier('scan', baseSummary, true);
    expect(d.rules_version).toBe(EVIDENCE_RULES_VERSION);
    expect(d.recommendation.action).toBe('promote');
    expect(d.flags.fatigue).toBe(false);
    expect(d.signals.length).toBeGreaterThanOrEqual(5);
  });

  it('ناگذرانده = review؛ بی‌سرزنش', () => {
    const d = buildEvidenceDossier('stroop', baseSummary, false);
    expect(d.recommendation.action).toBe('review');
    expect(d.recommendation.reason_fa).not.toContain('شکست');
  });

  it('افت دقت انتهای جلسه = پرچم خستگی و توصیهٔ تکرار آرام', () => {
    const rows: ScoredAttempt[] = [];
    for (let i = 0; i < 24; i++) rows.push({ itemId: 'x' + i, phase: 'probe', correct: true, rtMs: 900, rtValid: true, isGo: true });
    for (let i = 24; i < 48; i++) rows.push({ itemId: 'x' + i, phase: 'probe', correct: false, rtMs: 950, rtValid: true, isGo: true });
    for (let i = 48; i < 72; i++) rows.push({ itemId: 'x' + i, phase: 'probe', correct: false, rtMs: 980, rtValid: true, isGo: true });
    const s = summarizeAttempts(rows, [], 24);
    const d = buildEvidenceDossier('gonogo', s, true);
    expect(d.flags.fatigue).toBe(true);
    expect(d.recommendation.action).toBe('hold');
    const driftSignal = d.signals.find((x) => x.id === 'accuracy_drift_pp');
    expect(driftSignal?.value).toBeLessThanOrEqual(-20);
  });

  it('بی‌پاسخی پنجره فقط برای انتخاب زمان‌دار تعریف می‌شود', () => {
    const d1 = buildEvidenceDossier('gonogo', baseSummary, false);
    expect(d1.signals.find((x) => x.id === 'window_miss_pct')?.value).toBeNull();
    const rows: ScoredAttempt[] = [
      { itemId: 's1', phase: 'probe', correct: true, rtMs: 900, rtValid: true, congruent: true, omission: false },
      { itemId: 's2', phase: 'probe', correct: false, rtMs: null, rtValid: true, congruent: false, omission: true, timedOut: true }
    ];
    const s2 = summarizeAttempts(rows, [], 24);
    const d2 = buildEvidenceDossier('stroop', s2, false);
    const miss = d2.signals.find((x) => x.id === 'window_miss_pct');
    expect(miss?.value).toBe(50);
    expect(d2.flags.disengagement).toBe(true);
  });
});

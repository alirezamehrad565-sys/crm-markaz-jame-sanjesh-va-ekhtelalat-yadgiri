import { describe, expect, it } from 'vitest';
import {
  EXERCISE_BRIDGE_CHIP_KEY,
  EXERCISE_BRIDGE_CHIP_LABEL,
  exerciseBridgeForProbeCalc,
  exerciseBridgeForProbeRead,
  exerciseBridgeForProbeWrite
} from '../exercise-bridge.config';
import { analyzeProbeCalcV2, analyzeProbeReadV2, analyzeProbeWriteV2 } from '../probe-v2';
import { isValidFocusKey } from '@domain/exercise-bank';

const allSuggestions = [
  exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: true, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: true, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: true, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: true }),
  exerciseBridgeForProbeRead({ dominantError: 'هجی/بخش‌خوانی', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: 'حدس از شکل', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: 'گیر در کسره اضافه/بی‌اعرابی', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeRead({ dominantError: 'روان ولی بی‌درک', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 100, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 100, visualMotorPct: 0, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 100, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 100, profileOn: true, quality: '', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: false, quality: 'خستگی دست', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: false, quality: 'ناخوانا', transcriptionSlow: false }),
  exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: false, quality: 'خوانا', transcriptionSlow: true }),
  exerciseBridgeForProbeCalc({ factsDrill: true, numberSenseWeak: false, wordProblem: '' }),
  exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: true, wordProblem: '' }),
  exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'بی‌راه‌حل' }),
  exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'با تصویر/جسم ملموس' }),
  exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'با توضیح کلامی' })
].filter((s): s is NonNullable<typeof s> => s !== null);

describe('پل تمرین — تک‌تک پیشنهادها به کلید هدف واقعی بانک تمرین می‌رسند', () => {
  it('همه focusKeys در درخت هدف بانک معتبرند', () => {
    expect(allSuggestions.length).toBeGreaterThanOrEqual(18);
    for (const s of allSuggestions) {
      expect(s.focusKeys.length).toBeGreaterThan(0);
      for (const key of s.focusKeys) expect(isValidFocusKey(key)).toBe(true);
    }
  });

  it('برچسب چیپ قراردادی «پیشنهاد کمکی — نیاز به تأیید متخصص» است', () => {
    expect(EXERCISE_BRIDGE_CHIP_LABEL).toBe('پیشنهاد کمکی — نیاز به تأیید متخصص');
    expect(EXERCISE_BRIDGE_CHIP_KEY).toBe('chip_bridge_exercise');
  });
});

describe('نگاشت خطای غالب نوشتن — تگ تمرین درست', () => {
  it('آوایی غالب → واج‌شناسی', () => {
    expect(exerciseBridgeForProbeWrite({ phoneticPct: 100, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false })?.focusKeys).toEqual(['lang_phonology']);
  });
  it('هم‌آوا غالب → حافظه دیداری (تمرین هم‌آوا)', () => {
    const s = exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 100, visualMotorPct: 0, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false });
    expect(s?.focusKeys).toEqual(['memory_visual']);
    expect(s?.labelFa).toContain('هم‌آوا');
  });
  it('چسبندگی/فضایی غالب → هماهنگی چشم و دست + دست‌خط', () => {
    expect(exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 100, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false })?.focusKeys).toEqual(['perception_visomotor', 'handwriting_tidy']);
  });
  it('قاعده‌ای غالب → قاعدهٔ نگارشی', () => {
    expect(exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 100, profileOn: true, quality: '', transcriptionSlow: false })?.focusKeys).toEqual(['spelling']);
  });
  it('بیشترین سهم تعیین‌کننده است؛ کیفیت خستگی دست بر الگو مقدم است', () => {
    const byShare = exerciseBridgeForProbeWrite({ phoneticPct: 30, homophonePct: 60, visualMotorPct: 10, rulePct: 0, profileOn: true, quality: '', transcriptionSlow: false });
    expect(byShare?.focusKeys).toEqual(['memory_visual']);
    const hand = exerciseBridgeForProbeWrite({ phoneticPct: 100, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: true, quality: 'خستگی دست', transcriptionSlow: false });
    expect(hand?.focusKeys).toEqual(['handwriting_tidy']);
  });
  it('رونویسی کند → روانی‌نویسی؛ بدون هیچ سیگنال → پیشنهاد نیست', () => {
    expect(exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: false, quality: 'خوانا', transcriptionSlow: true })?.focusKeys).toEqual(['handwriting_tidy']);
    expect(exerciseBridgeForProbeWrite({ phoneticPct: 0, homophonePct: 0, visualMotorPct: 0, rulePct: 0, profileOn: false, quality: 'خوانا', transcriptionSlow: false })).toBeNull();
  });
});

describe('نگاشت خطای غالب خواندن — تگ تمرین درست', () => {
  it('شبه‌واژه/رمزگشایی → آوایی + رمزگشایی', () => {
    expect(exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: true, fluencyBelowExpectation: false, comprehensionWeak: false })?.focusKeys).toEqual(['lang_phonology', 'reading_decode']);
  });
  it('روانی خواندن زیر انتظار → خودکارسازی', () => {
    expect(exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: true, comprehensionWeak: false })?.focusKeys).toEqual(['fluency_auto']);
  });
  it('درک ضعیف → درک مطلب', () => {
    expect(exerciseBridgeForProbeRead({ dominantError: '', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: true })?.focusKeys).toEqual(['lang_comprehension']);
  });
  it('خطای غالب هجی/بخش‌خوانی → روانی؛ حدس از شکل و کسره اضافه → رمزگشایی؛ روان ولی بی‌درک → درک', () => {
    expect(exerciseBridgeForProbeRead({ dominantError: 'هجی/بخش‌خوانی', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false })?.focusKeys).toEqual(['fluency_auto']);
    expect(exerciseBridgeForProbeRead({ dominantError: 'حدس از شکل', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false })?.focusKeys).toEqual(['lang_phonology', 'reading_decode']);
    expect(exerciseBridgeForProbeRead({ dominantError: 'گیر در کسره اضافه/بی‌اعرابی', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false })?.focusKeys).toEqual(['lang_phonology', 'reading_decode']);
    expect(exerciseBridgeForProbeRead({ dominantError: 'روان ولی بی‌درک', decodeWeak: false, pseudoWeak: false, fluencyBelowExpectation: false, comprehensionWeak: false })?.focusKeys).toEqual(['lang_comprehension']);
  });
});

describe('نگاشت حساب — تگ تمرین درست', () => {
  it('حقایق عددی، حس عدد، مسئله کلامی و مسیر مصور', () => {
    expect(exerciseBridgeForProbeCalc({ factsDrill: true, numberSenseWeak: false, wordProblem: '' })?.focusKeys).toEqual(['calc_facts']);
    expect(exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: true, wordProblem: '' })?.focusKeys).toEqual(['number_sense']);
    expect(exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'بی‌راه‌حل' })?.focusKeys).toEqual(['word_problems']);
    const visual = exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'با تصویر/جسم ملموس' });
    expect(visual?.focusKeys).toEqual(['word_problems']);
    expect(visual?.labelFa).toContain('مصور');
    expect(exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: 'با توضیح کلامی' })?.focusKeys).toEqual(['lang_comprehension']);
  });
  it('حقایق عددی بر مسیر مصور مقدم است؛ بدون سیگنال → پیشنهاد نیست', () => {
    expect(exerciseBridgeForProbeCalc({ factsDrill: true, numberSenseWeak: false, wordProblem: 'با تصویر/جسم ملموس' })?.focusKeys).toEqual(['calc_facts']);
    expect(exerciseBridgeForProbeCalc({ factsDrill: false, numberSenseWeak: false, wordProblem: '' })).toBeNull();
  });
});

describe('چیپ پل در خروجی تحلیل پروب v۲', () => {
  it('نوشتن — هم‌آوا غالب → چیپ با برچسب قراردادی', () => {
    const out = analyzeProbeWriteV2({ grade: 'سوم', dict_words_total: 20, dict_words_correct: 10, err_homophone: 5 });
    const chip = out.chips.find((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY);
    expect(chip?.label).toBe(EXERCISE_BRIDGE_CHIP_LABEL);
    expect(chip?.value).toContain('هم‌آوا');
  });

  it('خواندن — شبه‌واژه ضعیف با سرعت خوب → چیپ رمزگشایی', () => {
    const out = analyzeProbeReadV2({ grade: 'سوم', words_total: 80, errors: 5, pseudo_correct: 4 });
    expect(out.chips.find((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY)?.value).toContain('شبه‌واژه');
  });

  it('خواندن — خطای غالب هجی/بخش‌خوانی → چیپ روانی‌خوانی', () => {
    const out = analyzeProbeReadV2({ grade: 'سوم', words_total: 80, errors: 40, dominant_error: 'هجی/بخش‌خوانی' });
    expect(out.chips.find((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY)?.value).toContain('روانی‌خوانی');
  });

  it('حساب — حس عدد خوب و محاسبه ضعیف → چیپ حقایق عددی', () => {
    const out = analyzeProbeCalcV2({ grade: 'دوم', number_sense: 9, calc_correct_2min: 10 });
    expect(out.chips.find((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY)?.value).toContain('حقایق عددی');
  });

  it('اجرای سالم یا داده ناقص — چیپ پل ندارند', () => {
    const healthy = analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 0, pseudo_correct: 9, comprehension: 3 });
    expect(healthy.chips.some((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY)).toBe(false);
    const draft = analyzeProbeWriteV2({ grade: 'سوم' });
    expect(draft.dataStatus).toBe('partial_draft');
    expect(draft.chips.some((c) => c.key === EXERCISE_BRIDGE_CHIP_KEY)).toBe(false);
  });
});

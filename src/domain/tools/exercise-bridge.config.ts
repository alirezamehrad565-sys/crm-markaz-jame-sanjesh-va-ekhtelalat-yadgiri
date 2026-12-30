export interface ExerciseBridgeSuggestion {
  readonly focusKeys: readonly string[];
  readonly labelFa: string;
}

export const EXERCISE_BRIDGE_CHIP_KEY = 'chip_bridge_exercise';
export const EXERCISE_BRIDGE_CHIP_LABEL = 'پیشنهاد کمکی — نیاز به تأیید متخصص';

const BRIDGE_PHONOLOGY: ExerciseBridgeSuggestion = {
  focusKeys: ['lang_phonology'],
  labelFa: 'تمرین آگاهی واجی و بخش‌خوانی'
};
const BRIDGE_DECODE: ExerciseBridgeSuggestion = {
  focusKeys: ['lang_phonology', 'reading_decode'],
  labelFa: 'تمرین آوایی و خواندن شبه‌واژه'
};
const BRIDGE_FLUENCY_READ: ExerciseBridgeSuggestion = {
  focusKeys: ['fluency_auto'],
  labelFa: 'تمرین روانی‌خوانی و خودکارسازی'
};
const BRIDGE_COMPREHENSION: ExerciseBridgeSuggestion = {
  focusKeys: ['lang_comprehension'],
  labelFa: 'تمرین درک مطلب شنیداری و گفتاری'
};
const BRIDGE_VISUAL_MEMORY: ExerciseBridgeSuggestion = {
  focusKeys: ['memory_visual'],
  labelFa: 'تمرین هم‌آوا با حافظهٔ دیداری واژگان'
};
const BRIDGE_VISOMOTOR: ExerciseBridgeSuggestion = {
  focusKeys: ['perception_visomotor', 'handwriting_tidy'],
  labelFa: 'تمرین هماهنگی چشم و دست و دست‌خط'
};
const BRIDGE_HANDWRITING: ExerciseBridgeSuggestion = {
  focusKeys: ['handwriting_tidy'],
  labelFa: 'تمرین دست‌خط'
};
const BRIDGE_WRITING_FLUENCY: ExerciseBridgeSuggestion = {
  focusKeys: ['handwriting_tidy'],
  labelFa: 'تمرین روانی‌نویسی و رونویسی'
};
const BRIDGE_SPELLING_RULE: ExerciseBridgeSuggestion = {
  focusKeys: ['spelling'],
  labelFa: 'تمرین قاعدهٔ نگارشی پایه'
};
const BRIDGE_NUMBER_SENSE: ExerciseBridgeSuggestion = {
  focusKeys: ['number_sense'],
  labelFa: 'تمرین حس عدد و خط عدد'
};
const BRIDGE_FACTS: ExerciseBridgeSuggestion = {
  focusKeys: ['calc_facts'],
  labelFa: 'تمرین روانی حقایق عددی'
};
const BRIDGE_WORD_PROBLEM: ExerciseBridgeSuggestion = {
  focusKeys: ['word_problems'],
  labelFa: 'تمرین مسئلهٔ کلامی گام‌به‌گام'
};
const BRIDGE_WORD_PROBLEM_VISUAL: ExerciseBridgeSuggestion = {
  focusKeys: ['word_problems'],
  labelFa: 'مسیر مسئلهٔ کلامی مصور — از ملموس به انتزاعی'
};
const BRIDGE_LANGUAGE: ExerciseBridgeSuggestion = {
  focusKeys: ['lang_comprehension'],
  labelFa: 'تمرین درک مطلب و زبان'
};

export const READ_BRIDGE_BY_DOMINANT_ERROR: Record<string, ExerciseBridgeSuggestion> = {
  'هجی/بخش‌خوانی': BRIDGE_FLUENCY_READ,
  'حدس از شکل': BRIDGE_DECODE,
  'گیر در کسره اضافه/بی‌اعرابی': BRIDGE_DECODE,
  'روان ولی بی‌درک': BRIDGE_COMPREHENSION
};

export interface ProbeReadBridgeInput {
  readonly dominantError: string;
  readonly decodeWeak: boolean;
  readonly pseudoWeak: boolean;
  readonly fluencyBelowExpectation: boolean;
  readonly comprehensionWeak: boolean;
}

export function exerciseBridgeForProbeRead(input: ProbeReadBridgeInput): ExerciseBridgeSuggestion | null {
  const dominant = READ_BRIDGE_BY_DOMINANT_ERROR[input.dominantError.trim()];
  if (dominant) return dominant;
  if (input.pseudoWeak || input.decodeWeak) return BRIDGE_DECODE;
  if (input.fluencyBelowExpectation) return BRIDGE_FLUENCY_READ;
  if (input.comprehensionWeak) return BRIDGE_COMPREHENSION;
  return null;
}

export interface ProbeWriteBridgeInput {
  readonly phoneticPct: number;
  readonly homophonePct: number;
  readonly visualMotorPct: number;
  readonly rulePct: number;
  readonly profileOn: boolean;
  readonly quality: string;
  readonly transcriptionSlow: boolean;
}

const WRITE_BRIDGE_BY_DOMINANT: Record<string, ExerciseBridgeSuggestion> = {
  phonetic: BRIDGE_PHONOLOGY,
  homophone: BRIDGE_VISUAL_MEMORY,
  visualMotor: BRIDGE_VISOMOTOR,
  rule: BRIDGE_SPELLING_RULE
};

const WRITE_DOMINANT_ORDER = ['phonetic', 'homophone', 'visualMotor', 'rule'] as const;

export function exerciseBridgeForProbeWrite(input: ProbeWriteBridgeInput): ExerciseBridgeSuggestion | null {
  const quality = input.quality.trim();
  if (quality === 'خستگی دست') return BRIDGE_HANDWRITING;
  if (input.profileOn) {
    const shares: Record<(typeof WRITE_DOMINANT_ORDER)[number], number> = {
      phonetic: input.phoneticPct,
      homophone: input.homophonePct,
      visualMotor: input.visualMotorPct,
      rule: input.rulePct
    };
    let best: (typeof WRITE_DOMINANT_ORDER)[number] | null = null;
    for (const key of WRITE_DOMINANT_ORDER) {
      if (shares[key] > 0 && (best === null || shares[key] > shares[best])) best = key;
    }
    if (best) return WRITE_BRIDGE_BY_DOMINANT[best];
  }
  if (quality === 'ناخوانا') return BRIDGE_HANDWRITING;
  if (input.transcriptionSlow) return BRIDGE_WRITING_FLUENCY;
  return null;
}

export interface ProbeCalcBridgeInput {
  readonly factsDrill: boolean;
  readonly numberSenseWeak: boolean;
  readonly wordProblem: string;
}

export function exerciseBridgeForProbeCalc(input: ProbeCalcBridgeInput): ExerciseBridgeSuggestion | null {
  const wp = input.wordProblem.trim();
  if (wp === 'بی‌راه‌حل') return BRIDGE_WORD_PROBLEM;
  if (input.factsDrill) return BRIDGE_FACTS;
  if (wp === 'با تصویر/جسم ملموس') return BRIDGE_WORD_PROBLEM_VISUAL;
  if (input.numberSenseWeak) return BRIDGE_NUMBER_SENSE;
  if (wp === 'با توضیح کلامی') return BRIDGE_LANGUAGE;
  return null;
}

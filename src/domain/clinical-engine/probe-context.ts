import type { EvidenceEvent } from './types';

export interface ProbeContextSignal {
  probeKind: 'read' | 'write' | 'calc';
  targetKey: string;
  band: 'warn' | 'danger';
  weight: number;
  fa: string;
  conditionFa: string | null;
  diagnosticAllowed: false;
}

export const PROBE_CONTEXT_TOOL_KEYS = ['ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2'] as const;

type ProbeKind = ProbeContextSignal['probeKind'];
type ProbeContextDraft = Omit<ProbeContextSignal, 'weight' | 'conditionFa'>;

const PROBE_KIND_OF = new Map<string, ProbeKind>([
  ['ce-probe-read-v2', 'read'],
  ['ce-probe-write-v2', 'write'],
  ['ce-probe-calc-v2', 'calc']
]);

const WEIGHT_OF: Record<ProbeContextSignal['band'], number> = { danger: 1, warn: 0.5 };
const CONDITION_WEIGHT_FACTOR = 0.5;

const CONDITION_ASSISTED_FA = 'با کمک';
const CONDITION_FATIGUED_FA = 'خسته/پرت';
const CONDITION_ASSISTED_RAW = 'کمکی';
const CONDITION_NOTE_FA: Record<string, string> = {
  [CONDITION_ASSISTED_FA]: ' اجرا با کمک انجام شده و این زمینه با احتیاط خوانده شود.',
  [CONDITION_FATIGUED_FA]: ' اجرا در حالت خسته/پرت انجام شده و این زمینه با احتیاط خوانده شود.'
};

const PHONOLOGICAL_DOMINANT_ERRORS = ['هجی/بخش‌خوانی', 'حدس از شکل', 'گیر در کسره اضافه/بی‌اعرابی'];
const LANGUAGE_DOMINANT_ERROR = 'روان ولی بی‌درک';
const PSEUDO_WEAK_MAX = 5;
const COMPREHENSION_WEAK_MAX = 1;
const VISUAL_MOTOR_SHARE_MIN = 35;
const VISUAL_MOTOR_SHARE_RE = /چسبندگی\/فضایی\s*(\d+)\s*٪/;
const HAND_FATIGUE_QUALITY = 'خستگی دست';
const SLOW_TRANSCRIPTION_FLAG = 'رونویسی کندتر';
const WORD_PROBLEM_VERBAL_ONLY = 'با توصیح کلامی';

const READ_DECODE_STRONG_FA = 'در پروب خواندن، شبه‌واژه یا دقت رمزگشایی ضعیف است — الگوی خطا بر رمزگشایی/واج‌شناسی دلالت دارد؛ زمینهٔ پشتیبان نارساخوانی، نه نشانهٔ تشخیصی.';
const READ_DECODE_SOFT_FA = 'در پروب خواندن، الگوی خطا بر رمزگشایی ناهموار دلالت دارد (هجی‌خوانی، حدس از شکل، گیر در بی‌اعرابی یا دقت مرزی) — زمینهٔ پشتیبان نارساخوانی، نه نشانهٔ تشخیصی.';
const READ_LANGUAGE_STRONG_FA = 'روخوانی پروب خواندن در حد انتظار است اما درک مطلب پایین است — زمینهٔ ارزیابی زبان و گفتار، نه نشانهٔ تشخیصی.';
const READ_LANGUAGE_SOFT_FA = 'در پروب خواندن، درک مطلب پایین است و روانی خواندن هم کاملاً برقرار نیست — زمینهٔ ارزیابی زبان و گفتار در کنار بررسی رمزگشایی، نه نشانهٔ تشخیصی.';
const WRITE_VISUAL_MOTOR_FA = 'در پروب نوشتن، سهم بالای خطای چسبندگی/فضایی بر هماهنگی دیداری‑حرکتی دلالت دارد — زمینهٔ هماهنگی حرکتی؛ در کنار DCDQ خوانده شود، نه نشانهٔ تشخیصی.';
const WRITE_SLOW_TRANSCRIPTION_FA = 'در پروب نوشتن، رونویسی کندتر از انتظار پایه است — زمینهٔ هماهنگی حرکتی و روانی‌نویسی؛ در کنار DCDQ خوانده شود، نه نشانهٔ تشخیصی.';
const WRITE_HAND_FATIGUE_FA = 'در پروب نوشتن، خستگی دست در اجرا گزارش شده است — زمینهٔ هماهنگی حرکتی؛ در کنار DCDQ خوانده شود، نه نشانهٔ تشخیصی.';
const CALC_LANGUAGE_FA = 'در پروب حساب، محاسبه در حد انتظار است اما مسئلهٔ کلامی فقط با توصیح شفاهی حل شد — زمینهٔ درک زبان، نه نشانهٔ تشخیصی.';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
}

function leadingNumberOf(value: string): number | null {
  const m = toLatinDigits(value).trim().match(/^\d+/);
  return m ? Number(m[0]) : null;
}

function chipValueOf(event: EvidenceEvent, key: string): string | null {
  const chip = event.analysis?.chips?.find((c) => c.key === key);
  return chip ? chip.value.trim() : null;
}

function subscaleOf(event: EvidenceEvent, id: string): { score: number; color?: string | null } | null {
  return event.analysis?.subscaleScores?.find((s) => s.id === id) ?? null;
}

function scoreOf(event: EvidenceEvent, id: string, chipKey: string): number | null {
  const subscale = subscaleOf(event, id);
  if (subscale) return subscale.score;
  const chip = chipValueOf(event, chipKey);
  return chip === null ? null : leadingNumberOf(chip);
}

function colorOf(event: EvidenceEvent, id: string): string | null {
  return subscaleOf(event, id)?.color ?? null;
}

function hasInfoFlag(event: EvidenceEvent, needle: string): boolean {
  return (event.analysis?.flags ?? []).some((f) => f.kind === 'info' && f.label.includes(needle));
}

function conditionFaOf(event: EvidenceEvent): string | null {
  if (hasInfoFlag(event, CONDITION_FATIGUED_FA)) return CONDITION_FATIGUED_FA;
  if (hasInfoFlag(event, CONDITION_ASSISTED_FA)) return CONDITION_ASSISTED_FA;
  const chip = chipValueOf(event, 'chip_condition');
  if (chip === CONDITION_FATIGUED_FA) return CONDITION_FATIGUED_FA;
  if (chip === CONDITION_ASSISTED_RAW) return CONDITION_ASSISTED_FA;
  return null;
}

function readContextOf(event: EvidenceEvent): ProbeContextDraft | null {
  const pseudo = scoreOf(event, 'pseudo', 'chip_pseudo');
  const comprehension = scoreOf(event, 'comprehension', 'chip_comprehension');
  const accuracyColor = colorOf(event, 'accuracy');
  const mainColor = colorOf(event, 'main');
  const dominantError = chipValueOf(event, 'chip_dominant_error');

  const pseudoWeak = pseudo !== null && pseudo <= PSEUDO_WEAK_MAX;
  const accuracyDanger = accuracyColor === 'danger';
  const accuracyWeak = accuracyDanger || accuracyColor === 'warn';
  const phonological = dominantError !== null && PHONOLOGICAL_DOMINANT_ERRORS.includes(dominantError);
  const decodingWeak = pseudoWeak || accuracyWeak || phonological;
  const comprehensionWeak = comprehension !== null && comprehension <= COMPREHENSION_WEAK_MAX;
  const languageProfile = comprehensionWeak || dominantError === LANGUAGE_DOMINANT_ERROR;

  if (languageProfile && !decodingWeak) {
    const strong = comprehensionWeak && mainColor === 'ok';
    return {
      probeKind: 'read',
      targetKey: 'speech_language',
      band: strong ? 'danger' : 'warn',
      fa: strong ? READ_LANGUAGE_STRONG_FA : READ_LANGUAGE_SOFT_FA,
      diagnosticAllowed: false
    };
  }
  if (decodingWeak) {
    const strong = pseudoWeak || accuracyDanger;
    return {
      probeKind: 'read',
      targetKey: 'dyslexia',
      band: strong ? 'danger' : 'warn',
      fa: strong ? READ_DECODE_STRONG_FA : READ_DECODE_SOFT_FA,
      diagnosticAllowed: false
    };
  }
  return null;
}

function writeContextOf(event: EvidenceEvent): ProbeContextDraft | null {
  const profile = chipValueOf(event, 'chip_err_profile');
  const shareMatch = profile === null ? null : toLatinDigits(profile).match(VISUAL_MOTOR_SHARE_RE);
  const visualMotorShare = shareMatch ? Number(shareMatch[1]) : null;
  const visualMotor = visualMotorShare !== null && visualMotorShare >= VISUAL_MOTOR_SHARE_MIN;
  const slowTranscription = colorOf(event, 'transcription') === 'danger' || hasInfoFlag(event, SLOW_TRANSCRIPTION_FLAG);
  const handFatigue = chipValueOf(event, 'chip_quality') === HAND_FATIGUE_QUALITY;

  if (visualMotor) {
    return { probeKind: 'write', targetKey: 'motor_coordination', band: 'danger', fa: WRITE_VISUAL_MOTOR_FA, diagnosticAllowed: false };
  }
  if (slowTranscription) {
    return { probeKind: 'write', targetKey: 'motor_coordination', band: 'danger', fa: WRITE_SLOW_TRANSCRIPTION_FA, diagnosticAllowed: false };
  }
  if (handFatigue) {
    return { probeKind: 'write', targetKey: 'motor_coordination', band: 'warn', fa: WRITE_HAND_FATIGUE_FA, diagnosticAllowed: false };
  }
  return null;
}

function calcContextOf(event: EvidenceEvent): ProbeContextDraft | null {
  if (chipValueOf(event, 'chip_word_problem') !== WORD_PROBLEM_VERBAL_ONLY) return null;
  if (colorOf(event, 'main') !== 'ok') return null;
  return { probeKind: 'calc', targetKey: 'speech_language', band: 'warn', fa: CALC_LANGUAGE_FA, diagnosticAllowed: false };
}

export function probeContextSignalsOf(event: EvidenceEvent | undefined | null): ProbeContextSignal[] {
  if (!event || !event.analysis) return [];
  const probeKind = PROBE_KIND_OF.get(event.toolKey);
  if (!probeKind) return [];
  if (event.analysis.dataStatus && event.analysis.dataStatus !== 'complete') return [];

  const draft = probeKind === 'read' ? readContextOf(event) : probeKind === 'write' ? writeContextOf(event) : calcContextOf(event);
  if (!draft) return [];

  const conditionFa = conditionFaOf(event);
  return [{
    ...draft,
    weight: WEIGHT_OF[draft.band] * (conditionFa ? CONDITION_WEIGHT_FACTOR : 1),
    conditionFa,
    fa: conditionFa ? draft.fa + CONDITION_NOTE_FA[conditionFa] : draft.fa
  }];
}

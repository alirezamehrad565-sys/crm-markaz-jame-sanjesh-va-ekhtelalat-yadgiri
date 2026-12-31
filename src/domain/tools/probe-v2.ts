import type {
  ToolAnalysisOutput,
  ToolBand,
  ToolBandColor,
  ToolChip,
  ToolFlag,
  ToolPayload,
  ToolSubscaleScore
} from './types';
import { PROBE_NORM_CONFIG } from './probe-norms.config';
import { EXERCISE_BRIDGE_CHIP_KEY, EXERCISE_BRIDGE_CHIP_LABEL, exerciseBridgeForProbeCalc, exerciseBridgeForProbeRead, exerciseBridgeForProbeWrite } from './exercise-bridge.config';

const GRADES = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم'] as const;
type ProbeGrade = (typeof GRADES)[number];

const BAND_LABELS: Record<ToolBandColor, string> = {
  ok: 'در محدوده انتظار پایه',
  warn: 'مرزی — نیازمند تمرین',
  danger: 'دشواری مشخص — اولویت مداخله'
};

const LIMITATION_FA = 'این مقایسه بر پایهٔ تخمین داخلی قابل‌ویرایش است؛ رتبه رسمی کشوری نیست';
const OUT_OF_RANGE_FA = 'پایه دانش‌آموز خارج از جدول هنجار ابزار است (تا پایه هشتم) — ' + LIMITATION_FA;

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const FA_DIGIT_INDEX = new Map<string, number>([...FA_DIGITS].map((d, i) => [d, i]));

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const s = String(value).trim().replace(/[۰-۹]/g, (d) => String(FA_DIGIT_INDEX.get(d) ?? d));
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function textOf(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

function faNum(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function fieldValue(payload: ToolPayload, key: string): unknown {
  const raw = payload[key];
  if (raw !== null && typeof raw === 'object' && 'value' in (raw as Record<string, unknown>)) {
    return (raw as Record<string, unknown>).value;
  }
  return raw;
}

function numField(payload: ToolPayload, key: string): number | null {
  return toNumber(fieldValue(payload, key));
}

function textField(payload: ToolPayload, key: string): string {
  return textOf(fieldValue(payload, key));
}

function countField(payload: ToolPayload, key: string): number {
  const v = numField(payload, key);
  return v === null ? 0 : Math.max(0, v);
}

function clamp(v: number, max: number): number {
  return Math.min(max, Math.max(0, v));
}

function answeredCount(payload: ToolPayload, keys: readonly string[]): number {
  let n = 0;
  for (const k of keys) {
    const v = fieldValue(payload, k);
    if (toNumber(v) !== null || textOf(v).length > 0) n += 1;
  }
  return n;
}

function isKnownGrade(grade: string): grade is ProbeGrade {
  return (GRADES as readonly string[]).includes(grade);
}

function gradeTextOf(payload: ToolPayload): string {
  return textField(payload, 'grade');
}

export function bandForPct(pct: number, bands = PROBE_NORM_CONFIG.v2.bands): ToolBand {
  if (pct >= bands.okMinPct) return { label: BAND_LABELS.ok, color: 'ok' };
  if (pct >= bands.warnMinPct) return { label: BAND_LABELS.warn, color: 'warn' };
  return { label: BAND_LABELS.danger, color: 'danger' };
}

function bandForColor(color: ToolBandColor): ToolBand {
  return { label: BAND_LABELS[color], color };
}

function colorForPct(pct: number): ToolBandColor {
  return bandForPct(pct).color;
}

function thresholdColor(value: number, goodMin: number, warnMin: number): ToolBandColor {
  return value >= goodMin ? 'ok' : value >= warnMin ? 'warn' : 'danger';
}

function outOfRangeOutput(answered: number, total: number): ToolAnalysisOutput {
  return {
    dataStatus: 'out_of_range',
    score: null,
    band: null,
    answered,
    total,
    maxScore: 100,
    subscaleScores: [],
    flags: [],
    interpretation: ['پایه خارج از جدول هنجار ابزار است — تحلیل مقایسه‌ای انجام نشد.'],
    chips: [],
    normFa: '',
    limitationFa: OUT_OF_RANGE_FA
  };
}

function normReadFa(grade: ProbeGrade): string {
  const cfg = PROBE_NORM_CONFIG.v2.read;
  const base = `انتظار پایه ${grade}: حدود ${faNum(cfg.wcpmByGrade[grade])} واژه درست در دقیقه`;
  if (grade === 'اول') return `${base} — ${cfg.grade1Note} (تخمین داخلی مرکز)`;
  return `${base} (تخمین داخلی مرکز)`;
}

const READ_KEYS = ['grade', 'text_id', 'words_total', 'errors', 'pseudo_correct', 'comprehension', 'dominant_error', 'condition'] as const;

export function analyzeProbeReadV2(payload: ToolPayload): ToolAnalysisOutput {
  const cfg = PROBE_NORM_CONFIG.v2.read;
  const answered = answeredCount(payload, READ_KEYS);
  const gradeText = gradeTextOf(payload);
  if (gradeText.length > 0 && !isKnownGrade(gradeText)) return outOfRangeOutput(answered, READ_KEYS.length);

  const wordsTotal = numField(payload, 'words_total');
  const errors = numField(payload, 'errors');
  const wordsTotalValid = wordsTotal !== null && wordsTotal > 0;
  const errorsValid = errors !== null && errors >= 0;
  if (!isKnownGrade(gradeText) || !wordsTotalValid || !errorsValid) {
    return {
      dataStatus: 'partial_draft',
      score: null,
      band: null,
      answered,
      total: READ_KEYS.length,
      maxScore: 100,
      subscaleScores: [],
      flags: [],
      interpretation: ['داده پروب خواندن ناقص است — «واژه‌های متن» و «خطاها» برای تحلیل لازم است.'],
      chips: [],
      normFa: isKnownGrade(gradeText) ? normReadFa(gradeText) : '',
      limitationFa: LIMITATION_FA
    };
  }

  const grade = gradeText;
  const wcpm = (wordsTotal as number) - (errors as number);
  const accuracyPct = Math.round((wcpm / (wordsTotal as number)) * 100);
  const expect = cfg.wcpmByGrade[grade];
  const pctOfNorm = Math.round((wcpm / expect) * 100);
  const pseudoRaw = numField(payload, 'pseudo_correct');
  const comprehensionRaw = numField(payload, 'comprehension');
  const dominantError = textField(payload, 'dominant_error');
  const condition = textField(payload, 'condition');
  const textId = textField(payload, 'text_id');
  const pseudo = pseudoRaw === null ? null : clamp(pseudoRaw, cfg.pseudo.max);
  const comprehension = comprehensionRaw === null ? null : clamp(comprehensionRaw, cfg.comprehension.max);
  const isGrade1 = grade === 'اول';
  const decodeColor = thresholdColor(accuracyPct, cfg.accuracy.greatMinPct, cfg.accuracy.warnMinPct);

  const mainScore = isGrade1 ? accuracyPct : pctOfNorm;
  const band = isGrade1 ? bandForColor(decodeColor) : bandForPct(pctOfNorm);

  const interpretation: string[] = [];
  if (isGrade1) {
    interpretation.push(
      decodeColor === 'ok'
        ? 'دقت رمزگشایی در حد مطلوب است.'
        : decodeColor === 'warn'
          ? 'دقت رمزگشایی مرزی است — تمرین بخشیدن و ترکیب ادامه یابد.'
          : 'دقت رمزگشایی پایین است — اولویت مداخله رمزگشایی.'
    );
    interpretation.push(`${cfg.grade1Note} — ارزیابی بر پایه دقت رمزگشایی انجام شد، نه سرعت.`);
  } else {
    interpretation.push(
      band.color === 'ok'
        ? 'روانی خواندن در محدوده انتظار پایه است.'
        : band.color === 'warn'
          ? 'روانی خواندن مرزی است — نیازمند تمرین منظم.'
          : 'روانی خواندن پایین‌تر از انتظار پایه است — اولویت مداخله.'
    );
  }

  const speedOk = band.color === 'ok';
  const pseudoWeak = pseudo !== null && pseudo <= 5;
  const pseudoGood = pseudo !== null && pseudo >= cfg.pseudo.goodMin;
  const compWeak = comprehension !== null && comprehension <= 1;

  if (speedOk && pseudoWeak) {
    interpretation.push('حدس‌زدن از حافظه دیداری؛ رمزگشایی بی‌اعراب شکننده است — پیشنهاد: تمرین آوایی و خواندن شبه‌واژه.');
  }
  if (speedOk && pseudoGood && compWeak) {
    interpretation.push('روخوانی خوب، ضعف درک/زبان — پیشنهاد: ارزیابی زبان (چک زبان).');
  }
  if (accuracyPct < cfg.accuracy.warnMinPct && dominantError === 'ردشدن خط یا تکرار') {
    interpretation.push('دقت زیر ۹۰٪ همراه با ردشدن خط یا تکرار — بازبینی بینایی/ردیابی چشمی.');
  }

  if (dominantError === 'هجی/بخش‌خوانی') {
    interpretation.push('خواندن با هجی/بخش‌خوانی — روانی هنوز خودکار نشده؛ تمرین روانی‌خوانی با متن هم‌پایه.');
  } else if (dominantError === 'حدس از شکل') {
    interpretation.push('حدس از شکل کلمه — اتکای بیش از حد به حافظه دیداری؛ تمرین رمزگشایی بی‌اعراب.');
  } else if (dominantError === 'عجله') {
    interpretation.push('خطای شتاب‌زده — کنترل سرعت با ناظرِ خواندن و بازخوانی متن.');
  } else if (dominantError === 'گیر در کسره اضافه/بی‌اعرابی') {
    interpretation.push('گیر در کسره اضافه/بی‌اعرابی — رمزگشایی بی‌اعراب شکننده است؛ تمرین آوایی و شبه‌واژه.');
  } else if (dominantError === 'روان ولی بی‌درک') {
    interpretation.push('روخوانی روان اما بی‌درک — ارزیابی درک مطلب شنیداری و زبان توصیه می‌شود.');
  }

  const flags: ToolFlag[] = [];
  if (condition === 'کمکی') {
    flags.push({ label: 'روخوانی با کمک انجام شده — نمره سرعت با حمایت است.', kind: 'info' });
  } else if (condition === 'خسته/پرت') {
    flags.push({ label: 'حالت روز آزمون: خسته/پرت — در صورت امکان پروب تکرار شود.', kind: 'info' });
  }

  const subscaleScores: ToolSubscaleScore[] = [
    { id: 'main', name: isGrade1 ? 'رمزگشایی' : 'روانی خواندن', score: mainScore, max: 100, color: band.color },
    { id: 'accuracy', name: 'دقت', score: accuracyPct, max: 100, color: decodeColor }
  ];
  if (pseudo !== null) {
    subscaleScores.push({ id: 'pseudo', name: 'شبه‌واژه', score: pseudo, max: cfg.pseudo.max, color: thresholdColor(pseudo, cfg.pseudo.goodMin, cfg.pseudo.warnMin) });
  }
  if (comprehension !== null) {
    subscaleScores.push({ id: 'comprehension', name: 'درک مطلب', score: comprehension, max: cfg.comprehension.max, color: thresholdColor(comprehension, cfg.comprehension.good, cfg.comprehension.partial) });
  }

  const chips: ToolChip[] = [
    { key: 'chip_wcpm', label: 'واژه درست در دقیقه', value: faNum(wcpm) },
    { key: 'chip_pct_norm', label: 'درصد انتظار پایه', value: `${faNum(pctOfNorm)}٪` },
    { key: 'chip_accuracy', label: 'دقت روخوانی', value: `${faNum(accuracyPct)}٪` }
  ];
  if (pseudo !== null) {
    chips.push({ key: 'chip_pseudo', label: 'شبه‌واژه درست', value: `${faNum(pseudo)} از ${faNum(cfg.pseudo.max)}` });
  }
  if (comprehension !== null) {
    chips.push({ key: 'chip_comprehension', label: 'درک مطلب', value: `${faNum(comprehension)} از ${faNum(cfg.comprehension.max)}` });
  }
  if (dominantError.length > 0) {
    chips.push({ key: 'chip_dominant_error', label: 'خطای غالب', value: dominantError });
  }
  if (condition.length > 0) {
    chips.push({ key: 'chip_condition', label: 'شرایط اجرا', value: condition });
  }
  if (textId.length > 0) {
    chips.push({ key: 'chip_text_id', label: 'شناسه متن', value: textId });
  }
  const readBridge = exerciseBridgeForProbeRead({
    dominantError,
    decodeWeak: accuracyPct < cfg.accuracy.warnMinPct,
    pseudoWeak: pseudo !== null && pseudo <= 5,
    fluencyBelowExpectation: !isGrade1 && band.color !== 'ok',
    comprehensionWeak: comprehension !== null && comprehension <= 1
  });
  if (readBridge) {
    chips.push({ key: EXERCISE_BRIDGE_CHIP_KEY, label: EXERCISE_BRIDGE_CHIP_LABEL, value: readBridge.labelFa });
  }

  return {
    dataStatus: 'complete',
    score: mainScore,
    band,
    answered,
    total: READ_KEYS.length,
    maxScore: 100,
    subscaleScores,
    flags,
    interpretation,
    chips,
    normFa: normReadFa(grade),
    limitationFa: LIMITATION_FA
  };
}

function transcriptionNormFor(grade: ProbeGrade): number {
  const t = PROBE_NORM_CONFIG.v2.write.transcriptionByGrade;
  if (grade === 'اول' || grade === 'دوم' || grade === 'سوم' || grade === 'چهارم' || grade === 'پنجم') return t[grade];
  return t['ششم+'];
}

function normWriteFa(grade: ProbeGrade): string {
  const w = PROBE_NORM_CONFIG.v2.write;
  return `انتظار پایه ${grade}: حدود ${faNum(w.spelling.okMinPct)}٪ املای درست — رونویسی ۱۵ ثانیه: حدود ${faNum(transcriptionNormFor(grade))} واژه (تخمین داخلی مرکز)`;
}

const WRITE_KEYS = ['grade', 'dict_words_total', 'dict_words_correct', 'err_phonetic', 'err_homophone', 'err_visual_motor', 'err_rule', 'quality', 'transcription_15s'] as const;

export function analyzeProbeWriteV2(payload: ToolPayload): ToolAnalysisOutput {
  const cfg = PROBE_NORM_CONFIG.v2.write;
  const answered = answeredCount(payload, WRITE_KEYS);
  const gradeText = gradeTextOf(payload);
  if (gradeText.length > 0 && !isKnownGrade(gradeText)) return outOfRangeOutput(answered, WRITE_KEYS.length);

  const dictTotal = numField(payload, 'dict_words_total');
  const dictCorrect = numField(payload, 'dict_words_correct');
  const dictTotalValid = dictTotal !== null && dictTotal > 0;
  const dictCorrectValid = dictCorrect !== null && dictCorrect >= 0;
  if (!isKnownGrade(gradeText) || !dictTotalValid || !dictCorrectValid || (dictCorrect as number) > (dictTotal as number)) {
    return {
      dataStatus: 'partial_draft',
      score: null,
      band: null,
      answered,
      total: WRITE_KEYS.length,
      maxScore: 100,
      subscaleScores: [],
      flags: [],
      interpretation: ['داده پروب نوشتن ناقص یا ناسازگار است — «تعداد واژه‌های املا» و «واژه‌های درست» لازم است.'],
      chips: [],
      normFa: isKnownGrade(gradeText) ? normWriteFa(gradeText) : '',
      limitationFa: LIMITATION_FA
    };
  }

  const grade = gradeText;
  const spellingPct = Math.round(((dictCorrect as number) / (dictTotal as number)) * 100);
  const band = bandForPct(spellingPct, cfg.spelling);
  const errPhonetic = countField(payload, 'err_phonetic');
  const errHomophone = countField(payload, 'err_homophone');
  const errVisualMotor = countField(payload, 'err_visual_motor');
  const errRule = countField(payload, 'err_rule');
  const quality = textField(payload, 'quality');
  const transRaw = numField(payload, 'transcription_15s');
  const transPct = transRaw === null ? null : Math.round((Math.max(0, transRaw) / transcriptionNormFor(grade)) * 100);

  const interpretation: string[] = [];
  interpretation.push(
    band.color === 'ok'
      ? 'املا در محدوده انتظار پایه است.'
      : band.color === 'warn'
        ? 'املا مرزی است — نیازمند تمرین.'
        : 'املا پایین‌تر از انتظار پایه است — اولویت مداخله مستقیم.'
  );

  const errTotal = errPhonetic + errHomophone + errVisualMotor + errRule;
  const profileOn = errTotal >= cfg.errorProfile.minErrors;
  const share = (n: number): number => Math.round((n / errTotal) * 100);

  if (profileOn && share(errPhonetic) >= cfg.errorProfile.phoneticSharePct) {
    interpretation.push('الگوی خطای آوایی غالب — ضعف واج‌نگاشت؛ تمرین آگاهی واجی و بخشیدن صدا به حرف.');
  }
  if (profileOn && share(errHomophone) >= cfg.errorProfile.homophoneSharePct) {
    interpretation.push(
      grade === 'اول' || grade === 'دوم'
        ? 'خطای هم‌آوا غالب در پایه ۱–۲ — هشدار نرم؛ در این پایه رایج است، پایش ادامه یابد.'
        : 'خطای هم‌آوا غالب در پایه ۳ به بالا — اولویت حافظهٔ دیداری واژگان هم‌آوا.'
    );
  }
  if (profileOn && share(errVisualMotor) >= cfg.errorProfile.motorVisualSharePct) {
    interpretation.push('الگوی خطای چسبندگی/فضایی غالب — بررسی هماهنگی ظریف/دست‌خط؛ مقایسه با DCDQ.');
  }
  if (quality === 'خستگی دست') {
    interpretation.push('خستگی دست در اجرا — بررسی هماهنگی ظریف/دست‌خط؛ مقایسه با DCDQ.');
  }
  if (profileOn && share(errRule) >= cfg.errorProfile.ruleSharePct) {
    interpretation.push('خطای قاعده‌ای غالب — تمرین مستقیم قاعدهٔ نگارشی پایه.');
  }
  if (quality === 'ناخوانا') {
    interpretation.push('دست‌خط ناخوانا — بررسی هماهنگی ظریف و تمرین دست‌خط پیشنهاد می‌شود.');
  } else if (quality === 'کند ولی خوانا') {
    interpretation.push('نوشتن کند ولی خوانا — تمرین روانی‌نویسی و پایش سرعت رونویسی.');
  }

  const flags: ToolFlag[] = [];
  if (transPct !== null && transPct < PROBE_NORM_CONFIG.v2.bands.warnMinPct) {
    flags.push({ label: 'رونویسی کندتر از انتظار پایه — پایش روانی‌نویسی.', kind: 'info' });
  }

  const subscaleScores: ToolSubscaleScore[] = [
    { id: 'main', name: 'املای درست', score: spellingPct, max: 100, color: band.color }
  ];
  if (transPct !== null) {
    subscaleScores.push({ id: 'transcription', name: 'رونویسی ۱۵ ثانیه', score: transPct, max: 100, color: colorForPct(transPct) });
  }

  const chips: ToolChip[] = [
    { key: 'chip_spelling', label: 'املای درست', value: `${faNum(spellingPct)}٪` },
    { key: 'chip_errors_total', label: 'خطاهای املای ثبت‌شده', value: faNum(errTotal) }
  ];
  if (transRaw !== null) {
    chips.push({ key: 'chip_transcription', label: 'رونویسی ۱۵ ثانیه', value: `${faNum(Math.max(0, transRaw))} واژه (انتظار پایه: ${faNum(transcriptionNormFor(grade))})` });
  }
  if (profileOn) {
    chips.push({ key: 'chip_err_profile', label: 'الگوی خطا', value: `آوایی ${faNum(share(errPhonetic))}٪ — هم‌آوا ${faNum(share(errHomophone))}٪ — چسبندگی/فضایی ${faNum(share(errVisualMotor))}٪ — قاعده‌ای ${faNum(share(errRule))}٪` });
  }
  if (quality.length > 0) {
    chips.push({ key: 'chip_quality', label: 'کیفیت دست‌خط', value: quality });
  }
  const writeBridge = exerciseBridgeForProbeWrite({
    phoneticPct: profileOn ? share(errPhonetic) : 0,
    homophonePct: profileOn ? share(errHomophone) : 0,
    visualMotorPct: profileOn ? share(errVisualMotor) : 0,
    rulePct: profileOn ? share(errRule) : 0,
    profileOn,
    quality,
    transcriptionSlow: transPct !== null && transPct < PROBE_NORM_CONFIG.v2.bands.warnMinPct
  });
  if (writeBridge) {
    chips.push({ key: EXERCISE_BRIDGE_CHIP_KEY, label: EXERCISE_BRIDGE_CHIP_LABEL, value: writeBridge.labelFa });
  }

  return {
    dataStatus: 'complete',
    score: spellingPct,
    band,
    answered,
    total: WRITE_KEYS.length,
    maxScore: 100,
    subscaleScores,
    flags,
    interpretation,
    chips,
    normFa: normWriteFa(grade),
    limitationFa: LIMITATION_FA
  };
}

function calcNormFor(grade: ProbeGrade): number {
  const c = PROBE_NORM_CONFIG.v2.calc.calcByGrade;
  if (grade === 'اول' || grade === 'دوم' || grade === 'سوم' || grade === 'چهارم' || grade === 'پنجم') return c[grade];
  return c['ششم+'];
}

const CALC_KEYS = ['grade', 'number_sense', 'calc_correct_2min', 'number_line_score', 'word_problem'] as const;

export function analyzeProbeCalcV2(payload: ToolPayload): ToolAnalysisOutput {
  const cfg = PROBE_NORM_CONFIG.v2.calc;
  const answered = answeredCount(payload, CALC_KEYS);
  const gradeText = gradeTextOf(payload);
  if (gradeText.length > 0 && !isKnownGrade(gradeText)) return outOfRangeOutput(answered, CALC_KEYS.length);

  const calcCorrect = numField(payload, 'calc_correct_2min');
  const calcCorrectValid = calcCorrect !== null && calcCorrect >= 0;
  if (!isKnownGrade(gradeText) || !calcCorrectValid) {
    return {
      dataStatus: 'partial_draft',
      score: null,
      band: null,
      answered,
      total: CALC_KEYS.length,
      maxScore: 100,
      subscaleScores: [],
      flags: [],
      interpretation: ['داده پروب حساب ناقص است — «محاسبه درست در ۲ دقیقه» برای تحلیل لازم است.'],
      chips: [],
      normFa: isKnownGrade(gradeText)
        ? `انتظار پایه ${gradeText}: حدود ${faNum(calcNormFor(gradeText))} محاسبه درست در ۲ دقیقه (تخمین داخلی مرکز)`
        : '',
      limitationFa: LIMITATION_FA
    };
  }

  const grade = gradeText;
  const expect = calcNormFor(grade);
  const pctOfNorm = Math.round(((calcCorrect as number) / expect) * 100);
  let band = bandForPct(pctOfNorm);
  const numberSenseRaw = numField(payload, 'number_sense');
  const numberLineRaw = numField(payload, 'number_line_score');
  const wordProblem = textField(payload, 'word_problem');
  const numberSense = numberSenseRaw === null ? null : clamp(numberSenseRaw, cfg.numberSense.max);
  const numberLine = numberLineRaw === null ? null : clamp(numberLineRaw, cfg.numberLine.max);

  const interpretation: string[] = [];
  interpretation.push(
    band.color === 'ok'
      ? 'روانی محاسبه در محدوده انتظار پایه است.'
      : band.color === 'warn'
        ? 'روانی محاسبه مرزی است — نیازمند تمرین.'
        : 'روانی محاسبه پایین‌تر از انتظار پایه است — اولویت مداخله.'
  );

  const conceptGood =
    (numberSense !== null && numberSense >= cfg.numberSense.goodMin) ||
    (numberLine !== null && numberLine >= cfg.numberLine.goodMin);
  if (conceptGood && pctOfNorm < PROBE_NORM_CONFIG.v2.bands.warnMinPct) {
    interpretation.push('حس عدد/خط عدد سالم با روانی محاسبه ضعیف — تمرین روانی حقایق عددی (نه بازآموزی مفهومی).');
  }
  if (wordProblem === 'با تصویر/جسم ملموس') {
    interpretation.push('فهم مفهومی مسئله با پشتیبان ملموس — مسیر آموزش مصور-نیمه‌انتزاعی.');
  }
  if (band.color === 'ok' && wordProblem === 'با توضیح کلامی') {
    interpretation.push('محاسبه در انتظار پایه اما حل مسئله فقط با توضیح شفاهی — احتمالاً دشواری در خواندن/درک زبان، نه ریاضی.');
  }
  if (wordProblem === 'بی‌راه‌حل') {
    band = { label: BAND_LABELS.danger, color: 'danger' };
    interpretation.push('مسئله کلامی بی‌راه‌حل — شکست در حل مسئله؛ اولویت مداخله.');
  }

  const flags: ToolFlag[] = [];
  if (wordProblem === 'بی‌راه‌حل') {
    flags.push({ label: 'مسئله بی‌راه‌حل — نشانه پرخطر؛ پیگیری مداخله و ارزیابی زبان.', kind: 'referral' });
  }

  const subscaleScores: ToolSubscaleScore[] = [
    { id: 'main', name: 'روانی محاسبه', score: pctOfNorm, max: 100, color: band.color }
  ];
  if (numberSense !== null) {
    subscaleScores.push({ id: 'number_sense', name: 'حس عدد', score: numberSense, max: cfg.numberSense.max, color: thresholdColor(numberSense, cfg.numberSense.goodMin, cfg.numberSense.warnMin) });
  }
  if (numberLine !== null) {
    subscaleScores.push({ id: 'number_line', name: 'خط عدد', score: numberLine, max: cfg.numberLine.max, color: thresholdColor(numberLine, cfg.numberLine.goodMin, cfg.numberLine.warnMin) });
  }

  const chips: ToolChip[] = [
    { key: 'chip_calc_pct', label: 'درصد انتظار پایه', value: `${faNum(pctOfNorm)}٪` },
    { key: 'chip_calc_correct', label: 'محاسبه درست در ۲ دقیقه', value: faNum(calcCorrect as number) }
  ];
  if (numberSense !== null) {
    chips.push({ key: 'chip_number_sense', label: 'حس عدد', value: `${faNum(numberSense)} از ${faNum(cfg.numberSense.max)}` });
  }
  if (numberLine !== null) {
    chips.push({ key: 'chip_number_line', label: 'خط عدد', value: `${faNum(numberLine)} از ${faNum(cfg.numberLine.max)}` });
  }
  if (wordProblem.length > 0) {
    chips.push({ key: 'chip_word_problem', label: 'حل مسئله کلامی', value: wordProblem });
  }
  const calcBridge = exerciseBridgeForProbeCalc({
    factsDrill: conceptGood && pctOfNorm < PROBE_NORM_CONFIG.v2.bands.warnMinPct,
    numberSenseWeak:
      (numberSense !== null && numberSense < cfg.numberSense.goodMin)
      || (numberLine !== null && numberLine < cfg.numberLine.goodMin),
    wordProblem
  });
  if (calcBridge) {
    chips.push({ key: EXERCISE_BRIDGE_CHIP_KEY, label: EXERCISE_BRIDGE_CHIP_LABEL, value: calcBridge.labelFa });
  }

  return {
    dataStatus: 'complete',
    score: pctOfNorm,
    band,
    answered,
    total: CALC_KEYS.length,
    maxScore: 100,
    subscaleScores,
    flags,
    interpretation,
    chips,
    normFa: `انتظار پایه ${grade}: حدود ${faNum(expect)} محاسبه درست در ۲ دقیقه (تخمین داخلی مرکز)`,
    limitationFa: LIMITATION_FA
  };
}

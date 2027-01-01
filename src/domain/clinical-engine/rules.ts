import type { RuleSet } from './types';
import { FSIQ_BAND_RANGES } from './signals';

export const EVIDENCE_WEIGHTS = {
  probeDanger: 2,
  instrumentDanger: 2,
  instrumentWarn: 1,
  sdqDanger: 1,
  anamnesisFlag: 1
} as const;

export const WECHSLER_DANGER = 3;

export const CONFIDENCE_THRESHOLDS = { medium: 2, high: 3.5 } as const;

export const ODD_MIN_FULL_CRITERIA = 4;
export const ASD_B_FULL_CRITERIA = 2;
export const SCARED_SCHOOL_CUTOFF = 3;
export const BIF_IQ_RANGE = { min: 70, max: 84 } as const;

export { FSIQ_BAND_RANGES, fsiqBandOf, } from './signals';
export type { WechslerFsiqBand } from './signals';

export const FSIQ_BAND_BIF = FSIQ_BAND_RANGES.find((b) => b.band === 'BIF') as { band: 'BIF'; min: number; max: number; fa: string };
export const ID_PATH_MAX_FSIQ = FSIQ_BAND_BIF.min;
export const SCATTER_UNIFORM_MAX = 23;

export const RULES: RuleSet[] = [
  {
    targetKey: 'dyslexia',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'probe', toolKey: 'ce-probe-read-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب خواندن، سرعت یا دقت پایین‌تر از انتظار پایه بود.' },
      { kind: 'instrument', toolKey: 'ce-probe-read-v2', subscaleId: 'main', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب خواندن v2، عملکرد زیر انتظار پایه بود (تخمین داخلی).' },
      { kind: 'instrument', toolKey: 'ce-sld-class-t-v1', subscaleId: 'sld_read', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'فرم معلم کلاسی، نشانه‌های خواندن را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-read-v1', subscaleId: 'crita', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'چک‌لیست ملاکی خواندن، نشانه‌های محوری را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-read-v1', subscaleId: 'crita', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'چند نشانه محوری خواندن گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-read-core-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'در چیپ هسته خواندن، ضعف آشکار در مؤلفه‌های خواندن (مشاهده درمانگر) ثبت شده است — زمینهٔ پشتیبان نارساخوانی، نه جایگزین ارزیابی جامع خواندن.' },
      { kind: 'instrument', toolKey: 'ce-read-core-v1', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'در چیپ هسته خواندن، گیر مرزی در مؤلفه‌های خواندن (مشاهده درمانگر) ثبت شده است — زمینهٔ پشتیبان نارساخوانی، نه جایگزین ارزیابی جامع خواندن.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از خواندن در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: { parent: 'ce-sld-read-v1', teacher: 'ce-sld-read-v1' },
    criteriaMap: [
      { criterionId: 'dyslexia.a1', toolKey: 'ce-sld-read-v1', itemRefs: ['rA1', 'rA2'], passScore: 2 },
      { criterionId: 'dyslexia.a2', toolKey: 'ce-sld-read-v1', itemRefs: ['rA3', 'rA4', 'rA5'], passScore: 2 },
      { criterionId: 'dyslexia.a3', toolKey: 'ce-sld-read-v1', itemRefs: ['rA6'], passScore: 2 },
      { criterionId: 'sld.b', toolKey: 'ce-sld-read-v1', itemRefs: ['rB1', 'rB2'], passScore: 2 },
      { criterionId: 'sld.c', toolKey: 'ce-sld-read-v1', itemRefs: ['rC1'], passScore: 2 },
      { criterionId: 'sld.d', toolKey: 'ce-sld-read-v1', itemRefs: ['rD1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'opportunity_gap', fa: 'اگر استدلال سالم است، شکاف در پایه‌های مشخص و سابقه جابه‌جایی/غیبت دارد → فقر فرصت آموزشی را بررسی کنید.' },
      { targetKey: 'dysgraphia', fa: 'اگر خطای املای آوایی با WCPM پایین همراه است، خواندن و نوشتن با هم ارزیابی شوند.' }
    ],
    nextInstrument: ['ce-probe-read-v2', 'ce-sld-read-v1']
  },
  {
    targetKey: 'dysgraphia',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'probe', toolKey: 'ce-probe-write-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب نوشتن، خطای دیکته یا روانی نوشتن پایین‌تر از انتظار پایه بود.' },
      { kind: 'instrument', toolKey: 'ce-probe-write-v2', subscaleId: 'main', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب نوشتن v2، عملکرد زیر انتظار پایه بود (تخمین داخلی).' },
      { kind: 'instrument', toolKey: 'ce-sld-class-t-v1', subscaleId: 'sld_write', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'فرم معلم کلاسی، نشانه‌های نوشتن و املا را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-wri-v1', subscaleId: 'crita', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'چک‌لیست ملاکی نوشتن، نشانه‌های محوری را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-wri-v1', subscaleId: 'crita', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'چند نشانه محوری نوشتن گزارش شده است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از نوشتن و املا در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: { parent: 'ce-sld-wri-v1', teacher: 'ce-sld-wri-v1' },
    criteriaMap: [
      { criterionId: 'dysgraphia.a1', toolKey: 'ce-sld-wri-v1', itemRefs: ['wA1', 'wA3', 'wA4'], passScore: 2 },
      { criterionId: 'dysgraphia.a1', toolKey: 'ce-sld-wri-v1', itemRefs: ['wA6'], passScore: 2 },
      { criterionId: 'dysgraphia.a2', toolKey: 'ce-sld-wri-v1', itemRefs: ['wA2'], passScore: 2 },
      { criterionId: 'dysgraphia.a3', toolKey: 'ce-sld-wri-v1', itemRefs: ['wA5'], passScore: 2 },
      { criterionId: 'sld.b', toolKey: 'ce-sld-wri-v1', itemRefs: ['wB1', 'wB2'], passScore: 2 },
      { criterionId: 'sld.c', toolKey: 'ce-sld-wri-v1', itemRefs: ['wC1'], passScore: 2 },
      { criterionId: 'sld.d', toolKey: 'ce-sld-wri-v1', itemRefs: ['wD1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'motor_coordination', fa: 'اگر دکمه/قیچی/توپ هم مشکل دارند → DCDQ بگیرید؛ مشکل ممکن است حرکتی باشد نه صرفاً نوشتاری.' },
      { targetKey: 'dyslexia', fa: 'خطای دیکته آوایی + WCPM پایین → نارساخوانی همراه را بررسی کنید.' }
    ],
    nextInstrument: ['ce-probe-write-v2', 'ce-sld-wri-v1']
  },
  {
    targetKey: 'dyscalculia',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'probe', toolKey: 'ce-probe-calc-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب حساب، سلیقه یا مقایسه مقدار پایین‌تر از انتظار پایه بود.' },
      { kind: 'instrument', toolKey: 'ce-probe-calc-v2', subscaleId: 'main', band: 'danger', weight: EVIDENCE_WEIGHTS.probeDanger, fa: 'در پروب حساب v2، عملکرد زیر انتظار پایه بود (تخمین داخلی).' },
      { kind: 'instrument', toolKey: 'ce-sld-class-t-v1', subscaleId: 'sld_calc', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'فرم معلم کلاسی، نشانه‌های حساب را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-calc-v1', subscaleId: 'crita', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'چک‌لیست ملاکی ریاضی، نشانه‌های محوری را بالا گزارش کرده است.' },
      { kind: 'instrument', toolKey: 'ce-sld-calc-v1', subscaleId: 'crita', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'چند نشانه محوری ریاضی گزارش شده است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از حساب در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: { parent: 'ce-sld-calc-v1', teacher: 'ce-sld-calc-v1' },
    criteriaMap: [
      { criterionId: 'dyscalculia.a1', toolKey: 'ce-sld-calc-v1', itemRefs: ['cA1', 'cA6'], passScore: 2 },
      { criterionId: 'dyscalculia.a2', toolKey: 'ce-sld-calc-v1', itemRefs: ['cA2', 'cA3', 'cA4'], passScore: 2 },
      { criterionId: 'dyscalculia.a3', toolKey: 'ce-sld-calc-v1', itemRefs: ['cA5'], passScore: 2 },
      { criterionId: 'sld.b', toolKey: 'ce-sld-calc-v1', itemRefs: ['cB1', 'cB2'], passScore: 2 },
      { criterionId: 'sld.c', toolKey: 'ce-sld-calc-v1', itemRefs: ['cC1'], passScore: 2 },
      { criterionId: 'sld.d', toolKey: 'ce-sld-calc-v1', itemRefs: ['cD1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'opportunity_gap', fa: 'اگر فقط جدول ضرب نخوانده و استدلال سالم است → فقر فرصت آموزشی.' },
      { targetKey: 'test_anxiety', fa: 'اگر خطا فقط زیر فشار ارزشیابی است → اضطراب امتحان را بررسی کنید.' }
    ],
    nextInstrument: ['ce-probe-calc-v2', 'ce-sld-calc-v1']
  },
  {
    targetKey: 'adhd',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-snap-iv-p-v1', subscaleId: 'ia', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره کم‌توجهی در فرم والد بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-snap-iv-p-v1', subscaleId: 'hi', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره بیش‌فعالی/تکانشگری در فرم والد بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-snap-iv-t-v1', subscaleId: 'ia', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره کم‌توجهی در فرم معلم بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-snap-iv-t-v1', subscaleId: 'hi', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره بیش‌فعالی/تکانشگری در فرم معلم بالای حد انتظار است.' },
      { kind: 'sdq', toolKey: 'sdq-parent', subscaleId: 'hyper', band: 'danger', weight: EVIDENCE_WEIGHTS.sdqDanger, fa: 'زیرمقیاس بیش‌فعالی SDQ والد قابل توجه است.' },
      { kind: 'sdq', toolKey: 'ce-sdq-t-v1', subscaleId: 'hyper', band: 'danger', weight: EVIDENCE_WEIGHTS.sdqDanger, fa: 'زیرمقیاس بیش‌فعالی SDQ معلم قابل توجه است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از توجه و تمرکز در شرح حال خانواده ثبت شده است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از بی‌قراری و تکانش در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: { parent: 'ce-snap-iv-p-v1', teacher: 'ce-snap-iv-t-v1' },
    criteriaMap: [
      { criterionId: 'adhd.a1', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09'], passScore: 2 },
      { criterionId: 'adhd.a1', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09'], passScore: 2 },
      { criterionId: 'adhd.a2', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'], passScore: 2 },
      { criterionId: 'adhd.a2', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'], passScore: 2 },
      { criterionId: 'adhd.c', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'], passScore: 2 },
      { criterionId: 'adhd.c', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'odd', fa: 'اگر نافرمانی بر تکانشگری غالب است → چک‌لیست ODD بگیرید و تفکیک کنید.' },
      { targetKey: 'working_memory', fa: 'اگر فقط دستورهای چندمرحله‌ای ناقص می‌ماند ولی کار کوتاه را کامل می‌کند → حافظه کاری را بررسی کنید.' },
      { targetKey: 'anxiety', fa: 'اگر بی‌دقتی با نگرانی فراوان و نشانه جسمانی همراه است → SCARED بگیرید.' }
    ],
    nextInstrument: ['ce-snap-iv-t-v1', 'ce-snap-iv-p-v1']
  },
  {
    targetKey: 'autism',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-asd-criteria-v1', subscaleId: 'crita', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نشانه‌های محوری ارتباط اجتماعی بالا گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-asd-criteria-v1', subscaleId: 'critb', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'الگوهای تکراری/حسی بالا گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-asd-criteria-v1', subscaleId: 'crita', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'چند نشانه اجتماعی گزارش شده است.' }
    ],
    consensus: { parent: 'ce-asd-criteria-v1', teacher: 'ce-asd-criteria-v1' },
    criteriaMap: [
      { criterionId: 'autism.a1', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aA1', 'aA2', 'aA3'], passScore: 2 },
      { criterionId: 'autism.a2', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aA4', 'aA5'], passScore: 2 },
      { criterionId: 'autism.a3', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aA6'], passScore: 2 },
      { criterionId: 'autism.b1', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aB1', 'aB2'], passScore: 2 },
      { criterionId: 'autism.b2', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aB3', 'aB4'], passScore: 2 },
      { criterionId: 'autism.b3', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aB5'], passScore: 2 },
      { criterionId: 'autism.b4', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aB6', 'aB7'], passScore: 2 },
      { criterionId: 'autism.c', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aC1'], passScore: 2 },
      { criterionId: 'autism.d', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aD1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'speech_language', fa: 'اگر فقط فهم/بیان زبان دشوار است و الگوی تکراری/حسی ندارد → چک‌لیست زبان بگیرید.' },
      { targetKey: 'anxiety', fa: 'اگر اجتناب اجتماعی فقط در جمع‌های جدید است و رابطه صمیمی سالم دارد → اضطراب اجتماعی را بررسی کنید.' }
    ],
    nextInstrument: ['ce-asd-criteria-v1']
  },
  {
    targetKey: 'speech_language',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-speech-criteria-v1', subscaleId: 'lang', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'فهم/ساخت زبان بالای حد انتظار گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-speech-criteria-v1', subscaleId: 'speech', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'تلفظ اصوات بالای حد انتظار گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-speech-criteria-v1', subscaleId: 'fluency', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'روانی گفتار بالای حد انتظار گزارش شده است.' }
    ],
    consensus: { parent: 'ce-speech-criteria-v1', teacher: 'ce-speech-criteria-v1' },
    criteriaMap: [
      { criterionId: 'speech.a1', toolKey: 'ce-speech-criteria-v1', itemRefs: ['spL1', 'spL2', 'spL3', 'spL4', 'spL5', 'spL6'], passScore: 2 },
      { criterionId: 'speech.a2', toolKey: 'ce-speech-criteria-v1', itemRefs: ['spS1', 'spS2', 'spS3', 'spF1', 'spF2'], passScore: 2 },
      { criterionId: 'speech.d', toolKey: 'ce-speech-criteria-v1', itemRefs: ['spB1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'autism', fa: 'اگر الگوی تکراری/حسی و کمبود تقابل اجتماعی هست → چک‌لیست اتیسم بگیرید.' },
      { targetKey: 'opportunity_gap', fa: 'اگر زبان خانه غیرفارسی/دوزبانه و محرک کم است → بررسی محیط زبانی.' }
    ],
    nextInstrument: ['ce-speech-criteria-v1']
  },
  {
    targetKey: 'anxiety',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-scared-p-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره کل SCARED بالای مرز ۲۵ است.' },
      { kind: 'instrument', toolKey: 'ce-scared-p-v2', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره کل SCARED v2 بالای مرز ۲۵ است.' },
      { kind: 'instrument', toolKey: 'ce-scared-p-v1', subscaleId: 'gad', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'عامل اضطراب فراگیر بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-scared-p-v2', subscaleId: 'gad', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'عامل اضطراب فراگیر در SCARED v2 بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-scared-p-v2', subscaleId: 'panic', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'عامل وحشت‌زدگی/نشانه‌های جسمانی در SCARED v2 بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-scared-p-v2', subscaleId: 'sch', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'اجتناب از مدرسه در SCARED v2 بالای برش است.' },
      { kind: 'sdq', toolKey: 'sdq-parent', subscaleId: 'emo', band: 'danger', weight: EVIDENCE_WEIGHTS.sdqDanger, fa: 'زیرمقیاس هیجانی SDQ والد قابل توجه است.' },
      { kind: 'sdq', toolKey: 'ce-sdq-t-v1', subscaleId: 'emo', band: 'danger', weight: EVIDENCE_WEIGHTS.sdqDanger, fa: 'زیرمقیاس هیجانی SDQ معلم قابل توجه است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نشانه جسمانی صبحگاهی بدون علت پزشکی در شرح حال ثبت شده است.' }
    ],
    consensus: { parent: 'ce-scared-p-v1', teacher: 'ce-sdq-t-v1' },
    criteriaMap: [
      { criterionId: 'anxiety.a1', toolKey: 'ce-scared-p-v1', itemRefs: ['sc04', 'sc14', 'sc16'], passScore: 2 },
      { criterionId: 'anxiety.a1', toolKey: 'ce-scared-p-v2', itemRefs: ['sc04', 'sc14', 'sc13'], passScore: 2 },
      { criterionId: 'anxiety.a3', toolKey: 'ce-scared-p-v1', itemRefs: ['sc02', 'sc11', 'sc21'], passScore: 2 },
      { criterionId: 'anxiety.a3', toolKey: 'ce-scared-p-v2', itemRefs: ['sc02', 'sc11', 'sc21'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'test_anxiety', fa: 'اگر فقط به موقعیت ارزشیابی محدود است → اضطراب امتحان (وضعیت غیراختلالی).' },
      { targetKey: 'family_stress', fa: 'اگر شروع ناگهانی هم‌زمان با بحران خانوادگی است → استرس محیطی را بررسی کنید.' },
      { targetKey: 'autism', fa: 'اگر اجتناب اجتماعی همه‌جانبه و با الگوی حسی همراه است → چک‌لیست اتیسم.' }
    ],
    nextInstrument: ['ce-scared-p-v2']
  },
  {
    targetKey: 'motor_coordination',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-dcdq-v1', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'نمره کل DCDQ پایین‌تر از مرزِ گروه سنی است.' },
      { kind: 'instrument', toolKey: 'ce-dcdq-v1', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'نمره کل DCDQ بسته به سن در بازه مرزی است — با مرزِ گروه سنی مقایسه شود.' }
    ],
    consensus: undefined,
    criteriaMap: [
      { criterionId: 'dcd.b', toolKey: 'ce-dcdq-v1', itemRefs: [], passScore: 0 }
    ],
    differentials: [
      { targetKey: 'dysgraphia', fa: 'اگر فقط نوشتن ضعیف است → چک‌لیست نوشتن و پروب دیکته بگیرید.' },
      { targetKey: 'adhd', fa: 'اگر افتادگی از تکانشگری است (نه بی‌برنامگی حرکت) → SNAP-IV.' }
    ],
    nextInstrument: ['ce-dcdq-v1']
  },
  {
    targetKey: 'odd',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'instrument', toolKey: 'ce-odd-criteria-v1', subscaleId: 'crita', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentDanger, fa: 'الگوی مقابله‌گری بالای حد انتظار گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-odd-criteria-v1', subscaleId: 'crita', band: 'warn', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'چند ملاک مقابله‌گری با نمره کامل گزارش شده است.' },
      { kind: 'instrument', toolKey: 'ce-snap-iv-p-v1', subscaleId: 'odd', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'زیرمقیاس نافرمانی SNAP-IV والد بالای حد انتظار است.' },
      { kind: 'instrument', toolKey: 'ce-odd-criteria-v2', subscaleId: 'main', band: 'danger', weight: EVIDENCE_WEIGHTS.instrumentWarn, fa: 'فرم کوتاه نافرمانی (بر پایه SNAP همان پرکننده)، الگوی مقابله‌گری را بالای حد انتظار نشان می‌دهد.' },
      { kind: 'sdq', toolKey: 'sdq-parent', subscaleId: 'cond', band: 'danger', weight: EVIDENCE_WEIGHTS.sdqDanger, fa: 'زیرمقیاس رفتاری SDQ والد قابل توجه است.' }
    ],
    consensus: { parent: 'ce-odd-criteria-v1', teacher: 'ce-odd-criteria-v1' },
    voteMode: 'any_distinct',
    criteriaMap: [
      { criterionId: 'odd.a1', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA1'], passScore: 2 },
      { criterionId: 'odd.a2', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA2'], passScore: 2 },
      { criterionId: 'odd.a3', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA3'], passScore: 2 },
      { criterionId: 'odd.a4', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA4'], passScore: 2 },
      { criterionId: 'odd.a5', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA5'], passScore: 2 },
      { criterionId: 'odd.a6', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA6'], passScore: 2 },
      { criterionId: 'odd.a7', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA7'], passScore: 2 },
      { criterionId: 'odd.a8', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oA8'], passScore: 2 },
      { criterionId: 'odd.a1', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s19'], passScore: 2 },
      { criterionId: 'odd.a1', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s19'], passScore: 2 },
      { criterionId: 'odd.a2', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s20'], passScore: 2 },
      { criterionId: 'odd.a2', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s20'], passScore: 2 },
      { criterionId: 'odd.a3', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s21'], passScore: 2 },
      { criterionId: 'odd.a3', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s21'], passScore: 2 },
      { criterionId: 'odd.a4', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s22'], passScore: 2 },
      { criterionId: 'odd.a4', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s22'], passScore: 2 },
      { criterionId: 'odd.a5', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s23'], passScore: 2 },
      { criterionId: 'odd.a5', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s23'], passScore: 2 },
      { criterionId: 'odd.a6', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s24'], passScore: 2 },
      { criterionId: 'odd.a6', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s24'], passScore: 2 },
      { criterionId: 'odd.a7', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s25'], passScore: 2 },
      { criterionId: 'odd.a7', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s25'], passScore: 2 },
      { criterionId: 'odd.a8', toolKey: 'ce-snap-iv-p-v1', itemRefs: ['s26'], passScore: 2 },
      { criterionId: 'odd.a8', toolKey: 'ce-snap-iv-t-v1', itemRefs: ['s26'], passScore: 2 },
      { criterionId: 'odd.b', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oB1'], passScore: 2 },
      { criterionId: 'odd.c', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oC1'], passScore: 2 },
      { criterionId: 'odd.d', toolKey: 'ce-odd-criteria-v1', itemRefs: ['oD1'], passScore: 2 },
      { criterionId: 'odd.b', toolKey: 'ce-odd-criteria-v2', itemRefs: ['oB1'], passScore: 2 },
      { criterionId: 'odd.c', toolKey: 'ce-odd-criteria-v2', itemRefs: ['oC1'], passScore: 2 },
      { criterionId: 'odd.d', toolKey: 'ce-odd-criteria-v2', itemRefs: ['oD1'], passScore: 2 }
    ],
    differentials: [
      { targetKey: 'adhd', fa: 'اگر بدرفتاری از تکانه است (نه مقابله‌گری هدفمند) → SNAP-IV هر دو مرجع.' },
      { targetKey: 'family_stress', fa: 'اگر شروع هم‌زمان با بحران خانوادگی است → استرس محیطی را بررسی کنید.' }
    ],
    nextInstrument: ['ce-odd-criteria-v2']
  },
  {
    targetKey: 'slow_learner',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'wechsler', toolKey: 'ce-wechsler-w4-v1', band: 'danger', weight: WECHSLER_DANGER, fa: 'هوشبهر کلی وکسلر در محدوده مرزی (۷۰ تا ۸۴) است.' },
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'افت تحصیلی تدریجی همه‌درسی در شرح حال ثبت شده است.' }
    ],
    consensus: undefined,
    criteriaMap: [
      { criterionId: 'bif.a', toolKey: 'ce-wechsler-w4-v1', itemRefs: [], passScore: 0 },
      { criterionId: 'bif.b', toolKey: 'ce-anamnesis-v3', itemRefs: [], passScore: 0 },
      { criterionId: 'bif.c', toolKey: 'ce-anamnesis-v3', itemRefs: [], passScore: 0 }
    ],
    differentials: [
      { targetKey: 'opportunity_gap', fa: 'اگر استدلال سالم و شکاف پایه‌ای است → فقر فرصت؛ وکسلر فرق اصلی را می‌گوید.' },
      { targetKey: 'working_memory', fa: 'اگر فقط بار پردازش مشکل دارد و استدلال خوب است → حافظه کاری.' }
    ],
    nextInstrument: ['ce-anamnesis-v3']
  },
  {
    targetKey: 'test_anxiety',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'نگرانی جدی از اضطراب امتحان در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: undefined,
    criteriaMap: [],
    differentials: [
      { targetKey: 'anxiety', fa: 'اگر نگرانی خارج از موقعیت امتحان هم هست → SCARED بگیرید؛ اضطراب فراگیر را از اضطراب امتحان جدا کنید.' }
    ],
    nextInstrument: ['ce-anamnesis-v3']
  },
  {
    targetKey: 'family_stress',
    batteryVersion: 'battery-v1',
    evidence: [
      { kind: 'anamnesis', toolKey: 'ce-anamnesis-v3', band: 'danger', weight: EVIDENCE_WEIGHTS.anamnesisFlag, fa: 'رویداد بحرانی اخیر در شرح حال خانواده ثبت شده است.' }
    ],
    consensus: undefined,
    criteriaMap: [],
    differentials: [
      { targetKey: 'anxiety', fa: 'اگر نگرانی پایدار و فراگیر است و به بحران گره نخورده → SCARED بگیرید.' },
      { targetKey: 'odd', fa: 'اگر مقابله‌گری پس از بحران خانوادگی تشدید شده است → چک‌لیست ODD بگیرید.' }
    ],
    nextInstrument: ['ce-anamnesis-v3']
  }
];

export function rulesOf(targetKey: string): RuleSet | undefined {
  return RULES.find((r) => r.targetKey === targetKey);
}

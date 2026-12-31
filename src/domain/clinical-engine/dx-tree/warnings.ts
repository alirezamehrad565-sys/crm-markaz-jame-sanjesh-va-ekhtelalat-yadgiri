import type { DxComplaintCode, DxWarning, DxWarningCode, DxWarningInput, DxWarningStop } from './types';
import { DX_WARNING_TITLES_FA } from './knowledge';

const WRN04_TRIGGER_COMPLAINTS = ['in-read', 'in-write', 'in-lang', 'in-motor'] as const satisfies readonly DxComplaintCode[];

interface DxWarningSpec {
  code: DxWarningCode;
  stop: DxWarningStop;
  triggerFa: string;
  referToFa: string;
  reopenFa: string;
  isActive: (input: DxWarningInput) => boolean;
}

const DX_WARNING_SPECS: readonly DxWarningSpec[] = [
  {
    code: 'wrn-01',
    stop: 'halt',
    triggerFa: 'از دست‌دادن مهارت‌های کسب‌شده (زبان، حرکت، بهداشت) ثبت شده است؛ توقف کامل مسیر عادی تا تأیید پسرفت در دو منبع.',
    referToFa: 'متخصص مغز و اعصاب کودکان',
    reopenFa: 'ثبت نظر متخصص پس از ارزیابی عصبی',
    isActive: (input) => input.anam.regressionSignal
  },
  {
    code: 'wrn-02',
    stop: 'halt',
    triggerFa: 'انحراف حاد از خط پایه در بازهٔ هفته‌ها (نه سیر تدریجی) ثبت شده است؛ مسیر تا بررسی پزشکی متوقف می‌شود.',
    referToFa: 'پزشک عمومی، سپس متخصص مغز و اعصاب کودکان',
    reopenFa: 'رد مستند علت پزشکی در پرونده',
    isActive: (input) => input.anam.suddenOnsetSignal
  },
  {
    code: 'wrn-03',
    stop: 'halt',
    triggerFa: 'تشنج، اختلال هوشیاری یا علائم عصبی جدید ثبت شده است؛ توقف فوری و قطعی و هیچ ارزیابی رشدی ادامه نمی‌یابد.',
    referToFa: 'اورژانس در فوریت، سپس متخصص مغز و اعصاب کودکان',
    reopenFa: 'مجوز کتبی متخصص مغز و اعصاب کودکان در پرونده',
    isActive: (input) => input.anam.seizures
  },
  {
    code: 'wrn-04',
    stop: 'suspend',
    triggerFa: 'شکایت خواندن یا نوشتن یا زبان یا حرکتی ثبت شده است ولی غربال معتبر و اخیر شنوایی و بینایی در پرونده نیست؛ نتیجه‌گیری تشخیصی و تفسیر نمره‌ها تا ثبت نتیجهٔ غربال تعلیق می‌شود.',
    referToFa: 'بینایی‌سنج و شنوایی‌سنج',
    reopenFa: 'ثبت نتیجهٔ غربال با تاریخ غربال و نتیجه در پرونده',
    isActive: (input) =>
      !input.hearingVisionScreened &&
      !input.hearingClosed &&
      !input.visionClosed &&
      WRN04_TRIGGER_COMPLAINTS.some((code) => input.complaints.includes(code))
  },
  {
    code: 'wrn-05',
    stop: 'halt',
    triggerFa: 'خودآسیبی، افکار خودکشی، خطر برای دیگران یا رویداد بحرانی ثبت شده است؛ کد مستقل ایمنی ثبت و کودک تنها رها نمی‌شود.',
    referToFa: 'روان‌پزشک کودک؛ در فوریت اورژانس',
    reopenFa: 'پایداری ایمنی به‌علاوهٔ تصمیم متخصص',
    isActive: (input) => input.anam.safetySignal || input.anam.crisisSignal || input.safetyFlagged
  },
  {
    code: 'wrn-06',
    stop: 'conditional',
    triggerFa: 'نشانهٔ جسمی مزمن بدون توضیح پزشکی (درد صبحگاهی یا خستگی مزمن) ثبت شده است؛ مسیر عادی ادامه می‌یابد ولی خروجی تشخیصی تا نظر پزشک قفل می‌شود.',
    referToFa: 'پزشک عمومی و تخصص مربوط',
    reopenFa: 'ثبت نظر پزشک در پرونده',
    isActive: (input) => (input.anam.medicalNoteFa ?? '').trim().length > 0
  },
  {
    code: 'wrn-07',
    stop: 'halt',
    triggerFa: 'گزارش آزار یا غفلت یا قلدری ثبت شده است؛ پرچم تروما به شاخهٔ F با حساسیت بالا می‌رود و موتور روایت کودک را واکاوی تشخیصی نمی‌کند.',
    referToFa: 'بهزیستی یا مددکار مدرسه به‌علاوهٔ روان‌پزشک کودک',
    reopenFa: 'فقط با هماهنگی نهاد حفاظت',
    isActive: (input) => input.anam.bullySignal
  }
];

export function evaluateWarnings(input: DxWarningInput): DxWarning[] {
  return DX_WARNING_SPECS.filter((spec) => spec.isActive(input)).map((spec) => ({
    code: spec.code,
    titleFa: DX_WARNING_TITLES_FA[spec.code],
    stop: spec.stop,
    triggerFa: spec.triggerFa,
    referToFa: spec.referToFa,
    reopenFa: spec.reopenFa
  }));
}

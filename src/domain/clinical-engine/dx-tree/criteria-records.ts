import type { DxComplaintCode, DxCriterionRecord, DxNodeRecord } from './types';

const ANAMNESIS_V4_GAP_FA = 'اکنون از شرح‌حال نسخهٔ ۴ خوانده می‌شود؛ تا آن زمان ارزیابی‌نشده می‌ماند';

const SLD_NOTE_FA =
  'نمرهٔ ضعیف پروب به‌تنهایی ملاک cB را محقق نمی‌کند؛ بدون سنجهٔ استاندارد سطح‌بندی‌شده و مستند مداخلهٔ شش‌ماههٔ هدفمند، وضعیت فرضیه از «شواهد حمایتی دارد» فراتر نمی‌رود؛ تأیید یک مشخص‌کننده، بررسی دو مشخص‌کنندهٔ دیگر و ADHD و زبان را نمی‌بندد.';

function exclusionCriterion(id: string, textFa: string): DxCriterionRecord {
  return {
    id, group: 'تبیین بهتر', textFa, required: true, thresholdFa: null,
    engineCriterionIds: [], witnessToolKeys: ['ce-anamnesis-v3', 'ce-external-note-v1'],
    witnessItemRefs: [], passScore: null, minSymptoms: null,
    tallyMode: 'exclusion', aggregation: 'all', gapFa: null
  };
}

function manualCriterion(id: string, group: string, textFa: string, thresholdFa: string, witnessToolKeys: readonly string[], gapFa: string): DxCriterionRecord {
  return {
    id, group, textFa, required: true, thresholdFa, engineCriterionIds: [], witnessToolKeys,
    witnessItemRefs: [], passScore: null, minSymptoms: null,
    tallyMode: 'manual_unavailable', aggregation: 'all', gapFa
  };
}

function anamnesisV4Criterion(id: string, group: string, textFa: string, thresholdFa: string, fieldRef: string): DxCriterionRecord {
  return {
    id, group, textFa, required: true, thresholdFa, engineCriterionIds: [], witnessToolKeys: ['ce-anamnesis-v4'],
    witnessItemRefs: [fieldRef], passScore: null, minSymptoms: null,
    tallyMode: 'anamnesis_v4', aggregation: 'all', gapFa: ANAMNESIS_V4_GAP_FA
  };
}

function criteriaStatusCriterion(id: string, group: string, textFa: string, thresholdFa: string, engineCriterionIds: readonly string[], witnessToolKeys: readonly string[], witnessItemRefs: readonly string[], passScore: number | null, minSymptoms: number | null, tallyMode: 'criteria_status' | 'symptom_count'): DxCriterionRecord {
  return {
    id, group, textFa, required: true, thresholdFa, engineCriterionIds, witnessToolKeys,
    witnessItemRefs, passScore, minSymptoms, tallyMode, aggregation: 'any', gapFa: null
  };
}

function l1Node(id: string, titleFa: string, targetKey: string, complaints: readonly DxComplaintCode[], criteria: readonly DxCriterionRecord[], noteFa: string): DxNodeRecord {
  return { id, tier: 1, titleFa, targetKey, complaints, criteria, noteFa };
}

export const DX_L1_NODES: readonly DxNodeRecord[] = [
  l1Node('dx-a5-read', 'اختلال یادگیری ویژه با نقص در خواندن', 'dyslexia', ['in-read'], [
    criteriaStatusCriterion('dx-a5-read.cA', 'نشانه', 'حداقل یک نشانه از گروه‌های نشانهٔ خواندن: دقت واژه، روانی خواندن، درک مطلب', 'حداقل یک نشانه از گروه‌های نشانهٔ خواندن؛ پایداری حداقل ۶ ماه علی‌رغم مداخلهٔ هدفمند مناسب', ['dyslexia.a1', 'dyslexia.a2', 'dyslexia.a3'], ['ce-sld-read-v1'], ['rA1', 'rA2', 'rA3', 'rA4', 'rA5', 'rA6'], 2, null, 'criteria_status'),
    manualCriterion('dx-a5-read.cB', 'عملکرد', 'مهارت خواندن به‌مراتب زیر انتظار سن و پایه، با تأیید سنجهٔ استاندارد فردی به‌علاوهٔ ارزیابی بالینی', 'نمرهٔ سنجهٔ استاندارد زیر انتظار؛ تا بازهنجاریابی فارسی، برش‌های پروب فعلی (نسبت خطر ۰٫۸، باندهای ok و warn) با برچسب «تخمین داخلی» به کار می‌رود', ['ce-probe-read-v1', 'ce-probe-read-v2'], 'سنجهٔ استاندارد سطح‌بندی‌شدهٔ اختصاصی در مرکز نیست؛ تا بازهنجاریابی، برش‌های پروب با برچسب تخمین داخلی به کار می‌رود'),
    anamnesisV4Criterion('dx-a5-read.cC', 'شروع', 'شروع دشواری خواندن در سال‌های مدرسه', 'شروع هم‌زمان یا پیش از سال‌های مدرسه', 'school_onset'),
    exclusionCriterion('dx-a5-read.cD', 'دشواری بهتر با نقص ذهنی، حسی، عصبی، آموزش ناکافی، غیبت، دوزبانگی یا عوامل هیجانی و پزشکی تبیین نشود')
  ], SLD_NOTE_FA),
  l1Node('dx-a5-write', 'اختلال یادگیری ویژه با نقص در بیان نوشتاری', 'dysgraphia', ['in-write'], [
    criteriaStatusCriterion('dx-a5-write.cA', 'نشانه', 'حداقل یک نشانه از گروه‌های نشانهٔ نوشتاری: املای نادقیق، دستور و نشانه‌گذاری، وضوح و سازمان نوشتار', 'حداقل یک نشانه از گروه‌های نشانهٔ نوشتاری؛ پایداری حداقل ۶ ماه علی‌رغم مداخلهٔ هدفمند مناسب', ['dysgraphia.a1', 'dysgraphia.a2', 'dysgraphia.a3'], ['ce-sld-wri-v1'], ['wA1', 'wA2', 'wA3', 'wA4', 'wA5'], 2, null, 'criteria_status'),
    manualCriterion('dx-a5-write.cB', 'عملکرد', 'مهارت نوشتن به‌مراتب زیر انتظار سن و پایه، با تأیید سنجهٔ استاندارد فردی به‌علاوهٔ ارزیابی بالینی', 'نمرهٔ سنجهٔ استاندارد زیر انتظار؛ تا بازهنجاریابی فارسی، برش‌های پروب فعلی (نسبت خطر ۰٫۸، باندهای ok و warn) با برچسب «تخمین داخلی» به کار می‌رود', ['ce-probe-write-v1', 'ce-probe-write-v2'], 'سنجهٔ استاندارد سطح‌بندی‌شدهٔ اختصاصی در مرکز نیست؛ تا بازهنجاریابی، برش‌های پروب با برچسب تخمین داخلی به کار می‌رود'),
    anamnesisV4Criterion('dx-a5-write.cC', 'شروع', 'شروع دشواری نوشتن در سال‌های مدرسه', 'شروع هم‌زمان یا پیش از سال‌های مدرسه', 'school_onset'),
    exclusionCriterion('dx-a5-write.cD', 'دشواری بهتر با نقص ذهنی، حسی، عصبی، آموزش ناکافی، غیبت، دوزبانگی یا عوامل هیجانی و پزشکی تبیین نشود')
  ], SLD_NOTE_FA),
  l1Node('dx-a5-math', 'اختلال یادگیری ویژه با نقص در ریاضی', 'dyscalculia', ['in-math'], [
    criteriaStatusCriterion('dx-a5-math.cA', 'نشانه', 'حداقل یک نشانه از گروه‌های نشانهٔ ریاضی: حس عدد، یادآوری حقایق، محاسبهٔ دقیق و روان، استدلال ریاضی', 'حداقل یک نشانه از گروه‌های نشانهٔ ریاضی؛ پایداری حداقل ۶ ماه علی‌رغم مداخلهٔ هدفمند مناسب', ['dyscalculia.a1', 'dyscalculia.a2', 'dyscalculia.a3'], ['ce-sld-calc-v1'], ['cA1', 'cA2', 'cA3', 'cA4', 'cA5', 'cA6'], 2, null, 'criteria_status'),
    manualCriterion('dx-a5-math.cB', 'عملکرد', 'مهارت ریاضی به‌مراتب زیر انتظار سن و پایه، با تأیید سنجهٔ استاندارد فردی به‌علاوهٔ ارزیابی بالینی', 'نمرهٔ سنجهٔ استاندارد زیر انتظار؛ تا بازهنجاریابی فارسی، برش‌های پروب فعلی (نسبت خطر ۰٫۸، باندهای ok و warn) با برچسب «تخمین داخلی» به کار می‌رود', ['ce-probe-calc-v1', 'ce-probe-calc-v2'], 'سنجهٔ استاندارد سطح‌بندی‌شدهٔ اختصاصی در مرکز نیست؛ تا بازهنجاریابی، برش‌های پروب با برچسب تخمین داخلی به کار می‌رود'),
    anamnesisV4Criterion('dx-a5-math.cC', 'شروع', 'شروع دشواری ریاضی در سال‌های مدرسه', 'شروع هم‌زمان یا پیش از سال‌های مدرسه', 'school_onset'),
    exclusionCriterion('dx-a5-math.cD', 'دشواری بهتر با نقص ذهنی، حسی، عصبی، آموزش ناکافی، غیبت، دوزبانگی یا عوامل هیجانی و پزشکی تبیین نشود')
  ], SLD_NOTE_FA),
  l1Node('dx-a3-adhd', 'اختلال نقص توجه و بیش‌فعالی', 'adhd', ['in-attn', 'in-read', 'in-write', 'in-math', 'in-behavior', 'in-sleep', 'in-tic', 'in-academic'], [
    criteriaStatusCriterion('dx-a3-adhd.cA', 'نشانه', 'حداقل شش نشانه از نه نشانهٔ بی‌توجهی یا حداقل شش نشانه از نه نشانهٔ بیش‌فعالی و تکانشگری برای افراد تا ۱۶ سال', 'حداقل ۶ نشانه از ۹ در یکی از دو خوشه (۵ از ۹ در ۱۷ سال به بالا — نیازمند تأیید متخصص)', ['adhd.a1', 'adhd.a2'], ['ce-snap-iv-p-v1', 'ce-snap-iv-t-v1'], ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'], 2, 6, 'symptom_count'),
    anamnesisV4Criterion('dx-a3-adhd.cB', 'شروع', 'چند نشانه پیش از ۱۲ سالگی', 'شروع پیش از ۱۲ سالگی', 'onset_before_12'),
    anamnesisV4Criterion('dx-a3-adhd.cC', 'مدت', 'نشانه‌ها حداقل شش ماه', 'مدت حداقل ۶ ماه', 'duration_months'),
    criteriaStatusCriterion('dx-a3-adhd.cD', 'چندمحیطی', 'نشانه‌ها در دو محیط یا بیشتر (خانه و مدرسه)', 'دو منبع مستقل از دو محیط', ['adhd.c'], ['ce-snap-iv-p-v1', 'ce-snap-iv-t-v1'], [], null, null, 'criteria_status'),
    anamnesisV4Criterion('dx-a3-adhd.cE', 'اختلال عملکرد', 'تداخل با عملکرد تحصیلی یا اجتماعی', 'تداخل مستند با عملکرد تحصیلی یا اجتماعی', 'impairment_visible'),
    exclusionCriterion('dx-a3-adhd.cF', 'با اضطراب، خلق، خواب، اختلال یادگیری، زبان، حسی، پزشکی یا تروما تبیین نشود')
  ], 'SNAP-IV مثبت به‌تنهایی ADHD را تأیید نمی‌کند؛ شمارش نشانه از مصاحبهٔ ملاک‌محور استخراج می‌شود نه جمع نمرهٔ پرسش‌نامه؛ خروجی موتور در بهترین حالت «ملاک‌ها احراز شده — منتظر تأیید متخصص» است.'),
  l1Node('dx-a6-lang', 'اختلال زبان', 'speech_language', ['in-lang', 'in-read', 'in-write', 'in-dev', 'in-social'], [
    manualCriterion('dx-a6-lang.cA', 'نشانه', 'دشواری پایدار در کسب و کاربرد زبان در مدالیته‌های مختلف (واژگان، ساختار جمله، گفتمان) زیر انتظار سن', 'عملکرد زیر انتظار سن در ارزیابی استاندارد زبان دریافتی یا بیانی', [], 'ابزار استاندارد زبان در مرکز نیست؛ مسیر ارجاع الزامی گفتاردرمانگر'),
    manualCriterion('dx-a6-lang.cB', 'اختلال', 'تداخل با ارتباط، مشارکت اجتماعی، دستاورد تحصیلی یا خودبسندگی', 'گزارش دو محیط', ['ce-external-note-v1', 'ce-anamnesis-v3'], 'ابزار استاندارد زبان در مرکز نیست؛ مسیر ارجاع الزامی گفتاردرمانگر'),
    manualCriterion('dx-a6-lang.cC', 'شروع', 'شروع در دورهٔ رشدی اولیه', 'شروع در دورهٔ رشد اولیه', ['ce-anamnesis-v3'], 'مستند شروع از شرح‌حال رشدی تأمین می‌شود؛ ملاک ماشینی شروع در قواعد فعلی موتور ثبت نشده — شکاف ثبت‌شده'),
    exclusionCriterion('dx-a6-lang.cD', 'با کم‌شنویی، نقص حرکتی گفتار، نقص ذهنی، وضعیت نورولوژیک و پزشکی تبیین نشود')
  ], 'بدون راستی‌آزمایی شنوایی فرضیهٔ زبان بسته نمی‌شود؛ دوزبانگی و مواجههٔ محدود اختلال نیستند؛ هر مسیر زبان پس از هشدار WRN-04 با ارجاع ثبت‌شدهٔ گفتاردرمانی همراه می‌شود.'),
  l1Node('dx-a10-dcd', 'اختلال هماهنگی رشدی', 'motor_coordination', ['in-motor', 'in-write', 'in-dev'], [
    criteriaStatusCriterion('dx-a10-dcd.cA', 'مهارت', 'کسب و اجرای مهارت حرکتی هماهنگ به‌مراتب زیر انتظار سن و فرصت یادگیری؛ ناشی‌گر، کند یا نادقیق', 'نمرهٔ DCDQ زیر برش سنی (زیر ۸ سال: ۳۱؛ ۸ تا ۹ سال: ۴۰؛ ۱۰ سال به بالا: ۴۲) با مقایسهٔ اکید', ['dcd.a'], ['ce-dcdq-v1'], [], null, null, 'criteria_status'),
    manualCriterion('dx-a10-dcd.cB', 'تداخل', 'تداخل معنادار و پایدار با خودمراقبت، تحصیل (به‌ویژه نوشتار)، بازی و فراغت', 'گزارش عملکرد روزمره', ['ce-id-adapt-v1'], 'ملاک تداخل عملکرد روزمره با چیپ مشاهدهٔ ساخت‌یافته یا فرم ADL تأمین می‌شود'),
    manualCriterion('dx-a10-dcd.cC', 'شروع', 'شروع در دورهٔ رشدی اولیه', 'شروع در دورهٔ رشد اولیه', ['ce-anamnesis-v3'], 'مستند شروع از شرح‌حال رشدی تأمین می‌شود — شکاف ثبت‌شده'),
    exclusionCriterion('dx-a10-dcd.cD', 'با ناتوانی هوشی، نقص بینایی یا وضعیت نورولوژیک تبیین نشود')
  ], 'DCDQ جایگزین ارزیابی حرکتی استاندارد نیست و به‌تنهایی تشخیص نمی‌دهد؛ DCD در DSM مشخص‌کنندهٔ شدت رسمی ندارد و توصیف پرونده (غالب ظریف، درشت، ترکیبی) حفظ می‌شود؛ غربال بینایی پیش از نتیجه‌گیری اجباری است.')
];

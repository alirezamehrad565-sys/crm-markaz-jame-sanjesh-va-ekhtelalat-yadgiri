import { PROBE_DANGER_RATIO } from '@domain/tools';
import type { EvidenceEvent } from './types';
import {
  engineFactsOf,
  anamV3ValueOf,
  ANAMNESIS_V2_KEY,
  PROBES,
  type EngineFacts
} from './infer';
import { PROBE_COVERAGE_NOTE_FA, probeCoverageNoteFa } from './consensus';
import { PROBE_AREA_V1_V2_KEYS } from './probe-keys';
import { FSIQ_BAND_BIF } from './rules';
import { scaredSchoolAvoidanceOf, scaredViewOf, SCARED_GAD_SUBSCALE_ID } from './scared-view';

export interface BasisRule {
  key: string;
  targetKey: string;
  ifFa: string;
  thenFa: string;
  sourceFa: string;
  detect: (f: EngineFacts) => boolean;
}

const WECHSLER_KEY = 'ce-wechsler-w4-v1';
const READ_CORE_KEY = 'ce-read-core-v1';
const READ_CORE_WEAK = 'ضعف آشکار';

function colorOfEvent(event: EvidenceEvent | undefined, subscaleId?: string): 'ok' | 'warn' | 'danger' | null {
  if (!event) return null;
  if (subscaleId) {
    const ss = event.analysis?.subscaleScores?.find((s) => s.id === subscaleId);
    if (!ss) return null;
    if (ss.color) return ss.color;
  }
  return event.analysis?.band === null ? null : ((event.analysis?.band as 'ok' | 'warn' | 'danger' | undefined) ?? null);
}

function colorOf(f: EngineFacts, toolKey: string, subscaleId?: string): 'ok' | 'warn' | 'danger' | null {
  return colorOfEvent(f.latest.get(toolKey), subscaleId);
}

function probeColor(f: EngineFacts, probeKey: string): 'ok' | 'danger' | null {
  const def = PROBES.find((p) => p.toolKey === probeKey);
  const event = f.latest.get(probeKey);
  if (!def || !event) return null;
  const raw = event.payload?.[def.valueField]?.value;
  const grade = event.payload?.[def.gradeField]?.value;
  if (raw === undefined || !grade) return null;
  const value = Number(String(raw).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
  const n = def.norm[grade];
  if (!Number.isFinite(value) || !n) return null;
  return value < n * PROBE_DANGER_RATIO ? 'danger' : 'ok';
}

function probeGradeUncovered(f: EngineFacts, probeKey: string): boolean {
  const event = f.latest.get(probeKey);
  return event !== undefined && probeCoverageNoteFa(event) !== null;
}

function readCoreLevel(f: EngineFacts, itemKey: string): string | null {
  return f.latest.get(READ_CORE_KEY)?.payload?.[itemKey]?.value ?? null;
}

function anamNum(f: EngineFacts, fieldKey: string): number | null {
  const label = f.latest.get(f.anamKey)?.payload?.[fieldKey]?.value ?? '';
  if (!label) return null;
  if (f.anamKey === ANAMNESIS_V2_KEY) return null;
  return anamV3ValueOf(fieldKey, label);
}

const weakIndex = (v: number | null) => v !== null && v < 85;

export const BASIS_RULES: BasisRule[] = [
  {
    key: 'dyslexia_pa', targetKey: 'dyslexia',
    ifFa: 'آگاهی واج‌شناختی در هسته خواندن «ضعف آشکار» است',
    thenFa: 'تمرین‌های واج‌شناسی (بخشیدن، ترکیب، قافیه) روزانه کوتاه + رمزگشایی هدایت‌شده روی واژه تازه',
    sourceFa: 'هسته خواندن',
    detect: (f) => readCoreLevel(f, 'pa') === READ_CORE_WEAK
  },
  {
    key: 'dyslexia_fluency', targetKey: 'dyslexia',
    ifFa: 'روانی‌خواندن در پروب زیر ۸۰٪ انتظار پایه است',
    thenFa: 'تمرین روانی و تکرار — خواندن تکراریِ متن هم‌پایه با نمودار پیشرفت',
    sourceFa: 'پروب روانی‌خواندن',
    detect: (f) => probeColor(f, 'ce-probe-read-v1') === 'danger'
  },
  {
    key: 'dysgraphia_probe', targetKey: 'dysgraphia',
    ifFa: 'روانی‌نوشتن/املا در پروب زیر انتظار پایه است',
    thenFa: 'کپی‌برداری زمان‌دار + بازنویسی املای قاعده‌مند (الگو به الگو، نه کلمه‌حفظی)',
    sourceFa: 'پروب روانی‌نوشتن',
    detect: (f) => probeColor(f, 'ce-probe-write-v1') === 'danger'
  },
  {
    key: 'dyslexia_probe_v2', targetKey: 'dyslexia',
    ifFa: 'پروب خواندن نسخهٔ دوم، عملکرد را زیر انتظار پایه نشان داده است (تخمین داخلی)',
    thenFa: 'تمرین روانی‌خواندن تکراری روزانه شروع شود و برای کالیبراسیون، پروب نرمال‌دار نسخهٔ اول نیز ثبت گردد',
    sourceFa: 'پروب خواندن v2',
    detect: (f) => colorOf(f, 'ce-probe-read-v2', 'main') === 'danger'
  },
  {
    key: 'dysgraphia_probe_v2', targetKey: 'dysgraphia',
    ifFa: 'پروب نوشتن نسخهٔ دوم، عملکرد را زیر انتظار پایه نشان داده است (تخمین داخلی)',
    thenFa: 'کپی‌برداری زمان‌دار و بازنویسی املای قاعده‌مند شروع شود؛ برای برآورد رسمی، پروب نرمال‌دار نسخهٔ اول تکمیل گردد',
    sourceFa: 'پروب نوشتن v2',
    detect: (f) => colorOf(f, 'ce-probe-write-v2', 'main') === 'danger'
  },
  {
    key: 'dyscalculia_probe_v2', targetKey: 'dyscalculia',
    ifFa: 'پروب حساب نسخهٔ دوم، عملکرد را زیر انتظار پایه نشان داده است (تخمین داخلی)',
    thenFa: 'تمرین بازی‌وار حقایق عددی و مصورسازی مفاهیم شروع شود؛ برای برآورد رسمی، پروب نرمال‌دار نسخهٔ اول تکمیل گردد',
    sourceFa: 'پروب حساب v2',
    detect: (f) => colorOf(f, 'ce-probe-calc-v2', 'main') === 'danger'
  },
  {
    key: 'dyslexia_class_teacher', targetKey: 'dyslexia',
    ifFa: 'فرم معلم کلاسی، نشانه‌های خواندن را بالا گزارش کرده است',
    thenFa: 'هماهنگی کلاسی با معلم — جای نشستن، زمان اضافه و بازخورد هفتگی کلاس؛ در کنار آن پروب خواندن برای اندازه‌گیری دقیق',
    sourceFa: 'فرم معلم کلاسی',
    detect: (f) => colorOf(f, 'ce-sld-class-t-v1', 'sld_read') === 'danger'
  },
  {
    key: 'dysgraphia_class_teacher', targetKey: 'dysgraphia',
    ifFa: 'فرم معلم کلاسی، نشانه‌های نوشتن و املا را بالا گزارش کرده است',
    thenFa: 'با معلم درباره بار نگارش کلاس هماهنگ شود — تکلیف تنظیم‌شده و نمونه املا هفتگی؛ در کنار آن پروب نوشتن ثبت گردد',
    sourceFa: 'فرم معلم کلاسی',
    detect: (f) => colorOf(f, 'ce-sld-class-t-v1', 'sld_write') === 'danger'
  },
  {
    key: 'dyscalculia_class_teacher', targetKey: 'dyscalculia',
    ifFa: 'فرم معلم کلاسی، نشانه‌های حساب را بالا گزارش کرده است',
    thenFa: 'هماهنگی با معلم برای ماده عملی ریاضی و پایش جلسه‌ای؛ در کنار آن پروب حساب ثبت گردد',
    sourceFa: 'فرم معلم کلاسی',
    detect: (f) => colorOf(f, 'ce-sld-class-t-v1', 'sld_calc') === 'danger'
  },
  {
    key: 'dysgraphia_checklist', targetKey: 'dysgraphia',
    ifFa: 'چک‌لیست ملاکی نوشتن نشانه‌های محوری را بالا گزارش کرده است',
    thenFa: 'برنامه‌ریزی نوشتار (طرح جمله → متن) با آسان‌سازی بار املا در مرحله پیش‌نویس',
    sourceFa: 'چک‌لیست ملاکی نوشتن',
    detect: (f) => colorOf(f, 'ce-sld-wri-v1', 'crita') === 'danger'
  },
  {
    key: 'dyscalculia_probe', targetKey: 'dyscalculia',
    ifFa: 'سلیقه حساب در پروب زیر انتظار پایه است',
    thenFa: 'تمرین بازی‌وار حقایق عددی + مصورسازی مفاهیم (خط عدد، بلوک، نمایش دیداری)',
    sourceFa: 'پروب سلیقه حساب',
    detect: (f) => probeColor(f, 'ce-probe-calc-v1') === 'danger'
  },
  {
    key: 'dyscalculia_checklist', targetKey: 'dyscalculia',
    ifFa: 'چک‌لیست ملاکی حساب نشانه‌های محوری را بالا گزارش کرده است',
    thenFa: 'آموزش چندحسی مفاهیم عددی با تمرین روزانه کوتاه و پایش پراپ هفتگی',
    sourceFa: 'چک‌لیست ملاکی حساب',
    detect: (f) => colorOf(f, 'ce-sld-calc-v1', 'crita') === 'danger'
  },
  {
    key: 'adhd_attention', targetKey: 'adhd',
    ifFa: 'کم‌توجهی در SNAP-IV (والد یا معلم) بالای برش است',
    thenFa: 'مدیریت رفتار محیطی (قواعد کوتاه، نشستن نزدیک معلم، تقویت مثبت) + شکستن تکلیف به پله‌های کوچک',
    sourceFa: 'SNAP-IV',
    detect: (f) => colorOf(f, 'ce-snap-iv-p-v1', 'ia') === 'danger' || colorOf(f, 'ce-snap-iv-t-v1', 'ia') === 'danger'
  },
  {
    key: 'adhd_hyper', targetKey: 'adhd',
    ifFa: 'بی‌قراری/تکانش در SNAP-IV (والد یا معلم) بالای برش است',
    thenFa: 'آموزش خودآرام‌سازی + فاصله‌های حرکتی مجاز در کلاس + تقویت «مکث پیش از پاسخ»',
    sourceFa: 'SNAP-IV',
    detect: (f) => colorOf(f, 'ce-snap-iv-p-v1', 'hi') === 'danger' || colorOf(f, 'ce-snap-iv-t-v1', 'hi') === 'danger'
  },
  {
    key: 'autism_criteria', targetKey: 'autism',
    ifFa: 'چک‌لیست ملاکی اتیسم نشانه‌های محوری را بالا گزارش کرده است',
    thenFa: 'ارجاع تشخیصی تخصصی + ساختاربندی بصری روتین‌ها؛ مداخله آموزشی پس از جمع‌بندی تخصصی',
    sourceFa: 'چک‌لیست ملاکی اتیسم',
    detect: (f) => colorOf(f, 'ce-asd-criteria-v1', 'crita') === 'danger' || colorOf(f, 'ce-asd-criteria-v1', 'critb') === 'danger'
  },
  {
    key: 'speech_criteria', targetKey: 'speech_language',
    ifFa: 'چک‌لیست ملاکی زبان و گفتار نشانه‌ها را بالا گزارش کرده است',
    thenFa: 'تمرین واژگان هدفمند و درک شنیداری + هماهنگی با گفتاردرمانگر برای ارزیابی تخصصی',
    sourceFa: 'چک‌لیست ملاکی زبان',
    detect: (f) => colorOf(f, 'ce-speech-criteria-v1', 'lang') === 'danger' || colorOf(f, 'ce-speech-criteria-v1', 'speech') === 'danger'
  },
  {
    key: 'anxiety_gad', targetKey: 'anxiety',
    ifFa: 'نمره اضطراب فراگیر در SCARED بالای برش است',
    thenFa: 'آموزش آرام‌سازی + مواجهه پله‌پله با موقعیت اضطراب‌ساز + هماهنگی خانه و مدرسه',
    sourceFa: 'SCARED',
    detect: (f) => colorOfEvent(scaredViewOf(f.latest).event, SCARED_GAD_SUBSCALE_ID) === 'danger'
  },
  {
    key: 'anxiety_school', targetKey: 'anxiety',
    ifFa: 'اجتناب از مدرسه (زیرمقیاس مدرسه SCARED) بالای برش است',
    thenFa: 'بازگشت پله‌پله به مدرسه با قرارداد رفتاری و پشتیبانی معلم پایه',
    sourceFa: 'SCARED — اجتناب از مدرسه',
    detect: (f) => scaredSchoolAvoidanceOf(scaredViewOf(f.latest))
  },
  {
    key: 'motor_dcdq', targetKey: 'motor_coordination',
    ifFa: 'DCDQ هماهنگی حرکتی را پایین گزارش کرده است',
    thenFa: 'مسیر دیداری-حرکتی کاردرمانی (visual OT) + تمرین‌های تعادلی و برش/نقاشی هدفمند',
    sourceFa: 'DCDQ',
    detect: (f) => colorOf(f, 'ce-dcdq-v1') === 'danger'
  },
  {
    key: 'odd_criteria', targetKey: 'odd',
    ifFa: 'چک‌لیست ملاکی نافرمانی ملاک‌های A را پوشش داده است',
    thenFa: 'قرارداد رفتاری خانه-مدرسه + تقویت تمایزمند با زمان‌بندی پاداش؛ تفکیک تکانش از مقابله‌گری',
    sourceFa: 'چک‌لیست ملاکی ODD',
    detect: (f) => colorOf(f, 'ce-odd-criteria-v1', 'crita') === 'danger'
  },
  {
    key: 'slow_learner_bif', targetKey: 'slow_learner',
    ifFa: 'هوش‌بهر کل در بازه مرزی (۷۰–۸۴) با شاخص‌های نسبتاً یکنواخت است',
    thenFa: 'تدریس تطبیقی با گام‌های کوچک‌تر، زمان اضافه و تکرار فاصله‌دار؛ هدف‌ها را ملموس و کوتاه‌مدت ببندید',
    sourceFa: 'وکسلر — بازه BIF',
    detect: (f) => f.wFacts.fsiq !== null && f.wFacts.fsiq >= FSIQ_BAND_BIF.min && f.wFacts.fsiq <= FSIQ_BAND_BIF.max && (f.adapt === 'normal' || f.adapt === 'unknown')
  },
  {
    key: 'slow_learner_decline', targetKey: 'slow_learner',
    ifFa: 'افت تحصیلی در «همه درس‌ها با هم» گزارش شده است',
    thenFa: 'پرونده را با نگاه ظرفیت پایه مدیریت کنید — محتوای ساده‌شده و هدف‌های کوتاه‌مدت، نه تمرین اختصاصی یک مهارت',
    sourceFa: 'شرح‌حال — دامنه افت',
    detect: (f) => (anamNum(f, 'decline_scope') ?? 0) >= 0.67
  },
  {
    key: 'wm_wmi', targetKey: 'working_memory',
    ifFa: 'حافظه فعال (WMI) در وکسلر پایین‌تر از توان کلی است',
    thenFa: 'تمرین حافظه کاری (بازگویی، دامنه رقم، دستور چندمرحله‌ای) + بیرونی‌سازی حافظه (چک‌لیست، تصویر، یادداشت)',
    sourceFa: 'وکسلر — WMI',
    detect: (f) => weakIndex(f.wFacts.wmi) && f.wFacts.fsiq !== null && f.wFacts.fsiq >= 90
  },
  {
    key: 'gap_absence', targetKey: 'opportunity_gap',
    ifFa: 'غیبت از مدرسه فرصت آموزش را کم کرده است',
    thenFa: 'جبران پرتکرار پیش‌نیازهای پایه + هماهنگی معلم برای تکالیف جبرانی شفاف',
    sourceFa: 'شرح‌حال — غیبت',
    detect: (f) => (anamNum(f, 'absence_level') ?? 0) >= 0.33
  },
  {
    key: 'demotivation_gap', targetKey: 'demotivation',
    ifFa: 'افت گزارش‌شده هست ولی مهارت پایه در پروب برقرار است',
    thenFa: 'به‌جای تمرین مهارتی، موقعیت و انگیزه را بررسی کنید — هدف‌های کوچک قابل‌دستیابی و بازخورد فوری',
    sourceFa: 'پروب + شرح‌حال',
    detect: (f) => (anamNum(f, 'decline_scope') ?? 0) >= 0.33 && probeColor(f, 'ce-probe-read-v1') === 'ok'
  },
  {
    key: 'test_anxiety_anam', targetKey: 'test_anxiety',
    ifFa: 'اضطراب امتحان در شرح‌حال «متوسط» یا بیشتر گزارش شده است',
    thenFa: 'آموزش آرام‌سازی پیش از آزمون + شبیه‌سازی امتحان با زمان‌سنج + بازخورد فرایندی به‌جای نمره',
    sourceFa: 'شرح‌حال — اضطراب امتحان',
    detect: (f) => (anamNum(f, 'exam_anxiety') ?? 0) >= 0.67
  },
  {
    key: 'study_habits_scope', targetKey: 'study_habits',
    ifFa: 'افت محدود به یکی دو درس مشخص است و غیبت مهمی نیست',
    thenFa: 'بازسازی عادت مطالعه — برنامه شب ثابت، تمرین فاصله‌دار و مرور فعال همان درس‌ها',
    sourceFa: 'شرح‌حال — دامنه افت/غیبت',
    detect: (f) => (anamNum(f, 'decline_scope') ?? 0) >= 0.33 && (anamNum(f, 'absence_level') ?? 0) < 0.33
  },
  {
    key: 'transition_change', targetKey: 'transition',
    ifFa: 'تغییر مدرسه در سه سال اخیر گزارش شده است',
    thenFa: 'گذار را مدیریت کنید — اتصال زودهنگام با معلم جدید، بازتعریف انتظارات و دو هفته پایش نزدیک',
    sourceFa: 'شرح‌حال — تغییر مدرسه',
    detect: (f) => (anamNum(f, 'school_change') ?? 0) >= 0.33
  },
  {
    key: 'family_stress_crisis', targetKey: 'family_stress',
    ifFa: 'رویداد بحرانی اخیر در خانواده یا برای خود کودک گزارش شده است',
    thenFa: 'پشتیبانی هیجانی پیش از مداخله آموزشی — هماهنگی با خانواده و در صورت نیاز ارجاع مشاوره',
    sourceFa: 'شرح‌حال — رویداد بحرانی',
    detect: (f) => (anamNum(f, 'crisis_event') ?? 0) >= 0.5
  },
  {
    key: 'single_subject_probe', targetKey: 'single_subject',
    ifFa: 'فقط یکی از پروب‌ها زیر انتظار پایه است و بقیه برقرارند',
    thenFa: 'جبران اختصاصی همان درس با معلم — آموزش مستقیم پیش‌نیازهای همان درس، نه برنامه کلی',
    sourceFa: 'پروب‌ها',
    detect: (f) => {
      const colors = PROBES.map((p) => probeColor(f, p.toolKey));
      return colors.filter((c) => c === 'danger').length === 1 && colors.includes('ok');
    }
  },
  {
    key: 'dyslexia_probe_grade_uncovered', targetKey: 'dyslexia',
    ifFa: PROBE_COVERAGE_NOTE_FA,
    thenFa: 'پروب خواندن نسخهٔ دوم به‌عنوان سنجش بعدی همان حوزه ثبت شود — پایهٔ ثبت‌شدهٔ نسخهٔ اول خارج از بازهٔ پوشش هنجار است',
    sourceFa: 'پروب روانی‌خواندن',
    detect: (f) => probeGradeUncovered(f, 'ce-probe-read-v1') && f.latest.get(PROBE_AREA_V1_V2_KEYS.read.v2Key) === undefined
  },
  {
    key: 'dysgraphia_probe_grade_uncovered', targetKey: 'dysgraphia',
    ifFa: PROBE_COVERAGE_NOTE_FA,
    thenFa: 'پروب نوشتن نسخهٔ دوم به‌عنوان سنجش بعدی همان حوزه ثبت شود — پایهٔ ثبت‌شدهٔ نسخهٔ اول خارج از بازهٔ پوشش هنجار است',
    sourceFa: 'پروب روانی‌نوشتن',
    detect: (f) => probeGradeUncovered(f, 'ce-probe-write-v1') && f.latest.get(PROBE_AREA_V1_V2_KEYS.write.v2Key) === undefined
  },
  {
    key: 'dyscalculia_probe_grade_uncovered', targetKey: 'dyscalculia',
    ifFa: PROBE_COVERAGE_NOTE_FA,
    thenFa: 'پروب حساب نسخهٔ دوم به‌عنوان سنجش بعدی همان حوزه ثبت شود — پایهٔ ثبت‌شدهٔ نسخهٔ اول خارج از بازهٔ پوشش هنجار است',
    sourceFa: 'پروب سلیقه حساب',
    detect: (f) => probeGradeUncovered(f, 'ce-probe-calc-v1') && f.latest.get(PROBE_AREA_V1_V2_KEYS.calc.v2Key) === undefined
  }
];

export interface BasisSuggestion {
  targetKey: string;
  rules: { key: string; ifFa: string; thenFa: string; sourceFa: string }[];
}

export function basisSuggestionsOf(events: EvidenceEvent[]): BasisSuggestion[] {
  const facts = engineFactsOf(events);
  const map = new Map<string, BasisSuggestion>();
  for (const rule of BASIS_RULES) {
    let fired = false;
    try {
      fired = rule.detect(facts);
    } catch {
      fired = false;
    }
    if (!fired) continue;
    let entry = map.get(rule.targetKey);
    if (!entry) {
      entry = { targetKey: rule.targetKey, rules: [] };
      map.set(rule.targetKey, entry);
    }
    entry.rules.push({ key: rule.key, ifFa: rule.ifFa, thenFa: rule.thenFa, sourceFa: rule.sourceFa });
  }
  return [...map.values()];
}

export function basisSnapshotForTarget(events: EvidenceEvent[], targetKey: string): BasisSuggestion | null {
  const found = basisSuggestionsOf(events).find((b) => b.targetKey === targetKey);
  return found ?? null;
}

export function basisTargetsCovered(): string[] {
  return [...new Set(BASIS_RULES.map((r) => r.targetKey))];
}

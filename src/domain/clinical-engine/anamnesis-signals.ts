import type { EvidenceEvent } from './types';
import type { ClinicalSignal, SignalDomain } from './signals';
import { makeSignal, sortSignals } from './signals';

export const ANAM_V3_EVENT_KEY = 'ce-anamnesis-v3';

export interface AnamV3SignalSpec {
  fieldKey: string;
  sigKey: string;
  domain: SignalDomain;
  faHead: string;
  valueOf: (label: string) => number | null;
}

const LEVEL4: Record<string, number> = {
  'بدون نگرانی': 0,
  'کم': 0.33,
  'متوسط': 0.67,
  'زیاد — نگران‌کننده': 1
};

const MORNING_SOMATIC: Record<string, number> = { 'نه': 0, 'گاهی': 0.5, 'بیشتر روزها — بدون علت پزشکی': 1 };
const CRISIS_EVENT: Record<string, number> = { 'نه': 0, 'بله — برای خود کودک': 1, 'بله — برای خانواده': 0.75, 'نمی‌خواهم بگویم': 0.5 };
const HOME_LANGUAGE: Record<string, number> = { 'فارسی': 0, 'دوزبانه': 0.5, 'غیرفارسی': 1 };
const DECLINE_SCOPE: Record<string, number> = { 'افت محسوسی ندارم': 0, 'فقط یکی دو درس مشخص': 0.33, 'بیشترِ درس‌ها افت کرده‌اند': 0.67, 'همه درس‌ها با هم افت کرده‌اند': 1 };
const ABSENCE_LEVEL: Record<string, number> = { 'ندارد': 0, 'کمتر از یک ماه': 0.33, 'یک تا سه ماه': 0.67, 'بیش از سه ماه': 1 };
const SCHOOL_CHANGE: Record<string, number> = { 'هیچ': 0, 'یک بار': 0.33, 'دو بار': 0.67, 'سه بار یا بیشتر': 1 };

export const ANAM_V3_LABEL_MAPS: Record<string, Record<string, number>> = {
  sld_read_concern: LEVEL4,
  sld_write_concern: LEVEL4,
  sld_calc_concern: LEVEL4,
  attention_concern: LEVEL4,
  hyper_concern: LEVEL4,
  exam_anxiety: LEVEL4,
  morning_somatic: MORNING_SOMATIC,
  crisis_event: CRISIS_EVENT,
  sensory_concern: LEVEL4,
  home_language: HOME_LANGUAGE,
  decline_scope: DECLINE_SCOPE,
  absence_level: ABSENCE_LEVEL,
  school_change: SCHOOL_CHANGE
};

export const ANAM_V3_LABEL_KEYS = Object.keys(ANAM_V3_LABEL_MAPS);

function lookup(map: Record<string, number>, label: string): number | null {
  if (typeof label !== 'string' || !Object.prototype.hasOwnProperty.call(map, label)) return null;
  const v = map[label];
  return typeof v === 'number' ? v : null;
}

const valueOfField = (fieldKey: string) => (label: string): number | null => lookup(ANAM_V3_LABEL_MAPS[fieldKey], label);

export const ANAM_V3_SIGNALS: readonly AnamV3SignalSpec[] = [
  { fieldKey: 'sld_read_concern', sigKey: 'anam.sld_read', domain: 'academic', faHead: 'خواندن', valueOf: valueOfField('sld_read_concern') },
  { fieldKey: 'sld_write_concern', sigKey: 'anam.sld_write', domain: 'academic', faHead: 'نوشتن و املا', valueOf: valueOfField('sld_write_concern') },
  { fieldKey: 'sld_calc_concern', sigKey: 'anam.sld_calc', domain: 'academic', faHead: 'ریاضی', valueOf: valueOfField('sld_calc_concern') },
  { fieldKey: 'attention_concern', sigKey: 'anam.attention', domain: 'attention', faHead: 'توجه و تمرکز', valueOf: valueOfField('attention_concern') },
  { fieldKey: 'hyper_concern', sigKey: 'anam.hyper', domain: 'attention', faHead: 'بی‌قراری و تکانش', valueOf: valueOfField('hyper_concern') },
  { fieldKey: 'exam_anxiety', sigKey: 'anam.exam_anxiety', domain: 'emotional', faHead: 'اضطراب امتحان', valueOf: valueOfField('exam_anxiety') },
  { fieldKey: 'morning_somatic', sigKey: 'anam.morning_somatic', domain: 'emotional', faHead: 'نشانه جسمانی صبحگاهی', valueOf: valueOfField('morning_somatic') },
  { fieldKey: 'crisis_event', sigKey: 'anam.crisis_event', domain: 'emotional', faHead: 'رویداد بحرانی اخیر', valueOf: valueOfField('crisis_event') },
  { fieldKey: 'sensory_concern', sigKey: 'anam.sensory', domain: 'motor', faHead: 'حساسیت حسی', valueOf: valueOfField('sensory_concern') },
  { fieldKey: 'home_language', sigKey: 'anam.home_language', domain: 'language', faHead: 'زبان گفت‌وگوی خانه', valueOf: valueOfField('home_language') },
  { fieldKey: 'decline_scope', sigKey: 'anam.decline_scope', domain: 'academic', faHead: 'دامنه افت تحصیلی', valueOf: valueOfField('decline_scope') },
  { fieldKey: 'absence_level', sigKey: 'anam.absence', domain: 'academic', faHead: 'غیبت از مدرسه', valueOf: valueOfField('absence_level') },
  { fieldKey: 'school_change', sigKey: 'anam.school_change', domain: 'academic', faHead: 'تغییر مدرسه (سه سال اخیر)', valueOf: valueOfField('school_change') }
];

export function anamV3ValueOf(fieldKey: string, label: string): number | null {
  const spec = ANAM_V3_SIGNALS.find((s) => s.fieldKey === fieldKey);
  return spec ? spec.valueOf(label) : null;
}

export function anamnesisSignalsOf(event: EvidenceEvent | undefined): ClinicalSignal[] {
  if (!event || event.toolKey !== ANAM_V3_EVENT_KEY || !event.payload) return [];
  const signals: ClinicalSignal[] = [];
  for (const spec of ANAM_V3_SIGNALS) {
    const label = event.payload[spec.fieldKey]?.value;
    if (!label) continue;
    const value = spec.valueOf(label);
    if (value === null) continue;
    signals.push(makeSignal(spec.domain, spec.sigKey, value, 'anamnesis', `${spec.faHead}: ${label}`));
  }
  return sortSignals(signals);
}

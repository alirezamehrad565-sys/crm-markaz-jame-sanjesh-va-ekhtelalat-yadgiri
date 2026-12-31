import type { EvidenceEvent, ExclusionFactorKey, ExclusionHit } from './types';
import { anamV3ValueOf } from './anamnesis-signals';

export interface ExclusionFactorDef {
  key: ExclusionFactorKey;
  titleFa: string;
  weight: number;
}

export const EXCLUSION_FACTORS: ExclusionFactorDef[] = [
  { key: 'id_deficit', titleFa: 'نقص ذهنی', weight: 2 },
  { key: 'sensory', titleFa: 'نقص حسی', weight: 1.5 },
  { key: 'insufficient_education', titleFa: 'آموزش ناکافی', weight: 1.5 },
  { key: 'absenteeism', titleFa: 'غیبت', weight: 1.5 },
  { key: 'bilingualism', titleFa: 'دوزبانگی', weight: 1.5 },
  { key: 'psychosocial', titleFa: 'عامل روانی-اجتماعی', weight: 1 },
  { key: 'family_stress', titleFa: 'فشار خانوادگی', weight: 1 },
  { key: 'sleep', titleFa: 'خواب نامناسب', weight: 1 }
];

export const EXCLUSION_APPLIES: Record<ExclusionFactorKey, string[]> = {
  id_deficit: ['dyslexia', 'dysgraphia', 'dyscalculia'],
  sensory: ['dyslexia', 'dysgraphia', 'dyscalculia'],
  insufficient_education: ['dyslexia', 'dysgraphia', 'dyscalculia'],
  absenteeism: ['dyslexia', 'dysgraphia', 'dyscalculia'],
  bilingualism: ['dyslexia', 'dysgraphia', 'dyscalculia', 'speech_language'],
  psychosocial: ['adhd', 'anxiety', 'odd'],
  family_stress: ['adhd', 'anxiety', 'odd'],
  sleep: ['adhd', 'anxiety']
};

const FAMILY_STRESS: Record<string, number> = {
  'ندارد': 0,
  'جابه‌جایی/مهاجرت': 0.33,
  'بیماری یا بحران مالی': 0.5,
  'طلاق یا جدایی والدین': 0.67,
  'از دست دادن عزیز': 0.67,
  'چند مورد': 1
};

const SLEEP: Record<string, number> = {
  'عادی': 0,
  'به‌سختی می‌خوابد': 0.5,
  'کابوس یا هراس شبانه دارد': 0.75,
  'بیدارهای شبانه زیاد است': 1
};

const SENSORY_CHIP_KEY = 'ce-sensory-chip-v1';
const SENSORY_CHIP_CONCERN_LABELS: readonly string[] = ['بدون حساسیت', 'حساسیت جزئی', 'حساسیت آزارنده'];
const SENSORY_CHIP_CHANNELS: readonly { key: string; fa: string }[] = [
  { key: 'sound', fa: 'صدا' },
  { key: 'light', fa: 'نور' },
  { key: 'touch', fa: 'لمس و بافت' }
];

const hasOwn = (map: Record<string, number>, label: string): boolean =>
  typeof label === 'string' && Object.prototype.hasOwnProperty.call(map, label);

function anamLabelOf(event: EvidenceEvent | undefined, fieldKey: string): number | null {
  const label = event?.payload?.[fieldKey]?.value;
  if (!label) return null;
  const v = anamV3ValueOf(fieldKey, label);
  if (v !== null) return v;
  const extra: Record<string, Record<string, number>> = { family_stress: FAMILY_STRESS, sleep: SLEEP };
  const map = extra[fieldKey];
  return map && hasOwn(map, label) ? map[label] : null;
}

export function sensoryChipConcernOf(event: EvidenceEvent | undefined): { elevated: string[]; levels: number[] } | null {
  if (!event || event.toolKey !== SENSORY_CHIP_KEY || !event.payload) return null;
  const elevated: string[] = [];
  const levels: number[] = [];
  for (const channel of SENSORY_CHIP_CHANNELS) {
    const raw = event.payload[channel.key]?.value;
    if (raw === undefined || raw === null || raw === '') continue;
    const idx = SENSORY_CHIP_CONCERN_LABELS.indexOf(String(raw));
    const level = idx >= 0 ? idx : Number(raw);
    if (!Number.isInteger(level) || level < 0 || level > 2) continue;
    levels.push(level);
    if (level >= 1) elevated.push(channel.fa);
  }
  return levels.length ? { elevated, levels } : null;
}

const strengthOf = (value: number, warnAt: number, dangerAt: number): 'warn' | 'danger' | null =>
  value >= dangerAt ? 'danger' : value >= warnAt ? 'warn' : null;

export interface ExclusionContext {
  anamV3: EvidenceEvent | undefined;
  fsiq: number | null;
  adaptLow: boolean;
  sensoryChip?: EvidenceEvent;
}

export function collectExclusions(ctx: ExclusionContext): ExclusionHit[] {
  const hits: ExclusionHit[] = [];
  const push = (key: ExclusionFactorKey, strength: 'warn' | 'danger', evidenceFa: string) => {
    const def = EXCLUSION_FACTORS.find((f) => f.key === key);
    if (!def) return;
    hits.push({ key, titleFa: def.titleFa, strength, weight: strength === 'danger' ? def.weight : def.weight * 0.5, evidenceFa });
  };

  if (ctx.fsiq !== null && ctx.fsiq <= 70) {
    push('id_deficit', 'danger', `هوش‌بهر کل ${String(ctx.fsiq).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])} (۷۰ یا کمتر)`);
  } else if (ctx.adaptLow) {
    push('id_deficit', 'warn', 'انطباق روزمره «پایین» در سنجه خانواده — بدون هوش‌بهر ثبت‌شده');
  }

  const sensory = anamLabelOf(ctx.anamV3, 'sensory_concern');
  const anamSensory = sensory !== null ? strengthOf(sensory, 0.67, 1) : null;
  const chip = sensoryChipConcernOf(ctx.sensoryChip);
  const chipElevated = chip?.elevated.length ?? 0;
  const chipSensory = chipElevated >= 2 ? 'danger' : chipElevated === 1 ? 'warn' : null;
  const sensoryStrength = (anamSensory === 'danger' || chipSensory === 'danger')
    ? 'danger'
    : (anamSensory === 'warn' || chipSensory === 'warn') ? 'warn' : null;
  if (sensoryStrength !== null) {
    const preferAnam = anamSensory === sensoryStrength;
    push(
      'sensory',
      sensoryStrength,
      preferAnam
        ? 'حساسیت حسی در شرح‌حال بالا — شنوایی/بینایی رد نشده'
        : `حساسیت حسی در مشاهده درمانگر (چیپ حسی) — ${chipElevated >= 2 ? 'الگوی چندمجرا' : 'الگوی تک‌مجرا'} در ${chip?.elevated.join('، ')}؛ شنوایی/بینایی رد نشده`
    );
  }

  const schoolChange = anamLabelOf(ctx.anamV3, 'school_change');
  if (schoolChange !== null && schoolChange >= 0.67) {
    push('insufficient_education', schoolChange >= 1 ? 'danger' : 'warn', 'تغییر مکرر مدرسه در سه سال اخیر — پیوستگی آموزش مختل');
  }

  const absence = anamLabelOf(ctx.anamV3, 'absence_level');
  if (absence !== null && absence >= 0.67) {
    push('absenteeism', absence >= 1 ? 'danger' : 'warn', 'غیبت طولانی از مدرسه در شرح‌حال');
  }

  const homeLang = anamLabelOf(ctx.anamV3, 'home_language');
  if (homeLang !== null && homeLang >= 0.5) {
    push('bilingualism', homeLang >= 1 ? 'danger' : 'warn', 'زبان گفت‌وگوی خانه غیرفارسی/دوزبانه');
  }

  const crisis = anamLabelOf(ctx.anamV3, 'crisis_event');
  if (crisis !== null && crisis >= 0.5) {
    push('psychosocial', crisis >= 1 ? 'danger' : 'warn', 'رویداد بحرانی اخیر در شرح‌حال');
  }

  const familyStress = anamLabelOf(ctx.anamV3, 'family_stress');
  if (familyStress !== null && familyStress >= 0.67) {
    push('family_stress', familyStress >= 1 ? 'danger' : 'warn', 'فشار خانوادگی در یک سال اخیر در شرح‌حال — طلاق/جدایی، فقدان، بیماری یا بحران مالی');
  }

  const sleep = anamLabelOf(ctx.anamV3, 'sleep');
  if (sleep !== null && sleep >= 0.5) {
    push('sleep', sleep >= 1 ? 'danger' : 'warn', 'خواب شبانه نامناسب در شرح‌حال — کم‌خوابی می‌تواند بی‌توجهی یا بی‌قراری روزانه را تشدید کند');
  }

  return hits;
}

export function exclusionsForTarget(hits: ExclusionHit[], targetKey: string): ExclusionHit[] {
  return hits.filter((h) => EXCLUSION_APPLIES[h.key]?.includes(targetKey) ?? false);
}

export function exclusionPenaltyOf(hits: ExclusionHit[]): number {
  return Math.round(hits.reduce((sum, h) => sum + h.weight, 0) * 10) / 10;
}

export function needsExclusionRulingOf(hits: ExclusionHit[]): boolean {
  return hits.some((h) => h.strength === 'danger');
}

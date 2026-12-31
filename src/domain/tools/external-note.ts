import type { ToolAnalysisOutput, ToolFlag, ToolPayload } from './types';

export const EXTERNAL_NOTE_V1_KEY = 'ce-external-note-v1';

export const NOTE_SOURCE_FIELD_KEY = 'source_type';
export const NOTE_STATUS_FIELD_KEY = 'status';
export const NOTE_SUMMARY_FIELD_KEY = 'summary';
export const NOTE_REPORTED_AT_FIELD_KEY = 'reported_at';
export const NOTE_THERAPIST_NOTES_FIELD_KEY = 'notes';

export const NOTE_KEYS = [
  NOTE_SOURCE_FIELD_KEY,
  NOTE_SUMMARY_FIELD_KEY,
  NOTE_STATUS_FIELD_KEY,
  NOTE_REPORTED_AT_FIELD_KEY,
  NOTE_THERAPIST_NOTES_FIELD_KEY
] as const;

export const HEARING_SOURCE_FA = 'شنوایی‌سنجی';
export const VISION_SOURCE_FA = 'بینایی‌سنجی';
export const NOTE_CONFIRMED_STATUS_FA = 'مشکل تأییدشده';
export const NOTE_RULED_OUT_STATUS_FA = 'رد شده';
export const NOTE_UNKNOWN_STATUS_FA = 'نامشخص';

export const HEARING_CONFIRMED_FLAG_FA = 'شنوایی تأییدشده — ارجاع و پیگیری شنوایی‌سنج پیش از جمع‌بندی خواندن/زبان';
export const VISION_CONFIRMED_FLAG_FA = 'بینایی تأییدشده — ارجاع و پیگیری بینایی‌سنج';

export const EXTERNAL_NOTE_LIMITATION_FA = 'بدون نمره‌دهی';
const INCOMPLETE_FA = 'گزارش بیرونی ناقص است — «خلاصه گزارش» و «نتیجه گزارش» برای تحلیل لازم است.';

function textOf(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

function fieldValue(payload: ToolPayload, key: string): unknown {
  const raw = payload[key];
  if (raw !== null && typeof raw === 'object' && 'value' in (raw as Record<string, unknown>)) {
    return (raw as Record<string, unknown>).value;
  }
  return raw;
}

function textField(payload: ToolPayload, key: string): string {
  return textOf(fieldValue(payload, key));
}

export function analyzeExternalNoteV1(payload: ToolPayload): ToolAnalysisOutput {
  const answered = NOTE_KEYS.reduce((n, k) => (textField(payload, k).length > 0 ? n + 1 : n), 0);
  const source = textField(payload, NOTE_SOURCE_FIELD_KEY);
  const status = textField(payload, NOTE_STATUS_FIELD_KEY);

  if (answered === 0 || source.length + status.length === 0) {
    return {
      dataStatus: answered === 0 ? 'empty' : 'partial_draft',
      score: null,
      band: null,
      answered,
      total: NOTE_KEYS.length,
      maxScore: 0,
      subscaleScores: [],
      flags: [],
      interpretation: [INCOMPLETE_FA],
      chips: [],
      normFa: '',
      limitationFa: EXTERNAL_NOTE_LIMITATION_FA
    };
  }

  const flags: ToolFlag[] = [];
  if (status === NOTE_CONFIRMED_STATUS_FA && source === HEARING_SOURCE_FA) {
    flags.push({ label: HEARING_CONFIRMED_FLAG_FA, kind: 'referral' });
  }
  if (status === NOTE_CONFIRMED_STATUS_FA && source === VISION_SOURCE_FA) {
    flags.push({ label: VISION_CONFIRMED_FLAG_FA, kind: 'referral' });
  }

  const sourceFa = source.length > 0 ? source : 'منبع ثبت‌نشده';
  const statusFa = status.length > 0 ? status : 'نامشخص';
  const interpretation = [`گزارش بیرونی (${sourceFa}) — نتیجه گزارش: ${statusFa}؛ بدون نمره‌دهی، کنار شواهد داخلی پرونده دیده می‌شود.`];
  if (status === NOTE_RULED_OUT_STATUS_FA) interpretation.push('گزارش بیرونی، مشکل را رد کرده است — پرچم ارجاعی ساخته نمی‌شود.');
  if (status === NOTE_UNKNOWN_STATUS_FA) interpretation.push('نتیجه گزارش بیرونی نامشخص است — تا روشن شدن نتیجه، پرچم ارجاعی ساخته نمی‌شود.');

  return {
    dataStatus: status.length > 0 ? 'complete' : 'partial_draft',
    score: null,
    band: null,
    answered,
    total: NOTE_KEYS.length,
    maxScore: 0,
    subscaleScores: [],
    flags,
    interpretation,
    chips: [],
    normFa: '',
    limitationFa: EXTERNAL_NOTE_LIMITATION_FA
  };
}

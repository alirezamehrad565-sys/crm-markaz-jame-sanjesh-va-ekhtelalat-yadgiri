import type { EvidenceEvent } from './types';
import { num } from './criteria';

export const EXTERNAL_NOTE_TOOL_KEY = 'ce-external-note-v1';
export const SPEECH_CRITERIA_KEY = 'ce-speech-criteria-v1';
export const HEARING_ITEM_KEY = 'spR1';
export const HEARING_DOMAIN_FIELD = 'hearing';
export const HEARING_RULED_OUT_VALUE = 'ruled_out';
export const NOTE_SOURCE_FIELD = 'source_type';
export const NOTE_STATUS_FIELD = 'status';
export const HEARING_SOURCE_VALUE = 'شنوایی‌سنجی';
export const NOTE_RULED_OUT_VALUE = 'رد شده';
export const HEARING_REFERRAL_CLOSED_FA = 'ارجاع ارزیابی شنوایی بسته شد — گزارش بیرونی شنوایی‌سنجی، مشکل شنوایی را رد کرده است.';

export interface HearingClosure {
  closed: boolean;
  noteFa: string | null;
}

const NOT_CLOSED: HearingClosure = { closed: false, noteFa: null };

const valueOf = (event: EvidenceEvent | undefined, key: string): string => String(event?.payload?.[key]?.value ?? '').trim();

const completedWithPayload = (event: EvidenceEvent | undefined): EvidenceEvent | undefined =>
  event && event.status === 'completed' && event.payload ? event : undefined;

export function hearingRuledOutNoteOf(latest: Map<string, EvidenceEvent>): EvidenceEvent | undefined {
  const note = completedWithPayload(latest.get(EXTERNAL_NOTE_TOOL_KEY));
  if (!note) return undefined;
  const byDomainField = valueOf(note, HEARING_DOMAIN_FIELD) === HEARING_RULED_OUT_VALUE;
  const bySourceAndStatus = valueOf(note, NOTE_SOURCE_FIELD) === HEARING_SOURCE_VALUE && valueOf(note, NOTE_STATUS_FIELD) === NOTE_RULED_OUT_VALUE;
  return byDomainField || bySourceAndStatus ? note : undefined;
}

export function hearingReferralClosedBy(latest: Map<string, EvidenceEvent>): HearingClosure {
  const speech = completedWithPayload(latest.get(SPEECH_CRITERIA_KEY));
  if (!speech) return NOT_CLOSED;
  const hearing = num(speech.payload?.[HEARING_ITEM_KEY]?.value);
  if (hearing === null || hearing <= 0) return NOT_CLOSED;
  const note = hearingRuledOutNoteOf(latest);
  if (!note) return NOT_CLOSED;
  const noteAt = String(note.occurredAt ?? '').trim();
  const speechAt = String(speech.occurredAt ?? '').trim();
  if (!noteAt || !speechAt || noteAt < speechAt) return NOT_CLOSED;
  return { closed: true, noteFa: HEARING_REFERRAL_CLOSED_FA };
}

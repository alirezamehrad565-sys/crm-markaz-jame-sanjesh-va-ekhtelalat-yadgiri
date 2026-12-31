import type { EvidenceEvent } from './types';
import { SCARED_SCHOOL_CUTOFF } from './rules';

export const SCARED_V1_KEY = 'ce-scared-p-v1';
export const SCARED_V2_KEY = 'ce-scared-p-v2';
export type ScaredKey = typeof SCARED_V1_KEY | typeof SCARED_V2_KEY;

export const SCARED_SCHOOL_SUBSCALE_ID = 'sch';
export const SCARED_GAD_SUBSCALE_ID = 'gad';

export interface ScaredView {
  key: ScaredKey | null;
  event: EvidenceEvent | undefined;
  totalScore: number | null;
  band: string | null;
  schScore: number | null;
  gadScore: number | null;
  subscaleIds: string[];
}

const EMPTY_VIEW: ScaredView = { key: null, event: undefined, totalScore: null, band: null, schScore: null, gadScore: null, subscaleIds: [] };

const occurredAtOf = (e: EvidenceEvent): string => String(e.occurredAt ?? '').trim();

const finiteScoreOf = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function usableScaredEventOf(latest: Map<string, EvidenceEvent>, key: ScaredKey): EvidenceEvent | undefined {
  const event = latest.get(key);
  if (!event || event.status !== 'completed' || !event.analysis) return undefined;
  return event;
}

export function newestScaredEventOf(latest: Map<string, EvidenceEvent>): { key: ScaredKey; event: EvidenceEvent } | null {
  const v1 = usableScaredEventOf(latest, SCARED_V1_KEY);
  const v2 = usableScaredEventOf(latest, SCARED_V2_KEY);
  if (v1 && v2) {
    return occurredAtOf(v2) >= occurredAtOf(v1) ? { key: SCARED_V2_KEY, event: v2 } : { key: SCARED_V1_KEY, event: v1 };
  }
  if (v2) return { key: SCARED_V2_KEY, event: v2 };
  if (v1) return { key: SCARED_V1_KEY, event: v1 };
  return null;
}

export function scaredSubscaleScoreOf(event: EvidenceEvent | undefined, subscaleId: string): number | null {
  const ss = event?.analysis?.subscaleScores?.find((s) => s.id === subscaleId);
  return ss ? finiteScoreOf(ss.score) : null;
}

export function scaredViewOf(latest: Map<string, EvidenceEvent>): ScaredView {
  const chosen = newestScaredEventOf(latest);
  if (!chosen) return { ...EMPTY_VIEW };
  const { key, event } = chosen;
  const analysis = event.analysis;
  return {
    key,
    event,
    totalScore: finiteScoreOf(analysis?.score),
    band: typeof analysis?.band === 'string' ? analysis.band : null,
    schScore: scaredSubscaleScoreOf(event, SCARED_SCHOOL_SUBSCALE_ID),
    gadScore: scaredSubscaleScoreOf(event, SCARED_GAD_SUBSCALE_ID),
    subscaleIds: (analysis?.subscaleScores ?? []).map((s) => s.id)
  };
}

export function scaredSchoolAvoidanceOf(view: ScaredView): boolean {
  return view.schScore !== null && view.schScore >= SCARED_SCHOOL_CUTOFF;
}

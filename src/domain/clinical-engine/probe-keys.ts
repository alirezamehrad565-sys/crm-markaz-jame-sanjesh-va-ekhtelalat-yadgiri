import type { EvidenceEvent } from './types';

export type ProbeArea = 'read' | 'write' | 'calc';

export const PROBE_AREA_V1_V2_KEYS: Record<ProbeArea, { v1Key: string; v2Key: string }> = {
  read: { v1Key: 'ce-probe-read-v1', v2Key: 'ce-probe-read-v2' },
  write: { v1Key: 'ce-probe-write-v1', v2Key: 'ce-probe-write-v2' },
  calc: { v1Key: 'ce-probe-calc-v1', v2Key: 'ce-probe-calc-v2' }
};

const V2_BY_V1 = new Map<string, string>(
  Object.values(PROBE_AREA_V1_V2_KEYS).map((pair) => [pair.v1Key, pair.v2Key])
);

const AREA_BY_KEY = new Map<string, ProbeArea>();
for (const [area, pair] of Object.entries(PROBE_AREA_V1_V2_KEYS) as [ProbeArea, { v1Key: string; v2Key: string }][]) {
  AREA_BY_KEY.set(pair.v1Key, area);
  AREA_BY_KEY.set(pair.v2Key, area);
}

export function probeAreaOfToolKey(toolKey: string): ProbeArea | null {
  return AREA_BY_KEY.get(toolKey) ?? null;
}

export function probeV2KeyOfV1(toolKey: string): string | null {
  return V2_BY_V1.get(toolKey) ?? null;
}

export function hasProbeEventOfAnyVersion(events: EvidenceEvent[], area: ProbeArea): boolean {
  const pair = PROBE_AREA_V1_V2_KEYS[area];
  return events.some((e) => e.toolKey === pair.v1Key || e.toolKey === pair.v2Key);
}

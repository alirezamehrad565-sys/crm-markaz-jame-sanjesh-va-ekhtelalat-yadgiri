import type { DxInstrumentClass } from './types';

const DX_INSTRUMENT_CLASS_BY_KEY: ReadonlyMap<string, DxInstrumentClass> = new Map<string, DxInstrumentClass>([
  ['ce-wechsler-w4-v1', 'test'],
  ['ce-read-core-v1', 'observation'],
  ['ce-sensory-chip-v1', 'observation'],
  ['ce-anamnesis-v2', 'interview'],
  ['ce-anamnesis-v3', 'interview'],
  ['ce-external-note-v1', 'record']
] as const);

const DX_PROBE_TOOL_PREFIXES = ['ce-probe-read', 'ce-probe-write', 'ce-probe-calc'] as const;

export function instrumentClassOf(toolKey: string): DxInstrumentClass {
  const direct = DX_INSTRUMENT_CLASS_BY_KEY.get(toolKey);
  if (direct) return direct;
  if (DX_PROBE_TOOL_PREFIXES.some((prefix) => toolKey.startsWith(prefix))) return 'probe';
  return 'questionnaire';
}

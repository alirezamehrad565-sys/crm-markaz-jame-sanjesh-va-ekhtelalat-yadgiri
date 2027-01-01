import type { CaseEventBand } from '@domain/case-events';
import { PROBE_DANGER_RATIO } from '@domain/tools';
import type { EvidenceEvent, EvidenceRule, ProbeDef, RuleSet } from './types';
import { WCPM_NORM_50TH, ALPHA_15S_NORM, DIGITS_2MIN_NORM } from './instruments';
import { BIF_IQ_RANGE } from './rules';
import { num } from './criteria';

export const PROBE_COVERAGE_NOTE_FA = 'پایهٔ ثبت‌شده خارج از بازهٔ پوشش هنجار پروب است — نتیجه با هنجار نزدیک‌ترین پایه مقایسه نشد';

export const PROBES: ProbeDef[] = [
  { toolKey: 'ce-probe-read-v1', valueField: 'wcpm', gradeField: 'text_grade', norm: WCPM_NORM_50TH, fa: 'پروب روانی‌خواندن' },
  { toolKey: 'ce-probe-write-v1', valueField: 'alpha15s', gradeField: 'dict_grade', norm: ALPHA_15S_NORM, fa: 'پروب روانی‌نوشتن' },
  { toolKey: 'ce-probe-calc-v1', valueField: 'digits2min', gradeField: 'calc_grade', norm: DIGITS_2MIN_NORM, fa: 'پروب سلیقه حساب' }
];

export function probeDefOf(toolKey: string): ProbeDef | undefined {
  return PROBES.find((p) => p.toolKey === toolKey);
}

function probeGradeOf(def: ProbeDef, event: EvidenceEvent): string | null {
  return event.payload?.[def.gradeField]?.value ?? null;
}

export function probeCoverageNoteFa(event: EvidenceEvent): string | null {
  const def = probeDefOf(event.toolKey);
  if (!def) return null;
  const grade = probeGradeOf(def, event);
  if (!grade || def.norm[grade]) return null;
  return PROBE_COVERAGE_NOTE_FA;
}

export function colorOfBandLabel(label: string | null | undefined, bands: CaseEventBand[] | null | undefined): 'ok' | 'warn' | 'danger' | null {
  if (!label || !bands) return null;
  return bands.find((b) => b.label === label)?.color ?? null;
}

export function payloadText(e: EvidenceEvent, keys: string[]): string {
  if (!e.payload) return '';
  return keys.map((k) => e.payload?.[k]?.value ?? '').join(' ');
}

export type BandColor = 'ok' | 'warn' | 'danger';

export function ruleColor(rule: EvidenceRule, event: EvidenceEvent | undefined): BandColor | null {
  if (!event) return null;

  if (rule.kind === 'probe') {
    const def = probeDefOf(rule.toolKey);
    if (!def) return null;
    const value = num(event.payload?.[def.valueField]?.value);
    const grade = probeGradeOf(def, event);
    if (value === null || !grade) return null;
    const n = def.norm[grade];
    if (!n) return null;
    return value < n * PROBE_DANGER_RATIO ? 'danger' : 'ok';
  }

  if (rule.kind === 'wechsler') {
    const fsiq = num(event.payload?.['fsiq']?.value);
    if (fsiq === null) return null;
    return fsiq >= BIF_IQ_RANGE.min && fsiq <= BIF_IQ_RANGE.max ? 'danger' : 'ok';
  }

  if (rule.kind === 'anamnesis') return null;

  const analysis = event.analysis;
  if (!analysis) return null;
  if (rule.subscaleId) {
    const ss = analysis.subscaleScores?.find((s) => s.id === rule.subscaleId);
    if (!ss) return null;
    if (ss.color) return ss.color;
    const def = event.subscales?.find((s) => s.id === rule.subscaleId);
    return colorOfBandLabel(ss.band, def?.bands ?? null);
  }
  return colorOfBandLabel(analysis.band, event.bands);
}

function dangerWeightOf(rules: EvidenceRule[], toolKey: string, event: EvidenceEvent): number | null {
  for (const rule of rules) {
    if (rule.toolKey !== toolKey || rule.band !== 'danger') continue;
    if (rule.kind === 'anamnesis') continue;
    if (ruleColor(rule, event) === 'danger') return rule.weight;
  }
  return null;
}

function dangerBandColorOf(rules: EvidenceRule[], toolKey: string, event: EvidenceEvent): BandColor | null {
  for (const rule of rules) {
    if (rule.toolKey !== toolKey || rule.band !== 'danger' || rule.kind === 'anamnesis') continue;
    const color = ruleColor(rule, event);
    if (color !== null) return color;
  }
  return null;
}

export interface ConsensusResult {
  bonus: number;
  oneSided: boolean;
  against: { toolKey: string; event: EvidenceEvent } | null;
}

export function informantIdOf(e: EvidenceEvent | undefined): string | null {
  return e?.informantId ?? null;
}

export function sameInformantOf(a: EvidenceEvent | undefined, b: EvidenceEvent | undefined): boolean {
  if (!a || !b) return false;
  const aid = informantIdOf(a);
  const bid = informantIdOf(b);
  return aid !== null && bid !== null && aid === bid;
}

export interface ConsensusPair {
  parentEvent: EvidenceEvent | undefined;
  teacherEvent: EvidenceEvent | undefined;
  sameInformant: boolean;
}

export function sameToolPairOf(events: EvidenceEvent[]): ConsensusPair {
  if (events.length === 0) return { parentEvent: undefined, teacherEvent: undefined, sameInformant: false };
  const anyInfo = events.some((e) => (e.informantId ?? null) !== null || (e.informantRole ?? null) !== null);
  if (!anyInfo) return { parentEvent: events[0], teacherEvent: events[1], sameInformant: false };
  const parentIdx = Math.max(0, events.findIndex((e) => (e.informantRole ?? null) === 'parent'));
  const parentEvent = events[parentIdx];
  let teacherIdx = events.findIndex((e, i) => i !== parentIdx && (e.informantRole ?? null) === 'teacher');
  if (teacherIdx < 0) teacherIdx = events.findIndex((e, i) => i !== parentIdx && (e.informantId ?? null) !== null);
  if (teacherIdx < 0) teacherIdx = events.findIndex((_e, i) => i !== parentIdx);
  const teacherEvent = teacherIdx >= 0 ? events[teacherIdx] : undefined;
  return { parentEvent, teacherEvent, sameInformant: sameInformantOf(parentEvent, teacherEvent) };
}

const CONSENSUS_V1_V2_ALIASES: [string, string][] = [
  ['ce-scared-p-v1', 'ce-scared-p-v2'],
  ['ce-odd-criteria-v1', 'ce-odd-criteria-v2']
];

export function consensusInputsOf(ruleSet: RuleSet, perTool: Map<string, EvidenceEvent[]>): Map<string, EvidenceEvent[]> {
  let out: Map<string, EvidenceEvent[]> | null = null;
  for (const [v1Key, v2Key] of CONSENSUS_V1_V2_ALIASES) {
    if (ruleSet.consensus?.parent !== v1Key && ruleSet.consensus?.teacher !== v1Key) continue;
    if ((perTool.get(v1Key) ?? []).length > 0) continue;
    const v2Events = perTool.get(v2Key) ?? [];
    if (v2Events.length === 0) continue;
    if (!out) out = new Map(perTool);
    out.set(v1Key, v2Events);
  }
  return out ?? perTool;
}

export function consensusOf(ruleSet: RuleSet, perTool: Map<string, EvidenceEvent[]>): ConsensusResult {
  if (!ruleSet.consensus) return { bonus: 0, oneSided: false, against: null };
  const { parent, teacher } = ruleSet.consensus;
  const parentEvents = perTool.get(parent) ?? [];
  if (parentEvents.length === 0) return { bonus: 0, oneSided: false, against: null };
  let parentEvent: EvidenceEvent | undefined = parentEvents[0];
  let teacherEvent: EvidenceEvent | undefined;
  if (teacher === parent) {
    const pair = sameToolPairOf(parentEvents);
    if (pair.sameInformant) return { bonus: 0, oneSided: false, against: null };
    parentEvent = pair.parentEvent;
    teacherEvent = pair.teacherEvent;
  } else {
    teacherEvent = (perTool.get(teacher) ?? [])[0];
  }
  const pw = parentEvent ? dangerWeightOf(ruleSet.evidence, parent, parentEvent) : null;
  const tw = teacherEvent ? dangerWeightOf(ruleSet.evidence, teacher, teacherEvent) : null;
  if (pw !== null && tw !== null) {
    return { bonus: pw * 0.5 + tw * 0.5, oneSided: false, against: null };
  }
  if (parentEvent && teacherEvent && (pw !== null) !== (tw !== null)) {
    const side = pw === null
      ? { toolKey: parent, event: parentEvent }
      : { toolKey: teacher, event: teacherEvent };
    const color = dangerBandColorOf(ruleSet.evidence, side.toolKey, side.event);
    return { bonus: 0, oneSided: true, against: color === 'ok' ? { toolKey: side.toolKey, event: side.event } : null };
  }
  return { bonus: 0, oneSided: false, against: null };
}

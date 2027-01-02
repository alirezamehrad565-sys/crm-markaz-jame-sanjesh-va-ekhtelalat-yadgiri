import { batteryDef } from '../instruments';
import { hasProbeEventOfAnyVersion, PROBE_AREA_V1_V2_KEYS, probeAreaOfToolKey } from '../probe-keys';
import { rulesOf } from '../rules';
import type { EvidenceEvent } from '../types';
import { DX_L1_NODES } from './criteria-records';
import type { DxHypothesisStatus, DxInformantCoverageView, DxInformantRow, DxTreeOutput } from './types';

/* دور ۹ موتور تحلیل — پوشش پاسخ‌گوها: برای هر فرضیهٔ فعال، چه کسانی به ابزارهای همان فرضیه پاسخ
   داده‌اند و کدام پاسخ‌گوی مورد انتظار (خانواده یا معلم) هنوز پاسخ نداده است. داده‌ها فقط از
   رویدادهای واقعی پرونده خوانده می‌شود؛ هیچ حدس یا پیشنهادی اضافه نمی‌شود و ردیف‌های کامل
   «پاسخ‌گوی همه» فهرست نمی‌شوند تا کارت سبک بماند. */

const DX_SIBLING_V1_V2_ALIASES: readonly [string, string][] = [
  ['ce-scared-p-v1', 'ce-scared-p-v2'],
  ['ce-odd-criteria-v1', 'ce-odd-criteria-v2']
];

const DX_INFORMANT_ACTIVE_STATUSES: readonly DxHypothesisStatus[] = [
  'candidate',
  'under_evaluation',
  'supported',
  'criteria_met_pending_review',
  'insufficient_information'
];
const DX_MAX_ROWS = 6;

const ROLE_LABELS_FA: Record<string, string> = {
  parent: 'خانواده',
  teacher: 'معلم',
  clinician: 'درمانگر'
};

const AUDIENCE_LABELS_FA: Record<string, readonly string[]> = {
  family: ['خانواده'],
  teacher: ['معلم'],
  both: ['خانواده', 'معلم']
};

function canonicalKeyOf(toolKey: string): string {
  const area = probeAreaOfToolKey(toolKey);
  if (area) return PROBE_AREA_V1_V2_KEYS[area].v2Key;
  const alias = DX_SIBLING_V1_V2_ALIASES.find(([v1Key]) => v1Key === toolKey);
  return alias ? alias[1] : toolKey;
}

function nodeKeysOf(node: (typeof DX_L1_NODES)[number]): string[] {
  const keys: string[] = [];
  const push = (raw: string) => {
    const key = canonicalKeyOf(raw);
    if (key && !keys.includes(key)) keys.push(key);
  };
  for (const record of node.criteria) {
    for (const key of record.witnessToolKeys) push(key);
    if (record.tallyMode !== 'symptom_count') continue;
    for (const entry of rulesOf(node.targetKey)?.criteriaMap ?? []) {
      if (!record.engineCriterionIds.includes(entry.criterionId)) continue;
      push(entry.toolKey);
    }
  }
  return keys;
}

function answeredOf(event: EvidenceEvent): boolean {
  const payload = event.payload;
  if (!payload || typeof payload !== 'object') return false;
  return Object.values(payload).some((v) => {
    const val = v && typeof v === 'object' ? (v as { value?: unknown }).value : v;
    if (val === null || val === undefined) return false;
    return String(val).trim() !== '';
  });
}

function eventsOfKey(events: EvidenceEvent[], key: string): EvidenceEvent[] {
  const area = probeAreaOfToolKey(key);
  if (area) {
    const pair = PROBE_AREA_V1_V2_KEYS[area];
    return events.filter((e) => e.toolKey === pair.v1Key || e.toolKey === pair.v2Key);
  }
  return events.filter((e) => canonicalKeyOf(e.toolKey) === key);
}

function labelList(values: Iterable<string>): string[] {
  return [...new Set([...values].filter(Boolean))];
}

function rowOf(node: (typeof DX_L1_NODES)[number], status: DxHypothesisStatus, events: EvidenceEvent[]): DxInformantRow | null {
  const keys = nodeKeysOf(node);
  if (keys.length === 0) return null;
  const matched: EvidenceEvent[] = [];
  for (const key of keys) {
    for (const event of eventsOfKey(events, key)) {
      if (!matched.includes(event)) matched.push(event);
    }
  }
  const answered = matched.filter(answeredOf);
  const seen = labelList(answered.map((e) => ROLE_LABELS_FA[String(e.informantRole ?? '')] ?? ''));
  const expected: string[] = [];
  for (const key of keys) {
    const audience = batteryDef(key)?.audience;
    if (!audience) continue;
    for (const label of AUDIENCE_LABELS_FA[audience] ?? []) {
      if (!expected.includes(label)) expected.push(label);
    }
  }
  const missing = expected.filter((label) => !seen.includes(label));
  if (missing.length === 0) return null;
  const basisFa = seen.length > 0
    ? `پاسخ ${seen.join(' و ')} ثبت شده — پاسخ ${missing.join(' و ')} این فرضیه را کامل می‌کند.`
    : `برای این فرضیه هنوز پاسخی از ${missing.join(' یا ')} ثبت نشده است.`;
  return {
    nodeId: node.id,
    titleFa: node.titleFa,
    answeredFa: seen,
    missingFa: missing,
    basisFa
  };
}

export function attachInformantCoverage(output: DxTreeOutput, events: EvidenceEvent[]): DxTreeOutput {
  const rows: DxInformantRow[] = [];
  for (const hypothesis of output.hypotheses) {
    if (!DX_INFORMANT_ACTIVE_STATUSES.includes(hypothesis.status)) continue;
    const node = DX_L1_NODES.find((n) => n.id === hypothesis.nodeId);
    if (!node) continue;
    const row = rowOf(node, hypothesis.status, events);
    if (row) rows.push(row);
    if (rows.length >= DX_MAX_ROWS) break;
  }
  return { ...output, informants: { rows } };
}

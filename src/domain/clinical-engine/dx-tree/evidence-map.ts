import { batteryDef } from '../instruments';
import { hasProbeEventOfAnyVersion, PROBE_AREA_V1_V2_KEYS, probeAreaOfToolKey } from '../probe-keys';
import { rulesOf } from '../rules';
import type { EvidenceEvent } from '../types';
import { DX_L1_NODES } from './criteria-records';
import { attachInformantCoverage } from './informants';
import { DX_SCREEN_NODES } from './screen-nodes';
import type { DxCriterionOpportunity, DxCriterionRecord, DxCriterionValue, DxOpportunityView, DxTreeOutput } from './types';

const DX_SIBLING_V1_V2_ALIASES: readonly [string, string][] = [
  ['ce-scared-p-v1', 'ce-scared-p-v2'],
  ['ce-odd-criteria-v1', 'ce-odd-criteria-v2']
];

const DX_OPEN_CRITERION_VALUES: readonly DxCriterionValue[] = ['uncertain', 'not_assessed'];
const DX_MAX_ITEMS_PER_NODE = 6;
const DX_MAX_HYPOTHESIS_NODES = 8;

function circulatingKeyOf(toolKey: string): string {
  const area = probeAreaOfToolKey(toolKey);
  if (area) return PROBE_AREA_V1_V2_KEYS[area].v2Key;
  const alias = DX_SIBLING_V1_V2_ALIASES.find(([v1Key]) => v1Key === toolKey);
  return alias ? alias[1] : toolKey;
}

function circulatingKeysOf(toolKeys: readonly string[]): string[] {
  const keys: string[] = [];
  for (const key of toolKeys) {
    const circulating = circulatingKeyOf(key);
    if (!keys.includes(circulating)) keys.push(circulating);
  }
  return keys;
}

function eventTitleMapOf(events: EvidenceEvent[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const event of events) {
    const key = circulatingKeyOf(event.toolKey);
    if (key && event.typeTitle && !map.has(key)) map.set(key, event.typeTitle);
  }
  return map;
}

function titleOf(toolKey: string, eventTitles: ReadonlyMap<string, string>): string {
  return batteryDef(toolKey)?.title ?? eventTitles.get(toolKey) ?? toolKey;
}

function criterionKeysOf(node: { targetKey: string }, record: DxCriterionRecord): string[] {
  const keys = circulatingKeysOf(record.witnessToolKeys);
  if (record.tallyMode !== 'symptom_count') return keys;
  for (const entry of rulesOf(node.targetKey)?.criteriaMap ?? []) {
    if (!record.engineCriterionIds.includes(entry.criterionId)) continue;
    const circulating = circulatingKeyOf(entry.toolKey);
    if (!keys.includes(circulating)) keys.push(circulating);
  }
  return keys;
}

function recordedKeysOf(keys: readonly string[], events: EvidenceEvent[]): string[] {
  return keys.filter((key) => {
    const area = probeAreaOfToolKey(key);
    if (area) return hasProbeEventOfAnyVersion(events, area);
    return events.some((e) => circulatingKeyOf(e.toolKey) === key);
  });
}

function opportunityOf(
  criterionId: string,
  criterionTextFa: string,
  value: DxCriterionValue,
  keys: readonly string[],
  recordedKeys: readonly string[],
  eventTitles: ReadonlyMap<string, string>
): DxCriterionOpportunity {
  return {
    criterionId,
    criterionTextFa,
    value,
    toolsFa: keys.map((key) => titleOf(key, eventTitles)),
    recordedFa: recordedKeys.map((key) => titleOf(key, eventTitles))
  };
}

function orderedItemsOf(items: DxCriterionOpportunity[]): DxCriterionOpportunity[] {
  return [
    ...items.filter((item) => item.recordedFa.length === 0),
    ...items.filter((item) => item.recordedFa.length > 0)
  ].slice(0, DX_MAX_ITEMS_PER_NODE);
}

export function attachEvidenceOpportunities(output: DxTreeOutput, events: EvidenceEvent[]): DxTreeOutput {
  const opportunities: DxOpportunityView[] = [];
  const eventTitles = eventTitleMapOf(events);
  for (const hypothesis of output.hypotheses) {
    const node = DX_L1_NODES.find((n) => n.id === hypothesis.nodeId);
    if (!node) continue;
    const items: DxCriterionOpportunity[] = [];
    for (const criterion of hypothesis.criteria) {
      if (!DX_OPEN_CRITERION_VALUES.includes(criterion.value)) continue;
      const record = node.criteria.find((r) => r.id === criterion.id);
      if (!record) continue;
      const keys = criterionKeysOf(node, record);
      items.push(opportunityOf(criterion.id, criterion.textFa, criterion.value, keys, recordedKeysOf(keys, events), eventTitles));
    }
    if (items.length === 0) continue;
    opportunities.push({
      nodeId: hypothesis.nodeId,
      titleFa: hypothesis.titleFa,
      kind: 'hypothesis',
      status: hypothesis.status,
      items: orderedItemsOf(items)
    });
    if (opportunities.length >= DX_MAX_HYPOTHESIS_NODES) break;
  }
  for (const screen of output.screens) {
    if (screen.status !== 'under_evaluation') continue;
    const node = DX_SCREEN_NODES.find((n) => n.id === screen.nodeId);
    const keys = circulatingKeysOf(node?.sourceToolKeys ?? []);
    opportunities.push({
      nodeId: screen.nodeId,
      titleFa: screen.titleFa,
      kind: 'screen',
      status: screen.status,
      items: [opportunityOf('', node?.thresholdFa ?? '', 'uncertain', keys, recordedKeysOf(keys, events), eventTitles)]
    });
  }
  return attachInformantCoverage({ ...output, opportunities }, events);
}

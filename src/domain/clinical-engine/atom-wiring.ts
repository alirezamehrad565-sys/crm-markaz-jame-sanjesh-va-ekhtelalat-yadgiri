import { buildAtom, canonicalKeyOf, dependencyGroupOf, ODD_PATTERN_GROUP } from '@domain/evidence-core';
import type { AtomSeed, EvidenceAtom, EvidenceEventLike } from '@domain/evidence-core';
import type { EvidenceEvent, EvidenceRule, RuleSet } from './types';
import { informantIdOf } from './consensus';

const ODD_PATTERN_TOOL_TAGS = new Set<string>(['ce-snap-iv-p-v1.odd', 'ce-odd-criteria-v2.main']);

function oddPatternRuleKeysOf(group: unknown): Set<string> {
  const keys = new Set<string>(ODD_PATTERN_TOOL_TAGS);
  const push = (raw: unknown): void => {
    if (typeof raw === 'string' && raw) keys.add(raw);
    else if (raw && typeof raw === 'object') {
      const o = raw as { toolKey?: unknown; subscaleId?: unknown };
      if (typeof o.toolKey === 'string') keys.add(`${o.toolKey}.${typeof o.subscaleId === 'string' ? o.subscaleId : 'main'}`);
    }
  };
  if (typeof group === 'string') push(group);
  else if (Array.isArray(group)) for (const g of group) push(g);
  else if (group instanceof Set) for (const g of group) push(g);
  return keys;
}

export const ODD_PATTERN_RULE_KEYS = oddPatternRuleKeysOf(ODD_PATTERN_GROUP);

export const oddPatternTagOf = (rule: EvidenceRule): string => `${rule.toolKey}.${rule.subscaleId ?? rule.kind}`;

const DIAGNOSTIC_BLOCKED_TOOLS = new Set<string>(['ce-external-note-v1', 'ce-sensory-chip-v1']);

export function diagnosticAllowedOf(rule: EvidenceRule): boolean {
  return rule.kind !== 'anamnesis' && !DIAGNOSTIC_BLOCKED_TOOLS.has(rule.toolKey);
}

export function ruleKeyOf(targetKey: string, rule: EvidenceRule): string {
  return `${targetKey}.${rule.toolKey}.${rule.subscaleId ?? rule.kind}.${rule.band}`;
}

export function canonicalKeyOfRule(rule: EvidenceRule): string | null {
  const tag = oddPatternTagOf(rule);
  if (tag === 'ce-snap-iv-p-v1.odd' || tag === 'ce-odd-criteria-v2.main') return ODD_PATTERN_GROUP;
  return null;
}

export function dependencyGroupOfRule(ruleSet: RuleSet, rule: EvidenceRule, event: EvidenceEvent | undefined): string | null {
  if (ODD_PATTERN_RULE_KEYS.has(oddPatternTagOf(rule))) return dependencyGroupOf('odd', informantIdOf(event));
  if (ruleSet.targetKey === 'slow_learner' && rule.kind === 'wechsler') return 'dg:id.path';
  return null;
}

export function informantKeyOf(e: EvidenceEvent): string {
  const id = e.informantId ?? null;
  if (id) return `id:${id}`;
  return `event:${e.eventId}`;
}

export function eventLikeOf(e: EvidenceEvent | undefined): EvidenceEventLike {
  return (e ?? {
    eventId: '',
    toolKey: '',
    typeTitle: '',
    status: 'completed',
    occurredAt: '',
    informantId: null,
    informantRole: null,
    payload: null,
    analysis: null
  }) as unknown as EvidenceEventLike;
}

export function atomSeedOf(targetKey: string, draft: {
  ruleKey: string | null;
  canonicalKey: string | null;
  dependencyGroupId: string | null;
  band: 'ok' | 'warn' | 'danger';
  weight: number | null;
  summaryFa: string;
  diagnosticAllowed: boolean;
}): AtomSeed {
  return {
    targetKey,
    ruleKey: draft.ruleKey,
    canonicalKey: draft.canonicalKey,
    dependencyGroupId: draft.dependencyGroupId,
    band: draft.band,
    weight: draft.weight,
    itemIds: [],
    summaryFa: draft.summaryFa,
    diagnosticAllowed: draft.diagnosticAllowed
  };
}

export interface AtomCollector {
  atoms: EvidenceAtom[];
  addAtom(event: EvidenceEvent | undefined, seed: AtomSeed): void;
  addFromRule(ruleSet: RuleSet, rule: EvidenceRule, event: EvidenceEvent | undefined): void;
  idsOf(targetKey: string): string[];
}

export function createAtomCollector(studentId: string): AtomCollector {
  const atoms: EvidenceAtom[] = [];
  const atomIdsByTarget = new Map<string, string[]>();
  const addAtom = (event: EvidenceEvent | undefined, seed: AtomSeed): void => {
    const atom = buildAtom(eventLikeOf(event), seed, { studentId });
    atoms.push(atom);
    const key = seed.targetKey ?? '';
    const list = atomIdsByTarget.get(key);
    if (list) list.push(atom.id);
    else atomIdsByTarget.set(key, [atom.id]);
  };
  return {
    atoms,
    addAtom,
    addFromRule(ruleSet, rule, event): void {
      addAtom(event, atomSeedOf(ruleSet.targetKey, {
        ruleKey: ruleKeyOf(ruleSet.targetKey, rule),
        canonicalKey: canonicalKeyOfRule(rule),
        dependencyGroupId: dependencyGroupOfRule(ruleSet, rule, event),
        band: rule.band,
        weight: rule.weight,
        summaryFa: rule.fa + (event?.typeTitle ? ` — ${event.typeTitle}` : ''),
        diagnosticAllowed: diagnosticAllowedOf(rule)
      }));
    },
    idsOf(targetKey: string): string[] {
      return atomIdsByTarget.get(targetKey) ?? [];
    }
  };
}

export { canonicalKeyOf };

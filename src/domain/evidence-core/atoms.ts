import type { AtomBuildContext, AtomInformantRole, AtomPolarity, AtomSeed, AtomSource, AtomStrength, EvidenceAtom, EvidenceEventLike, EvidenceLink } from './types';

const POLARITY_BY_BAND: Record<'ok' | 'warn' | 'danger', AtomPolarity> = { danger: 'support', warn: 'support', ok: 'against' };
const STRENGTH_BY_BAND: Record<'ok' | 'warn' | 'danger', AtomStrength> = { danger: 'medium', warn: 'low', ok: 'low' };

const ROLE_BY_STRING: Record<string, AtomInformantRole> = { parent: 'parent', teacher: 'teacher', clinician: 'clinician', self: 'self' };

const SOURCE_BY_KEY: Record<string, AtomSource> = {
  'sdq-parent': 'family'
};

const SOURCE_BY_PREFIX: Array<readonly [string, AtomSource]> = [
  ['ce-snap-iv-p', 'family'],
  ['ce-snap-iv-t', 'teacher'],
  ['ce-sdq-p', 'family'],
  ['ce-sdq-t', 'teacher'],
  ['ce-scared-p', 'family'],
  ['ce-anamnesis', 'family'],
  ['ce-id-adapt', 'family'],
  ['ce-external-note', 'family'],
  ['ce-sensory', 'family'],
  ['ce-sld-class', 'teacher'],
  ['ce-sld-read', 'clinician'],
  ['ce-sld-wri', 'clinician'],
  ['ce-sld-calc', 'clinician'],
  ['ce-asd-criteria', 'clinician'],
  ['ce-speech-criteria', 'clinician'],
  ['ce-odd-criteria', 'clinician'],
  ['ce-probe-read', 'probe'],
  ['ce-probe-write', 'probe'],
  ['ce-probe-calc', 'probe'],
  ['ce-wechsler', 'test']
];

function fnv1aHex(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function djb2Hex(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(h, 33) + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function atomIdOf(studentId: string, seed: AtomSeed, eventId: string): string {
  const basis = `${studentId}|${seed.targetKey ?? ''}|${seed.ruleKey ?? ''}|${eventId}|${seed.itemIds.join(',')}`;
  return `atom_${`${fnv1aHex(basis)}${djb2Hex(basis)}`.slice(0, 12)}`;
}

export function informantRoleOf(event: EvidenceEventLike): AtomInformantRole {
  if (!event.informantRole) return 'unknown';
  return ROLE_BY_STRING[event.informantRole] ?? 'unknown';
}

export function sourceOf(toolKey: string): AtomSource {
  const direct = SOURCE_BY_KEY[toolKey];
  if (direct) return direct;
  for (const [prefix, source] of SOURCE_BY_PREFIX) {
    if (toolKey.startsWith(prefix)) return source;
  }
  return 'other';
}

export function effectiveSourceOf(event: EvidenceEventLike): AtomSource {
  const role = informantRoleOf(event);
  if (role === 'parent') return 'family';
  if (role === 'teacher') return 'teacher';
  return sourceOf(event.toolKey);
}

export function buildAtom(event: EvidenceEventLike, seed: AtomSeed, ctx: AtomBuildContext): EvidenceAtom {
  const polarity: AtomPolarity = seed.band ? POLARITY_BY_BAND[seed.band] : 'sparse';
  const strength: AtomStrength = seed.band ? STRENGTH_BY_BAND[seed.band] : 'low';
  return {
    id: atomIdOf(ctx.studentId, seed, event.eventId),
    studentId: ctx.studentId,
    targetKey: seed.targetKey,
    ruleKey: seed.ruleKey,
    canonicalKey: seed.canonicalKey,
    dependencyGroupId: seed.dependencyGroupId,
    eventId: event.eventId,
    toolKey: event.toolKey,
    typeTitle: event.typeTitle,
    informantId: event.informantId,
    informantRole: informantRoleOf(event),
    polarity,
    strength,
    diagnosticAllowed: seed.diagnosticAllowed ?? true,
    weight: seed.weight ?? null,
    source: effectiveSourceOf(event),
    occurredAt: event.occurredAt,
    itemIds: [...seed.itemIds],
    rawValuesJson: JSON.stringify(seed.rawValues ?? {}),
    summaryFa: seed.summaryFa
  };
}

export function markConflicts(atoms: readonly EvidenceAtom[]): EvidenceAtom[] {
  const groups = new Map<string, EvidenceAtom[]>();
  for (const atom of atoms) {
    if (atom.canonicalKey) {
      const key = `c:${atom.canonicalKey}`;
      const list = groups.get(key) ?? [];
      list.push(atom);
      groups.set(key, list);
    }
    if (atom.dependencyGroupId) {
      const key = `g:${atom.dependencyGroupId}`;
      const list = groups.get(key) ?? [];
      list.push(atom);
      groups.set(key, list);
    }
  }
  const conflicted = new Set<EvidenceAtom>();
  for (const list of groups.values()) {
    const supports = list.filter((a) => a.polarity === 'support');
    const against = list.filter((a) => a.polarity === 'against');
    const hasOpposingPair = supports.some((s) => against.some((b) => s.source !== b.source));
    if (hasOpposingPair) for (const atom of [...supports, ...against]) conflicted.add(atom);
  }
  return atoms.map((atom) => (conflicted.has(atom) ? { ...atom, polarity: 'conflict' as const } : atom));
}

export function linksOf(atom: EvidenceAtom): EvidenceLink[] {
  const links: EvidenceLink[] = [{ atomId: atom.id, kind: 'event', refKey: atom.eventId }];
  if (atom.targetKey) links.push({ atomId: atom.id, kind: 'target', refKey: atom.targetKey });
  if (atom.canonicalKey) links.push({ atomId: atom.id, kind: 'criterion', refKey: atom.canonicalKey });
  return links;
}

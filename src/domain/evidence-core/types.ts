export type AtomPolarity = 'support' | 'against' | 'conflict' | 'sparse';
export const ATOM_POLARITY_FA: Record<AtomPolarity, string> = { support: 'موافق', against: 'مخالف', conflict: 'متعارض', sparse: 'کم‌شواهد' };

export type AtomStrength = 'low' | 'medium' | 'high';
export const ATOM_STRENGTH_FA: Record<AtomStrength, string> = { low: 'کم', medium: 'متوسط', high: 'زیاد' };

export type AtomInformantRole = 'parent' | 'teacher' | 'clinician' | 'self' | 'unknown';

export type AtomSource = 'family' | 'teacher' | 'test' | 'probe' | 'clinician' | 'other';
export const ATOM_SOURCE_FA: Record<AtomSource, string> = { family: 'خانواده', teacher: 'مدرسه', test: 'آزمون شناختی', probe: 'آزمون کوتاه عملکردی', clinician: 'چک‌لیست ملاکی', other: 'سایر' };

export interface EvidenceEventLike {
  eventId: string;
  toolKey: string;
  typeTitle: string;
  status: string;
  occurredAt: string;
  informantId: string | null;
  informantRole: string | null;
  payload: Record<string, { value: string; label: string }> | null;
  analysis: {
    band?: { label?: string | null; color?: string | null } | null;
    subscaleScores?: { id: string; score?: number | null; band?: string | null; color?: string | null }[] | null;
    flags?: { label: string }[] | null;
    chips?: { id: string; label: string }[] | null;
    dataStatus?: string | null;
    interpretation?: string[] | null;
  } | null;
}

export interface AtomSeed {
  targetKey: string | null;
  ruleKey: string | null;
  canonicalKey: string | null;
  dependencyGroupId: string | null;
  band: 'ok' | 'warn' | 'danger' | null;
  weight: number | null;
  itemIds: readonly string[];
  rawValues?: Record<string, string | number | null>;
  summaryFa: string;
  diagnosticAllowed?: boolean;
}

export interface EvidenceAtom {
  id: string;
  studentId: string;
  targetKey: string | null;
  ruleKey: string | null;
  canonicalKey: string | null;
  dependencyGroupId: string | null;
  eventId: string;
  toolKey: string;
  typeTitle: string;
  informantId: string | null;
  informantRole: AtomInformantRole;
  polarity: AtomPolarity;
  strength: AtomStrength;
  diagnosticAllowed: boolean;
  weight: number | null;
  source: AtomSource;
  occurredAt: string;
  itemIds: string[];
  rawValuesJson: string;
  summaryFa: string;
}

export interface EvidenceLink {
  atomId: string;
  kind: 'target' | 'criterion' | 'event' | 'item';
  refKey: string;
}

export interface AtomBuildContext {
  studentId: string;
  nowIso?: string;
}

export interface TargetAgreement {
  targetKey: string;
  targetTitle: string;
  level: AtomStrength;
  reasonFa: string;
  state: 'هم‌گرا' | 'تنها' | 'واگرا';
  sourceNamesFa: string[];
}

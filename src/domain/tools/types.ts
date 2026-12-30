export type ToolLane = 'clinical_evidence' | 'intervention_monitoring';
export type ToolLifecycle = 'active' | 'legacy_readonly' | 'archived';
export type ToolNormTag = 'estimated_internal' | 'adapted_standard' | 'none';
export type ToolBandColor = 'ok' | 'warn' | 'danger';

export type ToolPayload = Readonly<Record<string, unknown>>;

export interface ToolCutoffs {
  okMinPct?: number;
  warnMinPct?: number;
  normByGrade?: Record<string, number>;
  dangerRatio?: number;
}

export interface ToolDefinition {
  readonly key: string;
  readonly familyKey: string;
  readonly version: string;
  readonly lane: ToolLane;
  readonly lifecycle: ToolLifecycle;
  readonly titleFa: string;
  readonly normTag: ToolNormTag;
  readonly ageWarnMonths?: { readonly min: number; readonly max: number };
  readonly cutoffs: ToolCutoffs;
  readonly canonicalKeys?: readonly string[];
  readonly analyze?: (payload: ToolPayload) => ToolAnalysisOutput;
}

export type ToolDataStatus = 'complete' | 'partial_draft' | 'out_of_range';

export interface ToolBand {
  label: string;
  color: ToolBandColor;
}

export interface ToolSubscaleScore {
  id: string;
  name?: string;
  score: number;
  max?: number;
  color?: ToolBandColor;
}

export interface ToolFlag {
  label: string;
}

export interface ToolChip {
  key: string;
  label: string;
  value: string;
}

export interface ToolAnalysisOutput {
  dataStatus: ToolDataStatus;
  score: number | null;
  band: ToolBand | null;
  answered: number;
  total: number;
  maxScore: number;
  subscaleScores: ToolSubscaleScore[];
  flags: ToolFlag[];
  interpretation: string[];
  chips: ToolChip[];
  normFa: string;
  limitationFa: string;
}

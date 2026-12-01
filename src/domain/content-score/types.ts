export interface ScoreReportRow {
  source_table: string;
  source_id: string;
  refs: number;
  uses: number;
  score: number;
  formula_version: number;
  generated_at: string;
  updated_at: string;
}

export interface ItemScore {
  score: number;
  refs: number;
  uses: number;
  refScore: number;
  useScore: number;
  formulaVersion: number;
  generatedAt: string;
  source: 'client';
}

export interface ScoreRefreshResult {
  exercises: number;
  templates: number;
  durationMs: number;
}

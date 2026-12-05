export interface SchulteCell {
  n: number;
  c?: 'warm' | 'cool';
}

export interface SchulteItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'schulte';
  prompt: string;
  correct: number[];
  stim: {
    cols: number;
    rows: number;
    grid: SchulteCell[];
    mode: 'ascending' | 'gorbov';
    window_ms: number;
    band?: 'e7' | 'g7';
  };
}

export interface SchulteMission {
  id: string;
  game: 'schulte';
  goal: string;
  metric: string;
  metrics: string[];
  title: string;
  probe: { items: number; feedback: boolean; position: 'end' };
  mastery: { threshold: number; sessions: number };
  items: SchulteItem[];
}

export interface SchulteDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface SchultePackageBody {
  package_id: string;
  goals: string[];
  mode: 'training';
  age: { min: number; max: number };
  stages_enabled: boolean;
  adaptive_enabled: boolean;
  mastery: { threshold: number; sessions: number };
  tone_rules: string[];
  missions: SchulteMission[];
  parent_copy: { before: string; after: string };
}

export interface SchulteBank {
  package_id: 'schulte1' | 'schulte2';
  version: '1.0.0' | '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: SchulteDose;
  body: SchultePackageBody;
}

export declare const SCHULTE_BANKS: readonly SchulteBank[];
export declare const SCHULTE2_BANK_V110: SchulteBank;

export declare function buildSchulteSeedSql(version?: '1.0.0' | '1.1.0'): string;

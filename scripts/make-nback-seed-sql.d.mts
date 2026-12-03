export interface NbackStim {
  fish: string;
  n: 1 | 2 | 3;
  match: boolean;
  window_ms: number;
  rot_start?: boolean;
}

export interface NbackItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'nback';
  prompt: string;
  options: { label: string }[];
  correct: 0 | 1;
  stim: NbackStim;
}

export interface NbackMission {
  id: string;
  game: 'nback';
  goal: string;
  metric: 'accuracy_nback';
  metrics: string[];
  title: string;
  mastery: { threshold: number; sessions: number };
  items: NbackItem[];
}

export interface NbackDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface NbackBank {
  package_id: 'nback1' | 'nback2';
  version: '1.0.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: NbackDose;
  items: NbackItem[];
  body: {
    package_id: 'nback1' | 'nback2';
    goals: string[];
    mode: 'training';
    age: { min: number; max: number };
    stages_enabled: boolean;
    adaptive_enabled: boolean;
    mastery: { threshold: number; sessions: number };
    tone_rules: string[];
    missions: NbackMission[];
    parent_copy: { before: string; after: string };
  };
}

export declare const NBACK_BANKS: readonly NbackBank[];

export declare function buildNbackSeedSql(): string;

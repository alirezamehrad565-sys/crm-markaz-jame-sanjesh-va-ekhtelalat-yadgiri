export interface StroopStim {
  word: string;
  ink: string;
  window_ms: number;
  congruent: boolean;
  band: 'a' | 'b' | 'c' | 'd' | 'p';
}

export interface StroopItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'stroop';
  prompt: string;
  correct: number;
  options: string[];
  stim: StroopStim;
}

export interface StroopMission {
  id: 'stroop_v1';
  game: 'stroop';
  goal: 'stroop_attention';
  metric: 'accuracy_stroop';
  metrics: string[];
  title: string;
  mastery: { threshold: number; sessions: number };
  items: StroopItem[];
}

export interface StroopDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface StroopPackageBody {
  package_id: 'stroop1';
  goals: ['stroop_attention'];
  mastery: { threshold: number; sessions: number };
  tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'];
  missions: StroopMission[];
  parent_copy: { before: string; after: string };
}

export interface StroopBank {
  package_id: 'stroop1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: StroopDose;
  body: StroopPackageBody;
}

export interface StroopDurationBank {
  package_id: 'stroop1';
  version: '1.2.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: StroopDose;
  body: StroopPackageBody;
}

export declare const STROOP_BANKS: readonly StroopBank[];
export declare const STROOP_DURATION_BANK: StroopDurationBank;

export declare function buildStroopSeedSql(): string;
export declare function buildStroopDurationSeedSql(): string;

export interface StroopInterferenceBank {
  package_id: 'stroop1';
  version: '1.3.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: StroopDose;
  body: StroopPackageBody;
}

export declare const STROOP_INTERFERENCE_BANK: StroopInterferenceBank;

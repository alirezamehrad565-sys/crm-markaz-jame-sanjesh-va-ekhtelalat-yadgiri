export interface FlankerStim {
  arrows: ('L' | 'R')[];
  window_ms: number;
  cond: 'congruent' | 'incongruent';
  band: 'a' | 'b' | 'c' | 'd' | 'p';
  jitter?: number[];
}

export interface FlankerItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'flanker';
  prompt: string;
  correct: number;
  stim: FlankerStim;
}

export interface FlankerMission {
  id: 'flanker_v1';
  game: 'flanker';
  goal: 'flanker_attention';
  metric: 'accuracy_flanker';
  metrics: string[];
  title: string;
  mastery: { threshold: number; sessions: number };
  items: FlankerItem[];
}

export interface FlankerDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface FlankerPackageBody {
  package_id: 'flanker1';
  goals: ['flanker_attention'];
  mastery: { threshold: number; sessions: number };
  tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'];
  missions: FlankerMission[];
  parent_copy: { before: string; after: string };
}

export interface FlankerBank {
  package_id: 'flanker1';
  version: '1.0.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: FlankerDose;
  body: FlankerPackageBody;
}

export interface FlankerDurationBank {
  package_id: 'flanker1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: FlankerDose;
  body: FlankerPackageBody;
}

export declare const FLANKER_BANKS: readonly FlankerBank[];
export declare const FLANKER_DURATION_BANK: FlankerDurationBank;

export declare function buildFlankerSeedSql(): string;
export declare function buildFlankerDurationSeedSql(): string;

export interface FlankerInterferenceBank {
  package_id: 'flanker1';
  version: '1.2.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: FlankerDose;
  body: FlankerPackageBody;
}

export declare const FLANKER_INTERFERENCE_BANK: FlankerInterferenceBank;

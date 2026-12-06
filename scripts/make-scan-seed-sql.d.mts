export interface ScanStim {
  cols: number;
  rows: number;
  wave_ms: number;
  signature: number;
  tiles: number[];
}

export interface ScanItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'scan';
  prompt: string;
  correct: number[];
  stim: ScanStim;
}

export interface ScanMission {
  id: 'scan_v1';
  game: 'scan';
  goal: 'scan_attention';
  metric: 'accuracy_scan';
  metrics: string[];
  title: string;
  mastery: { threshold: number; sessions: number };
  items: ScanItem[];
}

export interface ScanDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface ScanPackageBody {
  package_id: 'swarm1';
  goals: ['scan_attention'];
  mastery: { threshold: number; sessions: number };
  tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'];
  missions: ScanMission[];
  parent_copy: { before: string; after: string };
}

export interface SwarmBank {
  package_id: 'swarm1';
  version: '1.0.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: ScanDose;
  body: ScanPackageBody;
}

export interface SwarmDurationBank {
  package_id: 'swarm1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: ScanDose;
  body: ScanPackageBody;
}

export declare const SWARM_BANKS: readonly SwarmBank[];
export declare const SWARM_DURATION_BANK: SwarmDurationBank;

export declare function buildScanSeedSql(): string;
export declare function buildScanDurationSeedSql(): string;

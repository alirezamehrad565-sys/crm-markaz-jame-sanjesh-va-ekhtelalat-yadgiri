export interface NumlineItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'numline';
  prompt: string;
  stim: { number: number };
  range: [number, number];
  correct: number;
  tolerance: number;
}

export interface NumlineMission {
  id: string;
  game: 'numline';
  goal: string;
  metric: string;
  metrics: string[];
  title: string;
  items: NumlineItem[];
}

export interface NumlineDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface NumlinePackageBody {
  package_id: string;
  goals: string[];
  mastery: { threshold: number; sessions: number };
  tone_rules: string[];
  missions: NumlineMission[];
  parent_copy: { before: string; after: string };
}

export interface NumlineBank {
  package_id: 'numline1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: NumlineDose;
  body: NumlinePackageBody;
}

export interface NumlineDurationBank {
  package_id: 'numline1';
  version: '1.2.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: NumlineDose;
  body: NumlinePackageBody;
}

export declare const NUMLINE_BANK: NumlineBank;
export declare const NUMLINE_DURATION_BANK: NumlineDurationBank;

export declare function buildNumlineSeedSql(): string;
export declare function buildNumlineDurationSeedSql(): string;

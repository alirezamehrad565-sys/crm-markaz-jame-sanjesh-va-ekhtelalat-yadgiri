export interface NumcompareHerd {
  count: number;
  dot_mm: number;
  pts: [number, number][];
}

export interface NumcompareItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'choice';
  prompt: string;
  options: { label: string }[];
  correct: number;
  stim: {
    band: 'a' | 'b' | 'c' | 'd';
    ratio: number;
    herd: NumcompareHerd[];
  };
}

export interface NumcompareMission {
  id: 'numcompare_m1';
  game: 'numcompare';
  goal: 'numcompare';
  metric: 'accuracy_numcompare';
  metrics: ['accuracy_numcompare'];
  title: string;
  probe: { items: 6; feedback: false; position: 'end' };
  mastery: { threshold: 78; sessions: 2 };
  items: NumcompareItem[];
}

export interface NumcompareDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface NumcomparePackageBody {
  package_id: 'numcompare1';
  goals: ['numcompare'];
  mode: 'training';
  age: { min: 6; max: 8 };
  stages_enabled: true;
  adaptive_enabled: true;
  mastery: { threshold: 78; sessions: 2 };
  tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'];
  missions: NumcompareMission[];
  parent_copy: { before: string; after: string };
}

export interface NumcompareBank {
  package_id: 'numcompare1';
  version: '1.0.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: NumcompareDose;
  body: NumcomparePackageBody;
}

export interface NumcompareDurationBank {
  package_id: 'numcompare1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: NumcompareDose;
  body: NumcomparePackageBody;
}

export declare const NUMCOMPARE_BANKS: readonly NumcompareBank[];
export declare const NUMCOMPARE_DURATION_BANK: NumcompareDurationBank;

export declare function buildNumcompareSeedSql(): string;
export declare function buildNumcompareDurationSeedSql(): string;

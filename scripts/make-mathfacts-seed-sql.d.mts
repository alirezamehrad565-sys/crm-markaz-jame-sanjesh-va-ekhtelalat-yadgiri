export interface MathFactsStim {
  band: 'a' | 'b' | 'c' | 'd';
  op: '+' | '-' | '×';
  a: number;
  b: number;
  window_ms: number;
}

export interface MathFactsItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'choice';
  prompt: string;
  options: { label: string }[];
  correct: number;
  stim: MathFactsStim;
}

export interface MathFactsMission {
  id: 'mathfacts_m1';
  game: 'mathfacts';
  goal: 'math_facts';
  metric: 'accuracy_facts_math';
  metrics: ['accuracy_facts_math'];
  title: string;
  probe: { items: number; feedback: boolean; position: 'end' };
  mastery: { threshold: number; sessions: number };
  items: MathFactsItem[];
}

export interface MathFactsDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export interface MathFactsPackageBody {
  package_id: 'mathfacts1';
  goals: ['math_facts'];
  mode: 'training';
  age: { min: 6; max: 8 };
  stages_enabled: boolean;
  adaptive_enabled: boolean;
  mastery: { threshold: number; sessions: number };
  tone_rules: string[];
  missions: MathFactsMission[];
  parent_copy: { before: string; after: string };
}

export interface MathFactsBank {
  package_id: 'mathfacts1';
  version: '1.0.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: MathFactsDose;
  body: MathFactsPackageBody;
}

export interface MathFactsDurationBank {
  package_id: 'mathfacts1';
  version: '1.1.0';
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: MathFactsDose;
  body: MathFactsPackageBody;
}

export declare const MATHFACTS_BANKS: readonly MathFactsBank[];
export declare const MATHFACTS_DURATION_BANK: MathFactsDurationBank;

export declare function buildMathfactsSeedSql(): string;
export declare function buildMathfactsDurationSeedSql(): string;

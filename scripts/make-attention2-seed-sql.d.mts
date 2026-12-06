export interface Attention2Stim {
  shape: string;
  color: string;
  window_ms: number;
}

export interface Attention2Item {
  id: string;
  phase: 'train' | 'probe';
  type: 'touch_report';
  stim: Attention2Stim;
  correct_touch: boolean;
}

export interface Attention2Mission {
  id: string;
  game: 'gonogo';
  goal: 'inhibition';
  metric: 'accuracy_gonogo';
  metrics: string[];
  title: string;
  probe: { items: number; feedback: false; position: 'end' };
  mastery: { threshold: number; sessions: number };
  items: Attention2Item[];
}

export interface Attention2PackageBody {
  package_id: 'attention2';
  goals: ['inhibition'];
  mastery: { threshold: number; sessions: number };
  tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'];
  age: { min: number; max: number };
  missions: Attention2Mission[];
  parent_copy: { before: string; after: string };
}

export declare const ATTENTION2_BASE_BODY: Attention2PackageBody;
export declare const ATTENTION2_DURATION_BODY: Attention2PackageBody;

export declare function buildAttention2SeedSql(): string;

import type { FlankerInterferenceBank } from './make-flanker-seed-sql.d.mts';
import type { StroopInterferenceBank } from './make-stroop-seed-sql.d.mts';

export interface InterferenceBank {
  package_id: 'flanker1' | 'stroop1';
  version: string;
  title_fa: string;
  evidence_level: 'B';
  status: 'published';
  dose: { days_per_week: number; minutes: number; max_missions_per_day: number; min_weeks: number };
  body: {
    missions: Array<{ items: Array<Record<string, unknown>> }>;
  };
}

export declare const LEDGER_MAX: '0163_retire_gonogo_bank.sql';

export declare const INTERFERENCE_BANKS: readonly [FlankerInterferenceBank, StroopInterferenceBank];

export declare function buildInterferenceRebalance164Sql(): string;

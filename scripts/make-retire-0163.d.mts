export declare const LEDGER_MAX: string;
export declare const RETIRE_BANK_IDS: readonly string[];
export interface RetireAuditRow {
  id: string;
  version: string;
  status: 'draft' | 'review' | 'published' | 'retired';
}
export declare const AUDIT_ROWS: readonly RetireAuditRow[];
export declare function buildRetire0163Sql(): string;

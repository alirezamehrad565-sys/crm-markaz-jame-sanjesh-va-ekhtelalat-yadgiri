export interface RetireAuditRow {
  id: string;
  version: string;
  status: 'draft' | 'review' | 'published' | 'retired';
  decision: 'keep' | 'retire' | 'already_retired';
}

export interface RetireTarget {
  id: string;
  version: string;
  reason: string;
}

export declare const AUDIT_CAPTURED_AT: string;
export declare const LEDGER_MAX: string;
export declare const PACKAGE_KIND: Readonly<Record<string, string>>;
export declare const AUDIT_ROWS: readonly RetireAuditRow[];
export declare const KEEP_ROWS: readonly RetireAuditRow[];
export declare const RETIRE_TARGETS: readonly RetireTarget[];
export declare const ALREADY_RETIRED: readonly RetireAuditRow[];

export declare function buildRetire0152Sql(): string;

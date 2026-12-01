import type { AuthContext, StaffRole } from '@core/shared';


export type ImportColumnType = 'text' | 'longtext' | 'date' | 'enum' | 'phone' | 'code';

export interface ImportColumnOption {
  value: string;
  label: string;
  aliases?: string[];
}

export interface ImportColumnSpec {
  key: string;
  recordKey?: string;
  label: string;
  type: ImportColumnType;
  required?: boolean;
  options?: ImportColumnOption[];
  maxLength?: number;
  width?: number;
  help: string;
  example?: string;
}

export interface ImportRegistryEntity {
  key: string;
  title: string;
  hint: string;
  roles: StaffRole[];
  listUrl: string;
  keyLabel: string;
  columns: ImportColumnSpec[];
}

export type ImportRowStatus = 'add' | 'update' | 'error';

export interface ImportValidatedRow {
  index: number;
  status: ImportRowStatus;
  errors: string[];
  display: Record<string, string>;
}

export interface ImportValidateResult {
  total: number;
  summary: { add: number; update: number; error: number };
  rows: ImportValidatedRow[];
}

export interface ImportCommitResult {
  added: number;
  updated: number;
  skipped: number;
}

export interface ImportService {
  registryFor(role: StaffRole): ImportRegistryEntity[];
  validate(entityKey: string, role: StaffRole, rawRows: unknown): Promise<ImportValidateResult>;
  commit(
    entityKey: string,
    rawRows: unknown,
    actor: AuthContext
  ): Promise<ImportCommitResult>;
}

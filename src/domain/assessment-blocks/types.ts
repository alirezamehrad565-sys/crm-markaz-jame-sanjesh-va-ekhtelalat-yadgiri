import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';

export interface AssessmentBlock {
  id: string;
  date: string;
  startMinute: number;
  endMinute: number;
  therapistIds: string[];
  note: string | null;
  version: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentBlockCreateInput {
  date: string;
  startMinute: number;
  endMinute: number;
  therapistIds: string[];
  note?: string | null;
}

export interface AssessmentBlockPatchInput {
  date?: string;
  startMinute?: number;
  endMinute?: number;
  staffId?: string;
  note?: string | null;
  version: number;
}

export interface AssessmentBlockDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
}

export interface AssessmentBlockService {
  create(input: AssessmentBlockCreateInput, actor: AuthContext): Promise<AssessmentBlock[]>;
  update(id: string, patch: AssessmentBlockPatchInput, actor: AuthContext): Promise<AssessmentBlock>;
  list(from?: string, to?: string): Promise<AssessmentBlock[]>;
  remove(id: string, actor: AuthContext): Promise<void>;
}

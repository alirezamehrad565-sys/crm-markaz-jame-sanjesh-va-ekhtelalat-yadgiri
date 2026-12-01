import type { BugReportSeverity } from '@core/shared';

export type { BugReportSeverity };

export type BugReportStatus = 'open' | 'sent';

export interface BugReportRecord {
  id: string;
  staffId: string | null;
  staffName: string | null;
  areas: string[];
  severity: BugReportSeverity;
  description: string | null;
  page: string | null;
  appVersion: string | null;
  status: BugReportStatus;
  forwardError: string | null;
  createdAt: string;
  forwardedAt: string | null;
  replyText: string | null;
  replyBy: string | null;
  replyAt: string | null;
}

export interface BugReportReplyItem {
  id: string;
  status?: 'new' | 'read';
  reply_text: string | null;
  reply_by: string | null;
  reply_at: string | null;
  updated_at?: string;
}

export interface BugReportCreateInput {
  areas: string[];
  severity: BugReportSeverity;
  description?: string | null;
  page?: string | null;
  appVersion?: string | null;
}

export interface BugReportService {
  create(
    actor: { id: string; name?: string | null },
    input: BugReportCreateInput,
    opts?: { now?: string }
  ): Promise<BugReportRecord>;
  list(opts?: { limit?: number }): Promise<BugReportRecord[]>;
  listOpen(limit: number): Promise<BugReportRecord[]>;
  markSent(id: string, forwardedAt: string): Promise<void>;
  markForwardError(id: string, error: string): Promise<void>;
  applyReplies(items: BugReportReplyItem[]): Promise<number>;
}

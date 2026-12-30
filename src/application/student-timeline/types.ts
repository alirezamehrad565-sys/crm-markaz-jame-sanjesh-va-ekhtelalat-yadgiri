import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';

export const TIMELINE_KINDS = [
  'student_created',
  'case_status',
  'special_need',
  'tags',
  'waitlist',
  'appointment',
  'appointment_moved',
  'session_note',
  'followup',
  'notification',
  'committee',
  'exercise',
  'clinical_path',
  'case_event',
  'report_export'
] as const;

export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export interface TimelineEvent {
  at: string;
  kind: TimelineKind;
  title: string;
  subtitle?: string | null;
  actor?: string | null;
  ref?: { type: string; id: string } | null;
  boundary?: 'screening' | 'assessment' | 'plan' | 'review';
  milestone?: boolean;
  milestoneLabel?: string;
  chapterId?: string;
  dueAt?: string | null;
  open?: boolean;
  result?: string | null;
  completedAt?: string | null;
}

export type TimelinePhase = 'screening' | 'assessment' | 'plan' | 'treatment' | 'review';

export interface TimelineChapterSummary {
  sessions: number;
  attended: number;
  absent: number;
  cancelledSessions: number;
  pendingSessions: number;
  exercisesAssigned: number;
  exercisesSubmitted: number;
  exercisesCorrected: number;
  followupsCreated: number;
  committeeDecisions: number;
  caseEvents: number;
  milestones: number;
}

export interface TimelineChapterTrend {
  attendancePct: number | null;
  scores: Array<{ at: string; pct: number }>;
}

export interface TimelineChapter {
  id: string;
  phase: TimelinePhase;
  run?: number;
  from: string;
  to: string;
  eventCount: number;
  summary: TimelineChapterSummary;
  trend: TimelineChapterTrend;
}

export interface TimelineNextAction {
  type: 'appointment' | 'followup';
  at: string | null;
  title: string;
  id: string;
}

export interface TimelineFilters {
  from?: string;
  to?: string;
  kinds?: TimelineKind[];
  limit?: number;
  offset?: number;
  q?: string;
}

export interface StudentTimelineDeps {
  db: DbClient;
}

export interface TimelineResult {
  events: TimelineEvent[];
  nextAction: TimelineNextAction | null;
  hasMore: boolean;
  chapters?: TimelineChapter[];
}

export interface StudentTimelineService {
  list(studentId: string, filters: TimelineFilters, actor: AuthContext): Promise<TimelineResult>;
}

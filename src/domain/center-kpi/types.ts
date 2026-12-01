export type KpiDays = 7 | 30 | 90;

export interface KpiWindow {
  days: KpiDays;
  from_iso: string;
  to_iso: string;
  from_ymd: string;
  to_ymd: string;
}

export interface AppointmentKpi {
  total: number;
  scheduled: number;
  cancelled: number;
  cancel_rate: number | null;
  attendance: {
    present: number;
    absent: number;
    pending: number;
    cancelled: number;
  };
  absent_rate: number | null;
  pending_overdue: number;
  booked_minutes: number;
  capacity_minutes: number;
  fill_rate: number | null;
  students_served: number;
}

export interface InterventionKpi {
  pathway_sessions_done: number;
  pathway_sessions_skipped: number;
  session_completion_rate: number | null;
  fidelity_checked: number;
  fidelity_full: number;
  game_sessions: number;
  game_valid: number;
  game_partial: number;
  game_invalid: number;
  game_valid_rate: number | null;
  game_attempts_scored: number;
  game_correct: number;
  game_correct_rate: number | null;
  assignments_total: number;
  assignments_done: number;
  assignments_cancelled: number;
  assignment_done_rate: number | null;
}

export interface DocumentationKpi {
  students_active: number;
  case_events_total: number;
  session_notes: number;
  students_documented: number;
  documentation_coverage: number | null;
  assessments_recorded: number;
  family_requests: number;
  family_filled: number;
  family_response_rate: number | null;
  family_avg_score: number | null;
}

export type FamilySurveyKind = 'general' | 'discharge' | 'progress';

export interface FamilySurveyKindCounts {
  sent: number;
  filled: number;
}

export interface FamilySurveyKpi {
  surveys_sent: number;
  surveys_filled: number;
  response_rate: number | null;
  center_avg: number | null;
  therapist_avg: number | null;
  progress_avg: number | null;
  nps_avg: number | null;
  by_kind: Record<FamilySurveyKind, FamilySurveyKindCounts>;
}

export interface KpiSummary {
  window: KpiWindow;
  generated_at: string;
  appointments: AppointmentKpi;
  intervention: InterventionKpi;
  documentation: DocumentationKpi;
  family_survey: FamilySurveyKpi;
}

export interface CenterKpiDeps {
  db: import('@core/db').DbClient;
}

export interface CenterKpiService {
  summary(days: KpiDays, now?: Date): Promise<KpiSummary>;
}

export function isKpiDays(v: number): v is KpiDays {
  return v === 7 || v === 30 || v === 90;
}

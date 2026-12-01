export interface SyncTableMeta {
  table: string;
  pk: string[];
  hasUpdatedAt: boolean;
}

export const SYNC_TABLES: readonly SyncTableMeta[] = [
  { table: 'announcements', pk: ['id'], hasUpdatedAt: true },
  { table: 'appointment_students', pk: ['appointment_id', 'student_id'], hasUpdatedAt: false },
  { table: 'appointments', pk: ['id'], hasUpdatedAt: true },
  { table: 'assessments', pk: ['id'], hasUpdatedAt: true },
  { table: 'bug_reports', pk: ['id'], hasUpdatedAt: false },
  { table: 'case_event_types', pk: ['id'], hasUpdatedAt: true },
  { table: 'case_events', pk: ['id'], hasUpdatedAt: true },
  { table: 'classes', pk: ['id'], hasUpdatedAt: false },
  { table: 'clearbook_entries', pk: ['id'], hasUpdatedAt: true },
  { table: 'clearbook_entry_tags', pk: ['entry_id', 'tag'], hasUpdatedAt: false },
  { table: 'clearbook_plans', pk: ['id'], hasUpdatedAt: true },
  { table: 'committee_items', pk: ['id'], hasUpdatedAt: true },
  { table: 'committee_meetings', pk: ['id'], hasUpdatedAt: true },
  { table: 'content_score_report', pk: ['source_table', 'source_id'], hasUpdatedAt: true },
  { table: 'day_notes', pk: ['id'], hasUpdatedAt: false },
  { table: 'docs', pk: ['id'], hasUpdatedAt: true },
  { table: 'document_requests', pk: ['id'], hasUpdatedAt: false },
  { table: 'exercise_assignments', pk: ['id'], hasUpdatedAt: false },
  { table: 'exercise_batches', pk: ['id'], hasUpdatedAt: false },
  { table: 'exercise_focus_links', pk: ['exercise_id', 'focus_key'], hasUpdatedAt: false },
  { table: 'exercise_package_items', pk: ['package_id', 'exercise_id'], hasUpdatedAt: false },
  { table: 'exercise_package_tags', pk: ['package_id', 'tag_id'], hasUpdatedAt: false },
  { table: 'exercise_packages', pk: ['id'], hasUpdatedAt: true },
  { table: 'exercise_submissions', pk: ['id'], hasUpdatedAt: false },
  { table: 'exercise_tags', pk: ['exercise_id', 'tag_id'], hasUpdatedAt: false },
  { table: 'exercises', pk: ['id'], hasUpdatedAt: true },
  { table: 'finance_budgets', pk: ['id'], hasUpdatedAt: true },
  { table: 'finance_donations', pk: ['id'], hasUpdatedAt: true },
  { table: 'finance_invoices', pk: ['id'], hasUpdatedAt: true },
  { table: 'followups', pk: ['id'], hasUpdatedAt: true },
  { table: 'game_adherence', pk: ['mission_id'], hasUpdatedAt: false },
  { table: 'game_attempts', pk: ['id'], hasUpdatedAt: false },
  { table: 'game_goals', pk: ['id'], hasUpdatedAt: false },
  { table: 'game_links', pk: ['jti'], hasUpdatedAt: false },
  { table: 'game_metrics', pk: ['id'], hasUpdatedAt: false },
  { table: 'game_missions', pk: ['id'], hasUpdatedAt: false },
  { table: 'game_packages', pk: ['id', 'version'], hasUpdatedAt: true },
  { table: 'game_prescriptions', pk: ['id'], hasUpdatedAt: true },
  { table: 'intervention_paths', pk: ['id'], hasUpdatedAt: true },
  { table: 'knowledge_items', pk: ['id'], hasUpdatedAt: true },
  { table: 'network_content', pk: ['id'], hasUpdatedAt: true },
  { table: 'notification_prefs', pk: ['student_id'], hasUpdatedAt: true },
  { table: 'ot_progress', pk: ['id'], hasUpdatedAt: false },
  { table: 'ot_skills', pk: ['id'], hasUpdatedAt: false },
  { table: 'pathway_probes', pk: ['id'], hasUpdatedAt: true },
  { table: 'pathway_sessions', pk: ['id'], hasUpdatedAt: true },
  { table: 'pathway_templates', pk: ['id'], hasUpdatedAt: true },
  { table: 'schools', pk: ['id'], hasUpdatedAt: false },
  { table: 'screening_entries', pk: ['id'], hasUpdatedAt: true },
  { table: 'staff', pk: ['id'], hasUpdatedAt: false },
  { table: 'staff_attendance', pk: ['id'], hasUpdatedAt: true },
  { table: 'student_education_history', pk: ['id'], hasUpdatedAt: false },
  { table: 'student_focus_links', pk: ['student_id', 'focus_key'], hasUpdatedAt: false },
  { table: 'student_tags', pk: ['student_id', 'tag_id'], hasUpdatedAt: false },
  { table: 'student_teachers', pk: ['id'], hasUpdatedAt: false },
  { table: 'students', pk: ['id'], hasUpdatedAt: false },
  { table: 'tags', pk: ['id'], hasUpdatedAt: false },
  { table: 'todos', pk: ['id'], hasUpdatedAt: true },
  { table: 'waitlist', pk: ['id'], hasUpdatedAt: true },
  { table: 'working_hours', pk: ['id'], hasUpdatedAt: true }
];

const SYNC_TABLE_MAP: ReadonlyMap<string, SyncTableMeta> = new Map(SYNC_TABLES.map((t) => [t.table, t]));

export function isSyncTable(table: string): boolean {
  return SYNC_TABLE_MAP.has(table);
}

export function syncTableMeta(table: string): SyncTableMeta | undefined {
  return SYNC_TABLE_MAP.get(table);
}

export function syncPkValueOfRow(row: Record<string, unknown>, pk: string[]): string {
  return pk.map((k) => (row[k] === null || row[k] === undefined ? '' : String(row[k]))).join('|');
}

export function syncPkValueSplit(value: string, pk: string[]): string[] {
  const parts = value.split('|');
  if (parts.length !== pk.length) return [];
  return parts;
}

export const SYNC_EPOCH = '{"rows":"1970-01-01T00:00:00.000Z","deleted":"1970-01-01T00:00:00.000Z"}';

export const EPOCH_STAMP = '1970-01-01T00:00:00.000Z';

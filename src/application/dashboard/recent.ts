import type { DbClient } from '@core/db';
import { tehranDayRange, tehranTodayYmd } from '@core/shared';
import type { MyAttention, MyMissingReportItem, MyPendingSurveyItem, MyPendingSurveys, MyRecentCase, MyRecentCaseKind } from './types';

const PER_ARM_LIMIT = 50;
const RECENT_CASES_MAX = 6;
const SURVEY_ITEMS_MAX = 5;

function isoOf(raw: string): string {
  if (raw.includes('T')) return raw;
  return `${raw.replace(' ', 'T')}Z`;
}

interface RecentRow {
  kind: string;
  student_id: string;
  display_name: string;
  last_at: string;
  brief: string;
}

const STUDENT_SCOPE_SQL = `st.active = 1
     AND (st.owner_staff_id = ? OR EXISTS (
       SELECT 1 FROM appointments sa
         JOIN appointment_students sas ON sas.appointment_id = sa.id
        WHERE sa.staff_id = ? AND sas.student_id = st.id
     ))`;

const RECENT_CASES_SQL = `
  SELECT * FROM (
    SELECT 'session' AS kind, st.id AS student_id,
           trim(st.first_name || ' ' || st.last_name) AS display_name,
           replace(a.start_at, ' ', 'T') AS last_at,
           CASE WHEN a.start_at >= ? THEN 'جلسه امروز — پیش‌رو' ELSE 'جلسه درمان' END AS brief
      FROM appointments a
      JOIN appointment_students asn ON asn.appointment_id = a.id
      JOIN students st ON st.id = asn.student_id
     WHERE a.staff_id = ? AND a.status <> 'cancelled' AND a.start_at <= ? AND st.active = 1
     ORDER BY a.start_at DESC LIMIT ${PER_ARM_LIMIT}
  )
  UNION ALL
  SELECT * FROM (
    SELECT CASE WHEN t.category = 'checklist' THEN 'survey' ELSE 'event' END AS kind,
           st.id AS student_id,
           trim(st.first_name || ' ' || st.last_name) AS display_name,
           replace(e.occurred_at, ' ', 'T') AS last_at,
           t.title AS brief
      FROM case_events e
      JOIN case_event_types t ON t.id = e.event_type_id
      JOIN students st ON st.id = e.student_id
     WHERE e.deleted_at IS NULL AND e.status <> 'cancelled' AND e.staff_id = ?
       AND ${STUDENT_SCOPE_SQL}
     ORDER BY replace(e.occurred_at, ' ', 'T') DESC LIMIT ${PER_ARM_LIMIT}
  )
  UNION ALL
  SELECT * FROM (
    SELECT 'plan' AS kind, st.id AS student_id,
           trim(st.first_name || ' ' || st.last_name) AS display_name,
           replace(ip.updated_at, ' ', 'T') AS last_at,
           'به‌روزرسانی طرح درمان' AS brief
      FROM intervention_paths ip
      JOIN students st ON st.id = ip.student_id
     WHERE ip.deleted_at IS NULL AND ip.created_by = ?
       AND ${STUDENT_SCOPE_SQL}
     ORDER BY replace(ip.updated_at, ' ', 'T') DESC LIMIT ${PER_ARM_LIMIT}
  )
  UNION ALL
  SELECT * FROM (
    SELECT 'plan' AS kind, st.id AS student_id,
           trim(st.first_name || ' ' || st.last_name) AS display_name,
           replace(ps.updated_at, ' ', 'T') AS last_at,
           'به‌روزرسانی جلسه طرح درمان' AS brief
      FROM pathway_sessions ps
      JOIN intervention_paths ip ON ip.id = ps.pathway_id AND ip.deleted_at IS NULL
      JOIN students st ON st.id = ip.student_id
     WHERE ps.created_by = ?
       AND ${STUDENT_SCOPE_SQL}
     ORDER BY replace(ps.updated_at, ' ', 'T') DESC LIMIT ${PER_ARM_LIMIT}
  )
  UNION ALL
  SELECT * FROM (
    SELECT 'exercise' AS kind, st.id AS student_id,
           trim(st.first_name || ' ' || st.last_name) AS display_name,
           replace(ea.created_at, ' ', 'T') AS last_at,
           'تمرین: ' || substr(ex.title, 1, 40) AS brief
      FROM exercise_assignments ea
      JOIN exercises ex ON ex.id = ea.exercise_id
      JOIN students st ON st.id = ea.student_id
     WHERE ea.assigned_by = ?
       AND ${STUDENT_SCOPE_SQL}
     ORDER BY replace(ea.created_at, ' ', 'T') DESC LIMIT ${PER_ARM_LIMIT}
  )
  ORDER BY last_at DESC`;

const SURVEY_SCOPE_SQL = `(e.staff_id = ? OR (${STUDENT_SCOPE_SQL}))`;

const PENDING_SURVEYS_COUNT_SQL = `
  SELECT COUNT(*) AS cnt
    FROM case_events e
    JOIN case_event_types t ON t.id = e.event_type_id
    JOIN students st ON st.id = e.student_id
   WHERE e.deleted_at IS NULL AND t.category = 'checklist'
     AND e.status = 'pending_family'
     AND ${SURVEY_SCOPE_SQL}`;

const MISSING_REPORT_ITEMS_MAX = 60;
/* «گزارش جلسه» = فرم رسمی روی خط زمانی (case_event با category='session')؛
   یادداشت آزاد جلسه دیگر معیار نیست — تک‌منبع حقیقت فرم گزارش جلسه است. */
const MISSING_REPORT_WHERE_SQL = `a.staff_id = ?
     AND a.status != 'cancelled'
     AND s.attendance IN ('present', 'late')
     AND NOT EXISTS (
       SELECT 1 FROM case_events ce
        JOIN case_event_types cet ON cet.id = ce.event_type_id
        WHERE ce.appointment_id = a.id AND ce.student_id = s.student_id
          AND ce.deleted_at IS NULL AND ce.status != 'cancelled' AND cet.category = 'session'
     )
     AND datetime(a.end_at) <= datetime(?)
     AND substr(a.start_at, 1, 10) BETWEEN ? AND ?`;

interface MissingReportRow {
  appointment_id: string;
  student_id: string;
  display_name: string;
  start_at: string;
  end_at: string;
  session_type: string | null;
}

const missingReportParams = (actorStaffId: string, fromYmd: string, toYmd: string): string[] => [
  actorStaffId,
  new Date().toISOString(),
  fromYmd,
  toYmd
];

export async function countMissingReports(db: DbClient, actorStaffId: string, fromYmd: string, toYmd: string): Promise<number> {
  const row = await db.queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt
       FROM appointment_students s
       JOIN appointments a ON a.id = s.appointment_id
      WHERE ${MISSING_REPORT_WHERE_SQL}`,
    missingReportParams(actorStaffId, fromYmd, toYmd)
  );
  return row?.cnt ?? 0;
}

export async function loadMyAttention(
  db: DbClient,
  actorStaffId: string,
  fromYmd: string,
  toYmd: string
): Promise<MyAttention> {
  const [missingReports, itemRows, surveyCount] = await Promise.all([
    countMissingReports(db, actorStaffId, fromYmd, toYmd),
    db.query<MissingReportRow>(
      `SELECT a.id AS appointment_id, s.student_id,
              trim(st.first_name || ' ' || st.last_name) AS display_name,
              a.start_at, a.end_at, a.session_type
         FROM appointment_students s
         JOIN appointments a ON a.id = s.appointment_id
         JOIN students st ON st.id = s.student_id
        WHERE ${MISSING_REPORT_WHERE_SQL}
        ORDER BY a.start_at
        LIMIT ${MISSING_REPORT_ITEMS_MAX}`,
      missingReportParams(actorStaffId, fromYmd, toYmd)
    ),
    db.query<{ cnt: number }>(PENDING_SURVEYS_COUNT_SQL, [actorStaffId, actorStaffId, actorStaffId])
  ]);
  return {
    missingReports,
    missingReportItems: itemRows.map((r) => ({
      appointmentId: r.appointment_id,
      studentId: r.student_id,
      displayName: r.display_name,
      startAt: isoOf(r.start_at),
      endAt: isoOf(r.end_at),
      sessionType: r.session_type as MyMissingReportItem['sessionType']
    })),
    pendingSurveys: surveyCount[0]?.cnt ?? 0
  };
}

const PENDING_SURVEYS_ITEMS_SQL = `
  SELECT e.id, e.student_id,
         trim(st.first_name || ' ' || st.last_name) AS display_name,
         t.key AS form_key, t.title AS form_name,
         e.sent_at, e.status, replace(e.updated_at, ' ', 'T') AS updated_iso,
         replace(COALESCE(e.sent_at, e.occurred_at), ' ', 'T') AS order_at
    FROM case_events e
    JOIN case_event_types t ON t.id = e.event_type_id
    JOIN students st ON st.id = e.student_id
   WHERE e.deleted_at IS NULL AND t.category = 'checklist'
     AND e.status IN ('pending_family', 'completed')
     AND ${SURVEY_SCOPE_SQL}
   ORDER BY order_at DESC
   LIMIT ${SURVEY_ITEMS_MAX}`;

interface SurveyRow {
  student_id: string;
  display_name: string;
  form_key: string;
  form_name: string;
  sent_at: string | null;
  status: string;
  updated_iso: string;
}

function recentCasesOf(rows: RecentRow[]): MyRecentCase[] {
  const seen = new Set<string>();
  const out: MyRecentCase[] = [];
  for (const r of rows) {
    if (seen.has(r.student_id)) continue;
    seen.add(r.student_id);
    out.push({
      studentId: r.student_id,
      displayName: r.display_name,
      lastAt: isoOf(r.last_at),
      kind: r.kind as MyRecentCaseKind,
      brief: r.brief
    });
    if (out.length >= RECENT_CASES_MAX) break;
  }
  return out;
}

function surveyItemOf(r: SurveyRow): MyPendingSurveyItem {
  const completed = r.status === 'completed';
  return {
    studentId: r.student_id,
    displayName: r.display_name,
    formKey: r.form_key,
    formName: r.form_name,
    sentAt: r.sent_at ? isoOf(r.sent_at) : null,
    status: completed ? 'completed' : 'pending',
    completedAt: completed ? isoOf(r.updated_iso) : null
  };
}

export interface MyActivityPayload {
  recentCases: MyRecentCase[];
  pendingSurveys: MyPendingSurveys;
}

export async function loadMyActivity(db: DbClient, actorStaffId: string): Promise<MyActivityPayload> {
  const today = tehranDayRange(tehranTodayYmd());
  const nowIso = new Date().toISOString();
  const recentRows = db.query<RecentRow>(RECENT_CASES_SQL, [
    nowIso, actorStaffId, today.end,
    actorStaffId, actorStaffId, actorStaffId,
    actorStaffId, actorStaffId, actorStaffId,
    actorStaffId, actorStaffId, actorStaffId,
    actorStaffId, actorStaffId, actorStaffId
  ]);
  const countRows = db.query<{ cnt: number }>(PENDING_SURVEYS_COUNT_SQL, [actorStaffId, actorStaffId, actorStaffId]);
  const itemRows = db.query<SurveyRow>(PENDING_SURVEYS_ITEMS_SQL, [actorStaffId, actorStaffId, actorStaffId]);
  const [recent, count, items] = await Promise.all([recentRows, countRows, itemRows]);
  return {
    recentCases: recentCasesOf(recent),
    pendingSurveys: {
      count: count[0]?.cnt ?? 0,
      items: items.map(surveyItemOf)
    }
  };
}

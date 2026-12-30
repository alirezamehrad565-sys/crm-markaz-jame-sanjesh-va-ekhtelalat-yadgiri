-- 0166 — هویت پرکننده، نسخه ابزار و سن/پایه زمان رویداد روی رویدادهای پرونده
-- تا امروز گزارش‌های شواهد نمی‌دانستند چه کسی فرم را پر کرده، با کدام نسخه ابزار و در چه سن/پایه‌ای؛ پنج ستون افزودنی نال‌پذیر + پرکردن گذشته فقط از شواهد قطعی:
-- نقش «خانواده» فقط از مخاطب فرم خانواده‌پرکن می‌آید (حدس زده نمی‌شود)؛ ابزارهای ثبت درمانگر با مخاطب پیش‌فرض family درمانگر می‌مانند.
ALTER TABLE case_events ADD COLUMN informant_id TEXT;
ALTER TABLE case_events ADD COLUMN informant_role TEXT;
ALTER TABLE case_events ADD COLUMN tool_version TEXT;
ALTER TABLE case_events ADD COLUMN age_at_event_months INTEGER;
ALTER TABLE case_events ADD COLUMN grade_at_event TEXT;

UPDATE case_events
   SET informant_id = COALESCE(filled_by_chat_id, staff_id)
 WHERE informant_id IS NULL;

UPDATE case_events AS e
   SET informant_role = (
         SELECT CASE
                  WHEN t.family_fillable = 1 AND t.audience = 'family' THEN 'parent'
                  WHEN t.family_fillable = 1 AND t.audience = 'teacher' THEN 'teacher'
                  WHEN e.payload IS NOT NULL AND json_valid(e.payload)
                       AND (length(trim(COALESCE(json_extract(e.payload, '$.teacher_binding.name'), ''))) >= 2
                         OR length(trim(COALESCE(json_extract(e.payload, '$.teacher_name.value'), ''))) >= 2) THEN 'teacher'
                  WHEN e.staff_id IS NOT NULL THEN 'clinician'
                  ELSE NULL
                END
           FROM case_event_types t
          WHERE t.id = e.event_type_id)
 WHERE informant_role IS NULL;

UPDATE case_events AS e
   SET tool_version = (
         SELECT CASE
                  WHEN t.key GLOB '*-v[0-9]' THEN 'v' || substr(t.key, -1)
                  WHEN t.key GLOB '*-v[0-9][0-9]' THEN 'v' || substr(t.key, -2)
                  WHEN t.key GLOB '*-v[0-9][0-9][0-9]' THEN 'v' || substr(t.key, -3)
                  ELSE NULL
                END
           FROM case_event_types t
          WHERE t.id = e.event_type_id)
 WHERE tool_version IS NULL;

UPDATE case_events AS e
   SET age_at_event_months = (
         SELECT CAST((julianday(e.occurred_at) - julianday(s.birth_date)) / 30.4375 AS INTEGER)
           FROM students s
          WHERE s.id = e.student_id
            AND date(s.birth_date) IS NOT NULL
            AND date(e.occurred_at) IS NOT NULL)
 WHERE age_at_event_months IS NULL;

UPDATE case_events AS e
   SET grade_at_event = (
         SELECT NULLIF(trim(s.grade), '')
           FROM students s
          WHERE s.id = e.student_id)
 WHERE grade_at_event IS NULL;

import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTestApp, asRole, createStudent, ALI_ID, Api } from '../../test/harness';
import { ageAtEventMonthsOf } from '../../domain/case-events/pure';

interface InformantEvent {
  id: string;
  status: string;
  typeKey: string;
  typeAudience: string;
  staffId: string | null;
  filledByChatId: string | null;
  informantId: string | null;
  informantRole: string | null;
  toolVersion: string | null;
  ageAtEventMonths: number | null;
  gradeAtEvent: string | null;
  payload: Record<string, unknown> | null;
}

interface TypeRow {
  id: string;
  key: string;
}

interface BackfillRow {
  informant_id: string | null;
  informant_role: string | null;
  tool_version: string | null;
  age_at_event_months: number | null;
  grade_at_event: string | null;
}

const MIGRATION_0166 = join(__dirname, '../../../migrations/0166_case_events_informant.sql');
const BIRTH = '2015-05-10';
const DAY_MS = 86_400_000;

const dataOf = <T>(res: { status: number; body: unknown }): T => (res.body as { data: T }).data;

async function makeType(api: Api, audience: 'family' | 'teacher' | 'both', title: string): Promise<TypeRow> {
  const res = await api.post('/api/case-events/types', {
    title,
    category: 'checklist',
    familyFillable: true,
    audience,
    fields: [
      { key: 'q1', label: 'آیتم یک', type: 'scale', scaleMax: 3 },
      { key: 'q2', label: 'آیتم دو', type: 'scale', scaleMax: 3 }
    ],
    bands: [{ max: 4, label: 'روی خط' }, { max: 6, label: 'قابل توجه' }]
  });
  expect(res.status).toBe(201);
  return dataOf<TypeRow>(res);
}

function expectAgeAroundNow(age: number | null): void {
  const lo = ageAtEventMonthsOf(BIRTH, new Date(Date.now() - DAY_MS).toISOString());
  const hi = ageAtEventMonthsOf(BIRTH, new Date(Date.now() + DAY_MS).toISOString());
  expect(age).not.toBeNull();
  expect(age!).toBeGreaterThanOrEqual(lo! - 1);
  expect(age!).toBeLessThanOrEqual(hi! + 1);
}

describe('هویت پرکننده روی رویدادهای پرونده — مسیر نوشتن و خواندن (۰۱۶۶)', () => {
  let A: ReturnType<typeof createTestApp>;
  let therapist: Api;
  let studentId = '';
  let probeEventId = '';
  let teacherEventId = '';
  let familyEventId = '';
  let bothEventId = '';

  beforeAll(async () => {
    A = createTestApp();
    therapist = await asRole(A, 'therapist');
    const s = await createStudent(therapist, { birth_date: BIRTH, grade: 'سوم', first_name: 'بردیا', last_name: 'شمسی' });
    studentId = s.id;
  });

  it('(الف) رویداد مخاطب معلم با اتصال معلم → informantRole = teacher و شناسه ثبت‌کننده', async () => {
    const type = await makeType(therapist, 'teacher', 'بازخورد کلاسی — فرم معلم');
    const res = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: type.id, values: {} });
    expect(res.status).toBe(201);
    const ev = dataOf<InformantEvent>(res);
    teacherEventId = ev.id;
    expect(ev.status).toBe('pending_family');
    expect(ev.typeKey).toBe(type.key);
    expect(ev.informantRole).toBe('teacher');
    expect(ev.informantId).toBe(ALI_ID);
    expect(ev.toolVersion).toBeNull();
    expect(ev.gradeAtEvent).toBe('سوم');
    expectAgeAroundNow(ev.ageAtEventMonths);

    const link = await therapist.post(`/api/case-events/${ev.id}/teacher-link`, { teacher_name: 'مریم احمدی', teacher_id: 'tch-9' });
    expect(link.status).toBe(200);
    expect((link.body as { data: { link: string } }).data.link).toContain(`/public/case-events/${ev.id}/fill?token=`);

    const detail = dataOf<InformantEvent>(await therapist.get(`/api/case-events/${ev.id}`));
    expect((detail.payload as { teacher_binding?: unknown } | null)?.teacher_binding).toEqual({ name: 'مریم احمدی', teacherId: 'tch-9' });
    expect(detail.informantRole).toBe('teacher');
    expect(detail.informantId).toBe(ALI_ID);
  });

  it('(ب) جریان پر شدن توسط خانواده (pending_family → وب‌فرم عمومی) → parent و نشان وب', async () => {
    const type = await makeType(therapist, 'family', 'پایش خانه — فرم خانواده');
    const res = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: type.id, values: {} });
    expect(res.status).toBe(201);
    const ev = dataOf<InformantEvent>(res);
    familyEventId = ev.id;
    expect(ev.informantRole).toBe('parent');
    expect(ev.informantId).toBe(ALI_ID);

    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(ev.id) as { fill_token: string }).fill_token;
    const fill = await A.app.request(
      `/public/case-events/${ev.id}/fill`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, answers: { q1: 1, q2: 2 } }) },
      A.env as never
    );
    expect(fill.status).toBe(200);

    const filled = dataOf<InformantEvent>(await therapist.get(`/api/case-events/${ev.id}`));
    expect(filled.status).toBe('completed');
    expect(filled.informantRole).toBe('parent');
    expect(filled.informantId).toMatch(/^web:/);
    expect(filled.informantId).toBe(filled.filledByChatId);
    expect(filled.staffId).toBe(ALI_ID);
    expect(filled.gradeAtEvent).toBe('سوم');
    expectAgeAroundNow(filled.ageAtEventMonths);
    expect(filled.toolVersion).toBeNull();
  });

  it('(ب۲) مخاطب both: ثبت درمانگر → clinician؛ اتصال معلم → teacher؛ پر شدن وب → teacher با نشان وب', async () => {
    const type = await makeType(therapist, 'both', 'هم‌گرایی خانه و مدرسه');
    const res = await therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: type.id, values: {} });
    expect(res.status).toBe(201);
    const ev = dataOf<InformantEvent>(res);
    bothEventId = ev.id;
    expect(ev.informantRole).toBe('clinician');

    const link = await therapist.post(`/api/case-events/${ev.id}/teacher-link`, { teacher_name: 'کارنامه معلم' });
    expect(link.status).toBe(200);
    const bound = dataOf<InformantEvent>(await therapist.get(`/api/case-events/${ev.id}`));
    expect(bound.informantRole).toBe('teacher');

    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(ev.id) as { fill_token: string }).fill_token;
    const fill = await A.app.request(
      `/public/case-events/${ev.id}/fill`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, answers: { q1: 3, q2: 0 } }) },
      A.env as never
    );
    expect(fill.status).toBe(200);
    const filled = dataOf<InformantEvent>(await therapist.get(`/api/case-events/${ev.id}`));
    expect(filled.status).toBe('completed');
    expect(filled.informantRole).toBe('teacher');
    expect(filled.informantId).toMatch(/^web:/);
    expect((filled.payload as { teacher_name?: { value: string } } | null)?.teacher_name?.value).toBe('کارنامه معلم');
  });

  it('(ج) رویداد پروب (ثبت درمانگر، مخاطب پیش‌فرض family) → clinician با نسخه ابزار v1', async () => {
    const res = await therapist.post(`/api/students/${studentId}/case-events/probe`, {
      area: 'read', values: { text_grade: 'سوم', wcpm: 100, pseudo_correct: 15 }
    });
    expect(res.status).toBe(201);
    const ev = dataOf<InformantEvent>(res);
    probeEventId = ev.id;
    expect(ev.typeKey).toBe('ce-probe-read-v1');
    expect(ev.typeAudience).toBe('family');
    expect(ev.informantRole).toBe('clinician');
    expect(ev.informantId).toBe(ALI_ID);
    expect(ev.staffId).toBe(ALI_ID);
    expect(ev.toolVersion).toBe('v1');
    expect(ev.gradeAtEvent).toBe('سوم');
    expectAgeAroundNow(ev.ageAtEventMonths);

    const row = A.sql.prepare(`SELECT informant_id, informant_role, tool_version, age_at_event_months, grade_at_event FROM case_events WHERE id = ?`)
      .get(ev.id) as unknown as BackfillRow;
    expect(row).toEqual({ informant_id: ALI_ID, informant_role: 'clinician', tool_version: 'v1', age_at_event_months: ev.ageAtEventMonths, grade_at_event: 'سوم' });
  });

  it('(د) پنج ستون در فهرست و جزئیات API با نام‌های camelCase دیده می‌شوند', async () => {
    const KEYS = ['informantId', 'informantRole', 'toolVersion', 'ageAtEventMonths', 'gradeAtEvent'];
    const list = await therapist.get(`/api/students/${studentId}/case-events?limit=50`);
    expect(list.status).toBe(200);
    const items = (list.body as { data: InformantEvent[] }).data;
    const ids = items.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining([teacherEventId, familyEventId, bothEventId, probeEventId]));
    for (const e of items) {
      for (const k of KEYS) expect(Object.keys(e)).toContain(k);
    }
    const byId = Object.fromEntries(items.map((e) => [e.id, e]));
    expect(byId[teacherEventId]).toMatchObject({ informantRole: 'teacher', informantId: ALI_ID });
    expect(byId[familyEventId]).toMatchObject({ informantRole: 'parent', gradeAtEvent: 'سوم' });
    expect(byId[familyEventId].informantId).toMatch(/^web:/);
    expect(byId[bothEventId]).toMatchObject({ informantRole: 'teacher' });
    expect(byId[probeEventId]).toMatchObject({ informantRole: 'clinician', toolVersion: 'v1' });

    const detail = dataOf<InformantEvent>(await therapist.get(`/api/case-events/${probeEventId}`));
    expect(detail).toMatchObject({ informantRole: 'clinician', informantId: ALI_ID, toolVersion: 'v1', gradeAtEvent: 'سوم' });
    expectAgeAroundNow(detail.ageAtEventMonths);
  });
});

describe('backfill مایگریشن ۰۱۶۶ — اجرای UPDATEهای فایل روی ردیف‌های کهن با ستون‌های تهی', () => {
  let A: ReturnType<typeof createTestApp>;
  let therapist: Api;
  let validStudent = '';
  let noBirthStudent = '';
  let badBirthStudent = '';

  const typeIdOf = (key: string): string => {
    const row = A.sql.prepare(`SELECT id FROM case_event_types WHERE key = ? AND deleted_at IS NULL`).get(key) as { id: string } | undefined;
    if (!row) throw new Error(`type ${key} missing`);
    return row.id;
  };

  const insertLegacyEvent = (row: { id: string; typeKey: string; studentId: string; staffId: string | null; payload?: string | null; filledBy?: string | null; occurredAt?: string }): void => {
    A.sql.prepare(
      `INSERT INTO case_events (id, event_type_id, student_id, staff_id, occurred_at, status, payload, created_by, filled_by_chat_id)
       VALUES (?, ?, ?, ?, ?, 'completed', ?, 'seed-test', ?)`
    ).run(row.id, typeIdOf(row.typeKey), row.studentId, row.staffId, row.occurredAt ?? '2026-10-02T07:00:00.000Z', row.payload ?? null, row.filledBy ?? null);
  };

  const rowOf = (id: string): BackfillRow =>
    A.sql.prepare(`SELECT informant_id, informant_role, tool_version, age_at_event_months, grade_at_event FROM case_events WHERE id = ?`).get(id) as unknown as BackfillRow;

  const runBackfill = (): void => {
    const stmts = readFileSync(MIGRATION_0166, 'utf8')
      .split('\n')
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n')
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('UPDATE'));
    expect(stmts.length).toBeGreaterThanOrEqual(5);
    for (const s of stmts) A.sql.exec(s);
  };

  beforeAll(async () => {
    A = createTestApp();
    therapist = await asRole(A, 'therapist');
    validStudent = (await createStudent(therapist, { birth_date: BIRTH, grade: 'چهارم' })).id;
    A.sql.prepare(`INSERT INTO students (id, national_id, first_name, last_name, birth_date, gender, grade) VALUES ('bf-stu-nobirth', '0098765431', 'بی', 'تاریخ', NULL, 'male', NULL)`).run();
    A.sql.prepare(`INSERT INTO students (id, national_id, first_name, last_name, birth_date, gender, grade) VALUES ('bf-stu-badbirth', '0098765432', 'بد', 'تاریخ', 'نامشخص', 'female', '  ')`).run();
    noBirthStudent = 'bf-stu-nobirth';
    badBirthStudent = 'bf-stu-badbirth';
    A.sql.prepare(
      `INSERT INTO case_event_types (id, key, title, category, family_fillable, fields, bands, audience, active, created_by)
       VALUES ('bf-type-v12', 'ce-bf-tool-v12', 'ابزار آزمون دوسطحی', 'session', 0, '[{"key":"a","label":"الف","type":"number"}]', NULL, 'staff', 1, 'seed-test')`
    ).run();
  });

  it('سربرگ فایل مطابق قرارداد است', () => {
    const first = readFileSync(MIGRATION_0166, 'utf8').split('\n')[0];
    expect(first).toBe('-- 0166 — هویت پرکننده، نسخه ابزار و سن/پایه زمان رویداد روی رویدادهای پرونده');
  });

  it('UPDATEهای idempotent نقش‌ها را فقط از شواهد قطعی پر می‌کنند (خانواده هرگز حدس زده نمی‌شود)', () => {
    insertLegacyEvent({ id: 'bf-family', typeKey: 'ce-sdq-p-v1', studentId: validStudent, staffId: ALI_ID });
    insertLegacyEvent({ id: 'bf-family-filled', typeKey: 'ce-sdq-p-v1', studentId: validStudent, staffId: null, filledBy: 'chat-5', payload: '{"i01":{"value":"0","label":"x"}}' });
    insertLegacyEvent({ id: 'bf-probe', typeKey: 'ce-probe-read-v1', studentId: validStudent, staffId: ALI_ID, payload: '{"wcpm":{"value":"۹۰","label":"x"}}' });
    insertLegacyEvent({ id: 'bf-both-teacher', typeKey: 'ce-sld-read-v1', studentId: validStudent, staffId: null, payload: JSON.stringify({ q1: { value: '1', label: 'x' }, teacher_binding: { name: 'مریم احمدی', teacherId: 't-2' } }) });
    insertLegacyEvent({ id: 'bf-both-teachername', typeKey: 'ce-sld-read-v1', studentId: validStudent, staffId: null, filledBy: 'web:1', payload: JSON.stringify({ q1: { value: '1', label: 'x' }, teacher_name: { value: 'مریم احمدی', label: 'پاسخ معلم' } }) });
    insertLegacyEvent({ id: 'bf-both-none', typeKey: 'ce-sld-read-v1', studentId: validStudent, staffId: null, payload: '{"q1":{"value":"1","label":"x"}}' });
    insertLegacyEvent({ id: 'bf-both-staff', typeKey: 'ce-sld-read-v1', studentId: validStudent, staffId: ALI_ID, payload: null });
    insertLegacyEvent({ id: 'bf-badjson', typeKey: 'ce-sld-read-v1', studentId: validStudent, staffId: ALI_ID, payload: '{not json' });
    insertLegacyEvent({ id: 'bf-teacher-audience', typeKey: 'ce-sdq-t-v1', studentId: validStudent, staffId: ALI_ID, payload: null });
    insertLegacyEvent({ id: 'bf-legacy-key', typeKey: 'anamnesis', studentId: validStudent, staffId: null, filledBy: 'chat-7', payload: null });
    insertLegacyEvent({ id: 'bf-v12', typeKey: 'ce-bf-tool-v12', studentId: validStudent, staffId: ALI_ID, payload: null });
    insertLegacyEvent({ id: 'bf-nobirth', typeKey: 'ce-probe-read-v1', studentId: noBirthStudent, staffId: ALI_ID, payload: null });
    insertLegacyEvent({ id: 'bf-badbirth', typeKey: 'ce-probe-read-v1', studentId: badBirthStudent, staffId: ALI_ID, payload: null, occurredAt: 'bad-date' });
    insertLegacyEvent({ id: 'bf-bad-occurred', typeKey: 'ce-probe-read-v1', studentId: validStudent, staffId: ALI_ID, payload: null, occurredAt: 'bad-date' });
    A.sql.prepare(
      `INSERT INTO case_events (id, event_type_id, student_id, staff_id, occurred_at, status, created_by, informant_role, informant_id)
       VALUES ('bf-preset', ?, ?, ?, '2026-10-02T07:00:00.000Z', 'completed', 'seed-test', 'clinician', 'keep-me')`
    ).run(typeIdOf('ce-sdq-p-v1'), validStudent, ALI_ID);

    expect(rowOf('bf-family').informant_role).toBeNull();

    runBackfill();
    const first = Object.fromEntries(['bf-family', 'bf-probe', 'bf-both-none'].map((id) => [id, rowOf(id)]));
    runBackfill();
    for (const id of Object.keys(first)) expect(rowOf(id)).toEqual(first[id]);

    expect(rowOf('bf-family')).toEqual({ informant_id: ALI_ID, informant_role: 'parent', tool_version: 'v1', age_at_event_months: 136, grade_at_event: 'چهارم' });
    expect(rowOf('bf-family-filled')).toMatchObject({ informant_id: 'chat-5', informant_role: 'parent', tool_version: 'v1' });
    expect(rowOf('bf-probe')).toMatchObject({ informant_id: ALI_ID, informant_role: 'clinician', tool_version: 'v1', age_at_event_months: 136, grade_at_event: 'چهارم' });
    expect(rowOf('bf-both-teacher')).toMatchObject({ informant_id: null, informant_role: 'teacher', tool_version: 'v1' });
    expect(rowOf('bf-both-teachername')).toMatchObject({ informant_id: 'web:1', informant_role: 'teacher' });
    expect(rowOf('bf-both-none')).toEqual({ informant_id: null, informant_role: null, tool_version: 'v1', age_at_event_months: 136, grade_at_event: 'چهارم' });
    expect(rowOf('bf-both-staff')).toMatchObject({ informant_id: ALI_ID, informant_role: 'clinician' });
    expect(rowOf('bf-badjson')).toMatchObject({ informant_id: ALI_ID, informant_role: 'clinician' });
    expect(rowOf('bf-teacher-audience')).toMatchObject({ informant_id: ALI_ID, informant_role: 'teacher' });
    expect(rowOf('bf-legacy-key')).toEqual({ informant_id: 'chat-7', informant_role: null, tool_version: null, age_at_event_months: 136, grade_at_event: 'چهارم' });
    expect(rowOf('bf-v12')).toMatchObject({ informant_id: ALI_ID, informant_role: 'clinician', tool_version: 'v12' });
    expect(rowOf('bf-nobirth')).toMatchObject({ age_at_event_months: null, grade_at_event: null, informant_role: 'clinician' });
    expect(rowOf('bf-badbirth')).toMatchObject({ age_at_event_months: null, grade_at_event: null });
    expect(rowOf('bf-bad-occurred')).toMatchObject({ age_at_event_months: null, grade_at_event: 'چهارم' });
    expect(rowOf('bf-preset')).toMatchObject({ informant_role: 'clinician', informant_id: 'keep-me' });
    expect(rowOf('bf-preset').tool_version).toBe('v1');
  });
});

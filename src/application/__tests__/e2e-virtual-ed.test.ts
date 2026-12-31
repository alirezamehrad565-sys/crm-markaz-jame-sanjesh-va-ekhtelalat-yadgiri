import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent, apptBody, ALI_ID, MARYAM_ID } from '../../test/harness';

/* ۱.۳۰.۲۱ — آموزش مجازی سرتاسر: نوع نوبت مجازی، PATCH حالت، کپی هفته،
   پیوند بستهٔ تمرین به جلسه و آمار /api/my/virtual-stats */

let manager: Api;
let therapist: Api;

beforeAll(async () => {
  const A = createTestApp();
  manager = await asRole(A, 'manager');
  therapist = await asRole(A, 'therapist');
});

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function virtualApptBody(staffId: string, startIso: string, studentIds: string[], extra: Record<string, unknown> = {}) {
  return { ...apptBody(staffId, startIso, 45, studentIds), delivery_mode: 'virtual', ...extra };
}

describe('نوبت آموزش مجازی — ساخت و خواندن', () => {
  it('ساخت نوبت مجازی توسط مدیر → خواندن دوباره deliveryMode=virtual؛ نوبت بدون فیلد → in_person', async () => {
    const st = await createStudent(manager);
    const created = dataOf<{ id: string; deliveryMode?: string }>(
      await manager.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-03T06:00:00.000Z', [st.id]))
    );
    expect(created.deliveryMode).toBe('virtual');

    const back = dataOf<{ deliveryMode?: string }>(await manager.get(`/api/appointments?id=${created.id}`));
    expect(back.deliveryMode).toBe('virtual');

    const plain = dataOf<{ id: string; deliveryMode?: string }>(
      await manager.post('/api/appointments', apptBody(ALI_ID, '2026-10-05T06:00:00.000Z', 45, [st.id]))
    );
    expect(plain.deliveryMode).toBe('in_person');
  });

  it('درمانگر خودش نوبت مجازی می‌سازد — مقدار نامعتبر delivery_mode رد می‌شود (400)', async () => {
    const st = await createStudent(manager);
    const ok = await manager.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-06T06:00:00.000Z', [st.id]));
    expect(ok.status).toBe(201);
    const bad = await manager.post('/api/appointments', {
      ...apptBody(ALI_ID, '2026-10-07T06:00:00.000Z', 45, [st.id]),
      delivery_mode: 'teleport'
    });
    expect(bad.status).toBe(400);
  });

  it('PATCH حالت برگزاری — مجازی↔حضوری با version', async () => {
    const st = await createStudent(manager);
    const appt = dataOf<{ id: string; version: number; deliveryMode?: string }>(
      await manager.post('/api/appointments', apptBody(ALI_ID, '2026-10-08T06:00:00.000Z', 45, [st.id]))
    );
    const patched = await manager.patch(`/api/appointments/${appt.id}`, { delivery_mode: 'virtual', version: appt.version });
    expect(patched.status).toBe(200);
    expect(dataOf<{ deliveryMode?: string }>(patched).deliveryMode).toBe('virtual');

    const again = await manager.patch(`/api/appointments/${appt.id}`, { delivery_mode: 'in_person', version: (dataOf<{ version: number }>(patched)).version });
    expect(dataOf<{ deliveryMode?: string }>(again).deliveryMode).toBe('in_person');
  });

  it('کپی هفته: delivery_mode نوبت مبدأ به هفتهٔ هدف منتقل می‌شود', async () => {
    const st = await createStudent(manager);
    await manager.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-05T06:00:00.000Z', [st.id]));
    const copy = await manager.post('/api/appointments/copy-week', {
      source_week_start: '2026-10-03',
      target_week_start: '2026-10-17',
      staff_id: ALI_ID,
      dry_run: false
    });
    expect(copy.status).toBe(200);
    const target = dataOf<{ deliveryMode?: string; startAt: string }[]>(
      await manager.get(`/api/appointments?from=2026-10-17T00:00:00.000Z&to=2026-10-23T23:59:59.999Z&staff_id=${ALI_ID}`)
    );
    expect(target.length).toBeGreaterThan(0);
    expect(target.some((a) => a.deliveryMode === 'virtual')).toBe(true);
  });
});

describe('پیوند بستهٔ تمرین به جلسهٔ مجازی + آمار', () => {
  it('ارسال تکلیف با appointment_id → حلقهٔ آمار virtualSends پر می‌شود', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    const ex = dataOf<{ id: string }>(
      await mgr.post('/api/exercises', { title: 'درسنامه روز مجازی — روخوانی', description: 'برای روز تعطیلی حضوری — با ربات بله ارسال می‌شود.', format: 'homework', published: true })
    );
    A.sql
      .prepare(
        `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by, created_at, updated_at)
         VALUES ('bb000000-7900-4000-8000-0000000000c7', 'M79CODEC7', ?, '9187', 'linked', 'seed', datetime('now'), datetime('now'))`
      )
      .run(st.id);
    const appt = dataOf<{ id: string; deliveryMode?: string }>(
      await mgr.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-11T06:00:00.000Z', [st.id]))
    );
    const batch = dataOf<{ id: string; appointmentId?: string | null }>(
      await mgr.post(`/api/students/${st.id}/exercises/batches`, { exercise_ids: [ex.id], appointment_id: appt.id })
    );
    expect(batch.appointmentId).toBe(appt.id);
    const sent = await mgr.post(`/api/exercises/batches/${batch.id}/send`, {});
    expect(sent.status).toBe(200);
    const sentBody = dataOf<{ sent: number }>(sent);
    expect(sentBody.sent).toBeGreaterThanOrEqual(1);

    const stats = dataOf<{
      from: string;
      to: string;
      staffId: string;
      totals: { virtualSessions: number; virtualStudents: number; virtualSends: number; inPersonSessions: number; totalSessions: number };
      sessions: { id: string; sends: number; students: string[] }[];
    }>(await mgr.get(`/api/my/virtual-stats?from=2026-10-01&to=2026-10-30&staff_id=${ALI_ID}`));
    expect(stats.totals.virtualSessions).toBeGreaterThanOrEqual(1);
    expect(stats.totals.inPersonSessions).toBeGreaterThanOrEqual(0);
    expect(stats.totals.virtualSends).toBeGreaterThanOrEqual(1);
    const row = stats.sessions.find((s) => s.id === appt.id);
    expect(row?.sends).toBe(1);
    expect(row?.students.length).toBe(1);
  });

  it('درمانگر فقط آمار خودش — staff_id همکار ۴۰۳؛ خودش ۲۰۰', async () => {
    const st = await createStudent(manager);
    await manager.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-12T06:00:00.000Z', [st.id]));
    const mine = await therapist.get('/api/my/virtual-stats?from=2026-10-01&to=2026-10-30');
    expect(mine.status).toBe(200);
    expect(dataOf<{ staffId: string }>(mine).staffId).toBe(ALI_ID);

    const foreign = await therapist.get(`/api/my/virtual-stats?from=2026-10-01&to=2026-10-30&staff_id=${MARYAM_ID}`);
    expect(foreign.status).toBe(403);
  });

  it('درمانگر نمی‌تواند تکلیف نوبت همکار دیگر را ثبت کند — ۴۰۳', async () => {
    const st = await createStudent(manager);
    const appt = dataOf<{ id: string }>(
      await manager.post('/api/appointments', virtualApptBody(MARYAM_ID, '2026-10-13T06:00:00.000Z', [st.id]))
    );
    const ex = dataOf<{ id: string }>(
      await manager.post('/api/exercises', { title: 'تکلیف نوبت دیگران', description: 'برای آزمون مالکیت پیوند نوبت.', format: 'homework', published: true })
    );
    const res = await therapist.post(`/api/students/${st.id}/exercises/batches`, { exercise_ids: [ex.id], appointment_id: appt.id });
    expect(res.status).toBe(403);
  });

  it('دانش‌آموزی که در نوبت نیست نمی‌تواند به آن پیوند بخورد — ۴۰۰', async () => {
    const stA = await createStudent(manager);
    const stB = await createStudent(manager);
    const appt = dataOf<{ id: string }>(
      await manager.post('/api/appointments', virtualApptBody(ALI_ID, '2026-10-14T06:00:00.000Z', [stA.id]))
    );
    const ex = dataOf<{ id: string }>(
      await manager.post('/api/exercises', { title: 'درسنامه نوبت ناهم‌خوان', description: 'دانش‌آموز بیرون نوبت.', format: 'homework', published: true })
    );
    const bad = await manager.post(`/api/students/${stB.id}/exercises/batches`, { exercise_ids: [ex.id], appointment_id: appt.id });
    expect(bad.status).toBe(400);
    const ghost = await manager.post(`/api/students/${stA.id}/exercises/batches`, { exercise_ids: [ex.id], appointment_id: '00000000-0000-4000-8000-0000000000ff' });
    expect(ghost.status).toBe(400);
  });
});

import { describe, expect, it } from 'vitest';
import { MockD1 } from '../test/mock-d1';
import { createTestDb, silentLogger } from '../test/harness';
import { createDb } from '@core/db';
import { createNotifyService } from '@core/notify';
import { selectStaffChatsMany } from '@core/notify/repository';

const T0 = '2026-10-11T10:00:00.000Z'; // «الان» آزمون
const HORIZON_TO = '2026-10-12T10:00:00.000Z'; // افق ۲۴ساعته
const NUDGE_FROM = '2026-10-04T20:30:00.000Z';
const NUDGE_TO = '2026-10-11T20:29:59.999Z';

function makeDb() {
  const db = createDb(new MockD1(createTestDb(false)) as never);
  const svc = createNotifyService({ db, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
  return { db, svc };
}

async function seedStaffAndAppointment(
  db: ReturnType<typeof createDb>,
  input: { appointmentId: string; startAt: string; endAt: string; status?: string; attendance?: string }
): Promise<void> {
  await db.execute(`INSERT INTO staff (id, email, full_name, role, active) VALUES ('st1', 'st1@test.local', 'درمانگر آزمون', 'therapist', 1)`);
  await db.execute(`INSERT INTO students (id, national_id, first_name, last_name, active) VALUES ('stu1', '1000000001', 'دانش', 'آزمون', 1)`);
  await db.execute(
    `INSERT INTO appointments (id, staff_id, start_at, end_at, status, created_by)
     VALUES (?, 'st1', ?, ?, ?, 'st1')`,
    [input.appointmentId, input.startAt, input.endAt, input.status ?? 'scheduled']
  );
  await db.execute(
    `INSERT INTO appointment_students (appointment_id, student_id, attendance) VALUES (?, 'stu1', ?)`,
    [input.appointmentId, input.attendance ?? 'pending']
  );
}

async function work(db: ReturnType<typeof createDb>): Promise<boolean> {
  const svc = createNotifyService({ db, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
  return svc.hasPendingWork({ nowIso: T0, horizonTo: HORIZON_TO, nudgeFrom: NUDGE_FROM, nudgeTo: NUDGE_TO });
}

describe('hasPendingWork — گارد سبک چرخهٔ ۱۵دقیقه‌ای', () => {
  it('دیتابیس خالی → هیچ کاری نیست (یک خواندن به‌جای چرخهٔ کامل)', async () => {
    const { db } = makeDb();
    expect(await work(db)).toBe(false);
  });

  it('نوبت فردا در افق یادآور بدون ردیف یادآور → کار هست', async () => {
    const { db } = makeDb();
    await seedStaffAndAppointment(db, { appointmentId: 'a1', startAt: '2026-10-12T05:00:00.000Z', endAt: '2026-10-12T06:00:00.000Z' });
    expect(await work(db)).toBe(true);
  });

  it('نوبت در افق که یادآورش (reminder:نوبت:دانش‌آموز) ثبت شده و پنجرهٔ نادج هم راکد → کاری نیست', async () => {
    const { db } = makeDb();
    await seedStaffAndAppointment(db, { appointmentId: 'a1', startAt: '2026-10-12T05:00:00.000Z', endAt: '2026-10-12T06:00:00.000Z' });
    await svcEnqueueReminder(db, 'reminder:a1:stu1');
    expect(await work(db)).toBe(false);
  });

  it('نوبت لغوشده یا دانش‌آموز لغوشده در افق → کاری نیست (همان معنای planner)', async () => {
    const { db } = makeDb();
    await seedStaffAndAppointment(db, { appointmentId: 'a1', startAt: '2026-10-12T05:00:00.000Z', endAt: '2026-10-12T06:00:00.000Z', status: 'cancelled' });
    expect(await work(db)).toBe(false);

    const { db: db2 } = makeDb();
    await seedStaffAndAppointment(db2, { appointmentId: 'a2', startAt: '2026-10-12T05:00:00.000Z', endAt: '2026-10-12T06:00:00.000Z', attendance: 'cancelled' });
    expect(await work(db2)).toBe(false);
  });

  it('pending قابل‌ارسال (send_at گذشته) → کار هست؛ pending با send_at آینده → نه', async () => {
    const { db } = makeDb();
    const svc = createNotifyService({ db, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
    await svc.enqueue({ channel: 'bale', template: 'generic', payload: {}, recipient: 'c1', sendAt: '2026-10-11T09:00:00.000Z', dedupKey: 'd-past' });
    expect(await work(db)).toBe(true);

    const { db: db2 } = makeDb();
    const svc2 = createNotifyService({ db: db2, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
    await svc2.enqueue({ channel: 'bale', template: 'appointment_reminder', payload: {}, recipient: 'c1', sendAt: '2026-10-11T23:00:00.000Z', dedupKey: 'd-future' });
    expect(await work(db2)).toBe(false);
  });

  it('ردیف failed → کار هست (retryFailed در چرخه)', async () => {
    const { db } = makeDb();
    const svc = createNotifyService({ db, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
    const outcome = await svc.enqueue({ channel: 'bale', template: 'generic', payload: {}, recipient: 'c1', dedupKey: 'd-fail' });
    await db.execute(`UPDATE notifications SET status = 'failed', last_error = 'BALE_DOWN' WHERE id = ?`, [outcome.id]);
    expect(await work(db)).toBe(true);
  });

  it('نوبت پایان‌رفتهٔ هفتهٔ اخیر با حضور ثبت‌نشده → کار هست (نادج حضور)', async () => {
    const { db } = makeDb();
    await seedStaffAndAppointment(db, { appointmentId: 'a1', startAt: '2026-10-10T09:00:00.000Z', endAt: '2026-10-10T10:00:00.000Z' });
    expect(await work(db)).toBe(true);
  });

  it('نادج خارج از پنجرهٔ هفته → کاری نیست', async () => {
    const { db } = makeDb();
    await seedStaffAndAppointment(db, { appointmentId: 'a1', startAt: '2026-10-01T09:00:00.000Z', endAt: '2026-10-01T10:00:00.000Z' });
    expect(await work(db)).toBe(false);
  });
});

describe('selectStaffChatsMany — چت‌های چند کارمند در یک کوئری', () => {
  it('چانک‌شده با قرارداد in-chunks؛ فقط پیوندهای linked و با chat_id', async () => {
    const { db } = makeDb();
    await db.execute(`INSERT INTO staff (id, email, full_name, role, active) VALUES ('st1', 'st1@test.local', 'یک', 'therapist', 1)`);
    await db.execute(`INSERT INTO staff (id, email, full_name, role, active) VALUES ('st2', 'st2@test.local', 'دو', 'manager', 1)`);
    await db.execute(`INSERT INTO staff_bot_links (id, code, staff_id, chat_id, status, created_by) VALUES ('l1', 'c1', 'st1', 'chat-1', 'linked', 'st1')`);
    await db.execute(`INSERT INTO staff_bot_links (id, code, staff_id, chat_id, status, created_by) VALUES ('l2', 'c2', 'st1', 'chat-1b', 'linked', 'st1')`);
    await db.execute(`INSERT INTO staff_bot_links (id, code, staff_id, chat_id, status, created_by) VALUES ('l3', 'c3', 'st2', 'chat-2', 'pending', 'st2')`);
    await db.execute(`INSERT INTO staff_bot_links (id, code, staff_id, status, created_by) VALUES ('l4', 'c4', 'st2', 'linked', 'st2')`);

    const stmts = selectStaffChatsMany(['st1', 'st2']);
    expect(stmts.length).toBe(1); // زیر سقف چانک
    const rows = await db.query<{ staff_id: string; chat_id: string }>(stmts[0].sql, stmts[0].params);
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.staff_id))).toEqual(new Set(['st1']));
    expect(new Set(rows.map((r) => r.chat_id))).toEqual(new Set(['chat-1', 'chat-1b']));
  });
});

async function svcEnqueueReminder(db: ReturnType<typeof createDb>, dedupKey: string): Promise<void> {
  const svc = createNotifyService({ db, logger: silentLogger('notify-work-guard-test'), now: () => new Date(T0) });
  await svc.enqueue({ channel: 'bale', template: 'appointment_reminder', payload: {}, recipient: 'chat-x', sendAt: '2026-10-12T04:00:00.000Z', dedupKey });
}

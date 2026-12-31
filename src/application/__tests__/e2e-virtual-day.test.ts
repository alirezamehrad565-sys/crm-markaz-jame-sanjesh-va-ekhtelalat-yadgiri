import { describe, it, expect, beforeAll } from 'vitest';
import { addDaysYmd, tehranDayRange, tehranTodayYmd } from '@core/shared';
import { createTestApp, Api, asRole, createStudent, apptBody, ALI_ID, MARYAM_ID } from '../../test/harness';

/* ۱.۳۰.۲۳ — طرح C برندهٔ مسابقهٔ سه‌طرحی: تبدیل گروهی نوبت‌های یک روز تهران به مجازی/حضوری
   (روز تعطیلی حضوری مثل دورهٔ کرونا) + اطلاع‌رسانی خودکار خانواده‌ها با dedup پایدار
   + ledger بازگشت در settings + coerce نوبت تازه‌افزودهٔ روز مجازی */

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

function futureYmd(offsetDays: number): string {
  return addDaysYmd(tehranTodayYmd(), offsetDays);
}

function hourIsoOf(ymd: string, hour: number): string {
  const day = tehranDayRange(ymd);
  return new Date(Date.parse(day.start) + hour * 3600000).toISOString();
}

async function dayNotifications(app: { sql: { prepare(sql: string): { all(): unknown } } }, kind: string): Promise<{ template: string; dedup_key: string; recipient: string }[]> {
  return app.sql
    .prepare(`SELECT template, dedup_key, recipient FROM notifications WHERE dedup_key LIKE 'vd:${kind}:%'`)
    .all() as { template: string; dedup_key: string; recipient: string }[];
}

describe('تبدیل گروهی روز — پیش‌نمایش و اجرا', () => {
  it('dry_run شمارش‌های زنده می‌دهد و هیچ ردیفی تغییر نمی‌کند', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    const ymd = futureYmd(2);
    const a1 = dataOf<{ id: string; version: number }>(await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id])));
    const a2 = dataOf<{ id: string; version: number }>(await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 10), 45, [st.id])));
    await mgr.post('/api/appointments', { ...apptBody(ALI_ID, hourIsoOf(ymd, 12), 45, [st.id]), delivery_mode: 'virtual' });
    await mgr.post(`/api/appointments/${a1.id}/cancel`, { version: a1.version });

    const dry = dataOf<{ toConvert: number; alreadyInTarget: number; cancelled: number; total: number; converted: number; dryRun: boolean }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: true })
    );
    expect(dry).toMatchObject({ toConvert: 1, alreadyInTarget: 1, cancelled: 1, total: 3, converted: 0, dryRun: true });

    const after = dataOf<{ id: string; deliveryMode?: string }[]>(await mgr.get(`/api/appointments?from=${tehranDayRange(ymd).start}&to=${tehranDayRange(ymd).end}`));
    expect(after.find((x) => x.id === a2.id)?.deliveryMode).toBe('in_person');
  });

  it('اجرای واقعی مدیر کل مرکز را مجازی می‌کند؛ اجرای دوباره idempotent است', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    const ymd = futureYmd(3);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]));
    await mgr.post('/api/appointments', apptBody(MARYAM_ID, hourIsoOf(ymd, 9), 45, [st.id]));

    const first = dataOf<{ converted: number; flag: string; chatsNotified: number | null }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: false })
    );
    expect(first.converted).toBe(2);
    expect(first.flag).toBe('set');
    expect(first.chatsNotified).toBe(0);

    const after = dataOf<{ deliveryMode?: string }[]>(await mgr.get(`/api/appointments?from=${tehranDayRange(ymd).start}&to=${tehranDayRange(ymd).end}`));
    expect(after.every((x) => x.deliveryMode === 'virtual')).toBe(true);

    const second = dataOf<{ converted: number; flag: string }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: false })
    );
    expect(second.converted).toBe(0);
    expect(second.flag).toBe('kept');
  });

  it('روز گذشته ۴۰۰ می‌گیرد — اصلاح آن تک‌نوبتی است', async () => {
    const past = addDaysYmd(tehranTodayYmd(), -3);
    const res = await manager.post('/api/appointments/day-delivery', { date_ymd: past, mode: 'virtual', dry_run: true });
    expect(res.status).toBe(400);
  });
});

describe('اطلاع‌رسانی خودکار خانواده‌ها', () => {
  it('یک پیام به‌ازای هر گفتگو با dedup پایدار؛ اجرای دوباره پیام تکراری نمی‌سازد', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    A.sql
      .prepare(
        `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by, created_at, updated_at)
         VALUES ('bb000000-7900-4000-8000-0000000000d1', 'MD1CODE01', ?, '91871', 'linked', 'seed', datetime('now'), datetime('now'))`
      )
      .run(st.id);
    const ymd = futureYmd(4);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]));
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 10), 45, [st.id]));

    const run = dataOf<{ converted: number; chatsNotified: number | null }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: true })
    );
    expect(run.converted).toBe(2);
    expect(run.chatsNotified).toBe(1);

    const conv = await dayNotifications(A, 'conv');
    expect(conv).toHaveLength(1);
    expect(conv[0].template).toBe('day_virtual');
    expect(conv[0].recipient).toBe('91871');
    expect(conv[0].dedup_key).toBe(`vd:conv:${ymd}:91871`);

    const rerun = dataOf<{ converted: number; chatsNotified: number | null }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: true })
    );
    expect(rerun.converted).toBe(0);
    expect(rerun.chatsNotified).toBe(0);
    expect(await dayNotifications(A, 'conv')).toHaveLength(1);
  });

  it('خانوادهٔ بی‌اتصال اعلان نمی‌گیرد ولی تبدیل سالم می‌ماند؛ notify=false صف نمی‌سازد', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    const ymd = futureYmd(5);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]));
    const run = dataOf<{ converted: number; chatsNotified: number | null }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: true })
    );
    expect(run.converted).toBe(1);
    expect(run.chatsNotified).toBe(0);

    const ymd2 = futureYmd(6);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd2, 8), 45, [st.id]));
    const quiet = dataOf<{ converted: number; chatsNotified: number | null }>(
      await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd2, mode: 'virtual', dry_run: false, notify: false })
    );
    expect(quiet.converted).toBe(1);
    expect(quiet.chatsNotified).toBe(0);
  });
});

describe('دامنهٔ درمانگر و بازگشت ledger', () => {
  it('درمانگر فقط نوبت‌های خودش را تبدیل می‌کند — staff_id همکار ۴۰۳', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const th = await asRole(A, 'therapist');
    const st = await createStudent(mgr);
    const ymd = futureYmd(7);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]));
    await mgr.post('/api/appointments', apptBody(MARYAM_ID, hourIsoOf(ymd, 9), 45, [st.id]));

    const foreign = await th.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, staff_id: MARYAM_ID });
    expect(foreign.status).toBe(403);

    const mine = dataOf<{ converted: number }>(
      await th.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false })
    );
    expect(mine.converted).toBe(1);

    const after = dataOf<{ id: string; staffId: string; deliveryMode?: string }[]>(await mgr.get(`/api/appointments?from=${tehranDayRange(ymd).start}&to=${tehranDayRange(ymd).end}`));
    expect(after.find((x) => x.staffId === ALI_ID)?.deliveryMode).toBe('virtual');
    expect(after.find((x) => x.staffId === MARYAM_ID)?.deliveryMode).toBe('in_person');
  });

  it('undo دقیق ledger: بازگشت به حضوری + اعلان معکوس + فلگ پاک؛ دوباره ۴۰۰؛ فلگ کل‌مرکز برای درمانگر ۴۰۳', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const th = await asRole(A, 'therapist');
    const st = await createStudent(mgr);
    A.sql
      .prepare(
        `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by, created_at, updated_at)
         VALUES ('bb000000-7900-4000-8000-0000000000d2', 'MD2CODE02', ?, '91872', 'linked', 'seed', datetime('now'), datetime('now'))`
      )
      .run(st.id);
    const ymd = futureYmd(8);
    await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]));
    await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: true });

    const denied = await th.post(`/api/appointments/day-delivery/${ymd}/undo`, {});
    expect(denied.status).toBe(403);

    const undo = dataOf<{ converted: number; mode: string; flag: string; chatsNotified: number | null }>(
      await mgr.post(`/api/appointments/day-delivery/${ymd}/undo`, {})
    );
    expect(undo.converted).toBe(1);
    expect(undo.mode).toBe('in_person');
    expect(undo.flag).toBe('cleared');
    expect(undo.chatsNotified).toBe(1);

    const after = dataOf<{ deliveryMode?: string }[]>(await mgr.get(`/api/appointments?from=${tehranDayRange(ymd).start}&to=${tehranDayRange(ymd).end}`));
    expect(after.every((x) => x.deliveryMode === 'in_person')).toBe(true);

    const rev = await dayNotifications(A, 'rev');
    expect(rev).toHaveLength(1);
    expect(rev[0].template).toBe('day_virtual_revert');

    const again = await mgr.post(`/api/appointments/day-delivery/${ymd}/undo`, {});
    expect(again.status).toBe(400);
  });

  it('نوبت تازهٔ روزِ مجازی خودبه‌خود مجازی ثبت می‌شود (coerce) و undo شاملش نمی‌شود', async () => {
    const A = createTestApp();
    const mgr = await asRole(A, 'manager');
    const st = await createStudent(mgr);
    const ymd = futureYmd(9);
    await mgr.post('/api/appointments/day-delivery', { date_ymd: ymd, mode: 'virtual', dry_run: false, notify: false });

    const created = dataOf<{ id: string; deliveryMode?: string }>(
      await mgr.post('/api/appointments', apptBody(ALI_ID, hourIsoOf(ymd, 8), 45, [st.id]))
    );
    expect(created.deliveryMode).toBe('virtual');

    const undo = dataOf<{ converted: number }>(await mgr.post(`/api/appointments/day-delivery/${ymd}/undo`, {}));
    expect(undo.converted).toBe(0);

    const after = dataOf<{ deliveryMode?: string }[]>(await mgr.get(`/api/appointments?from=${tehranDayRange(ymd).start}&to=${tehranDayRange(ymd).end}`));
    expect(after.every((x) => x.deliveryMode === 'virtual')).toBe(true);
  });

  it('فرمت تاریخ نامعتبر در undo ۴۰۰ می‌گیرد', async () => {
    const bad = await manager.post('/api/appointments/day-delivery/not-a-date/undo', {});
    expect(bad.status).toBe(400);
  });
});

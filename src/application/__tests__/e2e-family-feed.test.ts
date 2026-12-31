import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, asRole, createStudent, silentLogger, WEBHOOK_SECRET, ALI_ID } from '../../test/harness';
import { createFamilyFeedService, familyFeedDueFor } from '../family-feed/service';
import type { NotifyService } from '@core/notify';
import { tehranTodayYmd } from '@core/shared';
import { FEED_SETTINGS_KEY, feedTimeIso } from '../family-feed/pure';
import { renderTemplate } from '@core/notify';

/* گام ۲ «فید خانواده» — خلاصهٔ روزانهٔ idempotent، فرمان «آخرین اخبار فرزند» بات،
   خبر فوری صدور گزارش، و آینهٔ کارمند از اندپوینت تایم‌لاین موجود */

type Update = Record<string, unknown>;

async function bot(A: ReturnType<typeof createTestApp>, raw: Update): Promise<{ reply: string | null; handled: boolean }> {
  const res = await A.app.request(
    `/webhook/bale/${WEBHOOK_SECRET}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(raw) },
    A.env as never
  );
  return (await res.json()) as { reply: string | null; handled: boolean };
}

const tx = (t: string, chatId: number): Update => ({ update_id: (txSeed += 1), message: { chat: { id: chatId }, text: t } });
let txSeed = 7700;

const CHAT_PARENT = 7711;

function digestStubNotify() {
  const seen = new Set<string>();
  const enqueued: Array<{ template: string; dedupKey: string | null; recipient: string | null; studentId: string | null }> = [];
  const notify = {
    enqueue: async (input: { template: string; dedupKey?: string | null; recipient?: string | null; studentId?: string | null }) => {
      const key = input.dedupKey ?? '';
      const duplicate = seen.has(key);
      seen.add(key);
      if (!duplicate) {
        enqueued.push({ template: input.template, dedupKey: input.dedupKey ?? null, recipient: input.recipient ?? null, studentId: input.studentId ?? null });
      }
      return { duplicate };
    },
    getChannel: () => null,
    dispatchPending: async () => ({ sent: 0, failed: 0, skipped: 0 })
  } as unknown as Pick<NotifyService, 'enqueue' | 'getChannel' | 'dispatchPending'>;
  return { notify, enqueued, seen };
}

describe('گام ۲ — فید خانواده سرتاسر', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let studentId = '';
  let studentName = '';
  let parentNid = '';
  let chatId = '';
  let eveningOfToday: Date;

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    const s = await createStudent(manager, { first_name: 'پرهام', last_name: 'آزمون فید' });
    studentId = s.id;
    studentName = 'پرهام آزمون فید';
    parentNid = s.nationalId;
    chatId = String(CHAT_PARENT);

    /* جلسهٔ امروز تهران با حضور ثبت‌شده + یک بستهٔ تمرین امروز */
    const ymd = tehranTodayYmd();
    eveningOfToday = new Date(`${ymd}T17:30:00.000Z`); /* ۲۱:۰۰ تهران */
    const apptId = 'ff-apt-0001';
    A.sql.prepare(
      `INSERT INTO appointments (id, staff_id, start_at, end_at, status, note, version, created_by)
       VALUES (?, ?, ?, ?, 'scheduled', NULL, 1, 'seed')`
    ).run(apptId, ALI_ID, `${ymd}T08:30:00.000Z`, `${ymd}T09:15:00.000Z`);
    A.sql.prepare(
      `INSERT INTO appointment_students (appointment_id, student_id, attendance) VALUES (?, ?, 'present')`
    ).run(apptId, studentId);
    A.sql.prepare(
      `INSERT INTO exercise_batches (id, student_id, title, assigned_by, assigned_via, created_at)
       VALUES ('ff-batch-0001', ?, 'روخوانی کلمات', ?, 'panel', ?)`
    ).run(studentId, ALI_ID, `${ymd}T10:00:00Z`);

    /* ولیّ متصل */
    expect((await bot(A, tx(parentNid, CHAT_PARENT))).reply).toContain('اتصال انجام شد');
  });

  it('قالب‌های تازه رندر می‌شوند: خبر صدور گزارش + خلاصهٔ روزانه', () => {
    const rep = renderTemplate('report_issued', { studentName, reportNo: '1405-0047', clinicName: 'مرکز آزمون' });
    expect(rep).toContain('گزارش دورهٔ مداخله صادر شد');
    expect(rep).toContain('۱۴۰۵-۰۰۴۷');
    const dig = renderTemplate('family_digest', {
      studentName,
      dateLabel: 'پنجشنبه ۱۰ دی ۱۴۰۵',
      digestBody: 'جلسه‌ها:\n• ۱۲:۰۰ جلسه با خانم رحیمی — حضور ثبت شد',
      clinicName: 'مرکز آزمون'
    });
    expect(dig).toContain(`خلاصهٔ امروز «${studentName}»`);
    expect(dig).toContain('۱۲:۰۰ جلسه با خانم رحیمی');
    expect(dig.endsWith('— مرکز آزمون')).toBe(true);
  });

  it('runDailyDigest: روزِ رویداددار یک پیام با dedup پایدار می‌سازد و دوباره نمی‌سازد', async () => {
    const { notify, enqueued } = digestStubNotify();
    const svc = createFamilyFeedService({
      db: A.db,
      notify,
      settings: { getClinicName: async () => 'مرکز آزمون' },
      logger: silentLogger('ff-test'),
      now: () => eveningOfToday
    });

    const run1 = await svc.runDailyDigest();
    expect(run1.fired).toBe(true);
    expect(enqueued.length).toBe(1);
    expect(enqueued[0].template).toBe('family_digest');
    expect(enqueued[0].recipient).toBe(chatId);
    expect(enqueued[0].dedupKey).toBe(`ffd:${tehranTodayYmd(eveningOfToday)}:${chatId}:${studentId}`);

    const run2 = await svc.runDailyDigest();
    expect(run2.fired).toBe(false); /* نگه‌دارندهٔ همان روز */
    expect(enqueued.length).toBe(1);

    /* نگه‌دارنده را پاک می‌کنیم — بازپخش با همان dedup بی‌خطر است */
    A.sql.prepare(`DELETE FROM settings WHERE key = '${FEED_SETTINGS_KEY}'`).run();
    const run3 = await svc.runDailyDigest();
    expect(run3.fired).toBe(true);
    expect(enqueued.length).toBe(1); /* duplicate شمرده نشد */
  });

  it('روز بی‌رویداد پیام خالی نمی‌رود — دانش‌آموز تازه بدون جلسه', async () => {
    const s2 = await createStudent(manager, { first_name: 'بی‌رویداد', last_name: 'آزمون' });
    const { notify, enqueued } = digestStubNotify();
    const svc = createFamilyFeedService({
      db: A.db,
      notify,
      settings: { getClinicName: async () => 'مرکز آزمون' },
      logger: silentLogger('ff-test'),
      now: () => eveningOfToday
    });
    A.sql.prepare(
      `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by)
       VALUES ('ff-link-empty', 'FFCODE01', ?, ?, 'linked', 'seed')`
    ).run(s2.id, chatId);
    A.sql.prepare(`DELETE FROM settings WHERE key = '${FEED_SETTINGS_KEY}'`).run();
    const run = await svc.runDailyDigest();
    expect(run.fired).toBe(true);
    /* فقط دانش‌آموز رویداددار پیام می‌گیرد؛ دانش‌آموز دوم هیچ ردیفی نمی‌سازد */
    expect(enqueued.every((e) => e.studentId !== s2.id)).toBe(true);
    A.sql.prepare(`DELETE FROM bot_links WHERE id = 'ff-link-empty'`).run();
  });

  it('familyFeedDueFor — گارد سبک بدون ساخت سرویس‌ها', async () => {
    expect(await familyFeedDueFor(A.db, new Date('2026-12-31T15:00:00Z'))).toBe(false);
    A.sql.prepare(`DELETE FROM settings WHERE key = '${FEED_SETTINGS_KEY}'`).run();
    expect(await familyFeedDueFor(A.db, eveningOfToday)).toBe(true);
  });

  it('فرمان بات «آخرین اخبار فرزند» → آرشیو ۷ روزه با جلسه و تمرین امروز', async () => {
    const res = await bot(A, tx('آخرین اخبار فرزند', CHAT_PARENT));
    expect(res.handled).toBe(true);
    expect(res.reply).toContain(`آخرین اخبار «${studentName}»`);
    expect(res.reply).toContain('جلسه با');
    expect(res.reply).toContain('روخوانی کلمات');
  });

  it('فرمان بات از چت بی‌اتصال → پیام رد اتصال', async () => {
    const res = await bot(A, tx('آخرین اخبار فرزند', 7799));
    expect(res.handled).toBe(true);
    expect(res.reply).not.toContain('آخرین اخبار «');
  });

  it('آینهٔ کارمند: تایم‌لاین با kinds اعلان/تمرین/گزارش برای تب ارتباطات', async () => {
    const res = await manager.get(`/api/students/${studentId}/timeline?kinds=notification,exercise,report_export&limit=14`);
    expect(res.status).toBe(200);
    const events = (res.body as { data: Array<{ kind: string; title: string; at: string }> }).data;
    expect(Array.isArray(events)).toBe(true);
    /* فیلتر kinds پذیرفته شد — هر رویداد برگشتی از همان سه نوع است */
    for (const e of events) expect(['notification', 'exercise', 'report_export']).toContain(e.kind);
  });

  it('feedTimeIso — ردیف‌های datetime اسکیولایت به ISO امن تبدیل می‌شوند', () => {
    expect(feedTimeIso('2026-12-31 20:00:00')).toBe('2026-12-31T20:00:00Z');
  });
});

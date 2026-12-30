import { describe, it, expect, beforeAll } from 'vitest';
import { tehranTodayYmd, tehranYmdOf } from '@core/shared';
import { createTestApp, Api, asRole, loginToken, createStudent, apptBody, ALI_ID, MARYAM_ID } from '../../test/harness';

const pastOnGridIso = (minutesAgo: number): string => {
  const grid = 15 * 60_000;
  return new Date(Math.floor((Date.now() - minutesAgo * 60_000) / grid) * grid).toISOString();
};

interface AttentionPayload {
  missingReports: number;
  missingReportItems: { appointmentId: string; studentId: string; displayName: string; startAt: string; endAt: string }[];
  pendingSurveys: number;
}

const dataOf = <T>(res: { body: unknown }): T => (res.body as { data: T }).data;

describe('کارهای در انتظار درمانگر — GET /api/dashboard/attention', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let sec: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let ther: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let maryam: Api;
  let sMine1 = '';
  let sMine2 = '';
  let sForeign = '';
  let aPresent = '';
  let aLate = '';
  let aForeign = '';
  let baseline = 0;
  const startIso = pastOnGridIso(60);
  const inToday = tehranYmdOf(startIso) === tehranTodayYmd();

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ther = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam'));
    baseline = dataOf<AttentionPayload>(await ther.get('/api/dashboard/attention')).missingReports;

    sMine1 = (await createStudent(mgr, { first_name: 'آرش', last_name: 'صف گزارش' })).id;
    sMine2 = (await createStudent(mgr, { first_name: 'بهنام', last_name: 'صف گزارش' })).id;
    sForeign = (await createStudent(mgr, { first_name: 'تینا', last_name: 'صف بیگانه' })).id;
    for (const sid of [sMine1, sMine2]) {
      expect((await mgr.patch(`/api/students/${sid}/owner`, { owner_staff_id: ALI_ID })).status).toBe(200);
    }

    const created = await Promise.all([
      mgr.post('/api/appointments', apptBody(ALI_ID, startIso, 45, [sMine1])),
      mgr.post('/api/appointments', apptBody(ALI_ID, startIso, 45, [sMine2])),
      mgr.post('/api/appointments', apptBody(MARYAM_ID, startIso, 45, [sForeign]))
    ]);
    for (const res of created) expect(res.status).toBe(201);
    aPresent = dataOf<{ id: string }>(created[0]).id;
    aLate = dataOf<{ id: string }>(created[1]).id;
    aForeign = dataOf<{ id: string }>(created[2]).id;
    expect((await ther.patch(`/api/attendance/${aPresent}/${sMine1}`, { status: 'present' })).status).toBe(200);
    expect((await ther.patch(`/api/attendance/${aLate}/${sMine2}`, { status: 'late' })).status).toBe(200);
    expect((await maryam.patch(`/api/attendance/${aForeign}/${sForeign}`, { status: 'present' })).status).toBe(200);
  });

  it.skipIf(!inToday)(
    'فهرست فقط جلسه‌های خودم را دارد و «تأخیر» هم بی‌گزارش حساب می‌شود — جلسه مریم در صف علی نیست',
    async () => {
      const mine = dataOf<AttentionPayload>(await ther.get('/api/dashboard/attention'));
      expect(mine.missingReports).toBe(baseline + 2);
      const ids = mine.missingReportItems.map((i) => i.appointmentId);
      expect(ids).toContain(aPresent);
      expect(ids).toContain(aLate);
      expect(ids).not.toContain(aForeign);
      const lateRow = mine.missingReportItems.find((i) => i.appointmentId === aLate)!;
      expect(lateRow.studentId).toBe(sMine2);
      expect(lateRow.displayName).toContain('بهنام');
      expect(lateRow.startAt).toContain('T');

      const hers = dataOf<AttentionPayload>(await maryam.get('/api/dashboard/attention'));
      const herIds = hers.missingReportItems.map((i) => i.appointmentId);
      expect(herIds).toContain(aForeign);
      expect(herIds).not.toContain(aPresent);
      expect(herIds).not.toContain(aLate);
    }
  );

  it.skipIf(!inToday)(
    'پس از ثبت فرم رسمی گزارش جلسه، مورد از صف می‌افتد و شمارنده /me و /attention یکی می‌مانند',
    async () => {
      /* یادداشت آزاد بازنشسته شده — گزارش جلسه یعنی فرم رسمی روی خط زمانی (case_event لینک به نوبت) */
      const ce = await ther.post(`/api/students/${sMine1}/case-events`, {
        eventTypeId: 'seed-intervention-0001',
        appointmentId: aPresent,
        values: { goal: 'بهبود همخوان پایانی', activities: 'تمرین هدفمند واژه‌ها' }
      });
      expect(ce.status).toBe(201);

      const mine = dataOf<AttentionPayload>(await ther.get('/api/dashboard/attention'));
      expect(mine.missingReports).toBe(baseline + 1);
      expect(mine.missingReportItems.map((i) => i.appointmentId)).not.toContain(aPresent);

      const me = dataOf<{ missingReports: number; pendingSurveys?: { count: number } }>(await ther.get('/api/dashboard/me'));
      expect(me.missingReports).toBe(mine.missingReports);
      expect(me.pendingSurveys?.count ?? 0).toBe(mine.pendingSurveys);
    }
  );

  it.skipIf(!inToday)(
    'جلسه‌ای که هنوز تمام نشده «گزارش مانده» نیست — حضورِ ثبت‌شده پیش از پایان، گزارشِ نوشتنی نمی‌سازد',
    async () => {
      const before = dataOf<AttentionPayload>(await ther.get('/api/dashboard/attention')).missingReports;
      const created = await mgr.post('/api/appointments', apptBody(ALI_ID, pastOnGridIso(15), 45, [sMine1]));
      expect(created.status).toBe(201);
      const aRunning = dataOf<{ id: string }>(created).id;
      expect((await ther.patch(`/api/attendance/${aRunning}/${sMine1}`, { status: 'present' })).status).toBe(200);

      const mine = dataOf<AttentionPayload>(await ther.get('/api/dashboard/attention'));
      expect(mine.missingReports).toBe(before);
      expect(mine.missingReportItems.map((i) => i.appointmentId)).not.toContain(aRunning);
      const me = dataOf<{ missingReports: number }>(await ther.get('/api/dashboard/me'));
      expect(me.missingReports).toBe(before);
    }
  );

  it('مدیر و منشی هم ۲۰۰ با شکل کامل می‌گیرند', async () => {
    for (const client of [mgr, sec]) {
      const res = await client.get('/api/dashboard/attention');
      expect(res.status).toBe(200);
      const data = dataOf<AttentionPayload>(res);
      expect(typeof data.missingReports).toBe('number');
      expect(typeof data.pendingSurveys).toBe('number');
      expect(Array.isArray(data.missingReportItems)).toBe(true);
    }
  });
});

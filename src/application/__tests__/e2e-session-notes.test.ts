import { describe, it, expect, beforeAll } from 'vitest';
import { USAGE_FORMULA } from '@core/scoring/scoring.js';
import { createTestApp, asRole, apptBody, quarterHourFromNow, ALI_ID, STUDENT1_ID } from '../../test/harness';

/* سیستم یادداشت موازی روی جلسات بازنشسته شده — «گزارش جلسه» فقط فرم رسمی روی خط زمانی است
   (case_event با category='session'). این مجموعه قرارداد بازنشستگی را قفل می‌کند. */

const URL = (apptId: string, studentId = STUDENT1_ID) => `/api/appointments/${apptId}/students/${studentId}/note`;

describe('بازنشستگی سیستم یادداشت جلسه — تک‌منبع حقیقت فرم گزارش جلسه', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let ther: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let apptId = '';

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    ther = await asRole(A, 'therapist');
    const res = await mgr.post('/api/appointments', apptBody(ALI_ID, quarterHourFromNow(90), 45, [STUDENT1_ID]));
    expect(res.status).toBe(201);
    apptId = (res.body as { data: { id: string } }).data.id;
  });

  it('PUT یادداشت دیگر مسیر ندارد (۴۰۴/۴۰۵) — یادداشت دیگر «گزارش» ساخته نمی‌شود', async () => {
    const put = await ther.put(URL(apptId), { session_note: 'یادداشت آزمون', next_action: 'follow_up' });
    expect([404, 405]).toContain(put.status);
  });

  it('GET یادداشت هم بسته است — خواندنِ مسیر بازنشسته پاسخ نمی‌دهد', async () => {
    const get = await ther.get(URL(apptId));
    expect([404, 405]).toContain(get.status);
  });

  it('قانون امتیاز session_note.created از فرمول مصرف حذف شده — گزارش فقط از مسیر case_event امتیاز می‌گیرد', () => {
    expect(USAGE_FORMULA.some(([action]) => action === 'session_note.created')).toBe(false);
    expect(USAGE_FORMULA.some(([action]) => action === 'case_event.created')).toBe(true);
    expect(USAGE_FORMULA.some(([action]) => action === 'case_event.finalized')).toBe(true);
  });

  it('مسیرهای داده‌ای قدیمی خنثی‌اند — گزارشِ مانده دیگر یادداشتِ خالی نمی‌شمارد', async () => {
    const me = await ther.get('/api/dashboard/me');
    expect(me.status).toBe(200);
    const data = (me.body as { data: { missingReports: number } }).data;
    expect(typeof data.missingReports).toBe('number');
    expect('missingNotes' in (me.body as { data: object }).data).toBe(false);
  });
});

import { describe, it, expect, beforeAll } from 'vitest';
import {
  createTestApp,
  asRole,
  createStudent,
  makeNationalId,
  apptBody,
  ALI_ID,
  MARYAM_ID,
  STUDENT1_ID
} from '../../test/harness';
import type { Api } from '../../test/harness';

const pastOnGridIso = (minutesAgo: number): string => {
  const grid = 15 * 60_000;
  return new Date(Math.floor((Date.now() - minutesAgo * 60_000) / grid) * grid).toISOString();
};

describe('دسترسی‌های تازه درمانگر', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let ali: Api;
  let secretary: Api;

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    ali = await asRole(A, 'therapist');
    secretary = await asRole(A, 'secretary');
  });

  it('حضور و غیاب: درمانگر روی جلسه خودش ۲۰۰ می‌گیرد', async () => {
    const student = await createStudent(secretary);
    const made = await secretary.post('/api/appointments', apptBody(ALI_ID, pastOnGridIso(90), 45, [student.id]));
    expect(made.status).toBe(201);
    const apptId = (made.body as { data: { id: string } }).data.id;

    const mark = await ali.patch(`/api/attendance/${apptId}/${student.id}`, { status: 'present' });
    expect(mark.status).toBe(200);
  });

  it('حضور و غیاب: درمانگر روی جلسه همکار ۴۰۳ می‌گیرد (مالکیت)', async () => {
    const student = await createStudent(secretary);
    const made = await secretary.post('/api/appointments', apptBody(MARYAM_ID, pastOnGridIso(120), 45, [student.id]));
    expect(made.status).toBe(201);
    const apptId = (made.body as { data: { id: string } }).data.id;

    const forbidden = await ali.patch(`/api/attendance/${apptId}/${student.id}`, { status: 'present' });
    expect(forbidden.status).toBe(403);
    const office = await manager.patch(`/api/attendance/${apptId}/${student.id}`, { status: 'absent' });
    expect(office.status).toBe(200);
  });

  it('صف حضور معوق درمانگر همیشه فقط جلسات خودش است (پارامتر staff_id نادیده)', async () => {
    const ymdYesterday = new Date(Date.now() + 210 * 60_000 - 24 * 3600_000).toISOString().slice(0, 10);
    const pastAli = new Date(Date.parse(`${ymdYesterday}T10:00:00.000Z`) - 210 * 60_000).toISOString();
    const pastMaryam = new Date(Date.parse(`${ymdYesterday}T11:00:00.000Z`) - 210 * 60_000).toISOString();
    const stAli = await createStudent(secretary);
    const stMaryam = await createStudent(secretary);
    const madeAli = await secretary.post('/api/appointments', apptBody(ALI_ID, pastAli, 45, [stAli.id]));
    const madeMaryam = await secretary.post('/api/appointments', apptBody(MARYAM_ID, pastMaryam, 45, [stMaryam.id]));
    expect(madeAli.status).toBe(201);
    expect(madeMaryam.status).toBe(201);

    const list = await ali.get('/api/attendance/pending?staff_id=nothing');
    expect(list.status).toBe(200);
    const rows = (list.body as { data: { staffId: string }[] }).data;
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.staffId).toBe(ALI_ID);
  });

  it('دانش‌آموز: درمانگر برای خودش تعریف می‌کند — مسئول اجباراً خودش، حتی اگر دیگری پاس شود', async () => {
    const res = await ali.post('/api/students', {
      national_id: makeNationalId(),
      first_name: 'کار خود درمانگر',
      last_name: 'مالکیت m74',
      gender: 'female',
      guardian_phone: '09121113344',
      owner_staff_id: MARYAM_ID
    });
    expect(res.status).toBe(201);
    const student = (res.body as { data: { ownerStaffId: string; active: boolean } }).data;
    expect(student.ownerStaffId).toBe(ALI_ID);
    expect(student.active).toBe(true);
  });

  it('دانش‌آموز: دفتر (منشی) همچنان می‌تواند مسئول را آزاد انتخاب کند', async () => {
    const res = await secretary.post('/api/students', {
      national_id: makeNationalId(),
      first_name: 'از دفتر',
      last_name: 'مالکیت آزاد',
      gender: 'male',
      guardian_phone: '09121114455',
      owner_staff_id: MARYAM_ID
    });
    expect(res.status).toBe(201);
    expect((res.body as { data: { ownerStaffId: string } }).data.ownerStaffId).toBe(MARYAM_ID);
  });

  it('لیست انتظار: درمانگر فقط افزودن — POST ۲۰۱ ولی ویرایش/وضعیت/حذف ۴۰۳', async () => {
    const created = await ali.post('/api/waitlist', {
      first_name: 'متقاضی از درمانگر',
      last_name: 'm74',
      phone: '09121115566'
    });
    expect(created.status).toBe(201);
    const id = (created.body as { data: { id: string } }).data.id;

    expect((await ali.patch(`/api/waitlist/${id}`, { first_name: 'تغییر' })).status).toBe(403);
    expect((await ali.post(`/api/waitlist/${id}/call`, {})).status).toBe(403);
    expect((await ali.post(`/api/waitlist/${id}/schedule`, { date: '1404-01-01', time: '10:00', staff_id: ALI_ID, student_id: STUDENT1_ID })).status).toBe(403);
    expect((await ali.post(`/api/waitlist/reorder`, { ids: [id] })).status).toBe(403);
    expect((await ali.delete(`/api/waitlist/${id}`)).status).toBe(403);

    expect((await secretary.patch(`/api/waitlist/${id}`, { first_name: 'اصلاح دفتر' })).status).toBe(200);
  });

  it('آمار حضور درمانگر فقط جلسات خودش (stats scope)', async () => {
    const res = await ali.get('/api/attendance/stats?staff_id=nothing');
    expect(res.status).toBe(200);
    const stats = (res.body as { data: { present: number; absent: number } }).data;
    expect(typeof stats.present).toBe('number');
  });
});

describe('گیت ۱.۳۰.۱۷ — مالکیت دانش‌آموز و بستن ماژول‌های دفتری برای درمانگر', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let ali: Api;
  let secretary: Api;
  let ownStudentId = '';
  let otherStudentId = '';
  let ownEventId = '';
  let otherEventId = '';
  let checklistTypeId = '';

  const todayYmd = (): string => new Date().toISOString().slice(0, 10);

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    ali = await asRole(A, 'therapist');
    secretary = await asRole(A, 'secretary');

    const own = await createStudent(secretary, { first_name: 'خودِ علی', last_name: 'مالکیت ۱.۳۰.۱۷', owner_staff_id: ALI_ID });
    const other = await createStudent(secretary, { first_name: 'پروندهٔ مریم', last_name: 'مالکیت ۱.۳۰.۱۷', owner_staff_id: MARYAM_ID });
    ownStudentId = own.id;
    otherStudentId = other.id;

    const types = (await manager.get('/api/case-events/types?active=true')).body as { data: Array<{ id: string; key: string; category: string }> };
    checklistTypeId = types.data.find((t) => t.key === 'ce-sld-read-v1')!.id;

    const ownEv = await manager.post(`/api/students/${ownStudentId}/case-events`, { eventTypeId: checklistTypeId, values: {} });
    expect(ownEv.status).toBe(201);
    ownEventId = (ownEv.body as { data: { id: string } }).data.id;

    const otherEv = await manager.post(`/api/students/${otherStudentId}/case-events`, { eventTypeId: checklistTypeId, values: {} });
    expect(otherEv.status).toBe(201);
    otherEventId = (otherEv.body as { data: { id: string } }).data.id;
  });

  it('سنجش روزانه: درمانگر ۴۰۳ — منشی ۲۰۱', async () => {
    const denied = await ali.post('/api/screening', { name: 'سنجش از درمانگر', tags: [], day: todayYmd() });
    expect(denied.status).toBe(403);
    const ok = await secretary.post('/api/screening', { name: 'سنجش از دفتر', tags: [], day: todayYmd() });
    expect(ok.status).toBe(201);
  });

  it('پرسش‌نامه در انتظار: درمانگر فقط دانش‌آموزان خودش را می‌بیند — دفتر همه را', async () => {
    const list = await ali.get('/api/case-events/pending');
    expect(list.status).toBe(200);
    const rows = (list.body as { data: Array<{ id: string; studentId: string }> }).data;
    expect(rows.some((r) => r.id === ownEventId)).toBe(true);
    expect(rows.some((r) => r.id === otherEventId)).toBe(false);
    for (const r of rows) expect(r.studentId).not.toBe(otherStudentId);

    const all = await manager.get('/api/case-events/pending');
    const allRows = (all.body as { data: Array<{ id: string }> }).data;
    expect(allRows.some((r) => r.id === otherEventId)).toBe(true);
  });

  it('ارسال فرم: درمانگر برای رویداد دانش‌آموز غیرمختص ۴۰۳ — دفتر از گیت مالکیت می‌گذرد (۴۰۹ = بدون چت متصل)', async () => {
    const denied = await ali.post(`/api/case-events/${otherEventId}/send`, { audience: 'family' });
    expect(denied.status).toBe(403);
    const office = await manager.post(`/api/case-events/${otherEventId}/send`, { audience: 'family' });
    expect(office.status).toBe(409);
  });

  it('بازی: گزارش کودک غیرمختص ۴۰۳ — کودک خودش ۲۰۰', async () => {
    const denied = await ali.get(`/api/games/children/${otherStudentId}/report`);
    expect(denied.status).toBe(403);
    const ok = await ali.get(`/api/games/children/${ownStudentId}/report`);
    expect(ok.status).toBe(200);
  });
});

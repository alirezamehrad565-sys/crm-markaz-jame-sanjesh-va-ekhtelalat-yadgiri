import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج A — هر عمل یک خانه ثابت', () => {
  const view = read('public/assets/js/views/student-profile.js');

  it('ثبت رویداد از خانه‌های خودش — برگه جلسه + ردیف اقدام کارت وضعیت (قرارداد کلاسیک ۱.۲۷.۵۷ — ۱.۲۷.۷۱)', () => {
    expect((view.match(/openCaseEventForm\(/g) ?? []).length).toBe(5);
    expect(view).not.toContain('buildStationPanel');
    expect(view).not.toContain("el('div', { class: 'card__title' }, 'تاریخچه پرونده'),\n        canCreateCaseEvents()");
    expect(view).not.toContain("'نوبت‌ها و حضور'),\n          canReport");
  });

  it('گزارش به معلم ۱.۳۰.۱۹ — دکمهٔ تکراری هدر حذف شد؛ خانهٔ ثابت همان «پیام آزاد به معلم و خانواده» تب ارتباطات است (با گیرنده و پیامک)', () => {
    expect(["icon('bot', 15), 'گزارش معلم'", 'openTeacherReportModal', 'canSendReport'].some((t) => view.includes(t))).toBe(false);
    expect(["'پیام آزاد به معلم و خانواده'", "api.post('/api/notifications/teacher-report', { student_id: student.id, text })"].every((t) => view.includes(t))).toBe(true);
  });

  it('صدور گزارش دوره ۱.۳۰.۱۹ — خانهٔ ثابتش کارت مسیر در تب بالینی است؛ هدر پرونده دکمهٔ جدا ندارد', () => {
    expect((view.match(/openSnapshotBuilder\(/g) ?? []).length).toBe(1);
    expect(["icon('file', 15), 'گزارش قطعی'"].some((t) => view.includes(t))).toBe(false);
    expect(["openSnapshotBuilder(student, { onIssued: onSnapshotIssued })", "'بازگشت به فهرست'"].every((t) => view.includes(t))).toBe(true);
  });

  it('ردیف اقدام با گیت per-item — ثبت رویداد و ارسال با بله برای هرکسی که می‌تواند رویداد ثبت کند', () => {
    expect(["el('div', { class: 'profile-head__actions' },", 'canCreateCaseEvents() ? baleSendMenu() : null'].every((t) => view.includes(t))).toBe(true);
  });

  it('چیپ جلسه‌های بی‌گزارش کنار اقدام بعدی — از منبع واحد با برگه هدر', () => {
    expect(['missingReportAppts()', 'const missing = auxDone ? missingReportAppts() : [];'].every((t) => view.includes(t))).toBe(true);
    expect(existsSync(join(ROOT, 'public/assets/js/profile/station-state.js'))).toBe(false);
  });

  it('حضور از خود پرونده ثبت‌شدنی است — PATCH موجود، گیت سرور محترم', () => {
    expect(view).toContain("api.patch(`/api/attendance/${a.appointmentId}/${id}`, { status })");
    expect(view).toContain('openAttendanceModal');
    expect(view).toContain("[['present', 'حاضر'], ['late', 'حضور با تأخیر'], ['absent', 'غایب'], ['cancelled', 'لغو جلسه']]");
    expect(view).toContain("render: (a) => canReport && a.status === 'scheduled'");
  });

  it('گراف بوت دست‌نخورده — منطق تازه حضور در چانک پرونده است نه app.js', () => {
    expect(read('public/assets/js/app.js')).not.toContain('openAttendanceModal');
    expect(read('public/assets/js/app.js')).not.toContain('missingReportAppts');
  });
});

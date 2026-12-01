import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج A — هر عمل یک خانهٔ ثابت', () => {
  const view = read('public/assets/js/views/student-profile.js');

  it('ثبت رویداد از خانه‌های خودش — برگهٔ جلسه + ردیف اقدام کارت وضعیت (قرارداد کلاسیک ۱.۲۷.۵۷ — ۱.۲۷.۷۱)', () => {
    expect((view.match(/openCaseEventForm\(/g) ?? []).length).toBe(5);
    expect(view).not.toContain('buildStationPanel');
    expect(view).not.toContain("el('div', { class: 'card__title' }, 'تاریخچهٔ پرونده'),\n        canCreateCaseEvents()");
    expect(view).not.toContain("'نوبت‌ها و حضور'),\n          canReport");
  });

  it('گزارش به معلم یک خانهٔ ثابت دارد — ردیف اقدام کارت وضعیت (قرارداد کلاسیک — ۱.۲۷.۷۱)', () => {
    expect((view.match(/icon\('bot', 15\), 'ارسال گزارش به معلم مدرسه'/g) ?? []).length).toBe(1);
    expect(view).toContain('onclick: () => openTeacherReportModal(student)');
  });

  it('صدور گزارش قطعی خانهٔ ثابتش ردیف اقدام کارت وضعیت است (قرارداد کلاسیک ۱.۲۷.۵۷ — ۱.۲۷.۷۱)', () => {
    expect((view.match(/openSnapshotBuilder\(/g) ?? []).length).toBe(3);
    expect(view).toContain("}, icon('file', 15), 'صدور گزارش قطعی')");
    expect(view).toContain("'بازگشت به فهرست'");
  });

  it('ردیف اقدام با گیت per-item — منشی (canSendReport) هم گزارش معلم را می‌بیند (قرارداد کلاسیک — ۱.۲۷.۷۱)', () => {
    expect(view).toContain('(canCreateCaseEvents() || canSendReport)');
    expect(view).toContain("(canCreateCaseEvents() || canSendReport)\n                ? el('div', { class: 'profile-actions__row' },");
  });

  it('چیپ جلسه‌های بی‌گزارش کنار اقدام بعدی — از منبع واحد با برگهٔ جلسه', () => {
    expect(view).toContain('missingReportAppts()');
    expect(view).toContain('const missingReports = missingReportAppts();');
    expect(existsSync(join(ROOT, 'public/assets/js/profile/station-state.js'))).toBe(false);
    expect(view).toContain('const missingReports = missingReportAppts();');
  });

  it('حضور از خود پرونده ثبت‌شدنی است — PATCH موجود، گیت سرور محترم', () => {
    expect(view).toContain("api.patch(`/api/attendance/${a.appointmentId}/${id}`, { status })");
    expect(view).toContain('openAttendanceModal');
    expect(view).toContain("[['present', 'حاضر'], ['late', 'حضور با تأخیر'], ['absent', 'غایب'], ['cancelled', 'لغو جلسه']]");
    expect(view).toContain("render: (a) => canReport && a.status === 'scheduled'");
  });

  it('گراف بوت دست‌نخورده — منطق تازهٔ حضور در چانک پرونده است نه app.js', () => {
    expect(read('public/assets/js/app.js')).not.toContain('openAttendanceModal');
    expect(read('public/assets/js/app.js')).not.toContain('missingReportAppts');
  });
});

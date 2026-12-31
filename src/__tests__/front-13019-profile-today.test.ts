import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { pathwayOptions, STUDENT_PATHWAYS } from '../../public/assets/js/session-type.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج ۱.۳۰.۱۹ — پروندهٔ دانش‌آموز و «امروز»: سیم‌کشی که رفتاری‌شدنی نیست (پین‌های حداقلی)', () => {
  it('انتخاب مسیر — سه گزینهٔ خالص: دو مسیر با راهنما + تعیین‌نشده؛ مقدار خالی = پیش‌فرض سامانه', () => {
    const opts = pathwayOptions();
    expect(opts.map((o: any) => o.value)).toEqual([...STUDENT_PATHWAYS.map((p: any) => p.key), '']);
    expect(opts.map((o: any) => o.label)).toEqual(['مسیر اختلال یادگیری', 'مسیر توانبخشی ذهنی-جسمی', 'تعیین‌نشده']);
    expect(opts.every((o: any) => o.hint.length > 20)).toBe(true);
    expect(opts[2].hint).toContain('پیش‌فرض سامانه');
  });

  it('انتخاب مسیر — مودال رادیوکارت (نه select) و CSS کارت ≥۴۴px بدون گرادیان', () => {
    const sessionType = read('public/assets/js/session-type.js');
    const viewsCss = read('public/assets/css/views.css');
    expect([ "role: 'radiogroup'", "role: 'radio'", "b.setAttribute('aria-checked', String(b.dataset.value === picked))", '{ pathway: picked || null }'].every((t) => sessionType.includes(t))).toBe(true);
    expect(sessionType.includes('formModal(')).toBe(false);
    expect(viewsCss).toMatch(/\.path-choice__opt \{[\s\S]*?min-height: 44px;[\s\S]*?transition: border-color var\(--fast\), background-color var\(--fast\);/);
    expect(viewsCss).toMatch(/\.path-choice__opt\[aria-checked="true"\] \{ border-color: var\(--primary\); background: var\(--primary-soft\);/);
    expect(/\.path-choice[\s\S]{0,900}gradient/.test(viewsCss)).toBe(false);
  });

  it('هدر پرونده — دکمهٔ بزرگ انتخاب مسیر + حذف دو دکمهٔ گزارش و کشو + بج تعیین‌نشده', () => {
    const profile = read('public/assets/js/views/student-profile.js');
    const viewsCss = read('public/assets/css/views.css');
    expect(["class: 'btn btn--soft profile-head__path'", "pathway ? 'تغییر مسیر پرونده' : 'انتخاب مسیر پرونده'", "'مسیر: تعیین‌نشده'", "'ویرایش اطلاعات'", 'buildOwnerEditor(student, onOwnerSaved)', "'حذف پرونده'"].every((t) => profile.includes(t))).toBe(true);
    expect(["'گزارش معلم'", "'گزارش قطعی'", "'اقدامات پرونده'", 'buildActionsDrawer', 'buildCardCircles', 'docsMount'].some((t) => profile.includes(t))).toBe(false);
    expect(viewsCss).toMatch(/\.profile-head__path \{ min-height: 44px; font-weight: 700;/);
  });

  it('تب مدارک — شمارش از همان بارگذاری (onLoaded) و نوسازی پس از بستن درخواست', () => {
    const profile = read('public/assets/js/views/student-profile.js');
    const docs = read('public/assets/js/document-requests.js');
    expect(['docs: renderDocsTabContent', 'onChanged: () => renderDocsTabContent(box)', 'docsCount = docs;'].every((t) => profile.includes(t))).toBe(true);
    expect(docs).toContain('onLoaded?.({ docs: docs.length, openRequests: openRequests.length });');
  });

  it('صدور گزارش دوره — فقط از کارت مسیر در تب بالینی؛ ماژول مشترک report-snapshot.js', () => {
    const clinical = read('public/assets/js/clinical-insights.js');
    const snap = read('public/assets/js/report-snapshot.js');
    const profile = read('public/assets/js/views/student-profile.js');
    expect(["if ((p.status === 'active' || p.status === 'closed') && canDecide) {", "'صدور گزارش دوره'", 'openSnapshotBuilder(student, { path: p, onIssued: refresh })'].every((t) => clinical.includes(t))).toBe(true);
    expect(clinical.includes("style: { padding: '1px 8px' }")).toBe(false);
    expect(["export async function openSnapshotBuilder(student, { path = null, onIssued } = {})", "location.hash = `#/students/${student.id}?tab=clinical`", 'if (!Array.isArray(paths) || paths.length === 0)'].every((t) => snap.includes(t))).toBe(true);
    expect(profile.includes("env.openSnapshotModal = (sid) => openSnapshotModal(student, sid, { onChanged: onSnapshotIssued });")).toBe(true);
  });

  it('پالت سراسری — اکشن‌های ارتباطات/مدارک به‌جای گزارش معلم/قطعی؛ گیت action=event با canCreateCaseEvents', () => {
    const gs = read('public/assets/js/global-search.js');
    const profile = read('public/assets/js/views/student-profile.js');
    expect(["icon: 'clip', title: 'مدارک', hash: `${base}?tab=docs`", "label: 'ارتباطات', hash: `#/students/${item.id}?tab=comms`", "label: 'مدارک', hash: `#/students/${item.id}?tab=docs`"].every((t) => gs.includes(t))).toBe(true);
    expect(gs.includes('?action=teacher-report')).toBe(false);
    expect(profile.includes("if (deepAction === 'event' && canCreateCaseEvents()) openCaseEventForm({ student, onSaved: onCaseEventSaved });")).toBe(true);
  });

  it('امروز — حذف کارت‌های بی‌کاربرد و CSS آن‌ها؛ صف و پرونده‌های من با کاشی آیکون وضعیت', () => {
    const dash = read('public/assets/js/views/dashboard.js');
    const base = read('public/assets/css/base.css');
    expect(['studentQuickSearch', 'weekStripCard', 'tdash-quick', 'sldQuickStartCard', 'SLD_PLAN_KEYS', 'recentCasesCard', 'pendingSurveysCard', 'missingReportsCard', 'openMissingReports'].some((t) => dash.includes(t))).toBe(false);
    expect(['.week-strip', '.tdash-quick'].some((t) => base.includes(t))).toBe(false);
    expect(['.tq-row__ico', '.tq-row__ico--done'].every((t) => base.includes(t))).toBe(true);
    expect(dash).toContain("location.hash = `#/appointments?date=${tehranYmdOfIso(focus.a.startAt)}&focus=${focus.a.id}`");
  });
});

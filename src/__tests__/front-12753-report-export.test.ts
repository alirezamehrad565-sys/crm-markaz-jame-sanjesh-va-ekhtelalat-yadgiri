import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج ۳ — سند و migration', () => {
  it('0122_report_snapshots.sql با سندگیت همگامی MIGRATIONS.md هم‌خوان است', () => {
    expect(existsSync(join(ROOT, 'migrations/0122_report_snapshots.sql'))).toBe(true);
    const mig = read('migrations/0122_report_snapshots.sql');
    expect(mig).toContain('report_no TEXT NOT NULL UNIQUE');
    expect(mig).toContain('content_hash TEXT NOT NULL');
    const doc = read('docs/MIGRATIONS.md');
    expect(doc).toContain('| 122 | `0122_report_snapshots.sql` |');
    const maxNum = readdirSync(join(ROOT, 'migrations'))
      .filter((f) => f.endsWith('.sql'))
      .map((f) => Number(f.slice(0, 4)))
      .reduce((a, b) => Math.max(a, b), 0);
    expect(doc).toContain(`شماره بعدی = \`0${maxNum + 1}\``);
  });
});

describe('موج ۳ — ماژول report-export و سیم‌کشی', () => {
  const svc = read('src/application/report-export/service.ts');
  const wiring = read('src/application/api-routing/composition.ts');
  const routes = read('src/application/api-routing/routes.ts');

  it('snapshot-first: هش SHA-256 + شماره سالانه جلالی + امضاکننده لحظه قطعی', () => {
    expect(svc).toContain('export async function sha256Hex');
    expect(svc).toContain('export function reportNoOf');
    expect(svc).toContain("action: 'report.snapshot.created'");
    expect(svc).toContain(".includes('UNIQUE')");
  });

  it('راستی‌آزمایی در خواندن: بازمحاسبه هش = بازتولید عین محتوا', () => {
    expect(svc).toContain('rec.hashVerified = (await sha256Hex(row.sections_json)) === row.content_hash;');
  });

  it('سازنده گزارش تزریقی است (نه وابستگی domain→domain) و route ثبت شده', () => {
    expect(wiring).toContain('createReportExportService({');
    expect(wiring).toContain('clinicalEngine.getPathwayReport(pathId, { from: null, to: null }, actor)');
    expect(routes).toContain('registerReportExportRoutes(app, services.reportExport);');
  });
});

describe('موج ۳ — timeline و کلاینت', () => {
  const types = read('src/application/student-timeline/types.ts');
  const timelineSvc = read('src/application/student-timeline/service.ts');
  const view = read('public/assets/js/views/student-profile.js');

  it('kind report_export: سند در تاریخچه می‌نشیند، نه پیام', () => {
    expect(types).toContain("'report_export'");
    expect(timelineSvc).toContain('FROM report_snapshots');
    expect(timelineSvc).toContain("type: 'report_snapshot', id: s.id");
  });

  it('کلاینت ۱.۳۰.۱۹: صدور از کارت مسیر تب بالینی + فلوی انتخاب→قطعی‌سازی→گزارش دوره (ماژول مشترک report-snapshot.js؛ هدر بدون دکمه)', () => {
    const snap = read('public/assets/js/report-snapshot.js');
    const clinical = read('public/assets/js/clinical-insights.js');
    expect(["icon('file', 14), 'صدور گزارش دوره'", 'openSnapshotBuilder(student, { path: p, onIssued: refresh })'].every((t) => clinical.includes(t))).toBe(true);
    expect([
      'export async function openSnapshotBuilder(student, { path = null, onIssued } = {})',
      "api.post(`/api/students/${student.id}/report-snapshots`, { path_id: p.id })",
      'export async function openSnapshotModal(student, sid, { onChanged } = {})',
      "'اصالت سند: تأیید'"
    ].every((t) => snap.includes(t))).toBe(true);
    /* هدر بدون دکمهٔ صدور؛ تاریخچهٔ پرونده همان مودال مشترک را باز می‌کند — یک منبع */
    expect(view.includes("icon('file', 15), 'گزارش قطعی'")).toBe(false);
    expect(view).toContain('env.openSnapshotModal = (sid) => openSnapshotModal(student, sid, { onChanged: onSnapshotIssued });');
  });

  it('آرشیو: چیپ «گزارش‌های خروجی» و بازکردن سند از خط زمانی (سند نه پیام)', () => {
    expect(view).toContain("{ key: 'reports', label: 'گزارش‌های خروجی', kinds: 'report_export' }");
    expect(view).toContain('const isSnapshot = e.kind === \'report_export\' && e.ref?.type === \'report_snapshot\'');
    expect(view).toContain('report_export: { icon: \'file\', tone: \'accent\' }');
  });

  it('سه واریانت از یک سند قطعی — متخصص/خانواده/مدرسه (ماژول report-snapshot.js)', () => {
    const snap = read('public/assets/js/report-snapshot.js');
    expect(snap).toContain("variant === 'family'");
    expect(snap).toContain("variant === 'school'");
    expect(snap).toContain("kv('تصمیم پایش', m.decisionLabel ?? null)");
  });

  it('گراف بوت دست‌نخورده — ماژول تازه فقط در chunk پروفایل/سرور', () => {
    expect(read('public/assets/js/app.js')).not.toContain('report-snapshots');
  });
});

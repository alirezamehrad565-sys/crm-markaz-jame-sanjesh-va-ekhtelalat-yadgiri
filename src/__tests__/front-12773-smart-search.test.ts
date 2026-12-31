import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('سرچ هوشمند — ۱.۲۷.۷۳', () => {
  const gs = read('public/assets/js/global-search.js');
  const prof = read('public/assets/js/views/student-profile.js');
  const css = read('public/assets/css/components.css');

  it('① ترتیب پالت: گروه دانش‌آموز اول، بعد «همین پرونده»', () => {
    expect(gs).toContain("const studentIdx = groups.findIndex((g) => g.type === 'student');");
    expect(gs).toContain('if (studentGroup) pushGroup(studentGroup);');
    const orderIdx = gs.indexOf('if (studentGroup) pushGroup(studentGroup);');
    const localIdx = gs.indexOf("nodes.push(el('div', { class: 'gsearch__group-label' }, icon('compass', 14), 'همین پرونده'));");
    expect(orderIdx).toBeGreaterThan(0);
    expect(orderIdx).toBeLessThan(localIdx);
  });

  it('② اکشن‌های مستقیم: پرینت خام سند + دیپ‌لینک اقدام دانش‌آموز', () => {
    expect(gs).toContain('async function printDocRaw(docId)');
    expect(gs).toContain('`/api/docs/${docId}/files/${file.id}?inline=1`');
    expect(gs).toContain("setTimeout(() => URL.revokeObjectURL(objUrl), 60000);");
    expect(gs).toContain("if (item.type === 'doc') return [{ icon: 'printer', label: 'پرینت خام', run: () => printDocRaw(item.id) }];");
    expect(gs).toContain('hash: `#/students/${item.id}?action=event`');
    /* ۱.۳۰.۱۹: گزارش معلم/گزارش قطعی از اکشن‌ها رفتند (کلاه‌بار هدر) — ارتباطات و مدارک جای آن‌ها */
    expect(['hash: `#/students/${item.id}?tab=comms`', 'hash: `#/students/${item.id}?tab=docs`'].every((t) => gs.includes(t))).toBe(true);
    expect(['?action=teacher-report', '?action=definite'].some((t) => gs.includes(t))).toBe(false);
    expect(gs).toContain('onmousedown: (e) => { e.preventDefault(); e.stopPropagation(); a.hash ? go({ hash: a.hash }) : a.run(); }');
  });

  it('③ پروفایل: ?action= همان مودال ردیف وضعیت را باز می‌کند (با گارد نقش)', () => {
    expect(prof).toContain("if (deepAction === 'event' && canCreateCaseEvents()) openCaseEventForm({ student, onSaved: onCaseEventSaved });");
    expect(prof.includes("deepAction === 'teacher-report'")).toBe(false);
    expect(prof).toContain("else if (deepAction === 'definite') openSnapshotBuilder(student, { onIssued: onSnapshotIssued });");
    expect(prof).toContain("const deepAction = ctx.query?.action;");
  });

  it('④ CSS: چیپ اکشن پالت', () => {
    expect(css).toMatch(/\.gsearch__act \{[\s\S]*?width: 26px;[\s\S]*?cursor: pointer;/);
    expect(css).toContain('.gsearch__act:hover { background: var(--primary-soft); color: var(--on-primary-soft); }'); /* گیت ۴۰ hallmark */
  });
});

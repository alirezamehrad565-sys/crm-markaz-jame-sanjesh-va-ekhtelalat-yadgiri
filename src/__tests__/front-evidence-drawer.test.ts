import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const drawer = read('public/assets/js/profile/evidence-drawer.js');
const insights = read('public/assets/js/clinical-insights.js');
const cards = read('public/assets/js/profile/insights-cards.js');

const execLoc = (src: string) => src
  .split('\n')
  .filter((l) => l.trim().length > 0 && !/^\s*(\/\/|\*|\/\*)/.test(l))
  .length;

describe('کشوی منشأ شواهد — ماژول evidence-drawer', () => {
  it('فایل هست و چهار export منبع دارد', () => {
    expect(drawer).toMatch(/export function openEvidenceDrawer/);
    expect(drawer).toMatch(/export function wireEvidenceDrawer/);
    expect(drawer).toMatch(/export function decisionPanelOf/);
    expect(drawer).toMatch(/export function agreementBadgeOf/);
  });

  it('رشته‌های کلیدی فارسی در ماژول ثبت است', () => {
    for (const s of ['منشأ شواهد', 'تصمیم ثبت‌شده', 'هم‌خوانی', 'غیرتشخیصی — سرنخ', 'گروه وابستگی']) {
      expect(drawer).toContain(s);
    }
  });

  it('کشو با el() ساخته می‌شود — هیچ HTML رشته‌ای روی داده پاسخ API (گیت CSP)', () => {
    expect(drawer).toMatch(/import \{[^}]*\bel\b[^}]*\} from '\.\.\/ui\.js'/);
    expect(drawer).not.toMatch(/innerHTML/);
    expect(drawer).not.toMatch(/insertAdjacentHTML/);
    expect(drawer).not.toMatch(/document\.write/);
  });

  it('POST تصمیم متخصص — مسیر clinical-decisions و بدنه decisionKey/action/noteFa', () => {
    expect(drawer).toMatch(/api\.post\(`\/api\/students\/\$\{studentId\}\/clinical-decisions`/);
    expect(drawer).toMatch(/const body = \{ decisionKey, action \};/);
    expect(drawer).toMatch(/body\.noteFa = note/);
    expect(drawer).toMatch(/target:\$\{targetKey\}/);
  });

  it('فاز گذاری — بدون اتم یا بدون فهرست تصمیم‌ها، بخش بی‌صدا مخفی می‌شود', () => {
    expect(drawer).toMatch(/if \(!rows\.length\) return null;/);
    expect(drawer).toMatch(/if \(!studentId \|\| !targetKey \|\| !list\) return null;/);
  });

  it('بج هم‌خوانی — بدون level فقط state قدیم می‌ماند (خروجی null)', () => {
    expect(drawer).toMatch(/هم‌خوانی: \$\{level\}/);
    expect(drawer).toMatch(/if \(!level\) return null;/);
  });
});

describe('سیم‌کشی کشوی منشأ در insights بالینی', () => {
  it('clinical-insights.js توابع ماژول را import و در رندر فرضیه‌ها فراخوانی می‌کند', () => {
    expect(insights).toMatch(/import \{[^}]*\} from '\.\/profile\/evidence-drawer\.js'/);
    expect(insights).toMatch(/agreementBadgeOf\(/);
    expect(insights).toMatch(/wireEvidenceDrawer\(node, \{ student, hypothesis: h, insights, canDecide, refresh, rank \}\)/);
    expect(insights).toMatch(/insights\.ranked\.map\(\(h, i\) => hypothesisCard/);
  });

  it('سقف خط اجرایی clinical-insights.js — همان منطق گیت complexity-bench، زیر ۲۴۷۷', () => {
    expect(execLoc(insights)).toBeLessThan(2477);
    expect(execLoc(insights)).toBeLessThanOrEqual(2452 + 25);
  });

  it('insights-cards.js چیپ مشترک را از evidence-drawer می‌گیرد — بدون کد تکراری', () => {
    expect(cards).toMatch(/import \{ toneBadgeOf \} from '\.\/evidence-drawer\.js'/);
    expect(cards).toMatch(/return toneBadgeOf\(text, color\);/);
  });
});

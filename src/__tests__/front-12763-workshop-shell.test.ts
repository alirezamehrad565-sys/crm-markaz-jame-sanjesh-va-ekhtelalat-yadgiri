import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('پوسته «میز پرونده» — ۱.۲۷.۶۹ (بررسی منبع، الگوی گیت ۱۲۷۵۸)', () => {
  const view = read('public/assets/js/views/student-profile.js');
  const css = read('public/assets/css/views.css');

  it('پوسته کلاسیک — هیچ فلگ برگشت و ابزارک کارگاهی باقی نیست (۱.۲۷.۷۱)', () => {
    expect(view).not.toContain("localStorage.getItem('cs.profile.shell')");
    expect(view).not.toContain("const isWorkshop = shellMode === 'workshop';");
    expect(view).toContain('function buildProfileHeader()');
    for (const sym of ['buildHubSticky', 'hubStickyEl', 'hub__sticky', 'hub-today', 'hub-flash', 'workbar'])
      expect(view).not.toContain(sym);
  });

  it('تب کلاسیک ui.tabs: بالینی هم تب است — setActive در selectTab صریح است (۱.۲۷.۷۱ → ۱.۳۰.۱۹ پیش‌فرض اطلاعات پایه)', () => {
    expect(["let tabBar = tabs(segItems(), 'info');", 'export function profileTabItems('].every((t) => view.includes(t))).toBe(true);
    expect(view.includes("'مسیر بالینی'")).toBe(false);
    expect(view).not.toContain("key === 'clinical') {");
    expect(view).not.toContain('hub-flash');
    expect(view).toMatch(/selectTab\(key[^)]*\)\s*\{[\s\S]*?tabBar\.setActive\(activeTabKey\);/);
  });

  it('برگه جلسه در قرارداد کلاسیک: «ادامه از جلسه قبل» بالای تب جلسات و تمرین‌ها (۱.۳۰.۱۹ — بدون تب «امروز»)', () => {
    expect(view).not.toContain('renderTodayHub');
    expect(view).not.toContain('buildStationPanel');
    expect(view.includes('function buildSessionSheet()')).toBe(false);
    expect(["class: 'sess-continue'", 'ادامه از جلسه قبل — ${formatJalaliDateTime(lastAppt.startAt)}'].every((t) => view.includes(t))).toBe(true);
  });

  it('کلاسیک — بدون ریل لبه و کشو؛ دیپ‌لینک ?tab= از نشانی (۱.۲۷.۷۱)', () => {
    expect(view).toContain('const requestedTab = ctx.query?.tab;');
    expect(view).not.toContain('refdrawer');
    expect(view).not.toContain("class: 'edge");
    expect(css).not.toMatch(/\.refdrawer|\.edge__btn|\.infopanel|\.ptabs/);
    expect(css).not.toMatch(/\.workshop/);
    expect(css).toMatch(/\.tabmount \{/);
    expect(css).toMatch(/\.tabs \{/);
  });

  it('selectTab مقصد صریح دارد — ظرف مشترک content با نقشه رندر (۱.۲۷.۷۱ → ۱.۲۷.۱۲۰)', () => {
    expect(view).toContain('clinical: renderClinicalTabContent');
    expect(view).toContain('narrative: renderNarrativeTabContent');
    expect(view).toContain('(renderer ?? renderInfoTabContent)(content);');
    expect(view).not.toContain('const refRoot =');
    expect(view).not.toContain('resolveWorkshopLanding');
  });
});

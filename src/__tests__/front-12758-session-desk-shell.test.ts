import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('پوسته کلاسیک پروفایل — بازگشت به ۱.۲۷.۵۷ (۱.۲۷.۷۱)', () => {
  const view = read('public/assets/js/views/student-profile.js');
  const viewsCss = read('public/assets/css/views.css');

  it('① اسکلت کلاسیک: page-head + هدر بیمار + تب‌ها — مدارک تب شد و کشو حذف شد (۱.۳۰.۱۹)', () => {
    expect(view).toContain('function buildProfileHeader()');
    expect(view).toContain('function buildBasicInfoCard()');
    expect(['function buildActionsDrawer()', 'docsMount', 'function buildIdentityBar()', "class: 'idbar'"].some((t) => view.includes(t))).toBe(false);
    expect(['docs: renderDocsTabContent', "'بازگشت به فهرست'"].every((t) => view.includes(t))).toBe(true);
  });

  it('② برچسب تب‌ها کوتاه است — قرارداد مشترک ui.tabs (۱.۳۰.۱۹: اطلاعات پایه اول، مدارک تب، مسیر بالینی حذف)', () => {
    expect(view).not.toContain("'مسیر بالینی'");
    expect(["return profileTabItems({ canSeeClinical, auxDone, appointmentsCount: appointments.length, docsCount, onSelect: selectTab });", "let tabBar = tabs(segItems(), 'info');"].every((t) => view.includes(t))).toBe(true);
    expect(view).not.toContain('RAIL_SHORT_LABEL');
  });

  it('③ dispatch نقشه رندر — بدون رجیستری و بدون ماژول ایستگاه', () => {
    for (const k of ['info: renderInfoTabContent', 'docs: renderDocsTabContent', 'clinical: renderClinicalTabContent', 'narrative: renderNarrativeTabContent', 'sessions: renderSessionsSegment', 'comms: renderCommsTab', 'timeline: renderTimelineTabContent'])
      expect(view).toContain(k);
    expect(view).toContain('(renderer ?? renderInfoTabContent)(content);');
    expect(view.includes('buildStoryTab')).toBe(false);
    expect(view).not.toContain('createProfileRegistry');
    for (const sym of ['STATION_ORDER', 'STATION_LABEL', 'buildFlowBar', 'buildHubSticky', 'renderDesk',
      'setStation', 'computeDeskState', 'buildIdentityMenu', 'dispatchTab', 'buildFollowupsCard', 'openRef'])
      expect(view).not.toContain(sym);
  });

  it('④ دیپ‌لینک کلاسیک ?tab=/?filter= — followups فیلتر تاریخچه می‌شود؛ «ادامه از جلسه قبل» بالای تب جلسات', () => {
    expect(view).toContain('const requestedTab = ctx.query?.tab;');
    expect(view).toContain('const timelineDeepFilter = ctx.query?.filter ?? (requestedTab === \'followups\' ? \'followups\' : null);');
    expect(view).toContain("selectTab(requestedTab ? normalizeTab(requestedTab) : 'info');");
    /* برگهٔ جلسهٔ تب حذف‌شدهٔ «مسیر بالینی»: تنها بخش مفیدش به تب جلسات و تمرین‌ها رفت */
    expect(["class: 'sess-continue'", 'ادامه از جلسه قبل — ${formatJalaliDateTime(lastAppt.startAt)}', "'ثبت گزارش جلسه قبل'", "return resolveProfileTab(key, { mode: ctx.query?.mode ?? null, canSeeClinical });"].every((t) => view.includes(t))).toBe(true);
    expect(view.includes('function buildSessionSheet()')).toBe(false);
  });

  it('⑤ CSS: خانواده کلاسیک هست و خانواده‌های میانی پاک‌اند + پولیش ۱.۲۷.۷۰ حفظ', () => {
    expect(viewsCss).toContain('.tabs {');
    expect(viewsCss).toContain('.next-action {');
    expect(viewsCss).toContain('.profile-head {');
    expect(viewsCss).toMatch(/\.tab\.is-active \{[^}]*font-weight: 700;/);
    for (const sym of ['.flowbar', '.flowstep', '.stbadge', '.workbar', '.hub__', '.flow-cta', '.ptabs', '.ptab'])
      expect(viewsCss).not.toContain(sym);
    expect(viewsCss).not.toMatch(/\.refdrawer|\.edge__btn|\.infopanel/);
  });
});

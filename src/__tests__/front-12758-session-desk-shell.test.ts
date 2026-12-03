import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('پوستهٔ کلاسیک پروفایل — بازگشت به ۱.۲۷.۵۷ (۱.۲۷.۷۱)', () => {
  const view = read('public/assets/js/views/student-profile.js');
  const viewsCss = read('public/assets/css/views.css');

  it('① اسکلت کلاسیک: page-head + هدر بیمار + مدارک + کارت اطلاعات پایه — بدون نوار هویت', () => {
    expect(view).toContain('function buildProfileHeader()');
    expect(view).toContain('function buildBasicInfoCard()');
    expect(view).toContain('function buildActionsDrawer()');
    expect(view).toContain('profileHeader,\n    docsMount,');
    expect(view).not.toContain('function buildIdentityBar()');
    expect(view).not.toContain("class: 'idbar'");
    expect(view).toContain("'بازگشت به فهرست'");
  });

  it('② برچسب تب‌ها کوتاه است — قرارداد مشترک ui.tabs', () => {
    expect(view).toContain("{ key: 'story', label: 'مسیر بالینی', icon: 'target', onSelect: selectTab },");
    expect(view).toContain("{ key: 'info', label: 'اطلاعات پایه', icon: 'user', onSelect: selectTab }");
    expect(view).toContain("{ key: 'timeline', label: 'تاریخچه', icon: 'clock', onSelect: selectTab }");
    expect(view).toContain("{ key: 'comms', label: 'ارتباطات', icon: 'bot', onSelect: selectTab }");
    expect(view).toContain("{ key: 'sessions', label: auxDone ?");
    expect(view).toContain("{ key: 'sessions', label: auxDone ? `جلسات و تمرین‌ها (${fa(appointments.length)})` : 'جلسات و تمرین‌ها', icon: 'calendar', onSelect: selectTab },");
    expect(view).toContain("let tabBar = tabs(segItems(), 'story');");
    expect(view).not.toContain('RAIL_SHORT_LABEL');
  });

  it('③ dispatch نقشهٔ رندر — بدون رجیستری و بدون ماژول ایستگاه', () => {
    for (const k of ['story: buildStoryTab', 'clinical: renderClinicalTabContent', 'narrative: renderNarrativeTabContent', 'sessions: renderSessionsSegment', 'comms: renderCommsTab', 'info: renderInfoTabContent', 'timeline: renderTimelineTabContent'])
      expect(view).toContain(k);
    expect(view).toContain('(renderer ?? buildStoryTab)(content);');
    expect(view).not.toContain('createProfileRegistry');
    for (const sym of ['STATION_ORDER', 'STATION_LABEL', 'buildFlowBar', 'buildHubSticky', 'renderDesk',
      'setStation', 'computeDeskState', 'buildIdentityMenu', 'dispatchTab', 'buildFollowupsCard', 'openRef'])
      expect(view).not.toContain(sym);
  });

  it('④ دیپ‌لینک کلاسیک ?tab=/?filter= — followups فیلتر تاریخچه می‌شود؛ برگهٔ جلسه خانهٔ خودش را دارد', () => {
    expect(view).toContain('const requestedTab = ctx.query?.tab;');
    expect(view).toContain('const timelineDeepFilter = ctx.query?.filter ?? (requestedTab === \'followups\' ? \'followups\' : null);');
    expect(view).toContain("selectTab(requestedTab ? normalizeTab(requestedTab) : 'story');");
    expect(view).toContain('function buildSessionSheet()');
    expect(view).toContain("...(sheet ? [sheet] : []),");
  });

  it('⑤ CSS: خانوادهٔ کلاسیک هست و خانواده‌های میانی پاک‌اند + پولیش ۱.۲۷.۷۰ حفظ', () => {
    expect(viewsCss).toContain('.tabs {');
    expect(viewsCss).toContain('.next-action {');
    expect(viewsCss).toContain('.profile-head {');
    expect(viewsCss).toMatch(/\.tab\.is-active \{[^}]*font-weight: 700;/);
    for (const sym of ['.flowbar', '.flowstep', '.stbadge', '.workbar', '.hub__', '.flow-cta', '.ptabs', '.ptab'])
      expect(viewsCss).not.toContain(sym);
    expect(viewsCss).not.toMatch(/\.refdrawer|\.edge__btn|\.infopanel/);
  });
});

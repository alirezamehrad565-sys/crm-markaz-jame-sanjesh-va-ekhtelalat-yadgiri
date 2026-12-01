import { api, qs } from '../api.js';
import {
  addDaysYmd,
  fa,
  formatJalaliDateTime,
  iranianWeekdayOfYmd,
  relativeDayLabel,
  tehranDayRange,
  tehranTimeOfIso,
  tehranTodayYmd,
  tehranYmdOfIso,
  WEEKDAY_NAMES,
  formatJalaliNumeric
} from '../format.js';
import { el, icon, skeletonState, errorState, emptyState, openModal, progressRing, toast, toastError, kpi, KPI_ALERT_RATE, flashNode } from '../ui.js';
import { illoNoAnnouncements, illoKnowledge } from '../illustrations.js';
import { sessionTypeChip } from '../session-type.js';
import { session } from '../api.js';

const KNOWLEDGE_CATEGORY_LABELS = { tip: 'نکتهٔ آموزشی', protocol: 'پروتکل درمانی', article: 'مقاله', news: 'خبر مرکز' };

export async function renderDashboard(container) {
  const skel = skeletonState('cards', 4);
  skel.classList.add('skel-state--stack');
  container.replaceChildren(skel);

  const role = session.user?.role;
  const isTherapist = role === 'therapist';
  const isOffice = role === 'manager' || role === 'secretary';

  const today = tehranTodayYmd();
  const from = addDaysYmd(today, -6);
  const dayRange = tehranDayRange(today);

  const safe = (p) => p.then((r) => r.data).catch(() => null);

  const kpis = await safe(
    api.get(`/api/dashboard/kpis${qs({ date: today, from, to: today, appt_from: dayRange.start, appt_to: dayRange.end })}`)
  );

  const todayData = kpis?.today ?? null;
  const summaryData = kpis?.summary ?? null;
  const goalData = kpis?.goal ?? null;
  const scoring = kpis?.scoring ?? null;
  const myStats = kpis?.me ?? null;
  const knowledge = kpis?.knowledge ?? null;
  const announcements = kpis?.announcements ?? null;
  const waitlist = kpis?.waitlist ?? null;
  const followups = kpis?.followups ?? null;
  const validation = kpis?.validation ?? null;

  if ((!isTherapist && !todayData) || (isTherapist && !myStats)) {
    container.replaceChildren(errorState(new Error('بارگذاری داشبورد ناموفق بود'), () => renderDashboard(container)));
    return;
  }

  const parts = [];

  if (isTherapist) {
    parts.push(...therapistDashboard(container, { myStats, scoring, knowledge, announcements }));
  } else {
    parts.push(...(await officeDashboard(container, { todayData, summaryData, goalData, scoring, knowledge, announcements, waitlist, followups, today, validation })));
  }

  container.replaceChildren(...parts.filter(Boolean));
}

function therapistDashboard(container, { myStats, scoring, knowledge, announcements }) {
  const parts = [];

  parts.push(
    el(
      'div',
      { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'کارنامهٔ من'),
      el('button', { class: 'btn btn--ghost btn--sm', onclick: () => renderDashboard(container) }, icon('refresh', 16), 'به‌روزرسانی')
    )
  );

  const unreserve = (zone) => zone.classList.remove('dz-reserve');
  const dayRange = tehranDayRange(tehranTodayYmd());
  const dayApptsP = api
    .get(`/api/appointments${qs({ from: dayRange.start, to: dayRange.end })}`)
    .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled'))
    .catch(() => null);
  const templatesP = api
    .get('/api/pathway-templates')
    .then((r) => (Array.isArray(r?.data) ? r.data : []))
    .catch(() => null);
  const quickZone = el('div', { class: 'dz-reserve' });
  parts.push(quickZone);
  const pendingSurveysCount = typeof myStats?.pendingSurveys?.count === 'number' ? myStats.pendingSurveys.count : null;
  loadQuickStrip(quickZone, pendingSurveysCount, () => unreserve(quickZone), { dayApptsP, templatesP });

  const planZone = el('div', { class: 'dz-reserve', dataset: { dashPanel: 'today' } });
  parts.push(planZone);
  loadTodayPlan(planZone, () => unreserve(planZone), dayApptsP);

  const sldZone = el('div', { class: 'dz-reserve' });
  parts.push(sldZone);
  loadSldQuickStart(sldZone, () => unreserve(sldZone), templatesP);

  parts.push(recentCasesCard(myStats));
  parts.push(pendingSurveysCard(myStats));

  const info = infoGrid(knowledge, announcements);
  if (info) parts.push(info);

  const scoreRows = scoring?.rows ?? [];
  const scoreRow = scoreRows.find((r) => r.staffId === session.user?.staffId) ?? null;
  if (scoreRow) parts.push(heroScore(scoreRow, scoreRows, scoring?.since));

  if (myStats) {
    if (myStats.missingNotes > 0) {
      parts.push(
        el(
          'div',
          { class: 'alert alert--warning', style: { marginBottom: 'var(--sp-4)' } },
          icon('edit', 18),
          el(
            'div',
            { class: 'alert__body' },
            el('span', {}, `${fa(myStats.missingNotes)} جلسهٔ برگزارشدهٔ این ماه هنوز گزارش جلسه ندارند — گزارشِ نوشته‌شده هم امتیاز رقابت است، هم سند بالینی.`),
            el(
              'div',
              { class: 'alert__actions' },
              el(
                'button',
                { class: 'btn btn--soft btn--sm', onclick: () => { location.hash = '#/working-day'; } },
                icon('edit', 14),
                'ثبت گزارش جلسه‌ها'
              )
            )
          )
        )
      );
    }

    if (myStats.nextAppointment) {
      const nx = myStats.nextAppointment;
      parts.push(
        el(
          'div',
          { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)', cursor: 'pointer' }, title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } },
          icon('clock', 18),
          el(
            'span',
            {},
            `نوبت بعدی: امروز ساعت ${fa(tehranTimeOfIso(nx.startAt))}${nx.studentNames.length ? ` — ${nx.studentNames.join('، ')}` : ''}`
          )
        )
      );
    }

    parts.push(scoreTiles(myStats));
  }

  if (scoreRows.length) parts.push(leaderboardCard(scoreRows, 'تابلوی پیشرفت', session.user?.staffId, scoring?.since));

  return parts;
}

function focusDashPanel(key) {
  const target = document.querySelector(`[data-dash-panel="${CSS.escape(key)}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  flashNode(target);
}

function panelKpi(tile, key, hint) {
  tile.classList.add('kpi--link');
  tile.setAttribute('role', 'link');
  tile.setAttribute('tabindex', '0');
  tile.title = hint;
  const go = () => focusDashPanel(key);
  tile.addEventListener('click', go);
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  return tile;
}

function loadQuickStrip(zone, pendingSurveysCount = null, onDone = null, shared = {}) {
  const dayRange = tehranDayRange(tehranTodayYmd());
  const countOf = (p) => p.then((r) => {
    const rows = r?.data;
    return Array.isArray(rows) ? rows.length : (r?.meta?.total ?? null);
  }).catch(() => null);
  const dayApptsP = shared.dayApptsP ?? api
    .get(`/api/appointments${qs({ from: dayRange.start, to: dayRange.end })}`)
    .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled'))
    .catch(() => null);
  const templatesP = shared.templatesP ?? api
    .get('/api/pathway-templates')
    .then((r) => (Array.isArray(r?.data) ? r.data : []))
    .catch(() => null);
  Promise.all([
    countOf(api.get(`/api/students${qs({ page: 1, page_size: 1 })}`)),
    dayApptsP.then((rows) => (rows === null ? null : rows.length)),
    templatesP.then((t) => (t === null ? null : t.length))
  ]).then(([students, todayAppts, plans]) => {
    if (!zone.isConnected) return;
    onDone?.();
    zone.replaceChildren(
      el('div', { class: 'kpi-grid', style: { marginBottom: 'var(--sp-4)' } },
        kpi('دانش‌آموزان من', students, null, 'primary', null, '#/students'),
        panelKpi(kpi('جلسات امروز', todayAppts, null, 'accent'), 'today', 'پرش به «برنامهٔ امروز» همین داشبورد'),
        kpi('برنامه‌های درمان فعال', plans, null, 'primary', null, '#/treatment-plans'),
        panelKpi(kpi('پاسخ‌های منتظر', pendingSurveysCount, 'پرسشنامه‌های خانواده', pendingSurveysCount ? 'accent' : 'neutral'), 'surveys', 'پرش به «پرسشنامه‌های خانواده» همین داشبورد'),
        el('button', { class: 'btn btn--primary', type: 'button', onclick: () => { location.hash = '#/exercises'; } },
          icon('grid', 16), 'کارت‌های آماده')
      )
    );
  });
}

function loadTodayPlan(zone, onDone = null, dayApptsP = null) {
  const dayRange = tehranDayRange(tehranTodayYmd());
  const nameMap = api.get('/api/appointments/my-students').then((r) => {
    const map = new Map();
    for (const s of (Array.isArray(r?.data) ? r.data : [])) map.set(s.id, s);
    return map;
  }).catch(() => new Map());
  const rows = dayApptsP ?? api
    .get(`/api/appointments${qs({ from: dayRange.start, to: dayRange.end })}`)
    .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled'))
    .catch(() => null);
  Promise.all([rows, nameMap]).then(([list, names]) => {
    if (!zone.isConnected) return;
    onDone?.();
    zone.replaceChildren(
      list === null
        ? errorState(new Error('بارگذاری داشبورد ناموفق بود'), () => loadTodayPlan(zone))
        : todayPlanCard(list, names)
    );
  });
}

function todayPlanCard(rows, nameMap) {
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('calendar', 16), 'برنامهٔ امروز'),
      rows.length ? el('span', { class: 'badge badge--accent' }, `${fa(rows.length)} نوبت`) : null
    ),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      rows.length === 0
        ? emptyState({ iconName: 'clock', title: 'امروز نوبتی ندارید' })
        : rows.map((a) => todayPlanRow(a, nameMap))
    )
  );
}

function todayPlanRow(a, nameMap) {
  const studs = (a.students ?? []).filter((s) => s.attendance !== 'cancelled');
  const nameOf = (s) => `${nameMap.get(s.studentId)?.firstName ?? ''} ${nameMap.get(s.studentId)?.lastName ?? ''}`.trim() || 'دانش‌آموز';
  const attChip = (s) => {
    const map = { present: ['حاضر', 'badge--success'], late: ['تأخیر', 'badge--warning'], absent: ['غایب', 'badge--error'], pending: ['در انتظار', 'badge--neutral'] };
    const [label, cls] = map[s.attendance] ?? ['در انتظار', 'badge--neutral'];
    return el('span', { class: `badge ${cls}`, title: studs.length > 1 ? nameOf(s) : null }, label);
  };
  const sendExercise = (s) => {
    import('../exercise-send.js')
      .then((m) => m.openExerciseSendModal({ student: { id: s.studentId, firstName: nameMap.get(s.studentId)?.firstName ?? '', lastName: nameMap.get(s.studentId)?.lastName ?? '' } }))
      .catch((err) => toastError(err));
  };
  return el(
    'div',
    { class: 'fu-row' },
    el(
      'div',
      { class: 'fu-row__main' },
      el('div', { class: 'fu-row__title' }, `${fa(tehranTimeOfIso(a.startAt))} – ${fa(tehranTimeOfIso(a.endAt))}`, sessionTypeChip(a.sessionType)),
      el(
        'div',
        { class: 'cell-sub' },
        studs.length ? studs.map(nameOf).join('، ') : '—',
        studs.length ? ' — ' : null,
        ...studs.map(attChip)
      )
    ),
    el(
      'div',
      { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
      el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => { location.hash = '#/working-day'; } }, icon('edit', 14), 'گزارش جلسه'),
      ...studs.map((s) => el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: nameOf(s), onclick: () => sendExercise(s) }, icon('send', 14), 'ارسال تکلیف'))
    )
  );
}

const CASE_KIND_CHIPS = { session: 'جلسه', event: 'رویداد', survey: 'پرسشنامه', plan: 'طرح', exercise: 'تمرین' };
const CASE_KIND_FILTERS = ['', 'session', 'survey', 'plan', 'event', 'exercise'];

function recentCasesCard(stats) {
  const rows = Array.isArray(stats?.recentCases) ? stats.recentCases : [];
  const todayYmd = tehranTodayYmd();
  const filter = { kind: '', todayOnly: false };
  const listBox = el('div');

  const todayBtn = el('button', {
    class: 'chip', type: 'button', 'aria-pressed': 'false', style: { cursor: 'pointer' },
    title: 'فقط فعالیت‌هایی که آخرین رویدادشان امروز است',
    onclick: () => { filter.todayOnly = !filter.todayOnly; paintChips(); draw(); }
  }, 'فقط امروز');
  const chipRow = el(
    'div',
    { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر نوع فعالیت', style: { marginBottom: 'var(--sp-2)' } },
    el('span', { class: 'cell-sub' }, 'نوع:'),
    ...CASE_KIND_FILTERS.map((k) =>
      el('button', {
        class: 'chip', type: 'button', 'aria-pressed': 'false', style: { cursor: 'pointer' },
        dataset: { kindKey: k },
        onclick: () => { filter.kind = k; paintChips(); draw(); }
      }, k === '' ? 'همه' : CASE_KIND_CHIPS[k])),
    todayBtn
  );
  function paintChips() {
    for (const b of chipRow.querySelectorAll('button.chip')) {
      const on = b === todayBtn ? filter.todayOnly : (b.dataset.kindKey ?? '') === filter.kind;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  function draw() {
    const visible = rows.filter((c) =>
      (!filter.kind || c.kind === filter.kind) &&
      (!filter.todayOnly || tehranYmdOfIso(c.lastAt) === todayYmd));
    listBox.replaceChildren(
      visible.length === 0
        ? emptyState({
            iconName: 'student',
            title: rows.length === 0 ? 'هنوز پرونده‌ای باز نکرده‌اید' : 'با این فیلتر موردی نیست',
            hint: rows.length === 0 ? null : 'فیلتر نوع یا «فقط امروز» را بردارید.'
          })
        : visible.map(recentCaseRow)
    );
  }
  paintChips();
  draw();
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('student', 16), 'پرونده‌های اخیر')),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      chipRow,
      listBox
    )
  );
}

function recentCaseRow(c) {
  const ymd = tehranYmdOfIso(c.lastAt);
  const open = () => { location.hash = `#/students/${c.studentId}`; };
  return el(
    'div',
    { class: 'fu-row', style: { cursor: 'pointer' }, title: 'مشاهدهٔ پروندهٔ دانش‌آموز', onclick: open },
    el(
      'div',
      { class: 'fu-row__main' },
      el('div', { class: 'fu-row__title' }, c.displayName, kindChip(c.kind)),
      el('div', { class: 'cell-sub' }, c.brief ?? '—')
    ),
    el(
      'div',
      { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexShrink: 0 } },
      el('span', { class: 'cell-sub' }, relativeDayLabel(ymd) ?? formatJalaliNumeric(ymd)),
      el('button', {
        class: 'btn btn--ghost btn--sm', type: 'button',
        'aria-label': `ورود به پروندهٔ ${c.displayName}`,
        title: `ورود به پروندهٔ ${c.displayName}`,
        onclick: (e) => { e.stopPropagation(); open(); }
      }, 'ورود به پرونده', icon('chevL', 13))
    )
  );
}

function kindChip(kind) {
  return CASE_KIND_CHIPS[kind] ? el('span', { class: 'badge badge--neutral' }, CASE_KIND_CHIPS[kind]) : null;
}

function pendingSurveysCard(stats) {
  const ps = stats?.pendingSurveys ?? null;
  const items = Array.isArray(ps?.items) ? ps.items : [];
  const count = typeof ps?.count === 'number' ? ps.count : items.length;
  const sorted = [...items].sort((a, b) => (a?.status === 'completed') - (b?.status === 'completed'));
  const rest = count - items.length;
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' }, dataset: { dashPanel: 'surveys' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('checklist', 16), 'پرسشنامه‌های خانواده'),
      count > 0 ? el('span', { class: 'badge badge--warning' }, fa(count)) : null
    ),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      items.length === 0
        ? emptyState({ iconName: 'checklist', title: 'پرسشنامهٔ در انتظاری ندارید' })
        : [...sorted.map(surveyRow), rest > 0 ? el('div', { class: 'cell-sub', style: { textAlign: 'center' } }, `و ${fa(rest)} مورد دیگر`) : null]
    )
  );
}

function surveyRow(s) {
  const done = s?.status === 'completed';
  const detail = el(
    'div',
    {
      class: 'cell-sub',
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', marginTop: 'var(--sp-2)', paddingInlineStart: 'var(--sp-3)', borderInlineStart: '2px solid var(--border)' },
      hidden: true
    },
    el('div', {}, 'فرم: ', el('b', {}, s.formName ?? '—')),
    el('div', {}, done ? 'وضعیت: تکمیل‌شده — پاسخ روی تایم‌لاین پرونده نشسته' : 'وضعیت: در انتظار پاسخ خانواده'),
    el('div', {}, 'ارسال: ', s.sentAt ? formatJalaliDateTime(s.sentAt) : 'ارسال نشده — لینک هنوز برای خانواده فرستاده نشده'),
    done && s.completedAt ? el('div', {}, 'تکمیل: ', formatJalaliDateTime(s.completedAt)) : null,
    el(
      'div',
      { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap', marginTop: 'var(--sp-1)' } },
      el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        title: `بازکردن فرم‌های خانوادهٔ ${s.displayName} در پروندهٔ دانش‌آموز`,
        onclick: (e) => { e.stopPropagation(); location.hash = `#/students/${s.studentId}?tab=timeline&filter=case_events`; }
      }, icon('link', 13), 'فرم‌های خانواده در پرونده'),
      el('span', {}, 'پیوند عمومی فرم فقط با ارسال بات ساخته می‌شود — ارسال دوباره و پاسخ‌ها در پروندهٔ همین دانش‌آموز')
    )
  );
  const toggleBtn = el('button', {
    class: 'btn btn--ghost btn--sm', type: 'button', 'aria-expanded': 'false',
    title: 'نمایش جزئیات فرم',
    onclick: (e) => {
      e.stopPropagation();
      const willOpen = detail.hidden;
      detail.hidden = !willOpen;
      toggleBtn.setAttribute('aria-expanded', String(willOpen));
    }
  }, icon('chevD', 13), 'جزئیات');
  return el(
    'div',
    { class: 'fu-row', style: { cursor: 'pointer' }, title: 'مشاهدهٔ پروندهٔ دانش‌آموز', onclick: () => { location.hash = `#/students/${s.studentId}`; } },
    el(
      'div',
      { class: 'fu-row__main' },
      el(
        'div',
        { class: 'fu-row__title' },
        s.displayName,
        done ? el('span', { class: 'badge badge--success' }, 'تکمیل‌شده') : el('span', { class: 'badge badge--warning' }, 'در انتظار')
      ),
      el(
        'div',
        { class: 'cell-sub' },
        s.formName ?? '—',
        ' — ',
        s.sentAt ? formatJalaliDateTime(s.sentAt) : 'ارسال نشده',
        done && s.completedAt ? ` — تکمیل: ${formatJalaliDateTime(s.completedAt)}` : null
      ),
      detail
    ),
    toggleBtn
  );
}

const SLD_PLAN_KEYS = ['sys-sld-reading', 'sys-sld-writing', 'sys-sld-math', 'sys-wm-primary', 'sys-writing-g12', 'sys-math-g1'];

function loadSldQuickStart(zone, onDone = null, templatesP = null) {
  const p = templatesP ?? api
    .get('/api/pathway-templates')
    .then((r) => (Array.isArray(r?.data) ? r.data : []))
    .catch(() => null);
  p.then((tpls) => {
    if (!zone.isConnected) return;
    const rows = SLD_PLAN_KEYS.map((k) => (tpls ?? []).find((t) => t?.key === k)).filter(Boolean);
    onDone?.();
    if (rows.length === 0) return;
    zone.replaceChildren(sldQuickStartCard(rows));
  });
}

function sldQuickStartCard(rows) {
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('zap', 16), 'شروع سریع طرح SLD'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر، در آغاز دورهٔ هر دانش‌آموز: یکی از شش طرح آمادهٔ اختلال یادگیری را باز کنید — در «طرح درمان» با «کپی» نسخهٔ قابل‌ویرایش همان طرح ساخته می‌شود.')
    ),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      rows.map((t) =>
        el(
          'div',
          { class: 'fu-row' },
          el(
            'div',
            { class: 'fu-row__main' },
            el('div', { class: 'fu-row__title' }, t.title),
            el('div', { class: 'cell-sub' }, `${fa((t.sessions ?? []).length)} جلسه در طرح`)
          ),
          el('button', {
            class: 'btn btn--soft btn--sm', type: 'button',
            title: `بازکردن «${t.title}» در طرح درمان — نسخهٔ دانش‌آموز با «کپی» ساخته می‌شود`,
            onclick: () => { location.hash = '#/treatment-plans'; }
          }, icon('plus', 14), 'ایجاد طرح')
        )
      )
    )
  );
}

function heroScore(scoreRow, rows, since = null) {
  const top = Math.max(1, ...rows.map((r) => r.total));
  const isTop = scoreRow.rank === 1 && scoreRow.total > 0;
  const gap = Math.max(0, top - scoreRow.total);

  const rankChip = el(
    'div',
    { class: `hero-score__rank${isTop ? ' hero-score__rank--gold' : ''}` },
    icon(isTop ? 'trophy' : 'users', 18),
    el(
      'div',
      { class: 'hero-score__rank-text' },
      el('b', {}, isTop ? 'صدرنشین تابلوی پیشرفت' : `رتبهٔ ${fa(scoreRow.rank)}`),
      el('span', {}, isTop ? `با ${fa(scoreRow.total)} امتیاز` : `از ${fa(rows.length)} همکار`)
    )
  );

  const sinceLabel = since ? `شروع شمارش: ${formatJalaliNumeric(tehranYmdOfIso(since))}` : null;
  const hint =
    scoreRow.total === 0
      ? 'با ثبت گزارش جلسه و کارت در کارت‌های تمرین، امتیاز می‌گیرید'
      : !isTop && gap > 0
        ? `${fa(gap)} امتیاز تا صدر تابلو`
        : null;

  return el(
    'div',
    { class: 'hero-score', style: { cursor: 'pointer' }, title: 'جزئیات در گزارش دوره', onclick: () => { location.hash = '#/working-day'; } },
    el(
      'div',
      { class: 'hero-score__ring' },
      progressRing(scoreRow.total, top, { size: 96, stroke: 9 }),
      el('div', { class: 'ring-center' }, el('b', {}, fa(scoreRow.total)), el('span', {}, 'امتیاز'))
    ),
    el(
      'div',
      { class: 'hero-score__main' },
      el('div', { class: 'hero-score__label' }, 'امتیاز کل شما'),
      sinceLabel
        ? el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)', color: 'var(--on-primary-soft)' } }, sinceLabel)
        : null,
      hint
        ? el('div', { class: 'hero-score__hint', style: { color: 'var(--on-primary-soft)' } }, icon('zap', 13), hint)
        : null
    ),
    rankChip
  );
}

function scoreTiles(myStats) {
  const tile = (label, value, prev, route) => {
    const diff = value - prev;
    return el(
      'button',
      { class: 'score-tile', onclick: route ? () => { location.hash = route; } : undefined },
      el('div', { class: 'score-tile__label' }, label),
      el('div', { class: 'score-tile__value' }, fa(value)),
      el(
        'div',
        { class: `score-tile__prev${diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : ''}` },
        `ماه قبل: ${fa(prev)}`,
        diff !== 0 ? el('span', {}, diff > 0 ? ` (+${fa(diff)})` : ` (−${fa(Math.abs(diff))})`) : null
      )
    );
  };
  return el(
    'div',
    { class: 'score-tiles', style: { marginBottom: 'var(--sp-4)' } },
    tile('جلسات برگزارشده', myStats.sessions, myStats.sessionsPrev, '#/working-day'),
    tile('تمرین افزوده به بانک', myStats.exercises, myStats.exercisesPrev, '#/exercises'),
    tile('رویداد پروندهٔ ثبت‌شده', myStats.events, myStats.eventsPrev, '#/working-day'),
    tile('پیگیری انجام‌شده', myStats.followups, myStats.followupsPrev, null)
  );
}

async function officeDashboard(container, { todayData, summaryData, goalData, scoring, knowledge, announcements, waitlist, followups, today, validation }) {
  const parts = [];

  parts.push(
    el(
      'div',
      { class: 'page-head' },
      el('div', { class: 'page-head__title' }, formatJalaliNumeric(todayData.date ?? tehranTodayYmd())),
      el('button', { class: 'btn btn--ghost btn--sm', onclick: () => renderDashboard(container) }, icon('refresh', 16), 'به‌روزرسانی')
    )
  );

  if (todayData.nextAppointment) {
    const next = todayData.nextAppointment;
    const staffName = todayData.perStaff.find((s) => s.staffId === next.staffId)?.staffName ?? '';
    parts.push(
      el(
        'div',
        { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)', cursor: 'pointer' }, title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } },
        icon('clock', 18),
        el('span', {}, `نوبت بعدی امروز: ساعت ${fa(tehranTimeOfIso(next.startAt))} — ${staffName}`)
      )
    );
  }

  const attendance = todayData.attendance ?? null;
  const hasAttendanceData = attendance ? attendance.present + attendance.absent > 0 : false;
  const absencePct = Math.round((todayData.absenceRate ?? 0) * 100);
  const waitingCount = Array.isArray(waitlist?.data ?? waitlist)
    ? (waitlist.data ?? waitlist).filter((w) => w.status === 'waiting' || w.status === 'called').length
    : null;

  const todosMod = await import('../my-todos.js');
  const todosCard = todosMod.canSeeTodos() ? todosMod.renderMyTodosCard() : null;
  const anCard = announcementsCard(announcements);
  if (todosCard) {
    parts.push(el('div', { class: 'dash-duo', style: { marginBottom: 'var(--sp-4)' } }, todosCard, anCard));
  } else {
    if (anCard) parts.push(anCard);
  }
  const knCard = knowledgeCard(knowledge);
  if (knCard) parts.push(knCard);

  parts.push(
    el(
      'div',
      { class: `kpi-grid${document.body.dataset.kpiStaggered ? '' : ' stagger'}`, style: { marginBottom: 'var(--sp-5)' }, ...(document.body.dataset.kpiStaggered ? {} : { dataset: { staggerOnce: '1' } }) },
      kpi('نوبت‌های امروز', fa(todayData.appointments.total), `برنامه‌ریزی‌شده ${fa(todayData.appointments.scheduled)} · لغوشده ${fa(todayData.appointments.cancelled)}`, 'primary', null, '#/appointments'),
      kpi('در انتظار حضور و غیاب', fa(todayData.pendingAttendance), 'نوبت‌های امروز بدون وضعیت', 'accent', null, '#/working-day'),
      kpi('نرخ غیبت', hasAttendanceData ? `${fa(absencePct)}٪` : '—', hasAttendanceData ? 'آمار حضور امروز' : 'هنوز حاضری امروز ثبت نشده', hasAttendanceData ? ((todayData.absenceRate ?? 0) >= KPI_ALERT_RATE ? 'error' : 'success') : 'neutral', null, '#/working-day'),
      waitingCount !== null
        ? kpi('لیست انتظار', fa(waitingCount), 'متقاضیِ در صف (در انتظار/فراخوانده)', waitingCount > 0 ? 'accent' : 'neutral', null, '#/waitlist')
        : null,
      kpi('دانش‌آموزان فعال', fa(todayData.studentsSummary.totalStudents), `در ${fa(todayData.studentsSummary.totalSchools)} مدرسه`, 'primary', null, '#/students')
    )
  );
  if (!document.body.dataset.kpiStaggered) document.body.dataset.kpiStaggered = '1';

  const scoreRows = scoring?.rows ?? [];
  if (scoreRows.length) {
    parts.push(leaderboardCard(scoreRows, 'تابلوی پیشرفت درمانگران', session.user?.staffId, scoring?.since, '#/staff'));
  }

  const fuCard = followupsDueCard(followups, today);
  if (fuCard) parts.push(fuCard);
  const agingCard = waitlistAgingCard(waitlist);
  if (agingCard) parts.push(agingCard);

  if (validation) parts.push(validationCard(validation.kpis, validation.audits));

  if (summaryData) {
    const weekHasAny = summaryData.byDay.some((d) => d.total > 0);
    if (weekHasAny) parts.push(weekTrendCard(summaryData, todayData, today));
  }

  if (goalData) parts.push(drawScreeningGoalCard(goalData));

  return parts;
}

function weekTrendCard(summaryData, todayData) {
  const maxTotal = Math.max(1, ...summaryData.byDay.map((d) => d.total));
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند ۷ روز اخیر'),
      el('span', { class: 'badge badge--neutral' }, `${formatJalaliNumeric(addDaysYmd(todayData.date ?? tehranTodayYmd(), -6))} تا ${formatJalaliNumeric(todayData.date ?? tehranTodayYmd())}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر مرکز، صبح مرور هفته: کدام روزها پر و کدام خالی بوده‌اند تا تصمیم ساعت‌بندی و ظرفیت جلسات روی داده گرفته شود.'),
    ),
    el(
      'div',
      { class: 'card__body' },
      el(
        'div',
        { class: 'spark' },
        summaryData.byDay.map((d) =>
          el(
            'div',
            { class: 'spark__col', 'aria-label': `${formatJalaliNumeric(d.date)} — ${fa(d.total)} نوبت`, role: 'img' },
            el('div', { class: 'spark__num' }, fa(d.total)),
            d.total === 0
              ? el('div', { class: 'spark__bar spark__bar--zero', style: { height: '4px', opacity: '.35' } })
              : el('div', { class: 'spark__bar', style: { height: `${Math.max(4, Math.round((d.total / maxTotal) * 72))}px` } }),
            el('div', { class: 'spark__day' }, WEEKDAY_NAMES[iranianWeekdayOfYmd(d.date)])
          )
        )
      ),
      el('div', { style: { padding: 'var(--sp-2) 0 0' } },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/reports'; } }, 'گزارش دوره', icon('chevL', 13))
      )
    )
  );
}

function leaderboardCard(rows, title, meStaffId, since = null, linkTo = null) {
  const max = Math.max(1, ...rows.map((x) => x.total));
  const body =
    rows.length === 0
      ? emptyState({
          iconName: 'users',
          title: 'درمانگری ثبت نشده است',
          hint: linkTo
            ? 'کارکنان ← افزودن همکار با نقش درمانگر'
            : 'با ثبت گزارش جلسه و کارت در کارت‌های تمرین، امتیاز می‌گیرید'
        })
      : el(
          'div',
          { class: 'lb-list' },
          rows.map((e) => {
            const isMe = e.staffId === meStaffId;
            const medal = e.rank <= 3 && e.total > 0 ? ` lb-rank--${e.rank}` : '';
            return el(
              'div',
              { class: `lb-row${isMe ? ' lb-row--me' : ''}` },
              el('span', { class: `lb-rank${medal}` }, e.total > 0 ? fa(e.rank) : '—'),
              el(
                'div',
                { class: 'lb-row__body' },
                el(
                  'div',
                  { class: 'lb-row__top' },
                  el(
                    'span',
                    { class: 'lb-row__name', title: e.fullName },
                    e.fullName,
                    isMe ? el('span', { class: 'badge badge--primary' }, 'من') : null
                  ),
                  el(
                    'div',
                    { class: 'lb-score' },
                    el('b', {}, fa(e.total)),
                    el('span', {}, 'امتیاز')
                  )
                ),
                el(
                  'div',
                  { class: 'lb-row__bar' },
                  el('div', { class: 'lb-row__fill', style: { width: `${Math.max(2, Math.round((e.total / max) * 100))}%` } })
                )
              )
            );
          })
        );

  const headBadge = since
    ? el('span', { class: 'badge badge--accent' }, `از ${formatJalaliNumeric(tehranYmdOfIso(since))}`)
    : el('span', { class: 'badge badge--accent' }, 'کل دوره');

  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('trophy', 16), title),
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' } }, headBadge, linkTo
        ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = linkTo; } }, 'مشاهدهٔ همکاران', icon('chevL', 13))
        : null)
    ),
    el('div', { class: 'card__body' }, body)
  );
}


function followupsDueCard(rows, todayYmd) {
  const open = (Array.isArray(rows) ? rows : (rows?.data ?? [])).filter((f) => (f.status === 'open' || f.status === 'in_progress') && f.dueAt);
  const dueAll = open
    .filter((f) => String(f.dueAt).slice(0, 10) <= todayYmd)
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)));
  const due = dueAll.slice(0, 6);
  if (dueAll.length === 0) return null;
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('bell', 16), 'پیگیری‌های سررسیده'),
      el('span', { class: 'badge badge--error' }, `${fa(dueAll.length)} مورد`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر و دفتر، در شروع روز: چه کسی منتظر تماس مانده تا تصمیم پیگیریِ امروز پیش از سرد شدن خانواده گرفته شود.'),
    ),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      due.map((f) => {
        const overdue = String(f.dueAt).slice(0, 10) < todayYmd;
        return el(
          'div',
          { class: 'fu-row' },
          el(
            'div',
            { class: 'fu-row__main' },
            el('div', { class: 'fu-row__title' }, f.title),
            el('div', { class: 'cell-sub' }, f.studentName ? `دانش‌آموز: ${f.studentName}` : f.assigneeName ? `مسئول: ${f.assigneeName}` : '')
          ),
          el('span', { class: `badge ${overdue ? 'badge--error' : 'badge--warning'}` }, overdue ? 'عقب‌افتاده' : 'امروز')
        );
      }),
      el('div', { style: { padding: 'var(--sp-2) 0 0' } },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/special-needs'; } }, 'پیگیری‌های معوق در نیازهای ویژه', icon('chevL', 13))
      )
    )
  );
}

function waitlistAgingCard(waitlist) {
  const rows = Array.isArray(waitlist) ? waitlist : (Array.isArray(waitlist?.data) ? waitlist.data : []);
  const active = rows.filter((w) => w.status === 'waiting' || w.status === 'called');
  if (active.length === 0) return null;
  const today = tehranTodayYmd();
  const dayDiff = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;
  const buckets = { ok: [], warn: [], late: [] };
  for (const w of active) {
    const created = String(w.createdAt ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(created)) continue;
    const days = dayDiff(created, today);
    if (days <= 7) buckets.ok.push(w);
    else if (days <= 14) buckets.warn.push(w);
    else buckets.late.push(w);
  }
  const total = buckets.ok.length + buckets.warn.length + buckets.late.length;
  if (total === 0) return null;
  const row = (label, arr, cls) =>
    el(
      'div',
      { class: 'aging-row' },
      el('span', { class: 'aging-row__label' }, label),
      el('div', { class: 'aging-row__bar' }, el('div', { class: `aging-row__fill aging-row__fill--${cls}`, style: { transform: `scaleX(${Math.max(3, Math.round((arr.length / total) * 100)) / 100})` } })),
      el('b', { class: 'aging-row__num' }, fa(arr.length))
    );
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('hourglass', 16), 'چه مدت در انتظارند؟'),
      el('span', { class: 'badge badge--neutral' }, `${fa(total)} متقاضی`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، هنگام فراخوانی لیست انتظار: چه کسی بیشترین انتظار را داشته تا تصمیم نوبت‌دهی عادلانه گرفته شود.'),
    ),
    el('div', { class: 'card__body' }, row('۰ تا ۷ روز', buckets.ok, 'ok'), row('۸ تا ۱۴ روز', buckets.warn, 'warn'), row('۱۵ روز و بیشتر', buckets.late, 'late')),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    )
  );
}

function announcementsCard(announcements) {
  const anItems = (announcements ?? []).slice(0, 3);
  const isOffice = ['manager', 'secretary'].includes(session.user?.role);

  return el(
    'div',
    { class: 'card an-card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('bell', 16), 'اطلاع‌رسانی مرکز'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای همهٔ کاربران، در لحظهٔ ورود: چه خبر تعطیلی یا تغییر برنامه اعلام شده تا تصمیم فردی دربارهٔ حضورشان درست باشد.')),
    el(
      'div',
      { class: 'card__body' },
      anItems.length
        ? anItems.map((a) =>
            el(
              'div',
              { class: 'an-item' },
              el('div', { class: 'an-item__title' }, a.title),
              el('div', { class: 'an-item__body' }, a.body),
              el('div', { class: 'cell-sub' }, a.createdByName ? a.createdByName : '')
            )
          )
        : el(
            'div',
            { class: 'an-empty' },
            illoNoAnnouncements(),
            el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0', textAlign: 'center' } },
              'اعلانی منتشر نشده است.',
              isOffice ? el('span', {}, ' — از تنظیمات ← تب «اعلان‌های مدیر» می‌توانید اعلان فعال ثبت کنید.') : null
            )
          )
    ),
    isOffice
      ? el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
          el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/settings?tab=announce'; } }, 'مدیریت اعلان‌ها', icon('chevL', 13)))
      : null
  );
}

function knowledgeCard(knowledge) {
  const knItems = (knowledge ?? []).slice(0, 4);
  const isOffice = ['manager', 'secretary'].includes(session.user?.role);

  return el(
    'div',
    { class: 'card kn-card', style: { marginBottom: 'var(--sp-4)' } },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('file', 16), 'دانش‌افزایی'), knItems.length ? el('span', { class: 'badge badge--neutral' }, `${fa(knowledge.length)} مقاله`) : null,
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر، در وقفهٔ بین جلسات: چه مطلب تازه‌ای منتشر شده تا تصمیم به‌روزرسانی دانش بالینی گرفته شود.')),
    el(
      'div',
      { class: 'card__body' },
      knItems.length
        ? knItems.map((k) =>
            el(
              'button',
              { class: 'kn-item', onclick: () => openKnowledgeReader(k) },
              el('span', { class: `kn-badge kn-badge--${k.category}` }, KNOWLEDGE_CATEGORY_LABELS[k.category] ?? k.category),
              el('span', { class: 'kn-item__title' }, k.title)
            )
          )
        : el(
            'div',
            { class: 'an-empty' },
            illoKnowledge(),
            el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0', textAlign: 'center' } },
              'هنوز محتوایی در پایگاه دانش ثبت نشده است.',
              isOffice
                ? el('button', { class: 'btn btn--ghost btn--sm', style: { marginInlineStart: 'var(--sp-2)' }, onclick: () => { location.hash = '#/settings?tab=knowledge'; } }, 'ثبت اولین نکته')
                : null
            )
          )
    )
  );
}

function infoGrid(knowledge, announcements) {
  return el(
    'div',
    { class: 'info-grid', style: { marginBottom: 'var(--sp-4)' } },
    announcementsCard(announcements),
    knowledgeCard(knowledge)
  );
}

function openKnowledgeReader(k) {
  openModal({
    title: `${KNOWLEDGE_CATEGORY_LABELS[k.category] ?? k.category} — ${k.title}`,
    wide: true,
    body: el(
      'div',
      {},
      el('div', { class: 'kn-reader' }, k.body),
      el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)' } }, k.createdByName ? `ثبت‌کننده: ${k.createdByName}` : '')
    ),
    actions: []
  });
}

function goalMini(value, label, tone) {
  return el(
    'div',
    { class: 'goal-mini' },
    el('b', { class: `goal-mini__val${tone ? ` goal-mini__val--${tone}` : ''}` }, value),
    el('span', { class: 'goal-mini__label' }, label)
  );
}

function goalRowItem(g) {
  const statusBadge =
    g.status === 'upcoming'
      ? el('span', { class: 'badge badge--neutral' }, 'شروع نشده')
      : g.status === 'past'
        ? el('span', { class: 'badge badge--neutral' }, 'پایان‌یافته')
        : el('span', { class: `badge ${g.percent >= 100 ? 'badge--success' : 'badge--primary'}` }, `${fa(g.percent)}٪`);
  const sub =
    g.status === 'upcoming'
      ? `هدف: ${fa(g.target)} سنجش — این بازه هنوز شروع نشده است`
      : g.percent >= 100
        ? `${fa(g.done)} از ${fa(g.target)} سنجش — هدف تکمیل شد`
        : `${fa(g.done)} از ${fa(g.target)} سنجش${g.remaining > 0 ? ` — ${fa(g.remaining)} باقی‌مانده` : ''}`;
  return el(
    'div',
    { class: 'goal-block' },
    el('div', { class: 'goal-head' }, el('b', {}, g.periodLabel), statusBadge),
    el(
      'div',
      { class: 'goal-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': g.percent },
      el('div', { class: 'goal-bar__fill', style: { transform: `scaleX(${Math.max(2, g.percent) / 100})` } })
    ),
    el('div', { class: 'cell-sub' }, sub)
  );
}

function drawScreeningGoalCard(goal) {
  const monthMax = Math.max(1, ...goal.months.map((m) => m.done));
  const monthlyAvg = goal.target ? goal.target / 12 : null;
  const canOpenScreening = ['manager', 'secretary'].includes(session.user?.role);
  const otherGoals = Array.isArray(goal.goals) ? goal.goals.filter((g) => g.mode !== 'year') : [];

  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('board', 16), 'سنجش روزانه — گزارش کوتاه'),
      el('span', { class: 'badge badge--primary' }, `سال ${fa(goal.jalaliYear)}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، در پایان روز غربال: چند غربال ثبت و چند مانده تا تصمیم ارجاع یا فراخوان بعدی گرفته شود.'),
    ),
    el(
      'div',
      { class: 'card__body' },
      el(
        'div',
        { class: 'goal-report' },
        goalMini(fa(goal.todayCount), 'امروز'),
        goalMini(fa(goal.weekCount), '۷ روز اخیر'),
        goalMini(fa(goal.monthCount), '۳۰ روز اخیر'),
        goalMini(goal.referralRate === null ? '—' : `${fa(goal.referralRate)}٪`, 'نرخ ارجاع سال', goal.referralRate !== null && goal.referralRate >= 15 ? 'warn' : '')
      ),
      goal.target !== null
        ? el(
            'div',
            { class: 'goal-block' },
            el(
              'div',
              { class: 'goal-head' },
              el('b', {}, `تحقق هدفگذاری: ${fa(goal.yearDone)} از ${fa(goal.target)} سنجش`),
              el('span', { class: `badge ${goal.targetPercent >= 100 ? 'badge--success' : 'badge--primary'}` }, `${fa(goal.targetPercent)}٪`)
            ),
            el(
              'div',
              { class: 'goal-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': goal.targetPercent },
              el('div', { class: 'goal-bar__fill', style: { transform: `scaleX(${Math.max(2, goal.targetPercent) / 100})` } })
            ),
            el(
              'div',
              { class: 'cell-sub' },
              goal.targetRemaining > 0
                ? `${fa(goal.targetRemaining)} سنجش دیگر تا تحقق هدف ${fa(goal.jalaliYear)}`
                : `هدف سال ${fa(goal.jalaliYear)} تکمیل شد — جمع ${fa(goal.yearDone)} سنجش`
            )
          )
        : otherGoals.length > 0
          ? null
          : el(
              'div',
              { class: 'alert alert--info goal-noset' },
              'شاخص سنجش هنوز تنظیم نشده است — از «تنظیمات ← شاخص سنجش» عدد هدف سال را وارد کنید تا نمودار تحقق اینجا ساخته شود.'
            ),
      el(
        'div',
        { class: 'spark goal-spark' },
        goal.months.map((m) =>
          el(
            'div',
            { class: 'spark__col', title: `${m.label} ${fa(goal.jalaliYear)} — ${fa(m.done)} سنجش` },
            el('div', { class: 'spark__num' }, fa(m.done)),
            el('div', {
              class: `spark__bar${monthlyAvg !== null && m.done >= monthlyAvg ? ' spark__bar--ahead' : ''}`,
              style: { height: `${Math.max(4, Math.round((m.done / monthMax) * 64))}px` }
            }),
            el('div', { class: 'spark__day' }, m.label.slice(0, 3))
          )
        )
      ),
      otherGoals.length > 0
        ? el(
            'div',
            { class: 'goal-rows' },
            el('div', { class: 'goal-rows__title' }, icon('board', 14), 'اهداف همزمان'),
            ...otherGoals.map((g) => goalRowItem(g))
          )
        : null,
      el(
        'div',
        { class: 'goal-foot' },
        el('span', { class: 'cell-sub' }, `${fa(goal.yearNormal)} عادی • ${fa(goal.yearReferrals)} ارجاع/خاص — جمع سال ${fa(goal.yearDone)}`),
        canOpenScreening
          ? el(
              'button',
              { class: 'btn btn--soft btn--sm', onclick: () => { location.hash = '#/screening'; } },
              'مشاهدهٔ سنجش روزانه'
            )
          : null
      ),
      goal.monthlyTarget !== null && !otherGoals.some((g) => g.mode === 'month')
        ? el('div', { class: 'cell-sub', style: { textAlign: 'center', marginTop: 'var(--sp-2)' } }, `هدف ماه جاری: ${fa(goal.monthlyDone)} از ${fa(goal.monthlyTarget)}`)
        : null
    )
  );
}

const FOLLOWUP_TYPE_ID = 'bbbbbbbb-8231-4000-8000-000000000001';

function validationCard(kpis, audits) {
  const isTherapistView = !kpis;
  const share = (k) => k.pct == null ? '—' : `${fa(k.pct)}٪`;
  const kpi = (numv, label, hint, route) => {
    const node = el('div', { class: 'pr-kpi', title: hint || '' },
      el('div', { class: 'pr-kpi__num' }, numv),
      el('div', { class: 'pr-kpi__label' }, label));
    if (route) {
      node.style.cursor = 'pointer';
      node.setAttribute('role', 'link');
      node.setAttribute('tabindex', '0');
      node.title = `${hint || label} — مشاهدهٔ فهرست پشتِ این عدد`;
      const go = () => { location.hash = route; };
      node.addEventListener('click', go);
      node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    return node;
  };

  const canAudit = ['manager', 'secretary'].includes(session.user?.role);

  const card = el('div', { class: 'card', dataset: { validationCard: '1' } },
    el('div', { class: 'card__head' },
      el('div', {},
        el('div', { class: 'card__title' }, icon('compass', 16), 'آیا تشخیص‌های ما درست از آب درمی‌آیند؟'),
        el('p', { class: 'hint-text', style: { margin: 'var(--sp-1) 0 0' } },
          'اثبات اعتبار تصمیم‌های بالینی برای اعتماد خانواده و اداره — چهار شاخص از دادهٔ واقعی پرونده‌ها، حسابرسی دو-ارزیاب و پیگیری ۳–۶ماهه.')),
      !isTherapistView && canAudit
        ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openCaseAuditModal() },
            icon('clipboard', 14), 'حسابرسی موردی')
        : null),
    el('div', { class: 'card__body' },
      isTherapistView
        ? el('div', { class: 'cell-sub', style: { marginBottom: 'var(--sp-2)' } },
            'نمای فقط‌خواندنی — حسابرسی موردیِ پرونده‌های شما (صاحب پرونده یا منتسب در نوبت‌ها). شاخص‌های دفتر مرکز در این نما نمی‌آید.')
        : null,
      kpis
        ? el('div', { class: 'pr-kpis' },
            kpi(share(kpis.hypothesisConvergence), 'هم‌گرایی فرضیه با تصمیم', 'از مسیرهای تصمیم‌گرفته، سهمی که با اسنپ‌شات فرضیهٔ موتور تأیید شدند', '#/students'),
            kpi(share(kpis.interventionResponse), 'پاسخ به مداخله', 'از مسیرهای دارای پراپ، سهمی که روند بهبود یا تسلط دارند', '#/reports'),
            kpi(share(kpis.reassessOnTime), 'بازنگری به‌موعود', 'از مسیرهای با موعد بازنگری سرآمده، سهمی که جلسهٔ بازنگری‌شان ثبت شده', '#/appointments'),
            kpi(kpis.startToIdentification.medianDays == null ? '—' : `${fa(Math.round(kpis.startToIdentification.medianDays))} روز`, 'شروع تا جمع‌بندی شناسایی', `میانهٔ فاصلهٔ ساخت پرونده تا اولین گزارش نتایج (${fa(kpis.startToIdentification.students)} پرونده)`, '#/students'))
        : null,
      kpis?.followups
        ? el('div', { class: 'ob-row', style: { marginTop: 'var(--sp-3)' } },
            el('div', { class: 'ob-row__main' },
              el('div', { class: 'cell-main' }, 'شاهد پیامد واقعی — فرم پیگیری ۳–۶ماهه (خانواده)'),
              el('div', { class: 'cell-sub' },
                `${fa(kpis.followups.sent)} فرم ارسال‌شده · ${fa(kpis.followups.filled)} پرشدهٔ خانواده — وعدهٔ مایگریشن 0082: پس از هر مسیر، پیامد واقعی از زبان خانواده شنیده می‌شود.`)),
            el('div', { class: 'ob-row__side' },
              el('button', { class: 'btn btn--ghost btn--sm', onclick: () => openFollowupSendModal() },
                icon('send', 14), 'ارسال به خانواده')))
        : null,
      audits.length
        ? el('div', { class: 'clx-chips', style: { marginTop: 'var(--sp-3)' } },
            ...audits.slice(0, 5).map((a) => el('span', { class: `badge ${a.agreed ? 'badge--success' : 'badge--warning'}`, title: a.note ? `${a.note} — مشاهدهٔ روایت بالینی پرونده` : 'مشاهدهٔ روایت بالینی پرونده', role: 'link', tabindex: 0, style: { cursor: 'pointer' }, onclick: () => { location.hash = `#/students/${a.studentId}?tab=narrative`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/students/${a.studentId}?tab=narrative`; } } },
              `${a.studentName} — ${a.reviewerA} / ${a.reviewerB} ${a.agreed ? '· توافق' : '· اختلاف'}`)))
        : el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)' } },
            isTherapistView
              ? 'برای پرونده‌های شما هنوز حسابرسی موردی ثبت نشده است.'
              : 'حسابرسی موردی: مرور یک پرونده توسط دو ارزیاب و ثبت سادهٔ توافق — نتیجه‌ها همین‌جا آرشیو می‌شوند.')
    )
  );
  return card;
}

function openFollowupSendModal() {
  const studentIn = el('input', { class: 'input', placeholder: 'شناسهٔ پرونده — از تب دانش‌آموزان کپی شود' });
  const sendBtn = el('button', { class: 'btn btn--primary', type: 'button' }, 'ساخت و ارسال با بات');
  let closeFn = null;
  sendBtn.addEventListener('click', async () => {
    const studentId = studentIn.value.trim();
    if (studentId.length < 8) { toast('شناسهٔ پرونده را وارد کنید (از تب دانش‌آموزان کپی شود)', 'warning'); studentIn.focus(); return; }
    sendBtn.disabled = true;
    try {
      const created = await api.post(`/api/students/${studentId}/case-events`, { eventTypeId: FOLLOWUP_TYPE_ID, values: {} });
      await api.post(`/api/case-events/${created?.data?.id}/send`, { audience: 'family' });
      toast('فرم پیگیری ۳–۶ماهه برای خانواده ارسال شد', 'success');
      if (closeFn) closeFn();
      const cardEl = document.querySelector('[data-validation-card]');
      if (cardEl) refreshValidationCard(cardEl);
    } catch (err) { toastError(err); }
    finally { sendBtn.disabled = false; }
  });
  openModal({
    title: 'شاهد پیامد واقعی — ارسال فرم پیگیری ۳–۶ماهه',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'پرونده (شناسهٔ دانش‌آموز)'), studentIn),
      el('p', { class: 'hint-text', style: { whiteSpace: 'normal' } },
        'فرم ۹پرسشی پیگیری (تمرین‌ها، خواندن/نوشتن/حساب، انگیزه، مدرسه، غیبت، ادامهٔ خدمات) برای ولیّ همان پرونده با بات بله فرستاده می‌شود؛ پاسخ روی تایم‌لاین پرونده می‌نشیند.')),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeFn = c; return sendBtn; }
    ]
  });
}

async function refreshValidationCard(cardEl) {
  try {
    const [kRes, aRes] = await Promise.all([
      api.get('/api/validation-kpis'),
      api.get('/api/case-audits')
    ]);
    if (!cardEl.isConnected || !kRes?.data) return;
    cardEl.replaceWith(validationCard(kRes.data, aRes.data ?? []));
  } catch {
  }
}

function openCaseAuditModal() {
  const studentIn = el('input', { class: 'input', placeholder: 'شناسهٔ پرونده — از تب دانش‌آموزان کپی شود' });
  const aIn = el('input', { class: 'input', placeholder: 'نام ارزیاب اول' });
  const bIn = el('input', { class: 'input', placeholder: 'نام ارزیاب دوم' });
  const agreedCb = el('input', { type: 'checkbox' });
  const noteTa = el('textarea', { class: 'textarea', rows: 2, placeholder: 'یادداشت کوتاه توافق/اختلاف (اختیاری)' });
  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button' }, 'ثبت حسابرسی');
  let closeFn = null;
  saveBtn.addEventListener('click', async () => {
    const studentId = studentIn.value.trim();
    if (studentId.length < 8) { toast('شناسهٔ پرونده را وارد کنید (از تب دانش‌آموزان کپی شود)', 'warning'); studentIn.focus(); return; }
    if (aIn.value.trim().length < 2 || bIn.value.trim().length < 2) { toast('نام هر دو ارزیاب را وارد کنید', 'warning'); return; }
    saveBtn.disabled = true;
    try {
      await api.post('/api/case-audits', {
        student_id: studentId,
        reviewer_a: aIn.value.trim(),
        reviewer_b: bIn.value.trim(),
        agreed: agreedCb.checked,
        note: noteTa.value.trim() || null
      });
      toast('حسابرسی موردی ثبت شد', 'success');
      if (closeFn) closeFn();
      const cardEl = document.querySelector('[data-validation-card]');
      if (cardEl) refreshValidationCard(cardEl);
    } catch (err) { toastError(err); }
    finally { saveBtn.disabled = false; }
  });
  openModal({
    title: 'حسابرسی موردی — مرور دو-ارزیاب',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'پرونده (شناسهٔ دانش‌آموز)'), studentIn),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'ارزیاب اول'), aIn),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'ارزیاب دوم'), bIn),
      el('label', { class: 'fidelity-row', style: { gap: 'var(--sp-2)' } }, agreedCb, ' دو ارزیاب به یک جمع‌بندی رسیدند'),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'یادداشت'), noteTa)),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeFn = c; return saveBtn; }
    ]
  });
}

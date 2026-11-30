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
import { el, icon, skeletonState, errorState, emptyState, openModal, progressRing, toast, toastError, kpi, KPI_ALERT_RATE, flashNode } from '../ui.js'; // toast/toastError گم‌شده بود: مسیر ذخیرهٔ حسابرسی بی‌بازخورد می‌افتد · ۱.۲۵.۰۵: kpi/آستانه تک‌منبع · flashNode: فلش کارت مقصد حفرهای درون‌صفحه
import { illoNoAnnouncements, illoKnowledge } from '../illustrations.js'; // — وکتورها
import { sessionTypeChip } from '../session-type.js'; // — چیپ نوع جلسه (جدول ۴) برای «برنامهٔ امروز»
import { session } from '../api.js';

const KNOWLEDGE_CATEGORY_LABELS = { tip: 'نکتهٔ آموزشی', protocol: 'پروتکل درمانی', article: 'مقاله', news: 'خبر مرکز' };

export async function renderDashboard(container) {
  /* ۱.۲۷.۹۴ — اسکلت تک‌ستونه: داشبورد (هر دو نقش) پشتهٔ کارت‌های تک‌ستونه است، نه گرید چهارکارتی؛
     اسکلت ناهم‌شکل = پرش بزرگ اول-ثانیه (CLS). همان اجزای skel با یک وارینت stack. */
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

  /* فاز F: ۱۱ GET هم‌زمان → یک GET تلفیقی /api/dashboard/kpis (یک رفت‌وبرگشت + یک بررسی auth).
     شکل پاسخ همان الگوی قبلی است؛ شکست تک‌بخش سمت سرور → null (همان قرارداد safe).
     endpointهای قدیمی هنوز زنده‌اند (انتقال تدریجی — design.md §API). */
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

  /* برای درمانگر، null بودن me یعنی شکست بارگذاری — به‌جای کارت‌های خالیِ بی‌صدا، خطا با تلاش مجدد */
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

  /* ۱.۱۱.۰ — درخواست مدیر: اعلان و دانش‌افزایی در داشبورد درمانگر هم بیاید بالا —
     اطلاع‌رسانی مرکز + دانش‌افزایی درست زیر سربرگ، پیش از کارنامهٔ امتیاز */
  /* «شروع سریع» درمانگر — تنبل: فقط پس از رسیدن داده (یا خطای هر بخش) درجا نقاشی می‌شود،
     بدون اسکلت اضافه و بدون مسدودکردن رندر داشبورد.
     ۱.۲۷.۹۴ — سه ناحیهٔ تنبلِ زیر هم (شروع سریع/برنامهٔ امروز/طرح SLD) تا رسیدن داده با
     کلاس dz-reserve جای خود را نگه می‌دارند (min-height) تا سه پرش چیدمانی زیرِ فولد صفر شود؛
     با پر شدن/خطای هر ناحیه کلاس برداشته می‌شود تا ارتفاع واقعی حکم کند. */
  const unreserve = (zone) => zone.classList.remove('dz-reserve');
  const quickZone = el('div', { class: 'dz-reserve' });
  parts.push(quickZone);
  const pendingSurveysCount = typeof myStats?.pendingSurveys?.count === 'number' ? myStats.pendingSurveys.count : null;
  loadQuickStrip(quickZone, pendingSurveysCount, () => unreserve(quickZone));

  /* «برنامهٔ امروز» درمانگر — درست زیر نوار شروع سریع؛ تنبل مثل نوار: پس از رسیدن داده درجا نقاشی می‌شود.
     data-dash-panel مقصد حفرهای KPI «جلسات امروز» است (کلیک → اسکرول + فلش همین صفحه). */
  const planZone = el('div', { class: 'dz-reserve', dataset: { dashPanel: 'today' } });
  parts.push(planZone);
  loadTodayPlan(planZone, () => unreserve(planZone));

  /* «شروع سریع طرح SLD» — شش طرح کتابخانه‌ای سیستمی از همان API قالب‌ها؛ کارت اختیاری و تنبل */
  const sldZone = el('div', { class: 'dz-reserve' });
  parts.push(sldZone);
  loadSldQuickStart(sldZone, () => unreserve(sldZone));

  /* P1 — «کتابخانهٔ مداخلات» — ناحیهٔ تنبل بعد از شروع سریع طرح؛ درمانگر واجد گیت نقش نما است */
  const libZone = el('div', { class: 'dz-reserve' });
  parts.push(libZone);
  loadLibraryCard(libZone, () => unreserve(libZone));

  /* ۱.۲۷.۸۸ — «پرونده‌های اخیر» + «پرسشنامه‌های خانواده» درمانگر، درست زیر «برنامهٔ امروز»؛
     از همان payload مایگرفته تغذیه می‌شوند (kpis.me = getMyStats — فیلدهای ADDITIVE تازهٔ
     recentCases/pendingSurveys) — بدون GET دوم. شکست کل payload پیش‌تر در renderDashboard با
     errorState + تلاش مجدد گرفته می‌شود؛ نبودِ اختیاریِ فیلد = حالت خالی رسمی. */
  parts.push(recentCasesCard(myStats));
  parts.push(pendingSurveysCard(myStats));

  const info = infoGrid(knowledge, announcements);
  if (info) parts.push(info);

  const scoreRows = scoring?.rows ?? [];
  const scoreRow = scoreRows.find((r) => r.staffId === session.user?.staffId) ?? null;
  if (scoreRow) parts.push(heroScore(scoreRow, scoreRows, scoring?.since));

  if (myStats) {
    if (myStats.missingNotes > 0) {
      /* UX-ممیزی گلایهٔ ۱: دکمه در هم‌ردیفِ متن بود و در عرض کم متن را له می‌کرد —
         اکنون متن و دکمه در بدنهٔ آلرت دو ردیف مستقل‌اند (wrap هم تضمین CSS می‌شود) */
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
          { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)', cursor: 'pointer' }, title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } } /* POLISH-3 M2 — حفر آلرت نوبت بعدی درمانگر */,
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

  if (scoreRows.length) parts.push(leaderboardCard(scoreRows, 'تابلوی پیشرفت', session.user?.staffId, scoring?.since)); // درمانگر: بدون لینک (#/staff فقط مدیر است)

  return parts;
}

/* حفر درون‌صفحه‌ای (الگوی کارت اعتبارسنجی M2): کلیک/کیبورد روی شاخص → اسکرول + فلش کارت مقصدِ همان داشبورد.
   مقصدها با data-dash-panel شناسه‌دارند — «برنامهٔ امروز» و «پرسشنامه‌های خانواده». */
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

/* «شروع سریع» درمانگر — سه شمارندهٔ کلیک‌پذیر + یک کنش برجسته، در یک ردیف kpi-grid (همان اجزای ui).
   سه GET هم‌زمان؛ شکست هر شمارنده مستقل نرم می‌شود («—»). شمارندهٔ «پاسخ‌های منتظر» از payload
   مایگرفته می‌آید (GET دوم ندارد). «جلسات امروز» به‌جای پرش به تقویم، کارت «برنامهٔ امروز» همین
   صفحه را نشانه می‌گیرد (حفر درون‌صفحه). تا پاسخ نیامده هیچ‌چیز نقاشی نمی‌شود — بدون اسکلت. */
function loadQuickStrip(zone, pendingSurveysCount = null, onDone = null) {
  const dayRange = tehranDayRange(tehranTodayYmd());
  const countOf = (p) => p.then((r) => {
    const rows = r?.data;
    return Array.isArray(rows) ? rows.length : (r?.meta?.total ?? null);
  }).catch(() => null);
  Promise.all([
    countOf(api.get(`/api/students${qs({ page: 1, page_size: 1 })}`)),
    api.get(`/api/appointments${qs({ from: dayRange.start, to: dayRange.end })}`)
      .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled').length)
      .catch(() => null),
    countOf(api.get('/api/pathway-templates'))
  ]).then(([students, todayAppts, plans]) => {
    if (!zone.isConnected) return;
    onDone?.(); // ۱.۲۷.۹۴ — رزرو ارتفاع با رسیدن داده تمام می‌شود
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

/* «برنامهٔ امروز» درمانگر — نوبت‌های امروزِ تهران از /api/appointments (سرور خودش فقط برنامهٔ همان
   درمانگر را برمی‌گرداند؛ لغوشده حذف می‌شود — همان قرارداد نوار شروع سریع). نام دانش‌آموزان از
   /api/appointments/my-students — دو GET هم‌زمان؛ شکست فهرست نام‌ها نرم می‌شود («دانش‌آموز»). */
function loadTodayPlan(zone, onDone = null) {
  const dayRange = tehranDayRange(tehranTodayYmd());
  const nameMap = api.get('/api/appointments/my-students').then((r) => {
    const map = new Map();
    for (const s of (Array.isArray(r?.data) ? r.data : [])) map.set(s.id, s);
    return map;
  }).catch(() => new Map());
  const rows = api
    .get(`/api/appointments${qs({ from: dayRange.start, to: dayRange.end })}`)
    .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled'))
    .catch(() => null);
  Promise.all([rows, nameMap]).then(([list, names]) => {
    if (!zone.isConnected) return;
    onDone?.(); // ۱.۲۷.۹۴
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

/* ردیف نوبت — بازهٔ ساعت + نوع جلسه + دانش‌آموزان + چیپ حضور (از students[].attendance)؛
   کنش‌ها: «گزارش جلسه» → روز کاری (جریان موجود) و «ارسال تکلیف» → مودال ارسال با پیش‌انتخاب
   همان دانش‌آموز (openExerciseSendModal با student اختیاری — import پویا، فقط با کلیک). */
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

/* ── ۱.۲۷.۸۸ — دو کارت تازهٔ درمانگر از payload مایگرفته (بدون GET دوم) ─────────────
   واژگان چیپ نوع فعالیت = واژه‌های جاافتادهٔ همین کدبیس (جلسه/رویداد/پرسش‌نامه/طرح/تمرین)؛
   تاریخ نسبت‌ها از relativeDayLabel (مشترک format.js) و تاریخ کامل از formatJalaliNumeric —
   قالب‌ساز تازه‌ای نوشته نمی‌شود. کلیک ردیف → پروفایل همان دانش‌آموز (#/students/:id). */
const CASE_KIND_CHIPS = { session: 'جلسه', event: 'رویداد', survey: 'پرسشنامه', plan: 'طرح', exercise: 'تمرین' };
/* فیلترهای «پرونده‌های اخیر» — همهٔ فیلترها سمت کلاینت روی همان payload مایگرفته می‌ماند
   (فیلدها: kind ∈ جلسه/رویداد/پرسشنامه/طرح/تمرین + lastAt ISO)؛ هیچ GET تازه‌ای در کار نیست. */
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

/* «پرسشنامه‌های خانواده» — در انتظارها اول و تکمیل‌شده‌ها بعد (ترتیب تازه‌به‌کهنِ سرور در هر گروه
   حفظ می‌شود). sentAt null = لینک ساخته‌شده ولی ارسال‌نشده («ارسال نشده» — هم‌واژهٔ exercise-send).
   count > items.length ← «و N مورد دیگر». بج سرِ کارت = شمار کل در انتظارها در دامنهٔ درمانگر. */
function pendingSurveysCard(stats) {
  const ps = stats?.pendingSurveys ?? null;
  const items = Array.isArray(ps?.items) ? ps.items : [];
  const count = typeof ps?.count === 'number' ? ps.count : items.length;
  const sorted = [...items].sort((a, b) => (a?.status === 'completed') - (b?.status === 'completed'));
  const rest = count - items.length;
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' }, dataset: { dashPanel: 'surveys' } }, // مقصد حفر KPI «پاسخ‌های منتظر»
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

/* ردیف پرسشنامهٔ خانواده — بازشونده: سرِ ردیف نام + وضعیت؛ بدنهٔ بازشده نام فرم، وضعیت و زمان‌ها
   را کامل نشان می‌دهد. payload این کارت لینک/توکن عمومی ندارد (پیوند عمومی فقط هنگام ارسال با
   بات ساخته می‌شود) — پس کنشِ ردیف صادقانه به رویدادهای فرم خانواده در پروندهٔ همان دانش‌آموز
   می‌رود و متن راهنما همین را می‌گوید؛ هیچ endpoint از‌ساخت‌درِ این نما صدا نمی‌شود. */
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

/* ── «شروع سریع طرح SLD» — شش طرح کتابخانه‌ای سیستمی مرکز (seed مایگریشن ۰۱۲۸/۰۱۳۰) ─────
   منبع: همان GET /api/pathway-templates که نمای «طرح درمان» می‌خواند — کلیدهای sys-*
   فیلتر می‌شوند و هر ردیف فقط به همان نما می‌رود؛ ویرایشگر طرح در نمای مقصد باز می‌شود و
   «کپی» همان طرح، نسخهٔ قابل‌ویرایش برای دانش‌آموز می‌سازد. لینک عمیقِ پیش‌انتخاب قالب در
   نمای مقصد وجود ندارد، پس به‌جای اختراع قاعدهٔ تازه، ناوبری صادقانه + راهنمای «کپی». */
const SLD_PLAN_KEYS = ['sys-sld-reading', 'sys-sld-writing', 'sys-sld-math', 'sys-wm-primary', 'sys-writing-g12', 'sys-math-g1'];

function loadSldQuickStart(zone, onDone = null) {
  api.get('/api/pathway-templates')
    .then((r) => {
      if (!zone.isConnected) return;
      const tpls = Array.isArray(r?.data) ? r.data : [];
      const rows = SLD_PLAN_KEYS.map((k) => tpls.find((t) => t?.key === k)).filter(Boolean);
      onDone?.(); // ۱.۲۷.۹۴ — هم مسیر خالی و هم مسیر کارت: رزرو ارتفاع تمام می‌شود
      if (rows.length === 0) return; // طرح‌های سیستمی در دسترس نیست — کارت اختیاری است، بی‌صدا حذف
      zone.replaceChildren(sldQuickStartCard(rows));
    })
    .catch(() => { onDone?.(); /* بی‌صدا — کارت شروع سریع اختیاری است؛ بقیهٔ داشبورد سالم می‌ماند */ });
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

/* ── P1 — «کتابخانهٔ مداخلات» روی داشبورد + بج منو ────────────────────────────────
   کارت اختیاری و تنبل: یک GET پس از رندر داشبورد با page_size=۱۰۰ — پاسخ total دارد
   (LibraryListResult) اما شمار وضعیت‌ها از status ردیف‌ها می‌آید و صفحه‌بندی/تکه‌تکه نیست؛
   اگر total از برش ۱۰۰تایی بزرگ‌تر شد فقط یادداشت بریدگی می‌آید. خطا = بی‌کارت بی‌صدا
   (بدون استپ همیشه‌باز، بدون نویز کنسول). گیت نقش کارت = همان گیت نما (manager/therapist). */

// آستانهٔ بج کهنگی شش‌ماهه — هم‌قرارداد LIBRARY_STALE_AFTER_DAYS سرور (types.ts:70)
export const LIBRARY_STALE_AFTER_DAYS = 180;

/* شمارش مدخل‌ها به تفکیک وضعیت + کهنه: منتشرشده‌ای که آخرین تازه‌سازی‌اش (updatedAt —
   publish همان را نو می‌کند؛ پروکسی صادقانهٔ publishedAt که ردیف فهرست ندارد) قدیمی‌تر از
   آستانهٔ ۱۸۰ روز باشد؛ مرز دقیقاً ۱۸۰ روز = به‌روز (هم‌قرارداد سرور: ageDays > 180).
   تاریخ ناقص/نامعتبر کهنه نمی‌کند. خالص و تست‌پذیر. */
export function libraryCardStats(rows, todayYmd = null) {
  const list = Array.isArray(rows) ? rows : [];
  const stats = { total: list.length, published: 0, draft: 0, inReview: 0, archived: 0, stale: 0 };
  const staleCut = addDaysYmd(todayYmd ?? tehranTodayYmd(), -LIBRARY_STALE_AFTER_DAYS);
  for (const r of list) {
    if (r?.status === 'published') {
      stats.published += 1;
      const refreshed = String(r?.updatedAt ?? '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(refreshed) && refreshed < staleCut) stats.stale += 1;
    } else if (r?.status === 'draft') stats.draft += 1;
    else if (r?.status === 'in_review') stats.inReview += 1;
    else if (r?.status === 'archived') stats.archived += 1;
  }
  return stats;
}

/* شمار بج منو — مدیر: مدخل در انتظار داوری؛ درمانگر: پیش‌نویسِ خودش (createdBy ردیف‌ها از
   همان یک GET مشترک در دسترس است — ارزان). ورودی تهی یا نقش دیگر → null؛ صفر → ۰
   (فراخوان با falsy بج را پنهان می‌کند). خالص و تست‌پذیر — مصرف app.js و تست. */
export function menuBadgeCount(rows, user) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return null;
  const want = user?.role === 'manager' ? 'in_review' : user?.role === 'therapist' ? 'draft' : null;
  if (!want) return null;
  let n = 0;
  for (const r of list) {
    if (r?.status !== want) continue;
    if (want === 'draft' && r?.createdBy !== user?.staffId) continue;
    n += 1;
  }
  return n;
}

/* بارگذار کارت — الگوی loadSldQuickStart: پس از رسیدن داده درجا نقاشی می‌شود؛ رزرو ارتفاع
   هم با داده و هم با خطا تمام می‌شود؛ جداشدن زون از DOM (ناوبری) نقاشی را رها می‌کند. */
function loadLibraryCard(zone, onDone = null) {
  api.get(`/api/library/entries${qs({ page_size: 100 })}`)
    .then((res) => {
      if (!zone.isConnected) return;
      const d = res?.data;
      const rows = Array.isArray(d?.items) ? d.items : [];
      onDone?.(); // ۱.۲۷.۹۴ — رزرو ارتفاع با رسیدن داده تمام می‌شود
      zone.replaceChildren(libraryDashboardCard(rows, (d?.total ?? rows.length) > rows.length));
    })
    .catch(() => { onDone?.(); /* بی‌صدا — کارت کتابخانه اختیاری است؛ بقیهٔ داشبورد سالم می‌ماند */ });
}

function libraryDashboardCard(rows, truncated = false) {
  const stats = libraryCardStats(rows);
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('book', 16), 'کتابخانهٔ مداخلات'),
      stats.inReview > 0 ? el('span', { class: 'badge badge--warning' }, `${fa(stats.inReview)} در انتظار داوری`) : null
    ),
    el(
      'div',
      { class: 'card__body', style: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' } },
      el(
        'div',
        { class: 'goal-report' },
        goalMini(fa(stats.published), 'منتشرشده'),
        goalMini(fa(stats.draft), 'پیش‌نویس'),
        goalMini(fa(stats.inReview), 'در انتظار داوری', stats.inReview > 0 ? 'warn' : '')
      ),
      stats.stale > 0
        ? el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } }, `${fa(stats.stale)} مدخل منتشرشده بیش از ${fa(LIBRARY_STALE_AFTER_DAYS)} روز تازه‌سازی نشده است — مرور و بازنگری.`)
        : null,
      truncated
        ? el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } }, 'بیش از ۱۰۰ مدخل — شمارش‌ها برش ۱۰۰تاییِ فهرست است؛ فهرست کامل در خود کتابخانه.')
        : null,
      el(
        'div',
        { style: { padding: 'var(--sp-2) 0 0' } },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/library'; } }, 'رفتن به کتابخانه', icon('chevL', 13))
      )
    )
  );
}

function heroScore(scoreRow, rows, since = null) {
  const top = Math.max(1, ...rows.map((r) => r.total));
  const isTop = scoreRow.rank === 1 && scoreRow.total > 0;
  const gap = Math.max(0, top - scoreRow.total);

  // — v1.08.0 ریورک کارت ورودی داشبورد درمانگر: حلقهٔ واقعی + نوار رتبهٔ آیکون‌دار + راهنمای فاصله تا صدر؛
  //   حذف وکتور تزئینی غالب و رفع تکرار عنوان «تابلوی پیشرفت» (لیبل کارت ← «امتیاز کل شما»)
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
    { class: 'hero-score', style: { cursor: 'pointer' }, title: 'جزئیات در گزارش دوره', onclick: () => { location.hash = '#/working-day'; } } /* POLISH-3 M2 — حفر امتیاز کل؛ مقصد واقعی درمانگر «روز کاری» است (پرش بی‌مقصد #/reports حذف شد — ممیزی UX) */,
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
        ? el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)', color: 'var(--on-primary-soft)' } }, sinceLabel) // text-3 روی primary-soft تیره ≈۳٫۴ (S1-11)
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
    /* حفر نقش‌آگاه (ممیزی UX) — #/reports برای درمانگر به #/working-day پرش می‌کند؛ مستقیم به مقصد
       واقعی می‌رویم: گزارش جلسه و رویداد پرونده در «روز کاری» ثبت می‌شوند. پیگیری نمای تجمیعی
       در دسترس درمانگر ندارد — بدون حفر (tile بدون route کلیک‌پذیر نیست). */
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
        { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)', cursor: 'pointer' }, title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } } /* POLISH-3 M2 — حفر آلرت نوبت بعدی */,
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

  /* ۱.۱۱.۰ — بازطراحی داشبورد مدیر به روایت خود مدیر:
     ① «کارهای من» کارت قهرمان صفحه است — بزرگ‌تر (دوسوم عرض) و در صدرِ داشبورد؛
     ② «اطلاع‌رسانی مرکز» بغل‌به‌بغلِ همان کارت (یک‌سوم باقی‌مانده)؛
     ③ «دانش‌افزایی» هم بیاید بالا — بلافاصله زیر ردیف قهرمان؛
     ④ کارت رویدادهای روز حذف شد — مدیران راضی نبودند و ضرورت نداشت (تقویم نوبت‌ها مرجع کامل همان داده است)؛
     ⑤ بقیهٔ ماژول‌ها (شاخص‌ها، تابلو، پیگیری‌ها، روند و هدف) زیر این سه می‌نشینند. */
  /* performance-003 (۱.۲۷.۸۳): my-todos از گراف بوت خارج شد — فقط برای نقش‌هایی که کارت
     «کارهای من» را می‌بینند با import پویا در لحظهٔ رندر می‌آید (eager_modules ۷→۶) */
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

  /* P1 — کارت «کتابخانهٔ مداخلات» — فقط مدیر (گیت نقش نما؛ منشی/ناظر کارت را نمی‌بینند) — تنبل با رزرو ارتفاع */
  if (session.user?.role === 'manager') {
    const libZone = el('div', { class: 'dz-reserve' });
    parts.push(libZone);
    loadLibraryCard(libZone, () => libZone.classList.remove('dz-reserve'));
  }

  parts.push(
    // A19: stagger فقط در mount اول نشست — هر refresh داده KPIها دوباره «می‌رقصیدند»
    el(
      'div',
      { class: `kpi-grid${document.body.dataset.kpiStaggered ? '' : ' stagger'}`, style: { marginBottom: 'var(--sp-5)' }, ...(document.body.dataset.kpiStaggered ? {} : { dataset: { staggerOnce: '1' } }) },
      /* POLISH-3 M2 — حفر گرید KPI: هر شاخص به فهرست پشتِ عددش می‌رود */
      kpi('نوبت‌های امروز', fa(todayData.appointments.total), `برنامه‌ریزی‌شده ${fa(todayData.appointments.scheduled)} · لغوشده ${fa(todayData.appointments.cancelled)}`, 'primary', null, '#/appointments'),
      kpi('در انتظار حضور و غیاب', fa(todayData.pendingAttendance), 'نوبت‌های امروز بدون وضعیت', 'accent', null, '#/working-day'),
      kpi('نرخ غیبت', hasAttendanceData ? `${fa(absencePct)}٪` : '—', hasAttendanceData ? 'آمار حضور امروز' : 'هنوز حاضری امروز ثبت نشده', hasAttendanceData ? ((todayData.absenceRate ?? 0) >= KPI_ALERT_RATE ? 'error' : 'success') : 'neutral', null, '#/working-day') /* ۱.۲۵.۰۵: مقایسه با نرخ خام و آستانهٔ مشترک — قبلاً 20 روی درصد گردشده بود */,
      waitingCount !== null
        ? kpi('لیست انتظار', fa(waitingCount), 'متقاضیِ در صف (در انتظار/فراخوانده)', waitingCount > 0 ? 'accent' : 'neutral', null, '#/waitlist')
        : null,
      kpi('دانش‌آموزان فعال', fa(todayData.studentsSummary.totalStudents), `در ${fa(todayData.studentsSummary.totalSchools)} مدرسه`, 'primary', null, '#/students')
    )
  );
  if (!document.body.dataset.kpiStaggered) document.body.dataset.kpiStaggered = '1'; /* A19 */

  const scoreRows = scoring?.rows ?? [];
  if (scoreRows.length) {
    parts.push(leaderboardCard(scoreRows, 'تابلوی پیشرفت درمانگران', session.user?.staffId, scoring?.since, '#/staff'));
  }

  const fuCard = followupsDueCard(followups, today);
  if (fuCard) parts.push(fuCard);
  const agingCard = waitlistAgingCard(waitlist);
  if (agingCard) parts.push(agingCard);

  // اعتبارسنجی بیرونی (M6 ۱.۲۷.۲۹): روایت + حفر KPI + فرم پیگیری ۳–۶ماهه + نمای درمانگرِ همان پرونده
  // fetch تنبل در renderDashboard انجام می‌شود و از پارامتر می‌آید (officeDashboard همگام است)
  if (validation) parts.push(validationCard(validation.kpis, validation.audits));

  if (summaryData) {
    /* UX-ممیزی P2: «روند ۷ روز اخیر» با همهٔ صفرها = نیم‌صفحهٔ مرده؛
       اگر در کل هفته حتی یک نوبت نبوده، کارت اصلاً رندر نمی‌شود */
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
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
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
            // C13: صفر واقعی = نقطهٔ پایهٔ کم‌رنگ، نه میلهٔ ۴px که از مقدار کم تفکیک‌ناپذیر است
            d.total === 0
              ? el('div', { class: 'spark__bar spark__bar--zero', style: { height: '4px', opacity: '.35' } })
              : el('div', { class: 'spark__bar', style: { height: `${Math.max(4, Math.round((d.total / maxTotal) * 72))}px` } }),
            el('div', { class: 'spark__day' }, WEEKDAY_NAMES[iranianWeekdayOfYmd(d.date)])
          )
        )
      ),
      /* POLISH-3 M2 — حفر: گزارش دورهٔ کامل */
      el('div', { style: { padding: 'var(--sp-2) 0 0' } },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/reports'; } }, 'گزارش دوره', icon('chevL', 13))
      )
    )
  );
}

function leaderboardCard(rows, title, meStaffId, since = null, linkTo = null) {
  const max = Math.max(1, ...rows.map((x) => x.total));
  const body =
    /* اِنتای خالی نقش‌آوار (ممیزی UX): ارجاع به ماژول «کارکنان» فقط برای دفتر معنا دارد —
       درمانگر به‌جای آن راه رشد می‌بیند (همان راهنمای امتیازِ هیرو، بدون اشاره به ماژول غیرقابل‌دسترس) */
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
        ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = linkTo; } }, 'مشاهدهٔ همکاران', icon('chevL', 13)) /* POLISH-3 M2 — حفر تابلو به کارکنان */
        : null)
    ),
    el('div', { class: 'card__body' }, body)
  );
}

/* ۱.۱۱.۰ — کارت رویدادهای روز از داشبورد مدیر حذف شد (بازخورد مدیران: ضرورتی نداشت؛
   تقویم نوبت‌ها #/appointments مرجع کامل همان داده است). تابع سازندهٔ آن و CSSهای tl-card
   همراهش نیز برداشته شدند. */

function followupsDueCard(rows, todayYmd) {
  const open = (Array.isArray(rows) ? rows : (rows?.data ?? [])).filter((f) => (f.status === 'open' || f.status === 'in_progress') && f.dueAt);
  const dueAll = open
    .filter((f) => String(f.dueAt).slice(0, 10) <= todayYmd)
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)));
  const due = dueAll.slice(0, 6); // بج از کل آرایهٔ سررسیده شمرده می‌شود، نه سقف ۶
  if (dueAll.length === 0) return null;
  return el(
    'div',
    { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
    el(
      'div',
      { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('bell', 16), 'پیگیری‌های سررسیده'),
      el('span', { class: 'badge badge--error' }, `${fa(dueAll.length)} مورد`),
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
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
      /* POLISH-3 M2 — حفر: لیست کامل پیگیری‌ها */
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
      el('div', { class: 'aging-row__bar' }, el('div', { class: `aging-row__fill aging-row__fill--${cls}`, style: { transform: `scaleX(${Math.max(3, Math.round((arr.length / total) * 100)) / 100})` } })) /* E1: scaleX به‌جای width */,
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
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، هنگام فراخوانی لیست انتظار: چه کسی بیشترین انتظار را داشته تا تصمیم نوبت‌دهی عادلانه گرفته شود.'),
    ),
    el('div', { class: 'card__body' }, row('۰ تا ۷ روز', buckets.ok, 'ok'), row('۸ تا ۱۴ روز', buckets.warn, 'warn'), row('۱۵ روز و بیشتر', buckets.late, 'late')),
    /* POLISH-3 M2 — حفر: مدیریت لیست انتظار */
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    )
  );
}

/* ۱.۱۱.۰ — کارت اطلاع‌رسانی و کارت دانش‌افزایی از هم جدا شدند تا داشبورد مدیر بتواند
   «اطلاع‌رسانی» را بغل‌به‌بغلِ «کارهای من» بگذارد و «دانش‌افزایی» را درست زیر آن ردیف بیاورد بالا.
   infoGrid (جفت دوستونهٔ دو کارت) برای داشبورد درمانگر سرِ جایش می‌ماند. */
function announcementsCard(announcements) {
  const anItems = (announcements ?? []).slice(0, 3);
  const isOffice = ['manager', 'secretary'].includes(session.user?.role);

  return el(
    'div',
    { class: 'card an-card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('bell', 16), 'اطلاع‌رسانی مرکز'),
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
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
    /* POLISH-3 M2 — حفر: مدیریت اعلان‌ها برای دفتر */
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
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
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
      el('div', { class: 'goal-bar__fill', style: { transform: `scaleX(${Math.max(2, g.percent) / 100})` } }) /* E1: scaleX به‌جای width */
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
      /* M7 POLISH-3 (۱.۲۷.۳۰) — برچسب داستان: برای کی؟ در چه لحظه‌ای؟ به کدام تصمیم؟ */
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
              el('div', { class: 'goal-bar__fill', style: { transform: `scaleX(${Math.max(2, goal.targetPercent) / 100})` } }) /* E1: scaleX به‌جای width */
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

// ─── اعتبارسنجی بیرونی — M6 POLISH-3 (۱.۲۷.۲۹): بازنویسی روایت‌دار ───
// عنوان/زیرنویس روایت + حفر چهار KPI به فهرست پشت‌شان (الگوی M2) + بخش «شاهد پیامد واقعی»
// (فرم پیگیری ۳–۶ماهه — وعدهٔ مایگریشن 0082) + نمای فقط‌خواندنی درمانگرِ همان پرونده.
const FOLLOWUP_TYPE_ID = 'bbbbbbbb-8231-4000-8000-000000000001'; // کلید ثابت seed مایگریشن 0082 (ce-followup-3m-v1)

function validationCard(kpis, audits) {
  const isTherapistView = !kpis; // باندل برای درمانگر فقط حسابرسی پرونده‌های خودش را می‌آورد (M6)
  const share = (k) => k.pct == null ? '—' : `${fa(k.pct)}٪`;
  /* حفر KPI (M6/الگوی M2): هر شاخص به فهرستِ پشتِ عددش می‌رود — مسیرِ صادقانه در همین ناوبری */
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

  /* ۱.۲۵.۰۱ — ناظر فقط-خواندن: ثبت حسابرسی (POST /api/case-audits) فقط دفتر مرکز — دکمه از اول پنهان شود */
  const canAudit = ['manager', 'secretary'].includes(session.user?.role);

  const card = el('div', { class: 'card', dataset: { validationCard: '1' } }, /* ۱.۲۱.۰: شناسه‌دار برای رفرش درجای فقط همین کارت */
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
            /* ۱.۲۷.۲۶ — M3 POLISH-3: حفر چیپ حسابرسی به روایت بالینی همان پرونده (تب «روایت بالینی» پروفایل) */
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

/* M6 POLISH-3 (۱.۲۷.۲۹) — «ارسال به خانواده»: ساخت رویداد فرم پیگیری ۳–۶ماهه و ارسال با بات بله
   (همان دو فراخوانیِ جریان ارسال چک‌لیست پروفایل: create → send با audience=family) */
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

/* ۱.۲۱.۰ — پس از ثبت حسابرسی فقط همین کارت درجا تازه می‌شود (دو GET کوچک؛ بدون اسکلت،
   بدون پرش اسکرول، بدون رقص دوبارهٔ بقیهٔ کارت‌های داشبورد) —
   جایگزین renderDashboard(#view) که کل داشبورد را با اسکلت از صفر می‌ساخت */
async function refreshValidationCard(cardEl) {
  try {
    const [kRes, aRes] = await Promise.all([
      api.get('/api/validation-kpis'),
      api.get('/api/case-audits')
    ]);
    if (!cardEl.isConnected || !kRes?.data) return;
    cardEl.replaceWith(validationCard(kRes.data, aRes.data ?? []));
  } catch {
    /* بی‌صدا — ثبت حسابرسی موفق بوده؛ کارت با دادهٔ فعلی می‌ماند */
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
      if (cardEl) refreshValidationCard(cardEl); // — فقط کارت اعتبارسنجی؛ کل داشبورد سرجایش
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

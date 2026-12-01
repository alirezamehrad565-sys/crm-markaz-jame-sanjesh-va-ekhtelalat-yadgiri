import { api, qs } from '../api.js';
import { csvRow, csvTable, downloadCsv } from '../csv-rtl.js';
import { fa, addDaysYmd, formatJalaliNumeric, iranianWeekdayOfYmd, tehranTodayYmd, toJalali, WEEKDAY_NAMES } from '../format.js';
import { el, icon, skeletonState, errorState, dataTable, emptyState, toast, kpi, KPI_ALERT_RATE, statusBadge, markScrollable } from '../ui.js';
import { jalaliDateInput } from '../jalali-picker.js';
import { barChart, donut, hbars, deferredChart } from '../charts.js';

const local = {
  from: null,
  to: null,
  mode: 'periodic'
};

function defaultRange() {
  const today = tehranTodayYmd();
  return { from: addDaysYmd(today, -29), to: today };
}

let renderGen = 0;

export async function renderReports(container) {
  ++renderGen;
  if (!local.from || !local.to) {
    const d = defaultRange();
    local.from = d.from;
    local.to = d.to;
  }

  const modeSeg = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'نوع گزارش', style: { marginBottom: 'var(--sp-4)' } },
    el('button', { class: 'tab', type: 'button', role: 'tab', 'data-mode': 'periodic', onclick: () => switchMode('periodic') }, 'گزارش دوره'),
    el('button', { class: 'tab', type: 'button', role: 'tab', 'data-mode': 'advanced', onclick: () => switchMode('advanced') }, 'تحلیل پیشرفته'),
    el('button', { class: 'tab', type: 'button', role: 'tab', 'data-mode': 'attendance', onclick: () => switchMode('attendance') }, 'حضور و غیاب همکاران')
  );
  markScrollable(modeSeg);
  function syncTabs() {
    modeSeg.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.mode === local.mode;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
  }

  const zone = el('div', {});
  container.replaceChildren(modeSeg, zone);

  async function switchMode(mode) {
    if (local.mode === mode && zone.querySelector('.report-content')) { syncTabs(); return; }
    local.mode = mode;
    syncTabs();
    await mountMode();
  }

  async function mountMode() {
    const myGen = ++renderGen;
    syncTabs();
    zone.replaceChildren(skeletonState('table', 6));
    const view = local.mode === 'advanced' ? buildAdvancedView(zone)
      : local.mode === 'attendance' ? buildAttendanceView(zone)
      : buildView(zone);
    try {
      zone.replaceChildren(view.root);
      await view.load(myGen);
    } catch (err) {
      if (myGen !== renderGen || !zone.isConnected) return;
      zone.replaceChildren(errorState(err, () => mountMode()));
    }
  }

  await mountMode();
}


function buildView(zone) {
  const content = el('div', { class: 'report-content' });

  const fromWidget = jalaliDateInput({ value: local.from, allowClear: false, onChange: applyRange });
  const toWidget = jalaliDateInput({ value: local.to, allowClear: false, onChange: applyRange });

  function applyRange() {
    const from = fromWidget.getYmd();
    const to = toWidget.getYmd();
    if (!from || !to) return;
    if (from > to) {
      toast('بازهٔ نامعتبر: «از تاریخ» بعد از «تا تاریخ» است', 'warning');
      return;
    }
    local.from = from;
    local.to = to;
    load();
  }

  const preset = (days, label) => el('button', {
    class: 'btn btn--ghost btn--sm',
    onclick: () => {
      const today = tehranTodayYmd();
      local.from = addDaysYmd(today, -(days - 1));
      local.to = today;
      fromWidget.setYmd?.(local.from);
      toWidget.setYmd?.(local.to);
      load();
    }
  }, label);

  const bar = el('div', { class: 'toolbar rpt-toolbar print-hide' },
    el('div', { class: 'rpt-presets' },
      preset(7, '۷ روز'),
      preset(30, '۳۰ روز'),
      preset(90, '۹۰ روز')),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'از'),
      fromWidget.root),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'تا'),
      toWidget.root),
    el('div', { class: 'spacer' }),
    el('div', { class: 'rpt-actions' },
      el('button', { class: 'btn btn--soft btn--sm', onclick: () => load() }, icon('refresh', 16), 'به‌روزرسانی'),
      el('button', { class: 'btn btn--primary btn--sm', onclick: () => window.print() }, icon('printer', 16), 'چاپ گزارش'))
  );

  const root = el('div', {},
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'گزارش دوره'),
      el('span', { class: 'badge badge--neutral', dataset: { range: '1' } })
    ),
    bar,
    content
  );
  const rangeBadge = root.querySelector('[data-range="1"]');

  async function load(parentGen = null) {
    const myGen = parentGen ?? ++renderGen;
    content.setAttribute('aria-busy', 'true');
    content.classList.add('is-loading');
    let report;
    try {
      report = (await api.get(`/api/reports${qs({ from: local.from, to: local.to })}`)).data;
    } catch (err) {
      if (myGen !== renderGen || !content.isConnected) return;
      content.classList.remove('is-loading');
      content.removeAttribute('aria-busy');
      content.replaceChildren(errorState(err, () => load()));
      return;
    }
    if (myGen !== renderGen || !content.isConnected) return;
    content.classList.remove('is-loading');
    content.removeAttribute('aria-busy');
    rangeBadge.textContent = `${WEEKDAY_NAMES[iranianWeekdayOfYmd(local.from)]} ${formatJalaliNumeric(local.from)} — ${formatJalaliNumeric(local.to)}`;
    content.replaceChildren(buildPeriodicBody(report));
  }

  return { root, load };
}

function buildPeriodicBody(r) {
  const pct = (v) => `${fa(Math.round((v ?? 0) * 100))}٪`;
  const ratePct = (rate, markedCount) => markedCount > 0 ? pct(rate) : '—';
  const fa1 = (v) => fa(Math.round((v ?? 0) * 10) / 10);
  const kpiGrid = el('div', { class: 'kpi-grid kpi-grid--rpt', style: { marginBottom: 'var(--sp-5)' } },
    kpi('نوبت‌های بازه', r.appointments.total, `روزانه ${fa(r.appointments.avgPerDay)}`, 'primary', null, '#/appointments'),
    kpi('مجموع ساعت جلسات', r.appointments.hours, 'جلسات برنامه‌ریزی‌شده', 'accent'),
    kpi('نرخ لغو', r.appointments.total > 0 ? pct(r.appointments.cancellationRate) : '—', `${fa(r.appointments.cancelled)} نوبت لغوشده`, r.appointments.cancellationRate >= KPI_ALERT_RATE ? 'error' : 'neutral'),
    kpi('نرخ غیبت دانش‌آموز', ratePct(r.attendance.absenceRate, r.attendance.present + (r.attendance.late ?? 0) + r.attendance.absent), `${fa(r.attendance.absent)} غیبت از ${fa(r.attendance.present + (r.attendance.late ?? 0) + r.attendance.absent)} جلسه`, (r.attendance.present + (r.attendance.late ?? 0) + r.attendance.absent) === 0 ? 'neutral' : r.attendance.absenceRate >= KPI_ALERT_RATE ? 'error' : 'success', null, '#/working-day'),
    kpi('میانگین انتظار تا نوبت', r.waitSchedule.avgDays, r.waitSchedule.scheduled > 0 ? `${fa(r.waitSchedule.scheduled)} نوبت‌دهی از لیست انتظار` : 'نوبت‌دهی از لیست انتظار در این بازه ثبت نشده', 'primary', (v) => `${fa1(v)} روز`, '#/waitlist'),
    kpi('میانگین جلسات هر دانش‌آموز', r.perStudent.avgSessions, r.perStudent.students > 0 ? `${fa(r.perStudent.sessions)} جلسه · ${fa(r.perStudent.students)} دانش‌آموز` : 'جلسه‌ای در این بازه ثبت نشده', 'accent', (v) => fa1(v)),
    kpi('نمرهٔ تولید محتوای تیم', r.practical.score, `تولید ${fa(r.practical.exercises)} کارت · ${fa(r.practical.templates)} قالب · ${fa(r.practical.forms)} فرم`, 'success', null, '#/exercises'),
    kpi('دانش‌آموزان جدید', r.newStudents, 'ثبت‌نام در این بازه', 'primary', null, '#/students'),
    kpi('حضور همکاران', ratePct(r.staffAttendance.attendanceRate, r.staffAttendance.present ?? 0), `${fa(r.staffAttendance.absent + r.staffAttendance.leave + r.staffAttendance.sick)} روز عدم حضور`, 'neutral', null, '#/staff')
  );

  const points = r.byDay.map((p) => ({ date: jalaliTick(p.date), total: p.total, cancelled: p.cancelled }));
  const CHART_WINDOW = 14;
  let chartMode = points.length > CHART_WINDOW ? 'recent' : 'all';
  const chartMount = el('div', {});
  function drawTrend() {
    const shown = chartMode === 'recent' ? points.slice(-CHART_WINDOW) : points;
    chartMount.replaceChildren(deferredChart(() => barChart({ points: shown }), { reserveH: 170 }));
  }
  drawTrend();
  let trendToggle = null;
  if (points.length > CHART_WINDOW) {
    trendToggle = el('div', { class: 'tl-filters', style: { marginBottom: 'var(--sp-3)' } },
      el('button', { class: 'chip is-active', type: 'button', 'data-mode': 'recent', onclick: () => { chartMode = 'recent'; syncTrendToggle(); drawTrend(); } }, '۱۴ روز اخیر'),
      el('button', { class: 'chip', type: 'button', 'data-mode': 'all', onclick: () => { chartMode = 'all'; syncTrendToggle(); drawTrend(); } }, `کل بازه (${fa(points.length)} روز)`));
    function syncTrendToggle() {
      trendToggle.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c.dataset.mode === chartMode));
    }
  }
  const trendCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند روزانه نوبت‌ها'),
      el('span', { class: 'badge badge--neutral' }, chartMode === 'recent' && points.length > CHART_WINDOW
        ? '۱۴ روز اخیر از بازه'
        : `${formatJalaliNumeric(r.from)} تا ${formatJalaliNumeric(r.to)}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام چیدمان برنامهٔ هفته: کدام روزها اوج و افت دارند تا تصمیم ظرفیت و پذیرش تنظیم شود.'),
    ),
    el('div', { class: 'card__body' }, trendToggle, chartMount)
  );

  const attDonut = deferredChart(() => donut({
    segments: [
      { label: 'حاضر', value: r.attendance.present, tone: 'success' },
      { label: 'تأخیر', value: r.attendance.late ?? 0, tone: 'warning' },
      { label: 'غایب', value: r.attendance.absent, tone: 'error' },
      { label: 'در انتظار', value: r.attendance.pending, tone: 'info' },
      { label: 'لغوشده', value: r.attendance.cancelled, tone: 'neutral' }
    ],
    centerLabel: 'حضور'
  }), { reserveH: 190 });
  const donutCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'وضعیت حضور دانش‌آموزان'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور دوره: چه کسانی غیبت تکراری دارند تا تصمیم گفت‌وگو با خانواده گرفته شود.')),
    el('div', { class: 'card__body' }, attDonut),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/working-day'; } }, 'بورد جلسات روز', icon('chevL', 13))
    )
  );

  const staffCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'بار کاری همکاران'),
      el('span', { class: 'badge badge--neutral' }, 'تعداد جلسه در بازه'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام توزیع پروندهٔ تازه: بار هر همکار چند است تا تصمیم تقسیم کار عادلانه گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      r.perStaff.length === 0
        ? emptyState({ iconName: 'users', title: 'نوبتی در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از ثبت نوبت‌های تازه همین‌جا را ببینید.' })
        : deferredChart(() => hbars({
            items: r.perStaff.map((s) => ({
              label: s.staffName,
              value: s.sessions,
              hint: `${fa(s.hours)} ساعت · ${fa(s.cancelled)} لغوشده`,
              tone: 'accent'
            })),
            valueFormatter: (v) => fa(v)
          }), { reserveH: Math.max(1, r.perStaff.length) * 56 + 16 })
    ),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/staff'; } }, 'مدیریت کارکنان', icon('chevL', 13))
    )
  );

  const schoolsCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'مدارس مبدأ دانش‌آموزان'),
      el('span', { class: 'badge badge--neutral' }, 'فقط مدارس دارای دانش‌آموز'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در گزارش فصلی: از کدام مدارس مراجعه بیشتر است تا تصمیم همکاری با همان مدارس گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      r.schools.length === 0
        ? emptyState({ iconName: 'school', title: 'دانش‌آموزی با مدرسه ثبت‌شده نیست', hint: 'مدرسهٔ هر دانش‌آموز را از «دانش‌آموزان ← ویرایش» انتخاب کنید تا این‌جا شمرده شود.' })
        : dataTable({
            columns: [
              { key: 'name', label: 'مدرسه', render: (s) => el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'دانش‌آموزان این مدرسه', onclick: () => { location.hash = `#/students?school_id=${encodeURIComponent(s.schoolId)}`; } }, s.name) },
              { key: 'students', label: 'دانش‌آموز', render: (s) => fa(s.students), align: 'end' }
            ],
            rows: r.schools
          })
    )
  );

  const topStudentsCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'پرتکرارترین دانش‌آموزان'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام مرور پوشش خدمات: چه کسانی بیشترین مراجعه را دارند تا تصمیم ادامهٔ مسیر درمانشان گرفته شود.')),
    el('div', { class: 'card__body' },
      r.topStudents.length === 0
        ? emptyState({ iconName: 'student', title: 'جلسه‌ای در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از برگزاری جلسه‌ها همین‌جا را ببینید.' })
        : dataTable({
            columns: [
              { key: 'studentName', label: 'دانش‌آموز' },
              { key: 'sessions', label: 'جلسات', render: (s) => fa(s.sessions) },
              { key: 'absents', label: 'غیبت', render: (s) => s.absents > 0 ? el('span', { class: 'badge badge--error' }, fa(s.absents)) : fa(0) },
              { key: 'go', label: 'پروفایل', align: 'end', render: (s) => s.studentId
                ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'پروفایل', 'aria-label': `پروفایل ${s.studentName ?? 'دانش‌آموز'}`, onclick: () => { location.hash = `#/students/${s.studentId}`; } }, icon('user', 15))
                : el('span', { class: 'cell-sub', title: 'دانش‌آموز این رکورد حذف شده است' }, '—') }
            ],
            rows: r.topStudents
          })
    )
  );

  const tagsCard = r.topTags.length > 0
    ? el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'برچسب‌های پرتکرار'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور بایگانی: کدام موضوعها تکرار می‌شوند تا تصمیم محتوای دانش‌افزایی گرفته شود.')),
        el('div', { class: 'card__body', style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' } },
          r.topTags.map((t) => el('span', { class: 'badge badge--neutral', role: 'link', tabindex: 0, style: { cursor: 'pointer' }, title: `برچسب «${t.name}» (${t.category}) — مشاهدهٔ دانش‌آموزان`, onclick: () => { location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; } } }, `${t.name} · ${fa(t.count)}`))
        )
      )
    : null;

  const centerKpiMount = el('div', {});
  void import('./center-kpi.js').then((m) => m.renderCenterKpi(centerKpiMount, { embedded: true })).catch(() => {});

  return el('div', {},
    kpiGrid,
    el('div', { class: 'report-grid' }, trendCard, donutCard),
    el('div', { class: 'report-grid' }, staffCard, schoolsCard),
    el('div', { class: 'report-grid' }, topStudentsCard, tagsCard),
    el('div', { class: 'card__head', style: { marginTop: 'var(--sp-5)' } },
      el('div', { class: 'card__title' }, icon('trendingUp', 16), 'شاخص‌های مرکز'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در بازبینی دوره‌ای: کدام شاخص افت کرده تا تصمیم اصلاحی دربارهٔ نوبت‌دهی و منابع گرفته شود.')),
    centerKpiMount,
    el('div', { class: 'print-footer', style: { marginTop: 'var(--sp-5)', color: 'var(--text-3)', fontSize: 'var(--fs-xs)' } },
      `تاریخ تهیه: ${formatJalaliNumeric(tehranTodayYmd())} — سامانه مرکز جامع`)
  );
}

function jalaliTick(ymd) {
  const [gy, gm, gd] = ymd.split('-').map(Number);
  const j = toJalali(gy, gm, gd);
  const pad = (n) => String(n).padStart(2, '0');
  return `${fa(pad(j.jd))} ${JALALI_MONTHS_SHORT[j.jm - 1] ?? ''}`;
}

const JALALI_MONTHS_SHORT = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];


function buildAdvancedView(zone) {
  const content = el('div', { class: 'report-content' });
  let currentAdv = null;

  const pct = (v) => (v === null || v === undefined) ? '—' : `${fa(Math.round(v * 100))}٪`;
  const days = (v) => (v === null || v === undefined) ? '—' : `${fa(v)} روز`;

  const fromWidget = jalaliDateInput({ value: local.from, allowClear: false, onChange: applyRange });
  const toWidget = jalaliDateInput({ value: local.to, allowClear: false, onChange: applyRange });
  function applyRange() {
    const from = fromWidget.getYmd();
    const to = toWidget.getYmd();
    if (!from || !to) return;
    if (from > to) {
      toast('بازهٔ نامعتبر: «از تاریخ» بعد از «تا تاریخ» است', 'warning');
      return;
    }
    local.from = from;
    local.to = to;
    load();
  }
  const preset = (daysN, label) => el('button', {
    class: 'btn btn--ghost btn--sm',
    onclick: () => {
      const today = tehranTodayYmd();
      local.from = addDaysYmd(today, -(daysN - 1));
      local.to = today;
      fromWidget.setYmd?.(local.from);
      toWidget.setYmd?.(local.to);
      load();
    }
  }, label);

  const bar = el('div', { class: 'toolbar rpt-toolbar print-hide' },
    el('div', { class: 'rpt-presets' },
      preset(30, '۳۰ روز'),
      preset(90, '۹۰ روز'),
      preset(180, '۶ ماه')),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'از'),
      fromWidget.root),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'تا'),
      toWidget.root),
    el('div', { class: 'spacer' }),
    el('div', { class: 'rpt-actions' },
      el('button', { class: 'btn btn--soft btn--sm', onclick: () => currentAdv ? exportCsv(currentAdv) : null }, icon('download', 16), 'خروجی CSV'))
  );

  const root = el('div', {},
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'تحلیل پیشرفته'),
      el('span', { class: 'badge badge--neutral', dataset: { range: '1' } })
    ),
    bar,
    content
  );
  const rangeBadge = root.querySelector('[data-range="1"]');

  async function load(parentGen = null) {
    const myGen = parentGen ?? ++renderGen;
    content.setAttribute('aria-busy', 'true');
    content.classList.add('is-loading');
    let adv;
    try {
      adv = (await api.get(`/api/reports/advanced${qs({ from: local.from, to: local.to })}`)).data;
    } catch (err) {
      if (myGen !== renderGen || !content.isConnected) return;
      content.classList.remove('is-loading');
      content.removeAttribute('aria-busy');
      content.replaceChildren(errorState(err, () => load()));
      return;
    }
    if (myGen !== renderGen || !content.isConnected) return;
    content.classList.remove('is-loading');
    content.removeAttribute('aria-busy');
    currentAdv = adv;
    rangeBadge.textContent = `${formatJalaliNumeric(adv.from)} — ${formatJalaliNumeric(adv.to)}`;
    content.replaceChildren(buildAdvancedBody(adv, pct, days));
  }

  return { root, load };
}

function buildAdvancedBody(adv, pct, days) {
  const kpiGrid = el('div', { class: 'kpi-grid kpi-grid--rpt', style: { marginBottom: 'var(--sp-5)' } },
    kpi('پوشش گزارش پرونده', pct(adv.assessments.coverageRate), `${fa(adv.assessments.withAny)} از ${fa(adv.assessments.activeStudents)} پروندهٔ فعال`, 'primary'),
    kpi('پوشش گزارش جلسه', pct(adv.sessionNotes.coverageRate), `${fa(adv.sessionNotes.withNote)} از ${fa(adv.sessionNotes.sessions)} جلسه`, 'accent'),
    kpi('نرخ تبدیل لیست انتظار', pct(adv.waitlist.conversionRate), `${fa(adv.waitlist.admitted)} پذیرش · ${fa(adv.waitlist.open)} در صف`, 'neutral'),
    kpi('میانگین انتظار تا پذیرش', days(adv.waitlist.avgWaitDays), `${fa(adv.waitlist.total)} متقاضی کل`, 'primary'),
    kpi('پیگیری‌های معوق', fa(adv.followups.overdue), `${fa(adv.followups.open)} باز · تکمیل ${pct(adv.followups.completionRate)}`, adv.followups.overdue > 0 ? 'error' : 'success'),
    kpi('مصوبات کمیسیون', pct(adv.committee.approvalRate), `${fa(adv.committee.heldMeetings)} جلسهٔ برگزارشده`, 'accent')
  );

  const weeklyCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند هفتگی جلسات'),
      el('span', { class: 'badge badge--neutral' }, `${formatJalaliNumeric(adv.from)} تا ${formatJalaliNumeric(adv.to)}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در مقایسهٔ هفته‌ها: رشد یا افت جلسات کجاست تا تصمیم برنامهٔ ظرفیت بعدی گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      deferredChart(() => barChart({
        points: adv.weeks.map((w) => ({
          date: jalaliTick(w.weekStart),
          total: w.sessions,
          cancelled: w.cancelled
        }))
      }), { reserveH: 170 }),
      adv.weeks.length > 0
        ? el('p', { class: 'kpi__sub', style: { marginTop: 'var(--sp-2)' } }, 'هر ستون: جلسات هفته (شنبه‌محور) — بخش روشن: لغوشده')
        : null
    )
  );

  const funnelDonut = deferredChart(() => donut({
    segments: [
      { label: 'در صف', value: adv.waitlist.open, tone: 'warning' },
      { label: 'نوبت‌داده‌شده', value: adv.waitlist.scheduled, tone: 'primary' },
      { label: 'پذیرش‌شده', value: adv.waitlist.admitted, tone: 'success' },
      { label: 'ردشده', value: adv.waitlist.rejected, tone: 'error' },
      { label: 'عدم حضور', value: adv.waitlist.noShow, tone: 'accent' },
      { label: 'لغوشده', value: adv.waitlist.cancelled, tone: 'neutral' }
    ],
    centerLabel: 'لیست انتظار'
  }), { reserveH: 190 });
  const funnelCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'قیف لیست انتظار — کل تاریخ'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام سنجش پذیرش: خانواده‌ها در کدام مرحلهٔ قیف می‌مانند تا تصمیم بازکردن گلوگاه جذب گرفته شود.')),
    el('div', { class: 'card__body' },
      adv.waitlist.total === 0
        ? emptyState({ iconName: 'clock', title: 'متقاضی‌ای ثبت نشده', hint: 'متقاضی‌های لیست انتظار از ماژول «لیست انتظار» ثبت می‌شوند.' })
        : funnelDonut
    ),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    )
  );

  const weeksTable = dataTable({
    columns: [
      { label: 'هفته (شنبه)', render: (w) => formatJalaliNumeric(w.weekStart) },
      { label: 'جلسات', render: (w) => fa(w.sessions) },
      { label: 'برگزارشده', render: (w) => fa(w.completed) },
      { label: 'لغوشده', render: (w) => fa(w.cancelled) },
      { label: 'نرخ حضور', render: (w) => w.attendanceRate === null ? '—' : pct(w.attendanceRate) }
    ],
    rows: [...adv.weeks].reverse(),
    empty: emptyState({ iconName: 'calendar', title: 'هفته‌ای در این بازه نیست', hint: 'بازهٔ گزارش را عوض کنید تا هفته‌های دیگر بیاید.' })
  });
  const weeksCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'جزئیات هفته‌ها'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، در پیگیری قیف: هر هفته چند فراخوان و پذیرش بوده تا تصمیم اقدام هفتهٔ بعد گرفته شود.')),
    el('div', { class: 'card__body' }, weeksTable.root ?? weeksTable)
  );

  return el('div', {},
    kpiGrid,
    el('div', { class: 'report-grid' }, weeklyCard, funnelCard),
    weeksCard
  );
}

function exportCsv(adv) {
  const lines = [];
  lines.push(csvRow(['# روند هفتگی']));
  lines.push(...csvTable([
    ['هفته (شنبه)', 'جلسات', 'برگزارشده', 'لغوشده', 'نرخ حضور'],
    ...adv.weeks.map((w) => [w.weekStart, w.sessions, w.completed, w.cancelled, w.attendanceRate ?? ''])
  ]));
  lines.push('');
  lines.push(csvRow(['# قیف لیست انتظار']));
  lines.push(...csvTable([
    ['کل', 'در صف', 'نوبت‌داده‌شده', 'پذیرش‌شده', 'ردشده', 'عدم حضور', 'لغوشده', 'میانگین انتظار (روز)', 'نرخ تبدیل'],
    [adv.waitlist.total, adv.waitlist.open, adv.waitlist.scheduled, adv.waitlist.admitted, adv.waitlist.rejected, adv.waitlist.noShow, adv.waitlist.cancelled, adv.waitlist.avgWaitDays ?? '', adv.waitlist.conversionRate ?? '']
  ]));
  lines.push('');
  lines.push(csvRow(['# پوشش‌ها']));
  lines.push(...csvTable([
    ['پوشش گزارش پرونده', adv.assessments.withAny, adv.assessments.activeStudents, adv.assessments.coverageRate ?? ''],
    ['پوشش گزارش جلسه', adv.sessionNotes.withNote, adv.sessionNotes.sessions, adv.sessionNotes.coverageRate ?? ''],
    ['مصوبات کمیسیون', adv.committee.approved, adv.committee.itemsTotal, adv.committee.approvalRate ?? '']
  ]));

  downloadCsv(`advanced-report-${adv.from}_${adv.to}`, lines);
  toast('فایل CSV دانلود شد', 'success');
}


const STAFF_ATT_LABEL = { present: 'حاضر', absent: 'غایب', late: 'تأخیر', leave: 'مرخصی', sick: 'بیماری' };
const STAFF_ATT_SYM = { present: '✓', absent: 'غ', late: 'ت', leave: 'م', sick: 'ب' };
const STAFF_ATT_TONE = { present: 'success', absent: 'error', late: 'warning', leave: 'info', sick: 'accent' };
const STAFF_ROLE_FA = { manager: 'مدیر', therapist: 'درمانگر', secretary: 'منشی', supervisor: 'ناظر' };

function attCell(st) {
  if (!st) return el('span', { class: 'cell-sub', title: 'ثبت‌نشده' }, '—');
  return el('span', { class: `badge badge--${STAFF_ATT_TONE[st] ?? 'neutral'}`, title: STAFF_ATT_LABEL[st] ?? st }, STAFF_ATT_SYM[st] ?? '—');
}

function buildStaffWorkdaysMap(workHours) {
  const map = new Map();
  for (const wh of workHours ?? []) {
    if (!wh?.staffId || typeof wh.weekday !== 'number') continue;
    if (!map.has(wh.staffId)) map.set(wh.staffId, new Set());
    map.get(wh.staffId).add(wh.weekday);
  }
  return map;
}

function buildAttendanceModel(from, to, activeStaff, records, workdaysMap) {
  const days = [];
  let cur = from;
  while (cur <= to && days.length < 400) { days.push(cur); cur = addDaysYmd(cur, 1); }
  const cell = new Map();
  for (const r of records) cell.set(`${r.staffId}|${r.date}`, r.status);
  const people = activeStaff.map((s) => {
    const wd = workdaysMap?.get(s.id);
    const scopedDays = wd && wd.size > 0 ? days.filter((d) => wd.has(iranianWeekdayOfYmd(d))) : days;
    const counts = { present: 0, absent: 0, late: 0, leave: 0, sick: 0, unmarked: 0 };
    const marks = scopedDays.map((d) => {
      const st = cell.get(`${s.id}|${d}`);
      if (!st) { counts.unmarked++; return null; }
      counts[st] = (counts[st] ?? 0) + 1;
      return st;
    });
    return { id: s.id, name: s.fullName ?? '', role: s.role ?? '', days: scopedDays, marks, counts };
  });
  return { from, to, days, people };
}

function buildAttendanceView(zone) {
  const content = el('div', { class: 'report-content' });
  let currentAtt = null;

  const fromWidget = jalaliDateInput({ value: local.from, allowClear: false, onChange: applyRange });
  const toWidget = jalaliDateInput({ value: local.to, allowClear: false, onChange: applyRange });
  function applyRange() {
    const from = fromWidget.getYmd();
    const to = toWidget.getYmd();
    if (!from || !to) return;
    if (from > to) {
      toast('بازهٔ نامعتبر: «از تاریخ» بعد از «تا تاریخ» است', 'warning');
      return;
    }
    local.from = from;
    local.to = to;
    load();
  }
  const preset = (daysN, label) => el('button', {
    class: 'btn btn--ghost btn--sm',
    onclick: () => {
      const today = tehranTodayYmd();
      local.from = addDaysYmd(today, -(daysN - 1));
      local.to = today;
      fromWidget.setYmd?.(local.from);
      toWidget.setYmd?.(local.to);
      load();
    }
  }, label);

  const bar = el('div', { class: 'toolbar rpt-toolbar print-hide' },
    el('div', { class: 'rpt-presets' },
      preset(7, '۷ روز'),
      preset(30, '۳۰ روز'),
      preset(90, '۹۰ روز')),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'از'),
      fromWidget.root),
    el('div', { class: 'rpt-field' },
      el('span', { class: 'rpt-field__label' }, 'تا'),
      toWidget.root),
    el('div', { class: 'spacer' }),
    el('div', { class: 'rpt-actions' },
      el('button', { class: 'btn btn--soft btn--sm', onclick: () => currentAtt ? exportAttendanceCsv(currentAtt) : null }, icon('download', 16), 'خروجی CSV'))
  );

  const root = el('div', {},
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'حضور و غیاب همکاران'),
      el('span', { class: 'badge badge--neutral', dataset: { range: '1' } })
    ),
    bar,
    content
  );
  const rangeBadge = root.querySelector('[data-range="1"]');

  async function load(parentGen = null) {
    const myGen = parentGen ?? ++renderGen;
    content.setAttribute('aria-busy', 'true');
    content.classList.add('is-loading');
    let model;
    try {
      const [staffRes, recRes, whRes] = await Promise.all([
        api.get('/api/staff'),
        api.get(`/api/staff-attendance${qs({ from: local.from, to: local.to })}`),
        api.get('/api/working-hours')
      ]);
      model = buildAttendanceModel(
        local.from,
        local.to,
        (staffRes.data ?? []).filter((s) => s.active),
        recRes.data ?? [],
        buildStaffWorkdaysMap(whRes.data ?? [])
      );
    } catch (err) {
      if (myGen !== renderGen || !content.isConnected) return;
      content.classList.remove('is-loading');
      content.removeAttribute('aria-busy');
      content.replaceChildren(errorState(err, () => load()));
      return;
    }
    if (myGen !== renderGen || !content.isConnected) return;
    content.classList.remove('is-loading');
    content.removeAttribute('aria-busy');
    currentAtt = model;
    rangeBadge.textContent = `${WEEKDAY_NAMES[iranianWeekdayOfYmd(model.from)]} ${formatJalaliNumeric(model.from)} — ${formatJalaliNumeric(model.to)}`;
    content.replaceChildren(buildAttendanceBody(model));
  }

  return { root, load };
}

function buildAttendanceBody(model) {
  if (model.people.length === 0) {
    return emptyState({ iconName: 'users', title: 'همکار فعالی ثبت نشده است', hint: 'همکاران را از ماژول «کارکنان» اضافه کنید تا دفتر حضور ساخته شود.' });
  }
  const summaryTable = dataTable({
    columns: [
      { key: 'name', label: 'همکار' },
      { key: 'role', label: 'نقش', render: (p) => statusBadge(p.role) },
      { key: 'workdays', label: 'روزهای کاری', render: (p) => fa(p.days.length), align: 'end' },
      { key: 'present', label: 'حاضر', render: (p) => fa(p.counts.present), align: 'end' },
      { key: 'late', label: 'تأخیر', render: (p) => fa(p.counts.late), align: 'end' },
      { key: 'absent', label: 'غایب', render: (p) => p.counts.absent > 0 ? el('span', { class: 'badge badge--error' }, fa(p.counts.absent)) : fa(0), align: 'end' },
      { key: 'leave', label: 'مرخصی', render: (p) => fa(p.counts.leave), align: 'end' },
      { key: 'sick', label: 'بیماری', render: (p) => fa(p.counts.sick), align: 'end' },
      { key: 'unmarked', label: 'ثبت‌نشده', render: (p) => fa(p.counts.unmarked), align: 'end' }
    ],
    rows: model.people
  });

  const ledger = el('div', { class: 'att-ledger' },
    ...model.people.map((p) =>
      el('div', { class: 'att-ledger__row' },
        el('div', { class: 'att-ledger__person' },
          el('b', {}, p.name),
          el('span', { class: 'cell-sub' }, STAFF_ROLE_FA[p.role] ?? p.role)
        ),
        el('div', { class: 'att-ledger__strip' },
          ...p.days.map((d, i) =>
            el('div', { class: 'att-ledger__cell' },
              el('span', { class: 'att-ledger__day' }, jalaliTick(d)),
              attCell(p.marks[i])
            )
          )
        )
      )
    )
  );

  return el('div', {},
    el('div', { class: 'card' },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'خلاصهٔ هر همکار'),
        el('span', { class: 'badge badge--neutral' }, `${fa(model.days.length)} روز`)),
      el('div', { class: 'card__body' }, summaryTable)),
    el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'دفتر روزبه‌روز — فقط روزهای کاری هر همکار'),
        el('span', { class: 'badge badge--neutral' }, 'اسکرول افقی')),
      el('div', { class: 'card__body' }, ledger)),
    el('div', { class: 'wgrid__hint', style: { marginTop: 'var(--sp-3)' } },
      icon('info', 14),
      'راهنما: ✓ حاضر · ت تأخیر · غ غایب · م مرخصی · ب بیماری · — ثبت‌نشده. خروجی CSV همهٔ روزهای بازه را دارد؛ روزهای غیرِکاریِ هر همکار خالی می‌ماند.'),
    el('div', { class: 'print-footer', style: { marginTop: 'var(--sp-5)', color: 'var(--text-3)', fontSize: 'var(--fs-xs)' } },
      `تاریخ تهیه: ${formatJalaliNumeric(tehranTodayYmd())} — سامانه مرکز جامع`)
  );
}

function exportAttendanceCsv(model) {
  const lines = [];
  lines.push(csvRow([`# دفتر حضور و غیاب همکاران — از ${formatJalaliNumeric(model.from)} تا ${formatJalaliNumeric(model.to)}`]));
  lines.push(...csvTable([
    ['همکار', 'نقش', 'روزهای کاری', ...model.days.map((d) => jalaliTick(d)), 'حاضر', 'تأخیر', 'غایب', 'مرخصی', 'بیماری', 'ثبت‌نشده'],
    ...model.people.map((p) => {
      const dayMark = new Map(p.days.map((d, i) => [d, p.marks[i]]));
      return [
        p.name,
        STAFF_ROLE_FA[p.role] ?? p.role,
        p.days.length,
        ...model.days.map((d) => {
          if (!dayMark.has(d)) return '';
          const st = dayMark.get(d);
          return st ? (STAFF_ATT_SYM[st] ?? st) : '—';
        }),
        p.counts.present, p.counts.late, p.counts.absent, p.counts.leave, p.counts.sick, p.counts.unmarked
      ];
    })
  ]));
  lines.push('');
  lines.push(csvRow(['# راهنما: ✓ حاضر · ت تأخیر · غ غایب · م مرخصی · ب بیماری · — ثبت‌نشده · سلول خالی = روزِ غیرِکاریِ آن همکار']));

  downloadCsv(`staff-attendance-${model.from}_${model.to}`, lines);
  toast('فایل CSV دانلود شد', 'success');
}

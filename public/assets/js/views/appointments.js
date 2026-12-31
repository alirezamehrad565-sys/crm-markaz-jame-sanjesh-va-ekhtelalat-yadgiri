import { api, qs } from '../api.js';
import {
  addDaysYmd,
  durationLabel,
  fa,
  formatJalaliFull,
  formatJalaliShort,
  iranianWeekdayOfYmd,
  minuteToLabel,
  parseJalaliToYmd,
  relativeDayLabel,
  tehranDayRange,
  tehranTimeOfIso,
  tehranTodayYmd,
  tehranNowShifted,
  tehranYmdMinuteToIso,
  tehranYmdOfIso,
  timeToMinute,
  gridTimes,
  WEEKDAY_NAMES,
  gradeLabel
} from '../format.js';
import { el, icon, openModal, confirmModal, formModal, toast, toastError, statusBadge, emptyState, skeletonState, lockBtn, collapseRemove, card, callBadge, ddOpen } from '../ui.js';
import { hueClass, hueDot } from '../staff-hue.js';
import { sessionTypeOf, sessionTypeChip, sessionTypeOptions, deliveryChip, DELIVERY_MODES } from '../session-type.js';
import { NEXT_ACTION_LABELS } from '../next-action.js';
import { openCaseEventForm, openCaseEventDetail, canCreateCaseEvents } from '../case-events.js';
import { session } from '../api.js';
import { fetchAllStudents } from '../student-fetch.js';

const DAY_START = 6 * 60;
const DAY_END = 22 * 60;
const CELL_MINUTES = 30;
const PPM_WORK_WEEK = 1.9;
const PPM_WORK_DAY = 2.6;
const PPM_OFF = 0.5;
const WORK_CAP = 21 * 60;
let WORK_PPM = PPM_WORK_WEEK;

let SCALE = null;

function buildGutter() {
  const gutter = el('div', { style: { position: 'relative', height: `${SCALE.total}px`, gridRow: '2', gridColumn: '1' } });
  let lastLabelY = -100;
  for (let m = SCALE.start; m < SCALE.end; m += CELL_MINUTES) {
    if (m % 60 === 0) {
      const y = SCALE.yOf(m);
      if (y - lastLabelY >= 26) {
        gutter.appendChild(
          el('div', { class: 'gutter', style: { position: 'absolute', top: `${y}px`, insetInlineStart: '0', width: '52px' } }, fa(minuteToLabel(m)))
        );
        lastLabelY = y;
      }
    }
  }
  return gutter;
}

let VIEW = null;
let gridSeq = 0;

export function buildScaleCore(visibleYmds, items, centerHours, workPpm) {
  const wdSet = new Set(visibleYmds.map((ymd) => iranianWeekdayOfYmd(ymd)));
  let wStart = Infinity, wEnd = -Infinity, hasHours = false;
  for (const r of centerHours ?? []) {
    if (!wdSet.has(r.weekday)) continue;
    hasHours = true;
    wStart = Math.min(wStart, r.startMinute);
    wEnd = Math.max(wEnd, r.endMinute);
  }
  if (!hasHours) { wStart = 8 * 60; wEnd = 18 * 60; }

  let dStart = Infinity, dEnd = -Infinity;
  for (const a of items) {
    dStart = Math.min(dStart, timeToMinute(tehranTimeOfIso(a.startAt)));
    dEnd = Math.max(dEnd, timeToMinute(tehranTimeOfIso(a.endAt)));
  }
  const hasData = Number.isFinite(dStart);

  const workStart = Math.min(wStart, hasData ? dStart : wStart);
  const workEnd = Math.max(Math.min(wEnd, WORK_CAP), hasData ? dEnd : 0);

  const start = Math.max(DAY_START, workStart - 30);
  const end = Math.min(DAY_END, Math.max(workEnd + 30, workStart + 60));

  const offBefore = () => (workStart - start) * PPM_OFF;
  const yOf = (m) => {
    if (m <= workStart) return (m - start) * PPM_OFF;
    if (m <= workEnd) return offBefore() + (m - workStart) * workPpm;
    return offBefore() + (workEnd - workStart) * workPpm + (m - workEnd) * PPM_OFF;
  };
  const span = (a, b) => yOf(Math.min(b, end)) - yOf(Math.max(a, start));
  return { start, end, workStart, workEnd, yOf, span, total: yOf(end) };
}

function buildScale(visibleYmds, items) {
  return buildScaleCore(visibleYmds, items, state.centerHours, WORK_PPM);
}
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];

function canWriteSession(appt) {
  if (!session.user) return false;
  if (session.user.role === 'manager') return true;
  return session.user.role === 'therapist' && session.user.staffId === appt.staffId;
}

function canManage(appt) {
  if (!session.user) return false;
  const r = session.user.role;
  return r === 'manager' || r === 'secretary' || (r === 'therapist' && session.user.staffId === appt.staffId);
}

function isSupervisorRole() {
  return session.user?.role === 'supervisor';
}

export function dropTargetStaff(colStaff, fromStaffId) {
  return colStaff && colStaff !== '_other' && colStaff !== fromStaffId ? colStaff : undefined;
}

export function undoCopyMessage(removed, blocked) {
  if (blocked > 0) {
    return {
      message: `${fa(removed)} نوبت برگردانده شد — ${fa(blocked)} نوبت به دلیل سابقه جلسه (گزارش، یادداشت یا ارجاع) دست‌نخورده ماند`,
      type: 'warning',
      ttl: 8000
    };
  }
  return { message: `${fa(removed)} نوبت برگردانده شد`, type: 'success', ttl: 3600 };
}

export function restoreLastBatchId(storage, staffId) {
  try {
    const id = storage.getItem('cs.lastBatchId');
    if (!id || id === 'null') return null;
    if (storage.getItem('cs.lastBatchOwner') !== (staffId ?? '')) return null;
    return id;
  } catch {
    return null;
  }
}

const state = {
  weekStart: null,
  viewMode: null,
  dayYmd: null,
  staffFilter: '',
  staffList: [],
  therapistList: [],
  studentNames: new Map(),
  studentsAll: [],
  myStudents: [],
  lastBatchId: restoreLastBatchId(sessionStorage, session.user?.staffId),
  lastDuration: 45,
  centerHours: [],
  blocks: []
};

function isBlockedMinute(ymd, minute, staffId) {
  const role = session.user?.role;
  return state.blocks.some((b) => {
    if (b.date !== ymd || minute < b.startMinute || minute >= b.endMinute) return false;
    if (b.therapistIds.length > 0) return !!staffId && b.therapistIds.includes(staffId);
    return role !== 'manager' && role !== 'supervisor';
  });
}

async function reloadBlocks() {
  try {
    state.blocks = (await api.get('/api/assessment-blocks')).data ?? [];
  } catch {
  }
}

function attStateOf(a) {
  if (a.status === 'cancelled') return 'cancelled';
  const rows = (a.students ?? []).filter((s) => s.attendance !== 'cancelled');
  if (rows.length === 0) return 'none';
  if (rows.every((s) => s.attendance === 'present' || s.attendance === 'late')) return 'completed';
  if (rows.every((s) => s.attendance === 'absent')) return 'no_show';
  return 'none';
}

function apptStatusClass(a) {
  if (a.status === 'cancelled') return ' is-cancelled';
  const st = attStateOf(a);
  if (st === 'completed') return ' is-attended';
  if (st === 'no_show') return ' is-noshow';
  return '';
}

export {
  DAY_START, DAY_END, CELL_MINUTES, WORK_CAP,
  DURATIONS, NEXT_ACTION_LABELS,
  attStateOf, apptStatusClass, weekStartOf, groupByDay, isoToYmd
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function renderAppointments(container, ctx = {}) {
  gridSeq++;
  if (ctx.query?.tab === 'waitlist') {
    location.replace('#/waitlist');
    return;
  }

  if (ctx.query?.date && YMD_RE.test(ctx.query.date)) {
    state.dayYmd = ctx.query.date;
    state.weekStart = weekStartOf(ctx.query.date);
  }
  if (ctx.query?.focus) {
    /* پیوند عمیق «مشاهده در تقویم» — پرش مستقیم به همان نوبت (قرارداد date+focus) */
    state.viewMode = 'day';
    if (ctx.query?.date && YMD_RE.test(ctx.query.date)) state.dayYmd = ctx.query.date;
  }
  if (!state.weekStart) state.weekStart = weekStartOf(tehranTodayYmd());
  if (!state.viewMode) state.viewMode = 'week';
  if (!state.dayYmd) state.dayYmd = tehranTodayYmd();
  const isTherapist = session.user?.role === 'therapist';
  if (isTherapist) state.staffFilter = session.user.staffId;
  WORK_PPM = state.viewMode === 'day' ? PPM_WORK_DAY : PPM_WORK_WEEK;
  state.weekStart = weekStartOf(state.viewMode === 'day' ? state.dayYmd : state.weekStart);

  container.replaceChildren(skeletonState('cards', 3));

  const [staffRes, studentsRes, centerRes, myStuRes, blocksRes] = await Promise.allSettled([
    api.get('/api/staff?active=true'),
    fetchAllStudents(),
    api.get('/api/settings/center-hours'),
    isTherapist ? api.get('/api/appointments/my-students') : Promise.resolve(null),
    api.get('/api/assessment-blocks')
  ]);
  if (staffRes.status === 'fulfilled') state.staffList = staffRes.value.data;
  state.therapistList = state.staffList.filter((s) => s.role === 'therapist');
  if (studentsRes.status === 'fulfilled') {
    state.studentsAll = studentsRes.value;
    state.studentNames = new Map(studentsRes.value.map((s) => [s.id, `${s.firstName} ${s.lastName}`]));
  }
  if (centerRes.status === 'fulfilled') state.centerHours = centerRes.value.data;
  if (myStuRes.status === 'fulfilled' && myStuRes.value) {
    state.myStudents = myStuRes.value.data ?? [];
    for (const s of state.myStudents) state.studentNames.set(s.id, `${s.firstName} ${s.lastName}`);
  }
  if (blocksRes.status === 'fulfilled') state.blocks = blocksRes.value.data ?? [];

  const weekEnd = addDaysYmd(state.weekStart, 6);
  const range = { start: tehranDayRange(state.weekStart).start, end: tehranDayRange(weekEnd).end };
  let appointments = [];
  try {
    const res = await api.get(`/api/appointments${qs({ from: range.start, to: range.end, staff_id: state.staffFilter || undefined })}`);
    appointments = res.data;
  } catch (err) {
    container.replaceChildren(errorView(err));
    return;
  }

  const isDay = state.viewMode === 'day';
  const weekLabel = `${formatJalaliShort(state.weekStart)} تا ${formatJalaliShort(weekEnd)}`;

  const modeSeg = el('div', { class: 'seg mode-seg', role: 'group', 'aria-label': 'حالت تقویم' },
    el('button', { class: `seg__btn${!isDay ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(!isDay), onclick: () => setMode('week') }, 'هفته'),
    el('button', { class: `seg__btn${isDay ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(isDay), onclick: () => setMode('day') }, 'روز')
  );
  let dayTitle = null;
  let weekTitle = null;
  let undoBtn = null;
  let dayDeliveryBtn = null;
  let dayAppts = [];
  let staffChipsRoot = null;
  let staffDropdownSync = null;
  function buildStaffDropdown() {
    const panel = el('div', { class: 'dd__panel', style: { display: 'none' } });
    const btn = el('button',
      { class: `btn btn--soft btn--sm${state.staffFilter ? ' is-active' : ''}`, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', title: 'فیلتر درمانگر', onclick: toggle },
      state.staffFilter ? hueDot(state.staffFilter) : null,
      el('span', {}, state.staffFilter ? staffName(state.staffFilter) : 'همه درمانگرها'),
      icon('chevL', 13)
    );
    const root = el('div', { class: 'dd' }, btn, panel);

    function syncDropdownBtn() {
      btn.classList.toggle('is-active', Boolean(state.staffFilter));
      btn.replaceChildren(
        state.staffFilter ? hueDot(state.staffFilter) : null,
        el('span', {}, state.staffFilter ? staffName(state.staffFilter) : 'همه درمانگرها'),
        icon('chevL', 13)
      );
    }
    staffDropdownSync = syncDropdownBtn;

    function drawPanel() {
      const items = [
        el('button', {
          class: `dd__item dd__all${state.staffFilter === '' ? ' is-on' : ''}`,
          onclick: () => pick('')
        }, 'همه درمانگرها')
      ];
      for (const s of state.therapistList) {
        const isOn = state.staffFilter === s.id;
        items.push(el('button', {
          class: `dd__item${isOn ? ' is-on' : ''}`,
          onclick: () => pick(isOn ? '' : s.id)
        }, hueDot(s.id), s.fullName));
      }
      panel.replaceChildren(...items);
    }

    function toggle() {
      const open = panel.style.display !== 'none';
      if (open) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); }
      else { drawPanel(); ddOpen(btn, panel); document.addEventListener('mousedown', outside, true); }
    }

    function outside(e) {
      if (!root.contains(e.target)) { panel.style.display = 'none'; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', outside, true); }
    }

    function pick(id) {
      panel.style.display = 'none';
      document.removeEventListener('mousedown', outside, true);
      state.staffFilter = id;
      syncDropdownBtn();
      refreshGrid();
    }

    return root;
  }

  function syncStaffFilterUi() {
    if (isTherapist) return;
    if (staffChipsRoot) {
      for (const chip of staffChipsRoot.querySelectorAll('.staff-chip')) {
        const on = (chip.dataset.staff ?? '') === state.staffFilter;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      }
    }
    staffDropdownSync?.();
  }

  const staffSelect = isTherapist
    ? el('span', { class: 'badge badge--neutral', style: { padding: 'var(--sp-2) var(--sp-3)' } }, `برنامه من — ${staffName(session.user.staffId)}`)
    : state.therapistList.length > 5
      ? buildStaffDropdown()
      : (staffChipsRoot = el(
        'div',
        { class: 'staff-chips', role: 'group', 'aria-label': 'فیلتر درمانگر' },
        el(
          'button',
          { class: `staff-chip${state.staffFilter === '' ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(state.staffFilter === ''), dataset: { staff: '' }, onclick: () => { state.staffFilter = ''; syncStaffFilterUi(); refreshGrid(); } },
          'همه'
        ),
        state.therapistList.map((s) =>
          el(
            'button',
            { class: `staff-chip ${hueClass(s.id)}${state.staffFilter === s.id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(state.staffFilter === s.id), dataset: { staff: s.id }, onclick: () => { state.staffFilter = s.id; syncStaffFilterUi(); refreshGrid(); } },
            hueDot(s.id),
            s.fullName
          )
        )
      ));
  const isSupervisor = session.user?.role === 'supervisor';
  const newBtn = isSupervisor
    ? null
    : el('button', { class: 'btn btn--primary btn--sm', onclick: () => openCreateModal(container) }, icon('zap', 16), 'نوبت جدید');
  const assessBtn = session.user?.role === 'manager'
    ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openAssessmentBlockModal(container) }, icon('calendar', 16), 'نوبت سنجش')
    : null;

  const bar = el('div', { class: 'week-bar' },
    modeSeg,
    ...(isDay ? [
      el('button', { class: 'btn btn--ghost btn--icon', 'aria-label': 'روز قبل', onclick: () => { state.dayYmd = addDaysYmd(state.dayYmd, -1); refreshGrid(); } }, icon('chevR', 18)),
      el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { state.dayYmd = tehranTodayYmd(); refreshGrid(); } }, 'امروز'),
      el('button', { class: 'btn btn--ghost btn--icon', 'aria-label': 'روز بعد', onclick: () => { state.dayYmd = addDaysYmd(state.dayYmd, 1); refreshGrid(); } }, icon('chevL', 18)),
      dayTitle = el('div', { class: 'week-bar__title' }, formatJalaliFull(state.dayYmd)),
      /* روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C): تبدیل گروهی نوبت‌های روز به مجازی/حضوری + اطلاع‌رسانی خانواده‌ها */
      dayDeliveryBtn = el('button', {
        class: 'btn btn--ghost btn--sm',
        type: 'button',
        dataset: { mode: 'virtual' },
        style: { display: 'none' },
        onclick: (e) => lockBtn(e.currentTarget, () => openDayDeliveryModal())
      }, icon('bot', 16), el('span', {}, 'تبدیل روز به مجازی'))
    ] : [
      el('button', { class: 'btn btn--ghost btn--icon', 'aria-label': 'هفته قبل', onclick: () => shiftWeek(-1) }, icon('chevR', 18)),
      el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { state.weekStart = weekStartOf(tehranTodayYmd()); refreshGrid(); } }, 'این هفته'),
      el('button', { class: 'btn btn--ghost btn--icon', 'aria-label': 'هفته بعد', onclick: () => shiftWeek(1) }, icon('chevL', 18)),
      weekTitle = el('div', { class: 'week-bar__title' }, weekLabel),
      el('div', { class: 'spacer' }),
      undoBtn = el('button', { class: 'btn btn--ghost btn--sm', onclick: (e) => lockBtn(e.currentTarget, undoLastCopy), style: state.lastBatchId && !isSupervisor ? null : { display: 'none' } }, icon('undo', 16), 'برگردان آخرین کپی'),
      !isSupervisor
        ? el('button', { class: 'btn btn--ghost btn--sm', onclick: (e) => lockBtn(e.currentTarget, copyPrevWeek)}, icon('copy', 16), 'کپی از هفته قبل')
        : null
    ]),
    isDay ? el('div', { class: 'spacer' }) : null,
    staffSelect,
    newBtn,
    assessBtn
  );

  const legendEl = el('div', {});
  const gridInner = el('div', { class: 'grid-inner' });
  const commZone = el('div', {});

  VIEW = { container, legendEl, gridInner, countEls: new Map(), isDay, refreshGrid };

  container.replaceChildren(
    ...[
      el('div', { class: 'page-head' },
        el('div', { class: 'page-head__title' }, 'تقویم نوبت‌ها'),
        el('p', { class: 'page-head__desc' }, 'کلیک روی کارت جزئیات نوبت را باز می‌کند — ساختن و جابه‌جایی نوبت هم از خود تقویم انجام می‌شود.')
      ),
      bar,
      legendEl,
      !isDay ? el('div', { class: 'swipe-hint is-week' }, icon('chevL', 14), 'برای دیدن روزهای دیگر بکشید — جابه‌جایی نوبت روی لمس از «ویرایش زمان» داخل جزئیات') : null,
      el('div', { class: 'grid-wrap' }, el('div', { class: 'grid-scroll' }, gridInner)),
      commZone
    ].filter(Boolean)
  );

  drawGrid(appointments);
  autoScrollToWorkingHours();
  if (ctx.query?.focus) focusAppointmentCard(gridInner, ctx.query.focus);

  function currentRange() {
    const anchor = state.viewMode === 'day' ? state.dayYmd : state.weekStart;
    const ws = weekStartOf(anchor);
    const we = addDaysYmd(ws, 6);
    return { ws, we, from: tehranDayRange(ws).start, to: tehranDayRange(we).end };
  }

  async function refreshGrid() {
    const seq = ++gridSeq;
    const r = currentRange();
    let appts;
    try {
      appts = (await api.get(`/api/appointments${qs({ from: r.from, to: r.to, staff_id: state.staffFilter || undefined })}`)).data;
    } catch (err) {
      toastError(err);
      return;
    }
    if (seq !== gridSeq || VIEW?.container !== container || !container.isConnected) return;
    if (state.viewMode === 'day') { if (dayTitle) dayTitle.textContent = formatJalaliFull(state.dayYmd); }
    else if (weekTitle) weekTitle.textContent = `${formatJalaliShort(r.ws)} تا ${formatJalaliShort(r.we)}`;
    syncUndoBtn();
    syncStaffFilterUi();
    drawGrid(appts);
  }

  function syncUndoBtn() {
    if (undoBtn) undoBtn.style.display = state.lastBatchId && !isSupervisor ? '' : 'none';
  }

  /* دکمهٔ سطح روز: روزی با نوبت حضوری → «تبدیل روز به مجازی»؛ روزِ کاملاً مجازی → «بازگشت روز به حضوری» */
  function syncDayDeliveryBtn() {
    if (!dayDeliveryBtn) return;
    const items = dayAppts.filter((a) => a.status !== 'cancelled');
    if (isSupervisor || items.length === 0) {
      dayDeliveryBtn.style.display = 'none';
      return;
    }
    const inPerson = items.filter((a) => a.deliveryMode !== 'virtual').length;
    const toVirtual = inPerson > 0;
    dayDeliveryBtn.dataset.mode = toVirtual ? 'virtual' : 'in_person';
    dayDeliveryBtn.replaceChildren(
      icon(toVirtual ? 'bot' : 'school', 16),
      el('span', {}, toVirtual ? 'تبدیل روز به مجازی' : 'بازگشت روز به حضوری')
    );
    dayDeliveryBtn.style.display = '';
  }

  /* روز تعطیلی حضوری (طرح C) — پیش‌نمایش زنده با dry_run، تیک اطلاع‌رسانی خانواده، اجرا و بازآرایی تقویم */
  async function openDayDeliveryModal() {
    if (isSupervisor) return;
    const ymd = state.dayYmd;
    const mode = dayDeliveryBtn?.dataset.mode === 'in_person' ? 'in_person' : 'virtual';
    let plan;
    try {
      plan = (await api.post('/api/appointments/day-delivery', { date_ymd: ymd, mode, dry_run: true, notify: true })).data;
    } catch (err) {
      toastError(err);
      return;
    }
    if (!plan || plan.toConvert === 0) {
      toast(mode === 'virtual' ? 'نوبت حضوری‌ای برای تبدیل در این روز نیست' : 'نوبت مجازی‌ای برای بازگشت در این روز نیست');
      return;
    }
    const kv = (label, value) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-2)', padding: 'var(--sp-1) 0', fontSize: 'var(--fs-sm)' } },
      el('span', { style: { color: 'var(--text-3)' } }, label),
      el('span', { style: { color: 'var(--text-1)', fontWeight: '600' } }, value)
    );
    const notifyInput = el('input', { type: 'checkbox' });
    notifyInput.checked = true;
    const notifyLabel = el('label', {
      style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', padding: 'var(--sp-2) 0', minHeight: '44px', cursor: 'pointer' }
    }, notifyInput, el('span', {}, mode === 'virtual' ? 'اطلاع‌رسانی به خانواده‌ها با ربات بله' : 'اطلاع‌رسانی بازگشت به خانواده‌ها با ربات بله'));
    openModal({
      title: mode === 'virtual' ? 'تبدیل روز به مجازی' : 'بازگشت روز به حضوری',
      body: [
        el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-2)' } }, mode === 'virtual'
          ? 'همهٔ نوبت‌های حضوری این روز یک‌جا مجازی می‌شوند و کارت‌هایشان در تقویم قاب نقطه‌چین و بج «مجازی» می‌گیرند.'
          : 'نوبت‌های مجازی این روز به حالت حضوری برمی‌گردند.'),
        el('div', { style: { border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 'var(--sp-2) var(--sp-3)', marginBottom: 'var(--sp-2)' } },
          kv('روز', formatJalaliFull(ymd)),
          kv(mode === 'virtual' ? 'تبدیل به مجازی' : 'بازگشت به حضوری', `${fa(plan.toConvert)} نوبت`),
          plan.alreadyInTarget > 0 ? kv('از قبل هم‌حالت', `${fa(plan.alreadyInTarget)} نوبت`) : null,
          plan.cancelled > 0 ? kv('لغوشده — نادیده گرفته می‌شود', `${fa(plan.cancelled)} نوبت`) : null
        ),
        notifyLabel,
        el('p', { class: 'cell-sub', style: { margin: '0' } }, 'برگشت کامل این کار با همین دکمه (حالت «بازگشت روز به حضوری») یا بازگشت دقیق ledger از مسیر API انجام می‌شود.')
      ],
      actions: [
        (closeRoot) => el('button', {
          class: 'btn btn--primary',
          onclick: async () => {
            try {
              const res = await api.post('/api/appointments/day-delivery', { date_ymd: ymd, mode, dry_run: false, notify: notifyInput.checked });
              const d = res.data;
              const bits = [`${fa(d.converted)} نوبت ${mode === 'virtual' ? 'مجازی' : 'حضوری'} شد`];
              if (d.chatsNotified) bits.push(`اعلان برای ${fa(d.chatsNotified)} گفتگوی خانواده صف شد`);
              toast(bits.join(' — '), 'success');
              closeRoot();
              VIEW?.refreshGrid?.();
            } catch (err) {
              toastError(err);
            }
          }
        }, icon(mode === 'virtual' ? 'bot' : 'school', 16), mode === 'virtual' ? 'تبدیل کن' : 'بازگردان')
      ]
    });
  }

  function drawGrid(appts) {
    const isDayNow = state.viewMode === 'day';
    VIEW.isDay = isDayNow;
    VIEW.countEls = new Map();
    const today = tehranTodayYmd();
    const byDay = groupByDay(appts);
    if (isTherapist) commZone.replaceChildren(commCard(appts ?? []));

    const visibleYmds = isDayNow
      ? [state.dayYmd]
      : Array.from({ length: 7 }, (_, i) => addDaysYmd(state.weekStart, i));
    SCALE = buildScale(visibleYmds, isDayNow ? (byDay.get(state.dayYmd) ?? []) : appts);

    const countEl = (key, text) => {
      const s = el('span', {}, text);
      VIEW.countEls.set(key, s);
      return s;
    };

    gridInner.replaceChildren();

    if (!appts || appts.length === 0) {
      gridInner.style.display = 'block';
      gridInner.style.gridTemplateColumns = '';
      gridInner.append(
        emptyState({
          iconName: 'calendar',
          title: isDayNow ? 'امروز نوبتی ثبت نشده' : 'در این هفته نوبتی ثبت نشده',
          hint: 'بازه را جابه‌جا کنید یا از دکمه «نوبت جدید» نوار بالا استفاده کنید.',
          ...(isSupervisor ? {} : { actionLabel: 'نوبت جدید', onAction: () => openCreateModal(container) })
        })
      );
      return;
    }
    gridInner.style.display = '';

    if (isDayNow) {
    const dayItems = byDay.get(state.dayYmd) ?? [];
    dayAppts = dayItems;
    syncDayDeliveryBtn();
    const dayStaff = state.staffFilter
      ? state.therapistList.filter((s) => s.id === state.staffFilter)
      : state.therapistList;
    const staffIds = new Set(dayStaff.map((s) => s.id));
    const leftovers = dayItems.filter((a) => !staffIds.has(a.staffId));

    const cols = [...dayStaff, ...(leftovers.length > 0 ? [{ id: '_other', fullName: 'سایر' }] : [])];
    gridInner.style.gridTemplateColumns = cols.length === 1
      ? '56px minmax(0, 1fr)'
      : `56px repeat(${cols.length}, minmax(170px, 1fr))`;

    gridInner.appendChild(buildGutter());

    for (const s of cols) {
      const isOther = s.id === '_other';
      const items = isOther ? leftovers : dayItems.filter((a) => a.staffId === s.id);
      gridInner.appendChild(
        el('div', { class: 'grid-head grid-head--staff' },
          el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-2)' } }, isOther ? null : hueDot(s.id, 9), s.fullName),
          el('span', { class: 'grid-head__date' }, countEl(`${state.dayYmd}|${s.id}`, `${fa(items.length)} نوبت`))
        )
      );
    }
    gridInner.appendChild(el('div', { style: { height: '8px', gridRow: '1', gridColumn: '1' } }));
    for (const s of cols) {
      const isOther = s.id === '_other';
      const items = isOther ? leftovers : dayItems.filter((a) => a.staffId === s.id);
      gridInner.appendChild(buildDayColumn(state.dayYmd, items, state.dayYmd === today, { showStaffName: false, staff: s.id }));
    }
  } else {
    gridInner.style.gridTemplateColumns = '';
    const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(state.weekStart, i));

    gridInner.appendChild(buildGutter());

    for (const ymd of days) {
      const isToday = ymd === today;
      const items = byDay.get(ymd) ?? [];

      gridInner.appendChild(
        el('div', { class: `grid-head${isToday ? ' is-today' : ''}` },
          WEEKDAY_NAMES[iranianWeekdayOfYmd(ymd)],
          el('span', { class: 'grid-head__date' },
            `${relativeDayLabel(ymd) ? relativeDayLabel(ymd) + '؛ ' : ''}${formatJalaliShort(ymd)}`,
            countEl(ymd, `؛ ${fa(items.length)} نوبت`))
        )
      );
    }
    gridInner.appendChild(el('div', { style: { height: '8px', gridRow: '1', gridColumn: '1' } }));
    for (const ymd of days) {
      gridInner.appendChild(buildDayColumn(ymd, byDay.get(ymd) ?? [], ymd === today, { showStaffName: true }));
    }
  }

  const visibleHues = new Set(appts.filter((a) => !state.staffFilter).map((a) => a.staffId));
  const legend = !isTherapist && visibleHues.size > 1
    ? el(
        'div',
        { class: 'appt-legend' },
        el('span', { class: 'appt-legend__name' }, 'راهنمای رنگ:'),
        state.therapistList.filter((s) => visibleHues.has(s.id)).map((s) => el('span', { class: 'appt-legend__item' }, hueDot(s.id), s.fullName)),
        el('span', { class: 'appt-legend__item' }, icon('check', 12), 'برگزارشده'),
        el('span', { class: 'appt-legend__item' }, icon('grid', 11), 'لغوشده'),
        el('span', { class: 'appt-legend__item' }, icon('x', 12), 'نیامد')
      )
    : null;
  legendEl.replaceChildren(...(legend ? [legend] : []));
  }

  function autoScrollToWorkingHours() {
    if (window.scrollY > 120) return;
    const today = tehranTodayYmd();
    const weekday = iranianWeekdayOfYmd(state.viewMode === 'day' ? state.dayYmd : today);
    const ranges = state.centerHours.filter((r) => r.weekday === weekday);
    const startMin = ranges.length > 0 ? Math.min(...ranges.map((r) => r.startMinute)) : 8 * 60;
    const anchor = Math.max(SCALE.start, startMin - 30);
    const wrap = document.querySelector('.grid-wrap');
    if (!wrap) return;
    const top = wrap.getBoundingClientRect().top + window.scrollY + SCALE.yOf(anchor);
    window.scrollTo({ top: Math.max(0, top - 64) });
  }

  function shiftWeek(n) {
    state.weekStart = addDaysYmd(state.weekStart, n * 7);
    refreshGrid();
  }

  function setMode(m) {
    if (state.viewMode === m) return;
    state.viewMode = m;
    if (m === 'day') {
      const todayYmd = tehranTodayYmd();
      const weekEndYmd = addDaysYmd(state.weekStart, 6);
      const dayInThisWeek = state.weekStart <= state.dayYmd && state.dayYmd <= weekEndYmd;
      if (!dayInThisWeek) {
        state.dayYmd = (state.weekStart <= todayYmd && todayYmd <= weekEndYmd) ? todayYmd : state.weekStart;
      }
    }
    rerender(container);
  }
}

function commCard(weekAppts) {
  const seen = new Set();
  const rows = [];
  for (const a of [...weekAppts].filter((x) => x.status !== 'cancelled').sort((x, y) => (x.startAt < y.startAt ? -1 : 1))) {
    for (const s of a.students ?? []) {
      if (s.attendance === 'cancelled' || seen.has(s.studentId)) continue;
      const info = state.myStudents.find((m) => m.id === s.studentId);
      if (!info) continue;
      seen.add(s.studentId);
      rows.push(info);
    }
  }
  if (rows.length === 0) {
    return emptyState({ iconName: 'phone', title: 'این هفته جلسه‌ای ندارید', hint: 'با ثبت نوبت، ارتباط سریع با خانواده همان دانش‌آموز این‌جا می‌آید.' });
  }
  return card({
    title: 'ارتباط با دانش‌آموز و خانواده',
    icon: 'phone',
    hint: el('span', { class: 'cell-sub' }, `${fa(rows.length)} دانش‌آموز جلسه این هفته را دارند — تماس با ولیّ، تکلیف و پرونده هر کدام این‌جاست`),
    body: el(
      'div',
      { class: 'comm-list' },
      ...rows.map((info) => {
        const name = `${info.firstName} ${info.lastName}`;
        return el(
          'div',
          { class: 'fu-row' },
          el(
            'div',
            { class: 'fu-row__main' },
            el('div', { class: 'fu-row__title' }, el('a', { class: 'comm-link', href: `#/students/${info.id}?tab=sessions` }, name)),
            el('div', { class: 'cell-sub' }, [info.grade && gradeLabel(info.grade), info.schoolName, info.className].filter(Boolean).join('؛ ') || '—')
          ),
          el(
            'div',
            { class: 'comm-actions' },
            info.guardianPhone ? callBadge(info.guardianPhone, `تماس با ولیّ ${name}`) : null,
            el(
              'button',
              {
                class: 'btn btn--soft btn--sm',
                type: 'button',
                title: `ارسال تکلیف به ${name}`,
                onclick: () => {
                  import('../exercise-send.js')
                    .then((m) => m.openExerciseSendModal({ student: info }))
                    .catch((err) => toastError(err));
                }
              },
              icon('send', 13),
              'تکلیف'
            )
          )
        );
      })
    )
  });
}

/* پرش عمیق به یک نوبت مشخص — اسکرول + حلقهٔ تعاملی + بازکردن جزئیات همان نوبت */
function focusAppointmentCard(gridInner, apptId) {
  const card = gridInner.querySelector(`.grid-appt[data-id="${CSS.escape(String(apptId))}"]`);
  if (!card) return;
  card.scrollIntoView({ block: 'center', inline: 'center' });
  card.classList.add('is-focus-ring');
  setTimeout(() => card.classList.remove('is-focus-ring'), 1600);
  card.click();
}

function buildDayColumn(ymd, items, isToday, opts = {}) {
  const showStaffName = opts.showStaffName !== false;
  const ds = { ymd };
  if (opts.staff) ds.staff = opts.staff;
  const col = el('div', { class: `grid-day${isToday ? ' is-today' : ''}`, dataset: ds });

  for (const off of offRanges(ymd)) {
    col.appendChild(el('div', { class: 'grid-off', style: { top: `${off.top}px`, height: `${off.height}px` } }));
  }

  for (const b of state.blocks) {
    if (b.date !== ymd) continue;
    if (b.therapistIds.length === 0) {
      const bs = Math.max(b.startMinute, SCALE.start);
      const be = Math.min(b.endMinute, SCALE.end);
      if (be <= bs) continue;
      col.appendChild(el('div', {
        class: 'grid-assess',
        style: { top: `${SCALE.yOf(bs)}px`, height: `${SCALE.span(bs, be)}px` },
        title: `سنجش ${minuteToLabel(b.startMinute)}–${minuteToLabel(b.endMinute)}${b.note ? ' — ' + b.note : ''}`
      },
        el('span', { class: 'grid-assess__label' }, `سنجش ${minuteToLabel(b.startMinute)}–${minuteToLabel(b.endMinute)}`)
      ));
      continue;
    }
    for (const sid of b.therapistIds) {
      if (opts.staff && opts.staff !== sid) continue;
      col.appendChild(assessCardOnGrid(b, sid, ymd, opts));
    }
  }

  for (let m = SCALE.start; m < SCALE.end; m += CELL_MINUTES) {
    const cell = el('div', {
      class: `grid-cell${m % 60 === 0 ? ' is-hour' : ''}`,
      style: { height: `${SCALE.span(m, m + CELL_MINUTES)}px` },
      dataset: { minute: String(m), ymd }
    });
    cell.addEventListener('click', () => {
      if (!isSupervisorRole() && isBlockedMinute(ymd, m, state.staffFilter)) {
        toast('این بازه برای «سنجش» رزرو شده است — ثبت نوبت در این زمان ممکن نیست؛ با مدیر هماهنگ کنید', 'warning');
        return;
      }
      if (!isSupervisorRole()) openQuickCreate(ymd, m);
    });
    cell.addEventListener('dragover', (e) => { e.preventDefault(); cell.classList.add('drop-target'); });
    cell.addEventListener('dragleave', () => cell.classList.remove('drop-target'));
    cell.addEventListener('drop', (e) => {
      e.preventDefault();
      cell.classList.remove('drop-target');
      handleDrop(e, ymd, m, cell);
    });
    col.appendChild(cell);
  }

  for (const a of items) col.appendChild(apptOnGrid(a, ymd, { showStaffName }));

  if (isToday) {
    const nowMin = currentTehranMinute();
    if (nowMin >= SCALE.start && nowMin <= SCALE.end) {
      col.appendChild(el('div', { class: 'grid-now', style: { top: `${SCALE.yOf(nowMin)}px` } }));
    }
  }

  return col;
}

function offRanges(ymd) {
  const weekday = iranianWeekdayOfYmd(ymd);
  const ranges = state.centerHours.filter((r) => r.weekday === weekday);
  const out = [];
  let cursor = SCALE.start;
  const sorted = [...ranges].sort((a, b) => a.startMinute - b.startMinute);
  for (const r of sorted) {
    const s = Math.max(r.startMinute, SCALE.start);
    const e = Math.min(r.endMinute, SCALE.end);
    if (e <= s) continue;
    if (s > cursor) out.push({ top: SCALE.yOf(cursor), height: SCALE.span(cursor, s) });
    cursor = Math.max(cursor, e);
  }
  if (cursor < SCALE.end) out.push({ top: SCALE.yOf(cursor), height: SCALE.span(cursor, SCALE.end) });
  return out;
}

function currentTehranMinute() {
  const t = tehranNowShifted();
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}

const STU_ATT_LABEL = { present: 'حاضر', late: 'تأخیر', absent: 'غایب', pending: 'در انتظار', cancelled: 'لغو' };
const STU_ATT_ICON = { present: ['check', 'ok'], late: ['clock', 'late'], absent: ['x', 'err'] };

function apptOnGrid(a, ymd, opts = {}) {
  const showStaffName = opts.showStaffName !== false;
  const startMin = timeToMinute(tehranTimeOfIso(a.startAt));
  const endMin = timeToMinute(tehranTimeOfIso(a.endAt)) + (isoToYmd(a.endAt) !== isoToYmd(a.startAt) ? 1440 : 0);
  const top = Math.max(0, SCALE.yOf(Math.max(startMin, SCALE.start)));
  const height = Math.max(28, SCALE.span(startMin, endMin) - 3);

  const tall = height >= 56;
  const students = (a.students ?? []).map((s) => state.studentNames.get(s.studentId) ?? 'دانش‌آموز');

  const stType = sessionTypeOf(a.sessionType);
  const titleLines = [
    `${fa(tehranTimeOfIso(a.startAt))} – ${fa(tehranTimeOfIso(a.endAt))}`,
    staffName(a.staffId),
    ...(stType ? [`نوع: ${stType.label}`] : []),
    ...(a.deliveryMode === 'virtual' ? ['حالت: مجازی'] : []),
    ...((a.students ?? []).length > 0
      ? (a.students ?? []).map((s) => `${state.studentNames.get(s.studentId) ?? 'دانش‌آموز'} — ${STU_ATT_LABEL[s.attendance] ?? s.attendance ?? 'در انتظار'}`)
      : ['بدون دانش‌آموز'])
  ];

  const stuRows = (a.students ?? []).slice(0, 3).map((s) => {
    const name = state.studentNames.get(s.studentId) ?? 'دانش‌آموز';
    const ic = STU_ATT_ICON[s.attendance];
    return el('span', { class: 'grid-appt__stu' },
      ic ? el('span', { class: `stu-ic stu-ic--${ic[1]}`, title: `${name} — ${STU_ATT_LABEL[s.attendance] ?? ''}` }, icon(ic[0], 10)) : null,
      name
    );
  });
  if ((a.students ?? []).length > 3) {
    stuRows.push(el('span', { class: 'grid-appt__stu grid-appt__stu--more' }, `+${fa(a.students.length - 3)}`));
  }

  const card = el(
    'div',
    {
      class: `grid-appt${apptStatusClass(a)} ${hueClass(a.staffId)}${a.deliveryMode === 'virtual' ? ' grid-appt--virtual' : ''}`,
      style: { top: `${top}px`, height: `${height}px` },
      draggable: isSupervisorRole() ? null : 'true',
      dataset: { id: a.id, version: String(a.version), ymd, start: a.startAt },
      title: titleLines.join('\n'),
      role: 'button',
      tabindex: '0',
      'aria-label': titleLines.join(' — ')
    },
    el('span', { class: 'grid-appt__time' },
      attStateOf(a) === 'completed' ? el('span', { class: 'appt-tick' }, icon('check', 10)) : null,
      a.note ? el('span', { class: 'grid-appt__noted', title: a.note }) : null,
      `${fa(tehranTimeOfIso(a.startAt))} – ${fa(tehranTimeOfIso(a.endAt))}`
    ),
    tall ? sessionTypeChip(a.sessionType) : null,
    tall && a.deliveryMode === 'virtual' ? deliveryChip('virtual') : null,
    tall && showStaffName ? el('span', { class: 'grid-appt__title' }, staffName(a.staffId)) : null,
    tall && stuRows.length > 0
      ? stuRows
      : el('span', { class: 'grid-appt__title' }, students.length > 0 ? students.join('، ') : 'بدون دانش‌آموز')
  );

  card.addEventListener('click', () => openDetailModal(a.id));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetailModal(a.id); }
  });
  if (!isSupervisorRole()) {
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', JSON.stringify({ id: a.id, version: a.version, fromYmd: ymd, staffId: a.staffId }));
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('is-dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
  }

  return card;
}

function assessCardOnGrid(b, therapistId, ymd, opts = {}) {
  const showStaffName = opts.showStaffName !== false;
  const isManager = session.user?.role === 'manager';
  const top = Math.max(0, SCALE.yOf(Math.max(b.startMinute, SCALE.start)));
  const height = Math.max(28, SCALE.span(b.startMinute, b.endMinute) - 3);
  const tall = height >= 56;
  const titleLines = [
    `نوبت سنجش — ${staffName(therapistId)}`,
    `${minuteToLabel(b.startMinute)} تا ${minuteToLabel(b.endMinute)}`,
    ...(b.note ? [b.note] : [])
  ];

  const card = el(
    'div',
    {
      class: `grid-appt grid-appt--assess ${hueClass(therapistId)}`,
      style: { top: `${top}px`, height: `${height}px` },
      draggable: isManager ? 'true' : null,
      dataset: { blockId: b.id, version: String(b.version) },
      title: titleLines.join('\n'),
      role: 'button',
      tabindex: '0',
      'aria-label': titleLines.join(' — ')
    },
    el('span', { class: 'grid-appt__time' },
      b.note ? el('span', { class: 'grid-appt__noted', title: b.note }) : null,
      `سنجش ${minuteToLabel(b.startMinute)}–${minuteToLabel(b.endMinute)}`
    ),
    tall && showStaffName ? el('span', { class: 'grid-appt__title' }, staffName(therapistId)) : null,
    tall ? el('span', { class: 'grid-appt__stu' }, b.note ?? 'رزرو مدیر برای سنجش') : null
  );

  card.addEventListener('click', () => openAssessmentBlockDetailModal(b.id));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAssessmentBlockDetailModal(b.id); }
  });
  if (isManager) {
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', JSON.stringify({
        kind: 'assessment-block',
        id: b.id,
        version: b.version,
        fromYmd: ymd,
        fromMinute: b.startMinute,
        staffId: therapistId,
        dur: b.endMinute - b.startMinute
      }));
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('is-dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
  }

  return card;
}

async function handleDrop(e, targetYmd, cellMinute, cell) {
  let payload;
  try {
    payload = JSON.parse(e.dataTransfer.getData('text/plain'));
  } catch {
    return;
  }
  if (!payload?.id) return;

  if (payload.kind === 'assessment-block') {
    if (session.user?.role !== 'manager') return;
    const rect = cell.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const inner = Math.floor(((offsetY / Math.max(rect.height, 1)) * CELL_MINUTES) / 15) * 15;
    const newMinute = Math.min(cellMinute + inner, 24 * 60 - 15);
    const snapped = Math.round(newMinute / 15) * 15;
    const dur = Math.max(15, Math.min(480, Number(payload.dur) || 60));
    const endMinute = Math.min(1440, snapped + dur);
    const targetStaff = dropTargetStaff(cell.closest('.grid-day')?.dataset?.staff, payload.staffId);
    if (targetYmd === payload.fromYmd && snapped === payload.fromMinute && !targetStaff) return;
    try {
      await api.patch(`/api/assessment-blocks/${payload.id}`, {
        date: targetYmd,
        start_minute: snapped,
        end_minute: endMinute,
        ...(targetStaff ? { staff_id: targetStaff } : {}),
        version: payload.version
      });
      toast(
        `بازه سنجش به ${fa(minuteToLabel(snapped))} جابه‌جا شد${targetStaff ? ` — درمانگر: ${staffName(targetStaff)}` : ''}`,
        'success'
      );
      await reloadBlocks();
      await VIEW?.refreshGrid?.();
    } catch (err) {
      toastError(err);
    }
    return;
  }

  if (isBlockedMinute(targetYmd, cellMinute, payload.staffId)) {
    toast('این بازه برای «سنجش» رزرو شده است — جابه‌جایی نوبت به این زمان ممکن نیست؛ با مدیر هماهنگ کنید', 'warning');
    return;
  }

  const rect = cell.getBoundingClientRect();
  const offsetY = e.clientY - rect.top;
  const inner = Math.floor(((offsetY / Math.max(rect.height, 1)) * CELL_MINUTES) / 15) * 15;
  const newMinute = Math.min(cellMinute + inner, 24 * 60 - 15);
  const snapped = Math.round(newMinute / 15) * 15;

  if (targetYmd === payload.fromYmd) {
    const newStartAt = tehranYmdMinuteToIso(targetYmd, snapped);
    try {
      const res = await api.patch(`/api/appointments/${payload.id}/move`, { start_at: newStartAt, version: payload.version });
      toast(`نوبت به ${fa(minuteToLabel(snapped))} جابه‌جا شد`, 'success');
      if (res.warnings?.length) toast(`${fa(res.warnings.length)} تداخل نرم — جابه‌جایی انجام شد`, 'warning', 6000);
      if (!upsertApptCard(res.data, { animate: true })) await VIEW?.refreshGrid?.();
    } catch (err) {
      toastError(err);
      if (err?.status === 409) await VIEW?.refreshGrid?.();
    }
  } else {
    let a;
    try {
      a = (await api.get(`/api/appointments${qs({ id: payload.id })}`)).data;
    } catch (err) {
      toastError(err);
      return;
    }
    openEditModal(a, Math.round((Date.parse(a.endAt) - Date.parse(a.startAt)) / 60000), {
      ymd: targetYmd,
      minute: snapped
    });
  }
}

function errorView(err) {
  return el('div', {},
    el('div', { class: 'week-bar' },
      el('button', { class: 'btn btn--primary btn--sm', onclick: () => location.reload() }, icon('refresh', 16), 'تلاش مجدد')
    ),
    emptyState({ iconName: 'alert', title: 'خطا در بارگذاری نوبت‌ها', hint: err.message })
  );
}

function rerender(container) {
  renderAppointments(container);
}

function findGridCol(ymd, staffId) {
  if (!VIEW || !VIEW.container.isConnected) return null;
  const esc = CSS.escape;
  if (VIEW.isDay) {
    return VIEW.gridInner.querySelector(`.grid-day[data-ymd="${esc(ymd)}"][data-staff="${esc(staffId ?? '')}"]`)
      ?? VIEW.gridInner.querySelector(`.grid-day[data-ymd="${esc(ymd)}"][data-staff="_other"]`);
  }
  return VIEW.gridInner.querySelector(`.grid-day[data-ymd="${esc(ymd)}"]`);
}

function apptFitsScale(a) {
  if (!SCALE) return false;
  const s = timeToMinute(tehranTimeOfIso(a.startAt));
  let e = timeToMinute(tehranTimeOfIso(a.endAt));
  if (isoToYmd(a.endAt) !== isoToYmd(a.startAt)) e += 1440;
  return s >= SCALE.start && e <= SCALE.end;
}

function updateColCount(col) {
  if (!VIEW || !col?.isConnected) return;
  const key = VIEW.isDay ? `${col.dataset.ymd}|${col.dataset.staff}` : col.dataset.ymd;
  const elc = VIEW.countEls.get(key);
  if (!elc) return;
  const n = col.querySelectorAll(':scope > .grid-appt:not(.grid-appt--assess)').length;
  elc.textContent = VIEW.isDay ? `${fa(n)} نوبت` : `؛ ${fa(n)} نوبت`;
}

function insertApptSorted(col, card, a) {
  const next = [...col.querySelectorAll(':scope > .grid-appt')].find((c) => c.dataset.start && c.dataset.start > a.startAt);
  if (next) col.insertBefore(card, next);
  else col.appendChild(card);
}

function flyFrom(card, prevTop) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  requestAnimationFrame(() => {
    const dy = prevTop - card.getBoundingClientRect().top;
    if (Math.abs(dy) < 2) return;
    card.style.transition = 'none';
    card.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => {
      card.style.transition = 'transform var(--normal)';
      card.style.transform = '';
      card.addEventListener('transitionend', () => { card.style.transition = ''; }, { once: true });
    });
  });
}

function upsertApptCard(a, { animate = false } = {}) {
  if (!VIEW || !SCALE || !a?.id) return false;
  const ymd = isoToYmd(a.startAt);
  const col = findGridCol(ymd, a.staffId);
  if (!col || !apptFitsScale(a)) return false;
  const old = VIEW.gridInner.querySelector(`.grid-appt[data-id="${CSS.escape(String(a.id))}"]`);
  const oldCol = old?.parentElement ?? null;
  const oldTop = old?.getBoundingClientRect().top ?? null;
  const card = apptOnGrid(a, ymd, { showStaffName: !VIEW.isDay });
  if (old) old.remove();
  insertApptSorted(col, card, a);
  if (oldCol && oldCol !== col) updateColCount(oldCol);
  updateColCount(col);
  if (animate && oldTop != null) flyFrom(card, oldTop);
  return true;
}

function removeApptCard(id) {
  if (!VIEW || !VIEW.container.isConnected || id == null) return false;
  const card = VIEW.gridInner.querySelector(`.grid-appt[data-id="${CSS.escape(String(id))}"]`);
  if (!card) return false;
  const col = card.parentElement;
  collapseRemove(card);
  updateColCount(col);
  return true;
}

function weekStartOf(ymd) {
  return addDaysYmd(ymd, -iranianWeekdayOfYmd(ymd));
}

function groupByDay(appointments) {
  const map = new Map();
  for (const a of appointments) {
    const ymd = isoToYmd(a.startAt);
    if (!map.has(ymd)) map.set(ymd, []);
    map.get(ymd).push(a);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.startAt.localeCompare(b.startAt));
  }
  return map;
}

function isoToYmd(iso) {
  return tehranYmdOfIso(iso);
}

function staffName(id) {
  return state.staffList.find((s) => s.id === id)?.fullName ?? 'کارمند';
}

function openQuickCreate(ymd, minute) {
  openCreateModal(document.getElementById('outlet'), { ymd, minute });
}

function openAssessmentBlockModal(container) {
  const pickedTherapists = new Set();
  const defaultYmd = state.viewMode === 'day'
    ? state.dayYmd
    : (state.weekStart === weekStartOf(tehranTodayYmd()) ? tehranTodayYmd() : state.weekStart);

  formModal({
    title: 'نوبت سنجش — رزرو بازه',
    wide: true,
    submitLabel: 'ثبت بازه سنجش',
    fields: [
      { name: 'date', label: 'تاریخ', type: 'jalali-date', required: true, value: defaultYmd },
      { name: 'start', label: 'از ساعت', type: 'select', required: true, options: gridTimes('06:00', '21:45').map((t) => ({ value: t, label: fa(t) })), value: '10:00' },
      { name: 'end', label: 'تا ساعت', type: 'select', required: true, options: gridTimes('06:15', '22:00').map((t) => ({ value: t, label: fa(t) })), value: '12:00' },
      { name: 'note', label: 'جزئیات (اختیاری — مثلاً ابزار یا نام ارزیاب)', type: 'textarea', span: 2 }
    ],
    onSubmit: async (values) => {
      const ymd = YMD_RE.test(values.date) ? values.date : parseJalaliToYmd(values.date);
      if (!ymd) throw new Error('تاریخ نامعتبر است — از تقویم انتخاب کنید');
      const startMinute = timeToMinute(values.start);
      const endMinute = timeToMinute(values.end);
      if (endMinute <= startMinute) throw new Error('«تا ساعت» باید بعد از «از ساعت» باشد');
      const res = await api.post('/api/assessment-blocks', {
        date: ymd,
        start_minute: startMinute,
        end_minute: endMinute,
        therapist_ids: [...pickedTherapists],
        note: values.note || undefined
      });
      const cards = Array.isArray(res.data) ? res.data.length : 1;
      toast(
        cards > 1
          ? `${fa(cards)} کارت نوبت سنجش ثبت شد — برای هر درمانگر یک کارت مستقل روی تقویم نشست`
          : 'بازه سنجش رزرو شد — در این زمان ثبت نوبتِ همکاران بسته است',
        'success'
      );
      await reloadBlocks();
      await VIEW?.refreshGrid?.();
    }
  });

  setTimeout(() => {
    const form = document.querySelector('.modal .form-grid');
    if (!form) return;
    const chipRow = el('div', { class: 'chip-row', role: 'group', 'aria-label': 'درمانگران درگیر' });
    const drawChips = () => {
      for (const chip of chipRow.querySelectorAll('.chip')) {
        const on = pickedTherapists.has(chip.dataset.sid);
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      }
    };
    for (const t of state.therapistList) {
      chipRow.appendChild(el('button', {
        type: 'button',
        class: 'chip',
        'aria-pressed': 'false',
        dataset: { sid: t.id },
        onclick: () => {
          if (pickedTherapists.has(t.id)) pickedTherapists.delete(t.id); else pickedTherapists.add(t.id);
          drawChips();
        }
      }, hueDot(t.id), t.fullName));
    }
    form.appendChild(el('div', { class: 'field span-2' },
      el('label', { class: 'field__label' }, 'درمانگران درگیر — برای هر نفر یک کارت مستقل ثبت می‌شود (اختیاری)'),
      chipRow
    ));
  }, 50);
}

function openAssessmentBlockDetailModal(blockId) {
  const b = state.blocks.find((x) => x.id === blockId);
  if (!b) {
    toast('این بازه قبلاً حذف شده است', 'warning');
    void VIEW?.refreshGrid?.();
    return;
  }
  const isManager = session.user?.role === 'manager';
  const durationMin = b.endMinute - b.startMinute;

  const noteTa = el('textarea', {
    class: 'textarea',
    rows: 3,
    maxlength: 500,
    placeholder: 'جزئیات بازه سنجش (اختیاری — مثلاً ابزار، نام ارزیاب یا مهدکودک مبدأ)…',
    style: { width: '100%', resize: 'vertical', minHeight: '56px' },
    'aria-label': 'جزئیات بازه سنجش'
  });
  noteTa.value = b.note ?? '';

  const saveNoteBtn = el('button', {
    class: 'btn btn--primary btn--sm',
    onclick: async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const res = await api.patch(`/api/assessment-blocks/${b.id}`, { note: noteTa.value || null, version: b.version });
        Object.assign(b, res.data);
        toast('جزئیات بازه سنجش ذخیره شد', 'success', 2200);
      } catch (err) {
        toastError(err);
        btn.disabled = false;
      }
    }
  }, icon('check', 14), 'ذخیره جزئیات');

  openModal({
    title: `نوبت سنجش — ${formatJalaliFull(b.date)}`,
    body: [
      el('div', { class: 'info-list' },
        row('بازه', `${fa(minuteToLabel(b.startMinute))} تا ${fa(minuteToLabel(b.endMinute))} (${durationLabel(durationMin)})`),
        b.therapistIds.length > 0
          ? row('درمانگر درگیر', b.therapistIds.map((id) => staffName(id)).join('، '))
          : row('نوع سد', 'سد زمانی کل بازه — بدون درمانگر مشخص'),
        b.note ? row('جزئیات فعلی', b.note) : null
      ),
      isManager
        ? el('div', { class: 'field' },
            el('label', { class: 'field__label' }, 'جزئیات — نوشتن/ویرایش'),
            noteTa,
            el('div', { style: { display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--sp-2)' } }, saveNoteBtn)
          )
        : null
    ].filter(Boolean),
    actions: [
      isManager
        ? (closeRoot) => el('button', {
            class: 'btn btn--danger',
            onclick: async () => {
              if (!(await confirmModal({
                title: 'حذف بازه سنجش',
                message: 'این بازه آزاد می‌شود و همکاران می‌توانند دوباره در آن نوبت بگیرند.',
                confirmLabel: 'حذف کن',
                danger: true
              }))) return;
              try {
                await api.del(`/api/assessment-blocks/${b.id}`);
                toast('بازه سنجش حذف شد — کارت از تقویم برداشته شد', 'success');
                closeRoot();
                await reloadBlocks();
                await VIEW?.refreshGrid?.();
              } catch (err) {
                toastError(err);
              }
            }
          }, icon('trash', 16), 'حذف بازه سنجش')
        : null
    ].filter(Boolean)
  });
}

function openCreateModal(container, preset = {}) {
  const picked = new Set();
  const isTher = session.user?.role === 'therapist';
  const allStudents = isTher ? state.myStudents : state.studentsAll;
  const defaultYmd = preset.ymd ?? (state.weekStart === weekStartOf(tehranTodayYmd()) ? tehranTodayYmd() : state.weekStart);
  const defaultMinute = preset.minute ?? (9 * 60);

  const searchInput = el('input', { class: 'input', placeholder: 'جستجوی نام دانش‌آموز…', 'aria-label': 'جستجوی نام دانش‌آموز' });
  const listBox = el('div', { class: 'pick-list' });

  const drawList = () => {
    const q = searchInput.value.trim();
    const filtered = allStudents.filter((s) => !q || `${s.firstName} ${s.lastName}`.includes(q));
    listBox.replaceChildren(
      ...(filtered.length === 0
        ? [el('div', { style: { padding: 'var(--sp-3)', color: 'var(--text-3)', fontSize: 'var(--fs-sm)' } }, isTher
            ? (q ? 'دانش‌آموزی با این نام در فهرست شما پیدا نشد — عبارت جستجو را کوتاه‌تر کنید' : 'دانش‌آموزی در فهرست شما نیست — نوبت اول را منشی ثبت می‌کند')
            : (q ? 'دانش‌آموزی با این نام پیدا نشد — عبارت جستجو را کوتاه‌تر کنید' : 'هنوز دانش‌آموزی ثبت نشده — از «دانش‌آموزان» پرونده بسازید'))]
        : filtered.map((s) =>
            el('label', { class: `pick-list__item${picked.has(s.id) ? ' is-picked' : ''}` },
              el('input', { type: 'checkbox', checked: picked.has(s.id), onchange: (e) => { e.target.checked ? picked.add(s.id) : picked.delete(s.id); drawList(); } }),
              el('span', {}, `${s.firstName} ${s.lastName}`),
              isTher && s.waitStatus === 'waiting' ? el('span', { class: 'badge badge--warning' }, 'منتظر') : null,
              el('span', { style: { marginInlineStart: 'auto', fontSize: 'var(--fs-xs)', color: 'var(--text-3)' } }, s.grade ? `پایه ${gradeLabel(s.grade)}` : '')
            )
          ))
    );
  };
  drawList();

  let durationValue = preset.duration ?? state.lastDuration;
  let chipBox = null;
  /* حالت برگزاری (۱.۳۰.۲۱): حضوری پیش‌فرض؛ مجازی برای روز تعطیلی حضوری */
  let pickedDeliv = preset.deliveryMode === 'virtual' ? 'virtual' : 'in_person';

  const sessionTypeField = () => document.querySelector('.modal select[name="session_type"]');
  const durationField = () => document.querySelector('.modal select[name="duration"]');

  formModal({
    title: 'نوبت جدید',
    wide: true,
    submitLabel: 'ثبت نوبت',
    fields: [
      { name: 'staff_id', label: 'درمانگر', type: 'select', required: true, placeholder: 'انتخاب کنید…', options: isTher ? [{ value: session.user.staffId, label: `${session.user.displayName} (خودم)` }] : state.therapistList.map((s) => ({ value: s.id, label: s.fullName })), value: isTher ? session.user.staffId : undefined },
      { name: 'date', label: 'تاریخ', type: 'jalali-date', required: true, value: defaultYmd },
      { name: 'start', label: 'ساعت شروع', type: 'select', required: true, options: gridTimes('06:00', '21:45').map((t) => ({ value: t, label: fa(t) })), value: minuteToLabel(defaultMinute) },
      { name: 'session_type', label: 'نوع جلسه', type: 'select', options: sessionTypeOptions(), value: preset.sessionType ?? '', hint: 'مدت پیش‌فرض هر نوع طبق جدول ۴ اساس‌نامه ست می‌شود — قابل تغییر' },
      { name: 'duration', label: 'مدت', type: 'select', required: true, options: [15, 30, 45, 60, 90, 120, 180, 240].map((m) => ({ value: String(m), label: durationLabel(m) })), value: String(durationValue) },
      { name: 'note', label: 'یادداشت (اختیاری)', type: 'textarea', span: 2 }
    ],
    onSubmit: async (values) => {
      const ymd = YMD_RE.test(values.date) ? values.date : parseJalaliToYmd(values.date);
      if (!ymd) throw new Error('تاریخ نامعتبر است — از تقویم انتخاب کنید');
      const startMinute = timeToMinute(values.start);
      const startAt = tehranYmdMinuteToIso(ymd, startMinute);
      const endAt = tehranYmdMinuteToIso(ymd, startMinute + Number(values.duration));
      state.lastDuration = Number(values.duration);
      for (let m = startMinute; m < startMinute + Number(values.duration); m += 15) {
        if (isBlockedMinute(ymd, m, values.staff_id)) {
          throw new Error('این بازه برای «سنجش» رزرو شده است — نوبت‌گیریِ درمانگرِ درگیر در این زمان ممکن نیست');
        }
      }
      if (picked.size === 0) throw new Error('حداقل یک دانش‌آموز را برای نوبت انتخاب کنید');
      const res = await api.post('/api/appointments', {
        staff_id: values.staff_id,
        start_at: startAt,
        end_at: endAt,
        session_type: values.session_type || null,
        delivery_mode: pickedDeliv === 'virtual' ? 'virtual' : null,
        students: [...picked].map((id) => ({ student_id: id })),
        note: values.note || undefined
      });
      toast(
        pickedDeliv === 'virtual'
          ? 'نوبت آموزش مجازی ثبت شد — درسنامه و تکلیف از شیت نوبت با ربات بله می‌رود'
          : `نوبت ثبت شد${res.warnings?.length ? ' — با هشدار تداخل' : ''}`,
        res.warnings?.length ? 'warning' : 'success'
      );
      if (res.warnings?.length) {
        toast(`${fa(res.warnings.length)} تداخل زمانی نرم شناسایی شد (نوبت ثبت ماند)`, 'warning', 6000);
      }
      if (!upsertApptCard(res.data)) await VIEW?.refreshGrid?.();
    }
  });

  setTimeout(() => {
    const form = document.querySelector('.modal .form-grid');
    if (!form) return;

    const durationSelect = durationField();
    if (durationSelect) {
      chipBox = el('div', { class: 'chip-row', style: { marginTop: 'calc(-1 * var(--sp-3))', marginBottom: 'var(--sp-3)' } });
      const drawChips = () => {
        for (const chip of chipBox.querySelectorAll('.chip')) {
          const on = Number(chip.dataset.d) === Number(durationSelect.value);
          chip.classList.toggle('is-active', on);
          chip.setAttribute('aria-pressed', String(on));
        }
      };
      for (const d of DURATIONS) {
        chipBox.appendChild(
          el('button', {
            type: 'button',
            class: `chip${Number(durationSelect.value) === d ? ' is-active' : ''}`,
            'aria-pressed': String(Number(durationSelect.value) === d),
            dataset: { d: String(d) },
            onclick: () => { durationSelect.value = String(d); drawChips(); }
          }, durationLabel(d))
        );
      }
      durationSelect.addEventListener('change', drawChips);
      durationSelect.closest('.field').insertAdjacentElement('afterend', chipBox);
    }

    const typeSelect = sessionTypeField();
    if (typeSelect && durationSelect) {
      typeSelect.addEventListener('change', () => {
        const t = sessionTypeOf(typeSelect.value);
        if (!t) return;
        durationSelect.value = String(t.durationMin);
        durationSelect.dispatchEvent(new Event('change'));
      });
    }

    const block = el('div', { class: 'field span-2' },
      el('label', { class: 'field__label' }, 'دانش‌آموزان (حداقل یک نفر)'),
      searchInput, listBox
    );
    searchInput.style.marginBottom = 'var(--sp-2)';
    searchInput.addEventListener('input', drawList);
    form.appendChild(block);

    /* رادیوکارت «حالت برگزاری» — الگوی path-choice (رادیوگروه با کیبورد؛ ۱.۳۰.۲۱ آموزش مجازی) */
    const delivGroup = el('div', { class: 'path-choice deliv-choice', role: 'radiogroup', 'aria-label': 'حالت برگزاری' });
    const paintDeliv = () => {
      for (const b of delivGroup.children) {
        b.setAttribute('aria-checked', String(b.dataset.value === pickedDeliv));
        b.tabIndex = b.dataset.value === pickedDeliv ? 0 : -1;
      }
    };
    delivGroup.replaceChildren(...DELIVERY_MODES.map((d) =>
      el('button', {
        class: 'path-choice__opt deliv-choice__opt', type: 'button', role: 'radio', dataset: { value: d.key },
        onclick: () => { pickedDeliv = d.key; paintDeliv(); }
      },
        el('span', { class: 'path-choice__radio', 'aria-hidden': 'true' }),
        el('span', { class: 'path-choice__text' },
          el('span', { class: 'path-choice__label' }, icon(d.icon, 14), d.label),
          el('span', { class: 'path-choice__hint' }, d.hint))
      )
    ));
    paintDeliv();
    delivGroup.addEventListener('keydown', (e) => {
      const opts = [...delivGroup.children];
      const cur = opts.findIndex((b) => b.dataset.value === pickedDeliv);
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      let n = step !== undefined ? (cur + step + opts.length) % opts.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? opts.length - 1 : null;
      if (n === null || cur < 0) return;
      e.preventDefault();
      pickedDeliv = opts[n].dataset.value;
      paintDeliv();
      opts[n].focus();
    });
    const delivField = el('div', { class: 'field span-2 deliv-field' },
      el('span', { class: 'field__label' }, 'حالت برگزاری'),
      delivGroup
    );
    const stAnchor = document.querySelector('.modal select[name="session_type"]')?.closest('.field');
    if (stAnchor) stAnchor.insertAdjacentElement('afterend', delivField);
    else form.prepend(delivField);
  }, 50);
}

async function openDetailModal(appointmentId) {
  let a;
  try {
    a = (await api.get(`/api/appointments${qs({ id: appointmentId })}`)).data;
  } catch (err) {
    toastError(err);
    return;
  }

  async function syncGridCard() {
    try {
      const fresh = (await api.get(`/api/appointments${qs({ id: a.id })}`)).data;
      if (!upsertApptCard(fresh)) await VIEW?.refreshGrid?.();
    } catch {}
  }

  const studentsBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });

  function sessionReportBlock(a, s) {
    const writable = canWriteSession(a) && a.status !== 'cancelled';

    if (writable) {
      const ta = el('textarea', {
        class: 'textarea',
        rows: 3,
        maxlength: 2000,
        placeholder: 'نتیجه و مشاهده‌های این جلسه برای همین دانش‌آموز… (فقط همکار نوبت و مدیر می‌بینند و می‌نویسند)',
        style: { width: '100%', resize: 'vertical', minHeight: '56px', fontSize: 'var(--fs-sm)' }
      });
      ta.value = s.sessionNote ?? '';

      const sel = el('select', { class: 'select', style: { width: 'auto', padding: 'var(--sp-1) var(--sp-2)', fontSize: 'var(--fs-xs)' } },
        ...Object.entries(NEXT_ACTION_LABELS).map(([v, label]) => el('option', { value: v }, label))
      );
      sel.value = s.nextAction ?? 'none';

      const saveBtn = el('button', {
        class: 'btn btn--primary btn--sm',
        onclick: async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          try {
            const res = await api.put(`/api/appointments/${a.id}/students/${s.studentId}/note`, {
              session_note: ta.value ?? '',
              next_action: sel.value
            });
            const saved = res.data ?? {};
            s.sessionNote = saved.sessionNote ?? null;
            s.nextAction = saved.nextAction ?? null;
            toast('گزارش جلسه ذخیره شد', 'success', 2200);
            renderStudents();
          } catch (err) {
            toastError(err);
            btn.disabled = false;
          }
        }
      }, icon('check', 14), 'ذخیره گزارش');

      return el('div', { class: 'sess-note' },
        el('div', { class: 'sess-note__head' }, icon('file', 13), 'یادداشت سریع (داخلی)',
          canCreateCaseEvents()
            ? el('button', {
                class: 'btn btn--primary btn--sm',
                style: { marginInlineStart: 'auto' },
                title: 'فرم رسمی گزارش جلسه — روی خط زمانی پرونده می‌نشیند و به این جلسه متصل می‌شود',
                onclick: async () => {
                  try {
                    const prof = await api.get(`/api/students/${s.studentId}`);
                    const lastType = [...apptEvents]
                      .filter((e) => e.status !== 'cancelled' && e.eventTypeId)
                      .sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1))[0]?.eventTypeId ?? null;
                    openCaseEventForm({
                      student: prof.data,
                      appointmentId: a.id,
                      defaultTypeId: lastType,
                      occurredYmd: tehranYmdOfIso(a.startAt),
                      onSaved: () => setTimeout(() => openDetailModal(a.id), 100)
                    });
                  } catch (err) { toastError(err); }
                }
              }, icon('edit', 14), 'گزارش جلسه')
            : null
        ),
        ta,
        el('div', { class: 'sess-note__actions' },
          el('span', { style: { fontSize: 'var(--fs-xs)', color: 'var(--text-3)' } }, 'اقدام بعدی:'),
          sel,
          el('span', { style: { flex: 1 } }),
          saveBtn
        )
      );
    }

    const hasNote = Boolean(s.sessionNote && s.sessionNote.trim());
    const hasAction = Boolean(s.nextAction && s.nextAction !== 'none');
    if (!hasNote && !hasAction) return null;
    return el('div', { class: 'sess-note sess-note--ro' },
      el('div', { class: 'sess-note__head' }, icon('file', 13), 'یادداشت سریع جلسه'),
      hasNote ? el('div', { class: 'sess-note__body' }, s.sessionNote) : null,
      hasAction
        ? el('div', {}, el('span', { class: 'badge badge--accent' }, `اقدام بعدی: ${NEXT_ACTION_LABELS[s.nextAction] ?? s.nextAction}`))
        : null
    );
  }

  let apptEvents = [];
  try {
    apptEvents = (await api.get(`/api/appointments/${a.id}/case-events`)).data ?? [];
  } catch {}
  const eventsOf = (sid) => apptEvents.filter((e) => e.studentId === sid && e.status !== 'cancelled');
  const eventsBlock = (sid) => {
    const evs = eventsOf(sid);
    if (evs.length === 0) return null;
    return el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      evs.map((e) =>
        el('button', {
          class: 'chip is-active',
          title: 'نمایش جزئیات رویداد ثبت‌شده',
          onclick: () => openCaseEventDetail(e, { onChanged: () => openDetailModal(a.id) })
        }, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, icon('clipboard', 13), `${e.typeTitle}${e.status === 'draft' ? ' (پیش‌نویس)' : ''}`))
      )
    );
  };

  const renderStudents = () => {
    studentsBox.replaceChildren(
      ...(a.students ?? []).map((s) =>
        el(
          'div',
          { class: 'pick-list__item', style: { border: '1px solid var(--border)', borderRadius: 'var(--radius)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', alignItems: 'stretch' } },
          el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
            el('a', {
              href: `#/students/${s.studentId}`,
              class: 'cell-main',
              style: { fontSize: 'var(--fs-sm)', color: 'var(--text-1)', textDecoration: 'none' },
              title: 'مشاهده پرونده دانش‌آموز',
              onclick: () => close()
            }, state.studentNames.get(s.studentId) ?? s.studentId),
            el('span', { style: { marginInlineStart: 'auto' } },
              canManage(a) ? el('select', {
                class: 'select',
                style: { width: 'auto', padding: 'var(--sp-1) var(--sp-2)', fontSize: 'var(--fs-sm)' },
                'aria-label': `وضعیت حضور ${state.studentNames.get(s.studentId) ?? ''}`,
                onchange: async (e) => {
                  const prev = s.attendance ?? 'pending';
                  try {
                    await api.patch(`/api/attendance/${a.id}/${s.studentId}`, { status: e.target.value });
                    s.attendance = e.target.value;
                    toast('وضعیت حضور ثبت شد', 'success');
                    syncGridCard();
                  } catch (err) {
                    e.target.value = prev;
                    toastError(err);
                  }
                }
              },
              el('option', { value: 'pending', selected: s.attendance === 'pending' }, 'در انتظار'),
              el('option', { value: 'present', selected: s.attendance === 'present' }, 'حاضر'),
              el('option', { value: 'late', selected: s.attendance === 'late' }, 'تأخیر'),
              el('option', { value: 'absent', selected: s.attendance === 'absent' }, 'غایب'),
              el('option', { value: 'cancelled', selected: s.attendance === 'cancelled' }, 'لغو حضور')
              )
              : el('span', { class: 'badge badge--neutral' }, { pending: 'در انتظار', present: 'حاضر', late: 'تأخیر', absent: 'غایب', cancelled: 'لغو حضور' }[s.attendance] ?? s.attendance)
            ),
            canManage(a) ? el('button', {
              class: 'range-chip__x', type: 'button', title: 'حذف از نوبت', 'aria-label': `حذف ${state.studentNames.get(s.studentId) ?? ''} از نوبت`,
              onclick: async () => {
                try {
                  await api.del(`/api/appointments/${a.id}/students/${s.studentId}`);
                  toast('دانش‌آموز از نوبت حذف شد', 'success');
                  syncGridCard();
                  close();
                  setTimeout(() => openDetailModal(a.id), 100);
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon('x', 14)) : null,
            a.deliveryMode === 'virtual' && a.status !== 'cancelled' && canManage(a)
              ? el('button', {
                  class: 'appt-send-btn', type: 'button', title: `ارسال درسنامه/تکلیف به ${state.studentNames.get(s.studentId) ?? ''} با ربات بله`, 'aria-label': `ارسال درسنامه و تکلیف به ${state.studentNames.get(s.studentId) ?? ''} با ربات بله`,
                  onclick: () => {
                    import('../exercise-send.js')
                      .then((m) => m.openExerciseSendModal({ preset: { studentId: s.studentId, studentName: state.studentNames.get(s.studentId) ?? '' }, appointmentId: a.id }))
                      .catch((err) => toastError(err));
                  }
                }, icon('send', 14))
              : null
          ),
          eventsBlock(s.studentId),
          sessionReportBlock(a, s)
        )
      ),
      ...((a.students ?? []).length === 0
        ? [el('p', { style: { color: 'var(--text-3)', fontSize: 'var(--fs-sm)', margin: 0 } }, 'هنوز دانش‌آموزی به این نوبت اضافه نشده است.')]
        : [])
    );
  };
  renderStudents();

  const isTherapistHere = session.user?.role === 'therapist';
  const addPool = isTherapistHere ? state.myStudents : state.studentsAll;
  const addSearch = el('input', { class: 'input', placeholder: isTherapistHere ? 'جستجو در دانش‌آموزان من…' : 'جستجوی نام دانش‌آموز…', style: { marginBottom: 'var(--sp-2)' } });
  const addList = el('div', { class: 'pick-list', style: { maxHeight: '160px' } });
  const drawAddList = () => {
    const existing = new Set((a.students ?? []).map((s) => s.studentId));
    const q = addSearch.value.trim();
    const filtered = addPool.filter((s) => !existing.has(s.id) && (!q || `${s.firstName} ${s.lastName}`.includes(q)));
    addList.replaceChildren(
      ...(filtered.length === 0
        ? [el('div', { style: { padding: 'var(--sp-2)', color: 'var(--text-3)', fontSize: 'var(--fs-sm)' } }, q ? 'دانش‌آموزی با این نام پیدا نشد — عبارت جستجو را کوتاه‌تر کنید' : (isTherapistHere ? 'دانش‌آموز دیگری در فهرست شما نیست' : 'همه دانش‌آموزان فعال در این نوبت هستند'))]
        : filtered.map((s) =>
            el('button', {
              type: 'button',
              class: 'pick-list__item',
              onclick: async () => {
                try {
                  await api.post(`/api/appointments/${a.id}/students`, { student_id: s.id });
                  toast('دانش‌آموز اضافه شد', 'success');
                  syncGridCard();
                  close();
                  setTimeout(() => openDetailModal(a.id), 100);
                } catch (err) {
                  toastError(err);
                }
              }
            }, `${s.firstName} ${s.lastName}`)
          ))
    );
  };
  addSearch.addEventListener('input', drawAddList);
  drawAddList();

  const durationMin = Math.round((Date.parse(a.endAt) - Date.parse(a.startAt)) / 60000);

  const { close } = openModal({
    title: `نوبت ${formatJalaliFull(isoToYmd(a.startAt))}`,
    wide: true,
    body: [
      el('div', { class: 'info-list' },
        row('ساعت', `${fa(tehranTimeOfIso(a.startAt))} تا ${fa(tehranTimeOfIso(a.endAt))} (${durationLabel(durationMin)})`),
        row('کارمند', staffName(a.staffId)),
        row('وضعیت', statusBadge(a.status)),
        sessionTypeChip(a.sessionType) ? row('نوع جلسه', sessionTypeChip(a.sessionType)) : null,
        row('حالت برگزاری', a.deliveryMode === 'virtual' ? deliveryChip('virtual') : 'حضوری'),
        a.note ? row('یادداشت', a.note) : null
      ),
      el('div', { class: 'field' },
        el('label', { class: 'field__label' }, 'دانش‌آموزان نوبت — نام = مشاهده پروفایل'),
        a.deliveryMode === 'virtual' && a.status !== 'cancelled'
          ? el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-2)' } }, 'روی آیکون ارسال کنار نام هر دانش‌آموز بزنید تا درسنامه/تکلیف با ربات بله به خانواده برود.')
          : null,
        studentsBox,
        a.status === 'cancelled' ? null : (canManage(a) ? el('div', {}, addSearch, addList) : null)
      )
    ],
    actions: [
      /* آموزش مجازی (۱.۳۰.۲۱): ارسال درسنامه/تکلیف با ربات — اولین دکمهٔ نوبت مجازی */
      a.deliveryMode === 'virtual' && a.status === 'scheduled' && canManage(a)
        ? (closeRoot) =>
            el('button', {
              class: 'btn btn--primary',
              onclick: () => {
                const stus = (a.students ?? []).filter((st) => st.attendance !== 'cancelled');
                if (stus.length === 1) {
                  import('../exercise-send.js')
                    .then((m) => m.openExerciseSendModal({ preset: { studentId: stus[0].studentId, studentName: state.studentNames.get(stus[0].studentId) ?? '' }, appointmentId: a.id }))
                    .catch((err) => toastError(err));
                } else {
                  toast('برای هر دانش‌آموز، روی آیکون ارسال کنار نامش در فهرست بالا بزنید');
                }
              }
            }, icon('send', 16), 'ارسال درسنامه/تکلیف')
        : null,
      /* تبدیل حالت برگزاری — برای روز تعطیلی حضوری (مثل کرونا) بدون ساخت نوبت تازه */
      a.status === 'scheduled' && canManage(a)
        ? (closeRoot) =>
            el('button', {
              class: 'btn btn--soft',
              onclick: async () => {
                const nextMode = a.deliveryMode === 'virtual' ? 'in_person' : 'virtual';
                try {
                  const res = await api.patch(`/api/appointments/${a.id}`, { delivery_mode: nextMode, version: a.version });
                  toast(nextMode === 'virtual' ? 'نوبت مجازی شد — درسنامه و تکلیف از همین‌جا با ربات می‌رود' : 'نوبت حضوری شد', 'success');
                  if (!upsertApptCard(res.data)) await VIEW?.refreshGrid?.();
                  closeRoot();
                  setTimeout(() => openDetailModal(a.id), 100);
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon(a.deliveryMode === 'virtual' ? 'school' : 'bot', 16), a.deliveryMode === 'virtual' ? 'تبدیل به حضوری' : 'تبدیل به مجازی')
        : null,
      a.status === 'cancelled'
        ? (canManage(a) ? (closeRoot) =>
            el('button', {
              class: 'btn btn--soft',
              onclick: async () => {
                if (!(await confirmModal({ title: 'برگرداندن نوبت', message: 'این نوبت دوباره به وضعیت «برنامه‌ریزی‌شده» برمی‌گردد و اعلان آن صف می‌شود. ادامه می‌دهید؟', confirmLabel: 'برگردان' }))) return;
                try {
                  const res = await api.post(`/api/appointments/${a.id}/restore`, { version: a.version });
                  toast('نوبت دوباره برقرار شد', 'success');
                  closeRoot();
                  if (!upsertApptCard(res.data, { animate: true })) await VIEW?.refreshGrid?.();
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon('undo', 16), 'برگرداندن نوبت') : null)
        : (canManage(a) ? (closeRoot) => el('button', { class: 'btn btn--soft', onclick: () => { closeRoot(); openEditModal(a, durationMin); } }, icon('edit', 16), 'ویرایش زمان') : null),
      a.status === 'scheduled' && canManage(a)
        ? (closeRoot) =>
            el('button', {
              class: 'btn btn--danger',
              onclick: async () => {
                if (!(await confirmModal({ title: 'لغو نوبت', message: 'این نوبت لغو خواهد شد. آیا مطمئن هستید؟', confirmLabel: 'لغو نوبت', danger: true }))) return;
                try {
                  const res = await api.post(`/api/appointments/${a.id}/cancel`, { version: a.version });
                  toast('نوبت لغو شد (اعلان لغو صف شد)', 'success');
                  closeRoot();
                  if (!upsertApptCard(res.data, { animate: true })) await VIEW?.refreshGrid?.();
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon('x', 16), 'لغو نوبت')
        : null,
      canManage(a)
        ? (closeRoot) =>
            el('button', {
              class: 'btn btn--danger',
              onclick: async () => {
                const ok = await confirmModal({
                  title: 'حذف کامل نوبت',
                  message: 'این نوبت به‌کلی از تقویم پاک می‌شود و دیگر در هیچ لیستی دیده نمی‌شود — برای ثبت‌های اشتباه یا تکراری. اگر جلسه واقعاً برگزار شده، حذف ممکن نیست (پیام سرور راهنمایی می‌کند). برگشت ندارد.',
                  confirmLabel: 'حذف کن',
                  danger: true
                });
                if (!ok) return;
                try {
                  await api.del(`/api/appointments/${a.id}`);
                  toast('نوبت حذف شد', 'success');
                  closeRoot();
                  if (!removeApptCard(a.id)) await VIEW?.refreshGrid?.();
                } catch (err) {
                  toastError(err);
                }
              }
            }, icon('trash', 16), 'حذف نوبت')
        : null
    ].filter(Boolean)
  });
  void close;
}

function row(key, val) {
  return el('div', { class: 'info-list__row' }, el('span', { class: 'info-list__key' }, key), el('span', { class: 'info-list__val' }, val));
}

function openEditModal(a, currentDuration, preset = {}) {
  const ymd = preset.ymd ?? isoToYmd(a.startAt);
  const currentMinute = preset.minute ?? timeToMinute(tehranTimeOfIso(a.startAt));

  formModal({
    title: 'ویرایش زمان نوبت',
    submitLabel: 'ذخیره',
    fields: [
      { name: 'date', label: 'تاریخ جدید', type: 'jalali-date', required: true, value: ymd },
      { name: 'start', label: 'ساعت شروع', type: 'select', required: true, options: gridTimes('06:00', '21:45').map((t) => ({ value: t, label: fa(t) })), value: minuteToLabel(currentMinute) },
      {
        name: 'duration', label: 'مدت', type: 'select', required: true,
        options: [15, 30, 45, 60, 90, 120, 180, 240].map((m) => ({ value: String(m), label: durationLabel(m) })),
        value: String(currentDuration)
      }
    ],
    onSubmit: async (values) => {
      const newYmd = YMD_RE.test(values.date) ? values.date : parseJalaliToYmd(values.date);
      if (!newYmd) throw new Error('تاریخ نامعتبر است — از تقویم انتخاب کنید');
      const newStartMinute = timeToMinute(values.start);
      const newStartAt = tehranYmdMinuteToIso(newYmd, newStartMinute);
      const newDuration = Number(values.duration);
      for (let m = newStartMinute; m < newStartMinute + newDuration; m += 15) {
        if (isBlockedMinute(newYmd, m, a.staffId)) {
          throw new Error('این بازه برای «سنجش» رزرو شده است — نوبت‌گیریِ درمانگرِ درگیر در این زمان ممکن نیست');
        }
      }
      const oldStartMinute = timeToMinute(tehranTimeOfIso(a.startAt));
      const oldYmd = isoToYmd(a.startAt);
      const oldDuration = Math.round((Date.parse(a.endAt) - Date.parse(a.startAt)) / 60000);

      let current = a;
      if (newYmd !== oldYmd || newStartMinute !== oldStartMinute) {
        const res = await api.patch(`/api/appointments/${a.id}/move`, { start_at: newStartAt, version: current.version });
        current = res.data;
        if (res.warnings?.length) toast(`${fa(res.warnings.length)} تداخل نرم — نوبت جابه‌جا شد`, 'warning', 6000);
      }
      if (newDuration !== oldDuration) {
        const res = await api.patch(`/api/appointments/${a.id}/resize`, {
          end_at: tehranYmdMinuteToIso(newYmd, newStartMinute + newDuration),
          version: current.version
        });
        current = res.data ?? current;
        if (res.warnings?.length) toast(`${fa(res.warnings.length)} تداخل نرم — مدت تغییر کرد`, 'warning', 6000);
      }
      toast('نوبت به‌روزرسانی شد', 'success');
      if (!upsertApptCard(current, { animate: true })) await VIEW?.refreshGrid?.();
    }
  });
}

async function copyPrevWeek() {
  const source = addDaysYmd(state.weekStart, -7);
  if (!(await confirmModal({
    title: 'کپی از هفته قبل',
    message: 'نوبت‌های هفته گذشته (با همان ساعت‌ها) در این هفته ساخته می‌شوند. ادامه می‌دهید؟',
    confirmLabel: 'کپی کن'
  }))) return;
  try {
    const res = await api.post('/api/appointments/copy-week', {
      source_week_start: source,
      target_week_start: state.weekStart,
      staff_id: state.staffFilter || undefined,
      dry_run: false
    });
    state.lastBatchId = res.data.batchId || null;
    try {
      if (state.lastBatchId) {
        sessionStorage.setItem('cs.lastBatchId', state.lastBatchId);
        sessionStorage.setItem('cs.lastBatchOwner', session.user?.staffId ?? '');
      } else {
        sessionStorage.removeItem('cs.lastBatchId');
      }
    } catch {}
    toast(`${fa(res.data.copied)} نوبت کپی شد${res.data.conflicts?.length ? ` — ${fa(res.data.conflicts.length)} تداخل` : ''}`, res.data.conflicts?.length ? 'warning' : 'success', 6000);
    await VIEW?.refreshGrid?.();
  } catch (err) {
    toastError(err);
  }
}

async function undoLastCopy() {
  if (!state.lastBatchId) return;
  try {
    const res = await api.post(`/api/appointments/copy-week/${state.lastBatchId}/undo`);
    const outcome = undoCopyMessage(Number(res.data?.removed ?? 0), Number(res.data?.blocked ?? 0));
    toast(outcome.message, outcome.type, outcome.ttl);
    state.lastBatchId = null;
    try { sessionStorage.removeItem('cs.lastBatchId'); } catch {}
    await VIEW?.refreshGrid?.();
  } catch (err) {
    toastError(err);
    if (err?.status === 404) {
      state.lastBatchId = null;
      try { sessionStorage.removeItem('cs.lastBatchId'); } catch {}
      await VIEW?.refreshGrid?.();
    }
  }
}

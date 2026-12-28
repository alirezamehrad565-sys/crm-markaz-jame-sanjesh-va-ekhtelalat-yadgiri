import { api, qs } from '../api.js';
import {
  addDaysYmd,
  fa,
  formatJalaliDateTime,
  formatJalaliFull,
  formatJalaliNumeric,
  formatJalaliShort,
  iranianWeekdayOfYmd,
  gradeLabel,
  relativeDayLabel,
  tehranDayRange,
  tehranTimeOfIso,
  tehranTodayYmd,
  tehranYmdOfIso,
  toJalali,
  WEEKDAY_ABBRS,
  WEEKDAY_NAMES
} from '../format.js';
import { el, icon, skeletonState, errorState, errorStateMessage, emptyState, openModal, formModal, progressRing, toast, toastError, kpi, KPI_ALERT_RATE, card, chipFilter, sparkChart, linkable } from '../ui.js';
import { illoNoAnnouncements, illoKnowledge } from '../illustrations.js';
import { sessionTypeChip } from '../session-type.js';
import { NEXT_ACTION_LABELS } from '../next-action.js';
import { session } from '../api.js';

const KNOWLEDGE_CATEGORY_LABELS = { tip: 'نکته آموزشی', protocol: 'پروتکل درمانی', article: 'مقاله', news: 'خبر مرکز' };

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

  if ((!isTherapist && !todayData) || (isTherapist && !myStats)) {
    container.replaceChildren(errorState(new Error('بارگذاری داشبورد ناموفق بود'), () => renderDashboard(container)));
    return;
  }

  const parts = [];

  if (isTherapist) {
    parts.push(...therapistDashboard(container, { myStats, scoring, knowledge, announcements }));
  } else {
    parts.push(...(await officeDashboard(container, { todayData, summaryData, goalData, scoring, knowledge, announcements, waitlist, followups, today })));
  }

  container.replaceChildren(...parts.filter(Boolean));

  // داشبورد اعتبارسنجی: فقط مدیر، بعد از نقاشی، مستقل از بردار KPI — endpoint موجود
  if (role === 'manager') {
    const zone = container.querySelector('[data-validation-zone]');
    if (zone) loadValidationZone(zone);
  }
}

async function loadValidationZone(zoneEl) {
  try {
    const [kRes, aRes] = await Promise.all([
      api.get('/api/validation-kpis'),
      api.get('/api/case-audits')
    ]);
    if (!zoneEl.isConnected || !kRes?.data) return;
    zoneEl.replaceWith(validationCard(kRes.data, aRes.data ?? []));
  } catch {
    zoneEl.remove();
  }
}

function therapistDashboard(container, { myStats, scoring, knowledge, announcements }) {
  const parts = [];

  parts.push(
    el(
      'div',
      { class: 'page-head' },
      el(
        'div',
        {},
        el('div', { class: 'page-head__title' }, 'داشبورد'),
        el('div', { class: 'cell-sub' }, formatJalaliFull(tehranTodayYmd()))
      ),
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => renderDashboard(container) }, icon('refresh', 16), 'به‌روزرسانی')
    )
  );

  const grid = el('div', { class: 'tdash' });
  parts.push(grid);
  const push = (node, span = 'w6') => {
    if (node) grid.appendChild(el('div', { class: `tdash__cell tdash__cell--${span}` }, node));
  };

  push(studentQuickSearch(), 'w6');

  const templatesP = api
    .get('/api/pathway-templates')
    .then((r) => (Array.isArray(r?.data) ? r.data : []))
    .catch(() => null);

  const onNoteSaved = () => {
    if (container.isConnected) refreshMissingNotesBadge(container);
  };
  const heroZone = el('div', { class: 'dz-reserve' });
  const weekZone = el('div', { class: 'dz-reserve' });
  const actions = {
    refresh: () => paintAgenda(heroZone, weekZone, fetchWeekAppts(), myStats, actions),
    onNoteSaved
  };
  paintAgenda(heroZone, weekZone, fetchWeekAppts(), myStats, actions);

  push(heroZone, 'hero');
  const attention = [
    (myStats?.missingNotes ?? 0) > 0 ? missingNotesCard(myStats, container) : null,
    (myStats?.pendingSurveys?.count ?? 0) > 0 ? pendingSurveysCard(myStats) : null
  ].filter(Boolean);
  for (const node of attention) push(node, attention.length === 2 ? 'w3' : 'w6');
  push(weekZone);
  push(recentCasesCard(myStats), 'w6');

  push(
    el(
      'div',
      { class: 'tdash-quick' },
      quickTile('#/students', 'student', 'دانش‌آموزان من', 'پرونده‌ها'),
      quickTile('#/exercises', 'grid', 'کارت‌های آماده', 'بانک تمرین'),
      quickTile('#/treatment-plans', 'clipboard', 'برنامه درمان', 'طرح‌ها')
    ),
    'w6'
  );

  const sldZone = el('div', { class: 'dz-reserve' });
  push(sldZone, 'w6');
  loadSldQuickStart(sldZone, () => sldZone.classList.remove('dz-reserve'), templatesP);

  const info = infoGrid(knowledge, announcements);
  if (info) push(info, 'w6');

  if (myStats) push(scoreTiles(myStats), 'w6');

  const scoreRows = scoring?.rows ?? [];
  const scoreRow = scoreRows.find((r) => r.staffId === session.user?.staffId) ?? null;
  if (scoreRow) push(heroScore(scoreRow, scoreRows, scoring?.since), 'w3');
  if (scoreRows.length) {
    push(leaderboardCard(scoreRows, 'تابلوی پیشرفت', session.user?.staffId, scoring?.since));
  }

  return parts;
}

// جست‌وجوی سریع دانش‌آموز روی داشبورد درمانگر — همان اندپوینت scope خودم که برنامهٔ هفته می‌خواند؛
// فیلتر کلاینت‌ساید (نام یا کد ملی) و پرش مستقیم به پرونده — بدون اندپوینت تازه.
function studentQuickSearch() {
  const input = el('input', {
    class: 'input',
    type: 'search',
    placeholder: 'جست‌وجوی نام دانش‌آموز و پرش به پرونده…',
    'aria-label': 'جست‌وجوی دانش‌آموزان من'
  });
  const listBox = el('div', { class: 'pick-list', hidden: true });
  let rowsCache = [];

  const draw = () => {
    const q = input.value.trim();
    if (!q) {
      listBox.hidden = true;
      listBox.replaceChildren();
      return;
    }
    const filtered = rowsCache.filter(
      (s) => `${s.firstName} ${s.lastName}`.includes(q) || (s.nationalId && String(s.nationalId).includes(q))
    );
    listBox.hidden = false;
    listBox.replaceChildren(
      ...(filtered.length === 0
        ? [el('div', { style: { padding: 'var(--sp-3)', color: 'var(--text-3)', fontSize: 'var(--fs-sm)' } }, 'دانش‌آموزی با این نام در فهرست شما پیدا نشد — عبارت کوتاه‌تری امتحان کن')]
        : filtered.slice(0, 8).map((s) =>
            el(
              'button',
              {
                class: 'pick-list__item',
                type: 'button',
                style: { width: '100%', textAlign: 'start', border: '0', background: 'none', cursor: 'pointer' },
                onclick: () => { location.hash = `#/students/${s.id}`; }
              },
              el('span', {}, `${s.firstName} ${s.lastName}`),
              s.waitStatus === 'waiting' ? el('span', { class: 'badge badge--warning' }, 'منتظر') : null,
              el('span', { style: { marginInlineStart: 'auto', fontSize: 'var(--fs-xs)', color: 'var(--text-3)' } }, s.grade ? `پایه ${gradeLabel(s.grade)}` : '')
            )
          ))
    );
  };

  api
    .get('/api/appointments/my-students')
    .then((r) => {
      rowsCache = Array.isArray(r?.data) ? r.data : [];
      if (input.value.trim()) draw();
    })
    .catch(() => { rowsCache = []; });

  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = listBox.querySelector('button.pick-list__item');
      if (first) first.click();
    } else if (e.key === 'Escape') {
      input.value = '';
      draw();
    }
  });

  return card({
    title: 'جست‌وجوی سریع',
    icon: 'search',
    hint: el('span', { class: 'cell-sub' }, 'بخشی از نام یا کد ملی دانش‌آموز را بنویس و مستقیم به پرونده‌اش برو'),
    body: el('div', {}, input, listBox)
  });
}

const DAY_STATE_LABELS = { now: 'در جریان', upcoming: 'بعدی', attended: 'برگزارشده', absent: 'غایب', pending: 'در انتظار حضور' };

function sessionStateOf(a, now = Date.now()) {
  const st = Date.parse(a.startAt);
  const en = Date.parse(a.endAt);
  if (Number.isFinite(st) && st > now) return 'upcoming';
  if (Number.isFinite(st) && Number.isFinite(en) && en >= now) return 'now';
  const studs = (a.students ?? []).filter((s) => s.attendance !== 'cancelled');
  if (studs.length && studs.every((s) => s.attendance === 'present' || s.attendance === 'late')) return 'attended';
  if (studs.some((s) => s.attendance === 'absent')) return 'absent';
  return 'pending';
}

export function weekDaysOf(ymd) {
  const weekday = iranianWeekdayOfYmd(ymd);
  return Array.from({ length: 7 }, (_, i) => addDaysYmd(ymd, i - weekday));
}

function fetchWeekAppts() {
  const days = weekDaysOf(tehranTodayYmd());
  return api
    .get(`/api/appointments${qs({ from: tehranDayRange(days[0]).start, to: tehranDayRange(days[6]).end })}`)
    .then((r) => (Array.isArray(r?.data) ? r.data : []).filter((a) => a?.status !== 'cancelled'))
    .catch(() => null);
}

function paintAgenda(heroZone, weekZone, listP, myStats, actions) {
  const nameMapP = api
    .get('/api/appointments/my-students')
    .then((r) => {
      const map = new Map();
      for (const s of (Array.isArray(r?.data) ? r.data : [])) map.set(s.id, s);
      return map;
    })
    .catch(() => new Map());
  Promise.all([listP, nameMapP]).then(([list, names]) => {
    if (heroZone.isConnected) {
      heroZone.classList.remove('dz-reserve');
      heroZone.replaceChildren(
        list === null
          ? errorState(new Error('بارگذاری داشبورد ناموفق بود'), actions.refresh)
          : todayHeroCard(list.filter((a) => tehranYmdOfIso(a.startAt) === tehranTodayYmd()), names, myStats, actions)
      );
    }
    if (weekZone.isConnected) {
      weekZone.classList.remove('dz-reserve');
      weekZone.hidden = list === null;
      weekZone.replaceChildren(...(list === null ? [] : [weekStripCard(list)]));
    }
  });
}

function weekStripCard(rows) {
  const today = tehranTodayYmd();
  const days = weekDaysOf(today);
  return card({
    title: 'هفته من',
    icon: 'calendar',
    hint: el('span', { class: 'cell-sub' }, `${fa(rows.length)} جلسه از ${formatJalaliShort(days[0])} تا ${formatJalaliShort(days[6])} — هر روز، تقویم همان روز را باز می‌کند`),
    body: el(
      'div',
      { class: 'week-strip', role: 'group', 'aria-label': 'جلسه‌های این هفته، روز به روز' },
      ...days.map((ymd) => {
        const list = rows.filter((a) => tehranYmdOfIso(a.startAt) === ymd);
        const waiting = list.filter((a) => sessionStateOf(a) === 'pending').length;
        const label = `${formatJalaliFull(ymd)}: ${fa(list.length)} جلسه` + (waiting ? `، ${fa(waiting)} جلسه در انتظار ثبت حضور` : '');
        return el(
          'button',
          {
            class: `week-strip__day${ymd === today ? ' is-today' : ''}`,
            type: 'button',
            title: label,
            'aria-label': `${label} — بازکردن تقویم این روز`,
            onclick: () => {
              location.hash = `#/appointments?date=${ymd}`;
            }
          },
          el('span', { class: 'week-strip__wd', 'aria-hidden': 'true' }, WEEKDAY_ABBRS[iranianWeekdayOfYmd(ymd)]),
          el('b', { class: 'week-strip__num', 'aria-hidden': 'true' }, fa(toJalali(...ymd.split('-').map(Number)).jd)),
          el(
            'span',
            { class: `week-strip__count${waiting ? ' is-waiting' : ''}`, 'aria-hidden': 'true' },
            list.length ? fa(list.length) : '·'
          )
        );
      })
    )
  });
}

function todayHeroCard(rows, nameMap, myStats, { refresh, onNoteSaved }) {
  const now = Date.now();
  const states = rows.map((a) => ({ a, state: sessionStateOf(a, now) }));
  const current = states.find((x) => x.state === 'now') ?? null;
  const next = states.find((x) => x.state === 'upcoming') ?? null;
  const focus = current ?? next ?? null;
  const later = focus ? null : (myStats?.nextAppointment ?? null);
  const nameOf = (s) => `${nameMap.get(s.studentId)?.firstName ?? ''} ${nameMap.get(s.studentId)?.lastName ?? ''}`.trim() || 'دانش‌آموز';
  const studsOf = (a) => (a.students ?? []).filter((s) => s.attendance !== 'cancelled').map(nameOf);
  const openSheet = (a) => openSessionSheet(a, nameMap, refresh, onNoteSaved);
  const openLater = async () => {
    try {
      openSheet((await api.get(`/api/appointments${qs({ id: later.id })}`)).data);
    } catch (err) {
      toastError(err);
    }
  };
  const laterYmd = later ? tehranYmdOfIso(later.startAt) : '';

  const head = focus
    ? el(
        'div',
        { class: 'dash-hero__focus' },
        el('div', { class: 'dash-hero__status' }, el('span', { class: `badge ${current ? 'badge--accent' : 'badge--neutral'}` }, current ? 'همین حالا — جلسه در جریان' : 'جلسه بعدی امروز')),
        el(
          'div',
          { class: 'dash-hero__main' },
          el('b', { class: 'dash-hero__time' }, `${fa(tehranTimeOfIso(focus.a.startAt))} تا ${fa(tehranTimeOfIso(focus.a.endAt))}`),
          el('span', { class: 'dash-hero__names' }, studsOf(focus.a).join('، ') || '—', sessionTypeChip(focus.a.sessionType)),
          current ? sessionProgressBar(focus.a) : null
        ),
        el(
          'div',
          { class: 'dash-hero__actions' },
          el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => openSheet(focus.a) }, icon('check', 14), 'حضور و جزئیات'),
          el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; } }, icon('calendar', 14), 'تقویم')
        )
      )
    : el(
        'div',
        { class: 'dash-hero__focus' },
        el('div', { class: 'dash-hero__status' }, el('span', { class: 'badge badge--neutral' }, later ? 'جلسه بعدی' : 'امروز')),
        el(
          'div',
          { class: 'dash-hero__main' },
          later
            ? el('b', { class: 'dash-hero__time' }, `${relativeDayLabel(laterYmd) ?? formatJalaliNumeric(laterYmd)} — ${fa(tehranTimeOfIso(later.startAt))} تا ${fa(tehranTimeOfIso(later.endAt))}`)
            : el('b', {}, rows.length ? 'همه جلسه‌های امروز تمام شده است' : 'امروز جلسه‌ای ندارید'),
          el(
            'span',
            { class: 'cell-sub' },
            later
              ? later.studentNames?.length
                ? later.studentNames.join('، ')
                : 'حضور و گزارش همین جلسه را می‌توانید از همین‌جا ثبت کنید.'
              : rows.length
                ? 'جزئیات هر جلسه روی خط جلسات همین کاشی در دسترس است.'
                : 'از «تقویم من» می‌توانید نوبت ثبت کنید.'
          )
        ),
        later
          ? el('div', { class: 'dash-hero__actions' }, el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: openLater }, icon('check', 14), 'جزئیات و حضور'))
          : rows.length
            ? null
            : el('div', { class: 'dash-hero__actions' }, el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => { location.hash = '#/appointments'; } }, icon('calendar', 14), 'تقویم من'))
      );

  const line = rows.length
    ? el(
        'div',
        { class: 'day-line', role: 'group', 'aria-label': 'خط جلسات امروز' },
        ...states.map(({ a, state }) => {
          const label = `${fa(tehranTimeOfIso(a.startAt))}، ${studsOf(a).join('، ') || 'بدون دانش‌آموز'} — ${DAY_STATE_LABELS[state]}`;
          return el(
            'button',
            { class: `day-node day-node--${state}`, type: 'button', title: label, 'aria-label': `${label} — بازکردن جزئیات`, onclick: () => openSheet(a) },
            el('span', { class: 'day-node__dot', 'aria-hidden': 'true' }),
            el('span', { class: 'day-node__time', 'aria-hidden': 'true' }, fa(tehranTimeOfIso(a.startAt)))
          );
        })
      )
    : null;

  const node = card({
    title: 'همین حالا',
    icon: 'clock',
    hint: el('span', { class: 'cell-sub' }, rows.length ? `${fa(rows.length)} جلسه در برنامه امروز` : 'برنامه امروز و روز کاری شما در همین کاشی جمع است'),
    class: 'dash-hero',
    body: [head, line],
    bodyStyle: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' }
  });

  if (focus) {
    const tick = setInterval(() => {
      if (!node.isConnected) {
        clearInterval(tick);
        return;
      }
      const at = Date.now();
      if (rows.some((a, i) => sessionStateOf(a, at) !== states[i].state)) {
        clearInterval(tick);
        refresh();
        return;
      }
      const bar = node.querySelector('.dash-hero__bar');
      if (current && bar) bar.replaceWith(sessionProgressBar(current.a));
    }, 30_000);
  }

  return node;
}

function sessionProgressBar(a) {
  const st = Date.parse(a.startAt);
  const en = Date.parse(a.endAt);
  if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return null;
  const pct = Math.max(0, Math.min(100, Math.round(((Date.now() - st) / (en - st)) * 100)));
  return el(
    'div',
    { class: 'dash-hero__bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': 'پیشرفت زمان جلسه در جریان' },
    el('span', { style: { width: `${pct}%` } })
  );
}

function quickTile(hash, iconName, title, sub) {
  return el(
    'button',
    { class: 'tdash-quick__tile', type: 'button', onclick: () => { location.hash = hash; } },
    el('span', { class: 'tdash-quick__ico', 'aria-hidden': 'true' }, icon(iconName, 20)),
    el('span', { class: 'tdash-quick__text' }, el('b', {}, title), el('span', { class: 'cell-sub' }, sub))
  );
}

function refreshMissingNotesBadge(container) {
  window.dispatchEvent(new Event('todos:changed'));
  return api
    .get('/api/dashboard/attention')
    .then((r) => {
      if (!container.isConnected) return;
      const missing = r.data?.missingNotes ?? 0;
      const tile = container.querySelector('[data-missing-notes-tile]');
      if (!tile) return;
      if (missing > 0) {
        const badge = tile.querySelector('.card__head .badge');
        if (badge) badge.replaceChildren(fa(missing));
      } else {
        tile.closest('.tdash__cell')?.remove();
      }
    })
    .catch(() => {});
}

function missingNotesCard(myStats, container) {
  return card({
    title: 'گزارش جلسه مانده',
    icon: 'edit',
    badge: el('span', { class: 'badge badge--warning' }, fa(myStats.missingNotes)),
    dataset: { missingNotesTile: '1' },
    body: el(
      'div',
      { class: 'tdash-stack' },
      el('span', { class: 'cell-sub' }, 'جلسه‌های برگزارشده این ماه که یادداشت جلسه ندارند — همین‌جا بنویسید؛ یادداشت روی خط زمانی پرونده هم ثبت می‌شود.'),
      el('button', { class: 'btn btn--soft btn--sm', type: 'button', style: { alignSelf: 'flex-start' }, onclick: () => openMissingNotes(container) }, icon('edit', 14), 'نوشتن گزارش‌ها')
    ),
    class: 'tdash-card--warning'
  });
}

function openMissingNotes(container) {
  const list = el('div', { class: 'tdash-stack' });
  let dirty = false;
  const paint = (items) => {
    list.replaceChildren(
      ...(items.length
        ? items.map((item) => {
            const editorHost = el('div');
            const ymd = tehranYmdOfIso(item.startAt);
            return el(
              'div',
              { class: 'sess-item' },
              el(
                'div',
                { class: 'fu-row' },
                el(
                  'div',
                  { class: 'fu-row__main' },
                  el('div', { class: 'fu-row__title' }, item.displayName),
                  el('div', { class: 'cell-sub' }, `${relativeDayLabel(ymd) ?? formatJalaliNumeric(ymd)}، ${fa(tehranTimeOfIso(item.startAt))}`)
                ),
                el(
                  'button',
                  {
                    class: 'btn btn--soft btn--sm',
                    type: 'button',
                    onclick: () =>
                      noteEditor(editorHost, item, () => {
                        dirty = true;
                        window.dispatchEvent(new Event('todos:changed'));
                        paint(items.filter((i) => i !== item));
                      })
                  },
                  icon('edit', 13),
                  'نوشتن گزارش'
                )
              ),
              editorHost
            );
          })
        : [emptyState({ iconName: 'check', title: 'گزارشِ مانده‌ای نمانده است', hint: 'همه جلسه‌های برگزارشده این ماه یادداشت دارند.' })])
    );
  };
  const modal = openModal({
    title: 'گزارش جلسه‌های مانده',
    body: el(
      'div',
      { class: 'tdash-stack' },
      el('span', { class: 'cell-sub' }, 'هر جلسه را باز کنید، یادداشت را بنویسید و ذخیره کنید؛ مورد از صف کنار می‌رود.'),
      list
    ),
    onClose: () => {
      if (dirty && container.isConnected) refreshMissingNotesBadge(container);
    }
  });
  list.replaceChildren(skeletonState('table', 3));
  api
    .get('/api/dashboard/attention')
    .then((r) => paint(r.data?.missingNoteItems ?? []))
    .catch((err) => {
      modal.close();
      toastError(err);
    });
}

function noteEditor(host, target, onSaved) {
  if (host.childElementCount) {
    host.replaceChildren();
    return;
  }
  const ta = el('textarea', {
    class: 'textarea',
    rows: 3,
    maxlength: 2000,
    placeholder: 'نتیجه و مشاهده‌های این جلسه برای همین دانش‌آموز…',
    'aria-label': `یادداشت جلسه ${target.displayName}`,
    style: { width: '100%', resize: 'vertical', minHeight: '56px', fontSize: 'var(--fs-sm)' }
  });
  const sel = el('select', { class: 'select', 'aria-label': 'اقدام بعدی', style: { width: 'auto', padding: 'var(--sp-1) var(--sp-2)', fontSize: 'var(--fs-xs)' } },
    ...Object.entries(NEXT_ACTION_LABELS).map(([v, label]) => el('option', { value: v }, label))
  );
  const status = el('span', { class: 'cell-sub', 'aria-live': 'polite' });
  const save = el(
    'button',
    {
      class: 'btn btn--primary btn--sm',
      type: 'button',
      disabled: true,
      onclick: async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          await api.put(`/api/appointments/${target.appointmentId}/students/${target.studentId}/note`, { session_note: ta.value, next_action: sel.value });
          toast('گزارش جلسه ذخیره شد', 'success');
          host.replaceChildren();
          onSaved?.();
        } catch (err) {
          toastError(err);
          btn.disabled = false;
        }
      }
    },
    icon('check', 14),
    'ذخیره گزارش'
  );
  host.replaceChildren(
    el(
      'div',
      { class: 'sess-note' },
      el('div', { class: 'sess-note__head' }, icon('file', 13), 'یادداشت جلسه'),
      ta,
      el('div', { class: 'sess-note__actions' }, el('span', { class: 'cell-sub' }, 'اقدام بعدی:'), sel, el('span', { style: { flex: 1 } }), status, save)
    )
  );
  api
    .get(`/api/appointments/${target.appointmentId}/students/${target.studentId}/note`)
    .then((r) => {
      ta.value = r.data?.sessionNote ?? '';
      sel.value = r.data?.nextAction ?? 'none';
      save.disabled = false;
      ta.focus();
    })
    .catch((err) => {
      status.textContent = errorStateMessage(err, 'یادداشت پیشین بارگذاری نشد؛ برای جلوگیری از جایگزینی، ذخیره قفل است.');
    });
}

function openSessionSheet(appt, nameMap, onDone, onNoteSaved = onDone) {
  const nameOf = (s) => `${nameMap.get(s.studentId)?.firstName ?? ''} ${nameMap.get(s.studentId)?.lastName ?? ''}`.trim() || 'دانش‌آموز';
  const studs = (appt.students ?? []).filter((s) => s.attendance !== 'cancelled');
  const ATT = { present: 'حاضر', late: 'تأخیر', absent: 'غایب' };
  const STATUS = { ...ATT, pending: 'در انتظار ثبت' };
  const TONE = { present: 'ok', late: 'late', absent: 'err' };
  let closeSheet = () => {};
  const tool = (label, iconName, title, onclick) =>
    el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title, onclick }, icon(iconName, 13), label);

  const rows = studs.map((s) => {
    const seg = el('div', { class: 'att-seg', role: 'group', 'aria-label': `ثبت حضور ${nameOf(s)}` });
    const status = el('div', { class: 'cell-sub' });
    const editorHost = el('div');
    const paint = () => {
      status.textContent = `وضعیت: ${STATUS[s.attendance] ?? STATUS.pending}`;
      seg.replaceChildren(
        ...['present', 'late', 'absent'].map((st) =>
          el(
            'button',
            {
              class: `att-seg__btn att-seg__btn--${TONE[st]}${s.attendance === st ? ' is-active' : ''}`,
              type: 'button',
              'aria-pressed': s.attendance === st ? 'true' : 'false',
              onclick: async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                try {
                  await api.patch(`/api/attendance/${appt.id}/${s.studentId}`, { status: st });
                  s.attendance = st;
                  paint();
                  toast(`حضور ${nameOf(s)} ثبت شد`, 'success');
                  onDone?.();
                } catch (err) {
                  toastError(err);
                } finally {
                  btn.disabled = false;
                }
              }
            },
            ATT[st]
          )
        )
      );
    };
    paint();
    return el(
      'div',
      { class: 'sess-item' },
      el('div', { class: 'fu-row' }, el('div', { class: 'fu-row__main' }, el('div', { class: 'fu-row__title' }, nameOf(s)), status), seg),
      el(
        'div',
        { class: 'sess-tools', role: 'group', 'aria-label': `ابزارهای جلسه برای ${nameOf(s)}` },
        tool('گزارش', 'edit', `نوشتن یادداشت جلسه ${nameOf(s)}`, () => noteEditor(editorHost, { appointmentId: appt.id, studentId: s.studentId, displayName: nameOf(s) }, onNoteSaved)),
        tool('تکلیف', 'send', `ارسال تکلیف به ${nameOf(s)}`, () => {
          import('../exercise-send.js')
            .then((m) => m.openExerciseSendModal({ student: { id: s.studentId, firstName: nameMap.get(s.studentId)?.firstName ?? '', lastName: nameMap.get(s.studentId)?.lastName ?? '' } }))
            .catch((err) => toastError(err));
        }),
        tool('فرم', 'file', `فرم رسمی گزارش جلسه ${nameOf(s)} — روی خط زمانی پرونده می‌نشیند`, async () => {
          try {
            const prof = await api.get(`/api/students/${s.studentId}`);
            const m = await import('../case-events.js');
            m.openCaseEventForm({ student: prof.data, appointmentId: appt.id, occurredYmd: tehranYmdOfIso(appt.startAt), onSaved: onDone });
          } catch (err) {
            toastError(err);
          }
        }),
        tool('پرونده', 'student', `پرونده ${nameOf(s)}`, () => {
          closeSheet();
          location.hash = `#/students/${s.studentId}?tab=sessions`;
        })
      ),
      editorHost
    );
  });

  const sheet = openModal({
    title: `جلسه ${fa(tehranTimeOfIso(appt.startAt))} — ${studs.map(nameOf).join('، ') || 'بدون دانش‌آموز'}`,
    body: el(
      'div',
      { class: 'tdash-stack' },
      el('div', { class: 'cell-sub', style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' } }, `${fa(tehranTimeOfIso(appt.startAt))} تا ${fa(tehranTimeOfIso(appt.endAt))}`, sessionTypeChip(appt.sessionType)),
      studs.length ? rows : emptyState({ iconName: 'student', title: 'دانش‌آموزی برای این جلسه ثبت نشده', hint: 'از دکمهٔ «نوبت جدید» دانش‌آموزان این جلسه را ثبت کنید' })
    )
  });
  closeSheet = sheet.close;
}

const CASE_KIND_CHIPS = { session: 'جلسه', event: 'رویداد', survey: 'پرسشنامه', plan: 'طرح', exercise: 'تمرین' };
const CASE_KIND_FILTERS = ['', 'session', 'survey', 'plan', 'event', 'exercise'];

function recentCasesCard(stats) {
  const rows = Array.isArray(stats?.recentCases) ? stats.recentCases : [];
  const todayYmd = tehranTodayYmd();
  const filter = { kind: '', todayOnly: false };
  const listBox = el('div');

  const chipRow = chipFilter({
    ariaLabel: 'فیلتر نوع فعالیت',
    class: 'exb-grades',
    style: { marginBottom: 'var(--sp-2)' },
    items: [
      { node: el('span', { class: 'cell-sub' }, 'نوع:') },
      ...CASE_KIND_FILTERS.map((k) => ({
        dataset: { kindKey: k },
        style: { cursor: 'pointer' },
        label: k === '' ? 'همه' : CASE_KIND_CHIPS[k],
        isOn: () => filter.kind === k,
        onSelect: () => { filter.kind = k; draw(); }
      })),
      {
        label: 'فقط امروز',
        title: 'فقط فعالیت‌هایی که آخرین رویدادشان امروز است',
        style: { cursor: 'pointer' },
        isOn: () => filter.todayOnly,
        onSelect: () => { filter.todayOnly = !filter.todayOnly; draw(); }
      }
    ]
  });
  function draw() {
    const visible = rows.filter((c) =>
      (!filter.kind || c.kind === filter.kind) &&
      (!filter.todayOnly || tehranYmdOfIso(c.lastAt) === todayYmd));
    listBox.replaceChildren(
      ...(visible.length === 0
        ? [
            emptyState({
              iconName: 'student',
              title: rows.length === 0 ? 'هنوز پرونده‌ای باز نکرده‌اید' : 'با این فیلتر موردی نیست',
              hint: rows.length === 0 ? null : 'فیلتر نوع یا «فقط امروز» را بردارید.'
            })
          ]
        : visible.map(recentCaseRow))
    );
  }
  draw();
  return card({
    title: 'پرونده‌های اخیر',
    icon: 'student',
    body: [chipRow.root, listBox],
    bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
    style: { marginBottom: 'var(--sp-4)' }
  });
}

function recentCaseRow(c) {
  const ymd = tehranYmdOfIso(c.lastAt);
  const open = () => { location.hash = `#/students/${c.studentId}`; };
  return el(
    'div',
    { class: 'fu-row', style: { cursor: 'pointer' }, title: 'مشاهده پرونده دانش‌آموز', onclick: open },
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
        'aria-label': `ورود به پرونده ${c.displayName}`,
        title: `ورود به پرونده ${c.displayName}`,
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
  return card({
    title: 'پرسشنامه‌های خانواده',
    icon: 'checklist',
    badge: count > 0 ? el('span', { class: 'badge badge--warning' }, fa(count)) : null,
    body: items.length === 0
      ? emptyState({ iconName: 'checklist', title: 'پرسشنامه در انتظاری ندارید', hint: 'همهٔ پرسشنامه‌های خانواده تکمیل شده است؛ موارد تازه پس از ارسال از سمت خانواده این‌جا می‌آید' })
      : [...sorted.map(surveyRow), rest > 0 ? el('div', { class: 'cell-sub', style: { textAlign: 'center' } }, `و ${fa(rest)} مورد دیگر`) : null],
    bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
    style: { marginBottom: 'var(--sp-4)' },
    dataset: { dashPanel: 'surveys' }
  });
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
        title: `بازکردن فرم‌های خانواده ${s.displayName} در پرونده دانش‌آموز`,
        onclick: (e) => { e.stopPropagation(); location.hash = `#/students/${s.studentId}?tab=timeline&filter=case_events`; }
      }, icon('link', 13), 'فرم‌های خانواده در پرونده'),
      el('span', {}, 'پیوند عمومی فرم فقط با ارسال بات ساخته می‌شود — ارسال دوباره و پاسخ‌ها در پرونده همین دانش‌آموز')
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
    { class: 'fu-row', style: { cursor: 'pointer' }, title: 'مشاهده پرونده دانش‌آموز', onclick: () => { location.hash = `#/students/${s.studentId}`; } },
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
  return card({
    title: 'شروع سریع طرح SLD',
    icon: 'zap',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر، در آغاز دوره هر دانش‌آموز: یکی از شش طرح آماده اختلال یادگیری را باز کنید — در «طرح درمان» با «کپی» نسخه قابل‌ویرایش همان طرح ساخته می‌شود.'),
    body: rows.map((t) =>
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
          title: `بازکردن «${t.title}» در طرح درمان — نسخه دانش‌آموز با «کپی» ساخته می‌شود`,
          onclick: () => { location.hash = '#/treatment-plans'; }
        }, icon('plus', 14), 'ایجاد طرح')
      )),
    bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
    style: { marginBottom: 'var(--sp-4)' }
  });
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
      el('b', {}, isTop ? 'صدرنشین تابلوی پیشرفت' : `رتبه ${fa(scoreRow.rank)}`),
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

  return linkable(
    el(
      'div',
      { class: 'hero-score', style: { cursor: 'pointer' }, title: 'جزئیات در گزارش دوره' },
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
    ),
    '#/reports'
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
    tile('جلسات برگزارشده', myStats.sessions, myStats.sessionsPrev, '#/reports'),
    tile('تمرین افزوده به بانک', myStats.exercises, myStats.exercisesPrev, '#/exercises'),
    tile('رویداد پرونده ثبت‌شده', myStats.events, myStats.eventsPrev, '#/reports'),
    tile('پیگیری انجام‌شده', myStats.followups, myStats.followupsPrev, null)
  );
}

async function officeDashboard(container, { todayData, summaryData, goalData, scoring, knowledge, announcements, waitlist, followups, today }) {
  const parts = [];

  parts.push(
    el(
      'div',
      { class: 'page-head' },
      el(
        'div',
        {},
        el('div', { class: 'page-head__title' }, 'داشبورد'),
        el('div', { class: 'cell-sub' }, formatJalaliFull(todayData.date ?? tehranTodayYmd()))
      ),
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
      kpi('نوبت‌های امروز', fa(todayData.appointments.total), `برنامه‌ریزی‌شده ${fa(todayData.appointments.scheduled)}؛ لغوشده ${fa(todayData.appointments.cancelled)}`, 'primary', null, '#/appointments'),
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

  // جای کارت اعتبارسنجی حفظ می‌شود؛ محتوایش تنبل و بعد از نقاشی از /api/validation-kpis پر می‌شود
  // (پیش‌تر همین کارت با ~۶ کوئری سنگین در هر بار شدن بردار KPI حساب می‌شد)
  if (session.user?.role === 'manager') {
    parts.push(el('div', { class: 'dz-reserve', dataset: { validationZone: '1' } }));
  }

  if (summaryData) {
    const weekHasAny = summaryData.byDay.some((d) => d.total > 0);
    if (weekHasAny) parts.push(weekTrendCard(summaryData, todayData, today));
  }

  if (goalData) parts.push(drawScreeningGoalCard(goalData));

  return parts;
}

function weekTrendCard(summaryData, todayData) {
  return card({
    title: 'روند ۷ روز اخیر',
    badge: el('span', { class: 'badge badge--neutral' }, `${formatJalaliNumeric(addDaysYmd(todayData.date ?? tehranTodayYmd(), -6))} تا ${formatJalaliNumeric(todayData.date ?? tehranTodayYmd())}`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر مرکز، صبح مرور هفته: کدام روزها پر و کدام خالی بوده‌اند تا تصمیم ساعت‌بندی و ظرفیت جلسات روی داده گرفته شود.'),
    body: [
      sparkChart(
        summaryData.byDay.map((d) => d.total),
        summaryData.byDay.map((d) => WEEKDAY_NAMES[iranianWeekdayOfYmd(d.date)]),
        { colAttrs: (v, i) => ({ 'aria-label': `${formatJalaliNumeric(summaryData.byDay[i].date)} — ${fa(v)} نوبت`, role: 'img' }) }
      ),
      el('div', { style: { padding: 'var(--sp-2) 0 0' } },
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/reports'; } }, 'گزارش دوره', icon('chevL', 13))
      )
    ],
    style: { marginBottom: 'var(--sp-4)' }
  });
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

  return card({
    title,
    icon: 'trophy',
    badge: el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' } }, headBadge, linkTo
      ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = linkTo; } }, 'مشاهده همکاران', icon('chevL', 13))
      : null),
    body,
    style: { marginBottom: 'var(--sp-4)' }
  });
}


function followupsDueCard(rows, todayYmd) {
  const open = (Array.isArray(rows) ? rows : (rows?.data ?? [])).filter((f) => (f.status === 'open' || f.status === 'in_progress') && f.dueAt);
  const dueAll = open
    .filter((f) => String(f.dueAt).slice(0, 10) <= todayYmd)
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)));
  const due = dueAll.slice(0, 6);
  if (dueAll.length === 0) return null;
  return card({
    title: 'پیگیری‌های سررسیده',
    icon: 'bell',
    badge: el('span', { class: 'badge badge--error' }, `${fa(dueAll.length)} مورد`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر و دفتر، در شروع روز: چه کسی منتظر تماس مانده تا تصمیم پیگیریِ امروز پیش از سرد شدن خانواده گرفته شود.'),
    body: [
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
    ],
    bodyStyle: { paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' },
    style: { marginBottom: 'var(--sp-4)' }
  });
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
  return card({
    title: 'چه مدت در انتظارند؟',
    icon: 'hourglass',
    badge: el('span', { class: 'badge badge--neutral' }, `${fa(total)} متقاضی`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، هنگام فراخوانی لیست انتظار: چه کسی بیشترین انتظار را داشته تا تصمیم نوبت‌دهی عادلانه گرفته شود.'),
    body: [row('۰ تا ۷ روز', buckets.ok, 'ok'), row('۸ تا ۱۴ روز', buckets.warn, 'warn'), row('۱۵ روز و بیشتر', buckets.late, 'late')],
    foot: el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    ),
    style: { marginBottom: 'var(--sp-4)' }
  });
}

function announcementsCard(announcements) {
  const anItems = (announcements ?? []).slice(0, 3);
  const isOffice = ['manager', 'secretary'].includes(session.user?.role);

  return card({
    class: 'an-card',
    title: 'اطلاع‌رسانی مرکز',
    icon: 'bell',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای همه کاربران، در لحظه ورود: چه خبر تعطیلی یا تغییر برنامه اعلام شده تا تصمیم فردی درباره حضورشان درست باشد.'),
    body: anItems.length
      ? anItems.map((a) =>
          el(
            'div',
            { class: 'an-item' },
            el('div', { class: 'an-item__title' }, a.title),
            el('div', { class: 'an-item__body' }, a.body),
            el('div', { class: 'cell-sub' }, a.createdByName ? a.createdByName : '')
          ))
      : el(
          'div',
          { class: 'an-empty' },
          illoNoAnnouncements(),
          el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0', textAlign: 'center' } },
            'اعلانی منتشر نشده است.',
            isOffice ? el('span', {}, ' — از تنظیمات ← تب «اعلان‌های مدیر» می‌توانید اعلان فعال ثبت کنید.') : null
          )
        ),
    foot: isOffice
      ? el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
          el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/settings?tab=announce'; } }, 'مدیریت اعلان‌ها', icon('chevL', 13)))
      : null
  });
}

function knowledgeCard(knowledge) {
  const knItems = (knowledge ?? []).slice(0, 4);
  const isOffice = ['manager', 'secretary'].includes(session.user?.role);

  return card({
    class: 'kn-card',
    title: 'دانش‌افزایی',
    icon: 'file',
    badge: knItems.length ? el('span', { class: 'badge badge--neutral' }, `${fa(knowledge.length)} مقاله`) : null,
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای درمانگر، در وقفه بین جلسات: چه مطلب تازه‌ای منتشر شده تا تصمیم به‌روزرسانی دانش بالینی گرفته شود.'),
    body: knItems.length
      ? knItems.map((k) =>
          el(
            'button',
            { class: 'kn-item', onclick: () => openKnowledgeReader(k) },
            el('span', { class: `kn-badge kn-badge--${k.category}` }, KNOWLEDGE_CATEGORY_LABELS[k.category] ?? k.category),
            el('span', { class: 'kn-item__title' }, k.title)
          ))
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
        ),
    style: { marginBottom: 'var(--sp-4)' }
  });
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

  return card({
    title: 'سنجش روزانه — گزارش کوتاه',
    icon: 'board',
    badge: el('span', { class: 'badge badge--primary' }, `سال ${fa(goal.jalaliYear)}`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، در پایان روز غربال: چند غربال ثبت و چند مانده تا تصمیم ارجاع یا فراخوان بعدی گرفته شود.'),
    body: [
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
        el('span', { class: 'cell-sub' }, `${fa(goal.yearNormal)} عادی؛ ${fa(goal.yearReferrals)} ارجاع/خاص — جمع سال ${fa(goal.yearDone)}`),
        canOpenScreening
          ? el(
              'button',
              { class: 'btn btn--soft btn--sm', onclick: () => { location.hash = '#/screening'; } },
              'مشاهده سنجش روزانه'
            )
          : null
      ),
      goal.monthlyTarget !== null && !otherGoals.some((g) => g.mode === 'month')
        ? el('div', { class: 'cell-sub', style: { textAlign: 'center', marginTop: 'var(--sp-2)' } }, `هدف ماه جاری: ${fa(goal.monthlyDone)} از ${fa(goal.monthlyTarget)}`)
        : null
    ],
    style: { marginBottom: 'var(--sp-4)' }
  });
}

const FOLLOWUP_TYPE_ID = 'bbbbbbbb-8231-4000-8000-000000000001';

function validationCard(kpis, audits) {
  const isTherapistView = !kpis;
  const share = (k) => k.pct == null ? '—' : `${fa(k.pct)}٪`;
  const validationKpi = (numv, label, hint, route) => {
    const node = el('div', { class: 'pr-kpi', title: hint || '' },
      el('div', { class: 'pr-kpi__num' }, numv),
      el('div', { class: 'pr-kpi__label' }, label));
    if (route) {
      node.style.cursor = 'pointer';
      node.setAttribute('role', 'link');
      node.setAttribute('tabindex', '0');
      node.title = `${hint || label} — مشاهده فهرست پشتِ این عدد`;
      linkable(node, route);
    }
    return node;
  };

  const canAudit = ['manager', 'secretary'].includes(session.user?.role);

  const card = el('div', { class: 'card', dataset: { validationCard: '1' } },
    el('div', { class: 'card__head' },
      el('div', {},
        el('div', { class: 'card__title' }, icon('compass', 16), 'آیا تشخیص‌های ما درست از آب درمی‌آیند؟'),
        el('p', { class: 'hint-text', style: { margin: 'var(--sp-1) 0 0' } },
          'اثبات اعتبار تصمیم‌های بالینی برای اعتماد خانواده و اداره — چهار شاخص از داده واقعی پرونده‌ها، حسابرسی دو-ارزیاب و پیگیری ۳–۶ماهه.')),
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
            validationKpi(share(kpis.hypothesisConvergence), 'هم‌گرایی فرضیه با تصمیم', 'از مسیرهای تصمیم‌گرفته، سهمی که با اسنپ‌شات فرضیه موتور تأیید شدند', '#/students'),
            validationKpi(share(kpis.interventionResponse), 'پاسخ به مداخله', 'از مسیرهای دارای پراپ، سهمی که روند بهبود یا تسلط دارند', '#/reports'),
            validationKpi(share(kpis.reassessOnTime), 'بازنگری به‌موعود', 'از مسیرهای با موعد بازنگری سرآمده، سهمی که جلسه بازنگری‌شان ثبت شده', '#/appointments'),
            validationKpi(kpis.startToIdentification.medianDays == null ? '—' : `${fa(Math.round(kpis.startToIdentification.medianDays))} روز`, 'شروع تا جمع‌بندی شناسایی', `میانه فاصله ساخت پرونده تا اولین گزارش نتایج (${fa(kpis.startToIdentification.students)} پرونده)`, '#/students'))
        : null,
      kpis?.followups
        ? el('div', { class: 'ob-row', style: { marginTop: 'var(--sp-3)' } },
            el('div', { class: 'ob-row__main' },
              el('div', { class: 'cell-main' }, 'شاهد پیامد واقعی — فرم پیگیری ۳–۶ماهه (خانواده)'),
              el('div', { class: 'cell-sub' },
                `${fa(kpis.followups.sent)} فرم ارسال‌شده؛ ${fa(kpis.followups.filled)} پرشده خانواده — وعده مایگریشن ${fa('0082')}: پس از هر مسیر، پیامد واقعی از زبان خانواده شنیده می‌شود.`)),
            el('div', { class: 'ob-row__side' },
              el('button', { class: 'btn btn--ghost btn--sm', onclick: () => openFollowupSendModal() },
                icon('send', 14), 'ارسال به خانواده')))
        : null,
      audits.length
        ? el('div', { class: 'clx-chips', style: { marginTop: 'var(--sp-3)' } },
            ...audits.slice(0, 5).map((a) => el('span', { class: `badge ${a.agreed ? 'badge--success' : 'badge--warning'}`, title: a.note ? `${a.note} — مشاهده روایت بالینی پرونده` : 'مشاهده روایت بالینی پرونده', role: 'link', tabindex: 0, style: { cursor: 'pointer' }, onclick: () => { location.hash = `#/students/${a.studentId}?tab=narrative`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/students/${a.studentId}?tab=narrative`; } } },
              `${a.studentName} — ${a.reviewerA} / ${a.reviewerB} ${a.agreed ? '؛ توافق' : '؛ اختلاف'}`)))
        : el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)' } },
            isTherapistView
              ? 'برای پرونده‌های شما هنوز حسابرسی موردی ثبت نشده است.'
              : 'حسابرسی موردی: مرور یک پرونده توسط دو ارزیاب و ثبت ساده توافق — نتیجه‌ها همین‌جا آرشیو می‌شوند.')
    )
  );
  return card;
}

function openFollowupSendModal() {
  formModal({
    title: 'ارسال فرم پیگیری ۳–۶ماهه به خانواده',
    submitLabel: 'ساخت و ارسال با بات',
    fields: [
      {
        name: 'studentId',
        label: 'پرونده (شناسه دانش‌آموز)',
        required: true,
        hint: 'شناسه را از تب دانش‌آموزان کپی کنید؛ فرم برای ولیّ همان پرونده با بات بله می‌رود.'
      }
    ],
    onSubmit: async (values) => {
      const studentId = String(values.studentId ?? '').trim();
      if (studentId.length < 8) {
        throw new Error('شناسه پرونده را کامل وارد کنید — از تب دانش‌آموزان کپی می‌شود.');
      }
      const created = await api.post(`/api/students/${studentId}/case-events`, { eventTypeId: FOLLOWUP_TYPE_ID, values: {} });
      await api.post(`/api/case-events/${created?.data?.id}/send`, { audience: 'family' });
      toast('فرم پیگیری ۳–۶ماهه برای خانواده ارسال شد', 'success');
      const cardEl = document.querySelector('[data-validation-card]');
      if (cardEl) refreshValidationCard(cardEl);
    }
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
  formModal({
    title: 'حسابرسی موردی — مرور دو-ارزیاب',
    submitLabel: 'ثبت حسابرسی',
    fields: [
      { name: 'student_id', label: 'پرونده (شناسه دانش‌آموز)', placeholder: 'شناسه پرونده — از تب دانش‌آموزان کپی شود', required: true },
      { name: 'reviewer_a', label: 'ارزیاب اول', placeholder: 'نام ارزیاب اول', required: true },
      { name: 'reviewer_b', label: 'ارزیاب دوم', placeholder: 'نام ارزیاب دوم', required: true },
      { name: 'agreed', type: 'switch', label: 'دو ارزیاب به یک جمع‌بندی رسیدند' },
      { name: 'note', type: 'textarea', label: 'یادداشت', rows: 2, placeholder: 'یادداشت کوتاه توافق/اختلاف (اختیاری)' }
    ],
    onSubmit: async (v) => {
      if (v.student_id.length < 8) throw new Error('شناسه پرونده را وارد کنید (از تب دانش‌آموزان کپی شود)');
      if (v.reviewer_a.length < 2 || v.reviewer_b.length < 2) throw new Error('نام هر دو ارزیاب را وارد کنید');
      await api.post('/api/case-audits', {
        student_id: v.student_id,
        reviewer_a: v.reviewer_a,
        reviewer_b: v.reviewer_b,
        agreed: v.agreed,
        note: v.note || null
      });
      toast('حسابرسی موردی ثبت شد', 'success');
      const cardEl = document.querySelector('[data-validation-card]');
      if (cardEl) refreshValidationCard(cardEl);
    }
  });
}

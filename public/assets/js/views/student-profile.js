import { api, qs } from '../api.js';
import { fa, enDigits, formatJalaliDateTime, formatJalaliNumeric, formatStoredJalaliNumeric, STUDENT_GRADES, gradeLabel, isPlaceholderNid, tehranYmdOfIso } from '../format.js';
import { el, icon, formModal, openModal, confirmModal, toast, toastError, statusBadge, dataTable, skeletonState, emptyState, errorState, tabs, callBadge, lockBtn, copyText, ddOpen } from '../ui.js';
import { openStudentDelete } from '../student-delete.js';
import { SPECIAL_NEED_TYPE_LABELS, SPECIAL_NEED_SEVERITY_LABELS, SPECIAL_NEED_SEVERITY_TONES } from '../taxonomy.js';
import { session } from '../api.js';
import { fetchTags, fetchStudentTags, tagChip, openTagEditor } from '../tagging.js';
import { fetchStudentFocus, focusLabels, openFocusEditor } from '../student-focus.js';
import { openCaseEventForm, openCaseEventDetail, canCreateCaseEvents, openChecklistSendModal, fillTargetOf } from '../case-events.js';
import { openExerciseSendModal, renderExercisesTab } from '../exercise-send.js';
import { openGameSendModal } from '../game-send.js';
import { renderClinicalTab } from '../clinical-insights.js';
import { pathwayChip, pathwayOf, canEditPathway, openPathwayModal } from '../session-type.js';
import { openEducationHistory } from '../archive-form.js';
import { openStudentForm } from '../student-form.js';
import { openBotLinkModal, resolveBotUsername, buildBotLink } from '../bot-link.js';
import { renderDocsQuickCard } from '../document-requests.js';
import { arcadeLineOf } from '../arcade-lines.js';
import { openSnapshotModal, openSnapshotBuilder } from '../report-snapshot.js';

const KIND_META = {
  student_created: { icon: 'user', tone: 'success' },
  case_status: { icon: 'refresh', tone: 'accent' },
  special_need: { icon: 'clip', tone: 'warning' },
  tags: { icon: 'tag', tone: 'neutral' },
  waitlist: { icon: 'clock', tone: 'warning' },
  appointment: { icon: 'calendar', tone: 'primary' },
  appointment_moved: { icon: 'undo', tone: 'warning' },
  session_note: { icon: 'file', tone: 'primary' },
  followup: { icon: 'bell', tone: 'error' },
  committee: { icon: 'clip', tone: 'accent' },
  notification: { icon: 'bot', tone: 'success' },
  exercise: { icon: 'file', tone: 'accent' },
  case_event: { icon: 'clip', tone: 'primary' },
  report_export: { icon: 'file', tone: 'accent' }
};

const TIMELINE_FILTERS = [
  { key: 'all', label: 'همه', kinds: null },
  { key: 'sessions', label: 'جلسات', kinds: 'appointment,appointment_moved' },
  { key: 'notes', label: 'یادداشت جلسه (آرشیو)', kinds: 'session_note' },
  { key: 'case_events', label: 'رویدادها/گزارش‌ها', kinds: 'case_event' },
  { key: 'followups', label: 'پیگیری', kinds: 'followup' },
  { key: 'committee', label: 'کمیسیون', kinds: 'committee' },
  { key: 'exercises', label: 'تکلیف تمرین', kinds: 'exercise' },
  { key: 'reports', label: 'گزارش‌های خروجی', kinds: 'report_export' },
  { key: 'messages', label: 'پیام‌ها', kinds: 'notification' },
  { key: 'profile', label: 'پرونده', kinds: 'student_created,case_status,special_need,tags,waitlist' }
];

const TIMELINE_PAGE = 30;

export const TIMELINE_PHASE_META = {
  screening: { label: 'غربال و ورود', icon: 'clock' },
  assessment: { label: 'ارزیابی', icon: 'clip' },
  plan: { label: 'طرح درمان', icon: 'target' },
  treatment: { label: 'دوره درمان', icon: 'calendar' },
  review: { label: 'بازسنجی و تصمیم', icon: 'refresh' }
};
const chapterLabelOf = (ch) => {
  const meta = TIMELINE_PHASE_META[ch.phase] ?? TIMELINE_PHASE_META.screening;
  return ch.phase === 'treatment' && (ch.run ?? 1) > 1 ? `${meta.label} ${fa(ch.run)}` : meta.label;
};

function chapterHeader(ch) {
  const meta = TIMELINE_PHASE_META[ch.phase] ?? TIMELINE_PHASE_META.screening;
  const s = ch.summary ?? {};
  const bits = [];
  if (s.sessions > 0) bits.push(`${fa(s.sessions)} جلسه`);
  if (s.absent > 0) bits.push(`${fa(s.absent)} غایب`);
  if (s.cancelledSessions > 0) bits.push(`${fa(s.cancelledSessions)} لغو`);
  if (s.pendingSessions > 0) bits.push(`${fa(s.pendingSessions)} در انتظار`);
  if (s.exercisesAssigned > 0) bits.push(`${fa(s.exercisesAssigned)} تمرین ارسالی`);
  if (s.exercisesCorrected > 0) bits.push(`${fa(s.exercisesCorrected)} بازخورد تمرین`);
  if (s.followupsCreated > 0) bits.push(`${fa(s.followupsCreated)} پیگیری جدید`);
  if (s.caseEvents > 0) bits.push(`${fa(s.caseEvents)} رویداد`);
  const otherMilestones = Math.max(0, (s.milestones ?? 0) - (s.committeeDecisions ?? 0));
  if (otherMilestones > 0) bits.push(`${fa(otherMilestones)} نقطه کلیدی`);
  const scores = ch.trend?.scores ?? [];
  const bars = scores.length > 1
    ? el('span', { style: { display: 'inline-flex', alignItems: 'flex-end', gap: '2px', height: '14px' } },
        scores.map((x) => el('span', { style: { width: '4px', height: `${Math.max(2, Math.round((x.pct * 14) / 100))}px`, background: 'var(--primary)', opacity: '0.75', display: 'inline-block' } })))
    : null;
  const ap = ch.trend?.attendancePct;
  return el('div', { style: { margin: 'var(--sp-4) 0 var(--sp-2)', paddingBottom: 'var(--sp-2)', borderBottom: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('span', { class: 'badge badge--primary' }, icon(meta.icon, 12), ch.phase === 'treatment' && (ch.run ?? 1) > 1 ? `${meta.label} ${fa(ch.run)}` : meta.label),
      el('span', { class: 'cell-sub' }, `${formatJalaliNumeric(String(ch.from).slice(0, 10))} تا ${formatJalaliNumeric(String(ch.to).slice(0, 10))}`),
      (ap !== null && ap !== undefined) ? el('span', { class: 'badge badge--neutral' }, `حضور ${fa(ap)}٪`) : null,
      bars
    ),
    bits.length > 0 ? el('div', { class: 'cell-sub' }, bits.join('؛ ')) : null
  );
}

/* عنوان بازی نتایج قدیمی — قرارداد §۶ موج: اول نقشه میراث، سپس ARCADE_GAMES، وگرنه خود اسلاگ.
   export برای آزمون رفتاری (الگوی گیت بهداشت: «توابع را export و رفتاری بیازمایید»). */
export function arcadeGameTitleOf(slug) {
  const clean = typeof slug === 'string' ? slug.trim() : '';
  if (clean === '') return '—';
  if (clean === 'stop-signal-fa') return 'ترمز';
  return import('../rehacom.js')
    .then((R) => R?.LEGACY_ARCADE_TITLES?.[clean]
      ?? (R?.ARCADE_GAMES ?? []).find((g) => g.slug === clean)?.titleFa
      ?? clean)
    .catch(() => clean);
}

function arcadeDateFa(row) {
  const raw = typeof row?.created_at === 'string' ? row.created_at.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return '—';
  return formatJalaliNumeric(tehranYmdOfIso(raw));
}

/* خط نتیجه از تابع خالص مشترک arcade-lines.js می‌آید — این نما فقط تاریخ را پیشوند می‌کند
   و «ناتمام» را با همان واژه مشترک می‌چسباند؛ خلاصه جلسه همان قطعه‌ها را با عنوان کارت می‌چیند. */
export function arcadeRowLineFa(row, gameTitle) {
  const date = arcadeDateFa(row);
  const line = arcadeLineOf(row?.end_state, row?.metrics_json);
  if (line.kind === 'abandoned') return `${date}؛ ${gameTitle} — ناتمام`;
  return [date, gameTitle, ...line.parts].join('؛ ');
}

async function arcadeSectionOf(res) {
  const rows = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
  if (!rows.length) {
    return emptyState({ iconName: 'gamepad', title: 'نتیجه‌ای از فعالیت‌های مستقل ثبت نشده', hint: 'اجرای تمرین‌های مستقل در حالت جلسه، نتیجه‌شان اینجا می‌نشیند.' });
  }
  const lines = [];
  for (const row of rows) {
    lines.push(el('p', { class: 'cell-sub' }, arcadeRowLineFa(row, await arcadeGameTitleOf(row?.game_slug))));
  }
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, ...lines);
}

/* قرارداد تب‌های پرونده (۱.۳۰.۱۹) — دو تابع خالص تا آزمون رفتاری بدون DOM بسنجد:
   resolveProfileTab: نگاشت کلیدهای کهنه/تازه به تب موجود + گیت بالینی + حالت کار.
   profileTabItems: ترتیب و برچسب تب‌ها — اطلاعات پایه اول و پیش‌فرض؛ مدارک با شمارش؛ بالینی فقط با مجوز. */
const PROFILE_TAB_ALIASES = { info: 'info', story: 'info', path: 'info', timeline: 'timeline', followups: 'timeline', games: 'sessions', exercises: 'sessions', sessions: 'sessions', comms: 'comms', docs: 'docs', clinical: 'clinical', narrative: 'narrative' };

export function resolveProfileTab(key, { mode = null, canSeeClinical = false } = {}) {
  let t = PROFILE_TAB_ALIASES[key ?? 'info'] ?? 'info';
  if ((t === 'clinical' || t === 'narrative') && !canSeeClinical) t = 'info';
  if ((key === 'story' || key === 'path') && mode === 'work' && canSeeClinical) t = 'clinical';
  return t;
}

export function profileTabItems({ canSeeClinical = false, auxDone = false, appointmentsCount = 0, docsCount = null, onSelect } = {}) {
  const tab = (key, label, iconName) => ({ key, label, icon: iconName, onSelect });
  return [
    tab('info', 'اطلاعات پایه', 'user'),
    tab('sessions', auxDone ? `جلسات و تمرین‌ها (${fa(appointmentsCount)})` : 'جلسات و تمرین‌ها', 'calendar'),
    tab('comms', 'ارتباطات', 'bot'),
    tab('docs', docsCount === null ? 'مدارک' : `مدارک (${fa(docsCount)})`, 'clip'),
    ...(canSeeClinical ? [tab('clinical', 'تفسیر بالینی', 'brain'), tab('narrative', 'گزارش در یک نگاه', 'book')] : []),
    tab('timeline', 'تاریخچه', 'clock')
  ];
}

/* گام ۷ موج ۲۰ — توابع خالص تب جلسات: طبقه‌بندی وضعیت، گروه‌بندی و پالایش، جدا از DOM تا رفتاری آزموده شوند
   (هم‌الگوی resolveProfileTab/todayQueueRows). sessionKindOf واژگان قدیمی stateOf را حفظ می‌کند:
   cancelled/upcoming/absent/noted/noref/pending. */
export const SESSION_STATE_LABELS = { cancelled: 'لغوشده', upcoming: 'برنامه‌ریزی‌شده', absent: 'غایب', noted: 'برگزارشده', noref: 'برگزارشده بدون گزارش', pending: 'در انتظار حضور' };

export function sessionKindOf(a, nowMs, noteApptIds) {
  if (!a) return 'cancelled';
  if (a.status === 'cancelled') return 'cancelled';
  if (Date.parse(a.startAt) > nowMs) return 'upcoming';
  if (a.myAttendance === 'absent') return 'absent';
  if (noteApptIds?.has?.(a.appointmentId)) return 'noted';
  if (a.myAttendance === 'present' || a.myAttendance === 'late') return 'noref';
  return 'pending';
}

export const SESSION_GROUP_DEFS = [
  { key: 'upcoming', label: 'پیش‌رو', kinds: ['upcoming'] },
  { key: 'done', label: 'انجام‌شده', kinds: ['noted', 'noref'] },
  { key: 'pending', label: 'در انتظار حضور', kinds: ['pending'] },
  { key: 'lost', label: 'غایب و لغو', kinds: ['absent', 'cancelled'] }
];

export function groupSessions(appointments, nowMs, noteApptIds) {
  const ordered = [...(appointments ?? [])].sort((a, b) => (a.startAt < b.startAt ? -1 : a.startAt > b.startAt ? 1 : 0));
  return {
    next: ordered.find((a) => a.status === 'scheduled' && Date.parse(a.startAt) > nowMs) ?? null,
    groups: SESSION_GROUP_DEFS.map((g) => ({
      key: g.key,
      label: g.label,
      items: ordered.filter((a) => g.kinds.includes(sessionKindOf(a, nowMs, noteApptIds)))
    })),
    all: ordered
  };
}

export function filterSessions(ordered, filterKey, nowMs, noteApptIds) {
  if (!filterKey || filterKey === 'all') return ordered;
  const def = SESSION_GROUP_DEFS.find((g) => g.key === filterKey);
  if (!def) return ordered;
  return ordered.filter((a) => def.kinds.includes(sessionKindOf(a, nowMs, noteApptIds)));
}

export function sessionRowModel(a, nowMs, noteApptIds) {
  const kind = sessionKindOf(a, nowMs, noteApptIds);
  return {
    id: a.appointmentId,
    startAt: a.startAt,
    timeFa: formatJalaliDateTime(a.startAt),
    dateFa: /^\d{4}-\d{2}-\d{2}/.test(String(a.startAt)) ? formatJalaliNumeric(tehranYmdOfIso(a.startAt)) : '—',
    kind,
    kindLabel: SESSION_STATE_LABELS[kind],
    hasNote: Boolean(noteApptIds?.has?.(a.appointmentId)),
    staffName: a.staffName ?? '—',
    status: a.status,
    myAttendance: a.myAttendance
  };
}

export async function renderStudentProfile(container, ctx) {
  container.replaceChildren(skeletonState('list', 6));
  const id = ctx.params.id;

  let student;
  try {
    student = (await api.get(`/api/students/${id}`)).data;
  } catch (err) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دانش‌آموز پیدا نشد', hint: err.message }));
    return;
  }

  let schools = [];
  let appointments = [];
  let studentTags = [];
  let allTags = [];
  let studentFocus = [];
  let caseEvents = [];
  let noteEvents = [];
  let staff = [];
  let timeline = { data: [], nextAction: null, meta: { hasMore: false } };
  let auxDone = false;
  let auxError = null;
  let pendingTab = null;
  const env = { id, caseEvents, timeline, timelineDeepFilter: null, kindLinks: null, isNewEvent: null, canCompleteFollowup: null, openSnapshotModal: null, onCaseEventSaved: null, refreshEventsData: null, repaintChrome: null, rerenderTabIf: null };
  const auxPromise = (async () => {
  try {
    const aux = await fetchProfileAuxData(id);
    ({ schools, appointments, studentTags, allTags, studentFocus, caseEvents, noteEvents, staff, timeline } = aux);
    env.caseEvents = caseEvents;
    env.timeline = timeline;
  } catch (err) {
    auxError = err;
    toastError(err);
  }
  })();

  const schoolName = (sid) => schools.find((s) => s.id === sid)?.name ?? null;

  const canManageTags = session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role);
  const canManageCase = session.user && ['manager', 'secretary'].includes(session.user.role);
  const canSeeClinical = session.user && (
    ['manager', 'secretary'].includes(session.user.role) ||
    (session.user.role === 'therapist' && Boolean(student.ownerStaffId) && student.ownerStaffId === session.user.staffId)
  );

  const eventsOfAppt = (apptId) => caseEvents.filter((e) => e.appointmentId === apptId && e.status !== 'cancelled');
  const noteApptIdSet = () => new Set(noteEvents.map((n) => (n.ref?.id ? String(n.ref.id).split('/')[0] : null)).filter(Boolean));
  const canCompleteFollowup = () => session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role);

  const seenKey = `cs.profile.seen.${id}`;
  let seenAt = null;
  try { seenAt = localStorage.getItem(seenKey); } catch { seenAt = null; }
  const isNewEvent = (e) => Boolean(seenAt && e.at > seenAt);
  setTimeout(() => { try { localStorage.setItem(seenKey, new Date().toISOString()); } catch {} }, 5000);

  const upcomingAppt = () => {
    const nowMs = Date.now();
    return appointments
      .filter((a) => a.status === 'scheduled' && Date.parse(a.startAt) > nowMs)
      .sort((a, b) => (a.startAt < b.startAt ? -1 : 1))[0] ?? null;
  };
  const missingReportAppts = () => {
    const nowMs = Date.now();
    const notes = noteApptIdSet();
    return appointments
      .filter((a) => a.status === 'scheduled' && Date.parse(a.startAt) <= nowMs && a.myAttendance !== 'cancelled'
        && !notes.has(a.appointmentId) && eventsOfAppt(a.appointmentId).length === 0)
      .sort((a, b) => (a.startAt > b.startAt ? -1 : 1));
  };

  const previousSessionEvent = (apptId) => {
    const cur = appointments.find((a) => a.appointmentId === apptId);
    if (!cur) return null;
    const before = appointments
      .filter((a) => a.appointmentId !== apptId && Date.parse(a.startAt) < Date.parse(cur.startAt))
      .sort((a, b) => (a.startAt > b.startAt ? -1 : 1));
    for (const a of before) {
      const ev = caseEvents
        .filter((e) => e.appointmentId === a.appointmentId && e.status !== 'cancelled' && e.status !== 'draft')
        .sort((x, y) => (x.at > y.at ? -1 : 1))[0];
      if (ev) return { eventTypeId: ev.eventTypeId, at: ev.occurredAt ?? ev.createdAt, payload: ev.payload ?? {} };
    }
    return null;
  };

  async function markAttendance(a, status) {
    try {
      await api.patch(`/api/attendance/${a.appointmentId}/${id}`, { status });
      toast('حضور جلسه ثبت شد', 'success');
      if (await refreshCore()) { repaintChrome(); rerenderTabIf(['sessions', 'timeline']); }
    } catch (err) {
      toastError(err);
    }
  }
  function openAttendanceModal(a) {
    const { close } = openModal({
      title: `ثبت حضور — جلسه ${formatJalaliDateTime(a.startAt)}`,
      body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
        [['present', 'حاضر'], ['late', 'حضور با تأخیر'], ['absent', 'غایب'], ['cancelled', 'لغو جلسه']].map(([st, lbl]) =>
          el('button', {
            class: 'btn btn--soft btn--sm', type: 'button',
            onclick: (ev) => lockBtn(ev.currentTarget, async () => { await markAttendance(a, st); close(); })
          }, lbl))
      )
    });
    void close;
  }

  /* هدر پرونده (بازطراحی ۱.۳۰.۱۹): یک ردیف اقدام کوتاه — مسیر، ثبت رویداد، ارسال با بله، ویرایش.
     دکمه‌های «گزارش معلم» و «گزارش قطعی» و کشوی «اقدامات پرونده» حذف شدند: گزارش معلم همان
     «پیام آزاد» تب ارتباطات است (با گیرنده و پیامک)، گزارش دوره از کارت مسیر در تب بالینی صادر می‌شود،
     و اقدامات کشو (برچسب/هدف/معلم/تحصیل) همین‌جا در تب اطلاعات پایه خانه دارند. */
  function buildProfileHeader() {
    const nextActionBlock = auxDone ? buildNextActionBlock(timeline.nextAction) : null;
    const missing = auxDone ? missingReportAppts() : [];
    const pathway = student.pathway ? pathwayOf(student.pathway) : null;
    const pathBtn = canEditPathway(student)
      ? el('button', {
          class: 'btn btn--soft profile-head__path', type: 'button',
          title: 'انتخاب مسیر پرونده — تفسیر بالینی، فرم‌های پیشنهادی و گام‌های مسیر مداخله بر همین اساس شاخه می‌خورد',
          onclick: (e) => lockBtn(e.currentTarget, () => openPathwayModal(student, onPathwaySaved))
        }, icon('target', 18), pathway ? 'تغییر مسیر پرونده' : 'انتخاب مسیر پرونده')
      : null;
    return el('div', { class: 'profile-head' },
      el('div', { class: 'profile-head__row' },
        el('div', { class: 'avatar-lg' }, student.firstName.charAt(0)),
        el('div', { class: 'profile-head__main' },
          el('h2', { class: 'profile-head__name' }, `${student.firstName} ${student.lastName}`),
          el('div', { class: 'profile-head__badges' },
            statusBadge(student.active ? 'active' : 'inactive'),
            student.gender ? statusBadge(student.gender) : null,
            student.grade ? el('span', { class: 'badge badge--neutral' }, gradeLabel(student.grade)) : null,
            pathwayChip(student.pathway)
              ?? el('span', { class: 'badge badge--neutral', title: 'مسیر پرونده هنوز تعیین نشده — پیش‌فرض: مسیر اختلال یادگیری' }, 'مسیر: تعیین‌نشده'),
            auxDone && Array.isArray(timeline?.meta?.chapters) && timeline.meta.chapters.length > 0
              ? el('span', { class: 'badge badge--primary', title: 'مرحله جاری پرونده — از فصل‌بندی تاریخچه' },
                  `مرحله جاری: ${chapterLabelOf(timeline.meta.chapters.at(-1))}`)
              : null,
            student.ownerName
              ? el('span', { class: 'badge badge--accent', title: 'مسئول پرونده — سپردن رسمی پرونده به درمانگر' }, `مسئول: ${student.ownerName}`)
              : null,
            student.specialNeedType
              ? el('span', { class: `badge badge--${student.specialNeedSeverity === 'severe' ? 'error' : 'warning'}`, title: 'نیاز ویژه شناسایی‌شده' },
                  SPECIAL_NEED_TYPE_LABELS[student.specialNeedType] ?? student.specialNeedType)
              : null,
            el('span', { class: 'cell-sub' }, `مدرسه: ${schoolName(student.schoolId) ?? '—'}${student.className ? ` — ${student.className}` : ''}`)
          )
        )
      ),
      el('div', { class: 'profile-head__actions' },
        pathBtn,
        canCreateCaseEvents()
          ? el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => openCaseEventForm({ student, onSaved: onCaseEventSaved }) }, icon('plus', 14), 'ثبت رویداد تازه')
          : null,
        canCreateCaseEvents() ? baleSendMenu() : null,
        el('button', {
          class: 'btn btn--soft', type: 'button',
          title: 'ویرایش اطلاعات پایه، کلاس، ولیّ و مدرسه',
          onclick: (e) => lockBtn(e.currentTarget, () => openStudentForm({ student, onSaved: onStudentSaved }))
        }, icon('edit', 16), 'ویرایش اطلاعات')
      ),
      auxDone && (nextActionBlock || missing.length > 0)
        ? el('div', { class: 'profile-head__next' },
            nextActionBlock,
            missing.length > 0
              ? el('button', {
                  class: 'chip', type: 'button',
                  title: 'ثبت گزارش برای قدیمی‌ترین جلسه بی‌گزارش',
                  onclick: () => { const m = missing[0]; openCaseEventForm({ student, appointmentId: m.appointmentId, previousEventRef: previousSessionEvent(m.appointmentId), onSaved: onCaseEventSaved }); }
                }, icon('file', 13), `${fa(missing.length)} جلسه بی‌گزارش`)
              : null)
        : null
    );
  }

  function buildBasicInfoCard() {
    const focusBadges = studentFocus.length > 0
      ? el('div', { class: 'profile-tags__list' }, studentFocus.map((f) =>
          el('span', { class: 'tag-chip', title: 'هدف شناختی پروفایل' }, icon('target', 12), f.fa)))
      : el('span', { class: 'cell-sub' }, 'بدون هدف شناختی — برای پیشنهاد هدفمند کارت در «ارسال تمرین»، هدف‌ها را انتخاب کنید.');
    const focusRow = el('div', { class: 'profile-tags' },
      focusBadges,
      canManageTags
        ? el('button', {
            class: 'btn btn--soft btn--sm',
            onclick: () => openFocusEditor({ student, onSaved: onFocusSaved })
          }, icon('target', 15), studentFocus.length === 0 ? 'افزودن هدف' : 'ویرایش هدف‌ها')
        : null
    );

    const tagsRow = el('div', { class: 'profile-tags' },
      el('div', { class: 'profile-tags__list' },
        studentTags.length === 0
          ? el('span', { class: 'cell-sub' }, 'بدون برچسب — برای دسته‌بندی بر اساس نوع اختلال، پایه و نوع مدرسه برچسب اضافه کنید.')
          : studentTags.map((t) => tagChip(t))
      ),
      canManageTags
        ? el('button', {
            class: 'btn btn--soft btn--sm',
            onclick: () => openTagEditor({
              student,
              tags: allTags,
              current: studentTags,
              canCreateTag: session.user?.role === 'manager',
              onSaved: onTagsSaved
            })
          }, icon('tag', 15), studentTags.length === 0 ? 'افزودن برچسب' : 'ویرایش برچسب‌ها')
        : null
    );

    return el('div', { class: 'card' },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'اطلاعات پایه'),
        canManageCase
          ? el('button', {
              class: 'btn btn--ghost btn--sm profile-delete-btn', type: 'button',
              title: 'حذف کامل پرونده — فقط مدیر و منشی؛ با تأیید دو مرحله‌ای',
              onclick: (e) => lockBtn(e.currentTarget, () => openStudentDelete(student, { onDeleted: () => { location.hash = '#/students'; } }))
            }, icon('trash', 14), 'حذف پرونده')
          : null
      ),
      el('div', { class: 'card__body' },
        el('div', { class: 'info-list' },
          row('کد ملی', el('span', { dir: 'ltr' }, isPlaceholderNid(student.nationalId) ? '— (ثبت نشده)' : fa(student.nationalId))),
          row('تاریخ تولد', student.birthDate ? formatStoredJalaliNumeric(student.birthDate) : '—'),
          row('مدرسه', schoolName(student.schoolId) ?? '—'),
          row('کلاس', student.className
            ? el('span', { class: 'cell-phone' },
                el('span', {}, student.teacherName
                  ? `${student.className} — معلم: ${student.teacherName}`
                  : student.className),
                student.teacherPhone
                  ? callBadge(student.teacherPhone, `تماس با معلم ${student.teacherName} — ${fa(student.teacherPhone)}`)
                  : null)
            : '—'),
          row('نام ولی', student.guardianName ?? '—'),
          row('نسبت ولی', relationLabel(student.guardianRelation)),
          row('تلفن ولی', student.guardianPhone
            ? el('span', { class: 'cell-phone' },
                el('span', { dir: 'ltr' }, fa(student.guardianPhone)),
                callBadge(student.guardianPhone, `تماس با ولیّ ${student.firstName} ${student.lastName} — ${fa(student.guardianPhone)}`))
            : '—'),
          row('تاریخ ثبت', formatJalaliNumeric((student.createdAt || '').slice(0, 10))),
          canManageCase ? null : row('مسئول پرونده', student.ownerName ?? '—')
        ),
        canManageCase
          ? el('div', { style: { marginTop: 'var(--sp-4)' } }, buildOwnerEditor(student, onOwnerSaved))
          : null,
        el('div', { style: { marginTop: 'var(--sp-4)' } }, focusRow),
        el('div', { style: { marginTop: 'var(--sp-4)' } }, tagsRow),
        buildSpecialNeedBlock(student, canManageCase || canSeeClinical, container, ctx),
        el('div', {
          class: 'card',
          style: { marginTop: 'var(--sp-4)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }
        },
          el('div', {},
            el('div', { class: 'card__title', style: { fontSize: '14px', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } }, icon('school', 16), 'تاریخچه تحصیلی'),
            el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'سابقه سال‌به‌سال: کجا درس خوانده، سطح هر سال و توضیحات')
          ),
          el('button', {
            class: 'btn btn--soft btn--sm',
            onclick: () => openEducationHistory(student)
          }, icon('eye', 15), 'مشاهده / مدیریت')
        ),
        renderTeachersCard(student, container, ctx)
      )
    );
  }

  /* تب‌ها (بازطراحی ۱.۳۰.۱۹): «اطلاعات پایه» اول و پیش‌فرض؛ «مسیر بالینی» حذف شد (برگهٔ جلسه‌اش
     تکرار نوار اقدام هدر بود و ریل مراحلش به تابع تعریف‌نشده openRecords می‌رسید — کلیک = ReferenceError)؛
     «مدارک» که بالای تب‌ها کارت جدا بود، تب شد و جای دو دکمهٔ گزارش هدر را گرفت. */
  const content = el('div', { id: 'profile-tabpanel', role: 'tabpanel' });
  const tabAnnounce = el('span', { class: 'sr-only', 'aria-live': 'polite' });
  let activeTabKey = 'info';
  let docsCount = null;

  function normalizeTab(key) {
    return resolveProfileTab(key, { mode: ctx.query?.mode ?? null, canSeeClinical });
  }

  function renderInfoTabContent(box) {
    box.replaceChildren(buildBasicInfoCard());
  }

  function renderDocsTabContent(box) {
    box.replaceChildren(skeletonState('list', 3));
    renderDocsQuickCard(box, student, {
      onChanged: () => renderDocsTabContent(box),
      onLoaded: ({ docs }) => {
        docsCount = docs;
        repaintChrome();
      }
    });
  }

  function renderTimelineTabContent(box) {
    if (auxError) {
      box.replaceChildren(errorState(auxError, async () => { if (await refreshAuxData()) { repaintChrome(); rerenderTabIf(['timeline']); } }));
      return;
    }
    renderTimelineTab(env, box);
  }

  function selectTab(key, { silent = false } = {}) {
    activeTabKey = normalizeTab(key);
    tabBar.setActive(activeTabKey);
    tabAnnounce.textContent = `تب ${(segItems().find((t) => t.key === activeTabKey)?.label ?? '')}`;
    if (!silent) { content.replaceChildren(skeletonState('list', 4)); content.setAttribute('aria-busy', 'true'); }
    if (!auxDone) { pendingTab = activeTabKey; return; }
    const renderer = {
      clinical: renderClinicalTabContent,
      narrative: renderNarrativeTabContent,
      sessions: renderSessionsSegment,
      comms: renderCommsTab,
      docs: renderDocsTabContent,
      info: renderInfoTabContent,
      timeline: renderTimelineTabContent
    }[activeTabKey];
    (renderer ?? renderInfoTabContent)(content);
    content.setAttribute('aria-busy', 'false');
  }

  function renderSessionsSegment(box) {
    if (auxError) {
      box.replaceChildren(errorState(auxError, async () => { if (await refreshAuxData()) { repaintChrome(); rerenderTabIf(['sessions']); } }));
      return;
    }
    const sessBox = el('div', {});
    const exBox = el('div', {});
    const arcadeBox = el('div', {});
    const recBox = el('div', {});
    const progressBox = el('div', {});
    const effortBox = el('div', {});
    const gamesBox = el('div', {});
    const gameEvidenceBox = el('div', {});
    box.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } },
      sessBox,
      el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'تکلیف تمرین')),
        el('div', { class: 'card__body' },
          exBox)),
      el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'بازی‌های تعاملی')),
        el('div', { class: 'card__body' },
          el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-3)' } },
            'لینک‌های خانه، نشست‌ها و نتایج بازی‌ها — ارسال بازی از حالت جلسه ماژول بازی‌های تعاملی انجام می‌شود.'),
          arcadeBox,
          recBox,
          progressBox,
          effortBox,
          el('div', { class: 'rx-games-sep' }, icon('gamepad', 15), 'تمرین‌های درمانی سابقه این پرونده'),
          gamesBox)),
      el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'شواهد بازی — پایش عملکرد جلسه')),
        el('div', { class: 'card__body' },
          gameEvidenceBox))));
    renderSessionsTab(sessBox);
    renderExercisesTabContent(exBox);
    renderArcadeTabContent(arcadeBox);
    renderProgressCards(recBox, progressBox, effortBox);
    renderGamesTabContent(gamesBox);
    renderGameEvidenceSegment(gameEvidenceBox);
  }

  /* سه کارت تحلیلی/انگیزشی تازه موج ۱۹ و موج اتصال بازی‌ها به پرونده (بند الف-۱ سند توصیه‌گر
     + §۱۰ لایه انگیزشی سند نقد کاپیتان‌لاگ) — واکشی با ایمپورت پویا تا باندل پروفایل سنگین نشود.
     خطای ایمپورت/اجرای هر سه کارت مستقل رندر می‌شود. */
  function renderProgressCards(recBox, progressBox, effortBox) {
    recBox.replaceChildren(skeletonState('list', 2));
    progressBox.replaceChildren(skeletonState('list', 3));
    effortBox.replaceChildren(skeletonState('list', 2));
    import('../progress-panel.js')
      .then((m) => {
        m.renderRecommendationCard(recBox, student.id);
        m.renderProgressPanel(progressBox, student.id, { childName: `${student.firstName} ${student.lastName}`.trim() });
        m.renderEffortCard(effortBox, student.id, { childName: `${student.firstName} ${student.lastName}`.trim() });
      })
      .catch((err) => {
        recBox.replaceChildren(errorState(err, () => renderProgressCards(recBox, progressBox, effortBox)));
        progressBox.replaceChildren(errorState(err, () => renderProgressCards(recBox, progressBox, effortBox)));
        effortBox.replaceChildren(errorState(err, () => renderProgressCards(recBox, progressBox, effortBox)));
      });
  }

  function renderGameEvidenceSegment(box) {
    box.replaceChildren(skeletonState('list', 2));
    import('../profile/game-evidence.js')
      .then((m) => m.renderGameEvidenceCard(box, student))
      .catch((err) => box.replaceChildren(errorState(err, () => renderGameEvidenceSegment(box))));
  }

  function segItems() {
    return profileTabItems({ canSeeClinical, auxDone, appointmentsCount: appointments.length, docsCount, onSelect: selectTab });
  }

  function baleSendMenu() {
    const panel = el('div', { class: 'dd__panel', style: { display: 'none' } });
    const btn = el('button', { class: 'btn btn--soft', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
      icon('send', 16), 'ارسال با بله', icon('chevD', 12));
    const root = el('div', { class: 'dd' }, btn, panel);
    function close() {
      panel.style.display = 'none';
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', outside, true);
      document.removeEventListener('keydown', esc, true);
    }
    function outside(e) { if (!root.contains(e.target)) close(); }
    function esc(e) { if (e.key === 'Escape') { close(); btn.focus(); } }
    btn.addEventListener('click', () => {
      const open = panel.style.display !== 'none';
      if (open) { close(); return; }
      panel.replaceChildren(
        el('button', { class: 'dd__item', onclick: () => { close(); openChecklistSendModal({ student, onSent: onCaseEventSaved }); } }, icon('checklist', 14), el('span', {}, 'چک‌لیست جلسه')), 
        el('button', { class: 'dd__item', onclick: () => { close(); openExerciseSendModal({ student, onSent: onBaleSent }); } }, icon('file', 14), el('span', {}, 'تمرین‌های دانش‌آموز')),
        el('button', { class: 'dd__item', onclick: () => { close(); openGameSendModal({ student, onSent: onBaleSent }); } }, icon('zap', 14), el('span', {}, 'بازی‌های دانش‌آموز'))
      );
      ddOpen(btn, panel);
      document.addEventListener('mousedown', outside, true);
      document.addEventListener('keydown', esc, true);
    });
    return root;
  }

  let tabBar = tabs(segItems(), 'info');
  tabBar.root.querySelectorAll('[role="tab"]').forEach((b) => b.setAttribute('aria-controls', 'profile-tabpanel'));

  let profileHeader = buildProfileHeader();

  container.replaceChildren(
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'پروفایل دانش‌آموز'),
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)' } },
        el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { location.hash = '#/students'; } }, icon('chevR', 16), 'بازگشت به فهرست')
      )
    ),
    profileHeader,
    el('div', { style: { marginTop: 'var(--sp-4)' } }, tabBar.root),
    el('div', { style: { marginTop: 'var(--sp-4)' } }, content, tabAnnounce)
  );

  const requestedTab = ctx.query?.tab;
  const timelineDeepFilter = ctx.query?.filter ?? (requestedTab === 'followups' ? 'followups' : null);
  env.timelineDeepFilter = timelineDeepFilter;
  selectTab(requestedTab ? normalizeTab(requestedTab) : 'info');

  const deepAction = ctx.query?.action;
  if (deepAction === 'event' && canCreateCaseEvents()) openCaseEventForm({ student, onSaved: onCaseEventSaved });
  else if (deepAction === 'definite') openSnapshotBuilder(student, { onIssued: onSnapshotIssued });

  auxPromise.then(() => {
    auxDone = true;
    repaintChrome();
    const target = pendingTab ?? activeTabKey;
    pendingTab = null;
    selectTab(target);
  });

  let refreshSeq = 0;
  const seqGuard = () => { const s = ++refreshSeq; return () => s === refreshSeq; };

  function repaintChrome() {
    /* حفظ فوکوس (ممیزی a11y موج ۲۰): replaceWith المان فوکوس‌شده را از DOM می‌برد و فوکوس به body
       می‌افتد و Tab از بالای سند restart می‌شود — تب فعال را با data-tab و دکمهٔ هدر را با متنش برمی‌گردانیم. */
    const prevFocus = document.activeElement;
    const prevTab = prevFocus instanceof Element && tabBar.root.contains(prevFocus)
      ? (prevFocus.closest('[role="tab"]')?.dataset?.tab ?? null)
      : null;
    const prevHeadBtn = prevFocus instanceof Element && profileHeader.contains(prevFocus)
      ? (prevFocus.closest('button')?.textContent?.trim() ?? null)
      : null;
    const freshHead = buildProfileHeader();
    profileHeader.replaceWith(freshHead);
    profileHeader = freshHead;
    const freshBar = tabs(segItems(), activeTabKey);
    freshBar.root.querySelectorAll('[role="tab"]').forEach((b) => b.setAttribute('aria-controls', 'profile-tabpanel'));
    tabBar.root.replaceWith(freshBar.root);
    tabBar = freshBar;
    if (prevTab) freshBar.root.querySelector(`[role="tab"][data-tab="${prevTab}"]`)?.focus();
    else if (prevHeadBtn) {
      [...freshHead.querySelectorAll('button')].find((b) => b.textContent.trim() === prevHeadBtn)?.focus();
    }
  }

  function rerenderTabIf(keys) {
    const wanted = [...new Set((keys ?? []).map(normalizeTab))];
    if (wanted.includes(activeTabKey)) selectTab(activeTabKey, { silent: true });
  }

  async function refreshCore() {
    const isStale = seqGuard();
    try { student = (await api.get(`/api/students/${id}`)).data; } catch (err) { toastError(err); return false; }
    return isStale();
  }

  async function refreshTagsData() {
    const isStale = seqGuard();
    try { studentTags = await fetchStudentTags(id); allTags = await fetchTags(); } catch (err) { toastError(err); return false; }
    return isStale();
  }

  async function refreshFocusData() {
    const isStale = seqGuard();
    try {
      const [keys, map] = await Promise.all([fetchStudentFocus(id), focusLabels()]);
      studentFocus = keys.map((k) => ({ key: k, fa: map[k] ?? k }));
    } catch (err) { toastError(err); return false; }
    return isStale();
  }

  async function refreshEventsData() {
    const isStale = seqGuard();
    try {
      const [evRes, tlRes] = await Promise.all([
        api.get(`/api/students/${id}/case-events${qs({ limit: 200 })}`).catch(() => ({ data: [] })),
        api.get(`/api/students/${id}/timeline${qs({ limit: TIMELINE_PAGE })}`)
      ]);
      caseEvents = evRes.data;
      timeline = tlRes;
      env.caseEvents = caseEvents;
      env.timeline = timeline;
    } catch (err) { toastError(err); return false; }
    return isStale();
  }

  /* تلاش دوبارهٔ داده‌های جانبی پس از خطا (ممیزی a11y موج ۲۰): خطای واکشی نباید به حالت خالی دروغین
     تبدیل شود — تب‌ها errorState با همین تلاش دوباره نشان می‌دهند. */
  async function refreshAuxData() {
    const isStale = seqGuard();
    try {
      const aux = await fetchProfileAuxData(id);
      if (!isStale()) return false;
      ({ schools, appointments, studentTags, allTags, studentFocus, caseEvents, noteEvents, staff, timeline } = aux);
      env.caseEvents = caseEvents;
      env.timeline = timeline;
      auxError = null;
      return true;
    } catch (err) { toastError(err); return false; }
  }

  const onStudentSaved = async () => { if (await refreshCore()) { repaintChrome(); rerenderTabIf(['info', 'comms']); } };
  const onTagsSaved = async () => { if (await refreshTagsData()) { repaintChrome(); rerenderTabIf(['info']); } };
  const onFocusSaved = async () => { if (await refreshFocusData()) { repaintChrome(); rerenderTabIf(['info']); } };
  const onPathwaySaved = async () => { if (await refreshCore()) { repaintChrome(); rerenderTabIf(['info', 'clinical']); } };
  const onOwnerSaved = async () => { if (await refreshCore()) repaintChrome(); };
  const onSpecialNeedSaved = async () => { if (await refreshCore()) { repaintChrome(); rerenderTabIf(['info']); } };
  const onCaseEventSaved = async () => { if (await refreshEventsData()) { repaintChrome(); rerenderTabIf(['timeline', 'sessions']); } };
  const onBaleSent = async () => { if (await refreshEventsData()) { repaintChrome(); rerenderTabIf(['timeline', 'sessions', 'exercises']); } };
  env.isNewEvent = isNewEvent;
  env.canCompleteFollowup = canCompleteFollowup;
  env.refreshEventsData = refreshEventsData;
  env.repaintChrome = repaintChrome;
  env.rerenderTabIf = rerenderTabIf;
  env.onCaseEventSaved = onCaseEventSaved;
  env.openSnapshotModal = (sid) => openSnapshotModal(student, sid, { onChanged: onSnapshotIssued });

  async function onSnapshotIssued() {
    if (await refreshEventsData()) { repaintChrome(); rerenderTabIf(['timeline']); }
  }

  function renderExercisesTabContent(box) {
    renderExercisesTab(box, { student, onChanged: async () => { if (await refreshEventsData()) rerenderTabIf(['timeline', 'sessions']); } });
  }

  function renderArcadeTabContent(box) {
    box.replaceChildren(skeletonState('list', 2));
    api.get(`/api/games/children/${encodeURIComponent(student.id)}/arcade-results`)
      .then(async (res) => box.replaceChildren(await arcadeSectionOf(res)))
      .catch((err) => box.replaceChildren(errorState(err, () => renderArcadeTabContent(box))));
  }

  function renderGamesTabContent(box) {
    box.replaceChildren(skeletonState('list', 3));
    import('../games-console.js')
      .then((m) => {
        m.renderRxPanel(box, { childId: student.id, childName: `${student.firstName} ${student.lastName}`, embedded: true });
      })
      .catch((err) => {
        box.replaceChildren(errorState(err, () => renderGamesTabContent(box)));
      });
  }

  function renderNarrativeTabContent(box) {
    box.replaceChildren(skeletonState('list', 3));
    import('../student-narrative.js')
      .then((m) => m.renderNarrativeTab(box, { student }))
      .catch((err) => box.replaceChildren(errorState(err, () => renderNarrativeTabContent(box))));
  }

  async function renderClinicalTabContent(panel) {
    const box = el('div', {});
    panel.replaceChildren(box);
    try {
      await renderClinicalTab(box, { student });
      if (canSeeClinical) renderDxTreeSegment(box);
    } catch (err) {
      box.replaceChildren(errorState(err, () => renderClinicalTabContent(panel)));
    }
  }

  function renderDxTreeSegment(host) {
    const canDecide = session.user && (session.user.role === 'manager' || (session.user.role === 'therapist' && Boolean(student.ownerStaffId) && student.ownerStaffId === session.user.staffId));
    let mounted = null;
    const paint = (slot) => {
      mounted = slot;
      slot.replaceChildren(skeletonState('list', 2));
      import('../profile/dx-tree-card.js')
        .then((m) => m.renderDxTreeCard(slot, student, { canDecide }))
        .catch((err) => slot.replaceChildren(errorState(err, () => paint(slot))));
    };
    const scan = () => {
      const slot = host.querySelector('[data-dx-tree-slot]');
      if (slot && slot !== mounted) paint(slot);
    };
    scan();
    new MutationObserver(scan).observe(host, { childList: true, subtree: true });
  }

  const KIND_LINKS = {
    session_note: { hash: '#/reports', label: 'یادداشت جلسه (آرشیو) در «گزارش جلسات من»' },
    exercise: { hash: '#/exercises', label: 'مشاهده در کارت‌های آماده' },
    followup: { hash: `#/students/${id}?tab=timeline&filter=followups`, label: 'مشاهده در تاریخچه (فیلتر پیگیری)' },
    appointment: { hash: '#/appointments', label: 'مشاهده در تقویم نوبت‌ها' },
    appointment_moved: { hash: '#/appointments', label: 'مشاهده در تقویم نوبت‌ها' },
    notification: { hash: `#/students/${id}?tab=comms`, label: 'مشاهده در تب ارتباطات' },
    waitlist: { hash: '#/waitlist', label: 'مشاهده لیست انتظار' }
  };
  env.kindLinks = KIND_LINKS;

  function renderSessionsTab(box) {
    const counts = { present: 0, absent: 0, pending: 0, cancelled: 0 };
    for (const a of appointments) counts[a.myAttendance] = (counts[a.myAttendance] ?? 0) + 1;

    /* «ادامه از جلسه قبل» — تنها بخش مفید برگهٔ جلسهٔ تب حذف‌شدهٔ «مسیر بالینی»؛ حالا بالای همین تب */
    const lastAppt = appointments
      .filter((a) => Date.parse(a.startAt) <= Date.now() && a.myAttendance !== 'cancelled' && a.myAttendance !== 'absent')
      .sort((a, b) => (a.startAt > b.startAt ? -1 : 1))[0] ?? null;
    const lastEvs = lastAppt ? eventsOfAppt(lastAppt.appointmentId) : [];
    const continueRow = lastAppt
      ? el('div', { class: 'sess-continue' },
          el('span', { class: 'cell-sub' }, `ادامه از جلسه قبل — ${formatJalaliDateTime(lastAppt.startAt)}:`),
          lastEvs.length > 0
            ? el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => openCaseEventDetail(lastEvs[0], { onChanged: onCaseEventSaved }) }, icon('eye', 14), `گزارش جلسه قبل${lastEvs.length > 1 ? ` (${fa(lastEvs.length)})` : ''}`)
            : (canCreateCaseEvents() && lastAppt.status === 'scheduled'
                ? el('button', { class: 'btn btn--soft btn--sm', type: 'button', title: 'ثبت گزارش برای جلسه قبل', onclick: () => openCaseEventForm({ student, appointmentId: lastAppt.appointmentId, onSaved: onCaseEventSaved }) }, icon('plus', 14), 'ثبت گزارش جلسه قبل')
                : el('span', { class: 'cell-sub' }, 'بدون گزارش ثبت‌شده')))
      : null;

    const statsBar = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', marginBottom: 'var(--sp-4)' } },
      el('span', { class: 'badge badge--success' }, `${fa(counts.present)} حاضر`),
      el('span', { class: 'badge badge--error' }, `${fa(counts.absent)} غایب`),
      el('span', { class: 'badge badge--warning' }, `${fa(counts.pending)} در انتظار`)
    );

    const canReport = canCreateCaseEvents();
    const noteApptIds = noteApptIdSet();

    /* کارت «جلسهٔ بعدی» پین‌شده + پالایش وضعیت (گام ۷ موج ۲۰): مهم‌ترین کنش جلو، فهرست قابل‌پالایش پایین.
       ارسال تمرین/بازی مستقیم از کارت جلسهٔ بعدی — خروجی‌شان در تاریخچه و تب ارتباطات می‌نشیند. */
    const nowMs0 = Date.now();
    const grouped = groupSessions(appointments, nowMs0, noteApptIds);
    let sessFilter = 'all';
    const filterBar = el('div', { class: 'tl-filters', role: 'group', 'aria-label': 'پالایش وضعیت جلسات', style: { marginBottom: 'var(--sp-2)' } });
    const tableBox = el('div', {});
    const paintFilterBar = () => {
      filterBar.replaceChildren(
        ...[{ key: 'all', label: 'همه' }, ...SESSION_GROUP_DEFS].map((g) => {
          const on = sessFilter === g.key;
          const n = g.key === 'all' ? appointments.length : (grouped.groups.find((x) => x.key === g.key)?.items.length ?? 0);
          return el('button', { class: `chip${on ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(on), onclick: () => { sessFilter = g.key; paintFilterBar(); paintTable(); } }, `${g.label} (${fa(n)})`);
        })
      );
    };
    const paintTable = () => {
      const rows = filterSessions(grouped.all, sessFilter, nowMs0, noteApptIds);
      if (rows.length === 0) {
        tableBox.replaceChildren(el('p', { class: 'cell-sub', style: { margin: 'var(--sp-2) 0' } }, 'جلسه‌ای در این پالایش نیست — فیلتر دیگری را انتخاب کنید.'));
        return;
      }
      tableBox.replaceChildren(dataTable({
        columns: [
          { key: 'startAt', label: 'زمان', render: (a) => formatJalaliDateTime(a.startAt) },
          { key: 'staffName', label: 'کارمند', render: (a) => a.staffName ?? '—' },
          { key: 'status', label: 'وضعیت نوبت', render: (a) => statusBadge(a.status) },
          { key: 'myAttendance', label: 'حضور', render: (a) => canReport && a.status === 'scheduled'
            ? el('button', { class: 'chip', type: 'button', title: 'ثبت/تغییر حضور', onclick: () => openAttendanceModal(a) }, statusBadge(a.myAttendance))
            : statusBadge(a.myAttendance) },
          { key: 'report', label: 'گزارش', render: reportCell },
          { key: 'go', label: '', align: 'end', render: (a) => el('button', { class: 'btn btn--ghost btn--sm', title: 'مشاهده در تقویم — پرش به همین نوبت', 'aria-label': 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = `#/appointments?date=${tehranYmdOfIso(a.startAt)}&focus=${a.appointmentId}`; } }, icon('calendar', 15)) }
        ],
        rows
      }));
    };
    const nextCard = grouped.next
      ? el('div', { class: 'sess-next', role: 'group', 'aria-label': 'جلسهٔ بعدی' },
          el('div', { class: 'sess-next__info' },
            el('div', { class: 'sess-next__title' }, icon('calendar', 16), `جلسهٔ بعدی — ${formatJalaliDateTime(grouped.next.startAt)}`),
            el('div', { class: 'cell-sub' }, `درمانگر: ${grouped.next.staffName ?? '—'} — تمرین یا بازی بعدی را از همین‌جا به نوبت بعدی ببندید.`)),
          el('div', { class: 'sess-next__cta' },
            el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => openExerciseSendModal({ student, onSent: onBaleSent }) }, icon('file', 14), 'ارسال تمرین'),
            el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => openGameSendModal({ student, onSent: onBaleSent }) }, icon('zap', 14), 'ارسال بازی')))
      : null;

    const sessionLine = () => {
      if (appointments.length === 0) return null;
      const now = Date.now();
      const ordered = [...appointments].sort((a, b) => (a.startAt < b.startAt ? -1 : 1));
      const LABELS = { cancelled: 'لغوشده', upcoming: 'برنامه‌ریزی‌شده', absent: 'غایب', noted: 'برگزارشده', noref: 'برگزارشده بدون گزارش', pending: 'در انتظار حضور' };
      const stateOf = (a) => {
        if (a.status === 'cancelled') return 'cancelled';
        if (Date.parse(a.startAt) > now) return 'upcoming';
        if (a.myAttendance === 'absent') return 'absent';
        if (noteApptIds.has(a.appointmentId)) return 'noted';
        if (a.myAttendance === 'present' || a.myAttendance === 'late') return 'noref';
        return 'pending';
      };
      const reported = ordered.filter((a) => noteApptIds.has(a.appointmentId)).length;
      return el(
        'div',
        { class: 'sline-wrap', style: { marginBottom: 'var(--sp-4)' } },
        el(
          'div',
          { class: 'sline', role: 'group', 'aria-label': 'خط جلسات دوره درمان' },
          ...ordered.map((a) => {
            const st = stateOf(a);
            const evs = eventsOfAppt(a.appointmentId);
            const label = `${formatJalaliDateTime(a.startAt)} — ${LABELS[st]}`;
            return el(
              'button',
              {
                class: `sline__node sline__node--${st}`,
                type: 'button',
                title: label,
                'aria-label': `${label}${st === 'upcoming' || st === 'cancelled' ? ' — بدون کنش' : ' — بازکردن گزارش یا حضور همین جلسه'}`,
                onclick: () => {
                  if (st === 'upcoming' || st === 'cancelled') return;
                  if (evs.length > 0) openCaseEventDetail(evs[0], { onChanged: onCaseEventSaved });
                  else if (canReport && a.status === 'scheduled') openAttendanceModal(a);
                }
              },
              el('span', { class: 'sline__dot', 'aria-hidden': 'true' }),
              el('span', { class: 'sline__label' }, formatJalaliNumeric(tehranYmdOfIso(a.startAt)))
            );
          })
        ),
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } }, `${fa(reported)} از ${fa(appointments.length)} جلسه این دوره گزارش دارد — هر گره را لمس کنید تا گزارش یا حضور همان جلسه باز شود`)
      );
    };

    const reportCell = (a) => {
      const evs = eventsOfAppt(a.appointmentId);
      const hasNote = noteApptIds.has(a.appointmentId);
      const parts = [];
      if (evs.length > 0) {
        parts.push(el('button', {
          class: 'chip is-active',
          type: 'button',
          title: evs.length > 1 ? `نمایش رویدادها — آخرین از ${fa(evs.length)} رویداد این جلسه` : 'نمایش رویدادهای این جلسه',
          'aria-label': evs.length > 1 ? `رویدادهای جلسه (${fa(evs.length)} رویداد — گشودن آخرین)` : 'نمایش رویدادهای این جلسه',
          onclick: () => openCaseEventDetail(evs[0], { onChanged: onCaseEventSaved })
        }, `رویداد (${fa(evs.length)})`));
      }
      if (hasNote) parts.push(el('span', { class: 'badge badge--neutral' }, 'یادداشت'));
      if (parts.length === 0) {
        return canReport && a.status !== 'cancelled'
          ? el('button', {
              class: 'btn btn--soft btn--sm',
              title: 'ثبت گزارش برای این جلسه',
              onclick: () => openCaseEventForm({ student, appointmentId: a.appointmentId, previousEventRef: previousSessionEvent(a.appointmentId), onSaved: onCaseEventSaved })
            }, icon('plus', 13), 'ثبت گزارش')
          : el('span', { class: 'cell-sub' }, '—');
      }
      return el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', justifyContent: 'flex-end' } }, parts);
    };

    box.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__head' },
          el('div', { class: 'card__title' }, 'نوبت‌ها و حضور')
        ),
        el('div', { class: 'card__body' },
          nextCard,
          continueRow,
          sessionLine(),
          statsBar,
          appointments.length === 0
            ? emptyState({ iconName: 'calendar', title: 'هنوز نوبتی ثبت نشده', hint: 'دفتر از «تقویم نوبت‌ها» و درمانگر از «تقویم من» می‌تواند نوبت ثبت کند.' })
            : el('div', {}, filterBar, tableBox)
        )
      )
    );
    if (appointments.length > 0) { paintFilterBar(); paintTable(); }
  }

  async function renderCommsTab(box) {
    box.replaceChildren(skeletonState('list', 4));
    const canManageNotify = Boolean(session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role));

    let familyCard = null;
    let teacherCard = null;
    let teacherMessageCard = null;
    try {
      familyCard = await buildFamilyInviteCard(student, { canManage: canManageNotify });
      teacherCard = await buildTeacherInviteCard(student, { canManage: canManageNotify });
      if (canManageNotify) teacherMessageCard = await buildTeacherMessageCard(student);
    } catch (err) {
      box.replaceChildren(errorState(err, () => renderCommsTab(box)));
      return;
    }

    /* فید خانواده (گام ۲) — آینهٔ کارمند: همان رویدادهایی که خانواده در بله می‌بیند
       (اعلان‌ها، تمرین و بازی و تحویل‌ها، گزارش صادره) از اندپوینت تایم‌لاین موجود با فیلتر kinds — صفر اندپوینت تازه. */
    let feedCard = null;
    try {
      const feedRes = await api.get(`/api/students/${student.id}/timeline${qs({ kinds: 'notification,exercise,report_export', limit: 14 })}`);
      const feedEvents = Array.isArray(feedRes.data) ? feedRes.data : [];
      feedCard = el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'فید خانواده')),
        el('div', { class: 'card__body' },
          el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-3)' } },
            'همان رویدادهایی که خانواده در بله دریافت می‌کند: پیام‌های خودکار، تکلیف و بازی و تحویل‌ها، گزارش صادرشده — خلاصهٔ روزانه ساعت ۲۰:۰۰ برای ولیّ‌های متصل می‌رود و فرمان «آخرین اخبار فرزند» در بات هم در دسترس است.'),
          feedEvents.length === 0
            ? el('p', { class: 'cell-sub', style: { margin: '0' } }, 'هنوز رویدادی برای خانواده ثبت نشده است.')
            : el('div', { style: { display: 'flex', flexDirection: 'column' } },
                feedEvents.map((e, i) => el('div', {
                  style: {
                    display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)',
                    padding: 'var(--sp-2) 0',
                    ...(i > 0 ? { borderTop: '1px solid var(--border-1)' } : {})
                  }
                },
                  el('div', { style: { minWidth: '0' } },
                    el('div', { style: { fontWeight: '600', fontSize: '13px' } }, String(e.title ?? '')),
                    e.subtitle ? el('div', { class: 'cell-sub', style: { marginTop: '2px' } }, String(e.subtitle)) : null
                  ),
                  el('div', { class: 'cell-sub', style: { whiteSpace: 'nowrap', flexShrink: '0' } }, formatJalaliDateTime(e.at))
                ))
              )
        )
      );
    } catch {
      feedCard = null; /* آینهٔ فید حیاتی نیست — خطای واکشی کل تب را نمی‌شکند */
    }

    const reportsCard = el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'گزارش‌های ارسالی')),
      el('div', { class: 'card__body' },
        el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-3)' } },
          'گزارش‌های ثبت‌شده برای خانواده و معلم مدرسه در «همه ثبت‌های تاریخچه» (رویدادهای پیام) قابل مشاهده است — ارسال تازه با کارت «پیام آزاد به معلم و خانواده» همین تب انجام می‌شود.')
      )
    );


    box.replaceChildren(
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } },
        familyCard,
        teacherCard,
        teacherMessageCard,
        feedCard,
        reportsCard
      )
    );
  }
}


async function fetchProfileAuxData(id) {
  const [schoolsRes, apptRes, tagsRes, allTagsRes, evRes, notesRes, staffRes, tlRes, focusKeysRes, focusLabelMap] = await Promise.all([
    api.get('/api/schools').catch(() => ({ data: [] })),
    api.get(`/api/students/${id}/appointments${qs({ limit: 50 })}`),
    fetchStudentTags(id),
    fetchTags(),
    api.get(`/api/students/${id}/case-events${qs({ limit: 200 })}`).catch(() => ({ data: [] })),
    api.get(`/api/students/${id}/timeline${qs({ kinds: 'session_note', limit: 200 })}`).catch(() => ({ data: [] })),
    api.get('/api/staff').catch(() => ({ data: [] })),
    api.get(`/api/students/${id}/timeline${qs({ limit: TIMELINE_PAGE })}`),
    fetchStudentFocus(id),
    focusLabels()
  ]);
  return {
    schools: schoolsRes.data,
    appointments: apptRes.data,
    studentTags: tagsRes,
    allTags: allTagsRes,
    studentFocus: focusKeysRes.map((k) => ({ key: k, fa: focusLabelMap[k] ?? k })),
    caseEvents: evRes.data,
    noteEvents: notesRes.data,
    staff: staffRes.data,
    timeline: tlRes
  };
}

async function completeFollowup(env, e) {
  try {
    await api.patch(`/api/followups/${e.ref?.id}`, { status: 'done' });
    toast('پیگیری تکمیل شد', 'success');
    if (await env.refreshEventsData()) { env.repaintChrome(); env.rerenderTabIf(['timeline', 'sessions']); }
  } catch (err) {
    toastError(err);
  }
}

function timelineStateOf(timeline, timelineDeepFilter) {
  const deepFilter = TIMELINE_FILTERS.some((f) => f.key === timelineDeepFilter) ? timelineDeepFilter : null;
  return {
    filter: deepFilter ?? 'all',
    offset: 0,
    hasMore: deepFilter ? false : (timeline.meta?.hasMore ?? false),
    events: deepFilter ? [] : [...timeline.data],
    loading: false,
    chapters: Array.isArray(timeline.chapters) ? timeline.chapters : [],
    range: null,
    lastChapterId: null,
    q: null
  };
}

function timelinePaint(state, list, moreBtn, renderItem) {
  function paint() {
    if (state.events.length === 0) {
      list.replaceChildren(
        emptyState({ iconName: 'clock', title: 'رویدادی ثبت نشده', hint: 'با ثبت نوبت، گزارش جلسه، ارزیابی یا پیگیری، تاریخچه پرونده اینجا ساخته می‌شود.' })
      );
    } else {
      const queueMode = state.filter === 'followups';
      let evs = state.events;
      if (queueMode) {
        const nowIso = new Date().toISOString();
        evs = [...evs].sort((a, b) => {
          const pr = (x) => (x.open && (!x.dueAt || x.dueAt < nowIso) ? 0 : x.open ? 1 : 2);
          const pa = pr(a); const pb = pr(b);
          if (pa !== pb) return pa - pb;
          const da = a.dueAt ?? '9999-12-31T23:59:59.999Z';
          const db = b.dueAt ?? '9999-12-31T23:59:59.999Z';
          if (da !== db) return da < db ? -1 : 1;
          return a.at > b.at ? -1 : 1;
        });
      }
      const parts = [];
      let lastCh = state.lastChapterId;
      for (const e of evs) {
        if (!queueMode && e.chapterId && e.chapterId !== lastCh) {
          const ch = (state.chapters ?? []).find((c) => c.id === e.chapterId);
          if (ch) parts.push(chapterHeader(ch));
          lastCh = e.chapterId;
        }
        parts.push(renderItem(e));
      }
      state.lastChapterId = lastCh;
      list.replaceChildren(...parts);
    }
    moreBtn.style.display = state.hasMore ? '' : 'none';
  }
  return paint;
}

function renderTimelineTab(env, box) {
  const { timeline, timelineDeepFilter, id } = env;
  const state = timelineStateOf(timeline, timelineDeepFilter);

  const list = el('div', { class: 'tl-list' });
  const moreBtn = el('button', { class: 'btn btn--soft btn--sm', type: 'button', style: { marginTop: 'var(--sp-4)' }, onclick: (e) => { const btn = e.currentTarget;btn.disabled = true; btn.setAttribute('aria-busy', 'true'); loadMore().finally(() => { btn.disabled = false; btn.removeAttribute('aria-busy'); }); }}, icon('refresh', 15), 'نمایش رویدادهای بیشتر');
  let searchTimer = 0;
  const searchInput = el('input', {
    class: 'input', type: 'search',
    placeholder: 'جست‌وجو در تاریخچه (عنوان، توضیح، ثبت‌کننده)…',
    'aria-label': 'جست‌وجو در تاریخچه پرونده',
    style: { marginBottom: 'var(--sp-2)', maxWidth: '420px' },
    oninput: (e) => {
      clearTimeout(searchTimer);
      const v = e.currentTarget.value.trim();
      searchTimer = setTimeout(() => {
        state.q = v.length >= 2 ? v : null;
        state.offset = 0;
        state.events = [];
        load(false);
      }, 300);
    }
  });

  const chips = el('div', { class: 'tl-filters' });

  for (const f of TIMELINE_FILTERS) {
    const chip = el('button', { class: `chip${state.filter === f.key ? ' is-active' : ''}`, 'aria-pressed': String(state.filter === f.key), onclick: () => setFilter(f.key) }, f.label);
    chip.dataset.key = f.key;
    chips.appendChild(chip);
  }

  const rail = el('div', { class: 'tl-filters', style: { marginBottom: 'var(--sp-2)' } });
  function chapterLabel(ch) {
    return chapterLabelOf(ch);
  }
  function paintRail() {
    const chs = state.chapters ?? [];
    if (chs.length < 2) { rail.replaceChildren(); rail.style.display = 'none'; return; }
    rail.replaceChildren(
      el('button', { class: `chip${state.range ? '' : ' is-active'}`, 'aria-pressed': String(!state.range), onclick: () => setRange(null) }, 'همه دوره‌ها'),
      ...chs.map((ch) => el('button', {
        class: `chip${state.range?.from === ch.from ? ' is-active' : ''}`,
        'aria-pressed': String(state.range?.from === ch.from),
        title: `${chapterLabel(ch)} — از ${formatJalaliNumeric(String(ch.from).slice(0, 10))}`,
        onclick: () => setRange({ from: ch.from, to: ch.to })
      }, chapterLabel(ch)))
    );
    rail.style.display = '';
  }
  function setRange(range) {
    state.range = range;
    state.offset = 0;
    state.events = [];
    refreshChips();
    paintRail();
    load(false);
  }

  function refreshChips() {
    for (const c of chips.children) {
      c.classList.toggle('is-active', c.dataset.key === state.filter);
      c.setAttribute('aria-pressed', String(c.dataset.key === state.filter));
    }
  }

  function setFilter(key) {
    state.filter = key;
    state.offset = 0;
    state.events = [];
    state.range = null;
    refreshChips();
    paintRail();
    load(false);
  }

  let gen = 0;
  async function load(append) {
    const myGen = ++gen;
    state.loading = true;
    if (!append) { state.lastChapterId = null; state.offset = 0; list.replaceChildren(skeletonState('list', 4)); }
    const f = TIMELINE_FILTERS.find((x) => x.key === state.filter);
    const query = { limit: TIMELINE_PAGE, offset: state.offset };
    if (f?.kinds) query.kinds = f.kinds;
    if (state.range) { query.from = state.range.from; query.to = state.range.to; }
    if (state.q) query.q = state.q;
    try {
      const res = await api.get(`/api/students/${id}/timeline${qs(query)}`);
      if (myGen !== gen) return;
      state.events = append ? [...state.events, ...res.data] : res.data;
      state.hasMore = Boolean(res.meta?.hasMore);
      if (Array.isArray(res.meta?.chapters) && res.meta.chapters.length > 0) {
        state.chapters = res.meta.chapters;
        paintRail();
      }
      paint();
    } catch (err) {
      if (myGen === gen) { toastError(err); list.replaceChildren(errorState(err, () => load(false))); }
    }
    if (myGen === gen) state.loading = false;
  }

  function loadMore() {
    if (state.loading) return;
    state.offset += TIMELINE_PAGE;
    load(true);
  }

  const paint = () => timelinePaint(state, list, moreBtn, (e) => timelineItem(env, e))();

  box.replaceChildren(el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'تاریخچه پرونده')
    ),
    el('div', { class: 'card__body' }, rail, searchInput, chips, list, moreBtn)
  ));

  paintRail();
  if (state.events.length === 0) load(false);
  else paint();
}

export function followupOutcomeOf(e) {
  if (!e || e.kind !== 'followup') return null;
  const result = String(e.result ?? '').replace(/\s+/g, ' ').trim();
  const completedAt = e.completedAt ?? null;
  if (!result && !completedAt) return null;
  return { result: result || null, completedAt };
}

function timelineItem(env, e) {
  const { kindLinks: KIND_LINKS, caseEvents, isNewEvent, canCompleteFollowup, openSnapshotModal, onCaseEventSaved } = env;
  const meta = KIND_META[e.kind] ?? { icon: 'clock', tone: 'neutral' };
  const isCaseEvent = e.kind === 'case_event' && e.ref?.type === 'case_event';
  const isSnapshot = e.kind === 'report_export' && e.ref?.type === 'report_snapshot';
  const link = !isCaseEvent && !isSnapshot ? KIND_LINKS[e.kind] : null;
  const clickable = isCaseEvent || isSnapshot || Boolean(link);
  const openAction = isSnapshot
    ? () => openSnapshotModal(String(e.ref.id))
    : isCaseEvent
    ? async () => {
        try {
          const res = await api.get(`/api/case-events/${e.ref.id}`);
          openCaseEventDetail(res.data, { onChanged: onCaseEventSaved });
        } catch (err) {
          toastError(err);
        }
      }
    : link
      ? () => { location.hash = link.hash; }
      : null;
  const card = el('div', {
    class: 'tl-item__card',
    style: clickable ? { cursor: 'pointer' } : null,
    ...(clickable ? { role: 'button', tabindex: '0' } : {}),
    onclick: openAction
  },
    el('div', { class: 'tl-item__head' },
      el('span', { class: 'tl-item__title' }, e.title),
      e.milestone ? el('span', { title: e.milestoneLabel ?? 'لحظه کلیدی تاریخچه پرونده', 'aria-label': 'لحظه کلیدی' }, icon('star', 13)) : null,
      isNewEvent(e) ? el('span', { class: 'badge badge--primary' }, 'جدید') : null,
      el('span', { class: 'tl-item__time' }, formatJalaliDateTime(e.at))
    ),
    e.subtitle ? el('div', { class: 'tl-item__sub' }, e.subtitle) : null,
    e.actor ? el('div', { class: 'tl-item__actor' }, `توسط ${e.actor}`) : null,
    e.kind === 'followup' && e.open
      ? el('div', { style: { marginTop: 'var(--sp-2)', display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
          (e.dueAt && e.dueAt < new Date().toISOString())
            ? el('span', { class: 'badge badge--error' }, 'عقب‌افتاده')
            : el('span', { class: 'badge badge--warning' }, 'باز'),
          canCompleteFollowup()
            ? el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: (ev2) => { ev2.stopPropagation(); lockBtn(ev2.currentTarget, () => completeFollowup(env, e)); } }, icon('check', 12), 'ثبت نتیجه')
            : null)
      : null,
    (() => {
      const outcome = followupOutcomeOf(e);
      if (!outcome) return null;
      return el('div', { class: 'tl-item__sub' },
        outcome.result ? `نتیجه: ${outcome.result}` : null,
        outcome.completedAt ? el('span', { class: 'cell-sub' }, `${outcome.result ? ' — ' : ''}تکمیل: ${formatJalaliDateTime(outcome.completedAt)}`) : null);
    })(),
    isCaseEvent ? (() => {
      const ev = caseEvents.find((x) => x.id === e.ref?.id);
      if (!ev) return null;
      const t = fillTargetOf({ category: ev.typeCategory, familyFillable: ev.typeFamilyFillable, audience: ev.typeAudience });
      return el('div', { style: { marginTop: 'var(--sp-2)' } }, el('span', { class: `badge ${t.badgeClass}` }, t.badge));
    })() : null,
    link ? el('div', { class: 'tl-item__actor', style: { color: 'var(--primary)' } }, `↖ ${link.label}`) : null
  );
  if (openAction) card.addEventListener('keydown', (e) => {
    /* فقط وقتی خود کارت فوکوس دارد — Space/Enter روی دکمهٔ داخلی (مثل «ثبت نتیجه») نباید به ناوبری کارت bubble کند */
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAction(); }
  });
  return el('div', { class: 'tl-item' },
    el('div', { class: `tl-item__dot tl-item__dot--${meta.tone}` }, icon(meta.icon, 17)),
    card
  );
}

function buildNextActionBlock(nextAction) {
  if (!nextAction) return null;
  if (nextAction.type === 'appointment') {
    return el('div', { class: 'next-action' },
      el('div', { class: 'next-action__icon' }, icon('calendar', 16)),
      el('div', {},
        el('div', { class: 'next-action__title' }, nextAction.title),
        el('div', { class: 'next-action__sub' }, nextAction.at ? formatJalaliDateTime(nextAction.at) : '—')
      )
    );
  }
  return el('div', { class: 'next-action next-action--followup' },
    el('div', { class: 'next-action__icon' }, icon('bell', 16)),
    el('div', {},
      el('div', { class: 'next-action__title' }, nextAction.title),
      el('div', { class: 'next-action__sub' }, nextAction.at ? `سررسید: ${formatJalaliDateTime(nextAction.at)}` : 'بدون مهلت')
    )
  );
}

function buildOwnerEditor(student, onSaved) {
  const NONE = '__none__';
  let staff = [];
  const sel = el('select', { class: 'select select--sm', 'aria-label': 'مسئول پرونده', style: { width: 'auto', minWidth: '210px', maxWidth: '300px', flex: '1 1 210px' } },
    el('option', { value: '', selected: true }, student.ownerStaffId ? 'در حال بارگذاری…' : 'بدون مسئول — انتخاب کنید…')
  );
  const btn = el('button', {
    class: 'btn btn--soft btn--sm',
    disabled: true,
    title: 'در حال بارگذاری فهرست همکاران…',
    onclick: async () => {
      const v = sel.value;
      if (!student.ownerStaffId && !v) { toast('همکار مسئول را انتخاب کنید', 'warning'); return; }
      btn.disabled = true;
      try {
        const owner = v === NONE ? null : (v || null);
        await api.patch(`/api/students/${student.id}/owner`, { owner_staff_id: owner });
        toast(owner ? 'مسئول پرونده ثبت شد' : 'مسئول پرونده برداشته شد', 'success');
        onSaved?.();
      } catch (err) {
        toastError(err);
      }
      btn.disabled = false;
    }
  }, icon('user', 15), 'ثبت مسئول');
  function fillSel() {
    sel.replaceChildren();
    if (student.ownerStaffId) {
      const cur = staff.find((s) => s.id === student.ownerStaffId);
      sel.appendChild(el('option', { value: student.ownerStaffId, selected: true }, cur ? `مسئول فعلی: ${cur.fullName ?? cur.full_name}` : 'مسئول فعلی'));
    } else {
      sel.appendChild(el('option', { value: '', selected: true }, 'بدون مسئول — انتخاب کنید…'));
    }
    for (const s of staff) {
      if (s.id === student.ownerStaffId) continue;
      sel.appendChild(el('option', { value: s.id }, `${s.fullName ?? s.full_name ?? ''}`.trim() || s.id));
    }
    if (student.ownerStaffId) sel.appendChild(el('option', { value: NONE }, 'برداشتن مسئول'));
  }
  api.get('/api/staff').then((res) => {
    staff = (res.data ?? []).filter((s) => s.active !== false);
    fillSel();
    btn.disabled = false;
    btn.removeAttribute('title');
  }).catch((err) => {
    btn.title = 'فهرست همکاران بارگیری نشد — دوباره تلاش کنید';
    toastError(err);
  });

  return el('div', { class: 'case-status-edit' },
    el('span', { class: 'cell-sub', style: { flexShrink: 0, whiteSpace: 'nowrap' } }, 'مسئول پرونده:'),
    sel,
    btn
  );
}

function row(key, val) {
  return el('div', { class: 'info-list__row' }, el('span', { class: 'info-list__key' }, key), el('span', { class: 'info-list__val' }, val));
}

function buildSpecialNeedBlock(student, canManage, container, ctx) {
  const hasNeed = Boolean(student.specialNeedType);
  const info = el('div', { class: 'sn-profile' },
    hasNeed
      ? [
          el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
            el('span', { class: 'badge badge--primary' }, SPECIAL_NEED_TYPE_LABELS[student.specialNeedType] ?? student.specialNeedType),
            student.specialNeedSeverity
              ? el('span', { class: `badge badge--${SPECIAL_NEED_SEVERITY_TONES[student.specialNeedSeverity] ?? 'neutral'}` },
                  `شدت: ${SPECIAL_NEED_SEVERITY_LABELS[student.specialNeedSeverity] ?? student.specialNeedSeverity}`)
              : null,
            student.identifiedAt
              ? el('span', { class: 'cell-sub' }, `زمان شناسایی: ${formatJalaliNumeric((student.identifiedAt || '').slice(0, 10))}`)
              : null
          )
        ]
      : [el('span', { class: 'cell-sub' }, 'نیاز ویژه‌ای ثبت نشده است. ثبت نیاز ویژه داده بالینی است؛ درمانگرِ مسئول، منشی و مدیر انجام می‌دهند؛ در گرید «نیازهای ویژه» و وضعیت همکاری مدرسه شمارش می‌شود.')]
  );

  const editBtn = canManage
    ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openSpecialNeedForm(student, onSpecialNeedSaved) },
        icon('edit', 15), hasNeed ? 'ویرایش نیاز ویژه' : 'ثبت نیاز ویژه')
    : null;

  return el('div', { class: 'sn-profile-card', style: { marginTop: 'var(--sp-4)' } },
    el('div', { class: 'card__title', style: { marginBottom: 'var(--sp-2)', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } },
      icon('clip', 16), 'نیاز ویژه'
    ),
    info,
    editBtn ? el('div', { style: { marginTop: 'var(--sp-3)' } }, editBtn) : null
  );
}

function openSpecialNeedForm(student, onSaved) {
  const current = student.specialNeedType ?? '';
  const currentSev = student.specialNeedSeverity ?? '';
  formModal({
    title: student.specialNeedType ? 'ویرایش نیاز ویژه' : 'ثبت نیاز ویژه',
    fields: [
      {
        name: 'special_need_type', label: 'نوع نیاز ویژه', type: 'select', span: 2, required: false,
        options: [
          { value: '', label: '— بدون نیاز ویژه (پاک‌کردن) —' },
          ...Object.entries(SPECIAL_NEED_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))
        ],
        value: current,
        hint: 'هم‌تراز برچسب‌های اختلال؛ شمارش گرید «نیازهای ویژه» از همین فیلد ساخته می‌شود'
      },
      {
        name: 'special_need_severity', label: 'شدت', type: 'select', span: 2,
        options: [
          { value: '', label: '— بدون شدت —' },
          ...Object.entries(SPECIAL_NEED_SEVERITY_LABELS).map(([v, l]) => ({ value: v, label: l }))
        ],
        value: currentSev
      }
    ],
    onSubmit: async (values) => {
      await api.patch(`/api/students/${student.id}/special-need`, {
        special_need_type: values.special_need_type || null,
        special_need_severity: values.special_need_severity || null
      });
      toast(values.special_need_type ? 'نیاز ویژه ذخیره شد' : 'نیاز ویژه حذف شد', 'success');
      onSaved();
    }
  });
}

function renderTeachersCard(student, container, ctx) {
  const canManage = Boolean(session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role));
  const listWrap = el('div', { style: { display: 'grid', gap: 'var(--sp-2)' } }, el('div', { class: 'cell-sub' }, 'در حال بارگذاری…'));

  async function reload() {
    try {
      const res = await api.get(`/api/students/${student.id}/teachers`);
      const items = res.data ?? [];
      listWrap.replaceChildren(
        ...(items.length === 0
          ? [el('div', { class: 'cell-sub' }, 'معلمی ثبت نشده است — با انتخاب کلاس مدرسه یا ارسال فرم معلم، معلم کلاس خودکار ثبت می‌شود.')]
          : items.map((t) => el('div', {
            style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)', flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' }
          },
            el('div', {},
              el('div', { style: { fontWeight: 600 } }, t.name),
              el('div', { class: 'cell-sub' }, [t.classLabel, t.contact].filter(Boolean).join(' — ') || '—')),
            canManage
              ? el('button', {
                class: 'btn btn--ghost btn--sm', 'aria-label': 'حذف معلم',
                onclick: async () => {
                  const ok = await confirmModal({
                    title: 'حذف معلم',
                    message: `«${t.name}» از فهرست معلم‌های این پرونده حذف شود؟ لینک‌های صادرشده قبلی معتبر می‌مانند؛ فقط گره‌زدن پاسخ‌های بعدی به نام او برداشته می‌شود.`,
                    confirmLabel: 'حذف معلم',
                    danger: true
                  });
                  if (!ok) return;
                  try {
                    await api.del(`/api/students/${student.id}/teachers/${t.id}`);
                    toast('معلم حذف شد');
                    reload();
                  } catch (err) { toastError(err); }
                }
              }, icon('trash', 15), 'حذف')
              : null
          )))
      );
    } catch {
      listWrap.replaceChildren(el('div', { class: 'cell-sub' }, 'فهرست معلم‌ها بارگذاری نشد — صفحه را دوباره باز کنید.'));
    }
  }

  reload();
  return el('div', {
    class: 'card',
    style: { marginTop: 'var(--sp-4)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)' }
  },
    el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)', flexWrap: 'wrap', marginBottom: 'var(--sp-2)' } },
      el('div', {},
        el('div', { class: 'card__title', style: { fontSize: '14px', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } }, icon('users', 16), 'معلم'),
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'پاسخ فرم جامع معلم با نام او روی پرونده می‌نشیند — دوره ابتدایی یک معلمِ کلاس دارد')
      )
    ),
    listWrap
  );
}

export function relationLabel(rel) {
  return { father: 'پدر', mother: 'مادر', other: 'سایر' }[rel] ?? rel ?? '—';
}

async function buildTeacherMessageCard(student) {
  const hasClass = Boolean(student.classId);

  let teacherItems = [];
  try {
    teacherItems = (await api.get(`/api/students/${student.id}/teachers`)).data ?? [];
  } catch { teacherItems = []; }

  const recipients = [];
  if (student.className) {
    recipients.push({
      type: 'teacher',
      name: student.teacherName || `معلم کلاس «${student.className}»`,
      phone: normalizePhoneValue(student.teacherPhone) || null,
      sub: student.teacherName ? `معلم کلاس «${student.className}»` : 'نام معلم هنوز ثبت نشده'
    });
  }
  for (const t of teacherItems) {
    if (recipients.some((r) => r.name === t.name)) continue;
    recipients.push({
      type: 'teacher',
      name: t.name,
      phone: normalizePhoneValue(t.contact) || null,
      sub: [t.classLabel, t.contact].filter(Boolean).join(' — ') || 'معلم پرونده'
    });
  }
  recipients.push({
    type: 'family',
    name: student.guardianName || 'خانواده (ولیّ)',
    phone: normalizePhoneValue(student.guardianPhone) || null,
    sub: [relationLabel(student.guardianRelation), student.guardianName ? 'خانواده' : null].filter(Boolean).join(' — ') || 'خانواده دانش‌آموز'
  });

  if (recipients.length === 0) {
    return el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('message', 16), 'پیام آزاد به معلم و خانواده')),
      el('div', { class: 'card__body' },
        el('p', { class: 'cell-sub', style: { margin: 0 } },
          'گیرنده‌ای برای این پرونده ثبت نشده است — با انتخاب کلاس مدرسه در «ویرایش اطلاعات» یا پاسخ فرم معلم، معلم ثبت می‌شود؛ ولیّ را هم در «ویرایش اطلاعات» وارد کنید.')
      )
    );
  }

  const sel = recipients.length > 1
    ? el('select', { class: 'select', 'aria-label': 'گیرنده', style: { maxWidth: '360px' } },
        ...recipients.map((r, i) => el('option', { value: String(i) }, r.type === 'family' ? `${r.name} — خانواده` : r.name)))
    : null;
  const currentRecipient = () => (sel ? recipients[Number(sel.value || 0)] : recipients[0]) ?? null;

  const textarea = el('textarea', {
    class: 'textarea', rows: 5, maxlength: 2000,
    placeholder: 'متن پیام را اینجا بنویسید… (مثلاً: لطفاً امروز تمرین تنفس را با علی مرور کنید)',
    'aria-label': 'متن پیام به معلم یا خانواده'
  });

  const smsLink = el('a', { class: 'btn btn--soft', role: 'button', tabindex: '0', style: { textDecoration: 'none' } }, icon('message', 15), 'ارسال با پیامک');
  smsLink.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); smsLink.click(); } });
  const baleBtn = el('button', {
    class: 'btn btn--primary',
    onclick: async () => {
      const text = textarea.value.trim();
      if (text.length < 2) { toast('متن پیام را بنویسید', 'warning'); textarea.focus(); return; }
      const r = currentRecipient();
      if (r?.type === 'family') {
        baleBtn.disabled = true;
        try {
          const res = await api.post('/api/notifications/family-report', { student_id: student.id, text });
          const n = res.data?.enqueued ?? 0;
          toast(`پیام به گفتگوی متصل خانواده ارسال شد${n > 1 ? ` (${fa(n)} گیرنده)` : ''}`, 'success');
          textarea.value = '';
        } catch (err) {
          toastError(err);
        }
        baleBtn.disabled = false;
        return;
      }
      if (!hasClass) { toast('این دانش‌آموز کلاسی ندارد — ابتدا در «ویرایش اطلاعات» کلاس مدرسه را انتخاب کنید', 'warning'); return; }
      baleBtn.disabled = true;
      try {
        const res = await api.post('/api/notifications/teacher-report', { student_id: student.id, text });
        const n = res.data?.enqueued ?? 0;
        toast(`پیام به بات معلم کلاس «${res.data?.className ?? student.className ?? ''}» ارسال شد${n > 1 ? ` (${fa(n)} گیرنده)` : ''}`, 'success');
        textarea.value = '';
      } catch (err) {
        toastError(err);
      }
      baleBtn.disabled = false;
    }
  }, icon('bot', 15), 'ارسال به بله');

  smsLink.addEventListener('click', (e) => {
    const text = textarea.value.trim();
    const r = currentRecipient();
    if (text.length < 2) { e.preventDefault(); toast('متن پیام را بنویسید', 'warning'); textarea.focus(); return; }
    if (!r?.phone || r.phone.length < 7) {
      e.preventDefault();
      toast(`شماره «${r?.name ?? 'این گیرنده'}» ثبت نشده — پیامک در دسترس نیست`, 'warning');
      return;
    }
    smsLink.href = `sms:${r.phone}?&body=${encodeURIComponent(text)}`;
  });

  const describeChannel = () => {
    const r = currentRecipient();
    if (r?.type === 'family') {
      return 'پیام دلخواه شما به خانواده می‌رسد: «بله» به گفتگوهایی که با «لینک اتصال خانواده» وصل شده‌اند و «پیامک» از اپ پیامک گوشی شما با شماره ولیّ.';
    }
    return hasClass
      ? 'پیام دلخواه شما به معلم می‌رسد: «بله» از طریق بات اتصالیافته کلاس و «پیامک» از اپ پیامک گوشی شما.'
      : 'این دانش‌آموز هنوز کلاسی ندارد — «ارسال به بله» برای معلم فعال نمی‌شود؛ ابتدا در «ویرایش اطلاعات» کلاس مدرسه را انتخاب کنید.';
  };
  const channelHint = el('p', { class: 'cell-sub', style: { margin: 0 } }, describeChannel());
  sel?.addEventListener('change', () => { channelHint.textContent = describeChannel(); });

  const recipientRow = sel
    ? el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'گیرنده'), sel)
    : (() => {
        const r = recipients[0];
        return el('div', { class: 'field' },
          el('label', { class: 'field__label' }, 'گیرنده'),
          el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
            el('b', {}, r.name),
            r.phone ? el('span', { class: 'cell-phone', dir: 'ltr' }, fa(r.phone)) : null,
            r.sub ? el('span', { class: 'cell-sub' }, r.sub) : null
          )
        );
      })();

  const baleHintText = () => {
    const r = currentRecipient();
    if (r?.type === 'family') {
      return '«ارسال به بله» به گفتگوهای خانواده‌ای می‌رود که با «لینک اتصال خانواده» وصل شده‌اند — اگر خانواده هنوز بات را وصل نکرده، اول از کارت «لینک‌های اتصال خانواده» بالا لینک بسازید.';
    }
    return hasClass
      ? '«ارسال به بله» به گفتگوی باتی می‌رود که با «کد اتصال معلم» ساخته می‌شود — اگر معلم هنوز بات را وصل نکرده، اول از کارت بالا کد اتصال بسازید.'
      : null;
  };
  const baleHint = el('div', { class: 'cell-sub', style: { margin: 0 } }, baleHintText());
  sel?.addEventListener('change', () => {
    channelHint.textContent = describeChannel();
    const t = baleHintText();
    baleHint.textContent = t ?? '';
    baleHint.style.display = t ? '' : 'none';
  });

  return el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('message', 16), 'پیام آزاد به معلم و خانواده')),
    el('div', { class: 'card__body', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      channelHint,
      recipientRow,
      textarea,
      baleHint,
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } }, smsLink, baleBtn)
    )
  );
}

export function normalizePhoneValue(phone) {
  return enDigits(String(phone ?? '')).trim().replace(/[^\d+]/g, '');
}

export function pickActiveLinkCode(links) {
  return links.find((l) => l.status === 'pending')?.code
    ?? links.find((l) => l.status === 'linked')?.code
    ?? links[0]?.code
    ?? null;
}

function buildSmsInviteSection({ heading, storedPhone, phonePlaceholder, getInvite, noCodeHint }) {
  const phoneInput = el('input', {
    class: 'input', type: 'tel', dir: 'ltr', maxlength: 20,
    placeholder: phonePlaceholder ?? 'شماره همراه…',
    'aria-label': 'شماره همراه گیرنده',
    style: { maxWidth: '220px' }
  });

  const previewBox = el('div', {});
  const phoneRow = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } });
  const actionsRow = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } });

  const smsLink = el('a', { class: 'btn btn--primary btn--sm', role: 'button', tabindex: '0', style: { textDecoration: 'none' } }, icon('send', 15), 'دعوت با پیامک');
  smsLink.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); smsLink.click(); } });
  const copyBtn = el('button', {
    class: 'btn btn--soft btn--sm',
    onclick: async () => {
      const inv = getInvite();
      if (!inv?.text) { toast(noCodeHint ?? 'اول لینک اتصال را بسازید', 'warning'); return; }
      await copyText(inv.text, 'متن دعوت کپی شد', 'کپی نشد — متن را دستی انتخاب کنید');
    }
  }, icon('copy', 14), 'کپی متن دعوت');

  smsLink.addEventListener('click', (e) => {
    const inv = getInvite();
    const phone = storedPhone || normalizePhoneValue(phoneInput.value);
    if (!inv?.text) { e.preventDefault(); toast(noCodeHint ?? 'اول لینک اتصال را بسازید', 'warning'); return; }
    if (!phone || phone.length < 7) {
      e.preventDefault();
      toast('شماره گیرنده را وارد کنید', 'warning');
      if (!storedPhone) phoneInput.focus();
      return;
    }
    smsLink.href = `sms:${phone}?&body=${encodeURIComponent(inv.text)}`;
  });

  function refresh() {
    const inv = getInvite();
    phoneRow.replaceChildren(
      el('span', { class: 'field__label', style: { margin: 0 } }, 'شماره گیرنده:'),
      storedPhone ? el('b', { dir: 'ltr' }, fa(storedPhone)) : phoneInput
    );
    if (!inv?.text) {
      smsLink.removeAttribute('href');
      smsLink.title = noCodeHint ?? 'اول لینک اتصال بسازید';
      previewBox.replaceChildren(el('p', { class: 'cell-sub', style: { margin: 0 } }, noCodeHint ?? 'هنوز لینک اتصالی ساخته نشده است.'));
      actionsRow.replaceChildren(copyBtn);
      return;
    }
    smsLink.removeAttribute('title');
    previewBox.replaceChildren(
      el('div', { class: 'token-box', style: { fontFamily: 'inherit', wordBreak: 'break-word', margin: 0, lineHeight: '1.9', userSelect: 'all' } }, inv.text)
    );
    actionsRow.replaceChildren(smsLink, copyBtn);
  }
  refresh();

  return {
    root: el('div', { style: { borderTop: '1px dashed var(--border)', paddingTop: 'var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', marginTop: 'var(--sp-2)' } },
      el('div', { class: 'card__title', style: { fontSize: '14px', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } }, icon('message', 15), heading),
      previewBox,
      phoneRow,
      actionsRow
    ),
    refresh
  };
}

function paintLinkChips(box, links, { emptyText }) {
  const shown = links.slice(0, 4);
  box.replaceChildren(
    ...(links.length === 0
      ? [el('span', { class: 'cell-sub' }, emptyText)]
      : [
          ...shown.map((l) =>
            el('div', { class: 'chip', style: { gap: 'var(--sp-2)' } },
              el('b', { dir: 'ltr' }, l.code),
              statusBadge(l.status),
              el('button', {
                class: 'btn btn--ghost btn--sm',
                onclick: () => openBotLinkModal(l.code, { intro: 'این لینک چندبارمصرف است — برای گفتگوی جدید همان را بفرستید:' })
              }, 'دیدن لینک')
            )),
          links.length > shown.length ? el('span', { class: 'cell-sub' }, `+ ${fa(links.length - shown.length)} لینک دیگر`) : null
        ])
  );
}

async function buildFamilyInviteCard(student, { canManage }) {
  let links = [];
  try {
    links = (await api.get(`/api/notifications/links${qs({ student_id: student.id })}`)).data ?? [];
  } catch { links = []; }
  const botUsername = await resolveBotUsername();

  const getInvite = () => {
    const code = pickActiveLinkCode(links);
    if (!code) return null;
    const link = buildBotLink(botUsername, code);
    return {
      code, link,
      text: `والد گرامی، ${student.firstName} ${student.lastName}؛ برای همکاری‌های بیشتر با مرکز اختلال یادگیری لطفاً از طریق بات زیر در بله اقدام فرمایید. ${link ?? `کد اتصال: ${code} — در بات بله، دستور /link ${code} را بفرستید`}`
    };
  };

  const listBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });
  const paintLinks = () => paintLinkChips(listBox, links, {
    emptyText: canManage ? 'هنوز لینکی ساخته نشده — با «ساخت لینک اتصال» یکی بسازید.' : 'هنوز لینکی ساخته نشده است.'
  });
  paintLinks();

  const smsSection = buildSmsInviteSection({
    heading: 'دعوت ولیّ دانش‌آموز با پیامک',
    storedPhone: normalizePhoneValue(student.guardianPhone) || null,
    phonePlaceholder: 'مثلاً ۰۹۱۲۳۴۵۶۷۸۹',
    getInvite,
    noCodeHint: canManage
      ? 'برای دعوت پیامکی، اول با «ساخت لینک اتصال» لینک بسازید.'
      : 'هنوز لینک اتصالی ساخته نشده است — ساخت لینک در دست منشی/مدیر/درمانگر است.'
  });

  const genBtn = canManage
    ? el('button', {
        class: 'btn btn--primary btn--sm',
        onclick: async () => {
          genBtn.disabled = true;
          try {
            const res = await api.post('/api/notifications/links', { student_id: student.id });
            links = [res.data, ...links];
            toast('لینک اتصال خانواده ساخته شد', 'success');
            paintLinks();
            smsSection.refresh();
            await openBotLinkModal(res.data.code, { intro: 'این کد/لینک را به ولیّ دانش‌آموز بدهید تا گفتگوی باتش متصل شود:' });
          } catch (err) {
            toastError(err);
          }
          genBtn.disabled = false;
        }
      }, icon('plus', 15), 'ساخت لینک اتصال')
    : null;

  return el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('users', 16), 'خانواده'),
      genBtn
    ),
    el('div', { class: 'card__body', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } },
        'لینک احراز خودکار بات بله — ولیّ با کلیک روی لینک به بات متصل می‌شود و اعلان نوبت‌ها و گزارش‌ها را می‌گیرد. لینک چندبارمصرف است و منقضی نمی‌شود.'),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'لینک‌های اتصال خانواده'), listBox),
      el('div', { class: 'field' },
        el('label', { class: 'field__label' }, 'برگه پیشرفت خانواده'),
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
          el('span', { class: 'cell-sub', style: { flex: '1', minWidth: '200px', margin: 0 } }, 'صفحه «از فرضیه تا نتیجه»: مسیرهای مداخله، جلسات و روند سنجش — با پیوند امضاشده بدون لاگین باز می‌شود و فقط همین دانش‌آموز را نشان می‌دهد.'),
          canManage ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openProgressSheetModal(student, { familyCode: pickActiveLinkCode(links), botUsername }) }, icon('file', 14), 'ساخت پیوند برگه') : null)),
      smsSection.root
    )
  );
}

async function openProgressSheetModal(student, { familyCode = null, botUsername = null } = {}) {
  let res;
  try {
    res = await api.post(`/api/students/${student.id}/progress-sheet-link`);
  } catch (err) {
    toastError(err);
    return;
  }
  const url = res.data?.url ?? '';
  const expires = res.data?.expiresAt ? formatJalaliNumeric(res.data.expiresAt.slice(0, 10)) : null;
  const input = el('input', { class: 'input', dir: 'ltr', readonly: '', value: url, onclick: () => input.select() });
  const copyBtn = el('button', {
    class: 'btn btn--soft btn--sm', type: 'button',
    onclick: async () => {
      await copyText(url, 'پیوند برگه کپی شد', 'کپی نشد — پیوند را دستی انتخاب کنید');
    }
  }, icon('copy', 14), 'کپی');
  const botRow = familyCode && botUsername
    ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
        el('span', { class: 'cell-sub', style: { margin: 0 } }, 'ارسال با بات بله — گفتگوی متصل خانواده:'),
        el('a', { class: 'btn btn--soft btn--sm', href: buildBotLink(botUsername, familyCode), target: '_blank', rel: 'noopener' }, icon('bot', 14), 'باز کردن بله'))
    : null;
  openModal({
    title: 'برگه پیشرفت خانواده',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } }, `این پیوند برگه پیشرفت ${student.firstName} را بدون لاگین باز می‌کند${expires ? ` — تا ${expires} معتبر است` : ''}؛ فقط برای خانواده همین دانش‌آموز بفرستید.`),
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)' } }, input, copyBtn),
      botRow)
  });
}

async function buildTeacherInviteCard(student, { canManage }) {
  if (!student.classId) {
    return el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('school', 16), 'معلم')),
      el('div', { class: 'card__body' },
        el('p', { class: 'cell-sub', style: { margin: 0 } },
          'این دانش‌آموز هنوز کلاسی ندارد — برای لینک و دعوت معلم، ابتدا در «ویرایش اطلاعات» کلاس مدرسه را انتخاب کنید.')
      )
    );
  }

  let links = [];
  try {
    links = (await api.get(`/api/notifications/class-links${qs({ class_id: student.classId })}`)).data ?? [];
  } catch { links = []; }
  const botUsername = await resolveBotUsername();

  const getInvite = () => {
    const code = pickActiveLinkCode(links);
    if (!code) return null;
    const link = buildBotLink(botUsername, code);
    const opening = student.teacherName
      ? `همکار گرامی، ${student.teacherName}؛ یکی از دانش‌آموزان کلاس شما به مرکز اختلال یادگیری شهرستان مراجعه کرده است. برای دریافت گزارش‌ها و همکاری با مرکز جامع از لینک زیر اقدام فرمایید.`
      : 'همکار گرامی؛ یکی از دانش‌آموزان کلاس شما به مرکز اختلال یادگیری شهرستان مراجعه کرده است. برای دریافت گزارش‌ها و همکاری با مرکز جامع از لینک زیر اقدام فرمایید.';
    return {
      code, link,
      text: `${opening} ${link ?? `کد اتصال: ${code} — در بات بله، دستور /link ${code} را بفرستید`}`
    };
  };

  const listBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });
  const paintLinks = () => paintLinkChips(listBox, links, {
    emptyText: canManage ? 'هنوز کد اتصالی برای این کلاس ساخته نشده — با «تولید کد جدید» یکی بسازید.' : 'هنوز کد اتصالی برای این کلاس ساخته نشده است.'
  });
  paintLinks();

  const smsSection = buildSmsInviteSection({
    heading: 'دعوت معلم با پیامک',
    storedPhone: normalizePhoneValue(student.teacherPhone) || null,
    phonePlaceholder: 'مثلاً ۰۹۱۲۳۴۵۶۷۸۹',
    getInvite,
    noCodeHint: canManage
      ? 'برای دعوت پیامکی، اول با «تولید کد جدید» لینک بسازید.'
      : 'هنوز کد اتصالی برای این کلاس ساخته نشده است — ساخت کد در دست منشی/مدیر/درمانگر است.'
  });

  const genBtn = canManage
    ? el('button', {
        class: 'btn btn--primary btn--sm',
        onclick: async () => {
          genBtn.disabled = true;
          try {
            const res = await api.post('/api/notifications/class-links', { class_id: student.classId });
            links = [res.data, ...links];
            toast('کد اتصال معلم ساخته شد', 'success');
            paintLinks();
            smsSection.refresh();
            await openBotLinkModal(res.data.code, { intro: 'این کد/لینک را به معلم کلاس بدهید تا گفتگوی باتش متصل شود:' });
          } catch (err) {
            toastError(err);
          }
          genBtn.disabled = false;
        }
      }, icon('plus', 15), 'تولید کد جدید')
    : null;

  return el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('school', 16), 'معلم'),
      genBtn
    ),
    el('div', { class: 'card__body', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } },
        student.teacherName
          ? `اتصال بات معلم کلاس «${student.className ?? ''}» — معلم: ${student.teacherName}. با کلیک روی لینک، بات معلم باز و اتصال خودکار انجام می‌گیرد؛ اعلان مراجعه دانش‌آموزان کلاس و برنامه روز/هفته می‌گیرد.`
          : `اتصال بات معلم کلاس «${student.className ?? ''}» — با کلیک روی لینک، بات معلم باز و اتصال خودکار انجام می‌گیرد.`),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'کدهای اتصال معلم'), listBox),
      smsSection.root
    )
  );
}

import { api, qs } from '../api.js';
import { fa, enDigits, formatJalaliDateTime, formatJalaliNumeric, formatStoredJalaliNumeric, STUDENT_GRADES, gradeLabel, isPlaceholderNid, tehranYmdOfIso } from '../format.js';
import { el, icon, formModal, openModal, confirmModal, toast, toastError, statusBadge, dataTable, skeletonState, emptyState, errorState, tabs, callBadge, lockBtn, ddOpen } from '../ui.js';
import { openStudentDelete } from '../student-delete.js';
import { SPECIAL_NEED_TYPE_LABELS, SPECIAL_NEED_SEVERITY_LABELS, SPECIAL_NEED_SEVERITY_TONES } from '../taxonomy.js';
import { openTeacherManager } from '../student-teachers.js';
import { session } from '../api.js';
import { fetchTags, fetchStudentTags, tagChip, openTagEditor } from '../tagging.js';
import { fetchStudentFocus, focusLabels, openFocusEditor } from '../student-focus.js';
import { openCaseEventForm, openCaseEventDetail, canCreateCaseEvents, openChecklistSendModal, fillTargetOf } from '../case-events.js';
import { openExerciseSendModal, renderExercisesTab } from '../exercise-send.js';
import { renderClinicalTab } from '../clinical-insights.js';
import { pathwayChip, canEditPathway, openPathwayModal } from '../session-type.js';
import { PATH_STATUS_LABEL, PATH_STATUS_BADGE } from '../clinical-content.js';
import { openEducationHistory } from '../archive-form.js';
import { openStudentForm } from '../student-form.js';
import { openBotLinkModal, resolveBotUsername, buildBotLink } from '../bot-link.js';
import { renderDocsQuickCard } from '../document-requests.js';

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
  { key: 'notes', label: 'یادداشت جلسه', kinds: 'session_note' },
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
  treatment: { label: 'دورهٔ درمان', icon: 'calendar' },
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
  if (otherMilestones > 0) bits.push(`${fa(otherMilestones)} نقطهٔ کلیدی`);
  const scores = ch.trend?.scores ?? [];
  const bars = scores.length > 1
    ? el('span', { style: { display: 'inline-flex', alignItems: 'flex-end', gap: '2px', height: '14px' } },
        scores.map((x) => el('span', { style: { width: '4px', height: `${Math.max(2, Math.round((x.pct * 14) / 100))}px`, background: 'var(--primary)', opacity: '0.75', borderRadius: '1px', display: 'inline-block' } })))
    : null;
  const ap = ch.trend?.attendancePct;
  return el('div', { style: { margin: 'var(--sp-4) 0 var(--sp-2)', paddingBottom: 'var(--sp-2)', borderBottom: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('span', { class: 'badge badge--primary' }, icon(meta.icon, 12), ch.phase === 'treatment' && (ch.run ?? 1) > 1 ? `${meta.label} ${fa(ch.run)}` : meta.label),
      el('span', { class: 'cell-sub' }, `${formatJalaliNumeric(String(ch.from).slice(0, 10))} تا ${formatJalaliNumeric(String(ch.to).slice(0, 10))}`),
      (ap !== null && ap !== undefined) ? el('span', { class: 'badge badge--neutral' }, `حضور ${fa(ap)}٪`) : null,
      bars
    ),
    bits.length > 0 ? el('div', { class: 'cell-sub' }, bits.join(' · ')) : null
  );
}

function arcadeGameTitleOf(slug) {
  const clean = typeof slug === 'string' ? slug.trim() : '';
  if (clean === '') return '—';
  if (clean === 'stop-signal-fa') return 'ترمز';
  return import('../rehacom.js')
    .then((R) => (R.ARCADE_GAMES ?? []).find((g) => g.slug === clean)?.titleFa ?? clean)
    .catch(() => clean);
}

function arcadeMetricsOfRow(row) {
  const raw = row?.metrics_json;
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const m = JSON.parse(raw);
    return m && typeof m === 'object' && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
}

function arcadeDateFa(row) {
  const raw = typeof row?.created_at === 'string' ? row.created_at.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return '—';
  return formatJalaliNumeric(tehranYmdOfIso(raw));
}

export function arcadeRowLineFa(row, gameTitle) {
  const date = arcadeDateFa(row);
  if (row?.end_state === 'abandoned') return `${date} · ${gameTitle} — ناتمام`;
  const m = arcadeMetricsOfRow(row);
  const parts = [date, gameTitle];
  if (m && (Number.isInteger(m.levels_done) || Number.isInteger(m.moves_total))) {
    if (Number.isInteger(m.levels_done)) parts.push(`${fa(m.levels_done)} سطح`);
    if (Number.isInteger(m.moves_total)) parts.push(`${fa(m.moves_total)} حرکت`);
    return parts.join(' · ');
  }
  if (m && Number.isInteger(m.best_tile)) {
    parts.push(`کاشی ${fa(m.best_tile)}`);
    if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
    return parts.join(' · ');
  }
  if (m && m.srt_median_ms !== undefined) {
    if (typeof m.srt_median_ms === 'number' && Number.isFinite(m.srt_median_ms)) parts.push(`میانگین واکنش ${fa(m.srt_median_ms)} میلی‌ثانیه`);
    if (typeof m.srt_omission_rate === 'number' && Number.isFinite(m.srt_omission_rate)) parts.push(`حذف ${fa(Math.round(m.srt_omission_rate * 100))} درصد`);
    return parts.join(' · ');
  }
  if (m && m.mm_flips !== undefined) {
    if (Number.isInteger(m.mm_pairs)) parts.push(`${fa(m.mm_pairs)} جفت`);
    if (Number.isInteger(m.mm_flips)) parts.push(`${fa(m.mm_flips)} برگشت کارت`);
    return parts.join(' · ');
  }
  if (m && m.pr_on_target_mean !== undefined) {
    if (typeof m.pr_on_target_mean === 'number' && Number.isFinite(m.pr_on_target_mean)) parts.push(`همراهی هدف ${fa(m.pr_on_target_mean)} درصد`);
    return parts.join(' · ');
  }
  if (m && m.nb_n_level !== undefined) {
    if (m.nb_n_level === 1) parts.push('یک‌پشتی');
    else if (m.nb_n_level === 2) parts.push('دوپشتی');
    else if (Number.isInteger(m.nb_n_level)) parts.push(`${fa(m.nb_n_level)}پشتی`);
    if (typeof m.nb_accuracy === 'number' && Number.isFinite(m.nb_accuracy)) parts.push(`دقت ${fa(Math.round(m.nb_accuracy * 100))} درصد`);
    return parts.join(' · ');
  }
  if (m && m.tg_levels_done !== undefined) {
    if (Number.isInteger(m.tg_levels_done)) parts.push(`${fa(m.tg_levels_done)} سطح`);
    if (Number.isInteger(m.tg_pieces_total) && Number.isInteger(m.tg_pieces_placed)) parts.push(`${fa(m.tg_pieces_placed)} قطعهٔ جاافتاده`);
    return parts.join(' · ');
  }
  if (m && m.tr_wrong_taps !== undefined) {
    if (Number.isInteger(m.tr_steps_total)) parts.push(`${fa(m.tr_steps_total)} گام`);
    if (Number.isInteger(m.tr_wrong_taps)) parts.push(`${fa(m.tr_wrong_taps)} لمس نادرست`);
    return parts.join(' · ');
  }
  if (m && m.vg_inhib_rate !== undefined) {
    if (typeof m.vg_inhib_rate === 'number' && Number.isFinite(m.vg_inhib_rate)) parts.push(`مهار ${fa(Math.round(m.vg_inhib_rate * 100))} درصد`);
    if (typeof m.vg_omission_rate === 'number' && Number.isFinite(m.vg_omission_rate)) parts.push(`حذف ${fa(Math.round(m.vg_omission_rate * 100))} درصد`);
    return parts.join(' · ');
  }
  if (m && m.sd_detail !== undefined) {
    // سیناپس‌دوجو (موج ۱.۲۷.۱۳۷) — خلاصهٔ فارسی خود وندور + سطح
    parts.push(String(m.sd_detail));
    if (Number.isInteger(m.sd_level)) parts.push(`سطح ${fa(m.sd_level)}`);
    return parts.join(' · ');
  }
  if (m && m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
  if (m && typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  return parts.join(' · ');
}

async function arcadeSectionOf(res) {
  const rows = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
  if (!rows.length) {
    return emptyState({ iconName: 'gamepad', title: 'نتیجه‌ای از فعالیت‌های مستقل ثبت نشده', hint: 'اجرای بازی‌های مستقل در حالت جلسه، نتیجه‌شان اینجا می‌نشیند.' });
  }
  const lines = [];
  for (const row of rows) {
    lines.push(el('p', { class: 'cell-sub' }, arcadeRowLineFa(row, await arcadeGameTitleOf(row?.game_slug))));
  }
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, ...lines);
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
  let pendingTab = null;
  const env = { id, caseEvents, timeline, timelineDeepFilter: null, kindLinks: null, isNewEvent: null, canCompleteFollowup: null, openSnapshotModal: null, onCaseEventSaved: null, refreshEventsData: null, repaintChrome: null, rerenderTabIf: null };
  const auxPromise = (async () => {
  try {
    const aux = await fetchProfileAuxData(id);
    ({ schools, appointments, studentTags, allTags, studentFocus, caseEvents, noteEvents, staff, timeline } = aux);
    env.caseEvents = caseEvents;
    env.timeline = timeline;
  } catch (err) {
    toastError(err);
  }
  })();

  const schoolName = (sid) => schools.find((s) => s.id === sid)?.name ?? null;

  const canManageTags = session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role);
  const canSendReport = session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role);
  const canManageCase = session.user && ['manager', 'secretary'].includes(session.user.role);
  const canSeeClinical = session.user && (
    ['manager', 'secretary'].includes(session.user.role) ||
    (session.user.role === 'therapist' && Boolean(student.ownerStaffId) && student.ownerStaffId === session.user.staffId)
  );

  const eventsOfAppt = (apptId) => caseEvents.filter((e) => e.appointmentId === apptId && e.status !== 'cancelled');
  const noteApptIdSet = () => new Set(noteEvents.map((n) => (n.ref?.id ? String(n.ref.id).split('/')[0] : null)).filter(Boolean));
  const isProfileOwner = () => Boolean(session.user?.staffId && student.ownerStaffId && student.ownerStaffId === session.user.staffId);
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
      title: `ثبت حضور — جلسهٔ ${formatJalaliDateTime(a.startAt)}`,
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

  function buildCardCircles() {
    const circle = (iconName, label, onclick, danger = false) =>
      el('button', {
        class: `icon-circle${danger ? ' icon-circle--danger' : ''}`,
        type: 'button', title: label, 'aria-label': label,
        onclick: (e) => lockBtn(e.currentTarget, onclick)
      }, icon(iconName, 17));

    return el('div', { class: 'card-circles', role: 'group', 'aria-label': 'اقدامات پرونده' },
      circle('edit', 'ویرایش اطلاعات', () =>
        openStudentForm({ student, onSaved: onStudentSaved })),
      canManageTags
        ? circle('tag', 'برچسب‌ها', async () => {
            let tags = [];
            try { tags = await fetchTags(); } catch { tags = []; }
            openTagEditor({
              student,
              tags,
              current: studentTags,
              canCreateTag: session.user?.role === 'manager',
              onSaved: onTagsSaved
            });
          })
        : null,
      canManageTags
        ? circle('target', 'هدف‌های شناختی', () =>
            openFocusEditor({ student, onSaved: onFocusSaved }))
        : null,
      circle('users', 'معلم‌های پرونده — افزودن و حذف', () =>
        openTeacherManager(student, { onChanged: () => rerenderTabIf(['info']) })),
      circle('school', 'تاریخچهٔ تحصیلی', () =>
        openEducationHistory(student)),
      canManageCase
        ? circle('trash', 'حذف کامل پرونده', () =>
            openStudentDelete(student, { onDeleted: () => { location.hash = '#/students'; } }), true)
        : null
    );
  }

  function buildProfileHeader() {
    const nextActionBlock = auxDone ? buildNextActionBlock(timeline.nextAction) : null;
    const identity = el('div', { class: 'profile-id', id: 'profile-identity', hidden: true });
    let identityBuilt = false;
    const idBtn = el('button', {
      class: 'btn btn--soft btn--sm', type: 'button',
      'aria-expanded': 'false', 'aria-controls': 'profile-identity', title: 'دایره‌های اقدام و ادیتور مسئول پرونده',
      onclick: (e) => {
        if (!identityBuilt) { identityBuilt = true; identity.replaceChildren(buildActionsDrawer()); }
        const open = identity.hidden;
        identity.hidden = !open;
        e.currentTarget.setAttribute('aria-expanded', String(open));
        if (open) identity.scrollIntoView({ block: 'nearest' });
      }
    }, icon('user', 15), 'اقدامات پرونده');
    return el('div', { class: 'profile-head' },
      el('div', { class: 'profile-head__row' },
        el('div', { class: 'avatar-lg' }, student.firstName.charAt(0)),
        el('div', { class: 'profile-head__main' },
          el('h2', { class: 'profile-head__name' }, `${student.firstName} ${student.lastName}`),
          el('div', { class: 'profile-head__badges' },
            statusBadge(student.active ? 'active' : 'inactive'),
            student.gender ? statusBadge(student.gender) : null,
            student.grade ? el('span', { class: 'badge badge--neutral' }, gradeLabel(student.grade)) : null,
            pathwayChip(student.pathway),
            canEditPathway(student)
              ? el('button', {
                  class: 'btn btn--ghost btn--sm',
                  style: { padding: 'var(--sp-1) var(--sp-2)' },
                  title: 'تغییر مسیر پرونده — حالت «کار» داستان بر همین اساس شاخه می‌خورد',
                  onclick: () => openPathwayModal(student, onPathwaySaved)
                }, icon('edit', 13), 'مسیر')
              : null,
            auxDone && Array.isArray(timeline?.meta?.chapters) && timeline.meta.chapters.length > 0
              ? el('span', { class: 'badge badge--primary', title: 'مرحلهٔ جاری پرونده — از فصل‌بندی تاریخچه' },
                  `مرحلهٔ جاری: ${chapterLabelOf(timeline.meta.chapters.at(-1))}`)
              : null,
            student.ownerName
              ? el('span', { class: 'badge badge--accent', title: 'مسئول پرونده — سپردن رسمی پرونده به درمانگر' }, `مسئول: ${student.ownerName}`)
              : null,
            student.specialNeedType
              ? el('span', { class: `badge badge--${student.specialNeedSeverity === 'severe' ? 'error' : 'warning'}`, title: 'نیاز ویژهٔ شناسایی‌شده' },
                  SPECIAL_NEED_TYPE_LABELS[student.specialNeedType] ?? student.specialNeedType)
              : null,
            el('span', { class: 'cell-sub' }, `مدرسه: ${schoolName(student.schoolId) ?? '—'}${student.className ? ` — ${student.className}` : ''}`)
          )
        )
      ),
      el('div', { class: 'profile-head__actions' },
        canCreateCaseEvents()
          ? el('button', { class: 'btn btn--primary btn--sm', onclick: () => openCaseEventForm({ student, onSaved: onCaseEventSaved }) }, icon('plus', 15), 'ثبت رویداد پرونده')
          : null,
        canCreateCaseEvents() ? baleSendMenu() : null,
        canSendReport
          ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openTeacherReportModal(student) }, icon('bot', 15), 'گزارش معلم')
          : null,
        canSendReport
          ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openSnapshotBuilder() }, icon('file', 15), 'گزارش قطعی')
          : null,
        idBtn
      ),
      auxDone && (nextActionBlock || missingReportAppts().length > 0)
        ? el('div', { class: 'profile-head__next' },
            nextActionBlock,
            missingReportAppts().length > 0
              ? el('button', {
                  class: 'chip', type: 'button',
                  title: 'ثبت گزارش برای قدیمی‌ترین جلسهٔ بی‌گزارش',
                  onclick: () => { const m = missingReportAppts()[0]; openCaseEventForm({ student, appointmentId: m.appointmentId, previousEventRef: previousSessionEvent(m.appointmentId), onSaved: onCaseEventSaved }); }
                }, icon('file', 13), `${fa(missingReportAppts().length)} جلسهٔ بی‌گزارش`)
              : null)
        : null,
      identity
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
        el('div', { class: 'card__title' }, 'اطلاعات پایه')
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
          row('تاریخ ثبت', formatJalaliNumeric((student.createdAt || '').slice(0, 10)))
        ),
        el('div', { style: { marginTop: 'var(--sp-4)' } }, focusRow),
        el('div', { style: { marginTop: 'var(--sp-4)' } }, tagsRow),
        buildSpecialNeedBlock(student, canManageCase, container, ctx),
        el('div', {
          class: 'card',
          style: { marginTop: 'var(--sp-4)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }
        },
          el('div', {},
            el('div', { class: 'card__title', style: { fontSize: '14px', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' } }, icon('school', 16), 'تاریخچهٔ تحصیلی'),
            el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'سابقهٔ سال‌به‌سال: کجا درس خوانده، سطح هر سال و توضیحات')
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

  function buildActionsDrawer() {
    return el('div', { class: 'card' },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'اقدامات پرونده'),
        buildCardCircles()
      ),
      el('div', { class: 'card__body' },
        canManageCase
          ? buildOwnerEditor(student, onOwnerSaved)
          : el('span', { class: 'cell-sub' }, 'ویرایش اطلاعات، برچسب‌ها، هدف‌ها و گزارش‌ها با دایره‌های اقدام بالا انجام می‌شود.')
      )
    );
  }

  const content = el('div', {});
  let activeTabKey = 'story';

  function normalizeTab(key) {
    const map = { story: 'story', path: 'story', info: 'info', timeline: 'timeline', followups: 'timeline', games: 'sessions', exercises: 'sessions', sessions: 'sessions', comms: 'comms', clinical: 'clinical', narrative: 'narrative' };
    let t = map[key ?? 'story'] ?? 'story';
    if ((t === 'clinical' || t === 'narrative') && !canSeeClinical) t = 'story';
    if (t === 'story' && ctx.query?.mode === 'work' && canSeeClinical) t = 'clinical';
    return t;
  }

  function renderInfoTabContent(box) {
    box.replaceChildren(buildBasicInfoCard());
  }

  function renderTimelineTabContent(box) {
    renderTimelineTab(env, box);
  }

  function selectTab(key, { silent = false } = {}) {
    activeTabKey = normalizeTab(key);
    tabBar.setActive(activeTabKey);
    if (!silent) content.replaceChildren(skeletonState('list', 4));
    if (!auxDone) { pendingTab = activeTabKey; return; }
    const renderer = {
      story: buildStoryTab,
      clinical: renderClinicalTabContent,
      narrative: renderNarrativeTabContent,
      sessions: renderSessionsSegment,
      comms: renderCommsTab,
      info: renderInfoTabContent,
      timeline: renderTimelineTabContent
    }[activeTabKey];
    (renderer ?? buildStoryTab)(content);
  }

  function buildStoryTab(box) {
    const chapters = Array.isArray(timeline.meta?.chapters) ? timeline.meta.chapters : [];
    const rail = chapters.length > 0
      ? el('div', { class: 'story-rail', role: 'group', 'aria-label': 'مراحل پرونده' },
          ...chapters.map((ch, i) => {
            const isCurrent = i === chapters.length - 1;
            return el('button', {
              class: `chip story-rail__step${isCurrent ? ' is-active' : ''}`,
              type: 'button',
              ...(isCurrent ? { 'aria-current': 'step' } : {}),
              title: `${chapterLabelOf(ch)} — نمایش ثبت‌های تاریخچه`,
              onclick: () => openRecords()
            }, icon(TIMELINE_PHASE_META[ch.phase]?.icon ?? 'clock', 13), chapterLabelOf(ch));
          }))
      : null;

    const sheet = buildSessionSheet();

    box.replaceChildren(
      ...(sheet ? [sheet] : []),
      ...(rail ? [rail] : [])
    );
  }

  function renderSessionsSegment(box) {
    const sessBox = el('div', {});
    const exBox = el('div', {});
    const arcadeBox = el('div', {});
    const gamesBox = el('div', {});
    box.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } },
      sessBox,
      el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'تمرین‌ها و بازی‌ها')),
        el('div', { class: 'card__body' },
          exBox,
          el('div', { class: 'rx-games-sep' }, icon('gamepad', 15), 'فعالیت‌های مستقل'),
          arcadeBox,
          el('div', { class: 'rx-games-sep' }, icon('gamepad', 15), 'بازی‌های درمانی این پرونده'),
          gamesBox)
      )));
    renderSessionsTab(sessBox);
    renderExercisesTabContent(exBox);
    renderArcadeTabContent(arcadeBox);
    renderGamesTabContent(gamesBox);
  }

  function segItems() {
    return [
      { key: 'story', label: 'مسیر بالینی', icon: 'target', onSelect: selectTab },
      ...(canSeeClinical ? [{ key: 'clinical', label: 'تفسیر بالینی', icon: 'brain', onSelect: selectTab }] : []),
      ...(canSeeClinical ? [{ key: 'narrative', label: 'گزارش در یک نگاه', icon: 'book', onSelect: selectTab }] : []),
      { key: 'sessions', label: auxDone ? `جلسات و تمرین‌ها (${fa(appointments.length)})` : 'جلسات و تمرین‌ها', icon: 'calendar', onSelect: selectTab },
      { key: 'comms', label: 'ارتباطات', icon: 'bot', onSelect: selectTab },
      { key: 'info', label: 'اطلاعات پایه', icon: 'user', onSelect: selectTab },
      { key: 'timeline', label: 'تاریخچه', icon: 'clock', onSelect: selectTab }
    ];
  }

  function baleSendMenu() {
    const panel = el('div', { class: 'dd__panel', style: { display: 'none' } });
    const btn = el('button', { class: 'btn btn--soft btn--sm', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
      icon('send', 14), 'ارسال با بله', icon('chevD', 12));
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
        el('button', { class: 'dd__item', onclick: () => { close(); openExerciseSendModal({ student, onSent: onBaleSent }); } }, icon('file', 14), el('span', {}, 'تمرین‌های دانش‌آموز'))
      );
      ddOpen(btn, panel);
      document.addEventListener('mousedown', outside, true);
      document.addEventListener('keydown', esc, true);
    });
    return root;
  }

  let tabBar = tabs(segItems(), 'story');

  const docsMount = el('div', { style: { marginTop: 'var(--sp-4)' } });
  renderDocsQuickCard(docsMount, student);

  let profileHeader = buildProfileHeader();

  container.replaceChildren(
    el('div', { class: 'page-head' },
      el('div', { class: 'page-head__title' }, 'پروفایل دانش‌آموز'),
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)' } },
        el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { location.hash = '#/students'; } }, icon('chevR', 16), 'بازگشت به فهرست')
      )
    ),
    profileHeader,
    docsMount,
    el('div', { style: { marginTop: 'var(--sp-4)' } }, tabBar.root),
    el('div', { style: { marginTop: 'var(--sp-4)' } }, content)
  );

  const requestedTab = ctx.query?.tab;
  const timelineDeepFilter = ctx.query?.filter ?? (requestedTab === 'followups' ? 'followups' : null);
  env.timelineDeepFilter = timelineDeepFilter;
  selectTab(requestedTab ? normalizeTab(requestedTab) : 'story');

  const deepAction = ctx.query?.action;
  if (deepAction === 'event' && canManageCase) openCaseEventForm({ student, onSaved: onCaseEventSaved });
  else if (deepAction === 'teacher-report' && canSendReport) openTeacherReportModal(student);
  else if (deepAction === 'definite' && canSendReport) openSnapshotBuilder();

  auxPromise.then(() => {
    auxDone = true;
    repaintChrome();
    const nowMs = Date.now();
    if (!requestedTab && !pendingTab && isProfileOwner()
      && appointments.some((a) => a.status === 'scheduled' && Date.parse(a.startAt) > nowMs && Date.parse(a.startAt) - nowMs <= 2 * 86_400_000)) {
      selectTab('sessions');
      return;
    }
    const target = pendingTab ?? activeTabKey;
    pendingTab = null;
    selectTab(target);
  });

  let refreshSeq = 0;
  const seqGuard = () => { const s = ++refreshSeq; return () => s === refreshSeq; };

  function repaintChrome() {
    const freshHead = buildProfileHeader();
    profileHeader.replaceWith(freshHead);
    profileHeader = freshHead;
    const freshBar = tabs(segItems(), activeTabKey);
    tabBar.root.replaceWith(freshBar.root);
    tabBar = freshBar;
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
  env.openSnapshotModal = openSnapshotModal;

  function renderExercisesTabContent(box) {
    renderExercisesTab(box, { student, onChanged: async () => { if (await refreshEventsData()) rerenderTabIf(['timeline', 'sessions']); } });
  }

  function renderArcadeTabContent(box) {
    box.replaceChildren(skeletonState('list', 2));
    api.get(`/api/games/children/${encodeURIComponent(student.id)}/arcade-results`)
      .then((res) => box.replaceChildren(arcadeSectionOf(res)))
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

  function renderClinicalTabContent(box) {
    renderClinicalTab(box, { student });
  }

  const KIND_LINKS = {
    session_note: { hash: '#/reports', label: 'یادداشت جلسه در «گزارش جلسات من»' },
    exercise: { hash: '#/exercises', label: 'مشاهده در کارت‌های آماده' },
    followup: { hash: `#/students/${id}?tab=timeline&filter=followups`, label: 'مشاهده در تاریخچه (فیلتر پیگیری)' },
    appointment: { hash: '#/appointments', label: 'مشاهده در تقویم نوبت‌ها' },
    appointment_moved: { hash: '#/appointments', label: 'مشاهده در تقویم نوبت‌ها' },
    notification: { hash: `#/students/${id}?tab=comms`, label: 'مشاهده در تب ارتباطات' },
    waitlist: { hash: '#/waitlist', label: 'مشاهده لیست انتظار' }
  };
  env.kindLinks = KIND_LINKS;

  function buildSessionSheet() {
    if (!canCreateCaseEvents()) return null;
    const nowMs = Date.now();
    const upcoming = upcomingAppt();
    const missingReports = missingReportAppts();
    const openFollowup = timeline.nextAction?.type === 'followup' ? timeline.nextAction : null;
    if (!upcoming && missingReports.length === 0 && !openFollowup) return null;
    const lastAppt = appointments
      .filter((a) => Date.parse(a.startAt) <= nowMs && a.myAttendance !== 'cancelled' && a.myAttendance !== 'absent')
      .sort((a, b) => (a.startAt > b.startAt ? -1 : 1))[0] ?? null;
    const lastEvs = lastAppt ? eventsOfAppt(lastAppt.appointmentId) : [];
    const strip = [];
    if (openFollowup) {
      const overdue = !openFollowup.at || Date.parse(openFollowup.at) < nowMs;
      strip.push(el('button', {
        class: 'chip', type: 'button',
        title: 'مشاهده در خط زمانی (فیلتر پیگیری)',
        onclick: () => { location.hash = `#/students/${id}?tab=timeline&filter=followups`; }
      }, icon('bell', 13), overdue ? 'پیگیری عقب‌افتاده' : 'پیگیری باز', openFollowup.at ? el('span', { class: 'cell-sub' }, `— سررسید: ${formatJalaliDateTime(openFollowup.at)}`) : null));
    }
    if (missingReports.length > 0) {
      strip.push(el('button', {
        class: 'chip', type: 'button',
        title: 'ثبت گزارش برای قدیمی‌ترین جلسهٔ بی‌گزارش',
        onclick: () => openCaseEventForm({ student, appointmentId: missingReports[0].appointmentId, onSaved: onCaseEventSaved })
      }, icon('file', 13), `${fa(missingReports.length)} جلسهٔ گذشتهٔ بی‌گزارش`));
    }
    const continueRow = lastAppt
      ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
          el('span', { class: 'cell-sub' }, `ادامه از جلسهٔ قبل — ${formatJalaliDateTime(lastAppt.startAt)}:`),
          lastEvs.length > 0
            ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openCaseEventDetail(lastEvs[0], { onChanged: onCaseEventSaved }) }, icon('eye', 13), `رویداد جلسهٔ قبل${lastEvs.length > 1 ? ` (${fa(lastEvs.length)})` : ''}`)
            : el('span', { class: 'cell-sub' }, 'بدون رویداد ثبت‌شده'))
      : null;
    return el('div', { class: 'card', style: { border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)', marginBottom: 'var(--sp-4)' } },
      el('div', { class: 'card__title', style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', fontSize: '14px' } }, icon('calendar', 15), upcoming ? 'برگهٔ جلسهٔ پیش رو' : 'برگهٔ جلسه'),
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' } },
        upcoming
          ? el('div', { class: 'cell-sub' }, `جلسهٔ بعدی: ${formatJalaliDateTime(upcoming.startAt)}${upcoming.staffName ? ` — ${upcoming.staffName}` : ''}`)
          : null,
        continueRow,
        strip.length > 0
          ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } }, strip)
          : el('div', { class: 'cell-sub' }, 'معلقی نیست — گزارش جلسات و پیگیری‌های این پرونده به‌روز است.')
      )
    );
  }

  function printSnapshot(rec, variant, contentNode) {
    const audienceLabel = { clinical: 'برای مخاطب: متخصص', family: 'برای مخاطب: خانواده', school: 'برای مخاطب: مدرسه' }[variant] ?? '';
    let root = document.getElementById('print-root');
    if (!root) { root = el('div', { id: 'print-root' }); document.body.appendChild(root); }
    root.replaceChildren(
      el('div', { class: 'print-doc' },
        el('div', { class: 'print-doc__head' },
          el('div', { class: 'print-doc__title' }, 'گزارش قطعی دورهٔ مداخله'),
          el('div', {}, `${student.firstName} ${student.lastName} — کد ملی: ${fa(student.nationalId ?? '—')}${student.grade ? ` — پایهٔ ${gradeLabel(student.grade)}` : ''}`),
          el('div', {}, `شمارهٔ گزارش: ${fa(rec.reportNo)} — تاریخ قطعی: ${formatJalaliDateTime(rec.createdAt)}${rec.signedName ? ` — امضا: ${rec.signedName}${rec.signedRole ? ` (${rec.signedRole})` : ''}` : ''}`),
          el('div', {}, audienceLabel)
        ),
        contentNode.cloneNode(true)
      )
    );
    const cleanup = () => { root.replaceChildren(); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  async function openSnapshotModal(sid) {
    let rec;
    try {
      rec = (await api.get(`/api/students/${id}/report-snapshots/${sid}`)).data;
    } catch (err) {
      toastError(err);
      return;
    }
    let variant = 'clinical';
    const content = el('div', {});
    const variantRow = el('div', { class: 'tl-filters' });
    function paintVariant() {
      variantRow.replaceChildren(...[
        { key: 'clinical', label: 'متخصص' },
        { key: 'family', label: 'خانواده' },
        { key: 'school', label: 'مدرسه' }
      ].map((v) => el('button', { class: `chip${variant === v.key ? ' is-active' : ''}`, onclick: () => { variant = v.key; paintVariant(); } }, v.label)));
      renderSnapshotBody(content, rec, variant);
    }
    paintVariant();
    openModal({
      title: `گزارش قطعی — شمارهٔ ${fa(rec.reportNo)}`,
      body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
          rec.createdAt ? el('span', { class: 'cell-sub' }, `تاریخ قطعی: ${formatJalaliDateTime(rec.createdAt)}`) : null,
          rec.signedName ? el('span', { class: 'cell-sub' }, `امضا: ${rec.signedName}${rec.signedRole ? ` — ${rec.signedRole}` : ''}`) : null,
          rec.hashVerified === true
            ? el('span', { class: 'badge badge--success', title: `محتوای سند مو‌به‌مو با لحظهٔ صدور یکی است — کد کنترل: ${rec.contentHash}` }, 'اصالت سند: تأیید')
            : el('span', { class: 'badge badge--error', title: `کد کنترل ثبت‌شده: ${rec.contentHash}` }, 'اصالت سند: هم‌خوان نیست'),
          el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => printSnapshot(rec, variant, content) }, icon('printer', 14), 'چاپ A4')
        ),
        variantRow,
        content
      )
    });
  }

  async function openSnapshotBuilder() {
    let paths = [];
    try {
      paths = (await api.get(`/api/students/${id}/clinical-paths`)).data ?? [];
    } catch (err) {
      toastError(err);
      return;
    }
    if (!Array.isArray(paths) || paths.length === 0) {
      const { close } = openModal({
        title: 'پیش‌نیاز گزارش: مسیر مداخله',
        body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
          el('p', { style: { margin: 0, lineHeight: '1.9' } },
            'گزارش قطعی، «گزارش دورهٔ مداخله»ی این پرونده است: جمع‌بندی جلسات، کارت‌ها و سنجش‌های یک مسیر. این پرونده هنوز مسیری ندارد — اول در حالت «کار» داستان پرونده مسیر را بسازید و تأیید کنید؛ بعد همین دکمه گزارش را با شماره و تاریخ قطعی صادر می‌کند.'),
          el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
            el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => { close(); location.hash = `#/students/${id}?tab=story&mode=work`; } }, icon('brain', 14), 'رفتن به حالت کار داستان'),
            el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => close() }, 'بعداً')
          )
        )
      });
      void close;
      return;
    }
    const rows = paths.map((p) => el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)', flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' } },
      el('div', {},
        el('div', { style: { fontWeight: 600 } }, p.targetTitle ?? p.title ?? 'مسیر مداخله'),
        el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', alignItems: 'center' } },
          p.templateTitle ? el('span', { class: 'cell-sub' }, p.templateTitle) : null,
          el('span', { class: `badge ${PATH_STATUS_BADGE[p.status] ?? 'badge--neutral'}` }, PATH_STATUS_LABEL[p.status] ?? p.status),
          el('span', { class: 'cell-sub' }, `${fa(p.sessions?.length ?? 0)} جلسهٔ ثبت‌شده در این مسیر`))),
      el('button', {
        class: 'btn btn--primary btn--sm', type: 'button',
        onclick: (ev) => lockBtn(ev.currentTarget, async () => {
          try {
            const res = await api.post(`/api/students/${id}/report-snapshots`, { path_id: p.id });
            const rec = res.data;
            toast(`گزارش شمارهٔ ${fa(rec.reportNo)} صادر و قطعی شد — ردپایش در «گزارش‌های خروجی» تاریخچه است`, 'success');
            close();
            if (await refreshEventsData()) { repaintChrome(); rerenderTabIf(['timeline', 'comms']); }
            openSnapshotModal(rec.id);
          } catch (err) {
            toastError(err);
          }
        })
      }, icon('file', 14), 'صدور گزارش قطعی')
    ));
    const { close } = openModal({
      title: 'صدور گزارش قطعی — گزارش دورهٔ مداخله',
      body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
        el('p', { class: 'cell-sub', style: { margin: 0 } },
          'این گزارش همان لحظه شماره می‌گیرد (شمارهٔ سالانهٔ مرکز)، ثبت قطعی می‌شود و نام صادرکننده کنارش می‌ماند. بعداً هرچه در پرونده عوض شود، این گزارش همان می‌ماند که روز صدور بود. ردپایش هم در تاریخچه، فیلتر «گزارش‌های خروجی» می‌ماند.'),
        rows
      )
    });
    void close;
  }

  function renderSessionsTab(box) {
    const counts = { present: 0, absent: 0, pending: 0, cancelled: 0 };
    for (const a of appointments) counts[a.myAttendance] = (counts[a.myAttendance] ?? 0) + 1;

    const statsBar = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', marginBottom: 'var(--sp-4)' } },
      el('span', { class: 'badge badge--success' }, `${fa(counts.present)} حاضر`),
      el('span', { class: 'badge badge--error' }, `${fa(counts.absent)} غایب`),
      el('span', { class: 'badge badge--warning' }, `${fa(counts.pending)} در انتظار`)
    );

    const canReport = canCreateCaseEvents();
    const noteApptIds = noteApptIdSet();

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
          { class: 'sline', role: 'group', 'aria-label': 'خط جلسات دورهٔ درمان' },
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
                'aria-label': `${label} — بازکردن گزارش یا حضور همین جلسه`,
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
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } }, `${fa(reported)} از ${fa(appointments.length)} جلسهٔ این دوره گزارش دارد — هر گره را لمس کنید تا گزارش یا حضور همان جلسه باز شود`)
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
          sessionLine(),
          statsBar,
          appointments.length === 0
            ? emptyState({ iconName: 'calendar', title: 'هنوز نوبتی ثبت نشده', hint: 'دفتر از «تقویم نوبت‌ها» و درمانگر از «تقویم من» می‌تواند نوبت ثبت کند.' })
            : dataTable({
                columns: [
                  { key: 'startAt', label: 'زمان', render: (a) => formatJalaliDateTime(a.startAt) },
                  { key: 'staffName', label: 'کارمند', render: (a) => a.staffName ?? '—' },
                  { key: 'status', label: 'وضعیت نوبت', render: (a) => statusBadge(a.status) },
                  { key: 'myAttendance', label: 'حضور', render: (a) => canReport && a.status === 'scheduled'
                    ? el('button', { class: 'chip', type: 'button', title: 'ثبت/تغییر حضور', onclick: () => openAttendanceModal(a) }, statusBadge(a.myAttendance))
                    : statusBadge(a.myAttendance) },
                  { key: 'report', label: 'گزارش', render: reportCell },
                  { key: 'go', label: '', align: 'end', render: () => el('button', { class: 'btn btn--ghost btn--sm', title: 'مشاهده در تقویم', onclick: () => { location.hash = '#/appointments'; } }, icon('calendar', 15)) }
                ],
                rows: appointments
              })
        )
      )
    );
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

    const reportsCard = el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'گزارش‌های ارسالی')),
      el('div', { class: 'card__body' },
        el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-3)' } },
          'گزارش‌های ثبت‌شده برای خانواده و معلم مدرسه در «همهٔ ثبت‌های تاریخچه» (رویدادهای پیام) قابل مشاهده است. دکمهٔ ارسال تازه در هدر پرونده است.')
      )
    );


    box.replaceChildren(
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } },
        familyCard,
        teacherCard,
        teacherMessageCard,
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
        emptyState({ iconName: 'clock', title: 'رویدادی ثبت نشده', hint: 'با ثبت نوبت، گزارش جلسه، ارزیابی یا پیگیری، تاریخچهٔ پرونده اینجا ساخته می‌شود.' })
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
    'aria-label': 'جست‌وجو در تاریخچهٔ پرونده',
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
    const chip = el('button', { class: `chip${state.filter === f.key ? ' is-active' : ''}`, onclick: () => setFilter(f.key) }, f.label);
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
      el('button', { class: `chip${state.range ? '' : ' is-active'}`, onclick: () => setRange(null) }, 'همهٔ دوره‌ها'),
      ...chs.map((ch) => el('button', {
        class: `chip${state.range?.from === ch.from ? ' is-active' : ''}`,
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
    for (const c of chips.children) c.classList.toggle('is-active', c.dataset.key === state.filter);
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
    if (!append) state.lastChapterId = null;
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
      if (myGen === gen) toastError(err);
    }
    if (myGen === gen) state.loading = false;
  }

  function loadMore() {
    if (state.loading) return;
    state.offset += TIMELINE_PAGE;
    load(true);
  }

  const paint = () => timelinePaint(state, list, moreBtn, (e) => timelineItem(env, e));

  box.replaceChildren(el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'تاریخچهٔ پرونده')
    ),
    el('div', { class: 'card__body' }, rail, searchInput, chips, list, moreBtn)
  ));

  paintRail();
  if (state.events.length === 0) load(false);
  else paint();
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
      e.milestone ? el('span', { title: e.milestoneLabel ?? 'لحظهٔ کلیدی تاریخچهٔ پرونده', 'aria-label': 'لحظهٔ کلیدی' }, icon('star', 13)) : null,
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
            ? el('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: (ev2) => lockBtn(ev2.currentTarget, () => completeFollowup(env, e)) }, icon('check', 12), 'ثبت نتیجه')
            : null)
      : null,
    isCaseEvent ? (() => {
      const ev = caseEvents.find((x) => x.id === e.ref?.id);
      if (!ev) return null;
      const t = fillTargetOf({ category: ev.typeCategory, familyFillable: ev.typeFamilyFillable, audience: ev.typeAudience });
      return el('div', { style: { marginTop: 'var(--sp-2)' } }, el('span', { class: `badge ${t.badgeClass}` }, t.badge));
    })() : null,
    link ? el('div', { class: 'tl-item__actor', style: { color: 'var(--primary)' } }, `↖ ${link.label}`) : null
  );
  if (openAction) card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAction(); }
  });
  return el('div', { class: 'tl-item' },
    el('div', { class: `tl-item__dot tl-item__dot--${meta.tone}` }, icon(meta.icon, 17)),
    card
  );
}

function renderSnapshotBody(content, rec, variant) {
  const sec = rec.sections ?? {};
  const s = sec.summary ?? {};
  const m = sec.monitoring ?? {};
  const sessions = Array.isArray(sec.sessions) ? sec.sessions : [];
  const kv = (k, v) => row(k, v ?? '—');
  const fmtJal = (v) => (v ? formatJalaliNumeric(String(v).slice(0, 10)) : '—');
  const pctOf = (v) => (v === null || v === undefined) ? '—' : `${fa(v)}٪`;

  if (variant === 'family') {
    const p = sec.parent ?? {};
    content.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__body' },
          p.headline ? el('h3', { style: { margin: '0 0 var(--sp-2)', fontSize: '15px' } }, p.headline) : null,
          ...(p.paragraphs ?? []).map((t) => el('p', { style: { margin: '0 0 var(--sp-2)', lineHeight: '1.9' } }, t)),
          Array.isArray(p.tips) && p.tips.length > 0
            ? el('div', { style: { marginTop: 'var(--sp-2)' } },
                el('div', { class: 'card__title', style: { fontSize: '13px', marginBottom: 'var(--sp-1)' } }, 'توصیه‌ها'),
                ...p.tips.map((t) => el('div', { class: 'cell-sub', style: { margin: '0 0 var(--sp-1)' } }, `• ${t}`)))
            : null,
          sec.familySummary ? el('p', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)', lineHeight: '1.9' } }, sec.familySummary) : null
        )
      )
    );
    return;
  }

  if (variant === 'school') {
    const sc = sec.school ?? {};
    content.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'card__body' },
          sc.headline ? el('h3', { style: { margin: '0 0 var(--sp-2)', fontSize: '15px' } }, sc.headline) : null,
          ...(sc.performance ?? []).map((t) => el('p', { style: { margin: '0 0 var(--sp-2)', lineHeight: '1.9' } }, t)),
          Array.isArray(sc.actions) && sc.actions.length > 0
            ? el('div', { style: { marginTop: 'var(--sp-2)' } },
                el('div', { class: 'card__title', style: { fontSize: '13px', marginBottom: 'var(--sp-1)' } }, 'اقدام‌های پیشنهادی'),
                ...sc.actions.map((t) => el('div', { class: 'cell-sub', style: { margin: '0 0 var(--sp-1)' } }, `• ${t}`)))
            : null
        )
      )
    );
    return;
  }

  content.replaceChildren(
    el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'جمع‌بندی دوره')),
      el('div', { class: 'card__body' },
        el('div', { class: 'info-list' },
          kv('هدف مداخله', sec.pathway?.targetTitle),
          kv('قالب', sec.pathway?.templateTitle),
          kv('جلسات برگزار', `${fa(s.sessionsDone ?? 0)} از ${fa(s.sessionsTotal ?? 0)}${s.sessionsSkipped ? ` — ${fa(s.sessionsSkipped)} اجرا نشده` : ''}`),
          kv('کارت‌های انجام‌شده', `${fa(s.cardsDone ?? 0)} از ${fa(s.cardsTotal ?? 0)}${s.cardsDonePct != null ? ` (${fa(s.cardsDonePct)}٪)` : ''}`),
          kv('بازهٔ نتایج', `${fmtJal(s.doneDateFirst)} تا ${fmtJal(s.doneDateLast)}`),
          kv('تسلط آخرین سنجش', m.masteryPct != null ? `${pctOf(m.masteryPct)}${m.masteryAchieved ? ' — به هدف رسیده' : ''}` : null),
          kv('شیب به‌ازای جلسه', m.slopePerSession != null ? fa(m.slopePerSession) : null),
          kv('پایبندی دوز', m.doseAdherencePct != null ? pctOf(m.doseAdherencePct) : null),
          kv('وفاداری اجرا', m.fidelityPct != null ? pctOf(m.fidelityPct) : null),
          kv('تصمیم پایش', m.decisionLabel ?? null)
        ),
        sec.familySummary ? el('p', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)', lineHeight: '1.9' } }, sec.familySummary) : null
      )
    ),
    el('div', { class: 'card', style: { marginTop: 'var(--sp-3)' } },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, `جلسات (${fa(sessions.length)})`)),
      el('div', { class: 'card__body' },
        sessions.length === 0
          ? el('div', { class: 'cell-sub' }, 'جلسه‌ای در این دوره ثبت نشده بود — بخش خالی صادقانه می‌گوید، جای‌نگهدار نیست.')
          : dataTable({
              columns: [
                { key: 'ord', label: '#', render: (r) => fa(r.ord) },
                { key: 'title', label: 'جلسه', render: (r) => r.title ?? '—' },
                { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status) },
                { key: 'doneAt', label: 'انجام', render: (r) => fmtJal(r.doneAt) },
                { key: 'cards', label: 'کارت‌ها', render: (r) => `${fa(r.cardsDone ?? 0)}/${fa(r.cardsTotal ?? 0)}` },
                { key: 'outcome', label: 'نتیجه', render: (r) => r.outcome ?? '—' }
              ],
              rows: sessions
            })
      )
    )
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
      : [el('span', { class: 'cell-sub' }, 'نیاز ویژه‌ای ثبت نشده است. ثبت نیاز ویژه دادهٔ بالینی است و فقط منشی/مدیر انجام می‌دهد؛ در گرید «نیازهای ویژه» و وضعیت همکاری مدرسه شمارش می‌شود.')]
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
                    message: `«${t.name}» از فهرست معلم‌های این پرونده حذف شود؟ لینک‌های صادرشدهٔ قبلی معتبر می‌مانند؛ فقط گره‌زدن پاسخ‌های بعدی به نام او برداشته می‌شود.`,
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
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'پاسخ فرم جامع معلم با نام او روی پرونده می‌نشیند — دورهٔ ابتدایی یک معلمِ کلاس دارد')
      )
    ),
    listWrap
  );
}

function openTeacherReportModal(student) {
  const textarea = el('textarea', {
    class: 'textarea', rows: 5,
    placeholder: 'مثلاً: علی در جلسات اخیر تمرین تنفس را خوب پیش برد؛ لطفاً روزهای مراجعه او در کلاس یادآوری شود.'
  });
  const { close } = openModal({
    title: 'ارسال گزارش به معلم مدرسه',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { style: { margin: 0, color: 'var(--text-2)', fontSize: 'var(--fs-sm)' } },
        student.classId
          ? `گزارش برای معلم کلاس «${student.className}» با بات بله ارسال می‌شود.`
          : 'این دانش‌آموز هنوز کلاسی ندارد — ابتدا در ویرایش اطلاعات، کلاس مدرسه را انتخاب کنید.'),
      textarea
    ),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', onclick: c }, 'انصراف'),
      (c) => el('button', {
        class: 'btn btn--primary',
        onclick: (e) => lockBtn(e.currentTarget, async () => {
          const text = textarea.value.trim();
          if (text.length < 2) {
            toast('متن گزارش را بنویسید', 'warning');
            return;
          }
          try {
            const res = await api.post('/api/notifications/teacher-report', { student_id: student.id, text });
            toast(`گزارش برای معلم کلاس «${res.data.className}» ارسال شد`, 'success');
            c();
          } catch (err) {
            toastError(err);
          }
        })
      }, icon('bot', 16), 'ارسال')
    ]
  });
  void close;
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
    sub: [relationLabel(student.guardianRelation), student.guardianName ? 'خانواده' : null].filter(Boolean).join(' — ') || 'خانوادهٔ دانش‌آموز'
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
    placeholder: 'متن پیام را اینجا بنویسید… (مثلاً: لطفاً امروز تمرین تنفس را با علی مرور کنید)'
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
      toast(`شمارهٔ «${r?.name ?? 'این گیرنده'}» ثبت نشده — پیامک در دسترس نیست`, 'warning');
      return;
    }
    smsLink.href = `sms:${r.phone}?&body=${encodeURIComponent(text)}`;
  });

  const describeChannel = () => {
    const r = currentRecipient();
    if (r?.type === 'family') {
      return 'پیام دلخواه شما به خانواده می‌رسد: «بله» به گفتگوهایی که با «لینک اتصال خانواده» وصل شده‌اند و «پیامک» از اپ پیامک گوشی شما با شمارهٔ ولیّ.';
    }
    return hasClass
      ? 'پیام دلخواه شما به معلم می‌رسد: «بله» از طریق بات اتصالیافتهٔ کلاس و «پیامک» از اپ پیامک گوشی شما.'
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

async function copyTextFallback(text) {
  try {
    await navigator.clipboard?.writeText(text);
    return true;
  } catch {
    try {
      const tmp = el('textarea', { style: { position: 'fixed', opacity: '0' } });
      tmp.value = text;
      document.body.appendChild(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      tmp.remove();
      return ok;
    } catch {
      return false;
    }
  }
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
    placeholder: phonePlaceholder ?? 'شمارهٔ همراه…',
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
      const ok = await copyTextFallback(inv.text);
      toast(ok ? 'متن دعوت کپی شد' : 'کپی نشد — متن را دستی انتخاب کنید', ok ? 'success' : 'error');
    }
  }, icon('copy', 14), 'کپی متن دعوت');

  smsLink.addEventListener('click', (e) => {
    const inv = getInvite();
    const phone = storedPhone || normalizePhoneValue(phoneInput.value);
    if (!inv?.text) { e.preventDefault(); toast(noCodeHint ?? 'اول لینک اتصال را بسازید', 'warning'); return; }
    if (!phone || phone.length < 7) {
      e.preventDefault();
      toast('شمارهٔ گیرنده را وارد کنید', 'warning');
      if (!storedPhone) phoneInput.focus();
      return;
    }
    smsLink.href = `sms:${phone}?&body=${encodeURIComponent(inv.text)}`;
  });

  function refresh() {
    const inv = getInvite();
    phoneRow.replaceChildren(
      el('span', { class: 'field__label', style: { margin: 0 } }, 'شمارهٔ گیرنده:'),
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
        el('label', { class: 'field__label' }, 'برگهٔ پیشرفت خانواده'),
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
          el('span', { class: 'cell-sub', style: { flex: '1', minWidth: '200px', margin: 0 } }, 'صفحهٔ «از فرضیه تا نتیجه»: مسیرهای مداخله، جلسات و روند پراپ — با پیوند امضاشده بدون لاگین باز می‌شود و فقط همین دانش‌آموز را نشان می‌دهد.'),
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
      try { await navigator.clipboard.writeText(url); } catch { input.select(); document.execCommand('copy'); }
      toast('پیوند برگه کپی شد', 'success');
    }
  }, icon('copy', 14), 'کپی');
  const botRow = familyCode && botUsername
    ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
        el('span', { class: 'cell-sub', style: { margin: 0 } }, 'ارسال با بات بله — گفتگوی متصل خانواده:'),
        el('a', { class: 'btn btn--soft btn--sm', href: buildBotLink(botUsername, familyCode), target: '_blank', rel: 'noopener' }, icon('bot', 14), 'باز کردن بله'))
    : null;
  openModal({
    title: 'برگهٔ پیشرفت خانواده',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('p', { class: 'cell-sub', style: { margin: 0 } }, `این پیوند برگهٔ پیشرفت ${student.firstName} را بدون لاگین باز می‌کند${expires ? ` — تا ${expires} معتبر است` : ''}؛ فقط برای خانوادهٔ همین دانش‌آموز بفرستید.`),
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
          ? `اتصال بات معلم کلاس «${student.className ?? ''}» — معلم: ${student.teacherName}. با کلیک روی لینک، بات معلم باز و اتصال خودکار انجام می‌گیرد؛ اعلان مراجعهٔ دانش‌آموزان کلاس و برنامهٔ روز/هفته می‌گیرد.`
          : `اتصال بات معلم کلاس «${student.className ?? ''}» — با کلیک روی لینک، بات معلم باز و اتصال خودکار انجام می‌گیرد.`),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'کدهای اتصال معلم'), listBox),
      smsSection.root
    )
  );
}

import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { AuthContext, BotLinkRecord, ClassBotLinkRecord, DispatchSummary, NotificationPrefs, NotificationRecord, NotificationStatus, NotificationTemplateId, ReminderEnqueueSummary, StaffBotLinkRecord, Appointment, Todo } from '@core/shared';
import { REMINDER_HORIZON_HOURS, addMinutes, addDaysYmd, faDigits, jalaliFullLabel, tehranRange, tehranTimeLabel, tehranTodayYmd } from '@core/shared';
import { listStaff } from '@core/auth';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { timingSafeEqualStr } from '@core/security/timing';
import type { AppointmentService } from '@domain/appointment-core';
import { dayDeliveryDedupKey } from '@domain/appointment-core';
import type { DayDeliveryNotice } from '@domain/appointment-core';
import type { StudentProfileService } from '@domain/student-profile';
import { createBaleChannel, rowToPrefs, selectPrefsMany, upsertPrefs } from '@core/notify';
import type { NotifyService, NotifyListFilters, PrefsRow, SendResult, InlineButton, IdentityFormat, MediaFetcher } from '@core/notify';
import type { FollowUpsService } from '@domain/followups';
import type { SettingsService } from '@app/settings';
import type { ExerciseBankService, ExerciseFileSender } from '@domain/exercise-bank';
import type { DocumentRequestService } from '@domain/document-requests';

import type { LifecycleEvent } from './lifecycle';
import { buildEnqueueSummary, planReminders } from './reminders';
import type { DigestSummary } from './digest';
import { createExerciseBankBot } from './exercise-bank-bot';
import type { ExerciseBankBot } from './exercise-bank-bot';
import { createExerciseSubmissionBot } from './exercise-submission-bot';
import type { ExerciseSubmissionBot } from './exercise-submission-bot';
import { createCaseEventsBot } from './case-events-bot';
import { createAwarenessBot } from './awareness-bot';
import type { AwarenessBot } from './awareness-bot';
import { BOT_ACTOR, spreadStmt } from './context';
import type { NotifyCtx } from './context';
import { createBotLinksSection } from './bot-links';
import { createBotCommandsSection } from './bot-commands';
import { createDigestSection } from './digest';
import { createNotificationSendersSection } from './senders';
import { createAlertSection } from './alerts';

export interface NotifyAppDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  notify: NotifyService;
  appointments: AppointmentService;
  students: StudentProfileService;
  followups: FollowUpsService;
  settings: SettingsService;
  baleToken?: string | null;
  botUsernameFetcher?: (token: string, fetchImpl?: typeof fetch) => Promise<string | null>;
  webhookSecret?: string | null;
  clinicName?: string;
  exerciseBank?: ExerciseBankService | null;
  documentRequests?: DocumentRequestService | null;
  publicBaseUrl?: string | null;
  mediaFetcher?: MediaFetcher | null;
  caseEvents?: import('@domain/case-events').CaseEventsService | null;
  fileSender?: ExerciseFileSender | null;
  now?: () => Date;
}

export interface UpsertPrefsInput {
  channel?: NotificationPrefs['channel'];
  chatId?: string | null;
  remindersEnabled?: boolean;
  reminderHoursBefore?: number;
}

export async function fetchBaleBotUsername(token: string, fetchImpl?: typeof fetch): Promise<string | null> {
  const doFetch = fetchImpl ?? fetch;
  try {
    const res = await doFetch(`https://tapi.bale.ai/bot${token}/getMe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}'
    });
    const body = (await res.json().catch(() => ({}))) as { result?: { username?: unknown } };
    const username = body?.result?.username;
    if (typeof username !== 'string') return null;
    const clean = username.trim().replace(/^@/, '');
    return /^[A-Za-z0-9_]{2,64}$/.test(clean) ? clean : null;
  } catch {
    return null;
  }
}

export interface BotReply {
  text: string;
  buttons: InlineButton[][] | null;
  keyboard?: string[][] | null;
}

export interface OutboxSummary {
  drafts: NotificationRecord[];
  ready: NotificationRecord[];
  failed: NotificationRecord[];
  counts: Record<NotificationStatus, number>;
}

export interface NotifyAppService {
  listNotifications(filters: NotifyListFilters): Promise<NotificationRecord[]>;
  outbox(): Promise<OutboxSummary>;
  releaseAndDispatch(id: string, actor: AuthContext): Promise<NotificationRecord | null>;
  retryFailed(actor: AuthContext): Promise<number>;
  stats(): Promise<Record<NotificationStatus, number>>;
  dispatchPending(limit?: number): Promise<DispatchSummary>;
  enqueueUpcomingReminders(now?: Date, horizonHours?: number): Promise<ReminderEnqueueSummary>;
  /** گارد سبک چرخهٔ ۱۵دقیقه‌ای: با یک خواندن تصمیم می‌گیرد چرخهٔ کامل اجرا شود یا رد */
  hasPendingWork(nowDate?: Date, horizonHours?: number): Promise<boolean>;
  getPrefs(studentId: string): Promise<NotificationPrefs | null>;
  upsertPrefs(studentId: string, input: UpsertPrefsInput, actor: AuthContext): Promise<NotificationPrefs>;
  createLink(studentId: string, actor: AuthContext): Promise<BotLinkRecord>;
  listLinks(studentId: string | undefined, limit?: number): Promise<BotLinkRecord[]>;
  createStaffLink(staffId: string, actor: AuthContext): Promise<StaffBotLinkRecord>;
  listStaffLinks(staffId: string | undefined, limit?: number): Promise<StaffBotLinkRecord[]>;
  createClassLink(classId: string, actor: AuthContext): Promise<ClassBotLinkRecord>;
  listClassLinks(classId: string | undefined, limit?: number): Promise<ClassBotLinkRecord[]>;
  revokeClassLink(id: string, actor: AuthContext): Promise<ClassBotLinkRecord>;
  resolveBotUsername(): Promise<{ username: string | null; source: 'stored' | 'detected' | 'none' }>;
  processLinkCode(chatId: string, code: string): Promise<{ handled: boolean; reply: string | null; buttons?: InlineButton[][] | null; keyboard?: string[][] | null }>;
  sendReportToStudentTeacher(studentId: string, text: string, actor: AuthContext): Promise<{ enqueued: number; className: string | null }>;
  sendReportToStudentFamily(studentId: string, text: string, actor: AuthContext): Promise<{ enqueued: number }>;
  handleBotUpdate(update: unknown): Promise<{ handled: boolean; reply: string | null; buttons?: InlineButton[][] | null; keyboard?: string[][] | null }>;
  handleScheduleCommand(chatId: string, scope: 'today' | 'week'): Promise<string>;
  replyToChat(chatId: string, text: string, buttons?: InlineButton[][] | null, keyboard?: string[][] | null): Promise<SendResult>;
  handleMyNextCommand(chatId: string): Promise<BotReply>;
  identifyAndReply(chatId: string, format: IdentityFormat, value: string): Promise<string>;
  handleBotCancel(chatId: string, appointmentId: string, confirm: boolean): Promise<BotReply>;
  handleFollowupsCommand(chatId: string): Promise<BotReply>;
  handleFollowupDone(chatId: string, followupId: string): Promise<BotReply>;
  handleAttendanceSummary(chatId: string): Promise<BotReply>;
  /** طرح C — آمار پایانی آموزش مجازی همکار */
  handleVirtualStatsCommand(chatId: string): Promise<BotReply>;
  /** فید خانواده (گام ۲) — «آخرین اخبار فرزند»؛ خروجی از سرویس فید تزریق‌شده */
  handleFamilyFeedNow(chatId: string): Promise<BotReply>;
  /** فید خانواده (گام ۲) — تزریق سرویس فید پس از ساخت (شکست چرخهٔ notify↔familyFeed) */
  setFamilyFeedLookup(fn: (chatId: string) => Promise<{ text: string | null }>): void;
  handleUnlinkCommand(chatId: string, phase: 'ask' | 'do' | 'no'): Promise<BotReply>;
  handleHelpCommand(chatId: string): Promise<string>;
  handleClassActivityCommand(chatId: string): Promise<BotReply>;
  handleContactCommand(): Promise<BotReply>;
  handleServicesCommand(): Promise<BotReply>;
  handleAuthGuideCommand(): Promise<BotReply>;
  handlePendingHomeworkCommand(chatId: string): Promise<BotReply>;
  handlePublicFilesCommand(chatId: string): Promise<BotReply>;
  handleActivitiesCommand(): Promise<BotReply>;
  handleParentFileGet(chatId: string, idx: number): Promise<BotReply>;
  notifyWaitlistSlotFreed(appointment: Appointment): Promise<void>;
  sendDailyDigest(nowDate?: Date): Promise<DigestSummary>;
  enqueueFollowupNudges(nowDate?: Date): Promise<number>;
  enqueueReassessmentNudges(nowDate?: Date): Promise<number>;
  enqueueOwnerAlert(text: string, dedupKey: string): Promise<number>;
  resolveOwner(chatId: string): Promise<{ kind: string; ref_id: string; role: string | null } | null>;
  notifyAppointmentCreated(appointment: Appointment): Promise<void>;
  notifyAppointmentMoved(appointment: Appointment, previous: { startAt: string; endAt: string }): Promise<void>;
  notifyAppointmentCancelled(appointment: Appointment): Promise<void>;
  notifyLifecycle(event: LifecycleEvent, appointment: Appointment, previous?: { startAt: string; endAt: string }): Promise<void>;
  sendTest(input: { channel: NotificationRecord['channel']; recipient: string; text?: string }, actor: AuthContext): Promise<SendResult>;
  isWebhookEnabled(): boolean;
  isWebhookSecretValid(secret: string | undefined): Promise<boolean>;
  notifyAttendanceMarked(appointmentId: string, studentId: string, status: string): Promise<void>;
  /** فید خانواده (گام ۲) — خبر فوری صدور گزارش برای ولیّ‌های متصل (تلاش‌خوب، بدون شکستن صدور) */
  notifyReportIssued(studentId: string, reportNo: string, snapshotId: string): Promise<void>;
  /** روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C) — یک پیام ادغامی به‌ازای هر گفتگوی خانواده؛ خروجی: تعداد گفتگوها */
  notifyDayDelivery(notice: DayDeliveryNotice): Promise<number>;
  enqueuePendingAttendanceNudges(): Promise<number>;
  notifyHomeworkGraded(input: { studentId: string; studentName: string; exerciseTitle: string; feedback: string; gradedByName: string | null }): Promise<void>;
  notifyTodoAssigned(todo: Todo): Promise<void>;
}

export function createNotifyAppService(deps: NotifyAppDeps): NotifyAppService {
  const { db, audit, logger, notify, appointments, students, followups } = deps;
  const log = logger.child('notifications');
  const now = deps.now ?? (() => new Date());
  const resolveUsernameFromBale = deps.botUsernameFetcher ?? fetchBaleBotUsername;

  const exbBot: ExerciseBankBot | null = deps.exerciseBank
    ? createExerciseBankBot({
        db,
        audit,
        logger,
        notify,
        settings: deps.settings,
        exerciseBank: deps.exerciseBank,
        publicBaseUrl: deps.publicBaseUrl ?? null,
        fileSender: deps.fileSender ?? null,
        now
      })
    : null;

  const subBot: ExerciseSubmissionBot | null =
    deps.exerciseBank && deps.mediaFetcher
      ? createExerciseSubmissionBot({
          db,
          audit,
          logger,
          notify,
          settings: deps.settings,
          exerciseBank: deps.exerciseBank,
          mediaFetcher: deps.mediaFetcher,
          now
        })
      : null;

  const clfBot = createCaseEventsBot({
    db,
    audit,
    logger,
    notify,
    caseEvents: deps.caseEvents ?? null,
    publicBaseUrlEnv: deps.publicBaseUrl ?? null,
    now
  });

  const awBot: AwarenessBot = createAwarenessBot({ publicBaseUrl: deps.publicBaseUrl ?? null });

  async function readPfState(chatId: string): Promise<{ pfl?: Array<{ e: string; f: string; t: string }> }> {
    const row = await db.queryOne<{ payload: string }>(
      `SELECT payload FROM bot_menu_state WHERE chat_id = ?`,
      [chatId]
    );
    if (!row) return {};
    try {
      const parsed = JSON.parse(row.payload);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  async function writePfState(chatId: string, state: { pfl?: Array<{ e: string; f: string; t: string }> }): Promise<void> {
    await db.execute(
      `INSERT INTO bot_menu_state (chat_id, payload, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(chat_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
      [chatId, JSON.stringify(state), now().toISOString()]
    );
  }

  if (deps.baleToken) {
    notify.registerChannel(createBaleChannel({ token: deps.baleToken }));
  }

  async function studentNamesMap(studentIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    for (const id of new Set(studentIds)) {
      const st = await students.getStudentById(id);
      if (st) map.set(id, `${st.firstName} ${st.lastName}`);
    }
    return map;
  }

  async function staffNamesMap(): Promise<Map<string, string>> {
    const rows = await listStaff(db, true);
    const map = new Map<string, string>();
    for (const r of rows) map.set(r.id, r.full_name);
    return map;
  }

  let botUsernameCache: string | null = null;
  async function botDeepLinkCache(): Promise<string | null> {
    if (botUsernameCache === null) {
      const stored = await deps.settings.getBotUsername().catch(() => '');
      botUsernameCache = stored || '';
    }
    return botUsernameCache ? `https://ble.ir/${botUsernameCache}` : null;
  }

  async function botDeepLink(code: string): Promise<string | null> {
    const base = await botDeepLinkCache();
    return base ? `${base}?start=${code}` : null;
  }

  const ctx: NotifyCtx = { deps, db, audit, log, notify, now, appointments, students, followups, exbBot, subBot, clfBot, awBot, readPfState, writePfState, studentNamesMap, staffNamesMap, botDeepLink, botDeepLinkCache, familyFeed: { lookup: null } };

  return {
    ...createBotLinksSection(ctx),
    ...createBotCommandsSection(ctx),
    ...createDigestSection(ctx),
    ...createNotificationSendersSection(ctx),
    ...createAlertSection(ctx),

    /* فید خانواده (گام ۲) — ترکیب سرویس فید پس از ساخت (شکست چرخهٔ notify↔familyFeed) */
    setFamilyFeedLookup(fn: (chatId: string) => Promise<{ text: string | null }>): void {
      ctx.familyFeed.lookup = fn;
    },

    /* روز تعطیلی حضوری (طرح C) — یک پیام به‌ازای هر گفتگو با فهرست ادغامی «فرزند — ساعت»؛
       dedup پایدار vd:conv|rev:<ymd>:<chat> یعنی اجرای دوبارهٔ همان روز پیام تکراری نمی‌سازد */
    async notifyDayDelivery(notice: DayDeliveryNotice): Promise<number> {
      const channel: 'bale' | 'internal' = notify.getChannel('bale') ? 'bale' : 'internal';
      const clinicName = await deps.settings.getClinicName();
      const studentIds = [...new Set(notice.appointments.flatMap((a) => a.studentIds))];
      if (studentIds.length === 0) return 0;
      const names = await studentNamesMap(studentIds);
      const chatRows: { chat_id: string; student_id: string }[] = [];
      for (const chunk of inParamChunks(studentIds)) {
        const ph = inPlaceholders(chunk.length);
        chatRows.push(...await db.query<{ chat_id: string; student_id: string }>(
          `SELECT chat_id, student_id FROM bot_links WHERE status = 'linked' AND chat_id IS NOT NULL AND student_id IN (${ph})
           UNION
           SELECT chat_id, student_id FROM notification_prefs WHERE channel = 'bale' AND chat_id IS NOT NULL AND student_id IN (${ph})`,
          [...chunk, ...chunk]
        ));
      }
      const chatsByStudent = new Map<string, Set<string>>();
      for (const r of chatRows) {
        const set = chatsByStudent.get(r.student_id) ?? new Set<string>();
        set.add(r.chat_id);
        chatsByStudent.set(r.student_id, set);
      }
      const linesByChat = new Map<string, string[]>();
      for (const appt of notice.appointments) {
        const timeLabel = faDigits(tehranTimeLabel(appt.startAt));
        for (const sid of appt.studentIds) {
          for (const chat of chatsByStudent.get(sid) ?? []) {
            const list = linesByChat.get(chat) ?? [];
            list.push(`${names.get(sid) ?? 'دانش‌آموز'} — ساعت ${timeLabel}`);
            linesByChat.set(chat, list);
          }
        }
      }
      if (linesByChat.size === 0) return 0;
      const template: NotificationTemplateId = notice.kind === 'converted' ? 'day_virtual' : 'day_virtual_revert';
      const kind: 'conv' | 'rev' = notice.kind === 'converted' ? 'conv' : 'rev';
      const outcomes = await notify.enqueueMany(
        [...linesByChat.entries()].map(([chat, lines]) => ({
          channel,
          template,
          recipient: chat,
          studentId: null,
          staffId: null,
          payload: {
            studentNames: [...new Set(lines)].sort().join('\n'),
            dateLabel: jalaliFullLabel(notice.dateYmd),
            clinicName
          },
          dedupKey: dayDeliveryDedupKey(kind, notice.dateYmd, chat)
        }))
      );
      const enqueued = outcomes.filter((o: { duplicate: boolean }) => !o.duplicate).length;
      if (enqueued > 0) await notify.dispatchPending(50);
      log.info('day_delivery.notified', { kind: notice.kind, dateYmd: notice.dateYmd, chats: enqueued });
      return enqueued;
    },

    async listNotifications(filters: NotifyListFilters): Promise<NotificationRecord[]> {
      return notify.list(filters);
    },

    async outbox(): Promise<OutboxSummary> {
      const [pending, failed, counts] = await Promise.all([
        notify.list({ status: 'pending', limit: 100 }),
        notify.list({ status: 'failed', limit: 100 }),
        notify.stats()
      ]);
      return {
        drafts: pending.filter((n) => n.sendAt !== null),
        ready: pending.filter((n) => n.sendAt === null),
        failed,
        counts
      };
    },

    async releaseAndDispatch(id: string, actor: AuthContext): Promise<NotificationRecord | null> {
      const released = await notify.release(id);
      await audit.log({
        actorId: actor.staffId,
        action: 'notification.release',
        resourceType: 'notification',
        resourceId: id,
        changes: { released: { from: null, to: released } }
      });
      await notify.dispatchPending(50);
      return notify.getById(id);
    },

    async retryFailed(actor: AuthContext): Promise<number> {
      const count = await notify.retryFailed(100);
      await audit.log({
        actorId: actor.staffId,
        action: 'notification.retry_failed',
        resourceType: 'notification',
        resourceId: 'outbox',
        changes: { requeued: { from: null, to: count } }
      });
      await notify.dispatchPending(100);
      return count;
    },

    async stats(): Promise<Record<NotificationStatus, number>> {
      return notify.stats();
    },

    async dispatchPending(limit = 50): Promise<DispatchSummary> {
      return notify.dispatchPending(limit);
    },

    async hasPendingWork(nowDate = now(), horizonHours = REMINDER_HORIZON_HOURS): Promise<boolean> {
      const nowIso = nowDate.toISOString();
      const horizonTo = addMinutes(nowIso, horizonHours * 60);
      // پنجرهٔ نادج حضور: همان هفتهٔ اخیر تهران که enqueuePendingAttendanceNudges می‌گردد
      const today = tehranTodayYmd(nowDate);
      const weekAgo = addDaysYmd(today, -7);
      const nudge = tehranRange(weekAgo, today);
      return notify.hasPendingWork({ nowIso, horizonTo, nudgeFrom: nudge.start, nudgeTo: nudge.end });
    },

    async enqueueUpcomingReminders(nowDate = now(), horizonHours = REMINDER_HORIZON_HOURS): Promise<ReminderEnqueueSummary> {
      const nowIso = nowDate.toISOString();
      const horizonTo = addMinutes(nowIso, horizonHours * 60);

      const [settingsFlags, clinicName] = await Promise.all([
        deps.settings.getNotifyFlags(),
        deps.settings.getClinicName()
      ]);

      const upcoming = await appointments.list({ from: nowIso, to: horizonTo });

      const studentIds = [...new Set(upcoming.flatMap((a) => a.students.map((s) => s.studentId)))];
      const prefsRows = studentIds.length > 0
        ? await db.query<PrefsRow>(...spreadStmt(selectPrefsMany(studentIds)))
        : [];
      const prefsByStudent = new Map<string, NotificationPrefs>();
      for (const row of prefsRows) {
        const prefs = rowToPrefs(row);
        prefsByStudent.set(prefs.studentId, prefs);
      }

      const [studentNames, staffNames] = await Promise.all([
        studentNamesMap(studentIds),
        staffNamesMap()
      ]);

      const plan = planReminders({
        appointments: upcoming,
        prefsByStudent,
        studentNames,
        staffNames,
        nowIso,
        horizonHours,
        defaultHoursBefore: settingsFlags.defaultReminderHours,
        clinicName
      });

      // یک درج دسته‌ای به‌جای حلقهٔ N enqueue جدا — enqueueMany چک dedup را با یک SELECT
      // و درج‌ها را با یک INSERT چندردیفی انجام می‌دهد (حذف N+1 نوشتن).
      const outcomes = await notify.enqueueMany(
        plan.plans.map((p) => ({
          channel: p.channel,
          template: 'appointment_reminder' as const,
          payload: p.payload,
          recipient: p.recipient,
          studentId: p.studentId,
          appointmentId: p.appointmentId,
          staffId: p.staffId,
          dedupKey: p.dedupKey,
          sendAt: p.sendAt
        }))
      );
      let enqueued = 0;
      let duplicates = 0;
      for (const outcome of outcomes) {
        if (outcome.duplicate) duplicates += 1;
        else enqueued += 1;
      }

      const summary = buildEnqueueSummary(plan, enqueued, duplicates, nowIso, horizonTo);
      log.info('reminders.enqueued', { ...summary });

      await audit.log({
        actorId: 'system',
        action: 'notification.reminders.enqueue',
        resourceType: 'notification',
        resourceId: 'bulk',
        changes: {
          enqueued: { from: null, to: enqueued },
          duplicates: { from: null, to: duplicates },
          considered: { from: null, to: summary.considered }
        }
      });

      return summary;
    },

    async resolveBotUsername(): Promise<{ username: string | null; source: 'stored' | 'detected' | 'none' }> {
      const stored = await deps.settings.getBotUsername();
      if (stored) return { username: stored, source: 'stored' };
      if (!deps.baleToken) return { username: null, source: 'none' };
      const detected = await resolveUsernameFromBale(deps.baleToken);
      if (!detected) return { username: null, source: 'none' };
      await deps.settings.setBotUsername(detected, BOT_ACTOR);
      await audit.log({
        actorId: 'bale-bot',
        action: 'settings.bot_username.detect',
        resourceType: 'settings',
        resourceId: 'bot_username',
        changes: { bot_username: { from: null, to: detected } }
      });
      log.info('bot_username.detected', { username: detected });
      return { username: detected, source: 'detected' };
    },

    async replyToChat(chatId: string, text: string, buttons?: InlineButton[][] | null, keyboard?: string[][] | null): Promise<SendResult> {
      const channel = notify.getChannel('bale');
      if (!channel) {
        return { ok: false, error: 'CHANNEL_UNAVAILABLE' };
      }
      return channel.send({ to: chatId, text, buttons: buttons ?? undefined, keyboard: keyboard ?? undefined });
    },

    isWebhookEnabled(): boolean {
      return Boolean(deps.webhookSecret);
    },

    async isWebhookSecretValid(secret: string | undefined): Promise<boolean> {
      if (!deps.webhookSecret || !secret) return false;
      return timingSafeEqualStr(secret, deps.webhookSecret);
    }

  };
}

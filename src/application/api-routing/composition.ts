import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import { CASE_EVENT_FILL_EXPIRY_HOURS, faDigits } from '@core/shared';
import { createInternalChannel, createNotifyService } from '@core/notify';
import type { NotifyService } from '@core/notify';
import { createR2ObjectStore, createChunkedD1ObjectStore } from '@core/storage';
import type { ObjectStore, R2LikeBucket } from '@core/storage';
import { createBaleMediaFetcher } from '@core/notify';
import type { MediaFetcher } from '@core/notify';

import { createConflictEngine } from '@domain/conflict-engine';
import type { ConflictEngine } from '@domain/conflict-engine';
import { createAppointmentService } from '@domain/appointment-core';
import type { AppointmentService } from '@domain/appointment-core';
import { createAssessmentBlockService } from '@domain/assessment-blocks';
import type { AssessmentBlockService } from '@domain/assessment-blocks';
import { createAttendanceService } from '@domain/attendance';
import type { AttendanceService } from '@domain/attendance';
import { createStaffAttendanceService } from '@domain/attendance';
import type { StaffAttendanceService } from '@domain/attendance';
import { createWorkingDayService } from '@domain/working-day';
import type { WorkingDayService } from '@domain/working-day';
import { createStudentProfileService } from '@domain/student-profile';
import type { StudentProfileService } from '@domain/student-profile';
import { createStudentTimelineService } from '@app/student-timeline';
import type { StudentTimelineService } from '@app/student-timeline';
import { createReportExportService } from '@app/report-export';
import { createFamilyFeedService } from '@app/family-feed/service';
import type { FamilyFeedService } from '@app/family-feed/service';
import { SESSION_ARCADE_GAMES } from '@domain/games/types';
import { createSpecialNeedsService } from '@app/special-needs';
import type { SpecialNeedsService } from '@app/special-needs';
import { createWaitlistService } from '@domain/waitlist';
import type { WaitlistService } from '@domain/waitlist';
import { createFormBuilderService } from '@domain/form-builder';
import type { FormBuilderService } from '@domain/form-builder';
import { createFollowUpsService } from '@domain/followups';
import type { FollowUpsService } from '@domain/followups';
import { createTodosService } from '@domain/todos';
import type { TodosService } from '@domain/todos';
import { createExerciseBankService, sendBaleDocument } from '@domain/exercise-bank';
import type { ExerciseBankService, ExerciseFileSender } from '@domain/exercise-bank';
import { createDocumentRequestService } from '@domain/document-requests';
import type { DocumentRequestService } from '@domain/document-requests';
import { createCaseEventsService } from '@domain/case-events';
import type { CaseEventsService } from '@domain/case-events';
import { createGamesService } from '@domain/games';
import type { GamesService } from '@domain/games';
import { createClinicalEngineService } from '@domain/clinical-engine';
import type { ClinicalEngineService } from '@domain/clinical-engine';
import { createOtEngineService } from '@domain/ot-engine';
import type { OtEngineService } from '@domain/ot-engine';
import { createTagService } from '@domain/tags';
import type { TagService } from '@domain/tags';
import { createScreeningService } from '@domain/screening';
import type { ScreeningService } from '@domain/screening';
import { createAnnouncementService } from '@domain/announcements';
import type { AnnouncementService } from '@domain/announcements';
import { createKnowledgeService } from '@domain/knowledge';
import type { KnowledgeService } from '@domain/knowledge';
import { createClearbookService } from '@domain/clearbook';
import type { ClearbookService } from '@domain/clearbook';
import { createDocsService } from '@domain/docs';
import type { DocsService } from '@domain/docs';
import { createCenterKpiService } from '@domain/center-kpi';
import type { CenterKpiService } from '@domain/center-kpi';
import { createNetworkContentService } from '@domain/network-content';
import type { NetworkContentService } from '@domain/network-content';
import { createBugReportService } from '@domain/bug-reports';
import type { BugReportService } from '@domain/bug-reports';
import { createClientErrorsService } from '@app/client-errors';
import type { ClientErrorsService } from '@app/client-errors';
import { createHealthService } from '@app/health';
import type { HealthService } from '@app/health';
import { createGrowthService } from '@app/growth';
import type { GrowthService } from '@app/growth';
import { createContentScoreService } from '@domain/content-score';
import type { ContentScoreService } from '@domain/content-score';
import { fetchCpContentFile } from '@app/cp-content/sync';
import { createFinanceService } from '@domain/finance';
import type { FinanceService } from '@domain/finance';
import { createStaffService } from '@domain/staff';
import type { StaffService } from '@domain/staff';
import { createWorkingHoursService } from '@domain/working-hours';
import type { WorkingHoursService } from '@domain/working-hours';
import { createDashboardService } from '@app/dashboard';
import type { DashboardService } from '@app/dashboard';
import { createDashboardKpiService } from '../dashboard/kpi-source';
import type { DashboardKpiService } from '../dashboard/kpi-source';
import { createNotifyAppService } from '@app/notify';
import { enqueueToMany } from '@app/notify/enqueue-to-many';
import type { NotifyAppService } from '@app/notify';
import { createSettingsService } from '@app/settings';
import type { SettingsService } from '@app/settings';
import { createBackupService } from '@app/backup';
import type { BackupService, BackupDocumentSender } from '@app/backup';
import { createKeysService } from '@app/keys';
import type { KeysService } from '@app/keys';
import { createSearchService } from '@app/search';
import type { SearchService } from '@app/search';
import { createReportService } from '@app/reports';
import type { ReportService } from '@app/reports';
import { createRumService } from '@app/rum';
import type { RumService } from '@app/rum';

export interface AppDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  teamDomain: string;
  baleToken?: string | null;
  webhookSecret?: string | null;
  clinicName?: string;
  mediaFetcher?: MediaFetcher | null;
  exerciseBucket?: unknown;
  downloadSecret?: string | null;
  publicBaseUrl?: string | null;
  backupDocumentSender?: BackupDocumentSender | null;
  exerciseFileSender?: ExerciseFileSender | null;
  cpSyncUrl?: string | null;
  cpNodeCode?: string | null;
  cpNodeKey?: string | null;
  envName?: string | null;
  clientErrorsMax?: number | string | null;
  gamesHealthUrl?: string | null;
}

export interface Services {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  conflictEngine: ConflictEngine;
  appointments: AppointmentService;
  attendance: AttendanceService;
  staffAttendance: StaffAttendanceService;
  workingDay: WorkingDayService;
  studentProfile: StudentProfileService;
  studentTimeline: StudentTimelineService;
  specialNeeds: SpecialNeedsService;
  staff: StaffService;
  workingHours: WorkingHoursService;
  settings: SettingsService;
  keys: KeysService;
  tags: TagService;
  screening: ScreeningService;
  search: SearchService;
  notify: NotifyAppService;
  announcements: AnnouncementService;
  knowledge: KnowledgeService;
  clearbook: ClearbookService;
  docs: DocsService;
  finance: FinanceService;
  reports: ReportService;
  waitlist: WaitlistService;
  followups: FollowUpsService;
  todos: TodosService;
  exerciseBank: ExerciseBankService;
  documentRequests: DocumentRequestService;
  caseEvents: CaseEventsService;
  clinicalEngine: ClinicalEngineService;
  reportExport: ReturnType<typeof createReportExportService>;
  familyFeed: FamilyFeedService;
  otEngine: OtEngineService;
  games: GamesService;
  backup: BackupService;
  rum: RumService;
  centerKpi: CenterKpiService;
  networkContent: NetworkContentService;
  bugReports: BugReportService;
  clientErrors: ClientErrorsService;
  health: HealthService;
  growth: GrowthService;
  contentScore: ContentScoreService;
  dashboard: DashboardService;
  assessmentBlocks: AssessmentBlockService;
  formBuilder: FormBuilderService;
  dashboardKpi: DashboardKpiService;
}

export function createServices(deps: AppDeps): Services {
  const { db, audit, logger } = deps;

  const conflictEngine = createConflictEngine({ db });

  const appointments = createAppointmentService({ db, audit, logger });
  appointments.setConflictEngine(conflictEngine);

  const attendance = createAttendanceService({ db, audit, logger });
  const staffAttendance = createStaffAttendanceService({ db, audit, logger });
  const workingDay = createWorkingDayService({ db, audit, logger, staffAttendance });
  const studentProfile = createStudentProfileService({ db, audit, logger });

  const studentTimeline = createStudentTimelineService(db);

  const specialNeeds = createSpecialNeedsService({ db });

  const followups = createFollowUpsService({ db, audit, logger });

  const todos = createTodosService({ db, audit, logger });

  const exerciseStorage: ObjectStore = deps.exerciseBucket
    ? createR2ObjectStore(deps.exerciseBucket as R2LikeBucket)
    : createChunkedD1ObjectStore(db);
  const exerciseFileSender: ExerciseFileSender | null =
    deps.exerciseFileSender !== undefined
      ? deps.exerciseFileSender
      : deps.baleToken
        ? async (chatId, file) => {
            const result = await sendBaleDocument({
              token: deps.baleToken as string,
              chatId,
              filename: file.filename,
              bytes: file.bytes,
              mime: file.mime,
              caption: file.caption ?? undefined
            });
            if (!result.ok) logger.warn('exercise.file.send_failed', { chatId, error: result.error });
            return result.ok;
          }
        : null;
  const exerciseBank = createExerciseBankService({
    db,
    audit,
    logger,
    storage: exerciseStorage,
    downloadSecret: deps.downloadSecret ?? deps.webhookSecret ?? (crypto.randomUUID() + crypto.randomUUID()),
    publicBaseUrl: deps.publicBaseUrl ?? null,
    fileSender: exerciseFileSender
  });


  const caseEvents = createCaseEventsService({
    db,
    audit,
    logger,
    fillExpiryHours: CASE_EVENT_FILL_EXPIRY_HOURS,
    followups,
    publicBaseUrl: deps.publicBaseUrl ?? null,
    studentNameOf: async (studentId) => {
      const row = await db.queryOne<{ name: string }>(
        `SELECT first_name || ' ' || last_name AS name FROM students WHERE id = ?`,
        [studentId]
      );
      return row?.name ?? null;
    }
  });

  const waitlist = createWaitlistService({
    db,
    audit,
    logger,
    appointments,
    students: studentProfile,
    followups
  });

  const tags = createTagService({ db, audit, logger });
  const search = createSearchService({ db, logger });

  const screening = createScreeningService({ db, audit, logger });

  const staff = createStaffService({ db, audit, logger });
  const workingHours = createWorkingHoursService({ db, audit, logger });

  const settings = createSettingsService({
    db,
    audit,
    logger,
    workingHours,
    envClinicName: deps.clinicName,
    baleConfigured: Boolean(deps.baleToken),
    webhookEnabled: Boolean(deps.webhookSecret)
  });

  const keys = createKeysService({ db, audit, logger });

  const notifyCore: NotifyService = createNotifyService({ db, logger });
  notifyCore.registerChannel(createInternalChannel(logger));

  const docMediaFetcher: MediaFetcher | null =
    deps.mediaFetcher !== undefined
      ? deps.mediaFetcher
      : deps.baleToken
        ? createBaleMediaFetcher({ token: deps.baleToken })
        : null;
  const documentRequests = createDocumentRequestService({
    db,
    audit,
    logger,
    storage: exerciseStorage,
    mediaFetcher: docMediaFetcher,
    notify: notifyCore,
    getClinicName: () => settings.getClinicName(),
    enqueueMany: (inputs) => notifyCore.enqueueMany(inputs),
    flushPending: (limit?: number) => notifyCore.dispatchPending(limit)
  });

  const notify = createNotifyAppService({
    db,
    audit,
    logger,
    notify: notifyCore,
    appointments,
    students: studentProfile,
    followups,
    settings,
    baleToken: deps.baleToken ?? null,
    webhookSecret: deps.webhookSecret ?? null,
    clinicName: deps.clinicName,
    exerciseBank,
    documentRequests,
    publicBaseUrl: deps.publicBaseUrl ?? null,
    fileSender: exerciseFileSender,
    caseEvents,
    mediaFetcher:
      deps.mediaFetcher !== undefined
        ? deps.mediaFetcher
        : deps.baleToken
          ? createBaleMediaFetcher({ token: deps.baleToken })
          : null
  });

  appointments.setLifecycleObserver({
    onCreated: (a) => notify.notifyAppointmentCreated(a),
    onMoved: (a, prev) => notify.notifyAppointmentMoved(a, prev),
    onCancelled: (a) => notify.notifyAppointmentCancelled(a).then(() => notify.notifyWaitlistSlotFreed(a))
  });

  /* روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C) — اعلان خودکار خانواده‌ها پس از تبدیل گروهی روز؛
     تزریق پس از ساخت (شکست چرخهٔ appointment↔notify) و شکست اعلان هرگز تبدیل را نمی‌شکند */
  appointments.setDayDeliveryNotifier((notice) => notify.notifyDayDelivery(notice));

  attendance.setObserver({
    onMarked: async (apptId, studentId, status) => {
      await notify.notifyAttendanceMarked(apptId, studentId, status);
      await waitlist.onAttendanceMarked(apptId, studentId, status);
    }
  });

  todos.setNotifier((todo) => notify.notifyTodoAssigned(todo));

  exerciseBank.setGradeObserver(async (record) => {
    await notify.notifyHomeworkGraded({
      studentId: record.studentId,
      studentName: record.studentName,
      exerciseTitle: record.exerciseTitle,
      feedback: record.feedback ?? '',
      gradedByName: record.gradedByName
    });
  });

  caseEvents.setSendObserver(async (input) => {
    const channel: 'bale' | 'internal' = notifyCore.getChannel('bale') ? 'bale' : 'internal';
    const clinicName = await settings.getClinicName();
    return enqueueToMany(notifyCore, {
      channel,
      template: input.template,
      chats: input.chats,
      payloadFor: (chat) => ({ ...input.vars, clinicName }),
      dedupKeyFor: (chat) => `${input.dedupBase}:${chat}`,
      studentId: input.studentId
    });
  });

  caseEvents.setFillObserver(async (input) => {
    try {
      if (!input.staffId) return;
      const linkRows = await db.query<{ chat_id: string }>(
        `SELECT chat_id FROM staff_bot_links WHERE staff_id = ? AND status = 'linked' AND chat_id IS NOT NULL`,
        [input.staffId]
      );
      const chats = linkRows.map((r) => r.chat_id).filter(Boolean);
      if (!chats.length) return;
      const student = await studentProfile.getStudentById(input.studentId);
      const studentName = student ? `${student.firstName} ${student.lastName}` : null;
      const channel: 'bale' | 'internal' = notifyCore.getChannel('bale') ? 'bale' : 'internal';
      const clinicName = await settings.getClinicName();
      await enqueueToMany(notifyCore, {
        channel,
        template: 'bot_checklist_result',
        chats,
        payloadFor: (chat) => ({
          studentName: studentName ?? undefined,
          formTitle: input.teacherName ? `${input.formTitle} (پاسخ معلم: ${input.teacherName})` : input.formTitle,
          score: input.score != null ? faDigits(String(input.score)) : undefined,
          band: input.band ?? undefined,
          clinicName
        }),
        dedupKeyFor: (chat) => `ce-result:${input.eventId}:${chat}`,
        studentId: input.studentId
      });
    } catch (err) {
      logger.warn('case-events.fill_observer_failed', { err: err instanceof Error ? err.message : String(err) });
    }
  });

  exerciseBank.setSendObserver(async (input) => {
    const channel: 'bale' | 'internal' = notifyCore.getChannel('bale') ? 'bale' : 'internal';
    const clinicName = await settings.getClinicName();
    return enqueueToMany(notifyCore, {
      channel,
      template: input.template,
      chats: input.chats,
      payloadFor: (chat) => ({ ...input.vars, clinicName }),
      dedupKeyFor: (chat) => `${input.dedupBase}:${chat}`,
      studentId: input.studentId
    });
  });

  const reports = createReportService({ db, logger });


  const announcements = createAnnouncementService({
    db,
    audit,
    logger,
    notify: notifyCore,
    baleEnabled: Boolean(deps.baleToken),
    clinicName: deps.clinicName
  });

  const knowledge = createKnowledgeService({ db, audit, logger, storage: exerciseStorage });

  const clearbook = createClearbookService({ db, audit, logger, storage: exerciseStorage });

  const docs = createDocsService({ db, audit, logger, storage: exerciseStorage });
  const finance = createFinanceService({ db, audit, logger, storage: exerciseStorage });

  const otEngine = createOtEngineService({ db, audit, logger });
  const clinicalEngine = createClinicalEngineService({
    db, audit, logger,
    publicBaseUrl: deps.publicBaseUrl ?? null,
    exerciseIdsExist: (ids) => exerciseBank.idsExist(ids),
    formulationOt: {
      gatesOf: (studentId, actor) => otEngine.getGates(studentId, actor),
      otProfileOf: (studentId, actor) => otEngine.getOtProfile(studentId, actor)
    }
  });

  caseEvents.setMonitorFocusProvider((studentId, actor) => clinicalEngine.homeMonitorFocusOf(studentId, actor));

  const games = createGamesService({
    db, audit, logger,
    publicBaseUrl: deps.publicBaseUrl ?? null,
    injectPathProbe: (pathId, input, actor) => clinicalEngine.addPathProbe(pathId, input, actor)
  });

  /* موج D-4 «ارسال بازی به دانش‌آموز» — خط اعلان بازی‌ها عین بانک تمرین/رویداد پرونده: ردیف notifications
     با dedupKey «پایه:چت» و dispatchPending پس از ثبت؛ کانال بله اگر متصل است وگرنه داخلی (تایم‌لاین). */
  games.setNotifyObserver(async (input) => {
    const channel: 'bale' | 'internal' = notifyCore.getChannel('bale') ? 'bale' : 'internal';
    const clinicName = await settings.getClinicName();
    return enqueueToMany(notifyCore, {
      channel,
      template: input.template,
      chats: input.chats,
      payloadFor: (chat) => ({ ...input.vars, clinicName }),
      dedupKeyFor: (chat) => `${input.dedupBase}:${chat}`,
      studentId: input.studentId
    });
  });

  /* فید خانواده (گام ۲) — سرویس خوانندهٔ قرارداد pure؛ ارسال از کانال اعلان موجود با dedup پایدار */
  const familyFeed = createFamilyFeedService({
    db,
    notify: notifyCore,
    settings,
    logger,
    gameTitleOf: async (slug) => SESSION_ARCADE_GAMES.find((g) => g.slug === slug)?.titleFa ?? null
  });
  /* فرمان «آخرین اخبار فرزند» بات از همین سرویس خوانده می‌شود — یک منبع حقیقت با خلاصهٔ روزانه */
  notify.setFamilyFeedLookup((chatId) => familyFeed.feedNowForChat(chatId));

  const reportExport = createReportExportService({
    db, audit,
    buildReport: (pathId, actor) => clinicalEngine.getPathwayReport(pathId, { from: null, to: null }, actor),
    onSnapshotCreated: (rec) => notify.notifyReportIssued(rec.studentId, rec.reportNo, rec.id)
  });

  const backup = createBackupService({ db, audit, logger, baleToken: deps.baleToken ?? null, sender: deps.backupDocumentSender ?? null });

  const rum = createRumService({ db, logger });

  const clientErrors = createClientErrorsService({ db, logger });

  const health = createHealthService({
    db,
    cpConfigured: Boolean(deps.cpSyncUrl && deps.cpNodeCode && deps.cpNodeKey),
    envName: deps.envName ?? null,
    clientErrorsMax: deps.clientErrorsMax ?? null,
    gamesHealthUrl: deps.gamesHealthUrl ?? null
  });

  const growth = createGrowthService({ db, logger });

  const centerKpi = createCenterKpiService({ db });
  const networkContent = createNetworkContentService({
    db,
    audit,
    fetchCpFile: deps.cpSyncUrl
      ? (itemId) => {
          let origin: string | null = null;
          try { origin = new URL(deps.cpSyncUrl as string).origin; } catch { origin = null; }
          return fetchCpContentFile({
            config: { cpOrigin: origin, cpNodeCode: deps.cpNodeCode ?? null, cpNodeKey: deps.cpNodeKey ?? null, cpSyncStaffId: null },
            networkItemId: itemId
          }).catch(() => null);
        }
      : undefined
  });

  const contentScore = createContentScoreService(db, audit);

  const bugReports = createBugReportService(db, audit);

  const dashboard = createDashboardService({
    appointments,
    attendance,
    conflicts: conflictEngine,
    students: studentProfile,
    db,
    screening,
    settings
  });

  const assessmentBlocks = createAssessmentBlockService({ db, audit, logger });

  const formBuilder = createFormBuilderService({ db, audit, logger });

  const dashboardKpi = createDashboardKpiService({
    dashboard,
    knowledge,
    announcements,
    waitlist,
    appointments,
    followups
  });

  return { db, audit, logger, conflictEngine, appointments, attendance, staffAttendance, workingDay, studentProfile, studentTimeline, specialNeeds, staff, workingHours, settings, keys, tags, screening, search, notify, announcements, knowledge, clearbook, docs, finance, reports, waitlist, followups, todos, exerciseBank, documentRequests, caseEvents, clinicalEngine, reportExport, familyFeed, otEngine, games, backup, rum, centerKpi, networkContent, bugReports, clientErrors, health, growth, contentScore, dashboard, assessmentBlocks, formBuilder, dashboardKpi };
}

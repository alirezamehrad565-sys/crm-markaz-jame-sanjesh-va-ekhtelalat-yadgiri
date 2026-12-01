import { APP_VERSION } from '@core/version';
import { getAuthContext } from '@core/auth';
import { ConflictCheckSchema, FEATURES } from '@core/shared';
import type { AppHono } from '@core/shared';
import { registerRoutes as appointmentRoutes } from '@domain/appointment-core';
import { registerAssessmentBlockRoutes } from '@domain/assessment-blocks';
import { registerRoutes as attendanceRoutes, registerStaffAttendanceRoutes as staffAttendanceRoutes } from '@domain/attendance';
import { registerWorkingDayRoutes } from '@domain/working-day';
import { registerRoutes as studentProfileRoutes } from '@domain/student-profile';
import { registerStudentTimelineRoutes } from '@app/student-timeline';
import { registerReportExportRoutes } from '@app/report-export';
import { registerSpecialNeedsRoutes } from '@app/special-needs';
import { registerWaitlistRoutes } from '@domain/waitlist';
import { registerFormBuilderRoutes } from '@domain/form-builder';
import { registerFollowUpRoutes } from '@domain/followups';
import { registerTodoRoutes } from '@domain/todos';
import { registerExerciseBankRoutes } from '@domain/exercise-bank';
import { registerRoutes as documentRequestRoutes } from '@domain/document-requests';
import { registerCaseEventsRoutes, registerCaseEventPublicRoutes } from '@domain/case-events';
import { registerGamesRoutes, registerGamesPublicRoutes } from '@domain/games';
import { registerClinicalEngineRoutes } from '@domain/clinical-engine';
import { registerOtEngineRoutes } from '@domain/ot-engine';
import { registerRoutes as tagRoutes } from '@domain/tags';
import { registerScreeningRoutes } from '@domain/screening';
import { registerAnnouncementRoutes } from '@domain/announcements';
import { registerKnowledgeRoutes } from '@domain/knowledge';
import { registerClearbookRoutes } from '@domain/clearbook';
import { registerDocsRoutes } from '@domain/docs';
import { registerCenterKpiRoutes } from '@domain/center-kpi';
import { registerNetworkContentRoutes } from '@domain/network-content';
import { registerBugReportRoutes } from '@domain/bug-reports';
import { registerContentScoreRoutes } from '@domain/content-score';
import { registerFinanceRoutes } from '@domain/finance';
import { registerRoutes as staffRoutes } from '@domain/staff';
import { registerRoutes as workingHoursRoutes } from '@domain/working-hours';
import { registerClientErrorsRoutes } from '@app/client-errors';
import { registerHealthRoutes } from '@app/health';
import { registerSystemRoutes, registerSystemPublicRoutes } from '@app/system';
import { registerEngineCapabilitiesRoutes } from '@app/engine-capabilities';
import { registerGrowthRoutes } from '@app/growth';
import { registerImportRoutes } from '@app/excel-import';
import { registerRoutes as dashboardRoutes } from '@app/dashboard';
import { registerRoutes as notifyRoutes } from '@app/notify';
import { registerAuthRoutes, registerLogoutRoute } from '@app/auth';
import { registerSetupStatusRoutes, registerSetupCompleteRoutes } from '@app/setup/routes';
import { registerSettingsRoutes } from '@app/settings';
import { registerBackupRoutes } from '@app/backup';
import { registerRumRoutes } from '@app/rum';
import { registerKeysRoutes } from '@app/keys';
import { registerSearchRoutes } from '@app/search';
import { registerRoutes as reportRoutes } from '@app/reports';
import { registerSessionNoteRoutes } from '@app/session-notes';
import { createNodeSyncApp, registerCentralQuotaRoutes, registerCentralNodesMapRoutes } from '@sync/node-sync/app';
import { registerInternalSyncRoutes } from '@sync/internal-sync';
import { registerNodeSyncStatusRoute } from '@sync/node-sync-runner/status';
import { createInstanceSyncApp } from '../../application/instance-sync/index';
import { registerDesktopRoutes } from '@app/instance-sync/desktop-routes';
import type { AppDeps, Services } from './composition';

function registerPublicInlineRoutes(app: AppHono, services: Services): void {
  app.get('/health', async (c) => {
    let dbOk = true;
    try {
      await services.db.queryOne('SELECT 1 AS ok');
    } catch {
      dbOk = false;
    }
    return c.json(
      {
        ok: dbOk,
        version: APP_VERSION,
        server_ts: new Date().toISOString()
      },
      dbOk ? 200 : 503,
      { 'Cache-Control': 'no-store' }
    );
  });

  app.get('/public/announcements', async (c) => {
    const items = await services.announcements.listPublic();
    return c.json({ data: items }, 200);
  });

  app.get('/public/exercise-files/:id', async (c) => {
    const file = await services.exerciseBank.getPublicFile(c.req.param('id'), c.req.query('token') ?? '');
    if (!file) {
      return c.json({ error: { code: 'NOT_FOUND', message: 'فایل یافت نشد یا پیوند منقضی شده است' } }, 404);
    }
    const asciiFallback = file.filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const mime = file.mime === 'text/html' ? 'text/html; charset=utf-8' : file.mime;
    return new Response(file.bytes as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        'Content-Security-Policy': 'sandbox allow-scripts allow-popups'
      }
    });
  });
}

function registerPublicModules(app: AppHono, services: Services): void {
  registerGamesPublicRoutes(app, services.games);

  registerAuthRoutes(app, { audit: services.audit, logger: services.logger });

  registerSetupStatusRoutes(app, { logger: services.logger });

  registerSystemPublicRoutes(app, { db: services.db });

  registerEngineCapabilitiesRoutes(app);

  app.route('/node', createNodeSyncApp({ db: services.db, audit: services.audit, logger: services.logger }));

  app.route('/api/instance-sync', createInstanceSyncApp({ db: services.db, logger: services.logger }));
}

export function registerPublicRoutes(app: AppHono, services: Services, deps: AppDeps): void {
  registerPublicInlineRoutes(app, services);
  registerPublicModules(app, services);
}

function registerPostGateSystemRoutes(app: AppHono, services: Services, deps: AppDeps): void {
  registerLogoutRoute(app, { audit: services.audit, logger: services.logger });

  registerSetupCompleteRoutes(app, { db: services.db, audit: services.audit, logger: services.logger });

  registerInternalSyncRoutes(app, { db: services.db, logger: services.logger });

  registerNodeSyncStatusRoute(app, { db: services.db, logger: services.logger });

  registerDesktopRoutes(app, {
    db: services.db,
    audit: services.audit,
    logger: services.logger,
    backup: services.backup
  });

  registerCentralQuotaRoutes(app, { db: services.db });

  registerCentralNodesMapRoutes(app, { db: services.db });

  app.get('/api/me', (c) => {
    const { sessionId: _omit, ...me } = c.get('authContext');
    return c.json({ data: me }, 200);
  });
}

function registerClinicalDomainRoutes(app: AppHono, services: Services, deps: AppDeps): void {
  appointmentRoutes(app, services.appointments);
  registerAssessmentBlockRoutes(app, services.assessmentBlocks);
  attendanceRoutes(app, services.attendance);
  staffAttendanceRoutes(app, services.staffAttendance);
  registerWorkingDayRoutes(app, services.workingDay);
  studentProfileRoutes(app, services.studentProfile);
  registerStudentTimelineRoutes(app, services.studentTimeline);
  registerSpecialNeedsRoutes(app, services.specialNeeds);

  registerWaitlistRoutes(app, services.waitlist, { publicBaseUrl: deps.publicBaseUrl ?? null });

  registerFormBuilderRoutes(app, services.formBuilder);

  registerFollowUpRoutes(app, services.followups);

  registerTodoRoutes(app, services.todos);

  registerExerciseBankRoutes(app, services.exerciseBank);


  documentRequestRoutes(app, services.documentRequests);

  registerCaseEventsRoutes(app, services.caseEvents);

  registerClinicalEngineRoutes(app, services.clinicalEngine);

  registerReportExportRoutes(app, services.reportExport);

  registerGamesRoutes(app, services.games);

  registerOtEngineRoutes(app, services.otEngine);
  registerCaseEventPublicRoutes(app, services.caseEvents, {
    studentNameOf: async (id) => {
      const st = await services.studentProfile.getStudentById(id);
      return st ? `${st.firstName} ${st.lastName}` : null;
    }
  });
}

function registerContentDomainRoutes(app: AppHono, services: Services, deps: AppDeps): void {
  tagRoutes(app, services.tags);
  registerSearchRoutes(app, services.search);

  registerScreeningRoutes(app, services.screening);

  registerAnnouncementRoutes(app, services.announcements);

  registerKnowledgeRoutes(app, services.knowledge);

  registerClearbookRoutes(app, services.clearbook);

  registerDocsRoutes(app, services.docs);
  registerFinanceRoutes(app, services.finance);

  registerImportRoutes(app, { db: services.db, audit: services.audit, logger: services.logger });

  reportRoutes(app, services.reports);

  registerSessionNoteRoutes(app, services.sessionNotes);

  staffRoutes(app, services.staff);
  workingHoursRoutes(app, services.workingHours);

  registerSettingsRoutes(app, services.settings);

  registerBackupRoutes(app, services.backup);

  registerRumRoutes(app, services.rum);

  registerCenterKpiRoutes(app, services.centerKpi);
  registerNetworkContentRoutes(app, services.networkContent);

  registerBugReportRoutes(app, services.bugReports);

  registerClientErrorsRoutes(app, services.clientErrors);
  registerHealthRoutes(app, services.health);
  registerSystemRoutes(app, {
    db: services.db,
    audit: services.audit,
    logger: services.logger,
    envName: deps.envName ?? null
  });
  registerGrowthRoutes(app, services.growth);

  registerContentScoreRoutes(app, { contentScore: services.contentScore });

  if (FEATURES.apiKeys) registerKeysRoutes(app, services.keys);
}

function registerConflictRoutes(app: AppHono, services: Services): void {
  app.get('/api/conflicts', async (c) => {
    const staffId = c.req.query('staff_id') ?? '';
    const from = c.req.query('from') ?? '1970-01-01T00:00:00.000Z';
    const to = c.req.query('to') ?? '9999-12-31T23:59:59.999Z';
    const data = await services.conflictEngine.findConflicts(staffId, from, to);
    return c.json({ data }, 200);
  });

  app.post('/api/conflicts/check', async (c) => {
    const body = ConflictCheckSchema.parse(await c.req.json<unknown>());
    const data = await services.conflictEngine.checkOverlap({
      staffId: body.staff_id,
      startAt: body.start_at,
      endAt: body.end_at,
      excludeId: body.exclude_id
    });
    return c.json({ data }, 200);
  });
}

function registerDashboardTailRoutes(app: AppHono, services: Services): void {
  dashboardRoutes(app, services.dashboard);

  app.get('/api/dashboard/kpis', async (c) => {
    const data = await services.dashboardKpi.getKpis(
      getAuthContext(c),
      {
        date: c.req.query('date') || undefined,
        from: c.req.query('from') || '',
        to: c.req.query('to') || '',
        apptFrom: c.req.query('appt_from') || undefined,
        apptTo: c.req.query('appt_to') || undefined
      },
      { url: c.req.url, headers: c.req.raw.headers, env: c.env }
    );
    return c.json({ data }, 200);
  });

  notifyRoutes(app, services.notify);
}

export function registerProtectedRoutes(app: AppHono, services: Services, deps: AppDeps): void {
  registerPostGateSystemRoutes(app, services, deps);
  registerClinicalDomainRoutes(app, services, deps);
  registerContentDomainRoutes(app, services, deps);
  registerConflictRoutes(app, services);
  registerDashboardTailRoutes(app, services);
}

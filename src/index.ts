import { createApp, createServices } from '@app/api-routing';
import { createDb } from '@core/db';
import { createNotifyService } from '@core/notify';
import { createAuditWriter, parseAuditRetentionDays } from '@core/audit';
import { createLogger } from '@core/logger';
import { BATCH_CRON, DIGEST_CRON, REMINDER_HORIZON_HOURS, CP_SYNC_CRON } from '@core/shared';
import {
  buildCpSyncConfig,
  syncCpAnnouncements,
  cpSyncOpportunistic,
  stampCpSyncAttempt
} from '@app/cp-sync/announcements';
import { buildCpReportConfig, pushCpReport, cpReportOpportunistic } from '@app/cp-report/ingest';
import { buildCpContentConfig, runCpContentCycle, cpContentOpportunistic } from '@app/cp-content/sync';
import { buildBugReportConfig, runBugReportForward } from '@app/bug-report-forward';
import { createContentScoreService } from '@domain/content-score';
import { familyFeedDueFor } from '@app/family-feed/service';
import { runAlertCycle } from '@app/health/alerts';
import { cutoffIso, cutoffYmd, pruneOrphanExerciseChunks, pruneRowsOlderThan } from '@core/db/retention';

export interface Env {
  DB: D1Database;
  ENV: string;
  CF_ACCESS_TEAM_DOMAIN: string;
  BALE_BOT_TOKEN?: string;
  BALE_WEBHOOK_SECRET?: string;
  CLINIC_NAME?: string;
  AUTH_SECRET?: string;
  EXB_DOWNLOAD_SECRET?: string;
  EXERCISE_FILES?: unknown;
  PUBLIC_BASE_URL?: string;
  CP_SYNC_URL?: string;
  CP_NODE_CODE?: string;
  CP_NODE_KEY?: string;
  CP_SYNC_STAFF_ID?: string;
  CP?: Fetcher;
  AUDIT_LOG_RETENTION_DAYS?: number;
  ALERT_CLIENT_ERRORS_MAX?: number;
  ALERTS_DISABLED?: string;
  GAMES_HEALTH_URL?: string;
}

const BALE_TOKEN_CACHE_TTL_MS = 60_000;
let baleTokenCache: { token: string | null; at: number } | null = null;

async function resolveBaleToken(db: ReturnType<typeof createDb>, envToken: string | null | undefined): Promise<string | null> {
  const envClean = envToken?.trim() ?? '';
  if (envClean) return envClean;
  const now = Date.now();
  if (baleTokenCache && now - baleTokenCache.at < BALE_TOKEN_CACHE_TTL_MS) return baleTokenCache.token;
  let token: string | null = null;
  try {
    const row = await db.queryOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'bale_bot_token' LIMIT 1`,
      []
    );
    if (row) {
      const parsed: unknown = JSON.parse(row.value);
      if (typeof parsed === 'string' && parsed.trim().length > 0) token = parsed.trim();
    }
  } catch {
  }
  baleTokenCache = { token, at: now };
  return token;
}

async function buildRuntimeEnv(env: Env, db: ReturnType<typeof createDb>) {
  return {
    baleToken: await resolveBaleToken(db, env.BALE_BOT_TOKEN),
    webhookSecret: env.BALE_WEBHOOK_SECRET ?? null,
    clinicName: env.CLINIC_NAME ?? undefined,
    exerciseBucket: env.EXERCISE_FILES ?? null,
    // راز دانلود بانک تمرین: سکرت اختصاصی EXB_DOWNLOAD_SECRET و در نبودش AUTH_SECRET — پیش‌تر BALE_WEBHOOK_SECRET بود و کلید نشست/امضای وبهوک چندمقصده می‌شد؛ توکن‌ها پیشوند dl. دارند (دامنهٔ جدا).
    downloadSecret: env.EXB_DOWNLOAD_SECRET ?? env.AUTH_SECRET ?? null,
    publicBaseUrl: env.PUBLIC_BASE_URL?.trim() || null
  };
}

async function runNotificationCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const audit = createAuditWriter(db);
  const logger = createLogger('cron.notify');
  const services = createServices({
    db,
    audit,
    logger,
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    ...(await buildRuntimeEnv(env, db))
  });

  /* فید خانواده (گام ۲) — خلاصهٔ روزانهٔ ۲۰:۰۰ تهران؛ گارد داخلی خودش نگه‌دارندهٔ روز + dedup را می‌سنجد.
     پیش از گارد hasPendingWork می‌آید تا روزهای بی‌کارِ اعلان هم خلاصه را از دست ندهند. */
  const familyFeedDigest = await services.familyFeed.runDailyDigest(new Date()).catch((err: unknown) => {
    logger.error('family_feed.digest.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });

  // گارد سبک: با یک خواندن تصمیم می‌گیریم چرخهٔ کامل اجرا شود یا رد — بیشتر اسلات‌های
  // شبانه/بی‌کاری کاری برای انجام ندارند و به‌جای ۸+ خواندن فقط همین یک خواندن هزینه دارد.
  // خطای گارد = fail-open به چرخهٔ کامل (رفتار پیشین).
  const hasWork = await services.notify
    .hasPendingWork(new Date(), REMINDER_HORIZON_HOURS)
    .catch(() => true);
  if (!hasWork) {
    logger.info('cycle.skip', { reason: 'no_pending_work' });
    return;
  }

  const summary = await services.notify
    .enqueueUpcomingReminders(new Date(), REMINDER_HORIZON_HOURS)
    .catch((err: unknown) => {
      logger.error('notify.reminders.failed', { error: err instanceof Error ? err.message : String(err) });
      return null;
    });
  const nudges = await services.notify.enqueuePendingAttendanceNudges().catch(() => 0);
  // همان مسیر مدیر (POST /api/notifications/failed/retry): ردیف‌های failed پیش از dispatch دوباره به pending برمی‌گردند.
  const retried = await createNotifyService({ db, logger }).retryFailed(50).catch(() => 0);
  const dispatch = await services.notify.dispatchPending(100).catch((err: unknown) => {
    logger.error('notify.dispatch.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  logger.info('cycle.done', { ...summary, nudges, retried, dispatch, familyFeedDigest });
}

/* فید خانواده (گام ۲) — پشتیبانی صبحِ روز بعد: چرخهٔ «۳۰ ۶» (۱۰:۰۰ تهران) هم گارد فید را می‌سنجد */

async function runDigestCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const audit = createAuditWriter(db, { retentionDays: parseAuditRetentionDays(env.AUDIT_LOG_RETENTION_DAYS) });
  const logger = createLogger('cron.digest');
  const cpContentCfg = buildCpContentConfig(env);
  const services = createServices({
    db,
    audit,
    logger,
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    ...(await buildRuntimeEnv(env, db)),
    cpSyncUrl: env.CP_SYNC_URL ?? null,
    cpNodeCode: cpContentCfg.cpNodeCode,
    cpNodeKey: cpContentCfg.cpNodeKey,
    clientErrorsMax: env.ALERT_CLIENT_ERRORS_MAX ?? null
  });
  const summary = await services.notify.sendDailyDigest(new Date()).catch((err: unknown) => {
    logger.error('digest.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  const dispatch = await services.notify.dispatchPending(100).catch((err: unknown) => {
    logger.error('digest.dispatch.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  const gamesMaintenance = await services.games.maintenance().catch((err: unknown) => {
    logger.error('games.maintenance.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  const retention = await (async () => {
    const out: Record<string, number | null> = {};
    const step = async (name: string, fn: () => Promise<number>): Promise<void> => {
      try {
        out[name] = await fn();
      } catch (err: unknown) {
        logger.error('retention.failed', { table: name, error: err instanceof Error ? err.message : String(err) });
        out[name] = null;
      }
    };
    await step('client_errors', () => services.clientErrors.pruneOld());
    await step('rum_events', () => services.rum.pruneOld());
    await step('audit_log', () => audit.pruneOld());
    await step('node_push_events', () => pruneRowsOlderThan(db, 'node_push_events', 'received_at', cutoffIso(90, Date.now())));
    await step('node_sync_inbox', () => pruneRowsOlderThan(db, 'node_sync_inbox', 'received_at', cutoffIso(90, Date.now())));
    await step('quota_usage', () => pruneRowsOlderThan(db, 'quota_usage', 'day', cutoffYmd(400, Date.now())));
    await step('notifications', () => pruneRowsOlderThan(db, 'notifications', 'created_at', cutoffIso(90, Date.now())));
    await step('exercise_file_chunks_orphans', () => pruneOrphanExerciseChunks(db));
    return out;
  })();
  const growth = await services.growth.captureDaily().catch((err: unknown) => {
    logger.error('growth.snapshot.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  const alerts = await runAlertCycle({
    db,
    health: services.health,
    notify: services.notify,
    logger,
    clientErrorsMax: env.ALERT_CLIENT_ERRORS_MAX,
    alertsDisabled: env.ALERTS_DISABLED
  }).catch((err: unknown) => {
    logger.error('alert.cycle.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  logger.info('digest.cycle.done', { summary, dispatch, gamesMaintenance, retention, growth, alerts });
}

async function runBatchDispatchCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const audit = createAuditWriter(db);
  const logger = createLogger('cron.batch');
  const services = createServices({
    db,
    audit,
    logger,
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    ...(await buildRuntimeEnv(env, db))
  });

  const dispatch = await services.notify.dispatchPending(100).catch((err: unknown) => {
    logger.error('batch.dispatch.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  logger.info('batch.cycle.done', { dispatch });
}

async function runBackupAutoSendCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const audit = createAuditWriter(db);
  const logger = createLogger('cron.backup');
  const services = createServices({
    db,
    audit,
    logger,
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    ...(await buildRuntimeEnv(env, db))
  });

  const nightly = await services.backup.runNightlyCycle({ staffId: 'system' }).catch((err: unknown) => {
    logger.error('backup.nightly.failed', { error: err instanceof Error ? err.message : String(err) });
    return null;
  });
  logger.info('backup.auto.cycle.done', { nightly });
}

async function runCpSyncCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const logger = createLogger('sync');
  await stampCpSyncAttempt(db).catch(() => undefined);
  const result = await syncCpAnnouncements({
    db,
    logger,
    config: buildCpSyncConfig(env),
    binding: env.CP ?? null
  });
  logger.info('cp_sync.cycle.done', { status: result.status, applied: result.applied ?? 0 });
}

let cpSyncProbeAt = 0;
function probeCpSync(env: Env, ctx: ExecutionContext): void {
  const t = Date.now();
  if (t - cpSyncProbeAt < 60_000) return;
  cpSyncProbeAt = t;
  ctx.waitUntil(
    cpSyncOpportunistic({
      db: createDb(env.DB),
      logger: createLogger('sync'),
      config: buildCpSyncConfig(env),
      binding: env.CP ?? null
    }).catch(() => undefined)
  );
}

async function runCpReportCycle(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const logger = createLogger('sync');
  const result = await pushCpReport({
    db,
    logger,
    config: buildCpReportConfig(env),
    binding: env.CP ?? null
  });
  logger.info('cp_report.cycle.done', { status: result.status, seq: result.seq ?? 0 });
}

let cpReportProbeAt = 0;
function probeCpReport(env: Env, ctx: ExecutionContext): void {
  const t = Date.now();
  if (t - cpReportProbeAt < 60_000) return;
  cpReportProbeAt = t;
  ctx.waitUntil(
    cpReportOpportunistic({
      db: createDb(env.DB),
      logger: createLogger('sync'),
      config: buildCpReportConfig(env),
      binding: env.CP ?? null
    }).catch(() => undefined)
  );
}

async function runCpContentCycleWrap(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const logger = createLogger('sync');
  const result = await runCpContentCycle({
    db,
    logger,
    config: buildCpContentConfig(env),
    binding: env.CP ?? null
  });
  logger.info('cp_content.cycle.done', {
    status: result.status,
    pushed: result.pushed ?? 0,
    applied: result.applied ?? 0
  });
}

let cpContentProbeAt = 0;
function probeCpContent(env: Env, ctx: ExecutionContext): void {
  const t = Date.now();
  if (t - cpContentProbeAt < 60_000) return;
  cpContentProbeAt = t;
  ctx.waitUntil(
    cpContentOpportunistic({
      db: createDb(env.DB),
      logger: createLogger('sync'),
      config: buildCpContentConfig(env),
      binding: env.CP ?? null
    }).catch(() => undefined)
  );
}

async function runBugReportForwardWrap(env: Env): Promise<void> {
  const db = createDb(env.DB);
  const logger = createLogger('sync');
  const result = await runBugReportForward({
    db,
    logger,
    config: buildBugReportConfig(env),
    binding: env.CP ?? null,
    force: true
  });
  logger.info('bug_report.cycle.done', {
    status: result.status,
    sent: result.status === 'done' ? result.sent : 0,
    failed: result.status === 'done' ? result.failed : 0,
    pulled: result.status === 'done' ? result.pulled : 0
  });
}

let bugReportProbeAt = 0;
function probeBugReportForward(env: Env, ctx: ExecutionContext): void {
  const t = Date.now();
  if (t - bugReportProbeAt < 60_000) return;
  bugReportProbeAt = t;
  ctx.waitUntil(
    runBugReportForward({
      db: createDb(env.DB),
      logger: createLogger('sync'),
      config: buildBugReportConfig(env),
      binding: env.CP ?? null
    }).catch(() => undefined)
  );
}

/* فید خانواده (گام ۲) — probe بارگیری: نخستین درخواستِ بعد از ۲۰:۰۰ تهران خلاصهٔ روز را می‌سازد.
   گارد سبک (یک خواندن settings + محاسبهٔ خالص) با ترتل ۶۰ثانیه؛ سرویس‌ها فقط هنگام موعد ساخته می‌شوند. */
let familyFeedProbeAt = 0;
function probeFamilyFeed(env: Env, ctx: ExecutionContext): void {
  const t = Date.now();
  if (t - familyFeedProbeAt < 60_000) return;
  familyFeedProbeAt = t;
  ctx.waitUntil(
    (async () => {
      const db = createDb(env.DB);
      const due = await familyFeedDueFor(db, new Date()).catch(() => false);
      if (!due) return;
      const logger = createLogger('cron.family-feed');
      const audit = createAuditWriter(db);
      const services = createServices({
        db,
        audit,
        logger,
        teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
        ...(await buildRuntimeEnv(env, db))
      });
      const digest = await services.familyFeed.runDailyDigest(new Date()).catch((err: unknown) => {
        logger.error('family_feed.probe.failed', { error: err instanceof Error ? err.message : String(err) });
        return null;
      });
      logger.info('family_feed.probe.done', { digest });
    })().catch(() => undefined)
  );
}

// کش اپ در سطح isolate: createApp (۴۵ کارخانهٔ سرویس + ثبت‌روت) یک بار در هر isolate
// ساخته می‌شود نه در هر درخواست — مصرف CPU هر فراخوانی API به‌طور معنادار پایین می‌آید.
// کلید بازسازی فقط توکن بله است (تک پیکربندیِ پویا؛ با کش ۶۰ثانیه‌ای resolveBaleToken).
// بقیهٔ پیکربندی از env می‌آید که در عمر isolate ثابت است. WeakMap روی env.DB تا در
// آزمون‌ها با envهای متفاوت نشتی نگیرد. پیش‌گام همین الگو: worker/src-entry-node.mjs.
interface CachedFetchApp {
  key: string | null;
  app: ReturnType<typeof createApp>;
}
const appCache = new WeakMap<object, CachedFetchApp>();

async function getFetchApp(env: Env): Promise<ReturnType<typeof createApp>> {
  const db = createDb(env.DB);
  const runtime = await buildRuntimeEnv(env, db);
  const key = runtime.baleToken ?? null;
  const cached = appCache.get(env.DB);
  if (cached && cached.key === key) return cached.app;
  const audit = createAuditWriter(db);
  const logger = createLogger('worker');
  const cpContentCfg = buildCpContentConfig(env);
  const app = createApp({
    db,
    audit,
    logger,
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    ...runtime,
    cpSyncUrl: env.CP_SYNC_URL ?? null,
    cpNodeCode: cpContentCfg.cpNodeCode,
    cpNodeKey: cpContentCfg.cpNodeKey,
    envName: env.ENV ?? null,
    clientErrorsMax: env.ALERT_CLIENT_ERRORS_MAX ?? null,
    gamesHealthUrl: env.GAMES_HEALTH_URL ?? null
  });
  appCache.set(env.DB, { key, app });
  return app;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    (globalThis as { ENV?: string }).ENV = env.ENV ?? (globalThis as { ENV?: string }).ENV;
    probeCpSync(env, ctx);
    probeCpReport(env, ctx);
    probeCpContent(env, ctx);
    probeBugReportForward(env, ctx);
    probeFamilyFeed(env, ctx);
    const app = await getFetchApp(env);
    return app.fetch(request, env, ctx);
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    if (event.cron === CP_SYNC_CRON) {
      ctx.waitUntil(runCpSyncCycle(env));
      ctx.waitUntil(runCpReportCycle(env));
      ctx.waitUntil(runCpContentCycleWrap(env));
      ctx.waitUntil(runBugReportForwardWrap(env));
      return;
    }
    if (event.cron === DIGEST_CRON) {
      ctx.waitUntil(runDigestCycle(env));
      ctx.waitUntil(runBackupAutoSendCycle(env));
      return;
    }
    if (event.cron === BATCH_CRON) {
      ctx.waitUntil(runBatchDispatchCycle(env));
      // سقف رایگان Cloudflare (۵ cron trigger در حساب — کد 10072): اسلات یادآوری عصر «0 17» حذف شد
      // و چرخهٔ اعلان به اسلات BATCH (30 14 = ۱۸:۰۰ تهران) منتقل شد — پوشش عصر حفظ می‌شود.
      ctx.waitUntil(runNotificationCycle(env));
      return;
    }
    ctx.waitUntil(runNotificationCycle(env));
  }
};

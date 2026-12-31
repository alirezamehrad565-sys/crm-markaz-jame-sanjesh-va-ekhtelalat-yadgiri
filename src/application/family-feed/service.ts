/* فید خانواده — سرویس (خوانندهٔ قرارداد pure.ts). صفر جدول تازه: رویدادها مستقیم از
   جدول‌های کسب‌وکار خوانده می‌شوند؛ ارسال از کانال اعلان موجود با dedup پایدار و
   نگه‌دارندهٔ «روزِ ارسال‌شده» در جدول settings (الگوی node-sync-runner).
   همهٔ کوئری‌ها در سطح ماژول‌اند (گیت کمپلکسیتی: کارخانهٔ نازک) */

import { createAuditWriter } from '@core/audit';
import type { DbClient } from '@core/db';
import { createLogger } from '@core/logger';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { tehranTodayYmd } from '@core/shared';
import { jalaliFullLabel } from '@core/shared';
import type { NotifyService } from '@core/notify';
import {
  FEED_SETTINGS_KEY,
  feedDayBounds,
  feedTimeIso,
  feedWindowYmds,
  exerciseSentFeedLine,
  exerciseSubmittedFeedLine,
  familyDigestDedupKey,
  gameResultFeedLine,
  reportIssuedFeedLine,
  renderFamilyDigestBody,
  renderFeedArchive,
  sessionFeedLine,
  shouldFireFamilyFeed
} from './pure';
import type { FamilyFeedEvent, FeedDayGroup } from './pure';

export interface FamilyFeedDeps {
  db: DbClient;
  notify: Pick<NotifyService, 'enqueue' | 'getChannel' | 'dispatchPending'>;
  settings: { getClinicName(): Promise<string> };
  logger: { info(msg: string, meta?: unknown): void; warn(msg: string, meta?: unknown): void; error(msg: string, meta?: unknown): void };
  /** عنوان فارسی بازی از شناسهٔ آن — از منبع همان SESSION_ARCADE_GAMES سرویس بازی‌ها */
  gameTitleOf?: (slug: string) => Promise<string | null>;
  now?: () => Date;
}

export interface FamilyFeedDigestSummary {
  fired: boolean;
  chats: number;
  enqueued: number;
}

interface SessionRow { start_at: string; attendance: string | null; delivery_mode: string | null; staff_name: string | null }
interface BatchRow { title: string; created_at: string }
interface SubmissionRow { created_at: string; title: string | null }
interface GameRow { game_slug: string; end_state: string | null; score_raw: number | null; updated_at: string }
interface ReportRow { report_no: string; created_at: string }

type GameTitleOf = (slug: string) => Promise<string | null>;
type FeedNotify = Pick<NotifyService, 'enqueue' | 'getChannel' | 'dispatchPending'>;

async function chatIdsForDigest(db: DbClient): Promise<string[]> {
  const rows = await db.query<{ chat_id: string }>(
    `SELECT DISTINCT chat_id FROM bot_links WHERE status = 'linked' AND chat_id IS NOT NULL
     UNION
     SELECT DISTINCT chat_id FROM notification_prefs WHERE channel = 'bale' AND chat_id IS NOT NULL`,
    []
  );
  return rows.map((r) => r.chat_id);
}

async function studentIdsForChat(db: DbClient, chatId: string): Promise<string[]> {
  const rows = await db.query<{ student_id: string }>(
    `SELECT DISTINCT student_id FROM bot_links WHERE chat_id = ? AND status = 'linked' AND student_id IS NOT NULL
     UNION
     SELECT DISTINCT student_id FROM notification_prefs WHERE chat_id = ? AND channel = 'bale' AND student_id IS NOT NULL`,
    [chatId, chatId]
  );
  return rows.map((r) => r.student_id);
}

async function studentNamesOf(db: DbClient, studentIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const chunk of inParamChunks(studentIds)) {
    const rows = await db.query<{ id: string; first_name: string; last_name: string }>(
      `SELECT id, first_name, last_name FROM students WHERE id IN (${inPlaceholders(chunk.length)})`,
      chunk
    );
    for (const r of rows) out.set(r.id, `${r.first_name} ${r.last_name}`.trim());
  }
  return out;
}

/** رویدادهای یک روز تهران یک دانش‌آموز — پنج خواندن ایندکس‌دار از جدول‌های کسب‌وکار */
export async function dayEventsForStudent(db: DbClient, gameTitle: GameTitleOf, studentId: string, ymd: string): Promise<FamilyFeedEvent[]> {
  const { start, end } = feedDayBounds(ymd);
  const [sessions, batches, submissions, games, reports] = await Promise.all([
    db.query<SessionRow>(
      `SELECT a.start_at, s.attendance, a.delivery_mode, st.full_name AS staff_name
         FROM appointments a
         JOIN appointment_students s ON s.appointment_id = a.id
         LEFT JOIN staff st ON st.id = a.staff_id
        WHERE s.student_id = ? AND a.status != 'cancelled' AND a.start_at >= ? AND a.start_at <= ?
        ORDER BY a.start_at ASC`,
      [studentId, start, end]
    ),
    db.query<BatchRow>(
      `SELECT title, created_at FROM exercise_batches
        WHERE student_id = ? AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)`,
      [studentId, start, end]
    ),
    db.query<SubmissionRow>(
      `SELECT sub.created_at, e.title
         FROM exercise_submissions sub
         JOIN exercise_assignments ass ON ass.id = sub.assignment_id
         LEFT JOIN exercises e ON e.id = ass.exercise_id
        WHERE sub.student_id = ? AND datetime(sub.created_at) >= datetime(?) AND datetime(sub.created_at) <= datetime(?)`,
      [studentId, start, end]
    ),
    db.query<GameRow>(
      `SELECT game_slug, end_state, score_raw, updated_at FROM arcade_results
        WHERE child_id = ? AND datetime(updated_at) >= datetime(?) AND datetime(updated_at) <= datetime(?)`,
      [studentId, start, end]
    ),
    db.query<ReportRow>(
      `SELECT report_no, created_at FROM report_snapshots
        WHERE student_id = ? AND datetime(created_at) >= datetime(?) AND datetime(created_at) <= datetime(?)`,
      [studentId, start, end]
    )
  ]);
  const events: FamilyFeedEvent[] = [];
  for (const r of sessions) {
    events.push({ kind: 'session', timeIso: feedTimeIso(r.start_at), line: sessionFeedLine({ staffName: r.staff_name, attendance: r.attendance, deliveryMode: r.delivery_mode }) });
  }
  for (const r of batches) {
    events.push({ kind: 'exercise_sent', timeIso: feedTimeIso(r.created_at), line: exerciseSentFeedLine(r.title) });
  }
  for (const r of submissions) {
    events.push({ kind: 'exercise_submitted', timeIso: feedTimeIso(r.created_at), line: exerciseSubmittedFeedLine(r.title) });
  }
  for (const r of games) {
    const title = await gameTitle(r.game_slug).catch(() => null);
    events.push({ kind: 'game_result', timeIso: feedTimeIso(r.updated_at), line: gameResultFeedLine({ gameTitle: title ?? r.game_slug ?? 'بازی', endState: r.end_state, score: r.score_raw }) });
  }
  for (const r of reports) {
    events.push({ kind: 'report_issued', timeIso: feedTimeIso(r.created_at), line: reportIssuedFeedLine(r.report_no) });
  }
  return events;
}

async function eventsForWindow(db: DbClient, gameTitle: GameTitleOf, studentId: string, todayYmd: string): Promise<FeedDayGroup[]> {
  const groups: FeedDayGroup[] = [];
  for (const ymd of feedWindowYmds(todayYmd)) {
    groups.push({ ymd, dateLabel: jalaliFullLabel(ymd), events: await dayEventsForStudent(db, gameTitle, studentId, ymd) });
  }
  return groups;
}

async function digestEnqueuesForChat(db: DbClient, notify: FeedNotify, gameTitle: GameTitleOf, chatId: string, ymd: string, clinicName: string): Promise<number> {
  const studentIds = await studentIdsForChat(db, chatId);
  if (studentIds.length === 0) return 0;
  const names = await studentNamesOf(db, studentIds);
  let enqueued = 0;
  for (const studentId of studentIds) {
    const events = await dayEventsForStudent(db, gameTitle, studentId, ymd);
    const digestBody = renderFamilyDigestBody(events);
    if (digestBody.length === 0) continue;
    const outcome = await notify.enqueue({
      channel: notify.getChannel('bale') ? 'bale' : 'internal',
      template: 'family_digest',
      recipient: chatId,
      studentId,
      payload: { studentName: names.get(studentId) ?? '', dateLabel: jalaliFullLabel(ymd), digestBody, clinicName },
      dedupKey: familyDigestDedupKey(ymd, chatId, studentId)
    });
    if (!outcome.duplicate) enqueued += 1;
  }
  return enqueued;
}

async function readFeedWatermark(db: DbClient): Promise<string | null> {
  const row = await db.queryOne<{ value: string }>(
    `SELECT value FROM settings WHERE key = ? LIMIT 1`,
    [FEED_SETTINGS_KEY]
  );
  if (!row) return null;
  try {
    const parsed: unknown = JSON.parse(row.value);
    return typeof parsed === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

async function writeFeedWatermark(db: DbClient, ymd: string): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value, updated_by, updated_at)
     VALUES (?, ?, 'system', datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = 'system', updated_at = datetime('now')`,
    [FEED_SETTINGS_KEY, JSON.stringify(ymd)]
  );
}

/** گارد سبک برای probe بدون ساخت همهٔ سرویس‌ها: فقط یک خواندن settings + محاسبهٔ خالص */
export async function familyFeedDueFor(db: DbClient, nowDate: Date): Promise<boolean> {
  const lastYmd = await readFeedWatermark(db).catch(() => null);
  return shouldFireFamilyFeed(nowDate, lastYmd);
}

export function createFamilyFeedService(deps: FamilyFeedDeps) {
  const { db, notify, settings, logger } = deps;
  const now = deps.now ?? (() => new Date());
  const gameTitle: GameTitleOf = deps.gameTitleOf ?? (async (slug) => slug);
  const audit = createAuditWriter(db);

  return {
    /** خلاصهٔ روزانهٔ خانواده — probe/کران با گارد shouldFire + dedup؛ دو بار اجرا پیام تکراری نمی‌سازد */
    async runDailyDigest(nowDate = now()): Promise<FamilyFeedDigestSummary> {
      const ymd = tehranTodayYmd(nowDate);
      const lastYmd = await readFeedWatermark(db).catch(() => null);
      if (!shouldFireFamilyFeed(nowDate, lastYmd)) return { fired: false, chats: 0, enqueued: 0 };
      let chats = 0;
      let enqueued = 0;
      try {
        const clinicName = await settings.getClinicName();
        const chatIds = await chatIdsForDigest(db);
        chats = chatIds.length;
        for (const chatId of chatIds) {
          enqueued += await digestEnqueuesForChat(db, notify, gameTitle, chatId, ymd, clinicName);
        }
        if (enqueued > 0) await notify.dispatchPending(100);
      } catch (err) {
        /* بدون نگارش نگه‌دارنده → تیک بعدی دوباره با همان dedup امن تلاش می‌کند */
        logger.error('family_feed.digest.failed', { error: err instanceof Error ? err.message : String(err) });
        return { fired: false, chats, enqueued };
      }
      await writeFeedWatermark(db, ymd);
      if (enqueued > 0) {
        await audit.log({
          actorId: 'system',
          action: 'family_feed.digest.sent',
          resourceType: 'notification',
          resourceId: ymd,
          changes: { enqueued: { from: null, to: enqueued }, chats: { from: null, to: chats } }
        }).catch(() => undefined);
      }
      logger.info('family_feed.digest.done', { ymd, chats, enqueued });
      return { fired: true, chats, enqueued };
    },

    /** فرمان «آخرین اخبار فرزند» بات — آرشیو ۷ روز اخیر از همان منبع خلاصهٔ روزانه */
    async feedNowForChat(chatId: string): Promise<{ text: string | null }> {
      const studentIds = await studentIdsForChat(db, chatId);
      if (studentIds.length === 0) return { text: null };
      const todayYmd = tehranTodayYmd(now());
      const clinicName = await settings.getClinicName();
      const names = await studentNamesOf(db, studentIds);
      const parts: string[] = [];
      for (const studentId of studentIds) {
        const groups = await eventsForWindow(db, gameTitle, studentId, todayYmd);
        parts.push(renderFeedArchive({ studentName: names.get(studentId) ?? '', days: groups, clinicName }));
      }
      return { text: parts.join('\n\n') || null };
    }
  };
}

export type FamilyFeedService = ReturnType<typeof createFamilyFeedService>;

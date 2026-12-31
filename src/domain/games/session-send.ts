/* موج D-4 «ارسال بازی به دانش‌آموز» — ماژول استخراج‌شده از service.ts (گیت کمپلکسیتی: بزرگ‌ترین
   فایلِ مخزن و شمار توابع ≥۸۰خط نباید بدتر شود؛ به همین سبک توابع تخت با deps صریح‌اند نه بستار تودرتو).
   سه وظیفه دارد: پیامِ ارسال نشست (sendSessionLink)، خبرِ نتیجه برای خانواده (notifyGameResultOf) و
   رزولوشن چت‌های ولیّ (الگوی guardianChatsOf بانک تمرین و رویداد پرونده: اتصال بات bot_links ∪ تنظیم
   اطلاع‌رسانی notification_prefs با کانال بله؛ یکتا با Set).
   توکن پل و لینک مأموریت فقط هش‌شده می‌نشینند و از زمان ساخت بازسازی‌شدنی نیستند؛ پس در هر ارسال
   برای هر آیتم توکن/لینک تازه با همان TTL صدور نشست صادر می‌شود تا پیام لینکِ واقعاً کارکنان بدهد.
   بدون چت متصل خطا نیست — { sent:false, targets:0 } با کد ۲۰۰ می‌آید (قرارداد D-4: هشدار UI + لینک کپی‌شدنی). */
import type { AuthContext } from '@core/shared';
import { faDigits, jalaliLabel, tehranYmdOf } from '@core/shared';
import { ConflictError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import type { PackageRecord } from './types';
import type { GameNotifyObserver, SessionLinkSendOutcome } from './types';

/* ردیف نتیجه arcade که هوکِ خبر روی آن سوار می‌شود — فیلدهای مصرفی این ماژول از arcade_results */
interface GameResultSaved {
  id: string;
  child_id: string;
  game_slug: string;
  end_state: string;
  score_raw: number | null | undefined;
}

/* تایپ‌های باریکِ محلی — فقط فیلدهایی که کوئری‌های همین ماژول می‌خوانند؛ ساختاری با ردیف واقعی سازگار است */
interface BridgeRow {
  token_hash: string;
  group_id: string;
  child_id: string;
  game_slug: string;
  activity_index: number | null;
  issued_by: string;
  revoked_at: string | null;
}
interface SendSessionRow { id: string; mission_id: string }
interface MissionRowMin { id: string; mission_ref: string; prescription_id: string }
interface RxRowMin { package_id: string; package_version: string }

export interface SessionSendDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  publicBaseUrl: string | null;
  linkTtlMinutes: number;
  now: () => Date;
  sessionArcadeOf: (ref: string) => { slug: string; titleFa: string } | null;
  loadPackage: (id: string, version: string) => Promise<PackageRecord>;
  issueLinkForMission: (missionId: string, actor: AuthContext, ttlMinutes: number, opts?: { revokeExistingLinks?: boolean }) => Promise<{ jti: string; url: string; expiresAt: string }>;
  assertChildScope: (actor: AuthContext, childId: string) => Promise<void>;
}

export interface SessionSendModule {
  guardianChatsOf(studentId: string): Promise<string[]>;
  childNameOf(childId: string): Promise<string>;
  sendSessionLink(sessionId: string, input: { note?: string | null }, actor: AuthContext): Promise<SessionLinkSendOutcome>;
  notifyGameResultOf(saved: GameResultSaved): Promise<void>;
  setNotifyObserver(fn: GameNotifyObserver | null): void;
}

function isoOf(d: Date): string {
  return d.toISOString();
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/* چت‌های ولیّ — اتصال بات ∪ تنظیم اطلاع‌رسانی بله؛ یکتا با Set */
async function guardianChatsOf(db: DbClient, studentId: string): Promise<string[]> {
  const linkRows = await db.query<{ chat_id: string }>(
    `SELECT DISTINCT chat_id FROM bot_links
      WHERE student_id = ? AND status = 'linked' AND chat_id IS NOT NULL`,
    [studentId]
  );
  const prefRows = await db.query<{ chat_id: string }>(
    `SELECT chat_id FROM notification_prefs
      WHERE student_id = ? AND chat_id IS NOT NULL AND channel = 'bale'`,
    [studentId]
  );
  return [...new Set([...linkRows.map((r) => r.chat_id), ...prefRows.map((r) => r.chat_id)])];
}

function absoluteUrlOf(publicBaseUrl: string | null, url: string): string {
  if (!url.startsWith('/')) return url;
  const base = publicBaseUrl?.replace(/\/+$/, '') ?? '';
  return `${base}${url}`;
}

async function childNameOf(db: DbClient, childId: string): Promise<string> {
  const row = await db.queryOne<{ first_name: string; last_name: string }>(
    `SELECT first_name, last_name FROM students WHERE id = ?`, [childId]
  );
  const name = row ? `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim() : '';
  return name !== '' ? name : 'دانش‌آموز';
}

/* گارد ابطال: ابطال گروه همه لینک‌ها/توکن‌های زنده‌اش را می‌بندد؛ هر ردیف باطل‌شده یعنی گروه باطل شده
   و نباید لینک تازه بگیرد (لینک منقضی اما بی‌ابطال، ارسال دوباره مجاز است). */
async function assertGroupSendable(db: DbClient, sessions: SendSessionRow[], bridgeRows: BridgeRow[]): Promise<void> {
  const missionIds = [...new Set(sessions.map((s) => s.mission_id))];
  let revoked = bridgeRows.some((r) => Boolean(r.revoked_at));
  for (const chunk of inParamChunks(missionIds)) {
    if (revoked) break;
    const row = await db.queryOne<{ ok: number }>(
      `SELECT 1 AS ok FROM game_links WHERE revoked_at IS NOT NULL AND mission_id IN (${inPlaceholders(chunk.length)}) LIMIT 1`,
      chunk
    );
    if (row) revoked = true;
  }
  if (revoked) throw new ConflictError('این نشست باطل شده است — لینک تازه برای آن صادر نمی‌شود');
}

async function resolveChildIdOf(db: DbClient, sessions: SendSessionRow[], bridgeRows: BridgeRow[]): Promise<string> {
  const fromBridge = bridgeRows[0]?.child_id ?? null;
  if (fromBridge) return fromBridge;
  if (sessions.length > 0) {
    const row = await db.queryOne<{ child_id: string }>(
      `SELECT p.child_id FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id WHERE m.id = ?`,
      [sessions[0].mission_id]
    );
    if (row?.child_id) return row.child_id;
  }
  throw new NotFoundError('کودک');
}

/* صدور تازه هر آیتم arcade — عنوان از کاتالوگ، توکن پل تازه با همان TTL صدور نشست */
async function mintBridgeItems(deps: SessionSendDeps, clean: string, childId: string, bridgeRows: BridgeRow[], actor: AuthContext): Promise<{ title: string; url: string; expiresAt: string }[]> {
  const items: { title: string; url: string; expiresAt: string }[] = [];
  for (const b of bridgeRows) {
    const title = deps.sessionArcadeOf(b.game_slug)?.titleFa ?? b.game_slug;
    const token = randomSecret();
    const expiresAt = isoOf(new Date(deps.now().getTime() + deps.linkTtlMinutes * 60000));
    await deps.db.execute(
      `INSERT INTO arcade_bridge_tokens (token_hash, group_id, child_id, game_slug, activity_index, issued_by, expires_at)
       VALUES (?,?,?,?,?,?,?)`,
      [await sha256Hex(token), clean, childId, b.game_slug, b.activity_index, actor.staffId, expiresAt]
    );
    items.push({
      title,
      url: absoluteUrlOf(deps.publicBaseUrl, `/arcade/${b.game_slug}/?bridge=${token}&ai=${b.activity_index}`),
      expiresAt
    });
  }
  return items;
}

/* صدور تازه آیتم‌های بسته با حفظ لینک‌های زنده قبلی (revoke=false — هم‌تراز برش‌های هم‌مأموریت موج ۱.۲۷.۱۷۵)؛
   نشستِ این برش به لینک تازه سنجاق می‌شود (0162) تا لینک پیام دقیقاً همان نشست را باز کند */
async function mintPackageItems(deps: SessionSendDeps, sessions: SendSessionRow[], actor: AuthContext): Promise<{ title: string; url: string; expiresAt: string }[]> {
  const items: { title: string; url: string; expiresAt: string }[] = [];
  for (const s of sessions) {
    const missionRow = await deps.db.queryOne<MissionRowMin>(`SELECT * FROM game_missions WHERE id = ?`, [s.mission_id]);
    if (!missionRow) throw new NotFoundError('مأموریت');
    const rx = await deps.db.queryOne<RxRowMin>(`SELECT * FROM game_prescriptions WHERE id = ?`, [missionRow.prescription_id]);
    if (!rx) throw new NotFoundError('ارسال');
    const pkg = await deps.loadPackage(rx.package_id, rx.package_version);
    const title = pkg.body.missions.find((m) => m.id === missionRow.mission_ref)?.title ?? missionRow.mission_ref;
    const outcome = await deps.issueLinkForMission(missionRow.id, actor, deps.linkTtlMinutes, { revokeExistingLinks: false });
    await deps.db.execute(`UPDATE game_sessions SET link_jti = ? WHERE id = ?`, [outcome.jti, s.id]);
    items.push({ title, url: absoluteUrlOf(deps.publicBaseUrl, outcome.url), expiresAt: outcome.expiresAt });
  }
  return items;
}

async function sendSessionLink(deps: SessionSendDeps, observer: { fn: GameNotifyObserver | null }, sessionId: string, input: { note?: string | null }, actor: AuthContext): Promise<SessionLinkSendOutcome> {
  if (!observer.fn) throw new ConflictError('سرویس اعلان در دسترس نیست');
  const clean = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (clean === '' || !/^[A-Za-z0-9_-]{8,64}$/.test(clean)) throw new ValidationError('شناسه نشست نامعتبر است');
  const note = typeof input?.note === 'string' && input.note.trim() !== '' ? input.note.trim() : null;
  const bridgeRows = await deps.db.query<BridgeRow>(
    `SELECT * FROM arcade_bridge_tokens WHERE group_id = ? ORDER BY activity_index, created_at`, [clean]
  );
  const sessions = await deps.db.query<SendSessionRow & { mission_ref: string }>(
    `SELECT s.*, m.mission_ref FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
     WHERE s.session_group_id = ? ORDER BY (s.activity_index IS NULL), s.activity_index`, [clean]
  );
  if (bridgeRows.length === 0 && sessions.length === 0) throw new NotFoundError('نشست');
  await assertGroupSendable(deps.db, sessions, bridgeRows);
  const childId = await resolveChildIdOf(deps.db, sessions, bridgeRows);
  await deps.assertChildScope(actor, childId);

  const items = [...await mintBridgeItems(deps, clean, childId, bridgeRows, actor), ...await mintPackageItems(deps, sessions, actor)];
  const url = items[0]?.url ?? '';

  const chats = await guardianChatsOf(deps.db, childId);
  if (chats.length === 0) {
    deps.logger.info('games.send.no_chats', { session_id: clean, child_id: childId });
    return { sent: false, targets: 0, url };
  }

  const expiryFa = jalaliLabel(tehranYmdOf(items.reduce((acc, it) => (it.expiresAt > acc ? it.expiresAt : acc), items[0]?.expiresAt ?? isoOf(deps.now()))));
  const lines: string[] = [];
  for (const item of items) {
    lines.push(`• ${item.title}`, `لینک بازی: ${item.url}`);
  }
  lines.push(`مهلت استفاده: تا ${expiryFa}`);
  if (note) lines.push(`یادداشت: ${note}`);

  const minuteBucket = Math.floor(deps.now().getTime() / 60_000);
  const sent = await observer.fn({
    studentId: childId,
    chats,
    template: 'game_sent',
    vars: { studentName: await childNameOf(deps.db, childId), extra: lines.join('\n') },
    dedupBase: `gs:${clean}:${minuteBucket}`
  });
  await deps.audit.log({
    actorId: actor.staffId,
    action: 'game_session_link_sent',
    resourceType: 'game_session_group',
    resourceId: clean,
    changes: { targets: { from: null, to: chats.length }, sent: { from: null, to: sent } }
  });
  deps.logger.info('games.send.sent', { session_id: clean, targets: chats.length, sent });
  return { sent: sent > 0, targets: chats.length, url };
}

/* خبر نتیجه برای خانواده (تلاش-خوب): فقط خط اعلان را می‌سازد؛ شکستش هرگز گزارش نتیجه را نمی‌شکند —
   caller با try/catch در لاگ هشدار می‌نشیند. کلید dedup «ff:game:<id نتیجه>» پایدار است —
   id ردیف arcade_results در upsert پخش‌دوباره تغییر نمی‌کند، پس بازگشت همان گزارش اعلان تکراری نمی‌سازد.
   ردیف notifications با student_id می‌نشیند و در تایم‌لاین دانش‌آموز (kind notification) و تب ارتباطات دیده می‌شود. */
async function notifyGameResultOf(deps: SessionSendDeps, observer: { fn: GameNotifyObserver | null }, saved: GameResultSaved): Promise<void> {
  if (!observer.fn) return;
  const chats = await guardianChatsOf(deps.db, saved.child_id);
  if (chats.length === 0) return;
  await observer.fn({
    studentId: saved.child_id,
    chats,
    template: 'game_result_reported',
    vars: {
      studentName: await childNameOf(deps.db, saved.child_id),
      gameTitle: deps.sessionArcadeOf(saved.game_slug)?.titleFa ?? saved.game_slug,
      endStateFa: saved.end_state === 'completed' ? 'کامل شد' : 'نیمه‌کاره',
      score: saved.score_raw === null || saved.score_raw === undefined ? undefined : faDigits(String(saved.score_raw))
    },
    dedupBase: `ff:game:${saved.id}`
  });
}

export function createSessionSend(deps: SessionSendDeps): SessionSendModule {
  /* مشاهده‌گر اعلان (الگوی setSendObserver بانک تمرین/رویداد پرونده): پیش از سیم صفر است و در لایه
     application (composition / games-standalone) با enqueueToMany سیم می‌شود؛ بی‌سیم، مسیرهای
     اعلان‌دار خطا می‌دهند نه سکوت. مالکیت این state از service.ts به همین ماژول منتقل شد. */
  const observer: { fn: GameNotifyObserver | null } = { fn: null };
  return {
    guardianChatsOf: (studentId) => guardianChatsOf(deps.db, studentId),
    childNameOf: (childId) => childNameOf(deps.db, childId),
    sendSessionLink: (sessionId, input, actor) => sendSessionLink(deps, observer, sessionId, input, actor),
    notifyGameResultOf: (saved) => notifyGameResultOf(deps, observer, saved),
    setNotifyObserver(fn) { observer.fn = fn; }
  };
}

import { describe, it, expect, beforeAll } from 'vitest';
import { createHash } from 'node:crypto';
import { createTestApp, Api, asRole, createStudent, MANAGER_ID } from '../test/harness';

interface SeqAddress {
  index: number; ref: string; slot: number | string; order: number; type: string;
  mission_id: string | null; session_id: string | null; token: string | null; url: string;
  expires_at: string | null; no_record: boolean;
}
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }
interface ArcadeResultData {
  id: string; group_id: string; child_id: string; game_slug: string; activity_index: number | null;
  end_state: string; duration_ms: number | null; score_raw: number | null; age_years: number | null;
  metrics_json: string; metrics_version: string; updated_at: string; created_at: string;
}
interface ResultItem { order: number; ref: string | null; type: string; no_record: boolean; result: ArcadeResultData | null }
interface ResultsBody { session_id: string; items: ResultItem[]; stars_total: number }
interface BridgeTokenRow {
  token_hash: string; group_id: string; child_id: string; game_slug: string; activity_index: number;
  issued_by: string; expires_at: string; revoked_at: string | null;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex');
}

function stopSignalPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'stop-signal-fa',
    level_index: 2,
    end_state: 'completed',
    score_raw: 2,
    age_years: 8,
    duration_ms: 214350,
    metrics: {
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1,
      ...metricsOverrides
    },
    ...overrides
  };
}

function bridgeTokenOf(addr: SeqAddress): string {
  expect(addr.type).toBe('arcade');
  expect(addr.url.startsWith(`/arcade/${addr.ref}/`)).toBe(true);
  const u = new URL(addr.url, 'https://center.test.example.com');
  const token = u.searchParams.get('bridge') ?? '';
  expect(token.length).toBeGreaterThanOrEqual(32);
  expect(/^[0-9a-f]+$/.test(token)).toBe(true);
  return token;
}

function queueParam(items: Array<{ ref: string; slot: string; order: number; type: string }>): string {
  return `?queue=${encodeURIComponent(JSON.stringify(items))}`;
}

function abandonedMinimalPayload(overrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'stop-signal-fa',
    level_index: null,
    end_state: 'abandoned',
    score_raw: null,
    age_years: null,
    duration_ms: 90123,
    metrics: {},
    ...overrides
  };
}

describe('پل نتیجهٔ arcade سمت سرور: صدور توکن، گزارش نتیجه، انقضا، ابطال و upsert (ARCADE-BRIDGE-DESIGN بند ۳)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let group1: GroupBody;
  let token0: string;
  let token1: string;
  let firstRowId: string;
  let firstUpdatedAt: string;

  async function issueBridgeToken(ref = 'stop-signal-fa'): Promise<{ token: string; session_id: string }> {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref, slot: 'warmup', order: 0 },
        { ref: 'tower-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    return { token: bridgeTokenOf(group.seq[0]), session_id: group.session_id };
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
  });

  it('صدور توکن پل هنگام ساخت گروه با آیتم arcade: پارامترهای bridge/ai در url و ردیف هش‌شده با انقضای ۱۲۰ دقیقه', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'stop-signal-fa', slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    group1 = dataOf<GroupBody>(res);
    expect(group1.seq.map((a) => a.type)).toEqual(['arcade', 'arcade']);
    token0 = bridgeTokenOf(group1.seq[0]);
    token1 = bridgeTokenOf(group1.seq[1]);
    expect(group1.seq[0].url).toContain(`bridge=${token0}&ai=0`);
    expect(group1.seq[1].url).toContain(`bridge=${token1}&ai=1`);
    expect(group1.seq.every((a) => a.token === null && a.no_record)).toBe(true);
    const rows = A.sql
      .prepare(`SELECT * FROM arcade_bridge_tokens WHERE group_id = ? ORDER BY activity_index`)
      .all(group1.session_id) as unknown as BridgeTokenRow[];
    expect(rows.length).toBe(2);
    expect(rows[0].token_hash).toBe(sha256(token0));
    expect(rows[1].token_hash).toBe(sha256(token1));
    expect(rows[0].game_slug).toBe('stop-signal-fa');
    expect(rows[0].activity_index).toBe(0);
    expect(rows[0].child_id).toBe(kid);
    expect(rows[0].issued_by).toBe(MANAGER_ID);
    expect(rows[0].revoked_at).toBeNull();
    const ttlMs = Date.parse(rows[0].expires_at) - Date.now();
    expect(ttlMs).toBeGreaterThan(119 * 60000);
    expect(ttlMs).toBeLessThanOrEqual(121 * 60000);
  });

  it('POST موفق بارنامهٔ ترمز نتیجه را ثبت می‌کند، audit می‌نویسد و در sessionGroupResults با فیلد result ظاهر می‌شود', async () => {
    const res = await anon.post(`/api/arcade/${token0}/results`, stopSignalPayload());
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('stop-signal-fa');
    expect(saved.group_id).toBe(group1.session_id);
    expect(saved.child_id).toBe(kid);
    expect(saved.activity_index).toBe(0);
    expect(saved.end_state).toBe('completed');
    expect(saved.duration_ms).toBe(214350);
    expect(saved.score_raw).toBe(2);
    expect(saved.age_years).toBe(8);
    expect(saved.metrics_version).toBe('1');
    expect(JSON.parse(saved.metrics_json)).toMatchObject({ ssrt_ms: 187, stop_rate: 0.727, stars: 2, passed: 1 });
    firstRowId = saved.id;
    firstUpdatedAt = saved.updated_at;
    const auditRow = A.sql
      .prepare(`SELECT action, actor_id FROM audit_log WHERE action = 'game_arcade_result_report' AND resource_id = ?`)
      .get(saved.id) as { action: string; actor_id: string } | undefined;
    expect(auditRow?.action).toBe('game_arcade_result_report');
    expect(auditRow?.actor_id).toBe(MANAGER_ID);
    const withQueue = await mgr.get(`/api/games/session-links/${group1.session_id}/results${queueParam([
      { ref: 'stop-signal-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(withQueue.status).toBe(200);
    const body = dataOf<ResultsBody>(withQueue);
    expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
      ['stop-signal-fa', 'arcade', false],
      ['pursuit-rotor-fa', 'arcade', true]
    ]);
    expect(body.items[0].result?.duration_ms).toBe(214350);
    expect(body.items[0].result?.game_slug).toBe('stop-signal-fa');
    expect(body.items[1].result).toBeNull();
  });

  it('POST با توکن منقضی خطای ۴۰۹ فارسی می‌دهد', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'memory-match-fa', slot: 'warmup', order: 0 },
        { ref: 'tower-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    const group2 = dataOf<GroupBody>(res);
    const token = bridgeTokenOf(group2.seq[0]);
    const past = new Date(Date.now() - 60000).toISOString();
    A.sql.prepare(`UPDATE arcade_bridge_tokens SET expires_at = ? WHERE group_id = ?`).run(past, group2.session_id);
    const post = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload({ game_slug: 'memory-match-fa' }));
    expect(post.status).toBe(409);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('CONFLICT');
    expect(body.message).toContain('منقضی');
  });

  it('POST با game_slug ناهم‌خوان با توکن، خطای اعتبارسنجی فارسی می‌دهد و ردیف نتیجه نمی‌نویسد', async () => {
    const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    const post = await anon.post(`/api/arcade/${token0}/results`, stopSignalPayload({ game_slug: 'vigilance-fa' }));
    expect(post.status).toBe(400);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('هم‌خوان');
    const after = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    expect(after.n).toBe(before.n);
    const badLevel = await anon.post(`/api/arcade/${token0}/results`, stopSignalPayload({ level_index: 0 }));
    expect(badLevel.status).toBe(400);
    expect((badLevel.body as { error: string }).error).toBe('VALIDATION_ERROR');
  });

  it('upsert دوم همان گروه+بازی همان ردیف را به‌روزرسانی می‌کند: آخرین‌نویس برنده با id ثابت', async () => {
    const res = await anon.post(`/api/arcade/${token0}/results`, stopSignalPayload(
      { duration_ms: 301234, score_raw: 3 },
      { stars: 3, passed: 1, ssrt_ms: null }
    ));
    expect(res.status).toBe(200);
    const second = dataOf<ArcadeResultData>(res);
    expect(second.id).toBe(firstRowId);
    expect(second.duration_ms).toBe(301234);
    expect(second.score_raw).toBe(3);
    const metrics = JSON.parse(second.metrics_json);
    expect(metrics.stars).toBe(3);
    expect(metrics.ssrt_ms).toBeNull();
    const rows = A.sql
      .prepare(`SELECT * FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
      .all(group1.session_id, 'stop-signal-fa') as unknown as ArcadeResultData[];
    expect(rows.length).toBe(1);
    expect(rows[0].updated_at >= firstUpdatedAt).toBe(true);
    const withQueue = await mgr.get(`/api/games/session-links/${group1.session_id}/results${queueParam([
      { ref: 'stop-signal-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(dataOf<ResultsBody>(withQueue).items[0].result?.duration_ms).toBe(301234);
  });

  it('ابطال گروه توکن‌های arcade همان گروه را باطل می‌کند و POST بعدی خطای ۴۰۹ می‌دهد', async () => {
    const rev = await mgr.post(`/api/games/session-links/${group1.session_id}/revoke`);
    expect(rev.status).toBe(200);
    expect(dataOf<{ ok: boolean; revoked: number }>(rev)).toEqual({ ok: true, revoked: 2 });
    const rows = A.sql
      .prepare(`SELECT revoked_at FROM arcade_bridge_tokens WHERE group_id = ?`)
      .all(group1.session_id) as unknown as { revoked_at: string | null }[];
    expect(rows.length).toBe(2);
    expect(rows.every((r) => r.revoked_at !== null)).toBe(true);
    const post = await anon.post(`/api/arcade/${token0}/results`, stopSignalPayload());
    expect(post.status).toBe(409);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('CONFLICT');
    expect(body.message).toContain('باطل');
  });

  it('POST مرحلهٔ ۸ ترمز با metrics کامل ثبت می‌شود: سقف تازهٔ level_index تا ۱۶ (رفع S1)', async () => {
    const { token, session_id } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload({ level_index: 8 }));
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('completed');
    expect(saved.duration_ms).toBe(214350);
    expect(JSON.parse(saved.metrics_json)).toMatchObject({ ssrt_ms: 187, stop_rate: 0.727, stars: 2, passed: 1 });
    const row = A.sql
      .prepare(`SELECT end_state FROM arcade_results WHERE id = ? AND group_id = ?`)
      .get(saved.id, session_id) as { end_state: string } | undefined;
    expect(row?.end_state).toBe('completed');
  });

  it('POST abandoned حداقلی پل (level_index null و metrics {}) ثبت می‌شود؛ سنجهٔ جزئی همان دامنهٔ قبلی (رفع S2)', async () => {
    const { token, session_id } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('abandoned');
    expect(saved.duration_ms).toBe(90123);
    expect(saved.score_raw).toBeNull();
    expect(JSON.parse(saved.metrics_json)).toEqual({});
    const partial = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ metrics: { stars: 2, passed: 1 } }));
    expect(partial.status).toBe(200);
    const partialSaved = dataOf<ArcadeResultData>(partial);
    expect(partialSaved.id).toBe(saved.id);
    expect(JSON.parse(partialSaved.metrics_json)).toEqual({ stars: 2, passed: 1 });
    const outOfDomain = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ metrics: { stop_rate: 5 } }));
    expect(outOfDomain.status).toBe(400);
    expect((outOfDomain.body as { error: string }).error).toBe('VALIDATION_ERROR');
  });

  it('POST completed با metrics ناقص رد می‌شود: ۴۰۰ با پیام فارسی روی سنجه‌های غایب', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, {
      schema_version: 1,
      game_slug: 'stop-signal-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 2,
      age_years: 8,
      duration_ms: 120000,
      metrics: { ssrt_valid: 1, stop_rate: 0.5, go_count: 30, stop_count: 10, final_ssd_ms: 300, passed: 1 }
    });
    expect(res.status).toBe(400);
    const body = res.body as { error: string; message: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('نامعتبر');
    const paths = body.details.map((d) => d.path);
    expect(paths).toContain('metrics.ssrt_ms');
    expect(paths).toContain('metrics.stars');
    expect(paths).toContain('metrics.median_go_rt_ms');
    expect(body.details.every((d) => /[\u0600-\u06FF]/.test(d.message))).toBe(true);
  });

  it('POST abandoned بدون duration_ms رد می‌شود: ۴۰۰ و هیچ ردیفی نوشته نمی‌شود', async () => {
    const { token, session_id } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ duration_ms: undefined }));
    expect(res.status).toBe(400);
    const body = res.body as { error: string; message: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('نامعتبر');
    expect(body.details.some((d) => d.path === 'duration_ms' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
    const row = A.sql
      .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
      .get(session_id) as { n: number };
    expect(row.n).toBe(0);
  });
});

describe('مسیر خواندن نتیجه‌های arcade کودک برای پروفایل (arcadeResultsOfChild)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let anon: Api;
  let kid: string;
  let kid2: string;

  const insertResultRow = (i: number, childId: string, createdAt: string): void => {
    A.sql
      .prepare(
        `INSERT INTO arcade_results (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        `row-${childId.slice(0, 8)}-${i}`,
        `group-${childId.slice(0, 8)}-${i}`,
        childId,
        i % 2 === 0 ? 'stop-signal-fa' : 'pursuit-rotor-fa',
        0,
        i === 41 ? 'abandoned' : 'completed',
        200000 + i,
        i === 41 ? null : 2,
        8,
        JSON.stringify({ ssrt_ms: 180 + i, ssrt_valid: 1, stop_rate: 0.5, go_count: 10, stop_count: 4, final_ssd_ms: 300, median_go_rt_ms: 400, stars: 2, passed: 1 }),
        '1',
        createdAt,
        createdAt
      );
  };

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
    kid2 = (await createStudent(mgr)).id;
    for (let i = 0; i < 52; i++) insertResultRow(i, kid, `2020-01-01 10:00:${String(i).padStart(2, '0')}`);
    insertResultRow(90, kid2, '2020-02-02 10:00:00');
  });

  it('endpoint تازه: ردیف‌های کودک با created_at نزولی و سقف ۵۰ و پاسخ data با Cache-Control: no-store', async () => {
    const res = await mgr.get(`/api/games/children/${kid}/arcade-results`);
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const rows = dataOf<ArcadeResultData[]>(res);
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.length).toBe(50);
    const stamps = rows.map((r) => r.created_at);
    expect([...stamps].sort().reverse()).toEqual(stamps);
    expect(rows[0].created_at).toBe('2020-01-01 10:00:51');
    expect(rows[0].child_id).toBe(kid);
    expect(rows[0].game_slug).toBe('pursuit-rotor-fa');
    expect(rows.every((r) => r.child_id === kid)).toBe(true);
    const metrics = JSON.parse(rows[0].metrics_json);
    expect(metrics).toMatchObject({ ssrt_ms: 231, ssrt_valid: 1, stop_rate: 0.5, stars: 2 });
    expect(JSON.stringify(metrics)).not.toContain('answer');
    expect(rows.some((r) => r.end_state === 'abandoned')).toBe(true);
  });

  it('نقش‌های مشاهدهٔ پروفایل مجازند: منیجر و منشی ۲۰۰؛ بدون احراز ۴۰۱؛ کودک ناشناس ۴۰۴', async () => {
    const okSec = await sec.get(`/api/games/children/${kid}/arcade-results`);
    expect(okSec.status).toBe(200);
    expect(dataOf<ArcadeResultData[]>(okSec).length).toBe(50);
    const other = await mgr.get(`/api/games/children/${kid2}/arcade-results`);
    expect(other.status).toBe(200);
    const rowsOther = dataOf<ArcadeResultData[]>(other);
    expect(rowsOther.length).toBe(1);
    expect(rowsOther[0].child_id).toBe(kid2);
    const unauthorized = await anon.get(`/api/games/children/${kid}/arcade-results`);
    expect(unauthorized.status).toBe(401);
    const missing = await mgr.get('/api/games/children/ffffffff-ffff-4fff-8fff-ffffffffffff/arcade-results');
    expect(missing.status).toBe(404);
    const body = missing.body as { error: string; message: string };
    expect(body.error).toBe('NOT_FOUND');
    expect(body.message).toContain('کودک');
  });

  it('ردیف‌های ثبت‌شده از مسیر گزارش پل هم در خواندن پروفایل ظاهر می‌شوند (پیوستگی دو مسیر)', async () => {
    const issue = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'stop-signal-fa', slot: 'warmup', order: 0 },
        { ref: 'tower-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(issue.status).toBe(201);
    const group = dataOf<GroupBody>(issue);
    const token = bridgeTokenOf(group.seq[0]);
    const posted = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload());
    expect(posted.status).toBe(200);
    const read = await mgr.get(`/api/games/children/${kid}/arcade-results`);
    const rows = dataOf<ArcadeResultData[]>(read);
    expect(rows.length).toBe(50);
    expect(rows[0].group_id).toBe(group.session_id);
    expect(rows[0].game_slug).toBe('stop-signal-fa');
    expect(rows[0].end_state).toBe('completed');
    expect(JSON.parse(rows[0].metrics_json)).toMatchObject({ ssrt_ms: 187, stop_rate: 0.727, stars: 2, passed: 1 });
  });
});

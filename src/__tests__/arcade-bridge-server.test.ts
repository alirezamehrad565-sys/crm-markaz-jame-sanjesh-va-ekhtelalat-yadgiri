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

/* موج ۱.۲۷.۱۷۹ — مُهر لایه زمان سروری (ctx_server_elapsed_ms/ctx_timing_ok و دوقلوهای sd_)
   از بدنه سنجه‌های خودِ بازی جدا می‌شود تا ادعای تساوی دقیق فقط سنجه‌ها را بپوشاند؛
   خودِ مُهر در describe اختصاصی «لایه زمان سروری» ادعا می‌شود. */
function stripTimingStamp(metrics: Record<string, unknown>): Record<string, unknown> {
  const { ctx_server_elapsed_ms, ctx_timing_ok, sd_ctx_server_elapsed_ms, sd_ctx_timing_ok, ...rest } = metrics;
  return rest;
}

function stampOf(metricsJson: string): { elapsed: unknown; ok: unknown } {
  const m = JSON.parse(metricsJson) as Record<string, unknown>;
  return { elapsed: m.ctx_server_elapsed_ms, ok: m.ctx_timing_ok };
}

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex');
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
    game_slug: 'trail-fa',
    level_index: null,
    end_state: 'abandoned',
    score_raw: null,
    age_years: null,
    duration_ms: 90123,
    metrics: {},
    ...overrides
  };
}

function alertnessPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'alertness-fa',
    level_index: 4,
    end_state: 'completed',
    score_raw: 3,
    age_years: 8,
    duration_ms: 195000,
    metrics: {
      srt_median_ms: 876, srt_fastest_ms: 512, srt_omissions: 3, srt_trials: 40, srt_omission_rate: 0.075, stars: 2, passed: 1,
      srt_rounds: [{ median_ms: 900, fastest_ms: 520, count: 20, omissions: 2 }, { median_ms: 850, fastest_ms: 512, count: 20, omissions: 1 }],
      ...metricsOverrides
    },
    ...overrides
  };
}

function pursuitPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'pursuit-rotor-fa',
    level_index: 5,
    end_state: 'completed',
    score_raw: 63,
    age_years: 8,
    duration_ms: 210000,
    metrics: {
      pr_on_target_mean: 63.5, pr_on_target_round1: 58, pr_on_target_round2: 69, stars: 2, passed: 1,
      ...metricsOverrides
    },
    ...overrides
  };
}

function spatialNbackPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'spatial-nback-fa',
    level_index: 4,
    end_state: 'completed',
    score_raw: 34,
    age_years: 8,
    duration_ms: 225000,
    metrics: {
      nb_n_level: 2, nb_scored: 40, nb_correct: 34, nb_hits: 32, nb_misses: 4, nb_false_alarms: 4, nb_accuracy: 0.85, passed: 1,
      ...metricsOverrides
    },
    ...overrides
  };
}

function trailPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'trail-fa',
    level_index: 5,
    end_state: 'completed',
    score_raw: 3,
    age_years: 8,
    duration_ms: 150000,
    metrics: {
      tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 20, stars: 2, passed: 1,
      ...metricsOverrides
    },
    ...overrides
  };
}

function vigilancePayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'vigilance-fa',
    level_index: 6,
    end_state: 'completed',
    score_raw: 3,
    age_years: 8,
    duration_ms: 300000,
    metrics: {
      vg_hits: 42, vg_commissions: 3, vg_omissions: 2, vg_nogo: 20, vg_inhib_rate: 0.85, vg_omission_rate: 0.048, stars: 3, passed: 1,
      vg_rounds: [{ h: 21, c: 1, o: 1, n: 10, g: 30 }, { h: 21, c: 2, o: 1, n: 10, g: 30 }],
      ...metricsOverrides
    },
    ...overrides
  };
}

describe('پل نتیجه arcade سمت سرور: صدور توکن، گزارش نتیجه، انقضا، ابطال و upsert (ARCADE-BRIDGE-DESIGN بند ۳)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let group1: GroupBody;
  let token0: string;
  let token1: string;
  let firstRowId: string;
  let firstUpdatedAt: string;

  async function issueBridgeToken(ref = 'trail-fa'): Promise<{ token: string; session_id: string }> {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref, slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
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
        { ref: 'trail-fa', slot: 'warmup', order: 0 },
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
    expect(rows[0].game_slug).toBe('trail-fa');
    expect(rows[0].activity_index).toBe(0);
    expect(rows[0].child_id).toBe(kid);
    expect(rows[0].issued_by).toBe(MANAGER_ID);
    expect(rows[0].revoked_at).toBeNull();
    const ttlMs = Date.parse(rows[0].expires_at) - Date.now();
    expect(ttlMs).toBeGreaterThan(119 * 60000);
    expect(ttlMs).toBeLessThanOrEqual(121 * 60000);
  });

  it('POST موفق بارنامه مسیر پیوند نتیجه را ثبت می‌کند، audit می‌نویسد و در sessionGroupResults با فیلد result ظاهر می‌شود', async () => {
    const res = await anon.post(`/api/arcade/${token0}/results`, trailPayload());
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('trail-fa');
    expect(saved.group_id).toBe(group1.session_id);
    expect(saved.child_id).toBe(kid);
    expect(saved.activity_index).toBe(0);
    expect(saved.end_state).toBe('completed');
    expect(saved.duration_ms).toBe(150000);
    expect(saved.score_raw).toBe(3);
    expect(saved.age_years).toBe(8);
    expect(saved.metrics_version).toBe('1');
    expect(JSON.parse(saved.metrics_json)).toMatchObject({ tr_wrong_taps: 2, tr_steps_total: 20, stars: 2, passed: 1 });
    firstRowId = saved.id;
    firstUpdatedAt = saved.updated_at;
    const auditRow = A.sql
      .prepare(`SELECT action, actor_id FROM audit_log WHERE action = 'game_arcade_result_report' AND resource_id = ?`)
      .get(saved.id) as { action: string; actor_id: string } | undefined;
    expect(auditRow?.action).toBe('game_arcade_result_report');
    expect(auditRow?.actor_id).toBe(MANAGER_ID);
    const withQueue = await mgr.get(`/api/games/session-links/${group1.session_id}/results${queueParam([
      { ref: 'trail-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(withQueue.status).toBe(200);
    const body = dataOf<ResultsBody>(withQueue);
    expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
      ['trail-fa', 'arcade', false],
      ['pursuit-rotor-fa', 'arcade', true]
    ]);
    expect(body.items[0].result?.duration_ms).toBe(150000);
    expect(body.items[0].result?.game_slug).toBe('trail-fa');
    expect(body.items[1].result).toBeNull();
  });

  it('POST با توکن منقضی خطای ۴۰۹ فارسی می‌دهد', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    const group2 = dataOf<GroupBody>(res);
    const token = bridgeTokenOf(group2.seq[0]);
    const past = new Date(Date.now() - 60000).toISOString();
    A.sql.prepare(`UPDATE arcade_bridge_tokens SET expires_at = ? WHERE group_id = ?`).run(past, group2.session_id);
    const post = await anon.post(`/api/arcade/${token}/results`, alertnessPayload());
    expect(post.status).toBe(409);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('CONFLICT');
    expect(body.message).toContain('منقضی');
  });

  it('POST با game_slug ناهم‌خوان با توکن، خطای اعتبارسنجی فارسی می‌دهد و ردیف نتیجه نمی‌نویسد', async () => {
    const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    const post = await anon.post(`/api/arcade/${token0}/results`, alertnessPayload());
    expect(post.status).toBe(400);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('هم‌خوان');
    const after = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    expect(after.n).toBe(before.n);
    const badLevel = await anon.post(`/api/arcade/${token0}/results`, trailPayload({ level_index: 0 }));
    expect(badLevel.status).toBe(400);
    expect((badLevel.body as { error: string }).error).toBe('VALIDATION_ERROR');
  });

  it('نخستین run کامل نشست (۱.۲۷.۱۷۸): گزارش کامل دوم پذیرفته می‌شود ولی ردیفِ کاملِ نخست منجمد می‌ماند — رونویسی خط پایه با run تمرینی/بررسی بسته شد', async () => {
    const res = await anon.post(`/api/arcade/${token0}/results`, trailPayload(
      { duration_ms: 301234, score_raw: 3 },
      { stars: 3, passed: 1, tr_wrong_taps: 1 }
    ));
    expect(res.status).toBe(200);
    const second = dataOf<ArcadeResultData>(res);
    expect(second.id).toBe(firstRowId);
    expect(second.end_state).toBe('completed');
    expect(second.duration_ms).toBe(150000);
    expect(second.score_raw).toBe(3);
    const metrics = JSON.parse(second.metrics_json);
    expect(metrics.stars).toBe(2);
    expect(metrics.tr_wrong_taps).toBe(2);
    expect(second.updated_at).toBe(firstUpdatedAt);
    const rows = A.sql
      .prepare(`SELECT * FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
      .all(group1.session_id, 'trail-fa') as unknown as ArcadeResultData[];
    expect(rows.length).toBe(1);
    expect(rows[0].updated_at).toBe(firstUpdatedAt);
    const withQueue = await mgr.get(`/api/games/session-links/${group1.session_id}/results${queueParam([
      { ref: 'trail-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(dataOf<ResultsBody>(withQueue).items[0].result?.duration_ms).toBe(150000);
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
    const post = await anon.post(`/api/arcade/${token0}/results`, trailPayload());
    expect(post.status).toBe(409);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('CONFLICT');
    expect(body.message).toContain('باطل');
  });

  it('POST در سقف مرحله مسیر پیوند با metrics کامل ثبت می‌شود: level_index تا ۵ (سقف قاعده زنده trail)', async () => {
    const { token, session_id } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, trailPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('completed');
    expect(saved.duration_ms).toBe(150000);
    expect(JSON.parse(saved.metrics_json)).toMatchObject({ tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 20, stars: 2, passed: 1 });
    const row = A.sql
      .prepare(`SELECT end_state FROM arcade_results WHERE id = ? AND group_id = ?`)
      .get(saved.id, session_id) as { end_state: string } | undefined;
    expect(row?.end_state).toBe('completed');
  });

  it('POST abandoned حداقلی پل (level_index null و metrics {}) ثبت می‌شود؛ سنجه جزئی همان دامنه قبلی (رفع S2)', async () => {
    const { token, session_id } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('abandoned');
    expect(saved.duration_ms).toBe(90123);
    expect(saved.score_raw).toBeNull();
    const firstMetrics = JSON.parse(saved.metrics_json) as Record<string, unknown>;
    expect(stripTimingStamp(firstMetrics)).toEqual({});
    expect(typeof stampOf(saved.metrics_json).elapsed).toBe('number');
    expect(stampOf(saved.metrics_json).ok).toBe(false); /* duration ۹۰s در برابر پنجره چندمیلی‌ثانیه‌ای آزمون — مُهر صادقانه ناسازگار */
    const partial = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ metrics: { stars: 2, passed: 1 } }));
    expect(partial.status).toBe(200);
    const partialSaved = dataOf<ArcadeResultData>(partial);
    expect(partialSaved.id).toBe(saved.id);
    expect(stripTimingStamp(JSON.parse(partialSaved.metrics_json) as Record<string, unknown>)).toEqual({ stars: 2, passed: 1 });
    /* موج ۱.۲۷.۱۷۶ — کلید بیرون از دامنه مسیر پیوند: st_wrong_taps در اسکیمای مشترک هست اما در فهرست حذف trail نیست */
    const outOfDomain = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ metrics: { st_wrong_taps: 9999 } }));
    expect(outOfDomain.status).toBe(400);
    expect((outOfDomain.body as { error: string }).error).toBe('VALIDATION_ERROR');
  });

  it('POST completed با metrics ناقص رد می‌شود: ۴۰۰ با پیام فارسی روی سنجه‌های غایب', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, {
      schema_version: 1,
      game_slug: 'trail-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 2,
      age_years: 8,
      duration_ms: 120000,
      metrics: { tr_long_pauses: 1, tr_steps_total: 12, passed: 1 }
    });
    expect(res.status).toBe(400);
    const body = res.body as { error: string; message: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('نامعتبر');
    const paths = body.details.map((d) => d.path);
    expect(paths).toContain('metrics.tr_wrong_taps');
    expect(paths).toContain('metrics.stars');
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

  it('بارنامه طلایی مسیر پیوند عیناً مانند قبل پارس می‌شود و قواعد سخت trail پابرجاست', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, trailPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(stripTimingStamp(JSON.parse(saved.metrics_json) as Record<string, unknown>)).toEqual({
      tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 20, stars: 2, passed: 1
    });
    const badTaps = await anon.post(`/api/arcade/${token}/results`, trailPayload({}, { tr_wrong_taps: 999 }));
    expect(badTaps.status).toBe(400);
    expect((badTaps.body as { error: string }).error).toBe('VALIDATION_ERROR');
    const overStars = await anon.post(`/api/arcade/${token}/results`, trailPayload({ score_raw: 5 }));
    expect(overStars.status).toBe(400);
    const body = overStars.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
  });

  it('عدم‌پذیرش score_raw در abandoned (قرارداد §5-۴ — برچه ترمز به trail منتقل شد): ۴۰۰ با path score_raw و پیام فارسی', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ score_raw: 4 }));
    expect(res.status).toBe(400);
    const body = res.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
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
        i % 2 === 0 ? 'trail-fa' : 'pursuit-rotor-fa',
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

  it('نقش‌های مشاهده پروفایل مجازند: منیجر و منشی ۲۰۰؛ بدون احراز ۴۰۱؛ کودک ناشناس ۴۰۴', async () => {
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
        { ref: 'trail-fa', slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(issue.status).toBe(201);
    const group = dataOf<GroupBody>(issue);
    const token = bridgeTokenOf(group.seq[0]);
    const posted = await anon.post(`/api/arcade/${token}/results`, trailPayload());
    expect(posted.status).toBe(200);
    const read = await mgr.get(`/api/games/children/${kid}/arcade-results`);
    const rows = dataOf<ArcadeResultData[]>(read);
    expect(rows.length).toBe(50);
    expect(rows[0].group_id).toBe(group.session_id);
    expect(rows[0].game_slug).toBe('trail-fa');
    expect(rows[0].end_state).toBe('completed');
    expect(JSON.parse(rows[0].metrics_json)).toMatchObject({ tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 20, stars: 2, passed: 1 });
  });
});

const FIVE_GAME_FOREIGN_VALUE_OF: Record<string, number> = {
  ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.5, go_count: 20, stop_count: 8, final_ssd_ms: 300, median_go_rt_ms: 450,
  srt_median_ms: 800, srt_fastest_ms: 400, srt_omissions: 2, srt_trials: 30, srt_omission_rate: 0.1,
  pr_on_target_mean: 50, pr_on_target_round1: 45, pr_on_target_round2: 55,
  nb_n_level: 1, nb_scored: 20, nb_correct: 15, nb_hits: 12, nb_misses: 3, nb_false_alarms: 5, nb_accuracy: 0.75,
  tr_wrong_taps: 3, tr_long_pauses: 2, tr_steps_total: 12,
  vg_hits: 30, vg_commissions: 4, vg_omissions: 3, vg_nogo: 15, vg_inhib_rate: 0.8, vg_omission_rate: 0.1,
  stars: 2, passed: 1
};

const FIVE_GAME_SUITES: Array<{
  slug: string;
  payload: (overrides?: Record<string, unknown>, metricsOverrides?: Record<string, unknown>) => Record<string, unknown>;
  ownKeys: string[];
  completedKeys: string[];
  scoreCap: number;
  levelCap: number;
  chain?: boolean;
}> = [
  {
    slug: 'alertness-fa',
    payload: alertnessPayload,
    ownKeys: ['srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'srt_rounds'],
    completedKeys: ['srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'srt_rounds', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 11,
    chain: true
  },
  {
    slug: 'pursuit-rotor-fa',
    payload: pursuitPayload,
    ownKeys: ['pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2'],
    completedKeys: ['pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars', 'passed'],
    scoreCap: 100,
    levelCap: 13
  },
  {
    slug: 'spatial-nback-fa',
    payload: spatialNbackPayload,
    ownKeys: ['nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy'],
    completedKeys: ['nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'passed'],
    scoreCap: 200,
    /* موج ۱.۲۸.۱۴ — سقف قهرمان چهارپشتی: نردبان ۱۱ مرحله‌ای */
    levelCap: 11
  },
  {
    slug: 'trail-fa',
    payload: trailPayload,
    ownKeys: ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total'],
    completedKeys: ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 11
  },
  {
    slug: 'vigilance-fa',
    payload: vigilancePayload,
    ownKeys: ['vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'vg_rounds'],
    completedKeys: ['vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'vg_rounds', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 11
  }
];

const FIVE_GAME_ALL_METRIC_KEYS = Object.keys(FIVE_GAME_FOREIGN_VALUE_OF);

for (const suite of FIVE_GAME_SUITES) {
  const foreignKeys = FIVE_GAME_ALL_METRIC_KEYS.filter((k) => !suite.completedKeys.includes(k));

  describe(`اسکیمای پنج‌بازی پارادایم قدیمی سمت سرور برای ${suite.slug}: سقف‌های superRefine، اجباری‌شدن completed و حذف کلید بیگانه (ARCADE-RECONNECT-DESIGN بند ۲ و ۴)`, () => {
    let A: ReturnType<typeof createTestApp>;
    let mgr: Api;
    let anon: Api;
    let kid: string;

    async function issueGameToken(ref = suite.slug): Promise<{ token: string; session_id: string }> {
      const res = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref, slot: 'warmup', order: 0 },
          { ref: ref === 'vigilance-fa' ? 'trail-fa' : 'vigilance-fa', slot: 'closing', order: 1 }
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

    it('POST طلایی completed: کلیدهای اختصاصی و مشترک دقیقاً در metrics_json ثبت می‌شوند، audit می‌نویسد و metrics_version ۱ است', async () => {
      const { token, session_id } = await issueGameToken();
      const res = await anon.post(`/api/arcade/${token}/results`, suite.payload());
      expect(res.status).toBe(200);
      expect(res.cacheControl).toBe('no-store');
      const saved = dataOf<ArcadeResultData>(res);
      expect(saved.game_slug).toBe(suite.slug);
      expect(saved.group_id).toBe(session_id);
      expect(saved.child_id).toBe(kid);
      expect(saved.activity_index).toBe(0);
      expect(saved.end_state).toBe('completed');
      expect(saved.score_raw).toBe(suite.payload().score_raw as number);
      expect(saved.age_years).toBe(8);
      expect(saved.metrics_version).toBe('1');
      const goldenMetrics = JSON.parse(saved.metrics_json) as Record<string, unknown>;
      expect(stripTimingStamp(goldenMetrics)).toEqual(suite.payload().metrics);
      expect(typeof goldenMetrics.ctx_server_elapsed_ms).toBe('number');
      expect(goldenMetrics.ctx_timing_ok).toBe(false); /* دوز بزرگ بارنامه طلایی در پنجره آزمون ناسازگار است */
      const auditRow = A.sql
        .prepare(`SELECT action, actor_id FROM audit_log WHERE action = 'game_arcade_result_report' AND resource_id = ?`)
        .get(saved.id) as { action: string; actor_id: string } | undefined;
      expect(auditRow?.action).toBe('game_arcade_result_report');
      expect(auditRow?.actor_id).toBe(MANAGER_ID);
    });

    it('POST completed با غیبت تک‌تک کلیدهای اجباری رد می‌شود: ۴۰۰ با مسیر درست و پیام فارسی «اجباری» و هیچ ردیفی نوشته نمی‌شود', async () => {
      const { token, session_id } = await issueGameToken();
      const responses = [];
      for (const key of suite.completedKeys) {
        const base = suite.payload();
        const metrics = { ...(base.metrics as Record<string, unknown>) };
        delete metrics[key];
        responses.push(await anon.post(`/api/arcade/${token}/results`, { ...base, metrics }));
      }
      expect(responses.every((r) => r.status === 400)).toBe(true);
      const bodies = responses.map((r) => r.body as { error: string; details: Array<{ path: string; message: string }> });
      expect(bodies.every((b) => b.error === 'VALIDATION_ERROR')).toBe(true);
      for (let i = 0; i < suite.completedKeys.length; i++) {
        const hit = bodies[i].details.find((d) => d.path === `metrics.${suite.completedKeys[i]}`);
        expect(hit).toBeDefined();
        expect(hit!.message).toContain('اجباری');
      }
      const row = A.sql
        .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
        .get(session_id) as { n: number };
      expect(row.n).toBe(0);
    });

    it('سقف امتیاز خام: score_raw بالای سقف رد می‌شود با مسیر score_raw و پیام فارسی (هر دو end_state)', async () => {
      const { token } = await issueGameToken();
      const overCompleted = await anon.post(`/api/arcade/${token}/results`, suite.payload({ score_raw: suite.scoreCap + 1 }));
      expect(overCompleted.status).toBe(400);
      const overBody = overCompleted.body as { error: string; details: Array<{ path: string; message: string }> };
      expect(overBody.error).toBe('VALIDATION_ERROR');
      expect(overBody.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
      const overAbandoned = await anon.post(`/api/arcade/${token}/results`, suite.payload({ end_state: 'abandoned', level_index: null, score_raw: suite.scoreCap + 1, metrics: {} }));
      expect(overAbandoned.status).toBe(400);
      const overAbandonedBody = overAbandoned.body as { error: string; details: Array<{ path: string; message: string }> };
      expect(overAbandonedBody.error).toBe('VALIDATION_ERROR');
      expect(overAbandonedBody.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
    });

    it('سقف مرحله: level_index بالای سقف بازی رد می‌شود با مسیر level_index و پیام فارسی؛ level_index مرزی پذیرفته است', async () => {
      const { token, session_id } = await issueGameToken();
      const over = await anon.post(`/api/arcade/${token}/results`, suite.payload({ level_index: suite.levelCap + 1 }));
      expect(over.status).toBe(400);
      const body = over.body as { error: string; details: Array<{ path: string; message: string }> };
      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.details.some((d) => d.path === 'level_index' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
      const row = A.sql
        .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
        .get(session_id) as { n: number };
      expect(row.n).toBe(0);
      const atCap = await anon.post(`/api/arcade/${token}/results`, suite.payload({ level_index: suite.levelCap }));
      expect(atCap.status).toBe(200);
    });

    it('ناهم‌خوانی اسلاگ/توکن سه‌ضلعی: بارنامه بازی روی توکن بازی دیگر ۴۰۰ با پیام «هم‌خوان» می‌دهد و ردیفی نمی‌نویسد', async () => {
      const other = await issueGameToken(suite.slug === 'vigilance-fa' ? 'trail-fa' : 'vigilance-fa');
      const own = await issueGameToken();
      const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
      const mismatched = await anon.post(`/api/arcade/${other.token}/results`, suite.payload());
      expect(mismatched.status).toBe(400);
      const body = mismatched.body as { error: string; message: string };
      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.message).toContain('هم‌خوان');
      /* موج ۱.۲۷.۱۷۶ — جهت دوم ناهم‌خوانی: بارنامه بازیِ دیگر روی توکن خودِ suite */
      const reverse = await anon.post(`/api/arcade/${own.token}/results`, suite.slug === 'vigilance-fa' ? trailPayload() : vigilancePayload());
      expect(reverse.status).toBe(400);
      expect((reverse.body as { message: string }).message).toContain('هم‌خوان');
      const after = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
      expect(after.n).toBe(before.n);
      const ownRows = A.sql
        .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
        .get(own.session_id) as { n: number };
      expect(ownRows.n).toBe(0);
    });

    it('نخستین run کامل نشست (۱.۲۷.۱۷۸): کامل پس از abandoned ارتقا می‌نویسد و کاملِ دوم منجمد می‌ماند — id ثابت', async () => {
      const { token, session_id } = await issueGameToken();
      const abandonedRes = await anon.post(`/api/arcade/${token}/results`, suite.payload({ end_state: 'abandoned', level_index: null, score_raw: null, metrics: {} }));
      expect(abandonedRes.status).toBe(200);
      expect(dataOf<ArcadeResultData>(abandonedRes).end_state).toBe('abandoned');
      const firstRes = await anon.post(`/api/arcade/${token}/results`, suite.payload());
      expect(firstRes.status).toBe(200);
      const firstRow = A.sql
        .prepare(`SELECT id, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { id: string; updated_at: string };
      expect(dataOf<ArcadeResultData>(firstRes).end_state).toBe('completed');
      const secondRes = await anon.post(`/api/arcade/${token}/results`, suite.payload({ duration_ms: 345678, score_raw: suite.scoreCap - 1 }));
      expect(secondRes.status).toBe(200);
      const second = dataOf<ArcadeResultData>(secondRes);
      expect(second.id).toBe(dataOf<ArcadeResultData>(firstRes).id);
      expect(second.end_state).toBe('completed');
      expect(second.duration_ms).toBe(suite.payload().duration_ms);
      expect(second.score_raw).toBe(suite.payload().score_raw);
      const secondRow = A.sql
        .prepare(`SELECT id, metrics_json, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { id: string; metrics_json: string; updated_at: string };
      expect(secondRow.id).toBe(firstRow.id);
      expect(stripTimingStamp(JSON.parse(secondRow.metrics_json) as Record<string, unknown>)).toEqual(suite.payload().metrics);
      expect(secondRow.updated_at).toBe(firstRow.updated_at);
      const rows = A.sql
        .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { n: number };
      expect(rows.n).toBe(1);
    });

    it('abandoned حداقلی پل (level_index null و metrics {}) ثبت می‌شود با end_state abandoned', async () => {
      const { token, session_id } = await issueGameToken();
      const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: suite.slug }));
      expect(res.status).toBe(200);
      const saved = dataOf<ArcadeResultData>(res);
      expect(saved.game_slug).toBe(suite.slug);
      expect(saved.group_id).toBe(session_id);
      expect(saved.end_state).toBe('abandoned');
      expect(saved.score_raw).toBeNull();
      expect(stripTimingStamp(JSON.parse(saved.metrics_json) as Record<string, unknown>)).toEqual({});
    });

    it('حذف کلید بیگانه (قرارداد §5-۱۲): هر کلید سنجه بازی دیگر پیش از ذخیره حذف می‌شود و فقط کلیدهای خود بازی می‌مانند', async () => {
      const { token, session_id } = await issueGameToken();
      const foreignMetrics: Record<string, unknown> = {};
      for (const key of foreignKeys) foreignMetrics[key] = FIVE_GAME_FOREIGN_VALUE_OF[key];
      const res = await anon.post(`/api/arcade/${token}/results`, suite.payload({}, foreignMetrics));
      expect(res.status).toBe(200);
      const savedMetrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json) as Record<string, unknown>;
      expect(stripTimingStamp(savedMetrics)).toEqual(suite.payload().metrics);
      for (const key of foreignKeys) {
        expect(savedMetrics).not.toHaveProperty(key);
      }
      const row = A.sql
        .prepare(`SELECT metrics_json FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { metrics_json: string };
      expect(stripTimingStamp(JSON.parse(row.metrics_json) as Record<string, unknown>)).toEqual(suite.payload().metrics);
    });

    if (suite.chain) {
      it('زنجیره کامل: نتیجه در خلاصه نشست و پروفایل کودک می‌آید و پس از ابطال POST رد می‌شود', async () => {
        const { token, session_id } = await issueGameToken();
        const posted = await anon.post(`/api/arcade/${token}/results`, suite.payload());
        expect(posted.status).toBe(200);
        const withQueue = await mgr.get(`/api/games/session-links/${session_id}/results${queueParam([
          { ref: suite.slug, slot: 'warmup', order: 0, type: 'arcade' },
          { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
        ])}`);
        expect(withQueue.status).toBe(200);
        const body = dataOf<ResultsBody>(withQueue);
        expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
          [suite.slug, 'arcade', false],
          ['pursuit-rotor-fa', 'arcade', true]
        ]);
        expect(body.items[0].result?.game_slug).toBe(suite.slug);
        expect(stripTimingStamp(JSON.parse(body.items[0].result!.metrics_json) as Record<string, unknown>)).toEqual(suite.payload().metrics);
        const profile = await mgr.get(`/api/games/children/${kid}/arcade-results`);
        const rows = dataOf<ArcadeResultData[]>(profile);
        const ownRow = rows.find((r) => r.game_slug === suite.slug && r.group_id === session_id);
        expect(ownRow).toBeDefined();
        expect(stripTimingStamp(JSON.parse(ownRow!.metrics_json) as Record<string, unknown>)).toEqual(suite.payload().metrics);
        const rev = await mgr.post(`/api/games/session-links/${session_id}/revoke`);
        expect(rev.status).toBe(200);
        const after = await anon.post(`/api/arcade/${token}/results`, suite.payload());
        expect(after.status).toBe(409);
        expect((after.body as { message: string }).message).toContain('باطل');
      });
    }
  });
}

/* موج ۱.۲۷.۱۷۹ — لایه زمان سروری (W2 دور ۸، قلم ۵): پنجره مشاهده‌شده سرور از صدور توکن پل
   تا وصول گزارش، کنار زمان ادعایی کلاینت می‌نشیند؛ صلاحیت فقط با ctx_timing_ok ثبت می‌شود —
   هیچ گزارشی به‌دلیل زمان رد نمی‌شود (فقط-افزودنی). شولته جدولی/چرخان و دنبال‌رو با این پشتوانه
   به باتری خط پایه می‌آیند. */
describe('لایه زمان سروری (موج ۱.۲۷.۱۷۹ — W2 قلم ۵)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;

  async function issueTokenFor(ref: string): Promise<{ token: string; session_id: string }> {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref, slot: 'warmup', order: 0 }]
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

  it('زمان ادعایی درون پنجره سرور: ctx_timing_ok=true و elapsed عدد نامنفی است', async () => {
    const { token } = await issueTokenFor('trail-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({
      duration_ms: 0,
      metrics: { stars: 2, passed: 1 }
    }));
    expect(res.status).toBe(200);
    const metrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json) as Record<string, unknown>;
    expect(metrics.ctx_timing_ok).toBe(true);
    expect(typeof metrics.ctx_server_elapsed_ms).toBe('number');
    expect(metrics.ctx_server_elapsed_ms as number).toBeGreaterThanOrEqual(0);
  });

  it('زمان ادعایی بزرگ‌تر از پنجره سرور: گزارش رد نمی‌شود — صادقانه ctx_timing_ok=false', async () => {
    const { token } = await issueTokenFor('trail-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({
      duration_ms: 55000,
      metrics: { stars: 1, passed: 0 }
    }));
    expect(res.status).toBe(200);
    const metrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json) as Record<string, unknown>;
    expect(metrics.ctx_timing_ok).toBe(false);
    expect(metrics.ctx_server_elapsed_ms as number).toBeLessThan(55000);
  });

  it('اسلاگ sd: مُهر با پیشوند sd_ctx_ می‌نشیند و دوقلوی ctx_ ندارد', async () => {
    const { token } = await issueTokenFor('sd-span-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, {
      schema_version: 1,
      game_slug: 'sd-span-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 90,
      age_years: 8,
      duration_ms: 0,
      metrics: { sd_detail: '۸ از ۱۰ درست · فراخنای ۷', sd_level: 7 }
    });
    expect(res.status).toBe(200);
    const metrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json) as Record<string, unknown>;
    expect(metrics.sd_ctx_timing_ok).toBe(true);
    expect(typeof metrics.sd_ctx_server_elapsed_ms).toBe('number');
    expect(metrics).not.toHaveProperty('ctx_timing_ok');
    expect(metrics).not.toHaveProperty('ctx_server_elapsed_ms');
  });

  it('مُهر سرور بر مُهر جعلی کلاینت می‌چربد — کلیدهای مُهرِ ارسالی کلاینت پیش از پارس کنار گذاشته می‌شوند', async () => {
    const { token } = await issueTokenFor('trail-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({
      duration_ms: 0,
      metrics: { stars: 1, passed: 0, ctx_timing_ok: false, ctx_server_elapsed_ms: 123456 }
    }));
    expect(res.status).toBe(200);
    const metrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json) as Record<string, unknown>;
    expect(metrics.ctx_timing_ok).toBe(true);
    expect(metrics.ctx_server_elapsed_ms as number).toBeLessThan(1000);
  });
});

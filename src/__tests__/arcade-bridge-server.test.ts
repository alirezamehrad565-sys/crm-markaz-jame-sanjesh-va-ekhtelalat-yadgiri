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

function adadkhanehPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: '2048-fa',
    level_index: 3,
    end_state: 'completed',
    score_raw: 1240,
    age_years: 8,
    duration_ms: 183000,
    metrics: {
      best_tile: 128, moves_count: 234, stars: 2, passed: 1,
      ...metricsOverrides
    },
    ...overrides
  };
}

function towerPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'tower-fa',
    level_index: 6,
    end_state: 'completed',
    score_raw: 18,
    age_years: 8,
    duration_ms: 240000,
    metrics: {
      moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1,
      ...metricsOverrides
    },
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
      ...metricsOverrides
    },
    ...overrides
  };
}

function memoryMatchPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'memory-match-fa',
    level_index: 6,
    end_state: 'completed',
    score_raw: 8,
    age_years: 8,
    duration_ms: 168000,
    metrics: {
      mm_flips: 23, mm_pairs: 8, mm_phase: 3, passed: 1,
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

function tangramPayload(overrides: Record<string, unknown> = {}, metricsOverrides: Record<string, unknown> = {}) {
  return {
    schema_version: 1,
    game_slug: 'tangram-fa',
    level_index: 6,
    end_state: 'completed',
    score_raw: 6,
    age_years: 8,
    duration_ms: 260000,
    metrics: {
      tg_levels_done: 6, tg_pieces_total: 7, tg_pieces_placed: 7, passed: 1,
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
      ...metricsOverrides
    },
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
    const post = await anon.post(`/api/arcade/${token}/results`, memoryMatchPayload());
    expect(post.status).toBe(409);
    const body = post.body as { error: string; message: string };
    expect(body.error).toBe('CONFLICT');
    expect(body.message).toContain('منقضی');
  });

  it('POST با game_slug ناهم‌خوان با توکن، خطای اعتبارسنجی فارسی می‌دهد و ردیف نتیجه نمی‌نویسد', async () => {
    const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    const post = await anon.post(`/api/arcade/${token0}/results`, towerPayload());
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

  it('POST طلایی عددخانهٔ completed: هر چهار کلید سنجهٔ عددخانه در metrics_json حفظ می‌شود', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('2048-fa');
    expect(saved.group_id).toBe(session_id);
    expect(saved.child_id).toBe(kid);
    expect(saved.end_state).toBe('completed');
    expect(saved.score_raw).toBe(1240);
    expect(saved.metrics_version).toBe('1');
    expect(JSON.parse(saved.metrics_json)).toEqual({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
    expect(saved.activity_index).toBe(0);
    const auditRow = A.sql
      .prepare(`SELECT action, actor_id FROM audit_log WHERE action = 'game_arcade_result_report' AND resource_id = ?`)
      .get(saved.id) as { action: string; actor_id: string } | undefined;
    expect(auditRow?.action).toBe('game_arcade_result_report');
    expect(auditRow?.actor_id).toBe(MANAGER_ID);
  });

  it('POST عددخانهٔ completed ناقص یا بیرون از دامنه رد می‌شود: ۴۰۰ با مسیر درست و هیچ ردیفی نوشته نمی‌شود', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const cases = [
      adadkhanehPayload({ metrics: { moves_count: 234, stars: 2, passed: 1 } }),
      adadkhanehPayload({ level_index: 7 }),
      adadkhanehPayload({ score_raw: 3_000_001 }),
      adadkhanehPayload({}, { moves_count: 0 }),
      adadkhanehPayload({}, { best_tile: 2 })
    ];
    const responses = [];
    for (const payload of cases) {
      responses.push(await anon.post(`/api/arcade/${token}/results`, payload));
    }
    expect(responses.every((r) => r.status === 400)).toBe(true);
    const bodies = responses.map((r) => r.body as { error: string; details: Array<{ path: string; message: string }> });
    expect(bodies.every((b) => b.error === 'VALIDATION_ERROR')).toBe(true);
    expect(bodies.map((b) => b.details.map((d) => d.path))).toEqual([
      ['metrics.best_tile'],
      ['level_index'],
      ['score_raw'],
      ['metrics.moves_count'],
      ['metrics.best_tile']
    ]);
    // پیام superRefine فارسی است؛ دامنه‌های پایهٔ کلیدهای تازه متن پیش‌فرض zod را می‌دهند
    expect(bodies[0].details.find((d) => d.path === 'metrics.best_tile')!.message).toContain('اجباری');
    expect(bodies[1].details.find((d) => d.path === 'level_index')!.message).toContain('۱ تا ۶');
    const row = A.sql
      .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
      .get(session_id) as { n: number };
    expect(row.n).toBe(0);
  });

  it('POST abandoned حداقلی عددخانه (nullها و metrics {}) ثبت می‌شود', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: '2048-fa' }));
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('2048-fa');
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('abandoned');
    expect(saved.score_raw).toBeNull();
    expect(JSON.parse(saved.metrics_json)).toEqual({});
  });

  it('بارنامهٔ طلایی ترمز عیناً مانند قبل پارس می‌شود و قواعد سخت ترمز پابرجاست', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(JSON.parse(saved.metrics_json)).toEqual({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    });
    const badStopRate = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload({}, { stop_rate: 5 }));
    expect(badStopRate.status).toBe(400);
    expect((badStopRate.body as { error: string }).error).toBe('VALIDATION_ERROR');
    const overStars = await anon.post(`/api/arcade/${token}/results`, stopSignalPayload({ score_raw: 5 }));
    expect(overStars.status).toBe(400);
    const body = overStars.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
  });

  it('زنجیرهٔ کامل عددخانه: نتیجه در خلاصهٔ نشست و پروفایل کودک می‌آید و پس از ابطال POST رد می‌شود', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const posted = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload());
    expect(posted.status).toBe(200);
    const withQueue = await mgr.get(`/api/games/session-links/${session_id}/results${queueParam([
      { ref: '2048-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'tower-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(withQueue.status).toBe(200);
    const body = dataOf<ResultsBody>(withQueue);
    expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
      ['2048-fa', 'arcade', false],
      ['tower-fa', 'arcade', true]
    ]);
    expect(body.items[0].result?.game_slug).toBe('2048-fa');
    expect(JSON.parse(body.items[0].result!.metrics_json)).toMatchObject({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
    const profile = await mgr.get(`/api/games/children/${kid}/arcade-results`);
    const rows = dataOf<ArcadeResultData[]>(profile);
    const adadRow = rows.find((r) => r.game_slug === '2048-fa' && r.group_id === session_id);
    expect(adadRow).toBeDefined();
    expect(JSON.parse(adadRow!.metrics_json)).toMatchObject({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
    const rev = await mgr.post(`/api/games/session-links/${session_id}/revoke`);
    expect(rev.status).toBe(200);
    const after = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload());
    expect(after.status).toBe(409);
    expect((after.body as { message: string }).message).toContain('باطل');
  });

  it('مرز بالای مرحلهٔ عددخانه پذیرفته است: level_index = 6 ثبت می‌شود (قرارداد §5-۵)', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload({ level_index: 6 }));
    expect(res.status).toBe(200);
    const row = A.sql
      .prepare(`SELECT id FROM arcade_results WHERE group_id = ? AND game_slug = '2048-fa'`)
      .get(session_id) as { id: string } | undefined;
    expect(row?.id).toBe(dataOf<ArcadeResultData>(res).id);
  });

  it('upsert عددخانه آخرین‌نویس‌برنده (قرارداد §5-۷): id ثابت، metrics_json نسخهٔ دوم و updated_at نزول‌ناپذیر', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const firstRes = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload());
    expect(firstRes.status).toBe(200);
    const firstRow = A.sql
      .prepare(`SELECT id, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = '2048-fa'`)
      .get(session_id) as { id: string; updated_at: string };
    const secondRes = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload(
      { duration_ms: 201000, score_raw: 2222 },
      { best_tile: 256, moves_count: 312 }
    ));
    expect(secondRes.status).toBe(200);
    expect(dataOf<ArcadeResultData>(secondRes).id).toBe(dataOf<ArcadeResultData>(firstRes).id);
    expect(JSON.parse(dataOf<ArcadeResultData>(secondRes).metrics_json)).toEqual({ best_tile: 256, moves_count: 312, stars: 2, passed: 1 });
    const secondRow = A.sql
      .prepare(`SELECT id, metrics_json, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = '2048-fa'`)
      .get(session_id) as { id: string; metrics_json: string; updated_at: string };
    expect(secondRow.id).toBe(firstRow.id);
    expect(JSON.parse(secondRow.metrics_json)).toEqual({ best_tile: 256, moves_count: 312, stars: 2, passed: 1 });
    expect(secondRow.updated_at >= firstRow.updated_at).toBe(true);
  });

  it('عدم‌پذیرش score_raw ترمز در abandoned هم (قرارداد §5-۴): ۴۰۰ با path score_raw و پیام فارسی', async () => {
    const { token } = await issueBridgeToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ score_raw: 4 }));
    expect(res.status).toBe(400);
    const body = res.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
  });

  it('عددخانه abandoned با best_tile بیرون از دامنه رد می‌شود: دامنهٔ پایه روی abandoned هم (قرارداد §5-۸)', async () => {
    const { token } = await issueBridgeToken('2048-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: '2048-fa', metrics: { best_tile: 8192 } }));
    expect(res.status).toBe(400);
    expect((res.body as { error: string }).error).toBe('VALIDATION_ERROR');
  });

  it('نشت سنجه بین بازی‌ها (قرارداد §5-۱۲): ssrt_ms در بارنامهٔ عددخانه ۲۰۰ می‌گیرد اما پیش از ذخیره حذف می‌شود — پین رگرسیون فیکس P1', async () => {
    const { token, session_id } = await issueBridgeToken('2048-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, adadkhanehPayload({}, { ssrt_ms: 100 }));
    expect(res.status).toBe(200);
    const savedMetrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json);
    expect(savedMetrics).not.toHaveProperty('ssrt_ms');
    expect(savedMetrics).toEqual({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
    const row = A.sql
      .prepare(`SELECT metrics_json FROM arcade_results WHERE group_id = ? AND game_slug = '2048-fa'`)
      .get(session_id) as { metrics_json: string };
    expect(JSON.parse(row.metrics_json)).toEqual({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
  });
});

describe('پل نتیجهٔ arcade سمت سرور برای برج (tower-fa): کلیدهای افزوده، superRefine برج و transform سه‌شاخه‌ای — سرویس صفر تغییر (TOWER-SERVER-CONTRACT بند ۵)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;

  async function issueTowerToken(ref = 'tower-fa'): Promise<{ token: string; session_id: string }> {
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

  it('POST طلایی برج completed: هر پنج کلید سنجهٔ برج در metrics_json حفظ می‌شود، audit با صادرکننده و metrics_version ۱ (قرارداد §5-۲)', async () => {
    const { token, session_id } = await issueTowerToken();
    const res = await anon.post(`/api/arcade/${token}/results`, towerPayload());
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('tower-fa');
    expect(saved.group_id).toBe(session_id);
    expect(saved.child_id).toBe(kid);
    expect(saved.activity_index).toBe(0);
    expect(saved.end_state).toBe('completed');
    expect(saved.duration_ms).toBe(240000);
    expect(saved.score_raw).toBe(18);
    expect(saved.age_years).toBe(8);
    expect(saved.metrics_version).toBe('1');
    expect(JSON.parse(saved.metrics_json)).toEqual({ moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1 });
    const auditRow = A.sql
      .prepare(`SELECT action, actor_id FROM audit_log WHERE action = 'game_arcade_result_report' AND resource_id = ?`)
      .get(saved.id) as { action: string; actor_id: string } | undefined;
    expect(auditRow?.action).toBe('game_arcade_result_report');
    expect(auditRow?.actor_id).toBe(MANAGER_ID);
  });

  it('POST برج completed با غیبت تک‌تک کلیدهای برج رد می‌شود: ۴۰۰ با مسیر درست، پیام فارسی «اجباری» و هیچ ردیفی نوشته نمی‌شود (قرارداد §5-۳ و §5-۱۱)', async () => {
    const { token, session_id } = await issueTowerToken();
    const cases = [
      towerPayload({ metrics: { perfect_problems: 12, levels_done: 6, stars: 3, passed: 1 } }),
      towerPayload({ metrics: { moves_total: 54, levels_done: 6, stars: 3, passed: 1 } }),
      towerPayload({ metrics: { moves_total: 54, perfect_problems: 12, stars: 3, passed: 1 } })
    ];
    const responses = [];
    for (const payload of cases) {
      responses.push(await anon.post(`/api/arcade/${token}/results`, payload));
    }
    expect(responses.every((r) => r.status === 400)).toBe(true);
    const bodies = responses.map((r) => r.body as { error: string; details: Array<{ path: string; message: string }> });
    expect(bodies.every((b) => b.error === 'VALIDATION_ERROR')).toBe(true);
    expect(bodies.map((b) => b.details.map((d) => d.path))).toEqual([
      ['metrics.moves_total'],
      ['metrics.perfect_problems'],
      ['metrics.levels_done']
    ]);
    // پیام superRefine برج فارسی است (قرارداد §5-۱۱)
    expect(bodies.every((b) => b.details.every((d) => /[\u0600-\u06FF]/.test(d.message)))).toBe(true);
    for (const b of bodies) {
      expect(b.details[0].message).toContain('اجباری');
    }
    const row = A.sql
      .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
      .get(session_id) as { n: number };
    expect(row.n).toBe(0);
  });

  it('مرز امتیاز خام برج: score_raw ۱۹ در هر دو end_state رد می‌شود با پیام «۰ تا ۱۸»، score_raw ۱۸ پذیرفته است و پین score_raw ۴ ترمز پابرجا (قرارداد §5-۴ و §5-۱۱)', async () => {
    const { token } = await issueTowerToken();
    const overCompleted = await anon.post(`/api/arcade/${token}/results`, towerPayload({ score_raw: 19 }));
    expect(overCompleted.status).toBe(400);
    const overBody = overCompleted.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(overBody.error).toBe('VALIDATION_ERROR');
    expect(overBody.details.some((d) => d.path === 'score_raw' && d.message.includes('۰ تا ۱۸'))).toBe(true);
    expect(overBody.details.every((d) => /[\u0600-\u06FF]/.test(d.message))).toBe(true);
    const overAbandoned = await anon.post(`/api/arcade/${token}/results`, towerPayload({ end_state: 'abandoned', level_index: null, score_raw: 19, metrics: {} }));
    expect(overAbandoned.status).toBe(400);
    const overAbandonedBody = overAbandoned.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(overAbandonedBody.error).toBe('VALIDATION_ERROR');
    expect(overAbandonedBody.details.some((d) => d.path === 'score_raw' && d.message.includes('۰ تا ۱۸'))).toBe(true);
    const accepted = await anon.post(`/api/arcade/${token}/results`, towerPayload());
    expect(accepted.status).toBe(200);
    expect(dataOf<ArcadeResultData>(accepted).score_raw).toBe(18);
    const stopPin = await issueTowerToken('stop-signal-fa');
    const stopOver = await anon.post(`/api/arcade/${stopPin.token}/results`, abandonedMinimalPayload({ score_raw: 4 }));
    expect(stopOver.status).toBe(400);
    const stopOverBody = stopOver.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(stopOverBody.error).toBe('VALIDATION_ERROR');
    expect(stopOverBody.details.some((d) => d.path === 'score_raw' && /[\u0600-\u06FF]/.test(d.message))).toBe(true);
  });

  it('مرز مرحلهٔ برج: level_index ۷ رد می‌شود با پیام «۱ تا ۶»؛ level_index ۶ و ۳ پذیرفته‌اند (قرارداد §5-۵ و §5-۱۱)', async () => {
    const { token, session_id } = await issueTowerToken();
    const over = await anon.post(`/api/arcade/${token}/results`, towerPayload({ level_index: 7 }));
    expect(over.status).toBe(400);
    const body = over.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.details.some((d) => d.path === 'level_index' && d.message.includes('۱ تا ۶'))).toBe(true);
    expect(body.details.every((d) => /[\u0600-\u06FF]/.test(d.message))).toBe(true);
    const row = A.sql
      .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
      .get(session_id) as { n: number };
    expect(row.n).toBe(0);
    const six = await anon.post(`/api/arcade/${token}/results`, towerPayload({ level_index: 6 }));
    expect(six.status).toBe(200);
    const three = await anon.post(`/api/arcade/${token}/results`, towerPayload(
      { level_index: 3, score_raw: 9 },
      { moves_total: 12, perfect_problems: 6, levels_done: 3, stars: 3, passed: 1 }
    ));
    expect(three.status).toBe(200);
    expect(JSON.parse(dataOf<ArcadeResultData>(three).metrics_json)).toEqual({ moves_total: 12, perfect_problems: 6, levels_done: 3, stars: 3, passed: 1 });
  });

  it('ناهم‌خوانی اسلاگ/توکن سه‌ضلعی (قرارداد §5-۶): توکن برج با اسلاگ ترمز و عددخانه و توکن عددخانه با اسلاگ برج — ۴۰۰ پیام «هم‌خوان» و شمارش arcade_results ثابت', async () => {
    const towerTok = await issueTowerToken('tower-fa');
    const adadTok = await issueTowerToken('2048-fa');
    const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    const toStop = await anon.post(`/api/arcade/${towerTok.token}/results`, stopSignalPayload());
    expect(toStop.status).toBe(400);
    expect((toStop.body as { error: string; message: string }).error).toBe('VALIDATION_ERROR');
    expect((toStop.body as { message: string }).message).toContain('هم‌خوان');
    const toAdad = await anon.post(`/api/arcade/${towerTok.token}/results`, adadkhanehPayload());
    expect(toAdad.status).toBe(400);
    expect((toAdad.body as { message: string }).message).toContain('هم‌خوان');
    const toTower = await anon.post(`/api/arcade/${adadTok.token}/results`, towerPayload());
    expect(toTower.status).toBe(400);
    expect((toTower.body as { message: string }).message).toContain('هم‌خوان');
    const after = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
    expect(after.n).toBe(before.n);
  });

  it('upsert برج آخرین‌نویس‌برنده (قرارداد §5-۷): id ثابت، metrics_json نسخهٔ دوم و updated_at نزول‌ناپذیر', async () => {
    const { token, session_id } = await issueTowerToken();
    const firstRes = await anon.post(`/api/arcade/${token}/results`, towerPayload());
    expect(firstRes.status).toBe(200);
    const firstRow = A.sql
      .prepare(`SELECT id, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = 'tower-fa'`)
      .get(session_id) as { id: string; updated_at: string };
    const secondRes = await anon.post(`/api/arcade/${token}/results`, towerPayload(
      { duration_ms: 261000, score_raw: 17 },
      { moves_total: 61, perfect_problems: 11, levels_done: 6, stars: 3, passed: 1 }
    ));
    expect(secondRes.status).toBe(200);
    expect(dataOf<ArcadeResultData>(secondRes).id).toBe(dataOf<ArcadeResultData>(firstRes).id);
    expect(JSON.parse(dataOf<ArcadeResultData>(secondRes).metrics_json)).toEqual({ moves_total: 61, perfect_problems: 11, levels_done: 6, stars: 3, passed: 1 });
    const secondRow = A.sql
      .prepare(`SELECT id, metrics_json, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = 'tower-fa'`)
      .get(session_id) as { id: string; metrics_json: string; updated_at: string };
    expect(secondRow.id).toBe(firstRow.id);
    expect(JSON.parse(secondRow.metrics_json)).toEqual({ moves_total: 61, perfect_problems: 11, levels_done: 6, stars: 3, passed: 1 });
    expect(secondRow.updated_at >= firstRow.updated_at).toBe(true);
  });

  it('برج abandoned حداقلی پل ثبت می‌شود؛ کلید بیرون از دامنه در abandoned هم رد می‌شود و ستارهٔ جزئی پذیرفته است (قرارداد §5-۸)', async () => {
    const { token, session_id } = await issueTowerToken();
    const res = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: 'tower-fa' }));
    expect(res.status).toBe(200);
    const saved = dataOf<ArcadeResultData>(res);
    expect(saved.game_slug).toBe('tower-fa');
    expect(saved.group_id).toBe(session_id);
    expect(saved.end_state).toBe('abandoned');
    expect(saved.score_raw).toBeNull();
    expect(JSON.parse(saved.metrics_json)).toEqual({});
    const partial = await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: 'tower-fa', metrics: { stars: 2, passed: 1 } }));
    expect(partial.status).toBe(200);
    const partialSaved = dataOf<ArcadeResultData>(partial);
    expect(partialSaved.id).toBe(saved.id);
    expect(JSON.parse(partialSaved.metrics_json)).toEqual({ stars: 2, passed: 1 });
    const badMetrics = [
      { moves_total: 0 },
      { moves_total: 10001 },
      { perfect_problems: 13 },
      { perfect_problems: -1 },
      { levels_done: 0 },
      { levels_done: 7 }
    ];
    const responses = [];
    for (const metrics of badMetrics) {
      responses.push(await anon.post(`/api/arcade/${token}/results`, abandonedMinimalPayload({ game_slug: 'tower-fa', metrics })));
    }
    expect(responses.every((r) => r.status === 400)).toBe(true);
    expect(responses.every((r) => (r.body as { error: string }).error === 'VALIDATION_ERROR')).toBe(true);
    const row = A.sql
      .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
      .get(session_id) as { n: number };
    expect(row.n).toBe(1);
  });

  it('نشت سنجه بین سه بازی (قرارداد §5-۱۲): کلید بیگانهٔ هر بازی پیش از stringify سرویس حذف می‌شود', async () => {
    const { token, session_id } = await issueTowerToken('tower-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, towerPayload({}, { ssrt_ms: 100, best_tile: 64, moves_count: 10 }));
    expect(res.status).toBe(200);
    const savedMetrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json);
    expect(savedMetrics).toEqual({ moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1 });
    const row = A.sql
      .prepare(`SELECT metrics_json FROM arcade_results WHERE group_id = ? AND game_slug = 'tower-fa'`)
      .get(session_id) as { metrics_json: string };
    expect(JSON.parse(row.metrics_json)).toEqual({ moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1 });
    const adad = await issueTowerToken('2048-fa');
    const adadRes = await anon.post(`/api/arcade/${adad.token}/results`, adadkhanehPayload({}, { moves_total: 999, perfect_problems: 5, levels_done: 4 }));
    expect(adadRes.status).toBe(200);
    expect(JSON.parse(dataOf<ArcadeResultData>(adadRes).metrics_json)).toEqual({ best_tile: 128, moves_count: 234, stars: 2, passed: 1 });
    const stop = await issueTowerToken('stop-signal-fa');
    const stopRes = await anon.post(`/api/arcade/${stop.token}/results`, stopSignalPayload({}, { moves_total: 999, best_tile: 256, moves_count: 50 }));
    expect(stopRes.status).toBe(200);
    expect(JSON.parse(dataOf<ArcadeResultData>(stopRes).metrics_json)).toEqual({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    });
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

const SEVEN_GAME_FOREIGN_VALUE_OF: Record<string, number> = {
  ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.5, go_count: 20, stop_count: 8, final_ssd_ms: 300, median_go_rt_ms: 450,
  best_tile: 64, moves_count: 120,
  moves_total: 30, perfect_problems: 5, levels_done: 3,
  srt_median_ms: 800, srt_fastest_ms: 400, srt_omissions: 2, srt_trials: 30, srt_omission_rate: 0.1,
  mm_flips: 20, mm_pairs: 6, mm_phase: 2,
  pr_on_target_mean: 50, pr_on_target_round1: 45, pr_on_target_round2: 55,
  nb_n_level: 1, nb_scored: 20, nb_correct: 15, nb_hits: 12, nb_misses: 3, nb_false_alarms: 5, nb_accuracy: 0.75,
  tg_levels_done: 3, tg_pieces_total: 7, tg_pieces_placed: 6,
  tr_wrong_taps: 3, tr_long_pauses: 2, tr_steps_total: 12,
  vg_hits: 30, vg_commissions: 4, vg_omissions: 3, vg_nogo: 15, vg_inhib_rate: 0.8, vg_omission_rate: 0.1,
  stars: 2, passed: 1
};

const SEVEN_GAME_SUITES: Array<{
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
    ownKeys: ['srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate'],
    completedKeys: ['srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 6,
    chain: true
  },
  {
    slug: 'memory-match-fa',
    payload: memoryMatchPayload,
    ownKeys: ['mm_flips', 'mm_pairs', 'mm_phase'],
    completedKeys: ['mm_flips', 'mm_pairs', 'mm_phase', 'passed'],
    scoreCap: 8,
    levelCap: 6
  },
  {
    slug: 'pursuit-rotor-fa',
    payload: pursuitPayload,
    ownKeys: ['pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2'],
    completedKeys: ['pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars', 'passed'],
    scoreCap: 100,
    levelCap: 5
  },
  {
    slug: 'spatial-nback-fa',
    payload: spatialNbackPayload,
    ownKeys: ['nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy'],
    completedKeys: ['nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'passed'],
    scoreCap: 200,
    levelCap: 6
  },
  {
    slug: 'tangram-fa',
    payload: tangramPayload,
    ownKeys: ['tg_levels_done', 'tg_pieces_total', 'tg_pieces_placed'],
    completedKeys: ['tg_levels_done', 'tg_pieces_total', 'tg_pieces_placed', 'passed'],
    scoreCap: 6,
    levelCap: 6
  },
  {
    slug: 'trail-fa',
    payload: trailPayload,
    ownKeys: ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total'],
    completedKeys: ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 5
  },
  {
    slug: 'vigilance-fa',
    payload: vigilancePayload,
    ownKeys: ['vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate'],
    completedKeys: ['vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars', 'passed'],
    scoreCap: 3,
    levelCap: 6
  }
];

const SEVEN_GAME_ALL_METRIC_KEYS = Object.keys(SEVEN_GAME_FOREIGN_VALUE_OF);

for (const suite of SEVEN_GAME_SUITES) {
  const foreignKeys = SEVEN_GAME_ALL_METRIC_KEYS.filter((k) => !suite.completedKeys.includes(k));

  describe(`اسکیمای هفت‌بازی سمت سرور برای ${suite.slug}: کلیدهای افزوده، سقف‌های superRefine، اجباری‌شدن completed و حذف کلید بیگانه (ARCADE-RECONNECT-DESIGN بند ۲ و ۴)`, () => {
    let A: ReturnType<typeof createTestApp>;
    let mgr: Api;
    let anon: Api;
    let kid: string;

    async function issueGameToken(ref = suite.slug): Promise<{ token: string; session_id: string }> {
      const res = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref, slot: 'warmup', order: 0 },
          { ref: ref === 'tower-fa' ? 'stop-signal-fa' : 'tower-fa', slot: 'closing', order: 1 }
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
      expect(JSON.parse(saved.metrics_json)).toEqual(suite.payload().metrics);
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

    it('ناهم‌خوانی اسلاگ/توکن سه‌ضلعی: بارنامهٔ بازی روی توکن بازی دیگر ۴۰۰ با پیام «هم‌خوان» می‌دهد و ردیفی نمی‌نویسد', async () => {
      const own = await issueGameToken();
      const other = await issueGameToken('tower-fa');
      const before = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
      const mismatched = await anon.post(`/api/arcade/${other.token}/results`, suite.payload());
      expect(mismatched.status).toBe(400);
      const body = mismatched.body as { error: string; message: string };
      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.message).toContain('هم‌خوان');
      const reverse = await anon.post(`/api/arcade/${own.token}/results`, towerPayload());
      expect(reverse.status).toBe(400);
      expect((reverse.body as { message: string }).message).toContain('هم‌خوان');
      const after = A.sql.prepare(`SELECT COUNT(*) AS n FROM arcade_results`).get() as { n: number };
      expect(after.n).toBe(before.n);
      const ownRows = A.sql
        .prepare(`SELECT COUNT(*) AS n FROM arcade_results WHERE group_id = ?`)
        .get(own.session_id) as { n: number };
      expect(ownRows.n).toBe(0);
    });

    it('upsert آخرین‌نویس‌برنده: دو POST پشت‌سرهم یک ردیف می‌سازند و نسخهٔ دوم پیروز است', async () => {
      const { token, session_id } = await issueGameToken();
      const firstRes = await anon.post(`/api/arcade/${token}/results`, suite.payload());
      expect(firstRes.status).toBe(200);
      const firstRow = A.sql
        .prepare(`SELECT id, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { id: string; updated_at: string };
      const secondRes = await anon.post(`/api/arcade/${token}/results`, suite.payload({ duration_ms: 345678, score_raw: suite.scoreCap - 1 }));
      expect(secondRes.status).toBe(200);
      const second = dataOf<ArcadeResultData>(secondRes);
      expect(second.id).toBe(dataOf<ArcadeResultData>(firstRes).id);
      expect(second.duration_ms).toBe(345678);
      expect(second.score_raw).toBe(suite.scoreCap - 1);
      const secondRow = A.sql
        .prepare(`SELECT id, metrics_json, updated_at FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { id: string; metrics_json: string; updated_at: string };
      expect(secondRow.id).toBe(firstRow.id);
      expect(JSON.parse(secondRow.metrics_json)).toEqual(suite.payload().metrics);
      expect(secondRow.updated_at >= firstRow.updated_at).toBe(true);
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
      expect(JSON.parse(saved.metrics_json)).toEqual({});
    });

    it('حذف کلید بیگانه (قرارداد §5-۱۲): هر کلید سنجهٔ بازی دیگر پیش از ذخیره حذف می‌شود و فقط کلیدهای خود بازی می‌مانند', async () => {
      const { token, session_id } = await issueGameToken();
      const foreignMetrics: Record<string, unknown> = {};
      for (const key of foreignKeys) foreignMetrics[key] = SEVEN_GAME_FOREIGN_VALUE_OF[key];
      const res = await anon.post(`/api/arcade/${token}/results`, suite.payload({}, foreignMetrics));
      expect(res.status).toBe(200);
      const savedMetrics = JSON.parse(dataOf<ArcadeResultData>(res).metrics_json);
      expect(savedMetrics).toEqual(suite.payload().metrics);
      for (const key of foreignKeys) {
        expect(savedMetrics).not.toHaveProperty(key);
      }
      const row = A.sql
        .prepare(`SELECT metrics_json FROM arcade_results WHERE group_id = ? AND game_slug = ?`)
        .get(session_id, suite.slug) as { metrics_json: string };
      expect(JSON.parse(row.metrics_json)).toEqual(suite.payload().metrics);
    });

    if (suite.chain) {
      it('زنجیرهٔ کامل: نتیجه در خلاصهٔ نشست و پروفایل کودک می‌آید و پس از ابطال POST رد می‌شود', async () => {
        const { token, session_id } = await issueGameToken();
        const posted = await anon.post(`/api/arcade/${token}/results`, suite.payload());
        expect(posted.status).toBe(200);
        const withQueue = await mgr.get(`/api/games/session-links/${session_id}/results${queueParam([
          { ref: suite.slug, slot: 'warmup', order: 0, type: 'arcade' },
          { ref: 'tower-fa', slot: 'closing', order: 1, type: 'arcade' }
        ])}`);
        expect(withQueue.status).toBe(200);
        const body = dataOf<ResultsBody>(withQueue);
        expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
          [suite.slug, 'arcade', false],
          ['tower-fa', 'arcade', true]
        ]);
        expect(body.items[0].result?.game_slug).toBe(suite.slug);
        expect(JSON.parse(body.items[0].result!.metrics_json)).toEqual(suite.payload().metrics);
        const profile = await mgr.get(`/api/games/children/${kid}/arcade-results`);
        const rows = dataOf<ArcadeResultData[]>(profile);
        const ownRow = rows.find((r) => r.game_slug === suite.slug && r.group_id === session_id);
        expect(ownRow).toBeDefined();
        expect(JSON.parse(ownRow!.metrics_json)).toEqual(suite.payload().metrics);
        const rev = await mgr.post(`/api/games/session-links/${session_id}/revoke`);
        expect(rev.status).toBe(200);
        const after = await anon.post(`/api/arcade/${token}/results`, suite.payload());
        expect(after.status).toBe(409);
        expect((after.body as { message: string }).message).toContain('باطل');
      });
    }
  });
}

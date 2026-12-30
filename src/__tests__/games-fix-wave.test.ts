import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { createTestApp, Api, asRole, createStudent, MANAGER_ID } from '../test/harness';

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex');
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function countingBoxesPayload(metricsOverrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema_version: 1,
    game_slug: 'counting-boxes-fa',
    level_index: 6,
    end_state: 'completed',
    score_raw: 4,
    age_years: 8,
    duration_ms: 120000,
    metrics: {
      cb_correct: 4,
      cb_rounds: 6,
      cb_blocks: 48,
      cb_level: 6,
      cb_detail: [
        { l: 1, u: 4, a: 4, ok: true, rt: 1830 },
        { l: 2, u: 7, a: 5, ok: false, rt: 2410 },
        { l: 3, u: 6, a: 6, ok: true, rt: 1990 },
        { l: 4, u: 8, a: 9, ok: false, rt: 2650 }
      ],
      ...metricsOverrides
    }
  };
}

describe('رفع موج بازی‌ها: cb_detail در پل arcade (e2e HTTP)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;

  async function issueTokenFor(ref: string): Promise<string> {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref, slot: 'warmup', order: 0 }]
    });
    expect(res.status).toBe(201);
    const seq = dataOf<{ seq: Array<{ type: string; url: string }> }>(res).seq;
    expect(seq[0].type).toBe('arcade');
    const u = new URL(seq[0].url, 'https://center.test.example.com');
    const token = u.searchParams.get('bridge') ?? '';
    expect(token.length).toBeGreaterThanOrEqual(32);
    return token;
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
  });

  it('نتیجهٔ کامل شمارش مکعب‌ها با cb_detail معتبر ثبت می‌شود و کلید در metrics_json می‌ماند', async () => {
    const token = await issueTokenFor('counting-boxes-fa');
    const res = await anon.post(`/api/arcade/${token}/results`, countingBoxesPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<{ id: string; end_state: string; metrics_json: string }>(res);
    expect(saved.end_state).toBe('completed');
    const metrics = JSON.parse(saved.metrics_json) as Record<string, unknown>;
    expect(metrics.cb_correct).toBe(4);
    expect(Array.isArray(metrics.cb_detail)).toBe(true);
    expect(metrics.cb_detail).toHaveLength(4);
    expect((metrics.cb_detail as Array<Record<string, unknown>>)[0]).toEqual({ l: 1, u: 4, a: 4, ok: true, rt: 1830 });
    const row = A.sql.prepare(`SELECT metrics_json FROM arcade_results WHERE id = ?`).get(saved.id) as { metrics_json: string };
    expect(typeof JSON.parse(row.metrics_json).cb_detail).toBe('object');
  });

  it('پایان موفق بدون cb_detail رد می‌شود: ۴۰۰ با پیام «اجباری» روی metrics.cb_detail', async () => {
    const token = await issueTokenFor('counting-boxes-fa');
    const payload = countingBoxesPayload();
    delete (payload.metrics as Record<string, unknown>).cb_detail;
    const res = await anon.post(`/api/arcade/${token}/results`, payload);
    expect(res.status).toBe(400);
    const body = res.body as { error: string; details: Array<{ path: string; message: string }> };
    expect(body.error).toBe('VALIDATION_ERROR');
    const hit = body.details.find((d) => d.path === 'metrics.cb_detail');
    expect(hit).toBeDefined();
    expect(hit!.message).toContain('اجباری');
  });

  it('موج ۱.۲۹.۱ — cb_detail با بیش از یازده دور یا آیتم بی‌مرز رد می‌شود (سقف با نردبان یازده‌مرحله‌ای با دو پلهٔ قهرمان)', async () => {
    const token = await issueTokenFor('counting-boxes-fa');
    const twelve = Array.from({ length: 12 }, (_, i) => ({ l: 1, u: 2, a: 2, ok: true, rt: 900 + i }));
    const res = await anon.post(`/api/arcade/${token}/results`, countingBoxesPayload({ cb_detail: twelve }));
    expect(res.status).toBe(400);
    const badItem = await anon.post(`/api/arcade/${token}/results`, countingBoxesPayload({
      cb_detail: [{ l: 1, u: 4, a: 4, ok: 1, rt: 100 }]
    }));
    expect(badItem.status).toBe(400);
    const badLevel = await anon.post(`/api/arcade/${token}/results`, countingBoxesPayload({
      cb_detail: [{ l: 12, u: 4, a: 4, ok: true, rt: 100 }]
    }));
    expect(badLevel.status).toBe(400);
    const elevenToken = await issueTokenFor('counting-boxes-fa');
    const eleven = Array.from({ length: 11 }, (_, i) => ({ l: (i % 11) + 1, u: 2, a: 2, ok: true, rt: 900 + i }));
    const okRes = await anon.post(`/api/arcade/${elevenToken}/results`, countingBoxesPayload({ cb_detail: eleven }));
    expect(okRes.status).toBe(200);
  });
});

interface PlayFixture {
  token: string;
  childId: string;
}

describe('رفع موج بازی‌ها: idem_key نشست‌محور، گارد درج نشست، scope تجویز و جهت تزریق پراپ', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let th: Api;
  let anon: Api;
  let goalId: string;
  let rxSeq = 0;

  function seedPublishedPackage(): void {
    const body = {
      package_id: 'pkg-fixwave',
      goals: [],
      mode: 'training',
      stages_enabled: false,
      mastery: { threshold: 80, sessions: 2 },
      missions: [
        {
          id: 'm1',
          game: 'gonogo',
          goal: 'gw-fixwave',
          metric: 'accuracy_gonogo',
          metrics: ['accuracy_gonogo', 'commission_pct_gonogo'],
          title: 'جلسه رفع موج',
          mastery: { threshold: 80, sessions: 2 },
          items: [
            { id: 'i1', phase: 'probe', type: 'touch_report', correct_touch: true },
            { id: 'i2', phase: 'probe', type: 'touch_report', correct_touch: true },
            { id: 'i3', phase: 'probe', type: 'touch_report', correct_touch: false },
            { id: 'i4', phase: 'probe', type: 'touch_report', correct_touch: false }
          ]
        }
      ]
    };
    A.sql.prepare(
      `INSERT INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at)
       VALUES (?,?,?,?,?, 'published', ?, ?, datetime('now'))`
    ).run('pkg-fixwave', '1.0.0', 'بسته رفع موج', 'B', JSON.stringify({ days_per_week: 5, minutes: 20, max_missions_per_day: 3, min_weeks: 4 }), JSON.stringify(body), MANAGER_ID);
    // FK سد game_goals.metric_id → game_metrics(id) است؛ سنجهٔ موتوری گو/نوگو را پیش از هدف سید می‌کنیم
    // (همان کاری که مسیر API برای اهداف موتوری انجام می‌دهد).
    A.sql.prepare(
      `INSERT INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO NOTHING`
    ).run('accuracy_gonogo', 'درصد پاسخ درست گو/نوگو', 'percent', 1, 'auto', 'accuracy');
    A.sql.prepare(
      `INSERT INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES (?,?,?,?,NULL,NULL)`
    ).run('gw-fixwave', 'هدف رفع موج', 'pkg-fixwave', 'accuracy_gonogo');
    goalId = 'gw-fixwave';
  }

  async function seedPlayChain(childId: string, opts: { pathwayId?: string | null; createdBy?: string } = {}): Promise<PlayFixture> {
    rxSeq += 1;
    const rxId = crypto.randomUUID();
    const missionId = crypto.randomUUID();
    const createdBy = opts.createdBy ?? MANAGER_ID;
    A.sql.prepare(
      `INSERT INTO game_prescriptions (id, child_id, package_id, package_version, goal_id, pathway_id, suggested_by, created_by, approved_by, approved_at, status)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'active')`
    ).run(rxId, childId, 'pkg-fixwave', '1.0.0', goalId, opts.pathwayId ?? null, 'therapist', createdBy, createdBy, new Date().toISOString());
    A.sql.prepare(
      `INSERT INTO game_missions (id, prescription_id, scheduled_for, mission_ref, status) VALUES (?,?,?, 'm1', 'pending')`
    ).run(missionId, rxId, todayYmd());
    const jti = crypto.randomUUID();
    const secret = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const token = `${jti}.${secret}`;
    A.sql.prepare(
      `INSERT INTO game_links (jti, mission_id, token_hash, issued_by, expires_at) VALUES (?,?,?,?,?)`
    ).run(jti, missionId, sha256(token), createdBy, new Date(Date.now() + 3600_000).toISOString());
    return { token, childId };
  }

  async function answerAll(fx: PlayFixture, goTouched: boolean, nogoTouched: boolean, idemPrefix: string): Promise<void> {
    const plan: Array<{ item: string; touched: boolean }> = [
      { item: 'i1', touched: goTouched },
      { item: 'i2', touched: goTouched },
      { item: 'i3', touched: nogoTouched },
      { item: 'i4', touched: nogoTouched }
    ];
    for (let i = 0; i < plan.length; i++) {
      const res = await anon.post(`/api/m/${fx.token}/attempts`, {
        item_id: plan[i].item,
        response: { touched: plan[i].touched },
        rt_ms: 600 + i,
        idem_key: `${idemPrefix}-${i}`
      });
      expect(res.status).toBe(200);
    }
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    th = await asRole(A, 'therapist');
    anon = new Api(A);
    seedPublishedPackage();
  });

  it('دو کودک با idem_key برخوردی هرکدام پاسخ خودشان را می‌گیرند — نه بازخورد کودک دیگر', async () => {
    const kid1 = (await createStudent(mgr)).id;
    const kid2 = (await createStudent(mgr)).id;
    const fx1 = await seedPlayChain(kid1);
    const fx2 = await seedPlayChain(kid2);
    expect((await anon.post(`/api/m/${fx1.token}/start`)).status).toBe(200);
    expect((await anon.post(`/api/m/${fx2.token}/start`)).status).toBe(200);
    const r1 = await anon.post(`/api/m/${fx1.token}/attempts`, { item_id: 'i1', response: { touched: true }, rt_ms: 500, idem_key: 'collide-key-0001' });
    expect(r1.status).toBe(200);
    const r2 = await anon.post(`/api/m/${fx2.token}/attempts`, { item_id: 'i1', response: { touched: false }, rt_ms: 700, idem_key: 'collide-key-0001' });
    expect(r2.status).toBe(200);
    const rows = A.sql.prepare(`SELECT session_id, item_id, correct, response_json FROM game_attempts WHERE idem_key LIKE 'collide-key-0001%' OR idem_key LIKE 'srv-%' ORDER BY created_at`).all() as unknown as Array<{ session_id: string; item_id: string; correct: number; response_json: string }>;
    const sessions = A.sql.prepare(`SELECT id FROM game_sessions WHERE mission_id IN (SELECT mission_id FROM game_links WHERE jti IN (?,?,?))`).all(fx1.token.split('.')[0], fx2.token.split('.')[0], 'none') as unknown as Array<{ id: string }>;
    expect(rows.length).toBe(2);
    expect(new Set(rows.map((r) => r.session_id)).size).toBe(2);
    expect(sessions.length).toBe(2);
    expect(JSON.parse(rows[0].response_json).touched).toBe(true);
    expect(JSON.parse(rows[1].response_json).touched).toBe(false);
  });

  it('دو فراخوانی start روی یک لینک فقط یک ردیف نشست می‌سازد و گذار parent_pre شرطی است', async () => {
    const kid3 = (await createStudent(mgr)).id;
    const fx = await seedPlayChain(kid3);
    expect((await anon.post(`/api/m/${fx.token}/start`)).status).toBe(200);
    expect((await anon.post(`/api/m/${fx.token}/start`)).status).toBe(200);
    const count = A.sql.prepare(`SELECT COUNT(*) AS n FROM game_sessions WHERE link_jti = ?`).get(fx.token.split('.')[0]) as { n: number };
    expect(count.n).toBe(1);
    const state = A.sql.prepare(`SELECT state FROM game_sessions WHERE link_jti = ?`).get(fx.token.split('.')[0]) as { state: string };
    expect(state.state).toBe('child_active');
  });

  it('سنجهٔ lower-is-better (commission) به مسیر تزریق نمی‌شود و higher-is-better تزریق می‌شود', async () => {
    const kid4 = (await createStudent(mgr)).id;
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?,?,?, 'active', '[]', '[]', ?)`
    ).run(pathId, kid4, 'attention_span', MANAGER_ID);
    const fx = await seedPlayChain(kid4, { pathwayId: pathId });
    expect((await anon.post(`/api/m/${fx.token}/start`)).status).toBe(200);
    await answerAll(fx, true, false, 'inject-wave');
    const fin = await anon.post(`/api/m/${fx.token}/finish`, {});
    expect(fin.status).toBe(200);
    await A.background.flush();
    const probes = A.sql.prepare(`SELECT metric FROM pathway_probes WHERE pathway_id = ?`).all(pathId) as unknown as Array<{ metric: string }>;
    expect(probes.some((p) => p.metric === 'accuracy_gonogo')).toBe(true);
    expect(probes.some((p) => p.metric === 'commission_pct_gonogo')).toBe(false);
    const sess = A.sql.prepare(`SELECT metrics_json FROM game_sessions WHERE link_jti = ?`).get(fx.token.split('.')[0]) as { metrics_json: string };
    const outcomes = JSON.parse(sess.metrics_json) as Array<{ metricId: string; injected: boolean }>;
    const go = outcomes.find((m) => m.metricId === 'accuracy_gonogo');
    const commission = outcomes.find((m) => m.metricId === 'commission_pct_gonogo');
    expect(go?.injected).toBe(true);
    expect(commission?.injected).toBe(false);
    expect(commission).toBeDefined();
  });

  it('درمانگر فقط برای کودک مالک خودش تجویز می‌کند: کودک دیگر ۴۰۳، کودک خودش ۲۰۱، مدیر ۲۰۱', async () => {
    const ownKid = (await createStudent(th)).id;
    const otherKid = (await createStudent(mgr)).id;
    const rxBody = (childId: string) => ({
      child_id: childId,
      package_id: 'pkg-fixwave',
      package_version: '1.0.0',
      goal_id: goalId
    });
    const forbidden = await th.post('/api/games/prescriptions', rxBody(otherKid));
    expect(forbidden.status).toBe(403);
    const ok = await th.post('/api/games/prescriptions', rxBody(ownKid));
    expect(ok.status).toBe(201);
    const byManager = await mgr.post('/api/games/prescriptions', rxBody(otherKid));
    expect(byManager.status).toBe(201);
  });
});

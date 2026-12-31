import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { createTestApp, Api, asRole, createStudent, MANAGER_ID, silentLogger } from '../../test/harness';
import { createAuditWriter } from '../../core/audit';
import { createClinicalEngineService } from '../../domain/clinical-engine/service';
import { createGamesService } from '../../domain/games/service';

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex');
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

interface MetricOutcome { metricId: string; value: number; unit: string; probeCount: number; injected: boolean }

describe('تزریق پس‌زمینه‌ای پراپ مسیر — دور ۴-ب', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let goalId: string;

  function seedPublishedPackage(): void {
    const body = {
      package_id: 'pkg-probe-bg',
      goals: [],
      mode: 'training',
      stages_enabled: false,
      mastery: { threshold: 80, sessions: 2 },
      missions: [
        {
          id: 'm1',
          game: 'gonogo',
          goal: 'gw-probe-bg',
          metric: 'accuracy_gonogo',
          metrics: ['accuracy_gonogo', 'commission_pct_gonogo'],
          title: 'جلسه تزریق پس‌زمینه',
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
    ).run('pkg-probe-bg', '1.0.0', 'بسته تزریق پس‌زمینه', 'B', JSON.stringify({ days_per_week: 5, minutes: 20, max_missions_per_day: 3, min_weeks: 4 }), JSON.stringify(body), MANAGER_ID);
    A.sql.prepare(
      `INSERT INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO NOTHING`
    ).run('accuracy_gonogo', 'درصد پاسخ درست گو/نوگو', 'percent', 1, 'auto', 'accuracy');
    A.sql.prepare(
      `INSERT INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES (?,?,?,?,NULL,NULL)`
    ).run('gw-probe-bg', 'هدف تزریق پس‌زمینه', 'pkg-probe-bg', 'accuracy_gonogo');
    goalId = 'gw-probe-bg';
  }

  async function seedPlayChain(childId: string, pathwayId: string | null): Promise<{ token: string; missionId: string }> {
    const rxId = crypto.randomUUID();
    const missionId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO game_prescriptions (id, child_id, package_id, package_version, goal_id, pathway_id, suggested_by, created_by, approved_by, approved_at, status)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'active')`
    ).run(rxId, childId, 'pkg-probe-bg', '1.0.0', goalId, pathwayId, 'therapist', MANAGER_ID, MANAGER_ID, new Date().toISOString());
    A.sql.prepare(
      `INSERT INTO game_missions (id, prescription_id, scheduled_for, mission_ref, status) VALUES (?,?,?, 'm1', 'pending')`
    ).run(missionId, rxId, todayYmd());
    const jti = crypto.randomUUID();
    const secret = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const token = `${jti}.${secret}`;
    A.sql.prepare(
      `INSERT INTO game_links (jti, mission_id, token_hash, issued_by, expires_at) VALUES (?,?,?,?,?)`
    ).run(jti, missionId, sha256(token), MANAGER_ID, new Date(Date.now() + 3600_000).toISOString());
    return { token, missionId };
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
    seedPublishedPackage();
  });

  it('پایان نشست با مسیر مداخله: پاسخ سریع برمی‌گردد، تزریق در پس‌زمینه ثبت می‌شود و مبدأ یکتا دارد', async () => {
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?, ?, 'attention_span', 'active', '[]', '[]', ?)`
    ).run(pathId, kid, MANAGER_ID);
    const fx = await seedPlayChain(kid, pathId);
    expect((await anon.post(`/api/m/${fx.token}/start`)).status).toBe(200);
    for (let i = 0; i < 4; i++) {
      const res = await anon.post(`/api/m/${fx.token}/attempts`, {
        item_id: `i${i + 1}`,
        response: { touched: i < 2 },
        rt_ms: 600 + i,
        idem_key: `bg-inject-${i}`
      });
      expect(res.status).toBe(200);
    }

    const fin = await anon.post(`/api/m/${fx.token}/finish`, {});
    expect(fin.status).toBe(200);
    const out = dataOf<{ metrics: MetricOutcome[] }>(fin);
    const accuracy = out.metrics.find((m) => m.metricId === 'accuracy_gonogo');
    const commission = out.metrics.find((m) => m.metricId === 'commission_pct_gonogo');
    expect(accuracy?.injected).toBe(true);
    expect(commission?.injected).toBe(false);

    await A.background.flush();

    const probes = A.sql.prepare(`SELECT metric, value, direction, source FROM pathway_probes WHERE pathway_id = ?`).all(pathId) as unknown as Array<{ metric: string; value: number; direction: string; source: string }>;
    expect(probes).toHaveLength(1);
    expect(probes[0].metric).toBe('accuracy_gonogo');
    expect(probes[0].direction).toBe('higher_better');
    expect(probes[0].source).toMatch(/^game:[0-9a-f-]{36}$/);
    const sessionRow = A.sql.prepare(`SELECT id FROM game_sessions WHERE mission_id = ?`).get(fx.missionId) as { id: string };
    expect(probes[0].source).toBe(`game:${sessionRow.id}`);

    const metricsJson = A.sql.prepare(`SELECT metrics_json FROM game_sessions WHERE mission_id = ?`).get(fx.missionId) as { metrics_json: string };
    const persisted = JSON.parse(metricsJson.metrics_json) as Array<{ metricId: string; injected: boolean }>;
    expect(persisted.find((m) => m.metricId === 'accuracy_gonogo')?.injected).toBe(true);
    expect(persisted.find((m) => m.metricId === 'commission_pct_gonogo')?.injected).toBe(false);
  });

  it('پایان تکراری نشست هیچ پراپ تازه‌ای نمی‌سازد و گارد یکتایی منبع، تزریق دوباره را بی‌اثر می‌کند', async () => {
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?, ?, 'attention_span', 'active', '[]', '[]', ?)`
    ).run(pathId, kid, MANAGER_ID);
    const fx = await seedPlayChain(kid, pathId);
    expect((await anon.post(`/api/m/${fx.token}/start`)).status).toBe(200);
    for (let i = 0; i < 4; i++) {
      await anon.post(`/api/m/${fx.token}/attempts`, {
        item_id: `i${i + 1}`,
        response: { touched: true },
        rt_ms: 500 + i,
        idem_key: `bg-idem-${i}`
      });
    }
    const first = await anon.post(`/api/m/${fx.token}/finish`, {});
    expect(first.status).toBe(200);
    await A.background.flush();
    const countAfterFirst = (A.sql.prepare(`SELECT COUNT(*) AS c FROM pathway_probes WHERE pathway_id = ?`).get(pathId) as { c: number }).c;
    expect(countAfterFirst).toBe(1);

    const replay = await anon.post(`/api/m/${fx.token}/finish`, {});
    expect(replay.status).toBe(200);
    await A.background.flush();
    const countAfterReplay = (A.sql.prepare(`SELECT COUNT(*) AS c FROM pathway_probes WHERE pathway_id = ?`).get(pathId) as { c: number }).c;
    expect(countAfterReplay).toBe(1);

    const clinical = createClinicalEngineService({
      db: A.db,
      audit: createAuditWriter(A.db),
      logger: silentLogger('bg-dedup')
    });
    const sessionRow = A.sql.prepare(`SELECT id FROM game_sessions WHERE mission_id = ?`).get(fx.missionId) as { id: string };
    const source = `game:${sessionRow.id}`;
    const actor = { staffId: MANAGER_ID, role: 'manager', sessionId: 'bg-test' } as never;
    await clinical.addPathProbe(pathId, { metric: 'accuracy_gonogo', value: 99, direction: 'higher_better', source }, actor);
    await clinical.addPathProbe(pathId, { metric: 'accuracy_gonogo', value: 99, direction: 'higher_better', source }, actor);
    const rows = A.sql.prepare(`SELECT metric, value, source FROM pathway_probes WHERE pathway_id = ? AND source = ?`).all(pathId, source) as unknown as Array<{ metric: string; value: number; source: string }>;
    expect(rows).toHaveLength(1);
    const total = (A.sql.prepare(`SELECT COUNT(*) AS c FROM pathway_probes WHERE pathway_id = ?`).get(pathId) as { c: number }).c;
    expect(total).toBe(1);
  });

  it('پاسخ پایان نشست پیش از کامل شدن تزریق برمی‌گردد — تزریق از مسیر بحرانی بیرون است', async () => {
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?, ?, 'attention_span', 'active', '[]', '[]', ?)`
    ).run(pathId, kid, MANAGER_ID);
    const fx = await seedPlayChain(kid, pathId);
    const clinical = createClinicalEngineService({
      db: A.db,
      audit: createAuditWriter(A.db),
      logger: silentLogger('bg-defer-clinical')
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let injectorCalls = 0;
    const games = createGamesService({
      db: A.db,
      audit: createAuditWriter(A.db),
      logger: silentLogger('bg-defer-games'),
      injectPathProbe: (pid, input, actor) => {
        injectorCalls += 1;
        return gate.then(() => clinical.addPathProbe(pid, input, actor));
      }
    });
    expect(await games.start(fx.token)).toBeTruthy();
    for (let i = 0; i < 4; i++) {
      await games.submitAttempt(fx.token, { item_id: `i${i + 1}`, response: { touched: true }, rt_ms: 500 + i, idem_key: `bg-defer-${i}` });
    }
    const hostTasks: Promise<unknown>[] = [];
    const result = await games.finish(fx.token, undefined, { waitUntil: (p) => hostTasks.push(p) });
    expect(result.metrics.find((m) => m.metricId === 'accuracy_gonogo')?.injected).toBe(true);
    expect(hostTasks.length).toBe(1);
    const beforeRelease = (A.sql.prepare(`SELECT COUNT(*) AS c FROM pathway_probes WHERE pathway_id = ?`).get(pathId) as { c: number }).c;
    expect(beforeRelease).toBe(0);
    release();
    await Promise.allSettled(hostTasks);
    expect(injectorCalls).toBe(1);
    const afterRelease = A.sql.prepare(`SELECT metric, source FROM pathway_probes WHERE pathway_id = ?`).all(pathId) as unknown as Array<{ metric: string; source: string }>;
    expect(afterRelease).toHaveLength(1);
    expect(afterRelease[0].source).toMatch(/^game:/);
  });
});

describe('جهت سنجه و خط هدف در API پراپ — دور ۴-ب', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let kid: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    kid = (await createStudent(mgr)).id;
  });

  function seedPath(): string {
    const pathId = crypto.randomUUID();
    A.sql.prepare(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by)
       VALUES (?, ?, 'reading_fluency', 'active', '[]', '[]', ?)`
    ).run(pathId, kid, MANAGER_ID);
    return pathId;
  }

  it('ثبت هدف نزولی روی مسیر → سری پراپ هم‌نام، جهت lower_better و خط هدف نزولی می‌گیرد', async () => {
    const pathId = seedPath();
    const setTarget = await mgr.patch(`/api/clinical-paths/${pathId}/target`, { metric: 'درصد خطا', direction: 'lower_better', value: 5 });
    expect(setTarget.status).toBe(200);
    const target = dataOf<{ targetMetric: string; targetDirection: string; targetValue: number }>(setTarget);
    expect(target.targetMetric).toBe('درصد خطا');
    expect(target.targetDirection).toBe('lower_better');
    expect(target.targetValue).toBe(5);

    for (const value of [30, 27, 24, 20]) {
      const res = await mgr.post(`/api/clinical-paths/${pathId}/probes`, { metric: 'درصد خطا', value, direction: 'lower_better', unit: 'درصد' });
      expect(res.status).toBe(201);
    }
    const list = dataOf<{ metrics: Array<{ metric: string; direction: string; goalLine: { weeklyGain: number; direction: string; criterion: number } | null; limitWarning: { key: string } | null; verdict: { key: string } }> }>(
      await mgr.get(`/api/clinical-paths/${pathId}/probes`)
    );
    const series = list.metrics.find((m) => m.metric === 'درصد خطا');
    expect(series).toBeTruthy();
    expect(series!.direction).toBe('lower_better');
    expect(series!.verdict.key).toBe('improving');
    expect(series!.goalLine).not.toBeNull();
    expect(series!.goalLine!.direction).toBe('lower_better');
    expect(series!.goalLine!.weeklyGain).toBeCloseTo(-25 / 6, 2);
    expect(series!.goalLine!.criterion).toBe(5);
    expect(series!.limitWarning).toBeNull();
  });

  it('نشستن سنجهٔ نزولی روی کف صفر → هشدار کف در خروجی؛ هدف نامعتبر ۴۰۰ می‌گیرد', async () => {
    const pathId = seedPath();
    const bad = await mgr.patch(`/api/clinical-paths/${pathId}/target`, { metric: 'درصد خطا', direction: 'lower_better' });
    expect(bad.status).toBe(400);
    for (const value of [3, 0, 0]) {
      const res = await mgr.post(`/api/clinical-paths/${pathId}/probes`, { metric: 'درصد خطا', value, direction: 'lower_better' });
      expect(res.status).toBe(201);
    }
    const list = dataOf<{ metrics: Array<{ metric: string; direction: string; limitWarning: { key: string; label: string; text: string } | null }> }>(
      await mgr.get(`/api/clinical-paths/${pathId}/probes`)
    );
    const series = list.metrics.find((m) => m.metric === 'درصد خطا');
    expect(series!.limitWarning).not.toBeNull();
    expect(series!.limitWarning!.key).toBe('floor');
    expect(series!.limitWarning!.label).toBe('سنجه روی کف ممکن');
    expect(series!.limitWarning!.text).toContain('بازبینی');
  });

  it('پراپ دستی بدون منبع می‌ماند؛ مسیر دیگر سرپرست نمی‌تواند هدف بگذارد', async () => {
    const pathId = seedPath();
    const createdRes = await mgr.post(`/api/clinical-paths/${pathId}/probes`, { metric: 'واژه درست در دقیقه', value: 42 });
    expect(createdRes.status).toBe(201);
    const created = createdRes.body as { data: { direction: string; source: string | null } };
    expect(created.data.direction).toBe('higher_better');
    expect(created.data.source).toBeNull();

    const th = await asRole(A, 'therapist');
    const denied = await th.patch(`/api/clinical-paths/${pathId}/target`, { metric: 'واژه درست در دقیقه', direction: 'higher_better', value: 60 });
    expect([403, 404]).toContain(denied.status);
  });
});

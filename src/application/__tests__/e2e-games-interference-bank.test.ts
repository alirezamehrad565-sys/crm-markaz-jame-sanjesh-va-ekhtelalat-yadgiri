import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { FLANKER_DURATION_BANK, FLANKER_INTERFERENCE_BANK } from '../../../scripts/make-flanker-seed-sql.mjs';
import { STROOP_DURATION_BANK, STROOP_INTERFERENCE_BANK } from '../../../scripts/make-stroop-seed-sql.mjs';

interface LinkBody { jti: string; token: string; url: string; expiresAt: string }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

type AnyBank = { body: { missions: Array<{ items: Array<Record<string, unknown>> }> } };

function correctMapOf(bank: AnyBank): Map<string, number> {
  return new Map(bank.body.missions[0].items.map((it) => [it.id as string, it.correct as number]));
}

describe('گیت تداخل روی بانک بازموزان‌شده 0164 (G5/D3.1) — نشست کامل سرور-به-سرور', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let newFlankerRx: string;
  let oldFlankerRx: string;
  let newStroopRx: string;
  let oldStroopRx: string;

  beforeAll(async () => {
    A = createTestApp();
    (A.env as Record<string, unknown>).API_TOKEN_GET_RATE_LIMIT_PER_MIN = '0';
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 8 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;

    /* ردیف‌های game_metrics در تولید از seedهای پایهٔ ۱٫۰٫۰ می‌آیند (خارج از مایگریشن‌ها) —
       عین همان ردیف‌ها برای گیت هدف/انتشار این محیط آزمون بذر می‌شوند. */
    A.sql.exec(`
      INSERT OR IGNORE INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES
        ('accuracy_flanker', 'دقت دنبال‌کردن نگاه گرگِ وسط', 'percent', 1, 'auto', 'accuracy'),
        ('median_rt_flanker', 'میانهٔ زمان پاسخ به گرگِ وسط', 'ms', 0, 'auto', 'median_rt'),
        ('accuracy_stroop', 'دقت لمس رنگ جوهر', 'percent', 1, 'auto', 'accuracy'),
        ('median_rt_stroop', 'میانهٔ زمان نخستین لمس', 'ms', 0, 'auto', 'median_rt');
    `);

    for (const g of [
      { id: 'flanker_attention', title_fa: 'توجه و تمرکز — دنبال‌کردن نگاه گرگ', package_id: 'flanker1', metric_id: 'accuracy_flanker' },
      { id: 'stroop_attention', title_fa: 'توجه و تمرکز — رنگ جوهر را بگیر', package_id: 'stroop1', metric_id: 'accuracy_stroop' }
    ]) {
      const res = await mgr.post('/api/games/goals', g);
      if (res.status >= 300) throw new Error(`goal ${g.id} failed: ${res.status} ${JSON.stringify(res.body)}`);
    }

    const rxOf = async (packageId: string, packageVersion: string, goalId: string): Promise<string> => {
      const res = await mgr.post('/api/games/prescriptions', {
        child_id: kid, package_id: packageId, package_version: packageVersion, goal_id: goalId
      });
      if (res.status >= 300) throw new Error(`prescription ${packageId}@${packageVersion} failed: ${res.status} ${JSON.stringify(res.body)}`);
      return dataOf<{ id: string }>(res).id;
    };

    newFlankerRx = await rxOf('flanker1', '1.2.0', 'flanker_attention');
    oldFlankerRx = await rxOf('flanker1', '1.1.0', 'flanker_attention');
    newStroopRx = await rxOf('stroop1', '1.3.0', 'stroop_attention');
    oldStroopRx = await rxOf('stroop1', '1.2.0', 'stroop_attention');
  });

  async function fullSession(
    rxId: string,
    missionRef: string,
    correct: Map<string, number>,
    tag: string,
    dayOffset = 0
  ): Promise<{ validity: string; results: Record<string, unknown>; line: string; activity: Record<string, unknown> }> {
    const day = new Date(Date.now() + dayOffset * 24 * 3600 * 1000 + 3.5 * 3600 * 1000).toISOString().slice(0, 10);
    const m = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: missionRef, scheduled_for: day });
    if (m.status >= 300) throw new Error(`mission ${missionRef} failed: ${m.status} ${JSON.stringify(m.body)}`);
    const mid = dataOf<{ id: string }>(m).id;
    const lres = await mgr.post(`/api/games/missions/${mid}/link`, {});
    if (lres.status >= 300) throw new Error(`link failed: ${lres.status} ${JSON.stringify(lres.body)}`);
    const link = dataOf<LinkBody>(lres);
    await anon.post(`/api/m/${link.token}/start`, {});
    const first = await anon.get(`/api/m/${link.token}/next-item`);
    if (first.status >= 300) throw new Error(`next-item failed for ${tag}: ${first.status} ${JSON.stringify(first.body)}`);
    const nx = dataOf<{ progress: { done: number; total: number } }>(first);
    for (let i = 0; i < nx.progress.total; i++) {
      const nxt = await anon.get(`/api/m/${link.token}/next-item`);
      if (nxt.status >= 300) throw new Error(`next-item #${i} failed for ${tag}: ${nxt.status} ${JSON.stringify(nxt.body)}`);
      const it = dataOf<{ item: { id: string } | null }>(nxt).item;
      if (!it) break;
      const ares = await anon.post(`/api/m/${link.token}/attempts`, {
        item_id: it.id,
        response: { option: correct.get(it.id) ?? 0 },
        rt_ms: 600,
        idem_key: `${tag}-${it.id}-${i}`
      });
      if (ares.status >= 300) throw new Error(`attempt ${it.id} failed for ${tag}: ${ares.status} ${JSON.stringify(ares.body)}`);
    }
    const fin = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${link.token}/finish`, {}));
    expect(fin.state.state).toBe('child_done');
    const row = A.sql
      .prepare(`SELECT validity, results_json FROM game_sessions WHERE link_jti = ?`)
      .get(link.jti) as { validity: string; results_json: string };
    const results = JSON.parse(row.results_json) as {
      activity_lines_fa: string[];
      session_result: { activities: Array<Record<string, unknown>> };
    };
    const activity = results.session_result.activities[0];
    return { validity: row.validity, results, line: results.activity_lines_fa[0], activity };
  }

  const metricValue = (activity: Record<string, unknown>, id: string): number | null => {
    const metrics = activity.metrics as Array<{ metric_id: string; value: number | null }>;
    return metrics.find((m) => m.metric_id === id)?.value ?? null;
  };

  it('فلنکر — نشست کامل بانک تازه flanker1@1.2.0: تداخل معتبر می‌شود (۱۲ هم‌خوانِ سنجش‌پذیر) و بدون برچسب نمونهٔ کم', async () => {
    const s = await fullSession(newFlankerRx, 'flanker_v1', correctMapOf(FLANKER_INTERFERENCE_BANK as unknown as AnyBank), 'w179fn', 0);
    expect(s.validity).toBe('valid');
    expect(metricValue(s.activity, 'flanker_interference_congruent_n')).toBe(12);
    expect(metricValue(s.activity, 'flanker_interference_ms')).not.toBeNull();
    expect(metricValue(s.activity, 'flanker_congruent_acc_pct')).toBe(100);
    expect(s.line).toContain('هزینهٔ تداخل');
    expect(s.line).not.toContain('نامعتبر — نمونهٔ کم');
  });

  it('فلنکر — نشست کامل بانک قدیم flanker1@1.1.0 همچنان صادقانه «نامعتبر — نمونهٔ کم» می‌گیرد (۶ هم‌خوان)', async () => {
    const s = await fullSession(oldFlankerRx, 'flanker_v1', correctMapOf(FLANKER_DURATION_BANK as unknown as AnyBank), 'w179fo', 1);
    expect(s.validity).toBe('valid');
    expect(metricValue(s.activity, 'flanker_interference_congruent_n')).toBe(6);
    expect(s.line).toContain('هزینهٔ تداخل: نامعتبر — نمونهٔ کم');
    expect(s.line).toContain('۶ هم‌خوانِ سنجش‌پذیر');
  });

  it('استروپ — نشست کامل بانک تازه stroop1@1.3.0: تداخل معتبر می‌شود (۱۲ هم‌خوانِ سنجش‌پذیر)', async () => {
    const s = await fullSession(newStroopRx, 'stroop_v1', correctMapOf(STROOP_INTERFERENCE_BANK as unknown as AnyBank), 'w179sn', 2);
    expect(s.validity).toBe('valid');
    expect(metricValue(s.activity, 'stroop_interference_congruent_n')).toBe(12);
    expect(metricValue(s.activity, 'stroop_interference_ms')).not.toBeNull();
    expect(s.line).toContain('هزینهٔ تداخل');
    expect(s.line).not.toContain('نامعتبر — نمونهٔ کم');
  });

  it('استروپ — نشست کامل بانک قدیم stroop1@1.2.0 همچنان «نامعتبر — نمونهٔ کم» با ۳ هم‌خوان', async () => {
    const s = await fullSession(oldStroopRx, 'stroop_v1', correctMapOf(STROOP_DURATION_BANK as unknown as AnyBank), 'w179so', 3);
    expect(s.validity).toBe('valid');
    expect(metricValue(s.activity, 'stroop_interference_congruent_n')).toBe(3);
    expect(s.line).toContain('هزینهٔ تداخل: نامعتبر — نمونهٔ کم');
    expect(s.line).toContain('۳ هم‌خوانِ سنجش‌پذیر');
  });

  it('سازگاری رکوردهای قدیمی — چهار نسخهٔ بانک هر دو بازی منتشر می‌مانند و تجویزهای قفل‌برنسخه معتبرند', () => {
    const rows = A.sql.prepare(
      `SELECT id, version, status FROM game_packages WHERE id IN ('flanker1','stroop1') ORDER BY id, version`
    ).all() as Array<{ id: string; version: string; status: string }>;
    expect(rows).toEqual([
      { id: 'flanker1', version: '1.1.0', status: 'published' },
      { id: 'flanker1', version: '1.2.0', status: 'published' },
      { id: 'stroop1', version: '1.2.0', status: 'published' },
      { id: 'stroop1', version: '1.3.0', status: 'published' }
    ]);
  });
});

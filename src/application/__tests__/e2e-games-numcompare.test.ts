import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { NUMCOMPARE_BANKS } from '../../../scripts/make-numcompare-seed-sql.mjs';
import type { NumcompareItem } from '../../../scripts/make-numcompare-seed-sql.mjs';

interface LinkBody { jti: string; token: string; url: string; expiresAt: string }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

const bank = NUMCOMPARE_BANKS[0];
const mission = bank.body.missions[0];
const itemById: Record<string, NumcompareItem> = Object.fromEntries(
  mission.items.map((it) => [it.id, it])
);
const truthOf = (id: string) => itemById[id].correct;
const FA_OK = 'گرفتی!';
const FA_RETRY = 'این یکی سخته؛ بیا با هم دوباره نگاهش کنیم.';

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

describe('مقایسهٔ گله‌ها (numcompare) — زنجیرهٔ کامل کودک', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let studentId: string;
  let rxId: string;
  let link: LinkBody;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    studentId = (await createStudent(mgr)).id;

    const metric = await mgr.post('/api/games/metrics', {
      id: 'accuracy_numcompare', title_fa: 'دقت مقایسهٔ کمیتی', unit: 'percent',
      higher_is_better: true, source: 'auto', formula: 'accuracy'
    });
    expect([200, 201, 409]).toContain(metric.status);

    const up = await mgr.post('/api/games/packages', { ...bank });
    expect([200, 201, 409]).toContain(up.status);
    const pub = await mgr.post('/api/games/packages/numcompare1/1.0.0/publish', {});
    expect(pub.status).toBe(200);
    interface PkgRow { id: string; version: string; status: string; body: { missions: { items: unknown[] }[] } }
    const pkgs = dataOf<PkgRow[]>(await mgr.get('/api/games/packages'));
    const seeded = pkgs.find((p) => p.id === 'numcompare1' && p.version === '1.0.0');
    expect(seeded?.status).toBe('published');
    expect(seeded?.body.missions[0]?.items).toHaveLength(32);

    const goal = await mgr.post('/api/games/goals', {
      id: 'numcompare', title_fa: 'مقایسهٔ کمیتی', package_id: 'numcompare1', metric_id: 'accuracy_numcompare'
    });
    expect([200, 201]).toContain(goal.status);

    const rx = await mgr.post('/api/games/prescriptions', {
      child_id: studentId, package_id: 'numcompare1', package_version: '1.0.0', goal_id: 'numcompare'
    });
    expect(rx.status).toBe(201);
    rxId = dataOf<{ id: string }>(rx).id;
    const m = await mgr.post('/api/games/missions', {
      prescription_id: rxId, mission_ref: 'numcompare_m1', scheduled_for: todayYmd()
    });
    link = dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(m).id}/link`, {}));
  });

  it('start: مرحلهٔ ۱ «چمنزار آشنا» با گله‌های باند a — کلاینت هیچ کلیدی نمی‌بیند', async () => {
    const st = dataOf<Record<string, unknown>>(await anon.post(`/api/m/${link.token}/start`, {}));
    expect(st.playGame).toBe('numcompare');
    const stage = st.playStage as { id: string; title_fa: string; total: number; index: number };
    expect(stage.id).toBe('s1');
    expect(stage.title_fa).toBe('چمنزار آشنا');
    expect(st.playHint ?? null).toBeNull();
    const html = await (await A.app.request(`/m/${link.token}`, {}, A.env as never)).text();
    expect(html).toContain('data-kind="numcompare"');
  });

  it('nextItem: آیتم choice دوگله‌ای — مجموع s1 برابر ۱۳ (۷ آموزش باند a + ۶ پروب)؛ بدون correct', async () => {
    const first = dataOf<{ item: Record<string, unknown>; progress: { done: number; total: number } }>(
      await anon.get(`/api/m/${link.token}/next-item`));
    expect(first.item?.id).toBe('nc1-train-a01');
    expect(first.item?.type).toBe('choice');
    expect(first.item?.options).toHaveLength(2);
    const stim = first.item?.stim as { herd?: unknown[]; band?: string; ratio?: number };
    expect(Array.isArray(stim.herd)).toBe(true);
    expect(stim.herd).toHaveLength(2);
    expect(first.progress.total).toBe(13);
    const s = JSON.stringify(first);
    expect(s).not.toContain('correct');
    expect(s).not.toContain('tolerance');
  });

  it('بازخورد دو-حالتهٔ آرام: درست/نادرست با نمایش گلهٔ درست — پروب بی‌پیام', async () => {
    const tk = link.token;
    const exact = dataOf<{ message: string; correct: boolean; answer_display: string | null }>(
      await anon.post(`/api/m/${tk}/attempts`, { item_id: 'nc1-train-a01', response: { option: truthOf('nc1-train-a01') }, rt_ms: 1400, idem_key: 'nc-exact-01' }));
    expect(exact.correct).toBe(true);
    expect(exact.message).toBe(FA_OK);
    const miss = dataOf<{ message: string; correct: boolean; answer_display: string | null }>(
      await anon.post(`/api/m/${tk}/attempts`, { item_id: 'nc1-train-a02', response: { option: 1 - truthOf('nc1-train-a02') }, rt_ms: 1600, idem_key: 'nc-miss-01' }));
    expect(miss.correct).toBe(false);
    expect(miss.message).toBe(FA_RETRY);
    expect(miss.answer_display).toBe(itemById['nc1-train-a02'].options[truthOf('nc1-train-a02')].label);
    const probe = dataOf<{ phase: string; message?: string; correct?: boolean }>(
      await anon.post(`/api/m/${tk}/attempts`, { item_id: 'nc1-probe-p01', response: { option: truthOf('nc1-probe-p01') }, rt_ms: 1300, idem_key: 'nc-probe-1' }));
    expect(probe.phase).toBe('probe');
    expect(probe.message).toBeUndefined();
    expect(probe.correct).toBeUndefined();
  });

  it('سد سروری آیتم پاسخ‌داده‌شده — idem_key تازه پاسخ دوم نمی‌سازد (G1)', async () => {
    const again = dataOf<{ correct: boolean; message: string }>(
      await anon.post(`/api/m/${link.token}/attempts`, { item_id: 'nc1-train-a01', response: { option: 1 - truthOf('nc1-train-a01') }, rt_ms: 700, idem_key: 'nc-exact-02' }));
    expect(again.correct).toBe(true);
    expect(again.message).toBe(FA_OK);
  });

  it('finish: سنجهٔ accuracy_numcompare از پروب‌ها + سه‌ستارهٔ چمنزار آشنا + دعوت چمنزار سبز', async () => {
    const tk = link.token;
    for (const id of ['nc1-train-a03', 'nc1-train-a04', 'nc1-train-a05', 'nc1-train-a06', 'nc1-train-a07',
      'nc1-probe-p02', 'nc1-probe-p03', 'nc1-probe-p04', 'nc1-probe-p05', 'nc1-probe-p06']) {
      await anon.post(`/api/m/${tk}/attempts`, { item_id: id, response: { option: truthOf(id) }, rt_ms: 1100, idem_key: 'nc-fin-' + id });
    }
    const fin = dataOf<{ state: { state: string; playStageResult?: { title_fa: string; stars: number; next_title_fa: string | null; passed: boolean; stars_total: number } }; metrics: { metricId: string; value: number }[] }>(
      await anon.post(`/api/m/${tk}/finish`, { session_evidence: { pause_count: 0, pause_total_ms: 0 } }));
    expect(fin.state.state).toBe('child_done');
    const res = fin.state.playStageResult;
    expect(res?.title_fa).toBe('چمنزار آشنا');
    expect(res?.stars).toBe(3);
    expect(res?.passed).toBe(true);
    expect(res?.next_title_fa).toBe('چمنزار سبز');
    const byId = Object.fromEntries(fin.metrics.map((x) => [x.metricId, x.value]));
    expect(byId['accuracy_numcompare']).toBe(100);
  });

  it('جلسهٔ بعد: چمنزار سبز باز می‌شود — باند a و b با هر شش پروب (۲۰ آیتم)', async () => {
    const m2 = await mgr.post('/api/games/missions', {
      prescription_id: rxId, mission_ref: 'numcompare_m1', scheduled_for: todayYmd()
    });
    expect(m2.status).toBe(201);
    const link2 = dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(m2).id}/link`, {}));
    const st = dataOf<{ playStage?: { id: string; title_fa: string } }>(
      await anon.post(`/api/m/${link2.token}/start`, {}));
    expect(st.playStage?.id).toBe('s2');
    expect(st.playStage?.title_fa).toBe('چمنزار سبز');
    const first = dataOf<{ item: { id: string }; progress: { total: number } }>(
      await anon.get(`/api/m/${link2.token}/next-item`));
    expect(first.item?.id).toBe('nc1-train-a01');
    expect(first.progress.total).toBe(20);
  });

  it('پیش‌نمایش درمانگر: بانک authored بدون کلید + بازخورد آموزشی بی‌سرزنش', async () => {
    const pv = dataOf<{ url: string; token: string }>(
      await mgr.post('/api/games/preview', { package_id: 'numcompare1', version: '1.0.0' }));
    expect(pv.url).toContain('/play/preview/');
    const html = await (await A.app.request(`/play/preview/${pv.token}`, {}, A.env as never)).text();
    expect(html).toContain('data-kind="numcompare"');
    const item0 = (await (await A.app.request(`/api/play/preview/${pv.token}/item/0`, {}, A.env as never)).json()) as { data: { item: { id: string; type: string } | null; progress: { total: number } } };
    expect(item0.data.item?.id).toBe('nc1-train-a01');
    expect(item0.data.item?.type).toBe('choice');
    expect(item0.data.progress.total).toBe(32);
    const fb = (await (await A.app.request(`/api/play/preview/${pv.token}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ item_id: 'nc1-train-a01', response: { option: truthOf('nc1-train-a01') }, rt_ms: 900 })
    }, A.env as never)).json()) as { data: { message: string; correct: boolean } };
    expect(fb.data.correct).toBe(true);
    expect(fb.data.message).toBe(FA_OK);
  });

  it('گزارش درمانگر: خلاصهٔ جلسه با دقت ۱۲ از ۱۳ و سه‌ستارهٔ مرحله', async () => {
    const rep = dataOf<{ sessions: { computed: { summary: { pct?: { accuracy?: number | null }; stage?: { stars?: number } } | null } | null }[] }>(
      await mgr.get(`/api/games/children/${studentId}/report`));
    expect(rep.sessions.length).toBeGreaterThan(0);
    const sum = rep.sessions[0]!.computed?.summary ?? null;
    expect(sum?.stage?.stars).toBe(3);
    expect(sum?.pct?.accuracy).toBeCloseTo(92.31, 1);
  });
});

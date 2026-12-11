import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { MATHFACTS_BANKS } from '../../../scripts/make-mathfacts-seed-sql.mjs';
import type { MathFactsItem } from '../../../scripts/make-mathfacts-seed-sql.mjs';

interface LinkBody { jti: string; token: string; url: string; expiresAt: string }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

const FA = '۰۱۲۳۴۵۶۷۸۹';
const bank = MATHFACTS_BANKS[0];
const mission = bank.body.missions[0];
const items = mission.items as MathFactsItem[];
const itemById = new Map(items.map((it) => [it.id, it]));

function answerOf(op: '+' | '-' | '×', a: number, b: number): number {
  return op === '+' ? a + b : op === '-' ? a - b : a * b;
}

function labelToNumber(label: string): number {
  return Number([...label].map((ch) => String(FA.indexOf(ch))).join(''));
}

function correctIndexOf(item: MathFactsItem): number {
  const ans = answerOf(item.stim.op, item.stim.a, item.stim.b);
  const idx = item.options.findIndex((o) => labelToNumber(o.label) === ans);
  if (idx < 0) throw new Error('جواب درست در گزینه‌ها نیست: ' + item.id);
  return idx;
}

function wrongIndexOf(item: MathFactsItem): number {
  const ci = correctIndexOf(item);
  return (ci + 1) % 3;
}

const S1_IDS = items
  .filter((it) => it.phase === 'probe' || it.stim.band === 'a')
  .map((it) => it.id);

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

describe('قطار حساب mathfacts1@1.0.0 — زنجیرهٔ کامل کودک از بانک مایگریشن 0151', () => {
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
      id: 'accuracy_facts_math', title_fa: 'دقت واقعیت‌های حسابی', unit: 'percent',
      higher_is_better: true, source: 'auto', formula: 'accuracy'
    });
    expect([200, 201, 409]).toContain(metric.status);

    const pkgs = dataOf<{ id: string; version: string; status: string }[]>(await mgr.get('/api/games/packages'));
    const seeded = pkgs.find((p) => p.id === 'mathfacts1' && p.version === '1.0.0');
    /* موج ۱.۲۷.۱۷۶ — بانک قطار حساب با مایگریشن 0163 بازنشسته شد؛ این زنجیره عین
       «تجویز قفل‌برنسخهٔ در جریان» است: ردیف برای شبیه‌سازی تجویزِ پیش از بازنشستگی
       به published بازگردانده می‌شود (قرارداد retire: تجویزهای موجود باز می‌مانند). */
    expect(seeded?.status).toBe('retired');
    A.sql.prepare(`UPDATE game_packages SET status = 'published' WHERE id = 'mathfacts1' AND version = '1.0.0'`).run();

    const goal = await mgr.post('/api/games/goals', {
      id: 'math_facts', title_fa: 'بازیابی واقعیت‌های حسابی',
      package_id: 'mathfacts1', metric_id: 'accuracy_facts_math', age_min: 6, age_max: 8
    });
    expect(goal.status).toBe(201);

    const rx = await mgr.post('/api/games/prescriptions', {
      child_id: studentId, package_id: 'mathfacts1', package_version: '1.0.0', goal_id: 'math_facts'
    });
    expect(rx.status).toBe(201);
    rxId = dataOf<{ id: string }>(rx).id;

    const m = await mgr.post('/api/games/missions', {
      prescription_id: rxId, mission_ref: 'mathfacts_m1', scheduled_for: todayYmd()
    });
    expect(m.status).toBe(201);
    link = dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(m).id}/link`, {}));
  });

  it('start: مرحلهٔ s1 «ایستگاه کوچک» — کلاینت هیچ کلیدی نمی‌بیند', async () => {
    const st = dataOf<Record<string, unknown>>(await anon.post(`/api/m/${link.token}/start`, {}));
    expect(st.playGame).toBe('mathfacts');
    const stage = st.playStage as { id: string; title_fa: string } | undefined;
    expect(stage?.id).toBe('s1');
    expect(stage?.title_fa).toBe('ایستگاه کوچک');
    expect(st.playHint ?? null).toBeNull();
    const html = await (await A.app.request(`/m/${link.token}`, {}, A.env as never)).text();
    expect(html).toContain('data-kind="mathfacts"');
    expect(html).not.toContain('"correct"');
    expect(html).not.toContain('mf1-');
    expect(html).not.toContain('"stim"');
    expect(html).not.toContain('"window_ms"');
    expect(html).not.toContain('"options"');
  });

  it('nextItem: اولین آیتم choice با سه گزینه — بدون correct، استیج s1 سیزده‌تایی', async () => {
    const first = dataOf<{ item: Record<string, unknown>; progress: { done: number; total: number } }>(
      await anon.get(`/api/m/${link.token}/next-item`));
    expect(first.item?.id).toBe('mf1-train-a01');
    expect(first.item?.type).toBe('choice');
    expect((first.item?.options as { label: string }[] | undefined)?.length).toBe(3);
    const stim = first.item?.stim as { band?: string; op?: string; a?: number; b?: number } | undefined;
    expect(stim?.band).toBe('a');
    expect(stim?.op).toBe('+');
    expect(typeof stim?.a).toBe('number');
    expect(typeof stim?.b).toBe('number');
    expect(first.progress.total).toBe(13);
    const s = JSON.stringify(first);
    expect(s).not.toContain('correct');
    expect(s).not.toContain('tolerance');
  });

  it('attempts: پاسخ نادرست با بازخورد آرام و answer_display، پاسخ درست، پروب بی‌پیام، سد G1', async () => {
    const tk = link.token;
    const a01 = itemById.get('mf1-train-a01')!;
    const miss = dataOf<{ correct: boolean; message: string; answer_display: string | null }>(
      await anon.post(`/api/m/${tk}/attempts`, {
        item_id: 'mf1-train-a01', response: { option: wrongIndexOf(a01), timed_out: false }, rt_ms: 1800, idem_key: 'mf-miss-001'
      }));
    expect(miss.correct).toBe(false);
    expect(miss.message).toBe('این یکی سخته؛ بیا با هم دوباره نگاهش کنیم.');
    expect(miss.answer_display).toBe(a01.options[correctIndexOf(a01)].label);

    const again = dataOf<{ correct: boolean; message: string; answer_display: string | null }>(
      await anon.post(`/api/m/${tk}/attempts`, {
        item_id: 'mf1-train-a01', response: { option: correctIndexOf(a01) }, rt_ms: 700, idem_key: 'mf-miss-002'
      }));
    expect(again.correct).toBe(false);
    expect(again.message).toBe(miss.message);
    expect(again.answer_display).toBe(miss.answer_display);

    const a02 = itemById.get('mf1-train-a02')!;
    const hit = dataOf<{ correct: boolean; message: string; answer_display: string | null }>(
      await anon.post(`/api/m/${tk}/attempts`, {
        item_id: 'mf1-train-a02', response: { option: correctIndexOf(a02) }, rt_ms: 2200, idem_key: 'mf-hit-001'
      }));
    expect(hit.correct).toBe(true);
    expect(hit.message).toBe('گرفتی!');
    expect(hit.answer_display).toBeNull();

    const firstProbe = items.find((it) => it.phase === 'probe')!;
    const probe = dataOf<{ phase: string; message?: string; correct?: boolean }>(
      await anon.post(`/api/m/${tk}/attempts`, {
        item_id: firstProbe.id, response: { option: correctIndexOf(firstProbe) }, rt_ms: 1500, idem_key: 'mf-probe-1'
      }));
    expect(probe.phase).toBe('probe');
    expect(probe.message).toBeUndefined();
    expect(probe.correct).toBeUndefined();
  });

  it('finish: accuracy_facts_math = ۱۰۰ از شش پروب — سه‌ستاره و دعوت ایستگاه دوم', async () => {
    const tk = link.token;
    const rest = S1_IDS.filter((id) => id !== 'mf1-train-a01' && id !== 'mf1-train-a02' &&
      id !== items.find((it) => it.phase === 'probe')!.id);
    for (const id of rest) {
      const it = itemById.get(id)!;
      const res = await anon.post(`/api/m/${tk}/attempts`, {
        item_id: id, response: { option: correctIndexOf(it) }, rt_ms: 900 + (it.stim.a + it.stim.b) * 10,
        idem_key: 'mf-fin-' + id
      });
      expect(res.status).toBe(200);
    }
    const fin = dataOf<{ state: { state: string; playStageResult?: { title_fa: string; stars: number; next_title_fa: string | null; passed: boolean; stars_total: number } }; metrics: { metricId: string; value: number; probeCount: number }[] }>(
      await anon.post(`/api/m/${tk}/finish`, { session_evidence: { pause_count: 0, pause_total_ms: 0 } }));
    expect(fin.state.state).toBe('child_done');
    const res = fin.state.playStageResult;
    expect(res?.title_fa).toBe('ایستگاه کوچک');
    expect(res?.stars).toBe(3);
    expect(res?.passed).toBe(true);
    expect(res?.next_title_fa).toBe('ایستگاه دوم');
    const byId = Object.fromEntries(fin.metrics.map((x) => [x.metricId, x.value]));
    expect(byId['accuracy_facts_math']).toBe(100);
    const probeMetric = fin.metrics.find((x) => x.metricId === 'accuracy_facts_math');
    expect(probeMetric?.probeCount).toBe(6);
  });

  it('جلسهٔ بعد: ایستگاه دوم (s2) — باندهای a و b با پروب مشترک', async () => {
    const m2 = await mgr.post('/api/games/missions', {
      prescription_id: rxId, mission_ref: 'mathfacts_m1', scheduled_for: todayYmd()
    });
    expect(m2.status).toBe(201);
    const link2 = dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(m2).id}/link`, {}));
    const st = dataOf<{ playStage?: { id: string; title_fa: string } }>(
      await anon.post(`/api/m/${link2.token}/start`, {}));
    expect(st.playStage?.id).toBe('s2');
    expect(st.playStage?.title_fa).toBe('ایستگاه دوم');
    const first = dataOf<{ item: { id: string }; progress: { done: number; total: number } }>(
      await anon.get(`/api/m/${link2.token}/next-item`));
    expect(first.item?.id).toBe('mf1-train-a01');
    expect(first.progress.total).toBe(20);
  });

  it('پیش‌نمایش درمانگر: آیتم authored بی‌کلید + بازخورد بی‌نوشت روی پاسخ درست', async () => {
    const pv = dataOf<{ url: string; token: string }>(
      await mgr.post('/api/games/preview', { package_id: 'mathfacts1', version: '1.0.0' }));
    expect(pv.url).toContain('/play/preview/');
    const html = await (await A.app.request(`/play/preview/${pv.token}`, {}, A.env as never)).text();
    expect(html).toContain('data-kind="mathfacts"');
    const item0 = (await (await A.app.request(`/api/play/preview/${pv.token}/item/0`, {}, A.env as never)).json()) as {
      data: { item: { id: string; type: string; options: { label: string }[] } | null; progress: { total: number } };
    };
    expect(item0.data.item?.id).toBe('mf1-train-a01');
    expect(item0.data.item?.type).toBe('choice');
    expect(item0.data.item?.options).toHaveLength(3);
    expect(item0.data.progress.total).toBe(32);
    expect(JSON.stringify(item0.data)).not.toContain('correct');
    const fb = (await (await A.app.request(`/api/play/preview/${pv.token}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ item_id: 'mf1-train-a01', response: { option: correctIndexOf(itemById.get('mf1-train-a01')!) }, rt_ms: 800 })
    }, A.env as never)).json()) as { data: { message: string; correct: boolean } };
    expect(fb.data.correct).toBe(true);
    expect(fb.data.message).toBe('گرفتی!');
  });

  it('گزارش درمانگر: خلاصهٔ محاسبه‌شده با دقت ۹۲.۳۱ (یک پاسخ نادرست عمدی) و سه‌ستارهٔ مرحله', async () => {
    const rep = dataOf<{ sessions: { computed: { metrics: { metricId: string; value: number }[]; summary: { pct?: { accuracy?: number | null }; stage?: { stars: number; title_fa: string } } } }[] }>(
      await mgr.get(`/api/games/children/${studentId}/report`));
    expect(rep.sessions.length).toBeGreaterThan(0);
    const sum = rep.sessions[0].computed.summary;
    expect(sum.pct?.accuracy).toBeCloseTo(92.31, 1);
    expect(sum.stage?.stars).toBe(3);
    expect(sum.stage?.title_fa).toBe('ایستگاه کوچک');
    const met = rep.sessions[0].computed.metrics.find((x) => x.metricId === 'accuracy_facts_math');
    expect(met?.value).toBe(100);
  });
});

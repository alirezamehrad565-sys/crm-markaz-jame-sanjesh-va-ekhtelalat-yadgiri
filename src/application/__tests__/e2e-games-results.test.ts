import { describe, it, expect, beforeAll } from 'vitest';
import { tehranDayRange } from '@core/shared';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';

interface LinkBody { jti: string; token: string; url: string; expiresAt: string }
interface SeqAddress { index: number; ref: string; slot: number; order: number; mission_id: string; session_id: string; token: string; url: string; expires_at: string }
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }
interface StageInfo { id: string; index: number; title_fa: string; passed: boolean; stars: number }
interface ResultItem { activity_index: number | null; session_id: string | null; mission_ref: string | null; state: string | null; attempt_count: number; stage: StageInfo | null; attempts: Array<{ item_id: string; phase: string; correct: boolean | null; rt_ms: number | null; rt_valid: boolean; created_at: string; metrics: Array<{ key: string; value: number | null; unit: string }> }> }
interface ResultsBody { session_id: string; items: ResultItem[]; stars_total: number }
interface SummaryBody { session_result: { activity_count: number; attempt_count: number; composite_score: number | null; composite_label_fa: string | null; age_band: string | null; age_assumed: boolean; activities: Array<{ kind: string; mission_ref: string; band_score: number | null; band_label_fa: string | null }> }; activity_lines_fa: string[]; session_line_fa: string; trend_lines_fa: string[]; disclaimer_fa: string }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

function gonogoItems(prefix: string): Array<Record<string, unknown>> {
  return [
    { id: `${prefix}-tr-go1`, phase: 'train', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
    { id: `${prefix}-tr-go2`, phase: 'train', type: 'touch_report', stim: { shape: 'circle', color: 'yellow' }, correct_touch: true },
    { id: `${prefix}-tr-nogo1`, phase: 'train', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false },
    { id: `${prefix}-pr-go1`, phase: 'probe', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
    { id: `${prefix}-pr-go2`, phase: 'probe', type: 'touch_report', stim: { shape: 'circle', color: 'yellow' }, correct_touch: true },
    { id: `${prefix}-pr-nogo1`, phase: 'probe', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false }
  ];
}

function packageBody() {
  return {
    package_id: 'results-train', version: '1.0.0', title_fa: 'بستهٔ موتور نتایج', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body: {
      package_id: 'results-train', goals: ['inhibition_results'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [
        { id: 'res_gng1', game: 'gonogo', goal: 'inhibition_results', metric: 'accuracy_gonogo', title: 'نگهبان سیاره', mastery: { threshold: 85, sessions: 2 }, items: gonogoItems('m1') },
        { id: 'res_gng2', game: 'gonogo', goal: 'inhibition_results', metric: 'accuracy_gonogo', title: 'غار حقه‌باز', mastery: { threshold: 85, sessions: 2 }, items: gonogoItems('m2') }
      ]
    }
  };
}

async function playAll(anon: Api, token: string, tag: string): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const it = dataOf<{ item: { id: string } | null }>(await anon.get(`/api/m/${token}/next-item`)).item;
    if (!it) break;
    await anon.post(`/api/m/${token}/attempts`, {
      item_id: it.id,
      response: { touched: it.id.includes('nogo') ? false : true, touch_count: 1, premature_count: 0, multiple_count: 0, out_of_surface_count: 0, presented_at: 1000, frame_drops: 0, window_ms: 1500 },
      rt_ms: 420,
      idem_key: `${tag}-${it.id}`
    });
  }
  return dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${token}/finish`, {})).state.state;
}

async function runGroup(mgr: Api, anon: Api, childId: string, tag: string): Promise<{ group: GroupBody; sessionIds: string[] }> {
  const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
    child_id: childId,
    items: [
      { ref: 'res_gng1', slot: 1, order: 1 },
      { ref: 'res_gng2', slot: 0, order: 0 }
    ]
  }));
  expect(group.seq.length).toBe(2);
  for (const addr of group.seq) {
    await anon.post(`/api/m/${addr.token}/start`, {});
    const fin = await playAll(anon, addr.token, `${tag}-${addr.index}`);
    expect(fin).toBe('child_done');
  }
  return { group, sessionIds: group.seq.map((a) => a.session_id) };
}

describe('موتور نتایج و نشست چندفعالیتی تبلت (R1-V3)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let secretary: Api;
  let kid: string;
  let rxId: string;
  let group1: GroupBody;
  let group1IssuedAt = 0;
  let sessionIds1: string[];

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    secretary = await asRole(A, 'secretary');
    kid = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 8 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;

    await mgr.post('/api/games/goals', { id: 'inhibition_results', title_fa: 'بازداری پاسخ (نتایج)', package_id: 'results-train', metric_id: 'accuracy_gonogo' });
    await mgr.post('/api/games/packages', packageBody());
    await mgr.post('/api/games/packages/results-train/1.0.0/publish', {});
    rxId = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'results-train', package_version: '1.0.0', goal_id: 'inhibition_results'
    })).id;
    for (const ref of ['res_gng1', 'res_gng2']) {
      await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: ref, scheduled_for: todayYmd() });
    }
    group1IssuedAt = Date.now();
    group1 = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'res_gng1', slot: 1, order: 1 },
        { ref: 'res_gng2', slot: 0, order: 0 }
      ]
    }));
  });

  it('ساخت نشست: توکن کوتاه‌عمر، صف مرتب با order، جلسه‌های parent_pre با گروه و ترتیب', async () => {
    expect(group1.seq.map((a) => a.ref)).toEqual(['res_gng2', 'res_gng1']);
    expect(group1.seq.map((a) => a.index)).toEqual([0, 1]);
    expect(group1.seq.map((a) => a.order)).toEqual([0, 1]);
    expect(group1.token).toBe(group1.seq[0].token);
    const row = A.sql.prepare(`SELECT session_group_id, activity_index, state, purpose, started_at FROM game_sessions WHERE id = ?`).get(group1.seq[0].session_id) as { session_group_id: string; activity_index: number; state: string; purpose: string; started_at: string | null };
    expect(row.session_group_id).toBe(group1.session_id);
    expect(row.activity_index).toBe(0);
    expect(row.state).toBe('parent_pre');
    expect(row.purpose).toBe('training');
    expect(row.started_at).toBeNull();
    const ttlMs = new Date(group1.expires_at).getTime() - group1IssuedAt;
    const endOfDayMs = Date.parse(tehranDayRange(todayYmd()).end);
    const expectedTtlMs = Math.min(120 * 60 * 1000, endOfDayMs - group1IssuedAt);
    expect(Math.abs(ttlMs - expectedTtlMs)).toBeLessThan(60 * 1000);
    const preResults = dataOf<ResultsBody>(await mgr.get(`/api/games/session-links/${group1.session_id}/results`));
    expect(preResults.items.length).toBe(2);
    expect(preResults.items.every((i) => i.attempt_count === 0 && i.stage === null)).toBe(true);
  });

  it('دسترسی نقش و اعتبارسنجی: منشی ممنوع؛ بیش از چهار فعالیت رد می‌شود؛ تک‌تمرین مستقل مجاز است (موج ۱.۲۷.۱۴۹)', async () => {
    const forbidden = await secretary.post('/api/games/session-links', { child_id: kid, items: [{ ref: 'res_gng1', slot: 0, order: 0 }, { ref: 'res_gng2', slot: 1, order: 1 }] });
    expect(forbidden.status).toBe(403);
    const one = await mgr.post('/api/games/session-links', { child_id: kid, items: [{ ref: 'alertness-fa', slot: 0, order: 0 }] });
    expect(one.status).toBe(201);
    expect(dataOf<{ seq: Array<{ type: string }> }>(one).seq.map((a) => a.type)).toEqual(['arcade']);
    const five = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'res_gng1', slot: 0, order: 0 }, { ref: 'res_gng2', slot: 1, order: 1 }, { ref: 'res_gng1', slot: 2, order: 2 },
        { ref: 'res_gng2', slot: 0, order: 3 }, { ref: 'res_gng1', slot: 1, order: 4 }
      ]
    });
    expect(five.status).toBe(400);
    const dupRef = await mgr.post('/api/games/session-links', { child_id: kid, items: [{ ref: 'res_gng1', slot: 0, order: 0 }, { ref: 'res_gng1', slot: 1, order: 1 }] });
    expect(dupRef.status).toBe(400);
  });

  it('اجرای گروه: شروع از parent_pre به child_active و پایان هر فعالیت با ثبت مرحله', async () => {
    for (const addr of group1.seq) {
      const started = await anon.post(`/api/m/${addr.token}/start`, {});
      expect(started.status).toBe(200);
      expect(dataOf<{ state: string }>(started).state).toBe('child_active');
      expect(await playAll(anon, addr.token, `g1-${addr.index}`)).toBe('child_done');
    }
    sessionIds1 = group1.seq.map((a) => a.session_id);
  });

  it('نتایج به ترتیب صف: تلاش‌ها، سنجهٔ هر تلاش، ستارهٔ مرحله و جمع ستاره‌ها', async () => {
    const results = dataOf<ResultsBody>(await mgr.get(`/api/games/session-links/${group1.session_id}/results`));
    expect(results.items.length).toBe(2);
    expect(results.items.map((i) => i.mission_ref)).toEqual(['res_gng2', 'res_gng1']);
    expect(results.items.map((i) => i.activity_index)).toEqual([0, 1]);
    expect(results.items.every((i) => i.attempt_count === 6)).toBe(true);
    expect(results.items.every((i) => i.stage !== null && i.stage!.stars === 3 && i.stage!.passed)).toBe(true);
    expect(results.stars_total).toBe(6);
    const probeRow = results.items[0].attempts.find((a) => a.item_id.includes('pr-go1'))!;
    expect(probeRow.metrics.find((m) => m.key === 'accuracy')!.value).toBe(1);
    expect(probeRow.metrics.find((m) => m.key === 'rt_ms')!.value).toBe(420);
    expect(probeRow.metrics.find((m) => m.key === 'is_go')!.value).toBe(1);
    const nogoRow = results.items[0].attempts.find((a) => a.item_id.includes('pr-nogo1'))!;
    expect(nogoRow.metrics.find((m) => m.key === 'is_go')!.value).toBe(0);
    expect(nogoRow.metrics.find((m) => m.key === 'commission')!.value).toBe(0);
  });

  it('خلاصهٔ جلسهٔ چندفعالیتی: composite، خطوط فارسی، ذخیرهٔ results_json و audit', async () => {
    const res = await mgr.post('/api/games/sessions/summary', { session_ids: sessionIds1 });
    expect(res.status).toBe(200);
    const data = dataOf<SummaryBody>(res);
    expect(data.session_result.activity_count).toBe(2);
    expect(data.session_result.attempt_count).toBe(12);
    expect(data.session_result.composite_score).toBe(97);
    expect(data.session_result.composite_label_fa).toBe('تسلط پایدار');
    expect(data.session_result.age_band).toBe('7-12');
    expect(data.session_result.age_assumed).toBe(false);
    expect(data.activity_lines_fa.length).toBe(2);
    expect(data.activity_lines_fa[0]).toContain('۳ ستاره از ۳، گذر انجام شد');
    expect(data.session_line_fa).toContain('۲ فعالیت · ۱۲ آزمون');
    expect(data.session_line_fa).toContain('امتیاز مقیاس‌شدهٔ جلسه ۹۷ از ۱۰۰ (تسلط پایدار)');
    expect(data.session_line_fa).toContain('جلسهٔ نخستِ مقایسه‌پذیر این فعالیت‌ها');
    expect(data.disclaimer_fa).toContain('ارزش تشخیصی ندارد');
    expect(/[0-9]/.test(data.session_line_fa)).toBe(false);
    const stored = A.sql.prepare(`SELECT results_json, results_version FROM game_sessions WHERE id = ?`).get(sessionIds1[0]) as { results_json: string | null; results_version: string | null };
    expect(stored.results_version).toBe('1.0.0');
    expect(stored.results_json).not.toBeNull();
    const parsed = JSON.parse(stored.results_json!) as { engine_version: string; session_result: { activity_count: number }; disclaimer_fa: string };
    expect(parsed.engine_version).toBe('1.0.0');
    expect(parsed.session_result.activity_count).toBe(1);
    const auditRow = A.sql.prepare(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'games_session_summary_compute'`).get() as { n: number };
    expect(auditRow.n).toBeGreaterThanOrEqual(1);
  });

  it('روند نسبت به جلسهٔ قبل: گروه دوم همان فعالیت‌ها خط روند و عبارت نسبت می‌گیرد', async () => {
    for (const ref of ['res_gng1', 'res_gng2']) {
      await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: ref, scheduled_for: todayYmd() });
    }
    const second = await runGroup(mgr, anon, kid, 'g2');
    const res = await mgr.post('/api/games/sessions/summary', { session_ids: second.sessionIds });
    expect(res.status).toBe(200);
    const data = dataOf<SummaryBody>(res);
    expect(data.trend_lines_fa.length).toBeGreaterThan(0);
    expect(data.session_line_fa).toContain('نسبت به جلسهٔ قبل');
    expect(/[0-9]/.test(data.trend_lines_fa[0])).toBe(false);
  });

  it('خطای کودک ناهم‌سو و جلسهٔ ناتمام با پیام فارسی', async () => {
    const kid2 = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 7 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;
    const rx2 = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid2, package_id: 'results-train', package_version: '1.0.0', goal_id: 'inhibition_results'
    })).id;
    for (const ref of ['res_gng1', 'res_gng2']) {
      await mgr.post('/api/games/missions', { prescription_id: rx2, mission_ref: ref, scheduled_for: todayYmd() });
    }
    const g2 = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid2,
      items: [{ ref: 'res_gng1', slot: 0, order: 0 }, { ref: 'res_gng2', slot: 1, order: 1 }]
    }));
    const cross = await mgr.post('/api/games/sessions/summary', { session_ids: [sessionIds1[0], g2.seq[0].session_id] });
    expect(cross.status).toBe(400);
    expect((cross.body as { message?: string }).message).toContain('جلسه‌های انتخابی به یک کودک تعلق ندارند');
    const unfinished = await mgr.post('/api/games/sessions/summary', { session_ids: [g2.seq[0].session_id, g2.seq[1].session_id] });
    expect(unfinished.status).toBe(400);
    expect((unfinished.body as { message?: string }).message).toContain('این جلسه هنوز پایان نیافته است');
    const dup = await mgr.post('/api/games/sessions/summary', { session_ids: [sessionIds1[0], sessionIds1[0]] });
    expect(dup.status).toBe(400);
    const tooMany = await mgr.post('/api/games/sessions/summary', { session_ids: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'] });
    expect(tooMany.status).toBe(400);
  });

  it('باطل‌کردن دستی نشست: لینک‌ها باطل و شروع بعدی ۴۰۹ می‌دهد', async () => {
    await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: 'res_gng1', scheduled_for: todayYmd() });
    await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: 'res_gng2', scheduled_for: todayYmd() });
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'res_gng1', slot: 0, order: 0 }, { ref: 'res_gng2', slot: 1, order: 1 }]
    }));
    const revoke = await mgr.post(`/api/games/session-links/${group.session_id}/revoke`, {});
    expect(revoke.status).toBe(200);
    expect(dataOf<{ ok: boolean; revoked: number }>(revoke)).toEqual({ ok: true, revoked: 2 });
    const retry = await anon.post(`/api/m/${group.seq[0].token}/start`, {});
    expect(retry.status).toBe(409);
    const missing = await mgr.post('/api/games/session-links/00000000-0000-4000-8000-000000000000/revoke', {});
    expect(missing.status).toBe(404);
  });
});

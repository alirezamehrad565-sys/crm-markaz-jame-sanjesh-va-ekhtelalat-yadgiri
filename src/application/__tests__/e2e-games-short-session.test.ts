import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { stageCatalogOf } from '@domain/games/stages';

interface SeqAddress { index: number; ref: string; slot: number | string; order: number; type: string; token: string | null; url: string; no_record: boolean }
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }
interface ResultItem { order: number; activity_index: number | null; session_id: string | null; ref: string | null; title: string | null; type: string; no_record: boolean; attempt_count: number; stage: { stars: number } | null; attempts: unknown[] }
interface ResultsBody { session_id: string; items: ResultItem[]; stars_total: number }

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

const PACKAGE_ID = 'short-session';
const goalIdOf = (pid: string): string => `inhibition_short_${pid.replace(/-/g, '_')}`;

function packageBody(packageId: string, opts: { mode?: 'training' | 'assessment'; stagesEnabled?: boolean } = {}) {
  const all = gonogoItems(packageId.slice(0, 6));
  const items = opts.mode === 'assessment' ? all.filter((it) => it.phase === 'probe') : all;
  const body: Record<string, unknown> = {
    package_id: packageId, goals: [goalIdOf(packageId)],
    mastery: { threshold: 85, sessions: 2 },
    tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
    missions: [
      { id: `${packageId}_m1`, game: 'gonogo', goal: goalIdOf(packageId), metric: 'accuracy_gonogo', title: 'نگهبان کوتاه', mastery: { threshold: 85, sessions: 2 }, items }
    ]
  };
  if (opts.mode) {
    body.mode = opts.mode;
    body.protocol = { id: 'short-assess-protocol', version: '1.1.0' };
  }
  if (opts.stagesEnabled === false) body.stages_enabled = false;
  return {
    package_id: packageId, version: '1.0.0', title_fa: 'بستهٔ جلسهٔ کوتاه', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body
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

function queueParam(items: Array<{ ref: string; slot: string; order: number; type: string; stage_id?: string }>): string {
  return `?queue=${encodeURIComponent(JSON.stringify(items))}`;
}

describe('موج بستهٔ کوتاه مرحله‌محور (حکم دور ۴): تک‌تمرین، سقف نرم شش، دو برش هم‌kind با کلید dedup پله‌دار', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 8 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;
    for (const pid of [PACKAGE_ID, 'short-assess', 'short-nostage']) {
      const goal = await mgr.post('/api/games/goals', { id: goalIdOf(pid), title_fa: 'بازداری پاسخ (کوتاه)', package_id: pid, metric_id: 'accuracy_gonogo' });
      expect(goal.status).toBe(201);
    }
    for (const [pid, opts] of [
      [PACKAGE_ID, {}],
      ['short-assess', { mode: 'assessment' as const }],
      ['short-nostage', { stagesEnabled: false as const }]
    ] as const) {
      const created = await mgr.post('/api/games/packages', packageBody(pid, opts));
      expect(created.status).toBe(201);
      const pub = await mgr.post(`/api/games/packages/${pid}/1.0.0/publish`, {});
      if (pub.status !== 200) console.error('PUBLISH_FAIL', pid, JSON.stringify(pub.body));
      expect(pub.status).toBe(200);
    }
    for (const pid of [PACKAGE_ID, 'short-assess', 'short-nostage']) {
      const rx = await mgr.post('/api/games/prescriptions', {
        child_id: kid, package_id: pid, package_version: '1.0.0', goal_id: goalIdOf(pid)
      });
      expect(rx.status).toBe(201);
      const rxId = dataOf<{ id: string }>(rx).id;
      const sch = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: `${pid}_m1`, scheduled_for: todayYmd() });
      expect(sch.status).toBe(201);
    }
  });

  it('ارسال حتی یک تمرین مستقل پابرجاست و پاسخ گروه با آدرس‌های بی‌پله بایت‌ثابت می‌ماند', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'alertness-fa', slot: 'warmup', order: 0 }]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.seq).toHaveLength(1);
    expect(group.seq[0]).toMatchObject({ type: 'arcade', ref: 'alertness-fa', slot: 0, order: 0, no_record: true, token: null });
    expect(Object.keys(group.seq[0]).sort()).toEqual(['expires_at', 'index', 'mission_id', 'no_record', 'order', 'ref', 'session_id', 'slot', 'token', 'type', 'url']);
  });

  it('دو برش از یک تمرین با دو پلهٔ متفاوت دو نشست مستقل می‌سازد؛ صدور برش دوم لینک برش نخست را باطل نمی‌کند', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: PACKAGE_ID, slot: 'main', order: 0, stage_id: 's2' },
        { ref: PACKAGE_ID, slot: 'main', order: 1, stage_id: 's5' }
      ]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.seq.map((a) => [a.order, a.type])).toEqual([[0, 'pkg'], [1, 'pkg']]);
    const rows = A.sql.prepare(
      `SELECT stage_id, activity_index FROM game_sessions WHERE session_group_id = ? ORDER BY activity_index`
    ).all(group.session_id) as Array<{ stage_id: string | null; activity_index: number }>;
    expect(rows.map((r) => r.stage_id)).toEqual(['s2', 's5']);
    const links = A.sql.prepare(
      `SELECT l.revoked_at FROM game_links l WHERE l.mission_id IN (SELECT mission_id FROM game_sessions WHERE session_group_id = ?) ORDER BY l.created_at`
    ).all(group.session_id) as Array<{ revoked_at: string | null }>;
    expect(links).toHaveLength(2);
    expect(links.every((l) => l.revoked_at === null)).toBe(true);
    const tokens = group.seq.map((a) => a.token as string);
    for (let i = 0; i < tokens.length; i++) {
      const started = await anon.post(`/api/m/${tokens[i]}/start`, {});
      expect(started.status).toBe(200);
      expect(await playAll(anon, tokens[i], `cut${i}`)).toBe('child_done');
    }
    const staged = await mgr.get(`/api/games/session-links/${group.session_id}/results${queueParam([
      { ref: PACKAGE_ID, slot: 'main', order: 0, type: 'pkg', stage_id: 's2' },
      { ref: PACKAGE_ID, slot: 'main', order: 1, type: 'pkg', stage_id: 's5' }
    ])}`);
    expect(staged.status).toBe(200);
    const body = dataOf<ResultsBody>(staged);
    expect(body.items).toHaveLength(2);
    expect(body.items.map((i) => [i.order, i.attempt_count])).toEqual([[0, 6], [1, 6]]);
    expect(body.items[0].session_id).toBeTruthy();
    expect(body.items[0].session_id).not.toBe(body.items[1].session_id);
    const dbOnly = dataOf<ResultsBody>(await mgr.get(`/api/games/session-links/${group.session_id}/results`));
    expect(dbOnly.items).toHaveLength(2);
  });

  it('هم‌پله یا دو بی‌پله تکراری رد می‌شود و قفل تکرار arcade حفظ است', async () => {
    const sameStage = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: PACKAGE_ID, slot: 'main', order: 0, stage_id: 's2' },
        { ref: PACKAGE_ID, slot: 'main', order: 1, stage_id: 's2' }
      ]
    });
    expect(sameStage.status).toBe(400);
    expect((sameStage.body as { message?: string }).message).toBe('فعالیت تکراری در نشست مجاز نیست');
    const bothPlain = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: PACKAGE_ID, slot: 'main', order: 0 },
        { ref: PACKAGE_ID, slot: 'main', order: 1 }
      ]
    });
    expect(bothPlain.status).toBe(400);
    const dupArcade = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'alertness-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(dupArcade.status).toBe(400);
    expect((dupArcade.body as { message?: string }).message).toBe('فعالیت تکراری در نشست مجاز نیست');
  });

  it('پلهٔ بی‌الگو در اسکیما و پلهٔ بیرون از نردبان kind/باند و پلهٔ ارزیابی و بستهٔ بی‌پله‌بند پیش از صدور توکن رد می‌شوند', async () => {
    const badPattern = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: PACKAGE_ID, slot: 'main', order: 0, stage_id: 's9' }]
    });
    expect(badPattern.status).toBe(400);
    const badPatternBody = badPattern.body as { details: Array<{ path: string; message: string }> };
    expect(badPatternBody.details[0].path).toBe('items.0.stage_id');
    expect(badPatternBody.details[0].message).toBe('پلهٔ فعالیت باید s1 تا s6 باشد');

    const kidYoung = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 5 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;
    for (const pid of [PACKAGE_ID, 'short-assess', 'short-nostage']) {
      const rx = await mgr.post('/api/games/prescriptions', {
        child_id: kidYoung, package_id: pid, package_version: '1.0.0', goal_id: goalIdOf(pid)
      });
      expect(rx.status).toBe(201);
      const rxId = dataOf<{ id: string }>(rx).id;
      const sch = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: `${pid}_m1`, scheduled_for: todayYmd() });
      expect(sch.status).toBe(201);
    }
    const notInLadder = await mgr.post('/api/games/session-links', {
      child_id: kidYoung,
      items: [{ ref: PACKAGE_ID, slot: 'main', order: 0, stage_id: 's6' }]
    });
    expect(notInLadder.status).toBe(400);
    expect((notInLadder.body as { message?: string }).message).toBe('پلهٔ انتخابی برای این تمرین وجود ندارد');
    const onAssessment = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'short-assess', slot: 'main', order: 0, stage_id: 's2' }]
    });
    expect(onAssessment.status).toBe(400);
    expect((onAssessment.body as { message?: string }).message).toBe('انتخاب پله فقط برای تمرین آموزشی معنا دارد');
    const onNoStages = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'short-nostage', slot: 'main', order: 0, stage_id: 's2' }]
    });
    expect(onNoStages.status).toBe(400);
    expect((onNoStages.body as { message?: string }).message).toBe('این تمرین پله‌بندی ندارد');
    const afterFail = A.sql.prepare(
      `SELECT COUNT(*) AS n FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id WHERE m.prescription_id IN (SELECT id FROM game_prescriptions WHERE child_id = ?)`
    ).get(kidYoung) as { n: number };
    expect(afterFail.n).toBe(0);
  });

  it('کاتالوگ پله‌ها از منبع یگانهٔ registry با نردبان دو باند و عنوان فارسی پخش می‌شود', async () => {
    const res = await mgr.get('/api/games/stages');
    expect(res.status).toBe(200);
    const data = dataOf<Record<string, Record<'4-6' | '7-12', Array<{ id: string; index: number; title_fa: string; difficulty: number }>>>>(res);
    expect(data.gonogo['7-12'].map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    expect(data.gonogo['4-6'].map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    expect(data.gonogo['7-12'][5].title_fa.length).toBeGreaterThan(0);
    expect(data.numline['7-12'].length).toBeGreaterThan(0);
    expect(data).toEqual(stageCatalogOf());
  });
});

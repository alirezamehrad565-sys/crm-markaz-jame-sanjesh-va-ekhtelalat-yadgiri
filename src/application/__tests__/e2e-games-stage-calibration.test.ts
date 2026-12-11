import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent, loginToken } from '../../test/harness';
import { protocolForAge, protocolSnapshotOf } from '@domain/games/protocol';
import { applyStageOverrides, stageById, STAGE_RULES_VERSION } from '@domain/games/stages';

interface LinkBody { jti: string; token: string; url: string; expiresAt: string }
interface StageMeta { id: string; index: number; total: number; title_fa: string; goal_fa: string; difficulty: number; best_stars: number }
interface StateBody { state: string; playStage?: StageMeta; playProtocol?: { params: Record<string, number> } }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

const RESPONSE_OK = {
  touch_count: 1, premature_count: 0, multiple_count: 0, out_of_surface_count: 0, presented_at: 0, frame_drops: 0, window_ms: 1500
};

function trainingBody() {
  return {
    package_id: 'r8bl-train', version: '1.0.0', title_fa: 'بستهٔ تمرین زنجیرهٔ R8-BL', evidence_level: 'B',
    dose: { days_per_week: 3, minutes: 15, max_missions_per_day: 6, min_weeks: 5 },
    body: {
      package_id: 'r8bl-train', goals: ['inhibition'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [{
        id: 'gonogo_r8bl', game: 'gonogo', goal: 'inhibition', metric: 'accuracy_gonogo',
        title: 'ستاره‌چین زنجیرهٔ سه‌نشستی',
        probe: { items: 3, feedback: false, position: 'end' },
        mastery: { threshold: 85, sessions: 2 },
        items: [
          { id: 'tr-go1', phase: 'train', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
          { id: 'tr-go2', phase: 'train', type: 'touch_report', stim: { shape: 'circle', color: 'yellow' }, correct_touch: true },
          { id: 'tr-nogo1', phase: 'train', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false },
          { id: 'pr-go1', phase: 'probe', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
          { id: 'pr-go2', phase: 'probe', type: 'touch_report', stim: { shape: 'circle', color: 'yellow' }, correct_touch: true },
          { id: 'pr-nogo1', phase: 'probe', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false }
        ]
      }],
      parent_copy: { before: 'این بازی تمرین مهارت است، نه درمان.', after: 'فردا ۱۰ دقیقه کافی است.' }
    }
  };
}

function assessmentBody() {
  const t = trainingBody();
  const items = (t.body.missions[0].items as Array<Record<string, unknown>>).map((it) => ({ ...it, phase: 'probe' }));
  return {
    ...t,
    package_id: 'r8bl-assess', version: '1.0.0', title_fa: 'بستهٔ ارزیابی زنجیرهٔ R8-BL',
    body: {
      ...t.body,
      package_id: 'r8bl-assess',
      mode: 'assessment' as const,
      protocol: { id: 'gonogo-standard', version: '1.1.0' },
      missions: [{ ...t.body.missions[0], items }]
    }
  };
}

/* پاس کامل: همهٔ گوها لمس، نوگوها رها — عبور از آستانهٔ گو/نوگو */
async function playAllCorrect(anon: Api, token: string): Promise<void> {
  const nx = dataOf<{ item: { id: string } | null; progress: { done: number; total: number } }>(await anon.get(`/api/m/${token}/next-item`));
  for (let i = 0; i < nx.progress.total; i++) {
    const it = dataOf<{ item: { id: string } | null }>(await anon.get(`/api/m/${token}/next-item`)).item;
    if (!it) break;
    await anon.post(`/api/m/${token}/attempts`, {
      item_id: it.id,
      response: { touched: !it.id.includes('nogo'), ...RESPONSE_OK },
      rt_ms: 420,
      idem_key: 'r8bl-ok-' + it.id + '-' + Math.random().toString(36).slice(2, 8)
    });
  }
}

/* مردودِ معتبر: همهٔ آیتم‌ها لمس می‌شوند — نوگوهای لمس‌شده نرخ نوگو را صفر می‌کند؛ نشست کامل می‌ماند (valid) */
async function playAllTouched(anon: Api, token: string): Promise<void> {
  const nx = dataOf<{ item: { id: string } | null; progress: { done: number; total: number } }>(await anon.get(`/api/m/${token}/next-item`));
  for (let i = 0; i < nx.progress.total; i++) {
    const it = dataOf<{ item: { id: string } | null }>(await anon.get(`/api/m/${token}/next-item`)).item;
    if (!it) break;
    await anon.post(`/api/m/${token}/attempts`, {
      item_id: it.id,
      response: { touched: true, ...RESPONSE_OK },
      rt_ms: 420,
      idem_key: 'r8bl-bad-' + it.id + '-' + Math.random().toString(36).slice(2, 8)
    });
  }
}

describe('زنجیرهٔ سه‌نشستی R8-BL (۱.۲۷.۱۷۸): پله‌یابی در تمرین با سقف مردود=۲ و کاهش خودکار، سنجش ارزیابی روی پلهٔ ثابتِ رکورد', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let trainRx: string;
  let assessRx: string;
  let assessLink: LinkBody;

  async function newTrainingLink(): Promise<LinkBody> {
    const m = await mgr.post('/api/games/missions', { prescription_id: trainRx, mission_ref: 'gonogo_r8bl', scheduled_for: todayYmd() });
    return dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(m).id}/link`, {}));
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 8 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;

    await mgr.post('/api/games/packages', trainingBody());
    await mgr.post('/api/games/packages/r8bl-train/1.0.0/publish', {});
    await mgr.post('/api/games/goals', { id: 'inh_r8bl', title_fa: 'بازداری پاسخ (زنجیرهٔ R8-BL)', package_id: 'r8bl-train', metric_id: 'accuracy_gonogo' });
    trainRx = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'r8bl-train', package_version: '1.0.0', goal_id: 'inh_r8bl'
    })).id;

    await mgr.post('/api/games/packages', assessmentBody());
    await mgr.post('/api/games/packages/r8bl-assess/1.0.0/publish', {});
    await mgr.post('/api/games/goals', { id: 'inh_r8bl_a', title_fa: 'بازداری پاسخ (ارزیابی R8-BL)', package_id: 'r8bl-assess', metric_id: 'accuracy_gonogo' });
    assessRx = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'r8bl-assess', package_version: '1.0.0', goal_id: 'inh_r8bl_a'
    })).id;
    const mA = await mgr.post('/api/games/missions', { prescription_id: assessRx, mission_ref: 'gonogo_r8bl', scheduled_for: todayYmd() });
    assessLink = dataOf<LinkBody>(await mgr.post(`/api/games/missions/${dataOf<{ id: string }>(mA).id}/link`, {}));
  });

  it('نشست ۱ — پله‌یابی از s1: پاس کامل، سه ستاره', async () => {
    const link = await newTrainingLink();
    const st = dataOf<StateBody>(await anon.get(`/api/m/${link.token}/state`));
    expect(st.playStage).toBeUndefined();
    await anon.post(`/api/m/${link.token}/start`, {});
    const started = dataOf<StateBody>(await anon.get(`/api/m/${link.token}/state`));
    expect(started.playStage?.id).toBe('s1');
    await playAllCorrect(anon, link.token);
    const fin = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${link.token}/finish`, {}));
    expect(fin.state.state).toBe('child_done');
    const row = A.sql
      .prepare(`SELECT s.stage_id, s.validity, s.summary_json FROM game_sessions s WHERE s.link_jti = ?`)
      .get(link.jti) as { stage_id: string; validity: string; summary_json: string };
    expect(row.stage_id).toBe('s1');
    expect(row.validity).toBe('valid');
    const sum = JSON.parse(row.summary_json) as { stage?: { id: string; passed: boolean } };
    expect(sum.stage?.passed).toBe(true);
  });

  it('نشست ۲ و ۳ — مرز s2 با دو مردودِ معتبرِ پیاپی', async () => {
    for (const expectStage of ['s2', 's2']) {
      const link = await newTrainingLink();
      await anon.post(`/api/m/${link.token}/start`, {});
      const st = dataOf<StateBody>(await anon.get(`/api/m/${link.token}/state`));
      expect(st.playStage?.id).toBe(expectStage);
      await playAllTouched(anon, link.token);
      const fin = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${link.token}/finish`, {}));
      expect(fin.state.state).toBe('child_done');
      const row = A.sql
        .prepare(`SELECT s.stage_id, s.validity, s.summary_json FROM game_sessions s WHERE s.link_jti = ?`)
        .get(link.jti) as { stage_id: string; validity: string; summary_json: string };
      expect(row.stage_id).toBe(expectStage);
      expect(row.validity).toBe('valid');
      const sum = JSON.parse(row.summary_json) as { stage?: { id: string; passed: boolean } };
      expect(sum.stage?.passed).toBe(false);
    }
  });

  it('نشست ۴ — سقف مردود=۲ فعال: کاهش خودکار به s1 در پیشنهاد تمرین', async () => {
    const link = await newTrainingLink();
    await anon.post(`/api/m/${link.token}/start`, {});
    const st = dataOf<StateBody>(await anon.get(`/api/m/${link.token}/state`));
    expect(st.playStage?.id).toBe('s1');
    await playAllCorrect(anon, link.token);
    await anon.post(`/api/m/${link.token}/finish`, {});
  });

  it('نشست ۵ — بازیابی: پاس s1 مرز s2 را دوباره باز می‌کند', async () => {
    const link = await newTrainingLink();
    await anon.post(`/api/m/${link.token}/start`, {});
    const st = dataOf<StateBody>(await anon.get(`/api/m/${link.token}/state`));
    expect(st.playStage?.id).toBe('s2');
  });

  it('ارزیابی روی پلهٔ ثابتِ رکورد (s1) می‌نشیند — بی‌هیچ نشانهٔ پله در state و صفحه (C1 پابرجا)', async () => {
    await anon.post(`/api/m/${assessLink.token}/start`, {});
    const st = dataOf<StateBody>(await anon.get(`/api/m/${assessLink.token}/state`));
    expect(st.playStage).toBeUndefined();
    const s1 = stageById('7-12', 's1', 'gonogo')!;
    const expected = applyStageOverrides(protocolSnapshotOf(protocolForAge('assessment', 8)).params, s1);
    expect(JSON.stringify(st.playProtocol?.params)).toBe(JSON.stringify(expected));
    const raw = await A.app.request(`/m/${assessLink.token}`, {}, A.env as never);
    const html = await raw.text();
    expect(html).not.toContain('data-stage');
    expect(html).not.toContain('گرم‌کردن');
  });

  it('پایان ارزیابی: summary_json برچسب calibration R8-BL می‌گیرد و ستون stage_id ارزیابی null می‌ماند', async () => {
    await playAllCorrect(anon, assessLink.token);
    const fin = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${assessLink.token}/finish`, {}));
    expect(fin.state.state).toBe('child_done');
    const row = A.sql
      .prepare(`SELECT stage_id, summary_json FROM game_sessions WHERE link_jti = ?`)
      .get(assessLink.jti) as { stage_id: string | null; summary_json: string };
    expect(row.stage_id).toBeNull();
    const sum = JSON.parse(row.summary_json) as {
      calibration?: { stage_id: string; stage_index: number; title_fa: string; rules_version: string; source: string };
      stage?: unknown;
    };
    expect(sum.stage).toBeUndefined();
    expect(sum.calibration).toEqual({
      stage_id: 's1',
      stage_index: 1,
      title_fa: stageById('7-12', 's1', 'gonogo')!.title_fa,
      goal_fa: stageById('7-12', 's1', 'gonogo')!.goal_fa,
      rules_version: STAGE_RULES_VERSION,
      source: 'R8-BL'
    });
  });

  it('برچسب کالیبراسیون به سه خروجی گزارش می‌رسد — CSV، HTML چاپی و JSON (بدون کلید تازه)', async () => {
    const cal = stageById('7-12', 's1', 'gonogo')!;
    const token = await loginToken(A, 'manager');
    const auth = { headers: { authorization: `Bearer ${token}` } };
    const csvRes = await A.app.request(`/api/games/children/${kid}/report?format=csv`, auth, A.env as never);
    expect(csvRes.status).toBe(200);
    const csv = (await csvRes.text()).replace(/^\uFEFF/, '');
    expect(csv).toContain('calibration_session_id,calibration_started_at,calibration_stage_title,calibration_stage_index,calibration_rules_version,calibration_source');
    expect(csv).toContain(`,${cal.title_fa},1,${STAGE_RULES_VERSION},R8-BL`);

    const htmlRes = await A.app.request(`/api/games/children/${kid}/report?format=html`, auth, A.env as never);
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('<th>پلهٔ کالیبراسیون</th>');
    expect(html).toContain(`${cal.title_fa} · پلهٔ ۱`);

    const jsonRes = await mgr.get(`/api/games/children/${kid}/report`);
    const data = (jsonRes.body as { data: { sessions: Array<{ computed: { summary: Record<string, unknown> | null } | null }> } }).data;
    const withCal = data.sessions.filter((s) => s.computed?.summary && 'calibration' in s.computed.summary);
    expect(withCal).toHaveLength(1);
    expect(withCal[0].computed!.summary!.calibration).toMatchObject({ stage_id: 's1', source: 'R8-BL' });
  });
});

describe('قفل پلهٔ اجرا و ثبت روی منبع واحد — گذر فعالیت ۱ پلهٔ فعالیت ۲ را جابه‌جا نمی‌کند', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let tokens: string[] = [];

  function twoMissionBody() {
    const base = trainingBody();
    const mission = base.body.missions[0];
    return {
      ...base,
      package_id: 'r8bl-two', version: '1.0.0', title_fa: 'بستهٔ دو-فعالیتی هم‌نوع',
      body: { ...base.body, package_id: 'r8bl-two', missions: [{ ...mission, id: 'gonogo_a', title: 'فعالیت یک' }, { ...mission, id: 'gonogo_b', title: 'فعالیت دو' }] }
    };
  }

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr, {
      birth_date: new Date(Date.now() - 8 * 365.2425 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    })).id;
    await mgr.post('/api/games/packages', twoMissionBody());
    await mgr.post('/api/games/packages/r8bl-two/1.0.0/publish', {});
    await mgr.post('/api/games/goals', { id: 'inh_two', title_fa: 'بازداری پاسخ (گروه دو-فعالیتی)', package_id: 'r8bl-two', metric_id: 'accuracy_gonogo' });
    const rx = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'r8bl-two', package_version: '1.0.0', goal_id: 'inh_two'
    })).id;
    for (const ref of ['gonogo_a', 'gonogo_b']) {
      await mgr.post('/api/games/missions', { prescription_id: rx, mission_ref: ref, scheduled_for: todayYmd() });
    }
    const grp = dataOf<{ seq: Array<{ token: string; ref: string }> }>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'gonogo_a', slot: 0, order: 0 },
        { ref: 'gonogo_b', slot: 1, order: 1 }
      ]
    }));
    tokens = grp.seq.map((s) => s.token);
    expect(tokens).toHaveLength(2);
  });

  it('هر دو نشست در لحظهٔ صدور گروه روی s1 منجمد می‌شوند', () => {
    const rows = A.sql
      .prepare(`SELECT stage_id, state FROM game_sessions WHERE session_group_id IS NOT NULL ORDER BY activity_index`)
      .all() as Array<{ stage_id: string; state: string }>;
    expect(rows).toHaveLength(2);
    expect(rows[0].stage_id).toBe('s1');
    expect(rows[1].stage_id).toBe('s1');
    expect(rows[1].state).toBe('parent_pre');
  });

  it('پس از گذر فعالیت ۱، پلهٔ نمایش فعالیت ۲ همان s1 می‌ماند و با آیتم‌ها و رکورد هم‌پله بسته می‌شود', async () => {
    await anon.post(`/api/m/${tokens[0]}/start`, {});
    await playAllCorrect(anon, tokens[0]);
    const fin1 = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${tokens[0]}/finish`, {}));
    expect(fin1.state.state).toBe('child_done');

    await anon.post(`/api/m/${tokens[1]}/start`, {});
    const st2 = dataOf<StateBody>(await anon.get(`/api/m/${tokens[1]}/state`));
    expect(st2.playStage?.id).toBe('s1');

    const nx = dataOf<{ progress: { done: number; total: number } }>(await anon.get(`/api/m/${tokens[1]}/next-item`));
    expect(nx.progress.total).toBe(6);

    await playAllCorrect(anon, tokens[1]);
    const fin2 = dataOf<{ state: { state: string } }>(await anon.post(`/api/m/${tokens[1]}/finish`, {}));
    expect(fin2.state.state).toBe('child_done');

    const rows = A.sql
      .prepare(`SELECT stage_id, summary_json FROM game_sessions WHERE session_group_id IS NOT NULL ORDER BY activity_index`)
      .all() as Array<{ stage_id: string; summary_json: string }>;
    const sum2 = JSON.parse(rows[1].summary_json) as { stage?: { id?: string; passed?: boolean } };
    expect(rows[1].stage_id).toBe('s1');
    expect(sum2.stage?.id).toBe('s1');
    expect(sum2.stage?.passed).toBe(true);
  });
});

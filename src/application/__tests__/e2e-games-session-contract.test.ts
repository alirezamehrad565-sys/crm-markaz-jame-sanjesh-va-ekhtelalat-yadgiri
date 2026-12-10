import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { SESSION_ARCADE_GAMES } from '@domain/games/types';

const REHACOM_SPEC = ['../../../public/assets/js/rehacom.js'].join('');

interface SeqAddress { index: number; ref: string; slot: number | string; order: number; type: string; mission_id: string | null; session_id: string | null; token: string | null; url: string; expires_at: string | null; no_record: boolean }
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }
interface ResultItem { order: number; activity_index: number | null; session_id: string | null; mission_ref: string | null; ref: string | null; title: string | null; type: string; no_record: boolean; attempt_count: number; stage: { stars: number } | null; attempts: unknown[] }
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

function packageBody() {
  return {
    package_id: 'session-contract', version: '1.0.0', title_fa: 'بستهٔ قرارداد جلسه', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body: {
      package_id: 'session-contract', goals: ['inhibition_session'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [
        { id: 'ses_gng1', game: 'gonogo', goal: 'inhibition_session', metric: 'accuracy_gonogo', title: 'نگهبان سیاره', mastery: { threshold: 85, sessions: 2 }, items: gonogoItems('s1') },
        { id: 'ses_gng2', game: 'gonogo', goal: 'inhibition_session', metric: 'accuracy_gonogo', title: 'غار حقه‌باز', mastery: { threshold: 85, sessions: 2 }, items: gonogoItems('s2') }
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

function queueParam(items: Array<{ ref: string; slot: string; order: number; type: string }>): string {
  return `?queue=${encodeURIComponent(JSON.stringify(items))}`;
}

function pkgTokenOf(group: GroupBody): string {
  const addr = group.seq.find((a) => a.type === 'pkg');
  if (!addr || typeof addr.token !== 'string' || addr.token === '') throw new Error('توکن بستهٔ نشست یافت نشد');
  return addr.token;
}

describe('قرارداد دو سرِ نشست چندفعالیتی: اسلات رشته‌ای، فعالیت مستقل و نتایج بدون ثبت (R2-F2)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;
  let rxId: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
    await mgr.post('/api/games/goals', { id: 'inhibition_session', title_fa: 'بازداری پاسخ (جلسه)', package_id: 'session-contract', metric_id: 'accuracy_gonogo' });
    await mgr.post('/api/games/packages', packageBody());
    await mgr.post('/api/games/packages/session-contract/1.0.0/publish', {});
    rxId = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'session-contract', package_version: '1.0.0', goal_id: 'inhibition_session'
    })).id;
  });

  const scheduleMission = async (ref: string) => {
    const res = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: ref, scheduled_for: todayYmd() });
    expect(res.status).toBe(201);
  };

  it('اسلات رشته‌ای warmup/main/closing می‌پذیرد و فعالیت مستقل را با صفحهٔ /arcade/ و بدون توکن در صف می‌نشیند', async () => {
    await scheduleMission('ses_gng1');
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'ses_gng1', slot: 'main', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.seq.map((a) => a.ref)).toEqual(['alertness-fa', 'ses_gng1']);
    const arcadeAddr = group.seq[0];
    expect(arcadeAddr).toMatchObject({ type: 'arcade', no_record: true, token: null, session_id: null, mission_id: null, slot: 0, order: 0 });
    expect(arcadeAddr.url.startsWith('/arcade/alertness-fa/')).toBe(true);
    expect(arcadeAddr.url).toContain('?bridge=');
    expect(arcadeAddr.url).toMatch(/&ai=0$/);
    const pkgAddr = group.seq[1];
    expect(pkgAddr.type).toBe('pkg');
    expect(pkgAddr.no_record).toBe(false);
    expect(pkgAddr.url).toContain('/m/');
    expect(typeof pkgAddr.token).toBe('string');
    expect(group.token).toBe(pkgAddr.token);
    expect(group.expires_at).toBe(pkgAddr.expires_at);
    const row = A.sql.prepare(`SELECT session_group_id, activity_index FROM game_sessions WHERE id = ?`).get(pkgAddr.session_id) as { session_group_id: string; activity_index: number };
    expect(row.session_group_id).toBe(group.session_id);
    expect(row.activity_index).toBe(1);
    const pkgToken = pkgTokenOf(group);
    const started = await anon.post(`/api/m/${pkgToken}/start`, {});
    expect(started.status).toBe(200);
    expect(await playAll(anon, pkgToken, `slots-${pkgAddr.index}`)).toBe('child_done');
  });

  it('اسلات کهنهٔ closer و اسلات عددی هر دو نرمال می‌شوند؛ اسلات ناشناخته ۴۰۰ می‌گیرد', async () => {
    await scheduleMission('ses_gng2');
    const legacy = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'ses_gng2', slot: 'closer', order: 1 }
      ]
    });
    expect(legacy.status).toBe(201);
    expect(dataOf<GroupBody>(legacy).seq.map((a) => a.slot)).toEqual([0, 2]);
    const numeric = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 0, order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 2, order: 1 }
      ]
    });
    expect(numeric.status).toBe(201);
    const bad = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'midfield', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 2, order: 1 }
      ]
    });
    expect(bad.status).toBe(400);
    const outOfRange = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 5, order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 2, order: 1 }
      ]
    });
    expect(outOfRange.status).toBe(400);
  });

  it('اسلاگ بیرون از فهرست سفید آرکید مثل بسته رفتار می‌شود و خطای مأموریت می‌گیرد', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'unknown-arcade-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(400);
    expect((res.body as { message?: string }).message).toContain('مأموریت زمان‌بندی‌شده‌ای یافت نشد');
  });

  it('نشست همه‌مستقل: بدون صفِ پرس‌وجو نتایج ۴۰۴ است و با صفِ کلاینت هر دو آیتم بدون ثبت به ترتیب صف می‌آیند', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
      ]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.seq.every((a) => a.type === 'arcade' && a.no_record && a.token === null && a.url.startsWith('/arcade/'))).toBe(true);
    expect(group.token).toBe('');
    const withoutQueue = await mgr.get(`/api/games/session-links/${group.session_id}/results`);
    expect(withoutQueue.status).toBe(404);
    const withQueue = await mgr.get(`/api/games/session-links/${group.session_id}/results${queueParam([
      { ref: 'alertness-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1, type: 'arcade' }
    ])}`);
    expect(withQueue.status).toBe(200);
    const body = dataOf<ResultsBody>(withQueue);
    expect(body.items.map((i) => [i.ref, i.order, i.type, i.no_record, i.attempt_count])).toEqual([
      ['alertness-fa', 0, 'arcade', true, 0],
      ['pursuit-rotor-fa', 1, 'arcade', true, 0]
    ]);
    expect(body.items.every((i) => i.attempts.length === 0 && i.stage === null && i.session_id === null)).toBe(true);
    expect(body.stars_total).toBe(0);
  });

  it('صف مختلط: نتایج به ترتیب صف، فعالیت مستقل بدون تلاش و ستاره‌ها فقط از بسته', async () => {
    await scheduleMission('ses_gng1');
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'ses_gng1', slot: 'main', order: 1 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 2 }
      ]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    const pkgToken = pkgTokenOf(group);
    const started = await anon.post(`/api/m/${pkgToken}/start`, {});
    expect(started.status).toBe(200);
    expect(await playAll(anon, pkgToken, `mixed-${group.seq.findIndex((a) => a.type === 'pkg')}`)).toBe('child_done');
    const withQueue = await mgr.get(`/api/games/session-links/${group.session_id}/results${queueParam([
      { ref: 'alertness-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'ses_gng1', slot: 'main', order: 1, type: 'pkg' },
      { ref: 'pursuit-rotor-fa', slot: 'closing', order: 2, type: 'arcade' }
    ])}`);
    expect(withQueue.status).toBe(200);
    const body = dataOf<ResultsBody>(withQueue);
    expect(body.items.map((i) => [i.ref, i.type, i.no_record])).toEqual([
      ['alertness-fa', 'arcade', true],
      ['ses_gng1', 'pkg', false],
      ['pursuit-rotor-fa', 'arcade', true]
    ]);
    expect(body.items[0].title).toBe('چراغ واکنش');
    expect(body.items[1].attempt_count).toBe(6);
    expect(body.items[1].stage!.stars).toBe(3);
    expect(body.items[2].attempt_count).toBe(0);
    expect(body.stars_total).toBe(3);
    const dbOnly = dataOf<ResultsBody>(await mgr.get(`/api/games/session-links/${group.session_id}/results`));
    expect(dbOnly.items.map((i) => i.mission_ref)).toEqual(['ses_gng1']);
    expect(dbOnly.items.every((i) => i.type === 'pkg' && i.no_record === false)).toBe(true);
  });

  it('پارامتر صف خراب یا ناسازگار، پاسخ ۴۰۰ می‌دهد؛ ارجاع ناهم‌خوان در صف نادیده گرفته می‌شود', async () => {
    await scheduleMission('ses_gng1');
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'alertness-fa', slot: 'warmup', order: 0 },
        { ref: 'ses_gng1', slot: 'main', order: 1 }
      ]
    }));
    const broken = await mgr.get(`/api/games/session-links/${group.session_id}/results?queue=not-json`);
    expect(broken.status).toBe(400);
    const badShape = await mgr.get(`/api/games/session-links/${group.session_id}/results${queueParam([
      { ref: 'alertness-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'alertness-fa', slot: 'warmup', order: 0, type: 'arcade' }
    ])}`);
    expect(badShape.status).toBe(200);
    expect(dataOf<ResultsBody>(badShape).items.map((i) => i.ref)).toEqual(['alertness-fa', 'ses_gng1']);
    const withLiar = await mgr.get(`/api/games/session-links/${group.session_id}/results${queueParam([
      { ref: 'alertness-fa', slot: 'warmup', order: 0, type: 'arcade' },
      { ref: 'ghost_ref', slot: 'main', order: 1, type: 'pkg' }
    ])}`);
    expect(withLiar.status).toBe(200);
    expect(dataOf<ResultsBody>(withLiar).items.map((i) => i.ref)).toEqual(['alertness-fa', 'ses_gng1']);
  });

  it('فهرست سفید سمت سرور با تک‌منبع کلاینت (rehacom.js) هم‌بایت است', async () => {
    const R = await import(REHACOM_SPEC);
    const clientGames = R.ARCADE_GAMES;
    expect(SESSION_ARCADE_GAMES.map((g) => g.slug)).toEqual(clientGames.map((g: { slug: string }) => g.slug));
    expect(SESSION_ARCADE_GAMES.map((g) => g.titleFa)).toEqual(clientGames.map((g: { titleFa: string }) => g.titleFa));
    expect(SESSION_ARCADE_GAMES.length).toBe(52); // هفت بازی زندهٔ قدیمی (موج ۱.۲۷.۱۳۳ + آینه‌های پنهان ۱.۲۷.۱۴۵ + قطار افکار ۱.۲۷.۱۴۷) + ۴۰ تمرین باشگاه ذهن — چهار تکراری بازنشسته شدند (موج ۱.۲۷.۱۴۱) + دو شولتهٔ تازه (موج ۱.۲۷.۱۶۰) + چهار بازی §۸ (موج ۱.۲۷.۱۶۲) + دو کاندید میانهٔ §۸ (موج ۱.۲۷.۱۶۳) — چهار بازی حکم کارفرما بازنشسته شدند (موج ۱.۲۷.۱۷۶)
  });
});

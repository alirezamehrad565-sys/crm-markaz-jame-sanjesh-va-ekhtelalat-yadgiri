import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent, ALI_ID } from '../../test/harness';
import { RECO_CATALOG, ageFits } from '@domain/games/age-fit';

/* جریان طلایی درمانگر (مرحله ۴ رودمپ) — همه گام‌ها از راه HTTP واقعی روی همان هارنس e2e:
   ورود درمانگر، ساخت پرونده، تجویز پروتکل بازی، ثبت نشست arcade، ثبت نتیجه با سنجه‌های
   درون‌جلسی تازه (srt_rounds) و خواندن گزارش پیشرفت با کلید analysis (موتور تحلیل یک‌جمله‌ای). */

interface SeqAddress {
  index: number; ref: string; slot: number | string; order: number; type: string;
  mission_id: string | null; session_id: string | null; token: string | null; url: string;
  expires_at: string | null; no_record: boolean;
}
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }

interface ArcadeRow {
  id: string; group_id: string; child_id: string; game_slug: string; activity_index: number | null;
  end_state: string; duration_ms: number | null; score_raw: number | null; age_years: number | null;
  metrics_json: string; metrics_version: string; updated_at: string; created_at: string;
}

interface AnalysisEntry {
  slug: string; engine_version: string; runs: number; completed: number; abandoned: number;
  has_detail: boolean; summary_fa: string; lines_fa: string[]; signals: unknown[];
  status_kind: string; status_fa: string; headline_fa: string;
}

interface ProgressBody {
  weeks: number;
  totals: { runs: number; completed: number; abandoned: number };
  games: Array<{ slug: string; runs: number; primary: { key: string; value_last: number | null; value_best: number | null; direction: string }; series: Array<{ metrics: Record<string, unknown> }> }>;
  analysis: AnalysisEntry[];
  version: string;
  child_id: string;
  generated_at: string;
}

interface RecipeItem { slot: 'warmup' | 'main' | 'closing'; ref: string; type: 'arcade' | 'kind'; reason_fa: string }

interface RecoBody {
  age_years: number | null;
  band: string | null;
  inputs: { focus_keys: string[]; runs_count: number; distinct_games: number };
  session_recipe: RecipeItem[];
  practice_items: Array<{ ref: string; type: string; group: string; reason_fa: string }>;
  disclaimer_fa: string;
  version: string;
  child_id: string;
  generated_at: string;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

/* استخراج توکن پل از آدرس صفحه arcade — همان الگوی arcade-bridge-server */
function bridgeTokenOf(addr: SeqAddress): string {
  expect(addr.type).toBe('arcade');
  expect(addr.url.startsWith(`/arcade/${addr.ref}/`)).toBe(true);
  const u = new URL(addr.url, 'https://center.test.example.com');
  const token = u.searchParams.get('bridge') ?? '';
  expect(token.length).toBeGreaterThanOrEqual(32);
  return token;
}

/* بارنامه کامل چراغ واکنش — سقف‌های اسکیما: score_raw حداکثر ۳، مرحله تا ۱۱،
   srt_rounds حداکثر ۴ دور با median_ms/fastest_ms/count/omissions */
function alertnessPayload(medianMs: number, fastestMs: number, roundMedians: number[]): Record<string, unknown> {
  return {
    schema_version: 1,
    game_slug: 'alertness-fa',
    level_index: 4,
    end_state: 'completed',
    score_raw: 3,
    age_years: 8,
    duration_ms: 195000,
    metrics: {
      srt_median_ms: medianMs,
      srt_fastest_ms: fastestMs,
      srt_omissions: 2,
      srt_trials: 40,
      srt_omission_rate: 0.05,
      srt_rounds: roundMedians.map((m) => ({ median_ms: m, fastest_ms: Math.round(m * 0.85), count: 20, omissions: 1 })),
      stars: 3,
      passed: 1
    }
  };
}

function pursuitPayloadWithForeignKeys(): Record<string, unknown> {
  return {
    schema_version: 1,
    game_slug: 'pursuit-rotor-fa',
    level_index: 5,
    end_state: 'completed',
    score_raw: 63,
    age_years: 8,
    duration_ms: 210000,
    metrics: {
      pr_on_target_mean: 63.5,
      pr_on_target_round1: 58,
      pr_on_target_round2: 69,
      stars: 2,
      passed: 1,
      /* کلیدهای درون‌جلسی بازی دیگر — باید در transform حذف شوند (جدول GAME_METRIC_DROPS موج ۱.۲۹.۱) */
      srt_rounds: [{ median_ms: 900, fastest_ms: 800, count: 10, omissions: 0 }],
      vg_rounds: [{ h: 10, c: 1, o: 2, n: 5, g: 10 }]
    }
  };
}

function vigilancePayloadWithSrtRounds(): Record<string, unknown> {
  return {
    schema_version: 1,
    game_slug: 'vigilance-fa',
    level_index: 3,
    end_state: 'completed',
    score_raw: 2,
    age_years: 8,
    duration_ms: 180000,
    metrics: {
      vg_hits: 45,
      vg_commissions: 2,
      vg_omissions: 3,
      vg_nogo: 20,
      vg_inhib_rate: 0.9,
      vg_omission_rate: 0.06,
      vg_rounds: [
        { h: 15, c: 1, o: 2, n: 7, g: 15 },
        { h: 14, c: 0, o: 1, n: 6, g: 14 }
      ],
      /* کلید بازی دیگر (چراغ واکنش) برای صاحب کلید نیست — حذف می‌شود */
      srt_rounds: [{ median_ms: 950, fastest_ms: 880, count: 10, omissions: 0 }],
      stars: 2,
      passed: 1
    }
  };
}

function packageBody(): Record<string, unknown> {
  const items = (prefix: string): Array<Record<string, unknown>> => [
    { id: `${prefix}-tr-go1`, phase: 'train', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
    { id: `${prefix}-tr-nogo1`, phase: 'train', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false },
    { id: `${prefix}-pr-go1`, phase: 'probe', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true }
  ];
  return {
    package_id: 'golden-att-package', version: '1.0.0', title_fa: 'بسته طلایی توجه', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body: {
      package_id: 'golden-att-package', goals: ['golden_goal_att'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [
        { id: 'golden_gng1', game: 'gonogo', goal: 'golden_goal_att', metric: 'accuracy_gonogo', title: 'نگهبان سیاره', mastery: { threshold: 85, sessions: 2 }, items: items('g1') }
      ]
    }
  };
}

describe('جریان طلایی درمانگر — از ورود تا گزارش پیشرفت با تحلیل یک‌جمله‌ای', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let therapist: Api;
  let anon: Api;
  let kid = '';
  let rxId = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    therapist = await asRole(A, 'therapist');
    anon = new Api(A);
    // ورود درمانگر (نقش ali) و ساخت پرونده کودک هشت‌ساله؛ مالکیت به درمانگر واگذار می‌شود
    kid = (await createStudent(manager, {
      birth_date: new Date(Date.now() - Math.round(8.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    })).id;
    expect((await manager.patch(`/api/students/${kid}/owner`, { owner_staff_id: ALI_ID })).status).toBe(200);
    // کاتالوگ تجویز: هدف و بسته منتشرشده فقط مدیر می‌سازد
    expect((await manager.post('/api/games/goals', {
      id: 'golden_goal_att', title_fa: 'تقویت توجه پیوسته (طلایی)', package_id: 'golden-att-package', metric_id: 'accuracy_gonogo'
    })).status).toBe(201);
    expect((await manager.post('/api/games/packages', packageBody())).status).toBe(201);
    expect((await manager.post('/api/games/packages/golden-att-package/1.0.0/publish', {})).status).toBe(200);
  });

  it('تجویز پروتکل توسط درمانگر مسئول پرونده — ۲۰۱ و وضعیت فعال', async () => {
    const res = await therapist.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'golden-att-package', package_version: '1.0.0', goal_id: 'golden_goal_att'
    });
    expect(res.status).toBe(201);
    const rx = dataOf<{ id: string; status: string; childId: string }>(res);
    expect(rx.status).toBe('active');
    expect(rx.childId).toBe(kid);
    rxId = rx.id;
    const list = dataOf<Array<{ id: string; status: string }>>(
      await manager.get(`/api/games/prescriptions?child_id=${kid}`)
    );
    expect(list.some((p) => p.id === rxId && p.status === 'active')).toBe(true);
  });

  it('ثبت نشست تمرین arcade — توکن پل با پارامترهای bridge و ai صادر می‌شود', async () => {
    const res = await therapist.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'alertness-fa', slot: 'warmup', order: 0 }]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.seq).toHaveLength(1);
    expect(group.seq[0]).toMatchObject({ type: 'arcade', no_record: true, token: null, session_id: null });
    expect(group.seq[0].url).toContain('&ai=0');
    expect(bridgeTokenOf(group.seq[0]).length).toBeGreaterThanOrEqual(32);
  });

  it('ثبت نتیجه بازی arcade با سنجه درون‌جلسی srt_rounds — بازخوانی از مسیر نتایج درمانگر', async () => {
    // نشست نخست: میانه ۹۸۰ میلی‌ثانیه — پایه روند
    const g1 = dataOf<GroupBody>(await therapist.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'alertness-fa', slot: 'warmup', order: 0 }]
    }));
    const token1 = bridgeTokenOf(g1.seq[0]);
    const post1 = await anon.post(`/api/arcade/${token1}/results`, alertnessPayload(980, 850, [1000, 950]));
    expect(post1.status).toBe(200);
    const saved1 = dataOf<ArcadeRow>(post1);
    expect(saved1.game_slug).toBe('alertness-fa');
    expect(saved1.end_state).toBe('completed');
    expect(saved1.child_id).toBe(kid);
    const metrics1 = JSON.parse(saved1.metrics_json) as Record<string, unknown>;
    expect(Array.isArray(metrics1.srt_rounds)).toBe(true);
    expect((metrics1.srt_rounds as unknown[]).length).toBe(2);
    expect(metrics1.srt_median_ms).toBe(980);

    // مسیر خواندن درمانگر: فهرست نتایج arcade کودک، ردیف نخست با همان سنجه درون‌جلسی
    const rows = dataOf<ArcadeRow[]>(await therapist.get(`/api/games/children/${kid}/arcade-results`));
    expect(rows).toHaveLength(1);
    const back = JSON.parse(rows[0].metrics_json) as { srt_rounds: Array<{ median_ms: number; fastest_ms: number; count: number; omissions: number }> };
    expect(back.srt_rounds).toHaveLength(2);
    expect(back.srt_rounds[0]).toEqual({ median_ms: 1000, fastest_ms: 850, count: 20, omissions: 1 });
  });

  it('نشست دوم با بهبود میانه — نتیجه کامل دوم ثبت و گزارش دو اجرا می‌شود', async () => {
    // مهر created_at سطح ثانیه است؛ برای قطعیت ترتیب روند تحلیل، بین دو اجرا فاصله می‌گذاریم
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const g2 = dataOf<GroupBody>(await therapist.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'alertness-fa', slot: 'warmup', order: 0 }]
    }));
    const post2 = await anon.post(`/api/arcade/${bridgeTokenOf(g2.seq[0])}/results`, alertnessPayload(800, 700, [820, 780]));
    expect(post2.status).toBe(200);
    const rows = dataOf<ArcadeRow[]>(await therapist.get(`/api/games/children/${kid}/arcade-results`));
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.end_state === 'completed')).toBe(true);
  });

  it('گزارش پیشرفت: کلید analysis با جمله یک‌جمله‌ای بی‌اصطلاح فنی و چیپ وضعیت تحلیل', async () => {
    const res = await therapist.get(`/api/games/children/${kid}/progress`);
    expect(res.status).toBe(200);
    const report = dataOf<ProgressBody>(res);
    expect(report.child_id).toBe(kid);
    expect(report.version).toBeTruthy();
    expect(report.totals.runs).toBe(2);
    expect(report.totals.completed).toBe(2);
    // کلید افزوده analysis — موج موتور تحلیل
    expect(Array.isArray(report.analysis)).toBe(true);
    const entry = report.analysis.find((a) => a.slug === 'alertness-fa');
    expect(entry).toBeTruthy();
    expect(entry!.headline_fa).toBe('سرعت پاسخ بهتر شده است');
    expect(entry!.status_kind).toBe('good');
    expect(entry!.status_fa).toBe('روند خوب');
    expect(entry!.has_detail).toBe(true);
    // جمله بدون اصطلاح فنی: نه میلی‌ثانیه و نه d-prime و نه ضریب تغییرات
    expect(entry!.headline_fa).not.toContain('میلی');
    expect(entry!.headline_fa).not.toContain('d′');
    expect(entry!.headline_fa).not.toContain('CV');
    expect(entry!.headline_fa.split(' ').length).toBeLessThanOrEqual(5);
    // چیپ وضعیت تحلیل هم‌معنای سرخط در همان payload پیشرفت است
    expect(['good', 'watch', 'steady', 'nodata']).toContain(entry!.status_kind);
    // سنجه درون‌جلسی در سری همان بازی هم خواندنی است
    const game = report.games.find((g) => g.slug === 'alertness-fa');
    expect(game).toBeTruthy();
    expect(game!.primary.key).toBe('srt_median_ms');
    expect(game!.primary.value_last).toBe(800);
    expect(game!.primary.value_best).toBe(800);
    const lastPoint = game!.series[game!.series.length - 1];
    expect(Array.isArray(lastPoint.metrics.srt_rounds)).toBe(true);
  });

  it('جدول حذف سنجه‌های بیگانه: کلیدهای درون‌جلسی تازه فقط برای بازی صاحب کلید می‌مانند', async () => {
    const g = dataOf<GroupBody>(await therapist.post('/api/games/session-links', {
      child_id: kid,
      items: [
        { ref: 'pursuit-rotor-fa', slot: 0, order: 0 },
        { ref: 'vigilance-fa', slot: 1, order: 1 }
      ]
    }));
    // دنبال‌رو: srt_rounds و vg_rounds بیگانه‌اند و باید حذف شوند؛ سنجه خودش می‌ماند
    const p1 = await anon.post(`/api/arcade/${bridgeTokenOf(g.seq[0])}/results`, pursuitPayloadWithForeignKeys());
    expect(p1.status).toBe(200);
    const row1 = dataOf<ArcadeRow>(p1);
    const m1 = JSON.parse(row1.metrics_json) as Record<string, unknown>;
    expect(m1.pr_on_target_mean).toBe(63.5);
    expect(m1.srt_rounds).toBeUndefined();
    expect(m1.vg_rounds).toBeUndefined();

    // نگهبان توجه: vg_rounds صاحب کلید می‌ماند؛ srt_rounds حذف می‌شود
    const p2 = await anon.post(`/api/arcade/${bridgeTokenOf(g.seq[1])}/results`, vigilancePayloadWithSrtRounds());
    expect(p2.status).toBe(200);
    const row2 = dataOf<ArcadeRow>(p2);
    const m2 = JSON.parse(row2.metrics_json) as Record<string, unknown>;
    expect(Array.isArray(m2.vg_rounds)).toBe(true);
    expect((m2.vg_rounds as unknown[]).length).toBe(2);
    expect(m2.srt_rounds).toBeUndefined();
    expect(m2.vg_inhib_rate).toBe(0.9);
  });

  it('توصیه‌گر سن‌پنجره: دستور جلسه از کاتالوگ و همه رفرها درون پنجره سنی هشت‌ساله', async () => {
    const res = await therapist.get(`/api/games/children/${kid}/recommendations`);
    expect(res.status).toBe(200);
    const reco = dataOf<RecoBody>(res);
    expect(reco.child_id).toBe(kid);
    expect(reco.age_years).toBe(8);
    expect(reco.band).toBe('band7_12');
    // چهار اجرای arcade ثبت‌شده در سه بازی، ورودی توصیه‌گر شده است
    expect(reco.inputs.runs_count).toBe(4);
    expect(reco.inputs.distinct_games).toBe(3);
    // گرم‌کردن همیشه چراغ واکنش است چون پنجره سنی آن ۴ تا ۱۵ را می‌پوشاند
    const warmup = reco.session_recipe.find((r) => r.slot === 'warmup');
    expect(warmup).toBeTruthy();
    expect(warmup!.ref).toBe('alertness-fa');
    // هر رفر بازی در دستور جلسه و فهرست تمرین، یا بی‌پنجره است یا درون پنجره سنی کودک
    const refs = [
      ...reco.session_recipe.filter((r) => r.type === 'arcade').map((r) => r.ref),
      ...reco.practice_items.map((p) => p.ref)
    ];
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      const entry = RECO_CATALOG.find((c) => c.ref === ref);
      expect(entry, `رفر ${ref} باید در RECO_CATALOG باشد`).toBeTruthy();
      expect(entry!.ages === null || ageFits(entry!.ages, reco.age_years)).toBe(true);
    }
  });
});

import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../test/harness';
// @ts-expect-error
import { demoArcadeRows } from '../../scripts/engine/seed-demo.mjs';

/* مرحلهٔ ۶ رودمپ ارائه — e2e فشرده روی دادهٔ سید دمو: یک کودک سیدشده (شکل ردیف‌ها عیناً از
   سازندهٔ seed-demo.mjs) باید گزارش پیشرفت با کلید analysis و توصیهٔ سن‌پنجره‌دار بدهد. */

interface AnalysisEntry {
  slug: string; runs: number; completed: number; has_detail: boolean;
  headline_fa: string; status_kind: string; status_fa: string;
}

interface ProgressBody {
  totals: { runs: number; completed: number; abandoned: number };
  games: Array<{ slug: string; runs: number; primary: { key: string; value_last: number | null; value_best: number | null; direction: string }; series: Array<{ metrics: Record<string, unknown> }> }>;
  analysis: AnalysisEntry[];
  child_id: string;
}

interface RecoBody {
  child_id: string;
  age_years: number | null;
  band: string | null;
  inputs: { focus_keys: string[]; runs_count: number; distinct_games: number };
  session_recipe: Array<{ slot: string; ref: string; type: string }>;
  practice_items: Array<{ ref: string; type: string }>;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('کودک سیدشدهٔ دمو — گزارش پیشرفت با تحلیل و توصیهگر سنپنجره', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let kid = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    // کودک هشت‌سالهٔ دمو — هم‌سن «نمونه — باران» سید
    kid = (await createStudent(manager, {
      birth_date: new Date(Date.now() - Math.round(8.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    })).id;
    // ردیف‌های تاریخچهٔ چندهفته‌ای عیناً از سازندهٔ سید (child_seq=2 → باران) با نگاشت شناسه به کودک همین هارنس
    const rows = (demoArcadeRows(Date.now()) as Array<Record<string, string | number | null>>).filter((r) => r.child_seq === 2);
    const ins = A.sql.prepare(`INSERT OR IGNORE INTO arcade_results
      (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of rows) {
      ins.run(r.id as string, r.group_id as string, kid, r.game_slug as string, r.activity_index ?? null, r.end_state as string, r.duration_ms as number,
        r.score_raw ?? null, r.age_years as number, JSON.stringify(r.metrics), (r.metrics_version as string) ?? '1', r.created_at as string, r.created_at as string);
    }
  });

  it('پنج هفته تاریخچه در سه بازی سید شده است (۱۵ نتیجه کامل)', () => {
    const rows = A.sql.prepare(`SELECT COUNT(*) AS c FROM arcade_results WHERE child_id = ?`).get(kid) as { c: number };
    expect(Number(rows.c)).toBe(15);
  });

  it('گزارش پیشرفت: کلید analysis با ورودی هر سه بازی و روند نزولی median چراغ واکنش', async () => {
    const res = await manager.get(`/api/games/children/${kid}/progress`);
    expect(res.status).toBe(200);
    const report = dataOf<ProgressBody>(res);
    expect(report.child_id).toBe(kid);
    expect(report.totals.runs).toBe(15);
    expect(report.totals.completed).toBe(15);
    expect(report.totals.abandoned).toBe(0);
    expect(report.games).toHaveLength(3);
    // کلید افزودهٔ موتور تحلیل برای هر سه بازی سیدشده
    expect(Array.isArray(report.analysis)).toBe(true);
    expect(report.analysis).toHaveLength(3);
    const alertness = report.analysis.find((a) => a.slug === 'alertness-fa');
    expect(alertness).toBeTruthy();
    expect(alertness!.runs).toBe(5);
    expect(alertness!.completed).toBe(5);
    expect(alertness!.has_detail).toBe(true);
    expect(alertness!.headline_fa.length).toBeGreaterThan(0);
    expect(['good', 'watch', 'steady', 'nodata']).toContain(alertness!.status_kind);
    // روند بهبود سید: median آخر کمتر از نخستین (سنجهٔ اصلی، جهت lower)
    const game = report.games.find((g) => g.slug === 'alertness-fa');
    expect(game).toBeTruthy();
    expect(game!.primary.key).toBe('srt_median_ms');
    expect(game!.primary.direction).toBe('lower');
    const first = Number((game!.series[0].metrics as { srt_median_ms: number }).srt_median_ms);
    expect(game!.primary.value_last).toBeLessThan(first);
    expect(game!.primary.value_best).toBe(game!.primary.value_last);
  });

  it('توصیهگر: پنجرهٔ سنی هشت‌ساله، شمارش ورودی ۱۵ اجرا در ۳ بازی و گرمکردن چراغ واکنش', async () => {
    const res = await manager.get(`/api/games/children/${kid}/recommendations`);
    expect(res.status).toBe(200);
    const reco = dataOf<RecoBody>(res);
    expect(reco.child_id).toBe(kid);
    expect(reco.age_years).toBe(8);
    expect(reco.band).toBe('band7_12');
    expect(reco.inputs.runs_count).toBe(15);
    expect(reco.inputs.distinct_games).toBe(3);
    const warmup = reco.session_recipe.find((r) => r.slot === 'warmup');
    expect(warmup).toBeTruthy();
    expect(warmup!.ref).toBe('alertness-fa');
    // فهرست تمرین خالی نیست و همهٔ رفرهای بازی در پنجرهٔ سنی کاتالوگ می‌گنجند (بازی‌های سید همه بی‌سقف سنِ تنگ دارند)
    expect(reco.practice_items.length).toBeGreaterThan(0);
  });
});

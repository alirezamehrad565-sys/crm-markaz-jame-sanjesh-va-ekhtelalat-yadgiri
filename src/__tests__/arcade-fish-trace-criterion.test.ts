import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/fish-trace-fa/js/fish-trace.js'), 'utf8');

type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { ft_hits: number; ft_wrong: number; ft_missed: number; ft_rounds: number; ft_level: number; passed: number };
};
type FishTraceCoreApi = {
  ROUNDS_TOTAL: number;
  levelParams: (level: number) => { fishCount: number; targetCount: number; speed: number; trackMs: number };
  pointsOf: (correct: number, wrong: number, level: number, isPerfect: boolean) => number;
  buildPayload: (input: { hits: number; wrong: number; missed: number; rounds: number; levelIndex: number; points: number; ageYears: number | null }) => Payload;
};

const loadCore = (): FishTraceCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as FishTraceCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هستهٔ خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال ردیابی ماهی درخشان (fish-trace-fa) به پل نتیجهٔ arcade — پارامترهای عین منبع', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ hits: 3, wrong: 0, missed: 0, rounds: 3, levelIndex: 2, points: 350, ageYears: 7 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['ft_hits', 'ft_level', 'ft_missed', 'ft_rounds', 'ft_wrong', 'passed']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('fish-trace-fa');
  });

  test('پارامتر مرحله عین منبع: ماهی ۴+ل تا ۲۰، هدف هر سه مرحله، سرعت تا ۳، ردگیری تا ۱۰ ثانیه', () => {
    expect(core.levelParams(1)).toEqual({ fishCount: 5, targetCount: 1, speed: 0.9, trackMs: 3500 });
    expect(core.levelParams(3)).toEqual({ fishCount: 7, targetCount: 2, speed: 1.1, trackMs: 4500 });
    expect(core.levelParams(20).fishCount).toBe(20);
    expect(core.levelParams(20).trackMs).toBe(10000);
    expect(core.ROUNDS_TOTAL).toBe(3);
  });

  test('امتیاز عین منبع: صد به ازای هر هدف، پاداش مرحله‌ای برای بی‌نقص، منهای پنجاه برای هر خطا', () => {
    expect(core.pointsOf(3, 0, 2, true)).toBe(400);
    expect(core.pointsOf(2, 1, 1, false)).toBe(150);
    expect(core.pointsOf(0, 3, 1, false)).toBe(0);
    const payload = core.buildPayload({ hits: 3, wrong: 0, missed: 0, rounds: 3, levelIndex: 2, points: 350, ageYears: null });
    expect(payload.metrics.passed).toBe(1);
    expect(payload.age_years).toBeNull();
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input = { hits: 2, wrong: 1, missed: 1, rounds: 3, levelIndex: 3, points: 150, ageYears: 8 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
  });
});

/* ---------- موج ۱.۲۷.۱۷۴ — F-B2 + سلکتور شکسته: تب مخفی و نوار پیشرفت ردیابی ماهی ----------
   فازهای دیدن/ردگیری در تب مخفی می‌دوند و ماهی‌ها منجمد می‌ماندند؛ رفع: همان دور
   بی‌ثبت رها می‌شود و با بازگشت از نو اجرا می‌شود. سلکتور شکستهٔ .ft-progressidden]
   نیز به .ft-progress[hidden] ترمیم شد و نوار به کف صحنه چسبید. */
describe('موج ۱۷۴ — تب مخفی و نوار پیشرفت ردیابی ماهی (F-B2)', () => {
  test('پنهان‌شدن در فاز دیدن/ردگیری: دور بی‌ثبت، فاز مکث، بازگشت = شروع همان دور', () => {
    expect(js).toContain('var resumeRoundPending = false;');
    expect(js).toContain('session.phase === "watching" || session.phase === "tracking"');
    expect(js).toContain('session.phase = "paused";');
    expect(js).toContain('resumeRoundPending = false;');
    expect(js).toContain('startRound();');
    expect(js).toContain('document.addEventListener("visibilitychange", onVisibilityChange);');
  });

  test('قرارداد نتیجه دست‌نخورده: دور لغوشده هیچ کلید تازه‌ای به پل نمی‌فرستد', () => {
    expect(js).not.toContain('ft_cancel');
    const css = readFileSync(join(ROOT, 'public/arcade/fish-trace-fa/style/fish-trace.css'), 'utf8');
    expect(css).toContain('.ft-progress[hidden] { display: none; }');
    expect(css).not.toContain('progressidden');
    expect(css).toMatch(/\.ft-stage \{[\s\S]*?margin: auto;/);
    const html = readFileSync(join(ROOT, 'public/arcade/fish-trace-fa/index.html'), 'utf8');
    const stageStart = html.indexOf('<div class="ft-stage"');
    const stageEnd = html.indexOf('</div>\n    <div class="ft-bottom"');
    expect(html.slice(stageStart, stageEnd)).toContain('id="ft-progress"');
  });
});

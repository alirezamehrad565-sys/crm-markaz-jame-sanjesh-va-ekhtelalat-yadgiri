import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema, PinballRecallCompletedMetricKeys } from '../domain/games/arcade-schema';
import { SESSION_ARCADE_GAMES } from '../domain/games/types';

const ROOT = join(__dirname, '../..');
const coreJs = readFileSync(join(ROOT, 'public/arcade/pinball-recall-fa/js/pinball-core.js'), 'utf8');
const appJs = readFileSync(join(ROOT, 'public/arcade/pinball-recall-fa/js/pinball-app.js'), 'utf8');
const pageHtml = readFileSync(join(ROOT, 'public/arcade/pinball-recall-fa/index.html'), 'utf8');

type Direction = 'up' | 'down' | 'left' | 'right';

type PinballGame = {
  size: number;
  bumperCount: number;
  start: { x: number; y: number; direction: Direction };
  grid: string[][];
  bumperArray: Array<{ x: number; y: number; direction: string }>;
  trail: Array<{ x: number; y: number; in: Direction; out: Direction; revealed: boolean }>;
};

type PinballPayloadInput = {
  rounds: number;
  hits: number;
  misses: number;
  score: number;
  bestSize: number;
  bestBumpers: number;
  levelIndex: number;
  ageYears: number | null;
};

type PinballCoreApi = {
  bumperTurn: (bumper: string, enter: Direction) => Direction;
  createTrail: (
    size: number,
    start: { x: number; y: number; direction: Direction },
    grid: string[][],
    counter: { count: number }
  ) => Array<{ x: number; y: number; in: Direction; out: Direction }>;
  createGame: (size: number, bumperCount: number, random: () => number) => PinballGame;
  resolveRound: (
    state: { size: number; bumperCount: number; remaining: number; score: number },
    victory: boolean
  ) => { size: number; bumperCount: number; remaining: number; score: number; isGameOver: boolean };
  resolveRoundForAge: (
    state: { size: number; bumperCount: number; remaining: number; score: number },
    victory: boolean,
    age: number | null | undefined
  ) => { size: number; bumperCount: number; remaining: number; score: number; isGameOver: boolean };
  buildPayload: (input: PinballPayloadInput) => {
    schema_version: number;
    game_slug: string;
    level_index: number;
    end_state: string;
    score_raw: number;
    age_years: number | null;
    metrics: Record<string, number>;
  };
  bumperViewTimeMs: (bumperCount: number) => number;
  makeRandom: (seed: string) => () => number;
  DEFAULT_ROUND_COUNT: number;
  startBumperCountFor: (age: number | null | undefined) => number;
  cellsPerSecondFor: (age: number | null | undefined) => number;
};

const loadCore = (): PinballCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', coreJs)(box.module, undefined);
  const core = box.module.exports as PinballCoreApi;
  if (typeof core.createGame !== 'function') {
    throw new Error('PinballCore صادر نشد');
  }
  return core;
};

const core = loadCore();

describe('آینه‌های پنهان — هسته خالص (پورت open-pinball-recall)', () => {
  test('معناشناسی چرخش آینه‌ها عین منبع است (کلید = جهت ورود)', () => {
    /* آینه "\" (diagonalDown) — جدول diagonalDownTurns منبع */
    expect(core.bumperTurn('diagonalDown', 'up')).toBe('right');
    expect(core.bumperTurn('diagonalDown', 'down')).toBe('left');
    expect(core.bumperTurn('diagonalDown', 'left')).toBe('down');
    expect(core.bumperTurn('diagonalDown', 'right')).toBe('up');
    /* آینه "/" (diagonalUp) — جدول diagonalUpTurns منبع */
    expect(core.bumperTurn('diagonalUp', 'up')).toBe('left');
    expect(core.bumperTurn('diagonalUp', 'down')).toBe('right');
    expect(core.bumperTurn('diagonalUp', 'left')).toBe('up');
    expect(core.bumperTurn('diagonalUp', 'right')).toBe('down');
    /* خانه خالی: عبور مستقیم */
    expect(core.bumperTurn('empty', 'up')).toBe('down');
    expect(core.bumperTurn('empty', 'left')).toBe('right');
  });

  test('آزمون بازتاب منبع: توپ از چپ به خانه "/" می‌رسد و به بالا خارج می‌شود', () => {
    const grid = [['diagonalUp', 'empty'], ['empty', 'empty']];
    const counter = { count: 0 };
    const trail = core.createTrail(2, { x: 0, y: 1, direction: 'right' }, grid, counter);
    expect(trail).toEqual([
      { x: 1, y: 1, in: 'left', out: 'up' },
      { x: 1, y: 0, in: 'down', out: 'up' }
    ]);
    expect(counter.count).toBe(1);
  });

  test('هر دور تولیدی: بذر قطعی، آینه‌های بی‌هم‌پوشان، خروج روی حلقه، دست‌کم دو آینه در مسیر', () => {
    for (let s = 0; s < 300; s++) {
      const seed = 'SEED-' + s;
      const a = core.createGame(4, 5, core.makeRandom(seed));
      const b = core.createGame(4, 5, core.makeRandom(seed));
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));

      expect(a.bumperArray).toHaveLength(5);
      const cells = new Set(a.bumperArray.map((bumper) => bumper.x + ',' + bumper.y));
      expect(cells.size).toBe(5);
      for (const bumper of a.bumperArray) {
        expect(bumper.x).toBeGreaterThanOrEqual(0);
        expect(bumper.x).toBeLessThan(4);
        expect(['diagonalUp', 'diagonalDown']).toContain(bumper.direction);
      }

      const last = a.trail[a.trail.length - 1];
      const onRing = last.x === 0 || last.x === a.size + 1 || last.y === 0 || last.y === a.size + 1;
      expect(onRing).toBe(true);
      expect(a.trail.length).toBeGreaterThanOrEqual(3);

      /* تضمین منبع: مسیر دست‌کم از دو آینه می‌گذرد */
      const counter = { count: 0 };
      core.createTrail(a.size, a.start, a.grid, counter);
      expect(counter.count).toBeGreaterThanOrEqual(2);
    }
  });

  test('نردبان سازگارشوی دشواری عین resolveRound منبع — سه آزمون مرجع', () => {
    /* برد: شمارش آینه +۱ و امتیاز size×bumperCount×10 */
    const win = core.resolveRound({ size: 4, bumperCount: 5, remaining: 1, score: 0 }, true);
    expect(win).toEqual({ size: 4, bumperCount: 6, remaining: 0, score: 240, isGameOver: true });
    /* باخت: آینه‌ها −۳ و کف ۲، کوچک‌شدن تخته از ۴ به ۳ */
    const lose = core.resolveRound({ size: 4, bumperCount: 2, remaining: 0, score: 100 }, false);
    expect(lose).toEqual({ size: 3, bumperCount: 2, remaining: -1, score: 100, isGameOver: true });
    /* توازن: تخته ۵ با آینه زیاد بزرگ و کم می‌شود */
    const rebalanced = core.resolveRound({ size: 5, bumperCount: 12, remaining: 4, score: 0 }, false);
    expect(rebalanced.size).toBe(5);
    expect(rebalanced.bumperCount).toBe(9);
  });

  test('دست ۷ دور پیروزمند به تخته بزرگ‌تر و امتیاز معنادار می‌رسد', () => {
    let state = { size: 4, bumperCount: 5, remaining: 7, score: 0 };
    for (let i = 0; i < 7; i++) {
      state = core.resolveRound(state, true);
    }
    expect(state.score).toBeGreaterThan(1500);
    expect(state.size).toBeGreaterThanOrEqual(4);
    expect(state.bumperCount).toBeGreaterThanOrEqual(5);
  });

  test('زمان نمایش آینه‌ها عین منبع: پایه ۲۰۰۰ + ۲۰۰ به‌ازای هر آینه', () => {
    expect(core.bumperViewTimeMs(5)).toBe(3000);
    expect(core.bumperViewTimeMs(2)).toBe(2400);
    expect(core.bumperViewTimeMs(9)).toBe(3800);
    expect(core.DEFAULT_ROUND_COUNT).toBe(7);
  });
});

describe('پله کودک آینه‌های پنهان (CL-5) — شروع ۳ آینه و سرعت آرام برای سن ≤۷', () => {
  test('شروع تخته ۴×۴: سه آینه برای سن ≤۷ و پنج آینه برای سن >۷ یا نامعلوم', () => {
    expect(core.startBumperCountFor(4)).toBe(3);
    expect(core.startBumperCountFor(6)).toBe(3);
    expect(core.startBumperCountFor(7)).toBe(3);
    expect(core.startBumperCountFor(8)).toBe(5);
    expect(core.startBumperCountFor(15)).toBe(5);
    expect(core.startBumperCountFor(null)).toBe(5);
    expect(core.startBumperCountFor(undefined)).toBe(5);
    const childGame = core.createGame(4, core.startBumperCountFor(6), core.makeRandom('CHILD-1'));
    expect(childGame.bumperArray).toHaveLength(3);
    const adultGame = core.createGame(4, core.startBumperCountFor(null), core.makeRandom('ADULT-1'));
    expect(adultGame.bumperArray).toHaveLength(5);
  });

  test('سرعت حرکت توپ: ۴٫۵ خانه بر ثانیه برای سن ≤۷ و ۶ برای سن >۷ یا نامعلوم', () => {
    expect(core.cellsPerSecondFor(4)).toBe(4.5);
    expect(core.cellsPerSecondFor(6)).toBe(4.5);
    expect(core.cellsPerSecondFor(7)).toBe(4.5);
    expect(core.cellsPerSecondFor(8)).toBe(6);
    expect(core.cellsPerSecondFor(15)).toBe(6);
    expect(core.cellsPerSecondFor(null)).toBe(6);
    expect(core.cellsPerSecondFor(undefined)).toBe(6);
  });

  test('نردبان سازگارشوی منبع resolveRound بر حالت کودک هم برابر رفتار منبع است (موتور دست‌نخورده — موج ۱.۲۸.۱۶ گام نرم از resolveRoundForAge می‌آید)', () => {
    const win = core.resolveRound({ size: 4, bumperCount: core.startBumperCountFor(6), remaining: core.DEFAULT_ROUND_COUNT, score: 0 }, true);
    expect(win.size).toBe(4);
    expect(win.bumperCount).toBe(4);
    expect(win.isGameOver).toBe(false);
    const lose = core.resolveRound({ size: 4, bumperCount: core.startBumperCountFor(6), remaining: core.DEFAULT_ROUND_COUNT, score: 0 }, false);
    expect(lose.size).toBe(3);
    expect(lose.bumperCount).toBe(2);
    expect(lose.bumperCount).toBeGreaterThanOrEqual(2);
  });

  test('سیم‌کشی نمایش‌لایه: آینه آغاز و سرعت از هسته با سن می‌آید و شمار دور پیش‌فرض ۷ می‌ماند', () => {
    expect(coreJs).toContain('function startBumperCountFor(age)');
    expect(coreJs).toContain('function cellsPerSecondFor(age)');
    expect(appJs).toContain('var CELLS_PER_SECOND = 6;');
    expect(appJs).toContain('CELLS_PER_SECOND = C.cellsPerSecondFor(CHILD_AGE);');
    expect(appJs).toContain('bumperCount: C.startBumperCountFor(CHILD_AGE)');
    expect(core.DEFAULT_ROUND_COUNT).toBe(7);
  });
});

describe('موج ۱.۲۸.۱۶ — پلهٔ نرم شکست کودک resolveRoundForAge (نردبان تخصصی)', () => {
  test('کودک ≤۷ سال: باخت فقط یک آینه پس می‌دهد — مردود پیاپی نرم به تخته کوچک‌تر می‌رسد نه آشفتگی', () => {
    const lose = core.resolveRoundForAge({ size: 4, bumperCount: 3, remaining: 6, score: 0 }, false, 6);
    expect(lose.size).toBe(4);
    expect(lose.bumperCount).toBe(2);
    expect(lose.isGameOver).toBe(false);
    /* مردود پیاپی دوم: باند اندازهٔ منبع فعال می‌شود ولی از کف آینه بیشتر پس می‌دهد (۳ نه ۰) */
    const again = core.resolveRoundForAge(lose, false, 7);
    expect(again.size).toBe(3);
    expect(again.bumperCount).toBe(3);
  });

  test('مسیر برد کودک و امتیازدهی عین منبع است', () => {
    const win = core.resolveRoundForAge({ size: 4, bumperCount: 3, remaining: 6, score: 0 }, true, 5);
    expect(win).toEqual(core.resolveRound({ size: 4, bumperCount: 3, remaining: 6, score: 0 }, true));
    expect(win.bumperCount).toBe(4);
    expect(win.score).toBe(160);
  });

  test('بالای ۷ سال یا بی‌سن: خروجی عمیقاً برابر resolveRound منبع است', () => {
    const st = { size: 5, bumperCount: 12, remaining: 4, score: 100 };
    expect(core.resolveRoundForAge(st, false, 8)).toEqual(core.resolveRound(st, false));
    expect(core.resolveRoundForAge(st, true, 15)).toEqual(core.resolveRound(st, true));
    expect(core.resolveRoundForAge(st, false, null)).toEqual(core.resolveRound(st, false));
    expect(core.resolveRoundForAge(st, true, undefined)).toEqual(core.resolveRound(st, true));
  });

  test('سیم‌کشی نمایش‌لایه: app از resolveRoundForAge با CHILD_AGE می‌خواند', () => {
    expect(appJs).toContain('C.resolveRoundForAge(state.progress, victory, CHILD_AGE)');
    expect(coreJs).toContain('function resolveRoundForAge(state, victory, age)');
  });
});

describe('بارنامه نتیجه و اسکما', () => {
  const baseInput: PinballPayloadInput = {
    rounds: 7,
    hits: 5,
    misses: 2,
    score: 2750,
    bestSize: 6,
    bestBumpers: 9,
    levelIndex: 7,
    ageYears: 8
  };

  test('بارنامه کامل با اسکما می‌پذیرده و کلیدهای بیگانه حذف می‌شوند', () => {
    const payload = { ...core.buildPayload(baseInput), duration_ms: 300000 };
    expect(payload.game_slug).toBe('pinball-recall-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.schema_version).toBe(1);
    const parsed = ArcadeResultReportSchema.parse(payload);
    expect(Object.keys(parsed.metrics).sort()).toEqual(
      [...PinballRecallCompletedMetricKeys].sort()
    );
    expect(parsed.metrics.pb_rounds).toBe(7);
    expect(Math.abs((parsed.metrics.pb_accuracy as number) - 5 / 7)).toBeLessThan(1e-9);
  });

  test('مقادیر بیرون دامنه clamp می‌شوند (صفر دور، ضربه بیشتر از دور، امتیاز غول)', () => {
    const payload = core.buildPayload({
      rounds: 0,
      hits: 99,
      misses: 99,
      score: 99999999,
      bestSize: 0,
      bestBumpers: 0,
      levelIndex: 0,
      ageYears: 99
    });
    expect(payload.metrics.pb_rounds).toBe(1);
    expect(payload.metrics.pb_hits).toBe(1);
    expect(payload.metrics.pb_score).toBe(100000);
    expect(payload.metrics.pb_best_size).toBe(3);
    expect(payload.metrics.pb_best_bumpers).toBe(2);
    expect(payload.level_index).toBe(1);
    expect(payload.age_years).toBe(15);
    expect(() => ArcadeResultReportSchema.parse({ ...payload, duration_ms: 1000 })).not.toThrow();
  });

  test('پایان موفق بدون سنجه اجباری رد می‌شود؛ ناتمام بدون سنجه می‌پذیرد', () => {
    const payload = core.buildPayload(baseInput);
    const incomplete = { ...payload, metrics: { pb_rounds: 7 } };
    expect(() => ArcadeResultReportSchema.parse(incomplete)).toThrow();
    const abandoned = {
      ...payload,
      duration_ms: 1000,
      end_state: 'abandoned' as const,
      level_index: null,
      score_raw: null,
      metrics: {}
    };
    expect(() => ArcadeResultReportSchema.parse(abandoned)).not.toThrow();
  });

  test('امتیاز خام بالای سقف ۱۰۰٬۰۰۰ رد می‌شود', () => {
    /* سقف بازی با clamp به ۱۰۰٬۰۰۰ می‌نشیند؛ گارد اسکما برای بارنامه دست‌ساز/سرویس کهنه است */
    expect(core.buildPayload({ ...baseInput, score: 100001 }).score_raw).toBe(100000);
    const raw = { ...core.buildPayload(baseInput), duration_ms: 300000, score_raw: 100001 };
    expect(() => ArcadeResultReportSchema.parse(raw)).toThrow();
  });
});

describe('سیم‌کشی ثبت‌نام و صفحه', () => {
  test('اسلاگ در whitelist جلسه دقیقاً یک‌بار است و عنوان فارسی دارد', () => {
    const rows = SESSION_ARCADE_GAMES.filter((g) => g.slug === 'pinball-recall-fa');
    expect(rows).toHaveLength(1);
    expect(rows[0].titleFa).toBe('آینه‌های پنهان');
  });

  test('صفحه استاتیک بازی حاضر است و پل/پوسته/تمام‌صفحه سیم است', () => {
    expect(existsSync(join(ROOT, 'public/arcade/pinball-recall-fa/index.html'))).toBe(true);
    expect(pageHtml).toContain('/assets/arcade/bridge/arcade-bridge.js');
    expect(pageHtml).toContain('/assets/arcade/sd-shell.css');
    expect(pageHtml).toContain('fullscreen-start.js');
    expect(pageHtml).toContain('lang="fa" dir="rtl"');
    expect(existsSync(join(ROOT, 'public/arcade/pinball-recall-fa/LICENSE.txt'))).toBe(true);
  });

  test('لایه نمایش: begin و report از پل زده می‌شود و اموجی در متن کودک نیست', () => {
    expect(appJs).toContain('ArcadeBridge.begin()');
    expect(appJs).toContain('ArcadeBridge.report(report)');
    expect(appJs).toContain('C.buildPayload(');
    expect(coreJs).toContain("game_slug: 'pinball-recall-fa'");
    expect(appJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(pageHtml).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  test('هسته رابط ماژول دارد و در نبود window امن است', () => {
    const box: { module: { exports: unknown } } = { module: { exports: {} } };
    expect(() => new Function('module', 'window', coreJs)(box.module, undefined)).not.toThrow();
    expect(Object.keys(box.module.exports as object).length).toBeGreaterThan(10);
  });
});

describe('موج ۱.۲۷.۱۷۰ — دستِ کامل هفت‌دوره و هدف لمسی حلقه خروج', () => {
  test('رفع off-by-one: شروع remaining=DEFAULT_ROUND_COUNT+1 دقیقاً ۷ دور بازی می‌کند و pb_rounds=۷ می‌شود', () => {
    const box: { module: { exports: unknown } } = { module: { exports: {} } };
    new Function('module', 'window', coreJs)(box.module, undefined);
    const core = box.module.exports as { DEFAULT_ROUND_COUNT: number; resolveRound: (s: { size: number; bumperCount: number; remaining: number; score: number }, v: boolean) => { size: number; bumperCount: number; remaining: number; score: number; isGameOver: boolean } };
    let progress: { size: number; bumperCount: number; remaining: number; score: number; isGameOver?: boolean } = { size: 4, bumperCount: 2, remaining: core.DEFAULT_ROUND_COUNT + 1, score: 0 };
    let rounds = 0;
    while (!progress.isGameOver && rounds < 20) {
      progress = core.resolveRound(progress, true);
      rounds += 1;
    }
    expect(rounds).toBe(7);
    expect(progress.remaining).toBe(1);
    expect(progress.isGameOver).toBe(true);
    expect(appJs).toContain('remaining: C.DEFAULT_ROUND_COUNT + 1');
  });

  test('دایره هدف لمسی شفاف روی هر نشانگر حلقه خروج + عرض تخته هم‌سنجیده قاب', () => {
    expect(appJs).toContain("'class': 'pb-indicator-hit'");
    expect(appJs).toContain("closest('.pb-indicator, .pb-indicator-hit')");
    const css = readFileSync(join(ROOT, 'public/arcade/pinball-recall-fa/style/pinball.css'), 'utf8');
    expect(css).toContain('.pb-indicator-hit');
    expect(css).toContain('pointer-events: all');
    expect(css).toContain('calc(100dvh - 180px)');
  });
});

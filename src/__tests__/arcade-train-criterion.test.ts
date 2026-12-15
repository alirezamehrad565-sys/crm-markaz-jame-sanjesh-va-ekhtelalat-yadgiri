import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema, TrainOfThoughtsCompletedMetricKeys } from '../domain/games/arcade-schema';
import { SESSION_ARCADE_GAMES } from '../domain/games/types';

/* آزمون معیار «قطار افکار: مسیرگردان» — پورت وفادار به مکانیک Train of Thoughts (موج ۱۴۸)
   الگو همان arcade-pinball-criterion.test.ts است: هسته با مسیر نسبی خوانده و در
   محیط Node اجرا می‌شود. این نسخه پین‌های عین منبع را بازمی‌گرداند: جریان ۵۰ قطاره،
   هر هفت kind (شامل دوتای «بی‌ایستگاه» منبع)، زمان‌بندی تولید ۱۰۰۰۰÷دشواری،
   منوی دشواری ۳۰÷دشواری و پایان طبیعی بدون «دور بعد». */

const ROOT = join(__dirname, '../..');
const coreJs = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/js/train-core.js'), 'utf8');
const appJs = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/js/train-app.js'), 'utf8');
const pageHtml = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/index.html'), 'utf8');

type RailRow = { nextId: number; nextType: number; direction: number; length: number; turn: boolean };
type SwitchRow = {
  nextId: number;
  firstNextId: number;
  nextType: number;
  firstNextType: number;
  direction: number;
  state: number;
};
type CoreSwitch = SwitchRow & { locked: boolean };
type CoreTrain = {
  id: number;
  kind: number;
  railId: number;
  railType: number;
  direction: number;
  remaining: number;
  ticks: number;
  state: 'run' | 'done';
  correct: boolean | null;
  legs: Array<{ x0: number; y0: number; x1: number; y1: number; ticks: number }>;
};
type CoreSession = {
  seed: string | number;
  difficulty: number;
  tickMs: number;
  kindQueue: number[];
  trains: CoreTrain[];
  spawned: number;
  resolved: number;
  correct: number;
  wrong: number;
  score: number;
  tickCount: number;
  done: boolean;
  switches: CoreSwitch[];
};
type Payload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: Record<string, number>;
};

type TrainCoreApi = {
  UPSTREAM_CONFIG: {
    TICK_BASE_MS: number;
    TOTAL_TRAINS: number;
    SPAWN_BASE_MS: number;
    SCORE_PER_CORRECT: number;
    TURN_TICKS: number;
    SWITCH_DIAGONAL_TICKS: number;
    SWITCH_STRAIGHT_TICKS: number;
    KIND_COUNT: number;
    METRICS_MAX: number;
    SCORE_CAP: number;
  };
  RAILS: RailRow[];
  SWITCHES: SwitchRow[];
  LAYOUT: {
    width: number;
    height: number;
    depot: { x: number; y: number };
    rails: Array<{ x: number; y: number; len: number; dir: number }>;
    switches: Array<{ x: number; y: number }>;
    stations: Array<{ kind: number; x: number; y: number; drawn: boolean }>;
  };
  mulberry32: (seed: string | number) => () => number;
  newSeed: () => string;
  clampDifficulty: (value: number) => number;
  tickMsFor: (difficulty: number) => number;
  spawnDelayMs: (difficulty: number, index: number) => number;
  spawnTickOf: (index: number) => number;
  buildKindQueue: (seed: string | number) => number[];
  createSession: (options: { seed?: string | number; difficulty?: number } | undefined) => CoreSession;
  spawnTrain: (session: CoreSession, kind?: number) => CoreTrain;
  tick: (session: CoreSession) => void;
  toggleSwitch: (session: CoreSession, index: number) => boolean;
  isSessionOver: (session: CoreSession) => boolean;
  sessionTotals: (session: CoreSession) => { correct: number; wrong: number; score: number; trains: number };
  trainPosition: (train: CoreTrain, frac?: number) => { x: number; y: number; dir: number };
  clampInt: (value: number, min: number, max: number) => number;
  buildPayload: (input: {
    correct?: number;
    wrong?: number;
    score?: number;
    levelIndex?: number;
    ageYears?: number | null;
  }) => Payload;
};

const loadCore = (): TrainCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', coreJs)(box.module, undefined);
  const core = box.module.exports as TrainCoreApi;
  if (typeof core.createSession !== 'function') {
    throw new Error('TrainCore صادر نشد');
  }
  return core;
};

const core = loadCore();

/* اجرای یک برنامه مسیریابی عین منبع: هر ۵۰ قطارِ نشست هم‌kind ساخته می‌شوند (همان
   سبک GameInitializer که همه قطارها را از پیش می‌سازد)، کلیدها پیش از حرکت (t=0
   که هیچ قطاری روی کلید نیست) زده می‌شوند و تیک تا حل‌شدن همه ادامه می‌یابد. */
function runDeliveryProgram(kind: number, toggles: number[], seed: string | number) {
  const session = core.createSession({ seed });
  for (let i = 0; i < core.UPSTREAM_CONFIG.TOTAL_TRAINS; i++) {
    core.spawnTrain(session, kind);
  }
  for (const index of toggles) {
    expect(core.toggleSwitch(session, index)).toBe(true);
  }
  let guard = 0;
  while (!core.isSessionOver(session) && guard < 4000) {
    core.tick(session);
    guard += 1;
  }
  return { session, guard };
}

describe('قطار افکار: مسیرگردان — هسته خالص (پورت وفادار Train of Thoughts)', () => {
  test('بازتاب عینی نمودار ریل‌ها از GameInitializer.js منبع (nextId، nextType، direction)', () => {
    /* [nextId, nextType, direction] — کپی عدد‌به‌عدد از منبع؛ چهار ریل آخر پیچ‌اند */
    const expected: Array<[number, number, number]> = [
      [0, 1, 1], [1, 1, 0], [17, 2, 0], [19, 2, 1],
      [6, 3, 0], [18, 2, 2], [2, 1, 0], [3, 1, 0],
      [0, 3, 1], [1, 3, 1], [2, 3, 0], [4, 1, 0],
      [5, 1, 0], [5, 3, 0], [3, 3, 1], [4, 3, 1],
      [1, 0, 1], [5, 0, 0], [6, 0, 2], [4, 0, 1]
    ];
    expect(core.RAILS).toHaveLength(20);
    for (let i = 0; i < 20; i++) {
      expect([core.RAILS[i].nextId, core.RAILS[i].nextType, core.RAILS[i].direction]).toEqual(expected[i]);
    }
    /* طول ریل‌ها = ارتفاع تصویر همان ریل در css/main.css منبع (عین moveTrains) */
    const lengths = [150, 50, 100, 220, 120, 90, 180, 260, 115, 115, 360, 170, 240, 320, 120, 190];
    for (let i = 0; i < 16; i++) {
      expect(core.RAILS[i].length).toBe(lengths[i]);
      expect(core.RAILS[i].turn).toBe(false);
    }
    for (let i = 16; i < 20; i++) {
      expect(core.RAILS[i].length).toBe(45);
      expect(core.RAILS[i].turn).toBe(true);
    }
  });

  test('بازتاب عینی نمودار کلیدها و حالت‌های آغازین از منبع', () => {
    /* [nextId, firstNextId, firstNextType, direction, state] — s3 رس‌ناپذیر هم عین منبع */
    const expected: Array<[number, number, number, number, number]> = [
      [2, 16, 2, 1, 0],
      [3, 11, 0, 0, 1],
      [8, 7, 0, 0, 1],
      [9, 10, 0, 0, 1],
      [14, 12, 0, 0, 1],
      [15, 13, 0, 0, 1]
    ];
    expect(core.SWITCHES).toHaveLength(6);
    for (let i = 0; i < 6; i++) {
      const sw = core.SWITCHES[i];
      expect([sw.nextId, sw.firstNextId, sw.firstNextType, sw.direction, sw.state]).toEqual(expected[i]);
      expect(sw.nextType).toBe(0); /* پیش‌فرض سازنده Switch در منبع */
    }
  });

  test('وفاداری به منبع: جریان ۵۰ قطاره و هر هفت ایستگاه ترسیم می‌شوند — بدون پالایش بالینی kindها', () => {
    expect(core.UPSTREAM_CONFIG.TOTAL_TRAINS).toBe(50);
    expect(core.UPSTREAM_CONFIG.KIND_COUNT).toBe(7);
    expect(core.UPSTREAM_CONFIG.SCORE_PER_CORRECT).toBe(100);
    expect(core.UPSTREAM_CONFIG.TICK_BASE_MS).toBe(30);
    expect(core.UPSTREAM_CONFIG.SPAWN_BASE_MS).toBe(10000);
    /* هر هفت kind ایستگاه هم‌رنگ ترسیم‌شده دارند — عین index.html منبع (station1 تا station7) */
    expect(core.LAYOUT.stations).toHaveLength(7);
    for (const st of core.LAYOUT.stations) {
      expect(st.drawn).toBe(true);
    }
  });

  test('قطعیت RNG: بذر یکسان توالی kind هر ۵۰ قطار را یکسان می‌دهد و بذر دیگر تفاوت می‌کند', () => {
    const a = core.buildKindQueue(42);
    const b = core.buildKindQueue(42);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(core.buildKindQueue(43)).not.toEqual(a);

    expect(a).toHaveLength(50);
    for (const kind of a) {
      expect(kind).toBeGreaterThanOrEqual(1);
      expect(kind).toBeLessThanOrEqual(7);
    }
    /* پین طلایی — عین فرمول منبع Math.floor(rng * 7) + 1 روی بذر ۴۲ */
    expect(a.slice(0, 8)).toEqual([2, 7, 4, 5, 2, 1, 2, 6]);
    expect(core.buildKindQueue('GOLD').slice(0, 12)).toEqual([1, 7, 2, 4, 1, 2, 1, 4, 7, 5, 4, 3]);
  });

  test('موج ۱.۲۸.۱۳ — زمان‌بندی عین منبع: تیک ۳۰÷دشواری، تأخیر تولید ۱۰۰۰۰÷دشواری و تقویم تیک مستقل از دشواری؛ سقف دشواری ۵', () => {
    /* عین setDifficulty.js: speed = ۳۰ ÷ دشواری؛ موج ۱.۲۸.۱۳ دشواری ۴ و ۵ تازه‌اند */
    expect(core.tickMsFor(1)).toBe(30);
    expect(core.tickMsFor(2)).toBe(15);
    expect(core.tickMsFor(3)).toBe(10);
    expect(core.tickMsFor(4)).toBe(7.5);
    expect(core.tickMsFor(5)).toBe(6);
    expect(core.clampDifficulty(0)).toBe(1);
    expect(core.clampDifficulty(9)).toBe(5);
    /* عین GameInitializer.js: «(۱۰۰۰۰ ÷ (۳۰ ÷ speed)) × j» = (۱۰۰۰۰ ÷ دشواری) × j میلی‌ثانیه */
    expect(core.spawnDelayMs(1, 0)).toBe(0);
    expect(core.spawnDelayMs(1, 1)).toBe(10000);
    expect(core.spawnDelayMs(1, 2)).toBe(20000);
    expect(core.spawnDelayMs(2, 1)).toBe(5000);
    expect(core.spawnDelayMs(3, 1)).toBeCloseTo(3333.333, 2);
    expect(core.spawnDelayMs(4, 1)).toBe(2500);
    expect(core.spawnDelayMs(5, 1)).toBe(2000);
    /* بر حسب تیک دشواری حذف می‌شود: ۳۳۳٫۳۳ × j — همه سرعت‌ها یک تقویم دارند */
    expect([0, 1, 2, 3, 4].map(core.spawnTickOf)).toEqual([0, 333, 667, 1000, 1333]);
  });

  test('مسیرآزمایی هر kind رس‌ناپذیر به ایستگاه‌های دیگر kindها — درست، ۱۰۰ امتیاز برای هر قطار', () => {
    /* برنامه تعویض کلیدها (اندیس کلیدها) از حالت آغازین منبع، با شرح مسیر هر kind:

       kind 1 (بدون هیچ تعویضی): r0 پایین، s0 با state ۰ مورب، r2 راست، پیچ r17 راست،
         r5 بالا، پیچ r18 بالا، r6 راست، s2 با state ۱ مورب، r8 پایین، ایستگاه railId 0
         یعنی kind 1. مسیر پیش‌فرض منبع خودش kind 1 را می‌رساند.
       kind 4 (کلیدهای ۰ و ۱): s0 تعویض می‌شود تا به پیچ r16 و سپس r1 برود؛ s1 تعویض
         می‌شود تا به r11 برود؛ s4 با state ۱ پیش‌فرض به r14 می‌رود و ایستگاه railId 3
         یعنی kind 4.
       kind 5 (کلیدهای ۰، ۱ و ۴): ادامه مسیر kind 4؛ s4 تعویض می‌شود تا به r12 و s5
         برود؛ s5 با state ۱ پیش‌فرض به r15 می‌رود و ایستگاه railId 4 یعنی kind 5.
       kind 6 (کلیدهای ۰، ۱، ۴ و ۵): ادامه مسیر kind 5؛ s5 تعویض می‌شود تا به r13
         برود و ایستگاه railId 5 یعنی kind 6.
       kind 7 (فقط کلید ۰): s0 تعویض می‌شود؛ s1 با state ۱ پیش‌فرض به r3 و پیچ r19 و r4
         می‌رود و ایستگاه railId 6 یعنی kind 7. */
    const programs: Array<{ kind: number; toggles: number[] }> = [
      { kind: 1, toggles: [] },
      { kind: 4, toggles: [0, 1] },
      { kind: 5, toggles: [0, 1, 4] },
      { kind: 6, toggles: [0, 1, 4, 5] },
      { kind: 7, toggles: [0] }
    ];
    for (const program of programs) {
      const result = runDeliveryProgram(program.kind, program.toggles, 'ROUTE-' + program.kind);
      expect(result.session.done).toBe(true);
      expect(result.session.correct).toBe(50);
      expect(result.session.wrong).toBe(0);
      expect(result.session.score).toBe(5000);
      expect(result.session.resolved).toBe(50);
      for (const train of result.session.trains) {
        expect(train.state).toBe('done');
        expect(train.correct).toBe(true);
      }
      /* پس از حل‌شدن، تیک‌های اضافه هیچ چیز را دوبرابر نمی‌کنند */
      for (let i = 0; i < 60; i++) {
        core.tick(result.session);
      }
      expect(result.session.resolved).toBe(50);
      expect(result.session.score).toBe(5000);
    }
  });

  test('مسیر اشتباه: قطار kind 1 با تعویض s2 به ایستگاه kind 2 می‌رسد؛ خطا ثبت و امتیاز بی‌تغییر', () => {
    /* s2 تعویض می‌شود تا به r7 و سپس s3 برود؛ s3 با state ۱ پیش‌فرض به r9 و ایستگاه
       railId 1 یعنی kind 2 می‌رود. قطار kind 1 هم‌خوان نیست: خطا، بدون امتیاز. */
    const result = runDeliveryProgram(1, [2], 'WRONG-ROUTE');
    expect(result.session.done).toBe(true);
    expect(result.session.wrong).toBe(50);
    expect(result.session.correct).toBe(0);
    expect(result.session.score).toBe(0);
    expect(result.session.resolved).toBe(50);
    expect(result.session.trains[0].correct).toBe(false);
  });

  test('kindهای ۲ و ۳ عین منبع «شورِ بی‌ایستگاه»ند: حل می‌شوند اما هرگز درست نمره نمی‌گیرند', () => {
    /* در گراف منبع ایستگاه kind ۲ و ۳ تنها از کلید s3 می‌آیند و s3 از هیچ رال
       رسیدنی نیست؛ پس قطار این دو رنگ در بهترین حالت به ایستگاهی ناهم‌رنگ می‌رسد.
       مسیر پیش‌فرض همه را به ایستگاه kind 1 می‌برد: خطا، بدون امتیاز، اما حل‌شده. */
    for (const deadKind of [2, 3]) {
      const result = runDeliveryProgram(deadKind, [], 'DEAD-' + deadKind);
      expect(result.session.done).toBe(true);
      expect(result.session.resolved).toBe(50);
      expect(result.session.correct).toBe(0);
      expect(result.session.score).toBe(0);
      for (const train of result.session.trains) {
        expect(train.correct).toBe(false);
      }
    }
  });

  test('قفل کلید: هنگام حضور قطار لمس بی‌اثر است و پس از خروج قطار دوباره کار می‌کند', () => {
    const session = core.createSession({ seed: 'LOCK' });
    core.spawnTrain(session, 1);
    /* ۱۵۰ تیک روی r0 و تیک ۱۵۱م ورود به کلید ۰ است */
    for (let i = 0; i < 151; i++) {
      core.tick(session);
    }
    expect(session.trains[0].railType).toBe(1);
    expect(session.switches[0].locked).toBe(true);
    expect(core.toggleSwitch(session, 0)).toBe(false);
    expect(session.switches[0].nextId).toBe(2);
    expect(session.switches[0].firstNextId).toBe(16);
    expect(session.switches[0].state).toBe(0);
    /* ورود به کلید در تیک ۱۵۱م و خروج در تیک ۱۹۷م: ۱۵۰ تیک r0، سپس تیک گذار،
       سپس ۴۵ تیک مورب، سپس تیک گذارِ خروج */
    for (let i = 0; i < 46; i++) {
      core.tick(session);
    }
    expect(session.trains[0].railType).toBe(0);
    expect(session.trains[0].railId).toBe(2);
    expect(session.switches[0].locked).toBe(false);
    expect(core.toggleSwitch(session, 0)).toBe(true);
    expect(session.switches[0].nextId).toBe(16);
    expect(session.switches[0].firstNextId).toBe(2);
    expect(session.switches[0].state).toBe(1);
  });

  test('تولید زمان‌بندی‌شده: قطارها در تیک‌های ۳۳۳٫۳۳×j بیرون می‌آیند و توالی kind از بذر است', () => {
    const session = core.createSession({ seed: 'SCHED', difficulty: 3 });
    expect(session.tickMs).toBe(10);
    expect(session.spawned).toBe(0);
    /* تا پیش از تیک ۳۳۳ هیچ قطار دومي نیست */
    for (let i = 0; i < 332; i++) {
      core.tick(session);
    }
    expect(session.spawned).toBe(1);
    core.tick(session);
    expect(session.spawned).toBe(2);
    /* ادامه بازی تا پایان طبیعی — عین منبع بدون «دور بعد» */
    let guard = 0;
    while (!core.isSessionOver(session) && guard < 18000) {
      core.tick(session);
      guard += 1;
    }
    expect(core.isSessionOver(session)).toBe(true);
    expect(session.spawned).toBe(50);
    expect(session.resolved).toBe(50);
    const queue = core.buildKindQueue('SCHED');
    expect(session.trains.map((t) => t.kind)).toEqual(queue);
    expect(session.score).toBe(session.correct * core.UPSTREAM_CONFIG.SCORE_PER_CORRECT);
    expect(session.correct + session.wrong).toBe(50);
    expect(guard).toBeLessThan(18000);
  });

  test('پایان طبیعی نشست کامل در دشواری‌های سه‌گانه — هر سه یک جمع‌بندی معتبر می‌دهند', () => {
    for (const difficulty of [1, 2, 3]) {
      const session = core.createSession({ seed: 'FULL-' + difficulty, difficulty });
      let guard = 0;
      while (!core.isSessionOver(session) && guard < 17500) {
        core.tick(session);
        guard += 1;
      }
      expect(core.isSessionOver(session)).toBe(true);
      expect(session.resolved).toBe(50);
      expect(session.correct + session.wrong).toBe(50);
      expect(session.score).toBe(session.correct * 100);
      /* کل بازی آسان حدود ۱۶٬۷۰۰ تیک ۳۰ms و سخت همان تعداد تیک ۱۰ms است */
      expect(session.tickCount).toBeGreaterThan(16000);
      expect(session.tickCount).toBeLessThan(17500);
    }
  });
});

describe('بارنامه نتیجه', () => {
  test('شکل و کلیدهای بارنامه دقیقاً هم‌الگوی pinball با سنجه‌های tt_* است', () => {
    const payload = core.buildPayload({ correct: 30, wrong: 20, score: 3000, levelIndex: 3, ageYears: 8 });
    expect(Object.keys(payload).sort()).toEqual(
      ['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']
    );
    expect(Object.keys(payload.metrics).sort()).toEqual(
      ['tt_accuracy', 'tt_correct', 'tt_score', 'tt_trains', 'tt_wrong']
    );
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('train-of-thoughts-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.level_index).toBe(3);
    expect(payload.score_raw).toBe(3000);
    expect(payload.age_years).toBe(8);
    expect(payload.metrics.tt_correct).toBe(30);
    expect(payload.metrics.tt_wrong).toBe(20);
    expect(payload.metrics.tt_trains).toBe(50);
    expect(payload.metrics.tt_accuracy).toBe(0.6); /* گردشده تا ۴ رقم اعشار */
    expect(payload.metrics.tt_score).toBe(3000);
  });

  test('دقت تا چهار رقم اعشار گرد می‌شود و همه مقادیر بیرون دامنه clamp می‌شوند', () => {
    const payload = core.buildPayload({ correct: 1, wrong: 2, score: 99999999, levelIndex: 99, ageYears: 99 });
    expect(payload.metrics.tt_accuracy).toBe(0.3333);
    expect(payload.metrics.tt_trains).toBe(3);
    expect(payload.metrics.tt_score).toBe(100000);
    expect(payload.score_raw).toBe(100000);
    expect(payload.level_index).toBe(16);
    expect(payload.age_years).toBe(15);

    const big = core.buildPayload({ correct: 99, wrong: 99, score: 100000, levelIndex: 5, ageYears: 7 });
    expect(big.metrics.tt_correct).toBe(50);
    expect(big.metrics.tt_wrong).toBe(50);
    expect(big.metrics.tt_trains).toBe(50);
    expect(big.metrics.tt_accuracy).toBe(1);

    const empty = core.buildPayload({});
    expect(empty.metrics.tt_correct).toBe(0);
    expect(empty.metrics.tt_wrong).toBe(0);
    expect(empty.metrics.tt_trains).toBe(1);
    expect(empty.metrics.tt_accuracy).toBe(0);
    expect(empty.level_index).toBe(1);
    expect(empty.age_years).toBeNull();
  });
});

describe('بارنامه نتیجه و اسکما — سیم‌کشی جلسه', () => {
  const baseInput = { correct: 30, wrong: 20, score: 3000, levelIndex: 3, ageYears: 8 };

  test('بارنامه کامل با اسکما می‌پذیرد و کلیدهای بیگانه حذف می‌شوند — فقط tt_* می‌ماند', () => {
    const payload = { ...core.buildPayload(baseInput), duration_ms: 300000 };
    expect(payload.game_slug).toBe('train-of-thoughts-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.schema_version).toBe(1);
    const parsed = ArcadeResultReportSchema.parse(payload);
    expect(Object.keys(parsed.metrics).sort()).toEqual(
      [...TrainOfThoughtsCompletedMetricKeys].sort()
    );
    expect(parsed.metrics.tt_correct).toBe(30);
    expect(parsed.metrics.tt_trains).toBe(50);
    expect(parsed.metrics.tt_score).toBe(3000);
  });

  test('سقف سنجه‌های اسکما با جریان ۵۰ قطاره منبع هم‌پوشان است', () => {
    const full = {
      ...core.buildPayload({ correct: 50, wrong: 0, score: 5000, levelIndex: 1, ageYears: 7 }),
      duration_ms: 300000
    };
    expect(() => ArcadeResultReportSchema.parse(full)).not.toThrow();
    const half = {
      ...core.buildPayload({ correct: 25, wrong: 25, score: 2500, levelIndex: 2, ageYears: 9 }),
      duration_ms: 300000
    };
    const parsed = ArcadeResultReportSchema.parse(half);
    expect(parsed.metrics.tt_correct).toBe(25);
    expect(parsed.metrics.tt_trains).toBe(50);
  });

  test('امتیاز خام بالای سقف ۱۰۰٬۰۰۰ و دور بیرون ۱ تا ۱۶ رد می‌شود', () => {
    /* سقف بازی با clamp به ۱۰۰٬۰۰۰ می‌نشیند؛ گارد اسکما برای بارنامه دست‌ساز/سرویس کهنه است */
    expect(core.buildPayload({ ...baseInput, score: 100001 }).score_raw).toBe(100000);
    expect(core.buildPayload({ ...baseInput, levelIndex: 99 }).level_index).toBe(16);
    const raw = { ...core.buildPayload(baseInput), duration_ms: 300000, score_raw: 100001 };
    expect(() => ArcadeResultReportSchema.parse(raw)).toThrow();
    const rawLevel = { ...core.buildPayload(baseInput), duration_ms: 300000, level_index: 17 };
    expect(() => ArcadeResultReportSchema.parse(rawLevel)).toThrow();
  });

  test('پایان موفق بدون سنجه اجباری رد می‌شود؛ ناتمام بدون سنجه می‌پذیرد', () => {
    const payload = core.buildPayload(baseInput);
    const incomplete = { ...payload, duration_ms: 300000, metrics: { tt_correct: 30 } };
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
});

describe('جاروب بذرها — معناشناسی عین منبع برای هر هفت kind', () => {
  test('۳۰۰ بذر: kindهای رس‌نا درست می‌رسند و kindهای بی‌ایستگاه منبع همیشه خطا می‌گیرند', () => {
    /* برنامه مسیریابی هر kind رس‌نا؛ kindهای ۲ و ۳ در منبع ایستگاه هم‌رنگ ندارند
       و مسیر پیش‌فرض آن‌ها را به ایستگاه kind 1 می‌برد — حل‌شده اما نادرست. */
    const programs: Record<number, number[]> = {
      1: [],
      2: [],
      3: [],
      4: [0, 1],
      5: [0, 1, 4],
      6: [0, 1, 4, 5],
      7: [0]
    };
    const deliverable = new Set([1, 4, 5, 6, 7]);
    for (let s = 0; s < 300; s++) {
      const seed = 'SWEEP-' + s;
      const queue = core.buildKindQueue(seed);
      const kind = queue[0];
      const session = core.createSession({ seed });
      for (let i = 0; i < core.UPSTREAM_CONFIG.TOTAL_TRAINS; i++) {
        core.spawnTrain(session, kind);
      }
      for (const index of programs[kind]) {
        core.toggleSwitch(session, index);
      }
      let guard = 0;
      while (!core.isSessionOver(session) && guard < 4000) {
        core.tick(session);
        guard += 1;
      }
      expect(session.done).toBe(true);
      expect(session.resolved).toBe(50);
      if (deliverable.has(kind)) {
        expect(session.correct).toBe(50);
        expect(session.score).toBe(5000);
      } else {
        expect(session.correct).toBe(0);
        expect(session.score).toBe(0);
      }
      expect(guard).toBeLessThan(4000);
      /* جای قطار روی صحنه همیشه داخل قاب می‌ماند */
      const pos = core.trainPosition(session.trains[0]);
      expect(pos.x).toBeGreaterThanOrEqual(0);
      expect(pos.x).toBeLessThanOrEqual(core.LAYOUT.width);
      expect(pos.y).toBeGreaterThanOrEqual(0);
      expect(pos.y).toBeLessThanOrEqual(core.LAYOUT.height);
    }
  });
});

describe('سیم‌کشی صفحه و پل', () => {
  test('اسلاگ در whitelist جلسه دقیقاً یک‌بار است و عنوان فارسی تعاملی دارد', () => {
    const rows = SESSION_ARCADE_GAMES.filter((g) => g.slug === 'train-of-thoughts-fa');
    expect(rows).toHaveLength(1);
    expect(rows[0].titleFa).toBe('قطار افکار: مسیرگردان');
  });

  test('صفحه استاتیک بازی حاضر است و پل، پوسته و تمام‌صفحه سیم است', () => {
    expect(existsSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/index.html'))).toBe(true);
    expect(existsSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/LICENSE.txt'))).toBe(true);
    expect(pageHtml).toContain('/assets/arcade/bridge/arcade-bridge.js');
    expect(pageHtml).toContain('/assets/arcade/sd-shell.css');
    expect(pageHtml).toContain('fullscreen-start.js');
    expect(pageHtml).toContain('lang="fa" dir="rtl"');
    expect(pageHtml).toContain('قطار افکار: مسیرگردان — مرکز جامع سنجش');
    /* منوهای عین منبع: سه سرعت، دو طرح قطار، شروع و دوباره — و هیچ «دور بعد» نیست */
    expect(pageHtml).toContain('tr-diff-group');
    expect(pageHtml).toContain('tr-char-group');
    expect(pageHtml).toContain('دوباره');
    expect(pageHtml).not.toContain('دور بعد');
    expect(pageHtml).not.toContain('status-round');
  });

  test('لایه نمایش: begin و report از پل زده می‌شود و اموجی در متن کودک نیست', () => {
    expect(appJs).toContain('ArcadeBridge.begin()');
    expect(appJs).toContain('ArcadeBridge.report(report)');
    expect(appJs).toContain('C.buildPayload(');
    expect(coreJs).toContain("game_slug: 'train-of-thoughts-fa'");
    expect(appJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(pageHtml).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(coreJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  test('هسته رابط ماژول دارد و در نبود window امن است', () => {
    const box: { module: { exports: unknown } } = { module: { exports: {} } };
    expect(() => new Function('module', 'window', coreJs)(box.module, undefined)).not.toThrow();
    expect(Object.keys(box.module.exports as object).length).toBeGreaterThan(15);
  });

  test('گیت صفت hidden برنده — شیوه‌نامه بازی محافظ [hidden] دارد', () => {
    const css = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/style/train.css'), 'utf8');
    expect(css).toMatch(/\[hidden\]\s*\{[^}]*display:\s*none\s*!important/);
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان قطار افکار (startDifficultyOf)', () => {
  const pickOf = (core as TrainCoreApi & { startDifficultyOf: (age: number | null | undefined) => number }).startDifficultyOf;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(pickOf(null)).toBe(1);
    expect(pickOf(undefined)).toBe(1);
    expect(pickOf(4)).toBe(1);
    expect(pickOf(6)).toBe(1);
    expect(pickOf(7)).toBe(2);
    expect(pickOf(8)).toBe(2);
    expect(pickOf(9)).toBe(2);
    expect(pickOf(10)).toBe(3);
    expect(pickOf(15)).toBe(3);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — سقف نشست و حرکت روون ----------
   حکم: «تایم کلی بازی باید کوتاه تر باشه… تایم بازی نباید بی‌نهایت نباشد» + «قطار روون حرکت نمیکند».
   سقف پنج دقیقه در لایهٔ نمایش است (UPSTREAM_CONFIG هسته عین منبع می‌ماند)؛ رندر بین‌تیکی با rAF
   درون‌یابی می‌شود و trainPosition با آرگومان کسری فقط در میانهٔ قطعه اثر دارد. */
describe('موج بازخورد خانم زمان‌زاری — قطار افکار', () => {
  test('سقف پنج‌دقیقه‌ای نشست و حلقهٔ درون‌یابی در لایه نمایش پین است', () => {
    expect(appJs).toContain('MAX_SESSION_MS = 300000');
    expect(appJs).toContain('session.done = true;');
    expect(appJs).toContain('function smoothFrac(');
    expect(appJs).toContain('requestAnimationFrame');
  });
  test('trainPosition با کسر ۰..۱ درون‌یابی می‌کند و در گذر قطعه بی‌اثر است', () => {
    const s = core.createSession({ seed: 20240, difficulty: 2 });
    for (let i = 0; i < 80; i++) { core.tick(s); }
    const tr = s.trains.find((t: { state: string }) => t.state === 'run');
    expect(tr).toBeTruthy();
    if (!tr) { throw new Error('قطار روان پیدا نشد'); }
    const a = core.trainPosition(tr);
    const b = core.trainPosition(tr, 0.5);
    const moved = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThanOrEqual(1.0001);
    const a2 = core.trainPosition(tr);
    expect(a2.x).toBe(a.x);
    expect(a2.y).toBe(a.y);
  });
});

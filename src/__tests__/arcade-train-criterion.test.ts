import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema, TrainOfThoughtsCompletedMetricKeys } from '../domain/games/arcade-schema';
import { SESSION_ARCADE_GAMES } from '../domain/games/types';

/* آزمون معیار «قطار افکار» — پورت بالینی Train of Thoughts
   الگو همان arcade-pinball-criterion.test.ts است: هسته با مسیر نسبی خوانده و در
   محیط Node اجرا می‌شود. بلوک «بارنامه و اسکما — سیم‌کشی فاز B» همان سیم‌کشی
   اسکما/whitelist جلسه است که در فاز B افزوده شد. */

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
type CoreRound = {
  index: number;
  trainsTotal: number;
  spawnIntervalMs: number;
  kindQueue: number[];
  trains: CoreTrain[];
  spawned: number;
  resolved: number;
  correct: number;
  wrong: number;
  score: number;
  over: boolean;
  switches: CoreSwitch[];
};
type CoreSession = {
  seed: string | number;
  kindPlan: number[][];
  roundIndex: number;
  rounds: Array<{ index: number; correct: number; wrong: number; score: number; trains: number }>;
  currentRound: CoreRound | null;
  done: boolean;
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
  CLINICAL_CONFIG: {
    SESSION_ROUNDS: number;
    BASE_TRAINS: number;
    TICK_MS: number;
    SPAWN_BASE_MS: number;
    SPAWN_STEP_MS: number;
    SPAWN_MIN_MS: number;
    SCORE_PER_CORRECT: number;
  };
  DELIVERABLE_KINDS: number[];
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
  trainsForRound: (roundIndex: number) => number;
  spawnIntervalForRound: (roundIndex: number) => number;
  createSession: (options: { seed?: string | number } | undefined) => CoreSession;
  beginRound: (session: CoreSession) => CoreRound;
  spawnTrain: (round: CoreRound, kind: number) => CoreTrain;
  tick: (round: CoreRound) => void;
  toggleSwitch: (round: CoreRound, index: number) => boolean;
  isRoundOver: (round: CoreRound) => boolean;
  advanceRound: (session: CoreSession) => CoreRound | null;
  sessionTotals: (session: CoreSession) => { correct: number; wrong: number; score: number; trains: number };
  trainPosition: (train: CoreTrain) => { x: number; y: number; dir: number };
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

/* اجرای یک برنامهٔ مسیریابی: همهٔ تعویض کلیدها پیش از حرکت قطارها (t=0) زده می‌شود؛
   در آن لحظه هیچ قطاری روی کلید نیست و همهٔ کلیدها آزادند. با شمار قطار دلخواه —
   همهٔ قطارهای هم‌زمان همان مسیر مشترک را می‌روند. */
function runDeliveryProgram(kind: number, toggles: number[], seed: string | number, count = 1) {
  const session = core.createSession({ seed });
  const round = core.beginRound(session);
  for (const index of toggles) {
    expect(core.toggleSwitch(round, index)).toBe(true);
  }
  const trains: CoreTrain[] = [];
  for (let i = 0; i < count; i++) {
    trains.push(core.spawnTrain(round, kind));
  }
  let guard = 0;
  while (trains.some((t) => t.state !== 'done') && guard < 4000) {
    core.tick(round);
    guard += 1;
  }
  return { session, round, trains, guard };
}

describe('قطار افکار — هستهٔ خالص (پورت Train of Thoughts)', () => {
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
      expect(sw.nextType).toBe(0); /* پیش‌فرض سازندهٔ Switch در منبع */
    }
  });

  test('اصلاح بالینی: تنها kindهای قابل‌تحویل ساخته می‌شوند و ایستگاه‌های kind ۲ و ۳ ترسیم نمی‌شوند', () => {
    expect(core.DELIVERABLE_KINDS).toEqual([1, 4, 5, 6, 7]);
    /* هر kind دقیقاً یک ایستگاه هم‌رنگ دارد؛ kind ایستگاه = railId + 1 */
    for (const kind of core.DELIVERABLE_KINDS) {
      const station = core.LAYOUT.stations.find((st) => st.kind === kind);
      expect(station).toBeDefined();
      expect(station && station.drawn).toBe(true);
    }
    for (const st of core.LAYOUT.stations) {
      if (st.kind === 2 || st.kind === 3) {
        expect(st.drawn).toBe(false);
      } else {
        expect(st.drawn).toBe(true);
      }
    }
  });

  test('قطعیت RNG: بذر یکسان توالی kind هر چهار دور را یکسان می‌دهد و بذر دیگر تفاوت می‌کند', () => {
    const a = core.createSession({ seed: 42 });
    const b = core.createSession({ seed: 42 });
    expect(JSON.stringify(a.kindPlan)).toBe(JSON.stringify(b.kindPlan));

    const other = core.createSession({ seed: 43 });
    expect(JSON.stringify(other.kindPlan)).not.toBe(JSON.stringify(a.kindPlan));

    /* شکل نردبان: طول هر دور ۵، ۶، ۷، ۸ و همهٔ kindها از فهرست قابل‌تحویل */
    expect(a.kindPlan.map((kinds) => kinds.length)).toEqual([5, 6, 7, 8]);
    for (const kinds of a.kindPlan) {
      for (const kind of kinds) {
        expect(core.DELIVERABLE_KINDS).toContain(kind);
      }
    }
  });

  test('مسیرآزمایی هر kind به ایستگاه هم‌رنگ خودش — درست، ۱۰۰ امتیاز، حل‌شدن تنها یک‌بار', () => {
    /* برنامهٔ تعویض کلیدها (اندیس کلیدها) از حالت آغازین منبع، با شرح مسیر هر kind:

       kind 1 (بدون هیچ تعویضی): r0 پایین، s0 با state ۰ مورب، r2 راست، پیچ r17 راست،
         r5 بالا، پیچ r18 بالا، r6 راست، s2 با state ۱ مورب، r8 پایین، ایستگاه railId 0
         یعنی kind 1. مسیر پیش‌فرض منبع خودش kind 1 را می‌رساند.
       kind 4 (کلیدهای ۰ و ۱): s0 تعویض می‌شود تا به پیچ r16 و سپس r1 برود؛ s1 تعویض
         می‌شود تا به r11 برود؛ s4 با state ۱ پیش‌فرض به r14 می‌رود و ایستگاه railId 3
         یعنی kind 4.
       kind 5 (کلیدهای ۰، ۱ و ۴): ادامهٔ مسیر kind 4؛ s4 تعویض می‌شود تا به r12 و s5
         برود؛ s5 با state ۱ پیش‌فرض به r15 می‌رود و ایستگاه railId 4 یعنی kind 5.
       kind 6 (کلیدهای ۰، ۱، ۴ و ۵): ادامهٔ مسیر kind 5؛ s5 تعویض می‌شود تا به r13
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
      /* دور کامل با همهٔ قطارهای هم‌kind؛ همه یک مسیر را می‌روند و دور تمام می‌شود */
      const result = runDeliveryProgram(program.kind, program.toggles, 'ROUTE-' + program.kind, 5);
      for (const train of result.trains) {
        expect(train.state).toBe('done');
        expect(train.correct).toBe(true);
      }
      expect(result.round.correct).toBe(5);
      expect(result.round.wrong).toBe(0);
      expect(result.round.score).toBe(500);
      expect(result.round.resolved).toBe(5);
      expect(result.round.over).toBe(true);
      expect(core.isRoundOver(result.round)).toBe(true);
      /* پس از حل‌شدن، تیک‌های اضافه هیچ چیز را دوبرابر نمی‌کنند */
      for (let i = 0; i < 60; i++) {
        core.tick(result.round);
      }
      expect(result.round.resolved).toBe(5);
      expect(result.round.score).toBe(500);
    }
  });

  test('مسیر اشتباه: قطار kind 1 با تعویض s2 به ایستگاه kind 2 می‌رسد؛ خطا ثبت و امتیاز بی‌تغییر', () => {
    /* s2 تعویض می‌شود تا به r7 و سپس s3 برود؛ s3 با state ۱ پیش‌فرض به r9 و ایستگاه
       railId 1 یعنی kind 2 می‌رود. قطار kind 1 هم‌خوان نیست: خطا، بدون امتیاز. */
    const result = runDeliveryProgram(1, [2], 'WRONG-ROUTE');
    expect(result.trains[0].state).toBe('done');
    expect(result.trains[0].correct).toBe(false);
    expect(result.round.wrong).toBe(1);
    expect(result.round.correct).toBe(0);
    expect(result.round.score).toBe(0);
    expect(result.round.resolved).toBe(1);
    /* دور با تنها یکی از پنج قطار حل‌شده هنوز تمام نشده است */
    expect(result.round.over).toBe(false);
    expect(core.isRoundOver(result.round)).toBe(false);
  });

  test('قفل کلید: هنگام حضور قطار لمس بی‌اثر است و پس از خروج قطار دوباره کار می‌کند', () => {
    const session = core.createSession({ seed: 'LOCK' });
    const round = core.beginRound(session);
    core.spawnTrain(round, 1);
    /* ۱۵۰ تیک روی r0 و تیک ۱۵۱م ورود به کلید ۰ است */
    for (let i = 0; i < 151; i++) {
      core.tick(round);
    }
    expect(round.trains[0].railType).toBe(1);
    expect(round.switches[0].locked).toBe(true);
    expect(core.toggleSwitch(round, 0)).toBe(false);
    expect(round.switches[0].nextId).toBe(2);
    expect(round.switches[0].firstNextId).toBe(16);
    expect(round.switches[0].state).toBe(0);
    /* ورود به کلید در تیک ۱۵۱م و خروج در تیک ۱۹۷م: ۱۵۰ تیک r0، سپس تیک گذار،
       سپس ۴۵ تیک مورب، سپس تیک گذارِ خروج */
    for (let i = 0; i < 46; i++) {
      core.tick(round);
    }
    expect(round.trains[0].railType).toBe(0);
    expect(round.trains[0].railId).toBe(2);
    expect(round.switches[0].locked).toBe(false);
    expect(core.toggleSwitch(round, 0)).toBe(true);
    expect(round.switches[0].nextId).toBe(16);
    expect(round.switches[0].firstNextId).toBe(2);
    expect(round.switches[0].state).toBe(1);
  });

  test('نردبان خودپایه: ۵ تا ۸ قطار، فاصلهٔ تولید ۹۰۰۰ تا ۶۹۰۰ و پایان نشست فقط پس از دور ۴', () => {
    expect(core.CLINICAL_CONFIG.SESSION_ROUNDS).toBe(4);
    expect(core.CLINICAL_CONFIG.TICK_MS).toBe(30);
    expect(core.trainsForRound(1)).toBe(5);
    expect(core.trainsForRound(2)).toBe(6);
    expect(core.trainsForRound(3)).toBe(7);
    expect(core.trainsForRound(4)).toBe(8);
    expect(core.spawnIntervalForRound(1)).toBe(9000);
    expect(core.spawnIntervalForRound(2)).toBe(8300);
    expect(core.spawnIntervalForRound(3)).toBe(7600);
    expect(core.spawnIntervalForRound(4)).toBe(6900);
    /* کف خودپایه: هیچ دورِ فرضی تنگ‌تر از ۴۵۰۰ نمی‌شود */
    expect(core.spawnIntervalForRound(9)).toBe(4500);

    const session = core.createSession({ seed: 'LADDER' });
    let round: CoreRound | null = core.beginRound(session);
    expect(round && round.index).toBe(1);
    expect(session.done).toBe(false);
    for (let r = 2; r <= 4; r++) {
      round = core.advanceRound(session);
      expect(round).not.toBeNull();
      expect(round && round.index).toBe(r);
      expect(session.done).toBe(false);
    }
    expect(core.advanceRound(session)).toBeNull();
    expect(session.done).toBe(true);
    expect(session.rounds).toHaveLength(4);
  });
});

describe('بارنامهٔ نتیجه', () => {
  test('شکل و کلیدهای بارنامه دقیقاً هم‌الگوی pinball با سنجه‌های tt_* است', () => {
    const payload = core.buildPayload({ correct: 18, wrong: 8, score: 1800, levelIndex: 4, ageYears: 8 });
    expect(Object.keys(payload).sort()).toEqual(
      ['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']
    );
    expect(Object.keys(payload.metrics).sort()).toEqual(
      ['tt_accuracy', 'tt_correct', 'tt_score', 'tt_trains', 'tt_wrong']
    );
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('train-of-thoughts-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.level_index).toBe(4);
    expect(payload.score_raw).toBe(1800);
    expect(payload.age_years).toBe(8);
    expect(payload.metrics.tt_correct).toBe(18);
    expect(payload.metrics.tt_wrong).toBe(8);
    expect(payload.metrics.tt_trains).toBe(26);
    expect(payload.metrics.tt_accuracy).toBe(0.6923); /* گردشده تا ۴ رقم اعشار */
    expect(payload.metrics.tt_score).toBe(1800);
  });

  test('دقت تا چهار رقم اعشار گرد می‌شود و همهٔ مقادیر بیرون دامنه clamp می‌شوند', () => {
    const payload = core.buildPayload({ correct: 1, wrong: 2, score: 99999999, levelIndex: 99, ageYears: 99 });
    expect(payload.metrics.tt_accuracy).toBe(0.3333);
    expect(payload.metrics.tt_trains).toBe(3);
    expect(payload.metrics.tt_score).toBe(100000);
    expect(payload.score_raw).toBe(100000);
    expect(payload.level_index).toBe(16);
    expect(payload.age_years).toBe(15);

    const big = core.buildPayload({ correct: 99, wrong: 99, score: 100000, levelIndex: 5, ageYears: 7 });
    expect(big.metrics.tt_correct).toBe(40);
    expect(big.metrics.tt_wrong).toBe(40);
    expect(big.metrics.tt_trains).toBe(40);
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

describe('بارنامهٔ نتیجه و اسکما — سیم‌کشی فاز B', () => {
  const baseInput = { correct: 18, wrong: 8, score: 1800, levelIndex: 4, ageYears: 8 };

  test('بارنامهٔ کامل با اسکما می‌پذیرد و کلیدهای بیگانه حذف می‌شوند — فقط tt_* می‌ماند', () => {
    const payload = { ...core.buildPayload(baseInput), duration_ms: 300000 };
    expect(payload.game_slug).toBe('train-of-thoughts-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.schema_version).toBe(1);
    const parsed = ArcadeResultReportSchema.parse(payload);
    expect(Object.keys(parsed.metrics).sort()).toEqual(
      [...TrainOfThoughtsCompletedMetricKeys].sort()
    );
    expect(parsed.metrics.tt_correct).toBe(18);
    expect(parsed.metrics.tt_trains).toBe(26);
    expect(parsed.metrics.tt_score).toBe(1800);
  });

  test('امتیاز خام بالای سقف ۱۰۰٬۰۰۰ و دور بیرون ۱ تا ۱۶ رد می‌شود', () => {
    /* سقف بازی با clamp به ۱۰۰٬۰۰۰ می‌نشیند؛ گارد اسکما برای بارنامهٔ دست‌ساز/سرویس کهنه است */
    expect(core.buildPayload({ ...baseInput, score: 100001 }).score_raw).toBe(100000);
    expect(core.buildPayload({ ...baseInput, levelIndex: 99 }).level_index).toBe(16);
    const raw = { ...core.buildPayload(baseInput), duration_ms: 300000, score_raw: 100001 };
    expect(() => ArcadeResultReportSchema.parse(raw)).toThrow();
    const rawLevel = { ...core.buildPayload(baseInput), duration_ms: 300000, level_index: 17 };
    expect(() => ArcadeResultReportSchema.parse(rawLevel)).toThrow();
  });

  test('پایان موفق بدون سنجهٔ اجباری رد می‌شود؛ ناتمام بدون سنجه می‌پذیرد', () => {
    const payload = core.buildPayload(baseInput);
    const incomplete = { ...payload, duration_ms: 300000, metrics: { tt_correct: 18 } };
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

describe('جاروب بذرها — تحویل همیشه ممکن و حل‌شدن تنها یک‌بار', () => {
  test('۳۰۰ بذر: نخستین قطار هر بذر با برنامهٔ خود به ایستگاه هم‌رنگ می‌رسد و بدون خطا حل می‌شود', () => {
    /* همان برنامهٔ مسیریابی آزمون kindها؛ هر بذر توالی kind تازه‌ای می‌دهد اما
       نخستین kind هر دور اول همیشه از فهرست قابل‌تحویل است و برنامه‌اش هست */
    const programs: Record<number, number[]> = {
      1: [],
      4: [0, 1],
      5: [0, 1, 4],
      6: [0, 1, 4, 5],
      7: [0]
    };
    for (let s = 0; s < 300; s++) {
      const session = core.createSession({ seed: 'SWEEP-' + s });
      const round = core.beginRound(session);
      const kind = round.kindQueue[0];
      expect(core.DELIVERABLE_KINDS).toContain(kind);
      const result = runDeliveryProgram(kind, programs[kind], 'SWEEP-' + s);
      expect(result.trains[0].state).toBe('done');
      expect(result.trains[0].correct).toBe(true);
      expect(result.round.resolved).toBe(1);
      expect(result.round.correct).toBe(1);
      expect(result.round.wrong).toBe(0);
      expect(result.round.score).toBe(100);
      expect(result.guard).toBeLessThan(4000);
      /* جای قطار روی صحنه همیشه داخل قاب می‌ماند */
      const pos = core.trainPosition(result.trains[0]);
      expect(pos.x).toBeGreaterThanOrEqual(0);
      expect(pos.x).toBeLessThanOrEqual(core.LAYOUT.width);
      expect(pos.y).toBeGreaterThanOrEqual(0);
      expect(pos.y).toBeLessThanOrEqual(core.LAYOUT.height);
    }
  });
});

describe('سیم‌کشی صفحه و پل', () => {
  test('اسلاگ در whitelist جلسه دقیقاً یک‌بار است و عنوان فارسی دارد', () => {
    const rows = SESSION_ARCADE_GAMES.filter((g) => g.slug === 'train-of-thoughts-fa');
    expect(rows).toHaveLength(1);
    expect(rows[0].titleFa).toBe('قطار افکار');
  });

  test('صفحهٔ استاتیک بازی حاضر است و پل، پوسته و تمام‌صفحه سیم است', () => {
    expect(existsSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/index.html'))).toBe(true);
    expect(existsSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/LICENSE.txt'))).toBe(true);
    expect(pageHtml).toContain('/assets/arcade/bridge/arcade-bridge.js');
    expect(pageHtml).toContain('/assets/arcade/sd-shell.css');
    expect(pageHtml).toContain('fullscreen-start.js');
    expect(pageHtml).toContain('lang="fa" dir="rtl"');
    expect(pageHtml).toContain('قطار افکار — مرکز جامع سنجش');
    expect(pageHtml).toContain('دور بعد');
    expect(pageHtml).toContain('دوباره');
  });

  test('لایهٔ نمایش: begin و report از پل زده می‌شود و اموجی در متن کودک نیست', () => {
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
    expect(Object.keys(box.module.exports as object).length).toBeGreaterThan(10);
  });

  test('گیت صفت hidden برنده — شیوه‌نامهٔ بازی محافظ [hidden] دارد (درس «دور بعد» رؤیت‌پذیر)', () => {
    const css = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/style/train.css'), 'utf8');
    expect(css).toMatch(/\[hidden\]\s*\{[^}]*display:\s*none\s*!important/);
  });
});

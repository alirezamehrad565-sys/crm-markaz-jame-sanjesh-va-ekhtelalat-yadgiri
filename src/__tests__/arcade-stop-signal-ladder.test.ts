import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const ssJs = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/js/stop-signal.js'), 'utf8');

type StageSpec = {
  title: string;
  ssdStart: number;
  ssdMax: number;
  window: number;
  blocks: number;
  trials: number;
  stops: number;
};

type BandParams = {
  ssdStepMs: number;
  itiMinMs: number;
  itiMaxMs: number;
  practiceSsdMs: number;
  passStopRate: number;
  starTwoStopRate: number;
  starThreeStopRate: number;
  goAccuracyMin: number;
  goAbsenceMax: number;
  goRtCapMs: number;
};

type SummaryInput = {
  band: string;
  window: number;
  goRts: Array<number | null>;
  ssdUsed: number[];
  stopSuccess: number;
  stopFail: number;
  expiredGo: number;
  wrongGo: number;
};

type Criterion = {
  band: string;
  stopRate: number;
  stopSuccess: number;
  stopFail: number;
  completedGo: number;
  expiredGo: number;
  wrongGo: number;
  goTrials: number;
  goAccuracy: number;
  goResponseRate: number;
  goAbsence: number;
  medianGo: number | null;
  meanSsd: number | null;
  goRtCap: number;
  ssrt: number | null;
  ssrtValid: boolean;
  passed: boolean;
  stars: number;
};

type ReportPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    ssrt_ms: number | null;
    ssrt_valid: number;
    stop_rate: number;
    go_count: number;
    stop_count: number;
    final_ssd_ms: number;
    median_go_rt_ms: number | null;
    stars: number;
    passed: number;
  };
};

type StopSignalCore = {
  LEVELS_BY_BAND: Record<string, StageSpec[]>;
  BANDS: Record<string, BandParams>;
  bandOf: (age: number | null) => string;
  PRACTICE_TRIALS: number;
  PRACTICE_STOPS: number;
  PRACTICE_MAX_RUNS: number;
  STOP_MIN_GAP: number;
  SSD_MIN_MS: number;
  criterionOf: (summary: SummaryInput) => Criterion;
  rawScoreOf: (stopRate: number, goAccuracy: number, goResponseRate: number) => number;
  reportPayloadOf: (criterion: Criterion, stageNum: number, finalSsd: number) => ReportPayload;
  buildBlockPlan: (trialCount: number, stopCount: number, minGap: number) => boolean[];
};

type FakeClassList = {
  add: (name: string) => void;
  remove: (name: string) => void;
  toggle: (name: string, force?: boolean) => void;
  contains: (name: string) => boolean;
};

type FakeElement = {
  hidden: boolean;
  textContent: string;
  className: string;
  children: FakeElement[];
  readonly firstChild: FakeElement | null;
  classList: FakeClassList;
  attrs: Record<string, string>;
  setAttribute: (name: string, value: string) => void;
  appendChild: (child: FakeElement) => FakeElement;
  removeChild: (child: FakeElement) => FakeElement;
  addEventListener: (type: string, listener: () => void) => void;
  querySelector: (selector: string) => FakeElement | null;
};

const makeElement = (): FakeElement => {
  const classes = new Set<string>();
  const children: FakeElement[] = [];
  const el: FakeElement = {
    hidden: false,
    textContent: '',
    className: '',
    children,
    get firstChild(): FakeElement | null { return children.length > 0 ? children[0] : null; },
    classList: {
      add: (name) => { classes.add(name); },
      remove: (name) => { classes.delete(name); },
      toggle: (name, force) => {
        const on = typeof force === 'boolean' ? force : !classes.has(name);
        if (on) { classes.add(name); } else { classes.delete(name); }
      },
      contains: (name) => classes.has(name)
    },
    attrs: {},
    setAttribute: (name, value) => { el.attrs[name] = value; },
    appendChild: (child) => { children.push(child); return child; },
    removeChild: (child) => {
      const idx = children.indexOf(child);
      if (idx !== -1) { children.splice(idx, 1); }
      return child;
    },
    addEventListener: () => undefined,
    querySelector: () => null
  };
  return el;
};

type Env = {
  win: { StopSignalCore?: unknown };
  storage: Record<string, string>;
  byId: Record<string, FakeElement>;
  finishTitle: FakeElement;
};

const ELEMENT_IDS = [
  'road', 'carWrap', 'stopSignal', 'statusLine', 'panel', 'panelBody', 'panelAction',
  'btnLeft', 'btnRight', 'screen-open', 'screen-play', 'screen-finish',
  'level-map', 'map-sr', 'open-kicker', 'finish-kicker', 'finish-unlock', 'finish-msg',
  'row-median', 'row-ssd', 'row-ssrt', 'row-best', 'btn-start', 'btn-again'
];

const makeEnv = (opts: { search?: string; storage?: Record<string, string> }): Env => {
  const storage: Record<string, string> = { ...(opts.storage ?? {}) };
  const byId: Record<string, FakeElement> = {};
  for (const id of ELEMENT_IDS) { byId[id] = makeElement(); }
  const finishTitle = makeElement();
  const stars = [makeElement(), makeElement(), makeElement()];
  const win: Record<string, unknown> = {
    localStorage: {
      getItem: (key: string) => (key in storage ? storage[key] : null),
      setItem: (key: string, value: string) => { storage[key] = value; }
    },
    location: { search: opts.search ?? '' },
    setTimeout: () => 0,
    clearTimeout: () => undefined
  };
  const doc: Record<string, unknown> = {
    getElementById: (id: string) => (id in byId ? byId[id] : null),
    querySelector: (selector: string) => (selector === '#screen-finish h2' ? finishTitle : null),
    querySelectorAll: () => stars,
    createElement: () => makeElement(),
    createElementNS: () => makeElement(),
    addEventListener: () => undefined
  };
  new Function('window', 'document', ssJs)(win, doc);
  return { win, storage, byId, finishTitle };
};

const coreOf = (env: Env): StopSignalCore => {
  const core = env.win.StopSignalCore as StopSignalCore | undefined;
  if (!core || typeof core.criterionOf !== 'function') { throw new Error('هستهٔ ترمز پس از بارگذاری کامل یافت نشد'); }
  return core;
};

const loadCore = (): StopSignalCore => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', ssJs)(box.module, undefined, undefined);
  const core = box.module.exports as StopSignalCore;
  if (typeof core.criterionOf !== 'function') { throw new Error('SSCore صادر نشد'); }
  return core;
};

const core = loadCore();

const bodyOf = (fnName: string): string => {
  const start = ssJs.indexOf('function ' + fnName);
  if (start === -1) { throw new Error('تابع یافت نشد: ' + fnName); }
  const next = ssJs.indexOf('\n  function ', start + 1);
  return ssJs.slice(start, next === -1 ? ssJs.length : next);
};

const BAND_4_6: StageSpec[] = [
  { title: 'خیابان آرام', ssdStart: 250, ssdMax: 400, window: 1500, blocks: 2, trials: 16, stops: 4 },
  { title: 'پیاده‌رو مدرسه', ssdStart: 250, ssdMax: 430, window: 1450, blocks: 2, trials: 16, stops: 4 },
  { title: 'کوچهٔ رنگ‌ها', ssdStart: 250, ssdMax: 460, window: 1400, blocks: 2, trials: 16, stops: 4 },
  { title: 'میدان کوچک', ssdStart: 250, ssdMax: 490, window: 1350, blocks: 2, trials: 16, stops: 4 },
  { title: 'پل پایین', ssdStart: 250, ssdMax: 520, window: 1300, blocks: 2, trials: 16, stops: 4 },
  { title: 'جادهٔ روستا', ssdStart: 250, ssdMax: 550, window: 1250, blocks: 2, trials: 16, stops: 4 },
  { title: 'سرپوشیده', ssdStart: 250, ssdMax: 580, window: 1200, blocks: 2, trials: 16, stops: 4 },
  { title: 'چهارجادهٔ مهربان', ssdStart: 250, ssdMax: 600, window: 1200, blocks: 2, trials: 16, stops: 4 }
];

const BAND_7_12: StageSpec[] = [
  { title: 'ترمز آرام', ssdStart: 200, ssdMax: 450, window: 1100, blocks: 2, trials: 24, stops: 6 },
  { title: 'جادهٔ مدرسه', ssdStart: 200, ssdMax: 480, window: 1050, blocks: 2, trials: 24, stops: 6 },
  { title: 'پیچ جاده', ssdStart: 200, ssdMax: 510, window: 1000, blocks: 2, trials: 24, stops: 6 },
  { title: 'بزرگراه', ssdStart: 200, ssdMax: 540, window: 950, blocks: 2, trials: 24, stops: 6 },
  { title: 'جادهٔ کوهستان', ssdStart: 200, ssdMax: 570, window: 900, blocks: 3, trials: 24, stops: 6 },
  { title: 'تونل', ssdStart: 200, ssdMax: 600, window: 860, blocks: 3, trials: 24, stops: 6 },
  { title: 'شب‌راه', ssdStart: 200, ssdMax: 630, window: 830, blocks: 3, trials: 24, stops: 6 },
  { title: 'ترمز قهرمان‌ها', ssdStart: 200, ssdMax: 650, window: 800, blocks: 3, trials: 24, stops: 6 }
];

const BAND_13: StageSpec[] = [
  { title: 'اتوبان', ssdStart: 150, ssdMax: 450, window: 850, blocks: 3, trials: 24, stops: 6 },
  { title: 'جادهٔ دره', ssdStart: 150, ssdMax: 480, window: 810, blocks: 3, trials: 24, stops: 6 },
  { title: 'پل بادخور', ssdStart: 150, ssdMax: 510, window: 770, blocks: 3, trials: 24, stops: 6 },
  { title: 'مسیر بارانی', ssdStart: 150, ssdMax: 540, window: 740, blocks: 3, trials: 24, stops: 6 },
  { title: 'تونل دوم', ssdStart: 150, ssdMax: 570, window: 710, blocks: 3, trials: 24, stops: 6 },
  { title: 'کمربند شهر', ssdStart: 150, ssdMax: 600, window: 690, blocks: 3, trials: 24, stops: 6 },
  { title: 'شب‌راه تند', ssdStart: 150, ssdMax: 630, window: 670, blocks: 3, trials: 24, stops: 6 },
  { title: 'ترمز استادان', ssdStart: 150, ssdMax: 650, window: 650, blocks: 3, trials: 24, stops: 6 }
];

describe('نردبان باندی ترمز — جدول‌های §۳ تا §۵ عین DESIGN.md', () => {
  test('سه باند با هشت مرحله و پارامترهای کامل (عنوان کودک، SSD آغاز، سقف SSD، پنجرهٔ گو، بلوک×آزمون، شمار استاپ)', () => {
    expect(Object.keys(core.LEVELS_BY_BAND).sort()).toEqual(['13+', '4-6', '7-12'].sort());
    expect(core.LEVELS_BY_BAND['4-6']).toEqual(BAND_4_6);
    expect(core.LEVELS_BY_BAND['7-12']).toEqual(BAND_7_12);
    expect(core.LEVELS_BY_BAND['13+']).toEqual(BAND_13);
    for (const band of ['4-6', '7-12', '13+']) {
      expect(core.LEVELS_BY_BAND[band]).toHaveLength(8);
    }
  });

  test('نسبت استاپ دقیقاً ۲۵٪ در هر مرحلهٔ هر باند', () => {
    for (const band of ['4-6', '7-12', '13+']) {
      for (const stage of core.LEVELS_BY_BAND[band]) {
        expect(stage.stops / stage.trials).toBe(0.25);
      }
    }
  });

  test('طول جلسه §۷: باند ۴-۶ سی‌ودو آزمون، ۷-۱۲ چهل‌وهشت یا هفتادودو، ۱۳+ هفتادودو', () => {
    for (const stage of core.LEVELS_BY_BAND['4-6']) {
      expect(stage.blocks * stage.trials).toBe(32);
    }
    for (const stage of core.LEVELS_BY_BAND['7-12'].slice(0, 4)) {
      expect(stage.blocks * stage.trials).toBe(48);
    }
    for (const stage of core.LEVELS_BY_BAND['7-12'].slice(4)) {
      expect(stage.blocks * stage.trials).toBe(72);
    }
    for (const stage of core.LEVELS_BY_BAND['13+']) {
      expect(stage.blocks * stage.trials).toBe(72);
    }
  });

  test('ثابت‌های باندی §۱: گام SSD صد میلی‌ثانیه فقط باند ۴-۶، ITI باندی و SSD ثابت تمرین', () => {
    expect(core.SSD_MIN_MS).toBe(50);
    expect(core.BANDS['4-6'].ssdStepMs).toBe(100);
    expect(core.BANDS['7-12'].ssdStepMs).toBe(50);
    expect(core.BANDS['13+'].ssdStepMs).toBe(50);
    expect(core.BANDS['4-6'].itiMinMs).toBe(800);
    expect(core.BANDS['4-6'].itiMaxMs).toBe(1400);
    expect(core.BANDS['7-12'].itiMinMs).toBe(600);
    expect(core.BANDS['7-12'].itiMaxMs).toBe(1000);
    expect(core.BANDS['13+'].itiMinMs).toBe(400);
    expect(core.BANDS['13+'].itiMaxMs).toBe(900);
    expect(core.BANDS['4-6'].practiceSsdMs).toBe(200);
    expect(core.BANDS['7-12'].practiceSsdMs).toBe(150);
    expect(core.BANDS['13+'].practiceSsdMs).toBe(100);
    expect(core.PRACTICE_TRIALS).toBe(8);
    expect(core.PRACTICE_STOPS).toBe(2);
    expect(core.PRACTICE_MAX_RUNS).toBe(3);
  });

  test('سازندهٔ برنامه: نسبت ۲۵٪، فاصلهٔ حداقل سه آزمون میان استاپ‌ها و شمار دقیق استاپ در هر اجرا', () => {
    for (const band of ['4-6', '7-12', '13+']) {
      for (const stage of core.LEVELS_BY_BAND[band]) {
        for (let run = 0; run < 40; run += 1) {
          const plan = core.buildBlockPlan(stage.trials, stage.stops, core.STOP_MIN_GAP);
          expect(plan).toHaveLength(stage.trials);
          const positions: number[] = [];
          for (let i = 0; i < plan.length; i += 1) {
            if (plan[i]) { positions.push(i); }
          }
          expect(positions).toHaveLength(stage.stops);
          for (let k = 1; k < positions.length; k += 1) {
            expect(positions[k] - positions[k - 1]).toBeGreaterThanOrEqual(core.STOP_MIN_GAP);
          }
        }
      }
    }
    const practicePlan = core.buildBlockPlan(core.PRACTICE_TRIALS, core.PRACTICE_STOPS, core.STOP_MIN_GAP);
    expect(practicePlan.filter(Boolean)).toHaveLength(2);
  });
});

describe('فرمول امتیاز خام §۸ و بارنامهٔ پل بند ۲', () => {
  test('rawScoreOf با اعداد طلایی و clamp مؤلفه‌ها', () => {
    expect(core.rawScoreOf(1, 1, 1)).toBe(1000);
    expect(core.rawScoreOf(0.5, 0.8, 0.9)).toBe(670);
    expect(core.rawScoreOf(0, 0, 0)).toBe(0);
    expect(core.rawScoreOf(1.5, 1, 1)).toBe(1000);
    expect(core.rawScoreOf(-0.5, 0.5, 0.5)).toBe(250);
    expect(core.rawScoreOf(0.65, 11 / 13, 13 / 14)).toBe(765);
  });

  test('payload عین بند ۲ سند پل با سن از پارامتر و score_raw برابر ستاره', () => {
    const env = makeEnv({ search: '?age=8' });
    const live = coreOf(env);
    const criterion = live.criterionOf({
      band: '7-12',
      window: 1000,
      goRts: [400, 420, 460, 480, 500, 520, 540, 560, 600, 620, 640],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    });
    const payload = live.reportPayloadOf(criterion, 5, 375.5);
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'stop-signal-fa',
      level_index: 5,
      end_state: 'completed',
      score_raw: 1,
      age_years: 8,
      metrics: {
        ssrt_ms: 195,
        ssrt_valid: 1,
        stop_rate: 0.65,
        go_count: 14,
        stop_count: 20,
        final_ssd_ms: 376,
        median_go_rt_ms: 520,
        stars: 1,
        passed: 1
      }
    });
  });

  test('SSRT نامعتبر یعنی ssrt_ms تهی و ssrt_valid صفر؛ stop_rate سه‌رقم اعشار؛ بی‌سنی یعنی age_years تهی', () => {
    const env = makeEnv({ search: '?age=8' });
    const live = coreOf(env);
    const invalid = live.criterionOf({
      band: '4-6',
      window: 1500,
      goRts: [420, 460, 480, 500, 520, 540, 560, 600, 640],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    });
    expect(invalid.ssrtValid).toBe(false);
    const payload = live.reportPayloadOf(invalid, 1, 200);
    expect(payload.metrics.ssrt_ms).toBe(null);
    expect(payload.metrics.ssrt_valid).toBe(0);
    expect(payload.metrics.stop_rate).toBe(0.65);

    const rounding = live.reportPayloadOf({ ...invalid, stopRate: 2 / 3 }, 1, 200);
    expect(rounding.metrics.stop_rate).toBe(0.667);

    const standalone = core.reportPayloadOf(invalid, 1, 200);
    expect(standalone.age_years).toBe(null);
  });

  test('duration_ms در بارنامهٔ بازی نیست و از پل می‌آید', () => {
    const env = makeEnv({ search: '?age=8' });
    const live = coreOf(env);
    const criterion = live.criterionOf({
      band: '7-12', window: 1000, goRts: [400], ssdUsed: [250],
      stopSuccess: 1, stopFail: 1, expiredGo: 0, wrongGo: 0
    });
    const payload = live.reportPayloadOf(criterion, 1, 200) as unknown as Record<string, unknown>;
    expect('duration_ms' in payload).toBe(false);
  });
});

describe('مهاجرت پیشرفت قدیمی و کلیدهای localStorage باندی §۱', () => {
  test('مهاجرت کلید قدیمی به باند ۷-۱۲ با سقف min(unlocked, 3) و ستاره‌های درون سقف', () => {
    const env = makeEnv({
      search: '?age=8',
      storage: {
        'stop-signal-fa-level': JSON.stringify({ unlocked: 5, stars: { 1: 3, 2: 2, 3: 1, 4: 3, 5: 1 } })
      }
    });
    expect(env.storage['stop-signal-fa-level-7-12']).toBe(JSON.stringify({ unlocked: 3, stars: { 1: 3, 2: 2, 3: 1 } }));
  });

  test('مهاجرت با unlocked کوچک: سقف همان unlocked می‌شود', () => {
    const env = makeEnv({
      search: '?age=10',
      storage: {
        'stop-signal-fa-level': JSON.stringify({ unlocked: 2, stars: { 2: 1 } })
      }
    });
    expect(env.storage['stop-signal-fa-level-7-12']).toBe(JSON.stringify({ unlocked: 2, stars: { 2: 1 } }));
  });

  test('باند ۴-۶ مهاجرت نمی‌گیرد و مهاجرت یک‌بار انجام می‌شود', () => {
    const env = makeEnv({
      search: '?age=5',
      storage: {
        'stop-signal-fa-level': JSON.stringify({ unlocked: 5, stars: { 1: 3 } })
      }
    });
    expect(env.storage['stop-signal-fa-level-4-6']).toBe(undefined);
    expect(env.storage['stop-signal-fa-level-7-12']).toBe(undefined);

    const again = makeEnv({
      search: '?age=8',
      storage: {
        'stop-signal-fa-level': JSON.stringify({ unlocked: 1 }),
        'stop-signal-fa-level-7-12': JSON.stringify({ unlocked: 3, stars: { 1: 3 } })
      }
    });
    expect(again.storage['stop-signal-fa-level-7-12']).toBe(JSON.stringify({ unlocked: 3, stars: { 1: 3 } }));
  });

  test('کلید SSD آخر باندی-مرحله‌ای است و در آغاز جلسه clamp می‌شود', () => {
    const env = makeEnv({ search: '?age=8', storage: { 'stop-signal-fa-ssd-7-12-s1': '430' } });
    const live = coreOf(env);
    expect(live.LEVELS_BY_BAND['7-12'][0].ssdStart).toBe(200);
    expect(live.LEVELS_BY_BAND['7-12'][0].ssdMax).toBe(450);
    expect(bodyOf('stageSsdKey')).toContain("'ssd-' + BAND + '-s'");
    expect(bodyOf('stageStartSsd')).toMatch(/Math\.min\(Math\.max\(value, stage\.ssdStart\), stage\.ssdMax\)/);
    expect(bodyOf('finishSession')).toContain('saveStore(stageSsdKey(), Math.round(session.ssd));');
  });
});

describe('متن‌های کودک §۹ و نقشهٔ اجرا §۱۰', () => {
  test('عناوین کودک هر سه باند عین سند است', () => {
    const titlesOf = (band: string) => core.LEVELS_BY_BAND[band].map((stage) => stage.title);
    expect(titlesOf('4-6')).toEqual([
      'خیابان آرام', 'پیاده‌رو مدرسه', 'کوچهٔ رنگ‌ها', 'میدان کوچک',
      'پل پایین', 'جادهٔ روستا', 'سرپوشیده', 'چهارجادهٔ مهربان'
    ]);
    expect(titlesOf('7-12')).toEqual([
      'ترمز آرام', 'جادهٔ مدرسه', 'پیچ جاده', 'بزرگراه',
      'جادهٔ کوهستان', 'تونل', 'شب‌راه', 'ترمز قهرمان‌ها'
    ]);
    expect(titlesOf('13+')).toEqual([
      'اتوبان', 'جادهٔ دره', 'پل بادخور', 'مسیر بارانی',
      'تونل دوم', 'کمربند شهر', 'شب‌راه تند', 'ترمز استادان'
    ]);
  });

  test('قاعده پیش از تمرین با نشان قرمز ایست و تکرار تمرین با همان متن آرام', () => {
    expect(bodyOf('startSession')).toContain('showRulePanel()');
    expect(bodyOf('startSession')).toContain('window.ArcadeBridge?.begin()');
    expect(bodyOf('showRulePanel')).toContain('RULE_LINES');
    expect(ssJs).toContain('نشان قرمز ایست');
    expect(ssJs).not.toContain('دایرهٔ آبی');
    expect(bodyOf('finishSection')).toContain('session.practiceStopFail === PRACTICE_STOPS && session.practiceRuns < PRACTICE_MAX_RUNS');
    expect(bodyOf('finishSection')).toContain('showPanel(RULE_LINES');
    expect(bodyOf('finishSection')).toContain('showPanel(PRACTICE_DONE_LINES');
    expect(bodyOf('finishSession')).toContain('finishTitle.textContent = \'جادهٔ امروز تمام شد\'');
    expect(ssJs).toContain('این جاده هنوز ادامه دارد؛ دوباره با هم برویم.');
    expect(ssJs).toContain('ترمز دستت را شنید');
    expect(ssJs).toContain('لحظه‌های ایستت رشد کرده');
    expect(ssJs).toContain('پاهای تند و دستِ آرام داری');
    expect(bodyOf('finishSession')).toContain('window.ArcadeBridge?.report(');
    expect(bodyOf('finishSession')).toContain('rowMedian.hidden = true;');
    expect(bodyOf('finishSession')).toContain('rowBest.hidden = true;');
  });

  test('پله‌بر روی کل جلسه ادامه می‌یابد و اعداد کودک با faNum فارسی می‌شوند', () => {
    expect(bodyOf('startBlock')).toContain('if (index === 1) { session.ssd = session.stageSsdStart; }');
    expect(bodyOf('startBlock')).toContain('buildBlockPlan(level().trials, level().stops, STOP_MIN_GAP)');
    expect(bodyOf('adjustSsd')).toMatch(/Math\.min\(session\.ssd \+ step/);
    expect(bodyOf('adjustSsd')).toMatch(/Math\.max\(session\.ssd - step, SSD_MIN_MS\)/);
    expect(bodyOf('nextTrial')).not.toContain('itiDelay()');
    expect(bodyOf('nextTrial')).toContain('runTrial(session.plan[session.trialIndex])');
    expect(bodyOf('endTrialByWindow')).toContain('itiDelay()');
    expect(bodyOf('endTrialAfterResponse')).toContain('itiDelay()');
    expect(ssJs).not.toContain('POST_RESPONSE_MS');
    expect(bodyOf('endTrialByWindow')).toContain("btnLeft.classList.add('is-hold')");
    expect(bodyOf('endTrialByWindow')).toContain("btnRight.classList.add('is-hold')");
    expect(bodyOf('clearTrialFx')).toContain("btnLeft.classList.remove('is-hold')");
    expect(bodyOf('clearTrialFx')).toContain("btnRight.classList.remove('is-hold')");
    expect(bodyOf('itiDelay')).toContain('BANDS[BAND].itiMinMs');
    expect(bodyOf('itiDelay')).toContain('BANDS[BAND].itiMaxMs');
    expect(bodyOf('buildMapRow')).toContain('faNum(playLevel)');
    expect(bodyOf('startBlock')).toContain("'بخش ' + faNum(index) + ' از ' + faNum(level().blocks)");
    expect(ssJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(ssJs).not.toContain('/*');
    expect(ssJs).not.toContain('*/');
    expect(ssJs).not.toMatch(/(^|\n)\s*\/\//);
  });

  test('زمان‌بندی میان‌آزمونی تک‌لایه است: هر پایان آزمون دقیقاً یک زمان‌بند با یک ITI باندی می‌چیند', () => {
    const itiMin = core.BANDS['4-6'].itiMinMs;
    const itiMax = core.BANDS['4-6'].itiMaxMs;
    const storage: Record<string, string> = {};
    type El = {
      hidden: boolean;
      textContent: string;
      children: El[];
      readonly firstChild: El | null;
      classList: {
        add: (n: string) => void;
        remove: (n: string) => void;
        toggle: (n: string, force?: boolean) => void;
        contains: (n: string) => boolean;
      };
      attrs: Record<string, string>;
      dataset: Record<string, string>;
      setAttribute: (k: string, v: string) => void;
      appendChild: (c: El) => El;
      removeChild: (c: El) => El;
      addEventListener: (t: string, fn: (e?: unknown) => void) => void;
      dispatch: (t: string, e?: unknown) => void;
      querySelector: (s: string) => El | null;
    };
    const makeEl = (): El => {
      const classes = new Set<string>();
      const children: El[] = [];
      const listeners: Record<string, Array<(e?: unknown) => void>> = {};
      const el: any = {
        hidden: false,
        textContent: '',
        className: '',
        dataset: {} as Record<string, string>,
        attrs: {} as Record<string, string>,
        children,
        get firstChild(): El | null { return children.length > 0 ? children[0] : null; },
        classList: {
          add: (n: string) => { classes.add(n); },
          remove: (n: string) => { classes.delete(n); },
          toggle: (n: string, force?: boolean) => {
            const on = typeof force === 'boolean' ? force : !classes.has(n);
            if (on) { classes.add(n); } else { classes.delete(n); }
          },
          contains: (n: string) => classes.has(n)
        },
        setAttribute: (k: string, v: string) => { el.attrs[k] = v; },
        appendChild: (c: El) => { children.push(c); return c; },
        removeChild: (c: El) => {
          const idx = children.indexOf(c);
          if (idx !== -1) { children.splice(idx, 1); }
          return c;
        },
        addEventListener: (t: string, fn: (e?: unknown) => void) => { (listeners[t] = listeners[t] || []).push(fn); },
        dispatch: (t: string, e?: unknown) => { for (const fn of listeners[t] || []) { fn(e); } },
        querySelector: () => null
      };
      return el;
    };
    const byId: Record<string, El> = {};
    for (const id of ELEMENT_IDS) { byId[id] = makeEl(); }
    const finishTitle = makeEl();
    const starEls = [makeEl(), makeEl(), makeEl()];
    let clock = 0;
    let seq = 0;
    const pending: Array<{ id: number; fn: () => void; ms: number; due: number }> = [];
    const created: Array<{ ms: number; at: number }> = [];
    const win: Record<string, unknown> = {
      localStorage: {
        getItem: (k: string) => (k in storage ? storage[k] : null),
        setItem: (k: string, v: string) => { storage[k] = String(v); }
      },
      location: { search: '?age=5' },
      setTimeout: (fn: () => void, ms: number) => {
        seq += 1;
        const timer = { id: seq, fn, ms: Number(ms), due: clock + Number(ms) };
        pending.push(timer);
        created.push({ ms: timer.ms, at: clock });
        return timer.id;
      },
      clearTimeout: (id: number) => {
        const idx = pending.findIndex((t) => t.id === id);
        if (idx !== -1) { pending.splice(idx, 1); }
      }
    };
    const doc: Record<string, unknown> = {
      getElementById: (id: string) => (id in byId ? byId[id] : null),
      querySelector: (s: string) => (s === '#screen-finish h2' ? finishTitle : null),
      querySelectorAll: () => starEls,
      createElement: () => makeEl(),
      createElementNS: () => makeEl(),
      addEventListener: () => undefined
    };
    new Function('window', 'document', 'performance', ssJs)(win, doc, { now: () => clock });

    type Gap = { via: string; gap: number; schedulers: number; ms: number | null; stop: boolean };
    const gaps: Gap[] = [];
    let firstOnsetAt: number | null = null;
    let trialNo = -1;
    type Phase = 'idle' | 'trial' | 'ended';
    let phase: Phase = 'idle';
    const inPhase = (p: Phase) => phase === p;
    let onsetAt = 0;
    let endAt = 0;
    let createdMarkAtEnd = 0;
    let stopSeen = false;
    let stopSeenAtEnd = false;
    let respondedAtEnd = false;
    let windowCaughtAtEnd = false;
    let holdClearedChecked = false;
    let windowTrialLatchChecked = false;

    const observe = (atClock: number, preLen: number) => {
      const carHidden = byId.carWrap.hidden;
      if (phase === 'idle' && !carHidden) {
        phase = 'trial';
        trialNo = 0;
        onsetAt = atClock;
        stopSeen = false;
        firstOnsetAt = atClock;
        return;
      }
      if (phase === 'ended' && !carHidden) {
        const sched = created.slice(createdMarkAtEnd).filter((c) => c.at < atClock);
        const via = respondedAtEnd ? 'response' : 'window';
        respondedAtEnd = false;
        gaps.push({
          via: via,
          gap: atClock - endAt,
          schedulers: sched.length,
          ms: sched.length === 1 ? sched[0].ms : null,
          stop: stopSeenAtEnd
        });
        phase = 'trial';
        trialNo += 1;
        onsetAt = atClock;
        stopSeen = false;
        return;
      }
      if (phase === 'trial' && carHidden) {
        phase = 'ended';
        endAt = atClock;
        createdMarkAtEnd = preLen;
        stopSeenAtEnd = stopSeen;
        return;
      }
      if (phase === 'trial' && !carHidden && byId.stopSignal.hidden === false) {
        stopSeen = true;
      }
    };

    byId['btn-start'].dispatch('click');
    byId.panelAction.dispatch('click');
    let steps = 0;
    while (gaps.length < 7 && steps < 100000) {
      steps += 1;
      pending.sort((a, b) => a.due - b.due || a.id - b.id);
      const responseDue = inPhase('trial') && trialNo !== 6 ? onsetAt + 350 : null;
      const timerDue = pending.length > 0 ? pending[0].due : null;
      const respondNow = responseDue !== null && (timerDue === null || responseDue <= timerDue);
      if (respondNow) {
        clock = responseDue as number;
        respondedAtEnd = true;
        const preLen = created.length;
        const btn = byId.carWrap.classList.contains('car--left') ? byId.btnLeft : byId.btnRight;
        btn.dispatch('pointerdown', { preventDefault: () => undefined });
        observe(clock, preLen);
      } else if (timerDue !== null) {
        const timer = pending.shift()!;
        const preLen = created.length;
        clock = timer.due;
        timer.fn();
        observe(clock, preLen);
      } else {
        break;
      }
      if (inPhase('ended') && gaps.length === 6 && !windowTrialLatchChecked) {
        windowTrialLatchChecked = true;
        windowCaughtAtEnd = byId.stopSignal.classList.contains('is-caught');
        if (windowCaughtAtEnd) {
          expect(byId.btnLeft.classList.contains('is-hold')).toBe(true);
          expect(byId.btnRight.classList.contains('is-hold')).toBe(true);
        }
        const createdBefore = created.length;
        const pendingBefore = pending.length;
        byId.btnLeft.dispatch('pointerdown', { preventDefault: () => undefined });
        byId.btnRight.dispatch('pointerdown', { preventDefault: () => undefined });
        byId.btnLeft.dispatch('keydown', { key: 'Enter', preventDefault: () => undefined });
        expect(created.length).toBe(createdBefore);
        expect(pending.length).toBe(pendingBefore);
      }
      if (gaps.length === 7 && inPhase('trial') && windowCaughtAtEnd && !holdClearedChecked) {
        holdClearedChecked = true;
        expect(byId.btnLeft.classList.contains('is-hold')).toBe(false);
        expect(byId.btnRight.classList.contains('is-hold')).toBe(false);
      }
    }

    while (pending.length > 0) {
      pending.sort((a, b) => a.due - b.due || a.id - b.id);
      const timer = pending.shift()!;
      clock = timer.due;
      timer.fn();
    }

    expect(firstOnsetAt).toBe(600);
    expect(gaps).toHaveLength(7);
    expect(gaps.filter((g) => g.via === 'response')).toHaveLength(6);
    expect(gaps.filter((g) => g.via === 'window')).toHaveLength(1);
    expect(gaps.some((g) => g.via === 'response' && !g.stop)).toBe(true);
    expect(gaps.some((g) => g.via === 'response' && g.stop)).toBe(true);
    for (const g of gaps) {
      expect(g.schedulers).toBe(1);
      expect(g.ms).not.toBeNull();
      expect(g.ms as number).toBeGreaterThanOrEqual(itiMin);
      expect(g.ms as number).toBeLessThanOrEqual(itiMax);
      expect(g.gap).toBe(g.ms);
    }
    expect(byId.panel.hidden).toBe(false);
    expect(pending).toHaveLength(0);
  });

  test('کیبورد ArrowLeft/ArrowRight در سطح سند و aria-label پویای ماشین', () => {
    expect(ssJs).toContain('event.key !== \'ArrowLeft\' && event.key !== \'ArrowRight\'');
    expect(ssJs).toContain('event.key === \'ArrowLeft\' ? \'left\' : \'right\'');
    expect(ssJs).toContain('document.addEventListener(\'keydown\'');
    expect(ssJs).toContain('ماشین به چپ می‌رود');
    expect(ssJs).toContain('ماشین به راست می‌رود');
    expect(bodyOf('setCarDirection')).toContain('setAttribute(\'aria-label\'');
  });

  test('بارگذاری کامل با window ساختگی: صفحهٔ آغاز با مرحلهٔ باند سنی درست باز می‌شود', () => {
    const env = makeEnv({ search: '?age=5' });
    const live = coreOf(env);
    expect(live.bandOf(5)).toBe('4-6');
    expect(env.byId['open-kicker'].textContent).toBe('مرحلهٔ امروز: خیابان آرام');
    expect(env.byId['map-sr'].textContent).toBe('مسیر مراحل: مرحلهٔ ۱ از ۸ امروز');
    expect(env.byId['screen-open'].hidden).toBe(false);
    expect(env.byId['screen-play'].hidden).toBe(true);

    const envTeen = makeEnv({ search: '?age=14', storage: { 'stop-signal-fa-level-13+': JSON.stringify({ unlocked: 3 }) } });
    expect(coreOf(envTeen).bandOf(14)).toBe('13+');
    expect(envTeen.byId['open-kicker'].textContent).toBe('مرحلهٔ امروز: پل بادخور');
  });
});

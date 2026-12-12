import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const trailJs = readFileSync(join(ROOT, 'public/arcade/trail-fa/js/trail.js'), 'utf8');
const trailCss = readFileSync(join(ROOT, 'public/arcade/trail-fa/style/trail.css'), 'utf8');

type TrailPayloadInput = {
  wrong: number;
  longPauses: number;
  steps: number;
  stars: number;
  levelIndex: number;
  ageYears: number | null;
};

type TrailPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    tr_wrong_taps: number;
    tr_long_pauses: number;
    tr_steps_total: number;
    stars: number;
    passed: number;
  };
};

type TrailLevel = { title: string; kind: string; hint: string; dense: boolean };

type TrailPracticeRound = { title: string; labels: string[] } | null;

type TrailCoreApi = {
  LEVELS: TrailLevel[];
  PRACTICE_TITLE: string;
  PRACTICE_LABELS: string[];
  practiceRoundFor: (age: number | null | undefined, doneCount: number) => TrailPracticeRound;
  buildPayload: (input: TrailPayloadInput) => TrailPayload;
};

const loadCore = (): TrailCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', trailJs)(box.module, undefined, undefined);
  const core = box.module.exports as TrailCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('TrailCore صادر نشد'); }
  return core;
};

const core = loadCore();

/* برش بدنه یک تابع از منبع trail.js — ماژول‌سطحی تا همه describeها ببینند */
const bodyOf = (fnName: string): string => {
  const start = trailJs.indexOf('function ' + fnName);
  if (start === -1) { throw new Error('تابع یافت نشد: ' + fnName); }
  const next = trailJs.indexOf('\n  function ', start + 1);
  return trailJs.slice(start, next === -1 ? trailJs.length : next);
};

const STEPS_BY_KIND: Record<string, number> = { digits8: 8, mixed8: 8, digits10: 10, digits12: 12, mixed12: 12, mixed15: 15, mixed20: 20, mixed25: 25, mixed30: 30, mixed35: 35, mixed40: 40 };

const trailStarsOf = (wrong: number, longPauses: number): number => {
  let stars = 1;
  if (wrong === 0) { stars = 2; }
  if (wrong === 0 && longPauses === 0) { stars = 3; }
  return stars;
};

describe('اتصال مسیر پیوند (trail-fa) به پل نتیجه arcade — هسته خالص TrailCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ wrong: 0, longPauses: 0, steps: 20, stars: 3, levelIndex: 5, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'stars', 'tr_long_pauses', 'tr_steps_total', 'tr_wrong_taps']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('trail-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('موج ۱.۲۸.۱۳/۱۷ — طلایی پایان مسیرهای یازده‌گانه بدون خطا و بدون مکث: سی گام و سه ستاره — score_raw ۳', () => {
    expect(core.LEVELS.length).toBe(11);
    expect(core.LEVELS[8].kind).toBe('mixed30');
    const payload = core.buildPayload({
      wrong: 0,
      longPauses: 0,
      steps: STEPS_BY_KIND[core.LEVELS[8].kind],
      stars: trailStarsOf(0, 0),
      levelIndex: 9,
      ageYears: 9
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'trail-fa',
      level_index: 9,
      end_state: 'completed',
      score_raw: 3,
      age_years: 9,
      metrics: {
        tr_wrong_taps: 0,
        tr_long_pauses: 0,
        tr_steps_total: 30,
        stars: 3,
        passed: 1
      }
    });
  });

  test('قاعده ستاره: بی‌خطا با یک مکث بلند دو ستاره و با خطا یک ستاره — گذر همیشه ۱', () => {
    const two = core.buildPayload({
      wrong: 0,
      longPauses: 2,
      steps: STEPS_BY_KIND[core.LEVELS[2].kind],
      stars: trailStarsOf(0, 2),
      levelIndex: 3,
      ageYears: null
    });
    expect(two.score_raw).toBe(2);
    expect(two.metrics.stars).toBe(2);
    expect(two.metrics.tr_long_pauses).toBe(2);
    expect(two.metrics.tr_steps_total).toBe(10);
    expect(two.metrics.passed).toBe(1);
    const one = core.buildPayload({
      wrong: 3,
      longPauses: 0,
      steps: STEPS_BY_KIND[core.LEVELS[0].kind],
      stars: trailStarsOf(3, 0),
      levelIndex: 1,
      ageYears: null
    });
    expect(one.score_raw).toBe(1);
    expect(one.metrics.stars).toBe(1);
    expect(one.metrics.tr_wrong_taps).toBe(3);
    expect(one.metrics.tr_steps_total).toBe(8);
    expect(one.metrics.passed).toBe(1);
  });

  test('نردبان کامل قاعده ستاره: ۳/۲/۱/۱ برای بی‌خطا بی‌مکث و بی‌خطا با مکث و با خطا', () => {
    expect(trailStarsOf(0, 0)).toBe(3);
    expect(trailStarsOf(0, 1)).toBe(2);
    expect(trailStarsOf(0, 4)).toBe(2);
    expect(trailStarsOf(1, 0)).toBe(1);
    expect(trailStarsOf(5, 2)).toBe(1);
    const failish = core.buildPayload({ wrong: 7, longPauses: 3, steps: 15, stars: trailStarsOf(7, 3), levelIndex: 4, ageYears: null });
    expect(failish.metrics.stars).toBe(1);
    expect(failish.metrics.passed).toBe(1);
    expect(failish.score_raw).toBeLessThanOrEqual(3);
  });

  test('موج ۱.۲۸.۱۳/۱۷ — جدول LEVELS: یازده مسیر با گام‌های ۸/۸/۱۰/۱۲/۱۲/۱۵/۲۰/۲۵/۳۰/۳۵/۴۰ در دامنه ۸ تا ۴۰ و پین سنی صعودی', () => {
    expect(core.LEVELS.map((l) => l.kind)).toEqual(['digits8', 'mixed8', 'digits10', 'digits12', 'mixed12', 'mixed15', 'mixed20', 'mixed25', 'mixed30', 'mixed35', 'mixed40']);
    expect(core.LEVELS.map((l) => STEPS_BY_KIND[l.kind])).toEqual([8, 8, 10, 12, 12, 15, 20, 25, 30, 35, 40]);
    for (const steps of core.LEVELS.map((l) => STEPS_BY_KIND[l.kind])) {
      expect(steps).toBeGreaterThanOrEqual(8);
      expect(steps).toBeLessThanOrEqual(40);
    }
  });

  test('مرزهای دامنه اسکیمای routes.ts روی طلایی سه‌ستاره برقرار است', () => {
    const golden = core.buildPayload({ wrong: 0, longPauses: 0, steps: 30, stars: 3, levelIndex: 9, ageYears: 9 });
    expect(golden.metrics.tr_wrong_taps).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.tr_wrong_taps).toBeLessThanOrEqual(200);
    expect(golden.metrics.tr_long_pauses).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.tr_long_pauses).toBeLessThanOrEqual(200);
    expect(golden.metrics.tr_steps_total).toBeGreaterThanOrEqual(8);
    expect(golden.metrics.tr_steps_total).toBeLessThanOrEqual(30);
    expect(golden.metrics.stars).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.stars).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(3);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(9);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const noAge = core.buildPayload({ wrong: 1, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null });
    expect(noAge.age_years).toBeNull();
    expect(noAge.metrics.tr_steps_total).toBe(8);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: TrailPayloadInput = { wrong: 2, longPauses: 1, steps: 10, stars: 1, levelIndex: 3, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});

describe('پله ۰ تمرینی مسیر پیوند (CL-5) — چهار نقطه بی‌امتیاز برای کودکِ بدون پیشرفت', () => {
  test('دور تمرینی: چهار نقطه ارقامی با برچسب «تمرینی» — فقط برای سن ≤۷ و بدون پیشرفت ذخیره‌شده', () => {
    expect(core.PRACTICE_TITLE).toBe('تمرینی');
    expect(core.PRACTICE_LABELS).toEqual(['۱', '۲', '۳', '۴']);
    const child = core.practiceRoundFor(6, 0);
    expect(child).not.toBeNull();
    expect(child!.title).toBe('تمرینی');
    expect(child!.labels).toHaveLength(4);
    expect(core.practiceRoundFor(7, 0)).not.toBeNull();
    expect(core.practiceRoundFor(6, 1)).toBeNull();
    expect(core.practiceRoundFor(6, 5)).toBeNull();
    expect(core.practiceRoundFor(8, 0)).toBeNull();
    expect(core.practiceRoundFor(null, 0)).toBeNull();
    expect(core.practiceRoundFor(undefined, 0)).toBeNull();
  });

  test('دور تمرینی ثبت نمی‌شود: شاخه تمرینی پیش از ستاره و پیشرفت می‌بندد و بارنامه فقط در پایان می‌آید', () => {
    const completeBody = bodyOf('completeLevel');
    const branchStart = completeBody.indexOf('if (session.practice)');
    const branchEnd = completeBody.indexOf('return;', branchStart);
    expect(branchStart).toBeGreaterThan(-1);
    expect(branchEnd).toBeGreaterThan(branchStart);
    const practiceBranch = completeBody.slice(branchStart, branchEnd);
    /* موج ۱.۲۸.۱۸ — پس از تمرین، دعوت به پلهٔ هم‌سن است نه همیشه پلهٔ ۱ (آغاز سنی) */
    expect(practiceBranch).toContain('"شروع مرحله " + faNum(entryLevelNum(CHILD_AGE))');
    expect(completeBody.indexOf('session.lastStars = stars')).toBeGreaterThan(branchEnd);
    expect(completeBody.indexOf('saveProgress')).toBeGreaterThan(branchEnd);
    expect(completeBody).not.toContain('buildPayload');
    const finishBody = bodyOf('showFinish');
    expect(finishBody).toContain('TrailCore.buildPayload');
    expect((trailJs.match(/ArcadeBridge\.report/g) ?? [])).toHaveLength(1);
    /* موج ۱.۲۸.۱۸ — پس از تمرین، به پلهٔ هم‌سن می‌رویم نه پلهٔ ۱ (آغاز سنی) */
    expect(bodyOf('gotoNextLevel')).toContain('startLevel(entryLevelNum(CHILD_AGE) - 1)');
  });

  test('موج ۱.۲۸.۱۷ — یازده مرحله واقعی جابه‌جا نمی‌شوند: تمرین پیش از مرحله ۱ درون جریان همان مرحله می‌نشیند', () => {
    expect(core.LEVELS).toHaveLength(11);
    expect(core.LEVELS.map((l) => l.kind)).toEqual(['digits8', 'mixed8', 'digits10', 'digits12', 'mixed12', 'mixed15', 'mixed20', 'mixed25', 'mixed30', 'mixed35', 'mixed40']);
    expect(trailJs).toContain('session.practice = practice !== null;');
    expect(trailJs).toContain('practiceRoundFor(CHILD_AGE, loadProgress())');
    expect(trailJs).toContain('var practicePlayed = false;');
    expect(trailJs).toContain('PRACTICE_HINT');
    expect(bodyOf('startLevel')).toContain('practice !== null ? practice.labels : levelLabels(level.kind)');
    expect(bodyOf('startLevel')).toContain('session.wrong = 0;');
    expect(bodyOf('startLevel')).toContain('session.longPauses = 0;');
  });
});

describe('موج ۱.۲۷.۱۷۱ — حکم‌های ممیزی مسیر پیوند: passed آگاه، ستاره واقعی، قاب کوتاه، کنتراست', () => {
  test('passed دیگر بی‌اطلاع نیست: مرز سقفِ نیمی از گام — پین‌های کهن همه پابرجا', () => {
    /* پین‌های کهن موج‌های قبل — همه با قاعده تازه هم‌چنان ۱ */
    expect(core.buildPayload({ wrong: 0, longPauses: 0, steps: 20, stars: 3, levelIndex: 5, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ wrong: 0, longPauses: 2, steps: 10, stars: 2, levelIndex: 3, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ wrong: 3, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ wrong: 7, longPauses: 3, steps: 15, stars: 1, levelIndex: 4, ageYears: null }).metrics.passed).toBe(1);
    /* مرزهای قاعده تازه: خطای ≤ ⌈گام/۲⌉ گذر، بالاتر رکورد ناعتمد */
    expect(core.buildPayload({ wrong: 4, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ wrong: 5, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null }).metrics.passed).toBe(0);
    expect(core.buildPayload({ wrong: 8, longPauses: 0, steps: 15, stars: 1, levelIndex: 4, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ wrong: 9, longPauses: 0, steps: 15, stars: 1, levelIndex: 4, ageYears: null }).metrics.passed).toBe(0);
    expect(core.buildPayload({ wrong: 0, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null }).metrics.passed).toBe(1);
    /* کلید و دامنه پیلود قراردادی می‌ماند */
    const p = core.buildPayload({ wrong: 5, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null });
    expect(Object.keys(p.metrics).sort()).toEqual(['passed', 'stars', 'tr_long_pauses', 'tr_steps_total', 'tr_wrong_taps']);
    expect([0, 1]).toContain(p.metrics.passed);
  });

  test('ستاره‌قفل پنل پایان: قاعده تازه بازی ستاره خالیِ fill="none" را از پوسته پس می‌گیرد', () => {
    /* ریشه: sd-shell.css قانون .star-row svg path { fill: var(--sd-ico-a) } دارد
       و صفتِ ارائه fill="none" را می‌بلعد — ممیزی F1 بحرانی موج ۱۷۱. */
    expect(trailJs).toContain('path.setAttribute("fill", filled ? "#E4AA46" : "none")');
    expect(trailCss).toContain('.star-row svg path[fill="none"]');
    const rule = trailCss.slice(trailCss.indexOf('.star-row svg path[fill="none"]'));
    expect(rule).toContain('fill: none');
    expect(rule).toContain('stroke: var(--muted)');
    /* ستاره پر طلایی می‌ماند — بدون قانون دوم که طلایی را بگیرد */
    expect((trailCss.match(/\.star-row svg path\[fill="none"\]/g) ?? [])).toHaveLength(1);
  });

  test('قاب کوتاه: بورد clamp هم‌سنجیده + media ۴۸۰ + ثابت‌های فشرده و گارانتی fallback', () => {
    /* CSS — الگوی قاب هم‌سنجیده موج ۱۷۰ */
    expect(trailCss).toContain('clamp(300px, calc(100dvh - 268px), 560px)');
    expect(trailCss).toContain('@media (max-height: 480px)');
    expect(trailCss).toContain('.trail-board { height: calc(100dvh - 110px); }');
    /* پنل شناور: ستاره‌ها داخل دید، بدون اسکرول */
    expect(trailCss).toContain('.panel {\n  position: fixed;');
    expect(trailCss).toContain('bottom: max(12px, env(safe-area-inset-bottom))');
    /* JS — ثابت‌های فشرده و اتصال در startLevel */
    expect(trailJs).toContain('var DOT_SIZE_SHORT = 52;');
    expect(trailJs).toContain('var DOT_SIZE_DENSE_SHORT = 44;');
    expect(trailJs).toContain('var MIN_SEPARATION_SHORT = 64;');
    expect(trailJs).toContain('var MIN_SEPARATION_DENSE_SHORT = 46;');
    expect(bodyOf('startLevel')).toContain('var shortFrame = height > 0 && height < SHORT_FRAME_MAX;');
    expect(bodyOf('startLevel')).toContain('session.edgePad = shortFrame ? EDGE_PAD_SHORT : EDGE_PAD_EXTRA;');
    /* گارانتی بی‌همپوشانی fallback — پیامد پنهان ممیزی: رفعِ CSS-محض سطوح
       متراکم را به همپوشانی نقطه‌ها می‌کشید (sepMax ۴۴٫۳ < قطر ۵۶ در لنداسکیپ) */
    expect(trailJs).toContain('var relaxed = Math.max(minSep * 0.6, session.dotSize);');
    expect(bodyOf('generatePositions')).toContain('session.dotSize / 2 + session.edgePad');
  });

  test('مکث بلند در سطوح متراکم نرم‌تر است: ۶۰۰۰ms برای ۶-۷ ساله در سطح ۴ و ۵', () => {
    expect(bodyOf('startLevel')).toContain('session.pauseMs = level.dense ? 6000 : PAUSE_LONG_MS;');
    expect(bodyOf('onDotTap')).toContain('now - session.lastTapAt > session.pauseMs');
    expect(trailJs).toContain('pauseMs: PAUSE_LONG_MS');
    /* پین‌های توقف به مقدار عددی وابسته نیستند — ثابت ۴۰۰۰ می‌ماند */
    expect(trailJs).toContain('var PAUSE_LONG_MS = 4000;');
  });

  test('نقشه شروع پس از اتمام کامل گره آخر را done می‌بیند، نه current (موج ۱.۲۸.۱۷: طول نقشه سقف سن‌گوش است)', () => {
    expect(trailJs).toContain('loadProgress() >= runTotalOf() ? -1 : Math.min(loadProgress(), runTotalOf() - 1)');
  });

  test('کنتراست‌های میانه ممیزی: متن نقطه گذشته ۵٫۱۵:۱ و خط مسیر ≥۳:۱ در هر دو تم', () => {
    expect(trailCss).toContain('stroke: #5b7fa6;');
    expect(trailCss).toContain('color: #46617a;');
    /* مقدار کهن دیگر در هیچ قاعده‌ای نیست — فقط ممکن است در متنِ توضیح حکم باشد */
    expect(trailCss).not.toContain('stroke: #8fb2d0');
    expect(trailCss).not.toContain('color: #7189a1');
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان دنبال‌رو (entryLevelNum)', () => {
  const entryOf = (core as TrailCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(2);
    expect(entryOf(8)).toBe(3);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(5);
    expect(entryOf(11)).toBe(7);
    expect(entryOf(12)).toBe(8);
    expect(entryOf(15)).toBe(11);
  });
});

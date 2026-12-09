import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const ssJs = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/js/stop-signal.js'), 'utf8');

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

type StopSignalCore = {
  BANDS: Record<string, BandParams>;
  bandOf: (age: number | null) => string;
  PRACTICE_TRIALS: number;
  PRACTICE_STOPS: number;
  PRACTICE_MAX_RUNS: number;
  STOP_MIN_GAP: number;
  SSD_MIN_MS: number;
  SSRT_MIN_COMPLETED_GO: number;
  mean: (values: number[]) => number | null;
  median: (values: number[]) => number | null;
  stopRateOf: (stopSuccess: number, stopFail: number) => number;
  starsOf: (stopRate: number, band: string) => number;
  ssrtOf: (medianGo: number | null, meanSsd: number | null) => number | null;
  ssrtValidOf: (completedGo: number, meanSsd: number | null) => boolean;
  goRtCapOf: (stageWindow: number, band: string) => number;
  criterionOf: (summary: SummaryInput) => Criterion;
  rawScoreOf: (stopRate: number, goAccuracy: number, goResponseRate: number) => number;
};

const loadCore = (): StopSignalCore => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', ssJs)(box.module, undefined, undefined);
  const core = box.module.exports as StopSignalCore;
  if (typeof core.criterionOf !== 'function') { throw new Error('SSCore صادر نشد'); }
  return core;
};

const core = loadCore();

const summaryOf = (over: Partial<SummaryInput>): SummaryInput => ({
  band: '7-12',
  window: 1000,
  goRts: [],
  ssdUsed: [],
  stopSuccess: 0,
  stopFail: 0,
  expiredGo: 0,
  wrongGo: 0,
  ...over
});

const bodyOf = (fnName: string): string => {
  const start = ssJs.indexOf('function ' + fnName);
  if (start === -1) { throw new Error('تابع یافت نشد: ' + fnName); }
  const next = ssJs.indexOf('\n  function ', start + 1);
  return ssJs.slice(start, next === -1 ? ssJs.length : next);
};

describe('چهار گیت هم‌زمان گذر ترمز (DESIGN §۶) — معیار خالص با باند و پنجرهٔ مرحله', () => {
  test('صادرات خالص با گارد module.exports و آستانه‌های سه باند عین جدول §۶', () => {
    expect(ssJs).toContain('if (typeof module !== \'undefined\' && module.exports) {');
    expect(ssJs).toContain('module.exports = SSCore;');
    expect(core.SSRT_MIN_COMPLETED_GO).toBe(10);
    expect(core.SSD_MIN_MS).toBe(50);
    expect(core.STOP_MIN_GAP).toBe(3);
    expect(core.PRACTICE_TRIALS).toBe(8);
    expect(core.PRACTICE_STOPS).toBe(2);
    expect(core.PRACTICE_MAX_RUNS).toBe(3);
    expect(core.BANDS['4-6']).toEqual({
      ssdStepMs: 100, itiMinMs: 800, itiMaxMs: 1400, practiceSsdMs: 200,
      passStopRate: 0.5, starTwoStopRate: 0.65, starThreeStopRate: 0.8,
      goAccuracyMin: 0.7, goAbsenceMax: 0.25, goRtCapMs: 900
    });
    expect(core.BANDS['7-12']).toEqual({
      ssdStepMs: 50, itiMinMs: 600, itiMaxMs: 1000, practiceSsdMs: 150,
      passStopRate: 0.55, starTwoStopRate: 0.7, starThreeStopRate: 0.85,
      goAccuracyMin: 0.8, goAbsenceMax: 0.15, goRtCapMs: 650
    });
    expect(core.BANDS['13+']).toEqual({
      ssdStepMs: 50, itiMinMs: 400, itiMaxMs: 900, practiceSsdMs: 100,
      passStopRate: 0.55, starTwoStopRate: 0.75, starThreeStopRate: 0.9,
      goAccuracyMin: 0.85, goAbsenceMax: 0.1, goRtCapMs: 500
    });
    expect(core.bandOf(null)).toBe('4-6');
    expect(core.bandOf(3)).toBe('4-6');
    expect(core.bandOf(6)).toBe('4-6');
    expect(core.bandOf(7)).toBe('7-12');
    expect(core.bandOf(12)).toBe('7-12');
    expect(core.bandOf(13)).toBe('13+');
    expect(core.stopRateOf(13, 7)).toBeCloseTo(0.65, 10);
    expect(core.stopRateOf(0, 0)).toBe(0);
    expect(core.ssrtValidOf(9, 250)).toBe(false);
    expect(core.ssrtValidOf(10, 250)).toBe(true);
    expect(core.ssrtValidOf(10, null)).toBe(false);
  });

  test('گذر با هر چهار گیت: نرخ ایست ۰٫۶۵، دقت ۰٫۸۲، غیبت ۰٫۰۸، میانهٔ ۵۲۰ زیر سقف مؤثر — یک ستاره', () => {
    const c = core.criterionOf(summaryOf({
      goRts: [400, 420, 460, 480, 500, 520, 540, 560, 600, 620, 640],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    }));
    expect(c.stopRate).toBeCloseTo(0.65, 10);
    expect(c.completedGo).toBe(11);
    expect(c.goTrials).toBe(14);
    expect(c.medianGo).toBe(520);
    expect(c.meanSsd).toBe(325);
    expect(c.goAccuracy).toBeCloseTo(11 / 13, 10);
    expect(c.goResponseRate).toBeCloseTo(13 / 14, 10);
    expect(c.goAbsence).toBeCloseTo(1 / 14, 10);
    expect(c.goRtCap).toBe(650);
    expect(c.ssrt).toBe(195);
    expect(c.ssrtValid).toBe(true);
    expect(c.passed).toBe(true);
    expect(c.stars).toBe(1);
    expect(core.rawScoreOf(c.stopRate, c.goAccuracy, c.goResponseRate)).toBe(765);
  });

  test('راهبرد تأخیر مردود است: نرخ ایست کامل با صبر تا انتهای پنجره گذر نمی‌دهد', () => {
    const waiting = core.criterionOf(summaryOf({
      window: 800,
      goRts: [700, 720, 740, 760, 770, 780, 790, 800, 810, 820],
      ssdUsed: [450, 500, 550, 600, 600, 650],
      stopSuccess: 12,
      stopFail: 0
    }));
    expect(waiting.stopRate).toBe(1);
    expect(waiting.goAccuracy).toBe(1);
    expect(waiting.goAbsence).toBe(0);
    expect(waiting.goRtCap).toBe(600);
    expect(waiting.medianGo).toBe(775);
    expect(waiting.medianGo!).toBeGreaterThan(waiting.goRtCap);
    expect(waiting.passed).toBe(false);
    expect(waiting.stars).toBe(0);

    const quick = core.criterionOf(summaryOf({
      window: 800,
      goRts: [510, 520, 540, 560, 580, 600, 610, 620, 640, 660],
      ssdUsed: [450, 500, 550, 600, 600, 650],
      stopSuccess: 12,
      stopFail: 0
    }));
    expect(quick.goRtCap).toBe(600);
    expect(quick.medianGo).toBe(590);
    expect(quick.passed).toBe(true);
    expect(quick.stars).toBe(3);
  });

  test('گیت دقت گو: نرخ ایست ۰٫۹ با دقت ۰٫۶۲۵ گذر رد می‌کند و ستاره‌ای صادر نمی‌شود', () => {
    const c = core.criterionOf(summaryOf({
      window: 900,
      goRts: [300, 320, 340, 360, 380, 400, 420, 440, 460, 480],
      ssdUsed: [250, 250, 300, 300],
      stopSuccess: 9,
      stopFail: 1,
      wrongGo: 6
    }));
    expect(c.stopRate).toBeCloseTo(0.9, 10);
    expect(c.goAccuracy).toBeCloseTo(10 / 16, 10);
    expect(c.goAccuracy).toBeLessThan(core.BANDS['7-12'].goAccuracyMin);
    expect(c.passed).toBe(false);
    expect(c.stars).toBe(0);
  });

  test('گیت غیبت گو با مرز دقیق ۰٫۱۵: از بالا گذر رد می‌شود، روی مرز گذر می‌ماند', () => {
    const onEdge = core.criterionOf(summaryOf({
      goRts: [300, 320, 340, 360, 380, 400, 420, 440, 460, 480, 500, 520, 540, 560],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 12,
      stopFail: 8,
      expiredGo: 3,
      wrongGo: 3
    }));
    expect(onEdge.goTrials).toBe(20);
    expect(onEdge.goAbsence).toBeCloseTo(0.15, 10);
    expect(onEdge.goAccuracy).toBeCloseTo(14 / 17, 10);
    expect(onEdge.passed).toBe(true);

    const above = core.criterionOf(summaryOf({
      goRts: [300, 320, 340, 360, 380, 400, 420, 440, 460, 480, 500, 520, 540, 560],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 12,
      stopFail: 8,
      expiredGo: 4,
      wrongGo: 2
    }));
    expect(above.goTrials).toBe(20);
    expect(above.goAbsence).toBeCloseTo(0.2, 10);
    expect(above.goAccuracy).toBeCloseTo(14 / 16, 10);
    expect(above.passed).toBe(false);
    expect(above.stars).toBe(0);
  });

  test('کف اعتبار SSRT ده گوی پاسخ‌خورده است و SSRT در گذر دخیل نیست', () => {
    const nine = core.criterionOf(summaryOf({
      band: '4-6',
      window: 1500,
      goRts: [420, 460, 480, 500, 520, 540, 560, 600, 640],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    }));
    expect(nine.completedGo).toBe(9);
    expect(nine.ssrt).toBe(195);
    expect(nine.ssrtValid).toBe(false);
    expect(nine.passed).toBe(true);
    expect(nine.stars).toBe(2);

    const ten = core.criterionOf(summaryOf({
      band: '4-6',
      window: 1500,
      goRts: [420, 440, 460, 480, 500, 540, 560, 580, 600, 620],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    }));
    expect(ten.completedGo).toBe(10);
    expect(ten.medianGo).toBe(520);
    expect(ten.ssrt).toBe(195);
    expect(ten.ssrtValid).toBe(true);
    expect(ten.passed).toBe(true);
    expect(ten.stars).toBe(2);
  });

  test('سقف مؤثر میانهٔ RT گو در هر مرحله = min(سقف باند، پنجرهٔ گو − ۲۰۰)', () => {
    expect(core.goRtCapOf(1500, '4-6')).toBe(900);
    expect(core.goRtCapOf(1200, '4-6')).toBe(900);
    expect(core.goRtCapOf(800, '7-12')).toBe(600);
    expect(core.goRtCapOf(1100, '7-12')).toBe(650);
    expect(core.goRtCapOf(650, '13+')).toBe(450);
    expect(core.goRtCapOf(850, '13+')).toBe(500);

    const inside = core.criterionOf(summaryOf({
      band: '13+',
      window: 650,
      goRts: [380, 400, 420, 430, 440, 450, 460, 480, 500, 520],
      ssdUsed: [200, 250, 250, 300, 300, 350],
      stopSuccess: 7,
      stopFail: 5,
      expiredGo: 1,
      wrongGo: 1
    }));
    expect(inside.goRtCap).toBe(450);
    expect(inside.medianGo).toBe(445);
    expect(inside.passed).toBe(true);

    const outside = core.criterionOf(summaryOf({
      band: '13+',
      window: 650,
      goRts: [400, 420, 440, 460, 470, 480, 490, 500, 520, 540],
      ssdUsed: [200, 250, 250, 300, 300, 350],
      stopSuccess: 7,
      stopFail: 5,
      expiredGo: 1,
      wrongGo: 1
    }));
    expect(outside.medianGo).toBe(475);
    expect(outside.medianGo!).toBeGreaterThan(outside.goRtCap);
    expect(outside.passed).toBe(false);
    expect(outside.stars).toBe(0);
  });

  test('ستاره‌ها فقط با گذر: آستانه‌های ستارهٔ دوم و سوم باندی‌اند', () => {
    expect(core.starsOf(0.5, '4-6')).toBe(1);
    expect(core.starsOf(0.65, '4-6')).toBe(2);
    expect(core.starsOf(0.8, '4-6')).toBe(3);
    expect(core.starsOf(0.49, '4-6')).toBe(0);
    expect(core.starsOf(0.55, '7-12')).toBe(1);
    expect(core.starsOf(0.7, '7-12')).toBe(2);
    expect(core.starsOf(0.85, '7-12')).toBe(3);
    expect(core.starsOf(0.55, '13+')).toBe(1);
    expect(core.starsOf(0.75, '13+')).toBe(2);
    expect(core.starsOf(0.9, '13+')).toBe(3);

    const gated = core.criterionOf(summaryOf({
      window: 900,
      goRts: [300, 320, 340, 360, 380, 400, 420, 440, 460, 480],
      ssdUsed: [250, 250, 300, 300],
      stopSuccess: 19,
      stopFail: 1,
      wrongGo: 6
    }));
    expect(gated.stopRate).toBeCloseTo(0.95, 10);
    expect(gated.passed).toBe(false);
    expect(gated.stars).toBe(0);

    const twoStars = core.criterionOf(summaryOf({
      goRts: [380, 400, 420, 430, 440, 450, 460, 480, 500, 520],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 18,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    }));
    expect(twoStars.stopRate).toBeCloseTo(18 / 25, 10);
    expect(twoStars.stopRate).toBeGreaterThanOrEqual(core.BANDS['7-12'].starTwoStopRate);
    expect(twoStars.stopRate).toBeLessThan(core.BANDS['7-12'].starThreeStopRate);
    expect(twoStars.passed).toBe(true);
    expect(twoStars.stars).toBe(2);
  });

  test('فرمول امتیاز خام §۸ با clamp مؤلفه‌ها و اعداد طلایی', () => {
    expect(core.rawScoreOf(1, 1, 1)).toBe(1000);
    expect(core.rawScoreOf(0.5, 0.8, 0.9)).toBe(670);
    expect(core.rawScoreOf(0, 0, 0)).toBe(0);
    expect(core.rawScoreOf(1.5, 1, 1)).toBe(1000);
    expect(core.rawScoreOf(-0.5, 0.5, 0.5)).toBe(250);
    expect(core.rawScoreOf(2 / 3, 0.9, 0.95)).toBe(793);
  });

  test('ناگذر کامل: نرخ ایست زیر آستانهٔ باند با SSRT معتبر صفر ستاره می‌دهد', () => {
    const c = core.criterionOf(summaryOf({
      goRts: [400, 410, 420, 430, 440, 450, 460, 470, 480, 490],
      ssdUsed: [250, 250, 300, 300, 300, 350],
      stopSuccess: 9,
      stopFail: 9
    }));
    expect(c.stopRate).toBeCloseTo(0.5, 10);
    expect(c.medianGo).toBe(445);
    expect(c.meanSsd).toBeCloseTo(291.6667, 3);
    expect(c.ssrt).toBe(153);
    expect(c.ssrtValid).toBe(true);
    expect(c.passed).toBe(false);
    expect(c.stars).toBe(0);
  });

  test('ساختار اجرا: گیت‌های تمرین، کلیدهای باندی، پل و لحن در کد پین است', () => {
    const endByWindow = bodyOf('endTrialByWindow');
    expect(endByWindow).toContain('session.noResponseGo += 1;');
    expect(endByWindow).toContain('if (!session.isPractice) {');
    expect(endByWindow).not.toContain('goRts.push');
    const afterResponse = bodyOf('endTrialAfterResponse');
    expect(afterResponse).toContain('goRts.push');
    expect(afterResponse).toContain('session.practiceStopFail += 1;');
    expect(bodyOf('runPractice')).toContain('BANDS[BAND].practiceSsdMs');
    expect(bodyOf('runPractice')).toContain('buildBlockPlan(PRACTICE_TRIALS, PRACTICE_STOPS, STOP_MIN_GAP)');
    expect(bodyOf('startBlock')).toContain('session.stageSsdStart');
    expect(bodyOf('adjustSsd')).toMatch(/Math\.min\(session\.ssd \+ step/);
    expect(bodyOf('adjustSsd')).toMatch(/Math\.max\(session\.ssd - step, SSD_MIN_MS\)/);
    expect(bodyOf('pickDirection')).toContain('session.dirRun >= 3');
    expect(bodyOf('stageStartSsd')).toMatch(/Math\.min\(Math\.max\(value, stage\.ssdStart\), stage\.ssdMax\)/);
    expect(ssJs).toContain("var LEGACY_LEVEL_KEY = STORAGE_PREFIX + 'level';");
    expect(ssJs).toContain("var AGE_KEY = STORAGE_PREFIX + 'age';");
    expect(ssJs).toContain("var STORAGE_PREFIX = 'stop-signal-fa-';");
    expect(bodyOf('saveResult')).toContain("saveStore('last-' + BAND, record);");
    expect(bodyOf('saveResult')).toContain('rawScore: rawScore');
    expect(bodyOf('stageSsdKey')).toContain("'ssd-' + BAND + '-s'");
    expect(bodyOf('startSession')).toContain('window.ArcadeBridge?.begin()');
    expect(bodyOf('finishSession')).toContain('window.ArcadeBridge?.report(');
    expect(bodyOf('startSession')).toContain('showRulePanel()');
    expect(bodyOf('showRulePanel')).toContain('RULE_LINES');
    expect(ssJs).toContain('نشان قرمز ایست');
    expect(ssJs).not.toContain('دایرهٔ آبی');
    expect(ssJs).toContain('جادهٔ امروز تمام شد');
    expect(ssJs).toContain('این جاده هنوز ادامه دارد؛ دوباره با هم برویم.');
    expect(ssJs).toContain('ترمز دستت را شنید');
    expect(ssJs).toContain('لحظه‌های ایستت رشد کرده');
    expect(ssJs).toContain('پاهای تند و دستِ آرام داری');
    expect(ssJs).toContain('event.key !== \'ArrowLeft\' && event.key !== \'ArrowRight\'');
    expect(ssJs).toContain('event.key === \'ArrowLeft\' ? \'left\' : \'right\'');
    expect(ssJs).toContain('ماشین به چپ می‌رود');
    expect(ssJs).toContain('ماشین به راست می‌رود');
    expect(bodyOf('finishSession')).toContain('rowMedian.hidden = true;');
    expect(bodyOf('finishSession')).toContain('finishTitle.textContent = \'جادهٔ امروز تمام شد\'');
    expect(ssJs).not.toMatch(/expiredGo[\s\S]{0,120}faNum/);
    /* موج ۱.۲۷.۱۶۹ — وقفهٔ تب مخفی: آزمونِ در جریان هرگز با تایمر خاموش‌شده ثبت نمی‌شود؛
       همان آزمون بی‌ثبت از نو اجرا می‌شود (trialIndex نمی‌لغزد؛ نرخ ایست و RT پاک می‌ماند) و
       هیچ سنجه یا پل گزارشی از مسیر وقفه عبور نمی‌کند. */
    expect(ssJs).toContain("document.addEventListener('visibilitychange'");
    expect(ssJs).toContain("if (document.visibilityState !== 'hidden') { return; }");
    const onHide = ssJs.slice(ssJs.indexOf("document.addEventListener('visibilitychange'"));
    expect(onHide).toContain('if (!session || !session.active) { return; }');
    expect(onHide).toContain('session.active = false;');
    expect(onHide).toContain('clearLater();');
    expect(onHide).toContain('runTrial(session.plan[session.trialIndex])');
    expect(onHide).not.toContain('goRts.push');
    expect(onHide).not.toContain('stopSuccess += 1');
    expect(onHide).not.toContain('stopFail += 1');
    expect(onHide).not.toContain('adjustSsd(');
    expect(onHide).not.toContain('ArcadeBridge');
    expect(onHide).not.toContain('trialIndex += 1');
    for (const src of [ssJs]) {
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
    }
    expect(ssJs).not.toMatch(/(^|\n)\s*\/\//);
  });
});

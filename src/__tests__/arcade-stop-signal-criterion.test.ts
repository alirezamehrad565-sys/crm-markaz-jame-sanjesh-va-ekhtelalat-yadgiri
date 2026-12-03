import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const ssJs = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/js/stop-signal.js'), 'utf8');
const ssHtml = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/index.html'), 'utf8');
const ssCss = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/style/stop-signal.css'), 'utf8');

type SummaryInput = {
  goRts: Array<number | null>;
  ssdUsed: number[];
  stopSuccess: number;
  stopFail: number;
  expiredGo: number;
  wrongGo: number;
};

type Criterion = {
  stopRate: number;
  stopSuccess: number;
  stopFail: number;
  completedGo: number;
  expiredGo: number;
  wrongGo: number;
  medianGo: number | null;
  meanSsd: number | null;
  ssrt: number | null;
  ssrtValid: boolean;
  passed: boolean;
  stars: number;
};

type StopSignalCore = {
  PASS_STOP_RATE: number;
  SSRT_MIN_COMPLETED_GO: number;
  STAR_LEVELS: number[];
  mean: (values: number[]) => number | null;
  median: (values: number[]) => number | null;
  stopRateOf: (stopSuccess: number, stopFail: number) => number;
  starsOf: (stopRate: number) => number;
  ssrtOf: (medianGo: number | null, meanSsd: number | null) => number | null;
  ssrtValidOf: (completedGo: number, meanSsd: number | null) => boolean;
  criterionOf: (summary: SummaryInput) => Criterion;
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

describe('معیار گذر استاندارد ترمز (P2-6) — تابع خالص گذر، گوهای منقضی و خلاصهٔ درونی', () => {
  test('صادرات خالص با گارد module.exports و ثابت‌های معیار: نرخ ایست ۰٫۶ و کف ۸ گوی کامل‌شده', () => {
    expect(ssJs).toContain('if (typeof module !== \'undefined\' && module.exports) {');
    expect(ssJs).toContain('module.exports = SSCore;');
    expect(core.PASS_STOP_RATE).toBe(0.6);
    expect(core.SSRT_MIN_COMPLETED_GO).toBe(8);
    expect(core.STAR_LEVELS).toEqual([0.6, 0.75, 0.85]);
    expect(core.stopRateOf(13, 7)).toBeCloseTo(0.65, 10);
    expect(core.stopRateOf(0, 0)).toBe(0);
    expect(core.ssrtValidOf(8, 250)).toBe(true);
    expect(core.ssrtValidOf(8, null)).toBe(false);
    expect(core.ssrtValidOf(7, 250)).toBe(false);
  });

  test('گذر در نرخ ایست ۰٫۶۵ با SSRT معتبر: میانه ۵۲۰، SSD میانگین ۳۲۵، SSRT ۱۹۵، یک ستاره', () => {
    const c = core.criterionOf(summaryOf({
      goRts: [420, 460, 480, 500, 520, 540, 560, 600, 640],
      ssdUsed: [250, 300, 300, 350, 350, 400],
      stopSuccess: 13,
      stopFail: 7,
      expiredGo: 1,
      wrongGo: 2
    }));
    expect(c.stopRate).toBeCloseTo(0.65, 10);
    expect(c.completedGo).toBe(9);
    expect(c.medianGo).toBe(520);
    expect(c.meanSsd).toBe(325);
    expect(c.ssrt).toBe(195);
    expect(c.ssrtValid).toBe(true);
    expect(c.passed).toBe(true);
    expect(c.stars).toBe(1);
  });

  test('ناگذر در نرخ ایست ۰٫۵ با وجود SSRT معتبر: میانه ۴۴۵ و SSRT ۱۵۳، صفر ستاره', () => {
    const c = core.criterionOf(summaryOf({
      goRts: [400, 410, 420, 430, 440, 450, 460, 470, 480, 490],
      ssdUsed: [250, 250, 300, 300, 300, 350],
      stopSuccess: 9,
      stopFail: 9
    }));
    expect(c.stopRate).toBeCloseTo(0.5, 10);
    expect(c.completedGo).toBe(10);
    expect(c.medianGo).toBe(445);
    expect(c.meanSsd).toBeCloseTo(291.6667, 3);
    expect(c.ssrt).toBe(153);
    expect(c.ssrtValid).toBe(true);
    expect(c.passed).toBe(false);
    expect(c.stars).toBe(0);
  });

  test('گوهای منقضی از میانهٔ RT کنار می‌روند و شمارشان جداگانه در خلاصهٔ درونی می‌آید: میانه ۵۱۰', () => {
    const input = summaryOf({
      goRts: [300, null, 360, 420, null, 480, 540, 600, 660, 720],
      ssdUsed: [200, 250, 250, 300],
      stopSuccess: 12,
      stopFail: 8,
      expiredGo: 2,
      wrongGo: 3
    });
    const c = core.criterionOf(input);
    expect(c.completedGo).toBe(8);
    expect(c.expiredGo).toBe(2);
    expect(c.wrongGo).toBe(3);
    expect(c.medianGo).toBe(510);
    expect(c.medianGo).not.toBe(450);
    expect(c.meanSsd).toBe(250);
    expect(c.ssrt).toBe(260);
    expect(c.ssrtValid).toBe(true);
    expect(c.passed).toBe(true);
    expect(c.stars).toBe(1);
    const again = core.criterionOf(input);
    expect(JSON.stringify(again)).toBe(JSON.stringify(c));
  });

  test('SSRT زیر کف ۸ گوی کامل‌شده نامعتبر است؛ حتی با نرخ ایست کامل و سه ستاره', () => {
    const seven = core.criterionOf(summaryOf({
      goRts: [400, 420, 440, 460, 480, 500, 520],
      ssdUsed: [250, 250, 300],
      stopSuccess: 12,
      stopFail: 0
    }));
    expect(seven.completedGo).toBe(7);
    expect(seven.stopRate).toBe(1);
    expect(seven.stars).toBe(3);
    expect(seven.ssrtValid).toBe(false);
    expect(seven.passed).toBe(false);
    const eight = core.criterionOf(summaryOf({
      goRts: [400, 420, 440, 460, 480, 500, 520, 540],
      ssdUsed: [250, 250, 300],
      stopSuccess: 12,
      stopFail: 0
    }));
    expect(eight.completedGo).toBe(8);
    expect(eight.medianGo).toBe(470);
    expect(eight.ssrtValid).toBe(true);
    expect(eight.passed).toBe(true);
  });

  test('ساختار: شاخهٔ انقضای گو زمان ثبت نمی‌کند، خلاصهٔ درونی شمار منقضی را دارد و صفحهٔ کودک و پلهٔ SSD دست‌نخورده است', () => {
    const endByWindow = bodyOf('endTrialByWindow');
    expect(endByWindow).toContain('session.noResponseGo += 1;');
    expect(endByWindow).not.toContain('goRts.push');
    expect(bodyOf('endTrialAfterResponse')).toContain('goRts.push');
    expect(ssJs).toContain('expiredGo: criterion.expiredGo');
    expect(ssJs).toContain("saveStore('last', record);");
    expect(ssJs).toContain("saveStore('best', record);");
    expect(ssJs).toContain('if (criterion.passed) {');
    expect(ssJs).toContain('criterion.passed && progress.unlocked > unlockedBefore');
    expect(ssJs).not.toMatch(/expiredGo[\s\S]{0,120}faNum/);
    expect(ssJs).toMatch(/Math\.min\(session\.ssd \+ SSD_STEP_MS/);
    expect(ssJs).toMatch(/Math\.max\(session\.ssd - SSD_STEP_MS/);
    expect(ssJs).toContain("var STORAGE_PREFIX = 'stop-signal-fa-';");
    expect(ssJs).toContain('var AGE_KEY = STORAGE_PREFIX + \'age\';');
    expect((ssHtml.match(/summary-row/g) ?? []).length).toBe(4);
    expect(ssHtml).toContain('توانستی در بعضی لحظه‌ها توقف کنی.');
    expect(ssCss).toContain('prefers-reduced-motion');
    for (const src of [ssJs, ssHtml, ssCss]) {
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
    }
    expect(ssJs).not.toMatch(/(^|\n)\s*\/\//);
    expect(ssHtml).not.toContain('<!--');
  });
});

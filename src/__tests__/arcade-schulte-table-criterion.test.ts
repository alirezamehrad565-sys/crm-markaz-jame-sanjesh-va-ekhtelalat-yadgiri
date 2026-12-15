import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema, SchulteTableCompletedMetricKeys } from '../domain/games/arcade-schema';

const ROOT = join(__dirname, '../..');
const schulteJs = readFileSync(join(ROOT, 'public/arcade/schulte-table-fa/js/schulte-table.js'), 'utf8');

type SchultePayloadInput = {
  wrongTaps?: number;
  correctTaps?: number;
  ageYears?: number | null;
  levelIndex?: number;
  detail?: Array<{ rt: number; err: number }>;
};

type SchultePayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    st_wrong_taps: number;
    st_detail: Array<{ rt: number; err: number }>;
    passed: number;
  };
};

type SchulteCoreApi = {
  GRID_SIZE: number;
  CELL_TOTAL: number;
  buildBoard: () => number[];
  accuracyOf: (correctTaps: number, wrongTaps: number) => number;
  buildPayload: (input: SchultePayloadInput) => SchultePayload;
};

const loadCore = (): SchulteCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', schulteJs)(box.module, undefined, undefined);
  const core = box.module.exports as SchulteCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('SchulteTableCore صادر نشد'); }
  return core;
};

const core = loadCore();

const sortedKeys = (value: object): string[] => Object.keys(value).sort();

describe('اتصال جدول شولته (schulte-table-fa) به پل نتیجه arcade — هسته خالص SchulteTableCore', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون هر فیلد زمانی و فقط ASCII', () => {
    const payload = core.buildPayload({ wrongTaps: 2, ageYears: 9 });
    expect(sortedKeys(payload)).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(sortedKeys(payload.metrics)).toEqual(['passed', 'st_detail', 'st_wrong_taps']);
    const json = JSON.stringify(payload);
    expect(json).not.toContain('duration_ms');
    expect(json).not.toMatch(/(duration|elapsed|seconds|timer|_ms)/i);
    expect(json).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(json).not.toMatch(/[^\u0000-\u007F]/);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('schulte-table-fa');
    expect(payload.level_index).toBe(1);
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی مرحلهٔ ۳ (استاندارد ۵×۵): ۲۵ ضربه درست و ۳ خطا → score_raw دقیقاً ۸۹', () => {
    /* correctTaps روی پایان مرحلهٔ ۳ پیش‌فرض ۲۵ است (هر عدد یک‌بار)؛ 25×100÷28 = 89.28 → 89 */
    const payload = core.buildPayload({ wrongTaps: 3, ageYears: 8, levelIndex: 3 });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'schulte-table-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 89,
      age_years: 8,
      metrics: { st_wrong_taps: 3, st_detail: [], passed: 1 }
    });
  });

  test('موج ۱.۲۸.۱۳ — طلایی مرحلهٔ ۱ (گرمایش ۳×۳): پاسخ پیش‌فرض ۹ خانه؛ ۳ خطا → ۹×۱۰۰÷۱۲ = ۷۵', () => {
    const payload = core.buildPayload({ wrongTaps: 3, ageYears: 4 });
    expect(payload.level_index).toBe(1);
    expect(payload.score_raw).toBe(75);
  });

  test('موج موتور تحلیل — سنجهٔ خانه-به-خانه st_detail: ورودی بی‌داده آرایهٔ خالی و ورودی کامل کلمپ می‌شود', () => {
    const empty = core.buildPayload({ wrongTaps: 0, ageYears: null });
    expect(empty.metrics.st_detail).toEqual([]);
    const filled = core.buildPayload({
      wrongTaps: 1,
      ageYears: null,
      detail: [{ rt: 1200, err: 1 }, { rt: 999999, err: 99 }, { rt: -5, err: 0 }]
    });
    expect(filled.metrics.st_detail).toEqual([{ rt: 1200, err: 1 }, { rt: 600000, err: 20 }, { rt: 0, err: 0 }]);
    expect(filled.metrics.st_detail.length).toBeLessThanOrEqual(30);
  });

  test('بارنامه طلایی با اسکما می‌پذیرد و پس از حذف کلیدهای بیگانه فقط st_* می‌ماند', () => {
    const payload = core.buildPayload({ wrongTaps: 3, ageYears: 8 });
    const parsed = ArcadeResultReportSchema.parse({ ...payload, duration_ms: 300000 });
    expect(parsed.game_slug).toBe('schulte-table-fa');
    expect(sortedKeys(parsed.metrics)).toEqual([...SchulteTableCompletedMetricKeys].sort());
    expect(parsed.metrics.st_wrong_taps).toBe(3);
    expect(parsed.metrics.passed).toBe(1);
  });

  test('پایان موفق بدون سنجه اجباری رد می‌شود؛ ناتمام بدون سنجه می‌پذیرد', () => {
    const payload = core.buildPayload({ wrongTaps: 1, ageYears: null });
    const incomplete = { ...payload, duration_ms: 1000, metrics: { st_wrong_taps: 1 } };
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

  test('دامنه اسکما: score_raw همیشه ۰ تا ۱۰۰ و خطا گیر می‌افتد در سقف ۲۰۰', () => {
    expect(core.buildPayload({ wrongTaps: 500 }).metrics.st_wrong_taps).toBe(200);
    const maxWrong = core.buildPayload({ wrongTaps: 200, ageYears: null });
    /* مرحلهٔ ۱ (۳×۳): ۹×۱۰۰÷۲۰۹ = ۴٫۳ → ۴ */
    expect(maxWrong.score_raw).toBe(4);
    expect(maxWrong.age_years).toBeNull();
    expect(maxWrong.metrics.st_wrong_taps).toBeGreaterThanOrEqual(0);
    expect(maxWrong.metrics.st_wrong_taps).toBeLessThanOrEqual(200);
    /* همان خطا در مرحلهٔ ۳ (۵×۵): 25×100÷225 = ۱۱٫۱۱ → ۱۱ */
    expect(core.buildPayload({ wrongTaps: 200, ageYears: null, levelIndex: 3 }).score_raw).toBe(11);
    const zeroAccuracy = core.buildPayload({ wrongTaps: 3, correctTaps: 0 });
    expect(zeroAccuracy.score_raw).toBe(0);
    const badAge = core.buildPayload({ wrongTaps: 1, ageYears: 99 });
    expect(badAge.age_years).toBeNull();
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: SchultePayloadInput = { wrongTaps: 4, correctTaps: 25, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});

describe('تخته ۵×۵ — buildBoard و ثابت‌های شبکه', () => {
  test('GRID_SIZE دقیقاً ۵ پین شده است و CELL_TOTAL برابر ۲۵', () => {
    expect(core.GRID_SIZE).toBe(5);
    expect(core.CELL_TOTAL).toBe(25);
  });

  test('buildBoard دقیقاً ۲۵ عدد یکتای ۱ تا ۲۵ می‌دهد (درهم‌ریخته، نه صعودی)', () => {
    const board = core.buildBoard();
    expect(board).toHaveLength(25);
    expect(new Set(board).size).toBe(25);
    const ascending = Array.from({ length: 25 }, (_, i) => i + 1);
    expect([...board].sort((a, b) => a - b)).toEqual(ascending);
    for (const value of board) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(25);
    }
    expect(board).not.toEqual(ascending);
  });

  test('دو تخته پشت‌سرهم درهم‌ریخته می‌شوند — چندجموعه‌ای برابر با طول ۲۵', () => {
    const first = core.buildBoard();
    const second = core.buildBoard();
    expect(first).toHaveLength(25);
    expect(second).toHaveLength(25);
    expect([...first].sort((a, b) => a - b)).toEqual([...second].sort((a, b) => a - b));
  });
});

describe('دقت درصدی و صداقت بی‌تایمر', () => {
  test('accuracyOf: بی‌خطا و حالت خالی ۱۰۰ می‌دهد؛ طلایی ۲۵/۲۸ دقیقاً ۸۹', () => {
    expect(core.accuracyOf(25, 0)).toBe(100);
    expect(core.accuracyOf(0, 0)).toBe(100);
    expect(core.accuracyOf(25, 3)).toBe(89);
    expect(core.accuracyOf(25, 25)).toBe(50);
    expect(core.accuracyOf(1, 3)).toBe(25);
    expect(core.accuracyOf(25, 75)).toBe(25);
  });

  test('صداقت بی‌تایمر: نه بهترین‌زمان، نه حلقه تایمر، نه نمایش اعشاری زمان — گزارش دقیقاً یک‌بار', () => {
    expect(schulteJs).not.toContain('bestTime');
    expect(schulteJs).not.toContain('setInterval(');
    expect(schulteJs).not.toMatch(/toFixed\s*\(/);
    expect(schulteJs).not.toContain('duration_ms');
    expect((schulteJs.match(/ArcadeBridge\.report/g) ?? [])).toHaveLength(1);
  });

  test('الگوی repo: ارقام فارسی faNum، کلید سن اختصاصی، شروع پل و بارنامه هسته خالص', () => {
    expect(schulteJs).toContain('var FA_DIGITS');
    expect(schulteJs).toContain('function faNum(');
    expect(schulteJs).toContain('"schulte-table-fa-age"');
    expect(schulteJs).toContain('readAgeFromUrl');
    expect(schulteJs).toContain('window.ArcadeBridge && window.ArcadeBridge.begin()');
    expect(schulteJs).toContain('window.ArcadeBridge && window.ArcadeBridge.report(SchulteTableCore.buildPayload(');
    expect(schulteJs).toContain('module.exports = SchulteTableCore');
    expect(schulteJs).toContain('game_slug: "schulte-table-fa"');
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان جدول شولته (entryLevelNum)', () => {
  const entryOf = (core as SchulteCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(2);
    expect(entryOf(8)).toBe(3);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(5);
    expect(entryOf(11)).toBe(6);
    expect(entryOf(12)).toBe(7);
    expect(entryOf(15)).toBe(10);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — گزینهٔ مرحلهٔ بعد ----------
   حکم: «وقتی بازی تموم میشه و مرحله بعد باز میشه باید گزینه مرحله بعد هم بیاد نه فقط گزینه دوباره».
   دکمهٔ «مرحلهٔ بعد» فقط هنگام گشایشِ تازه و درون سقف سنی دیده می‌شود؛ قرارداد بی‌تایمر و بی‌بهترین‌زمان پابرجاست. */
describe('موج بازخورد خانم زمان‌زاری — جدول شولته', () => {
  test('دکمهٔ مرحلهٔ بعد در پایان دور، هم‌مقیاس با گشایش سنی', () => {
    expect(schulteJs).toContain('nextBtn: document.getElementById("st-next")');
    expect(schulteJs).toContain('els.nextBtn.hidden = !(unlockedNow > unlockedBefore && unlockedNow <= ageCap());');
    expect(schulteJs).toContain('refreshOpen();');
  });
});

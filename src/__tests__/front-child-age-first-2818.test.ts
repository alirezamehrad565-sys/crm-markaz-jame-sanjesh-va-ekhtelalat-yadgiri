/*
  آزمون موج ۱.۲۸.۱۸ — سن‌محور: آغاز از پلهٔ هم‌سن («سن دانش‌آموز رو از پروفایلش داریم...
  نردبان بازی ها رو مناسب تر کن از اسان به سخت ... از نردبان و متناسب سنش بازی رو شروع کنه»)
  همه ادعاها رفتاری‌اند و از توابع خالص صادرشده می‌آیند:
    - session-mode.js: childAgeOf فقط از تاریخ تولد می‌خواند؛ پل پایه→سن (child-grade.js)
      از بخش بازی‌ها برداشته شد — فایل و ایمپورت و فراخوانی صفر شده‌اند.
    - بازی‌های نردبان‌دار: تابع خالص entryLevelNum(age) — نخستین پلهٔ هم‌سن (minAge ≥ سن−۲)
      با کلامپ به سقف سنی؛ رفتار کامل در آزمون‌های criterion همین بازی‌ها صادر و آزموده می‌شود.
    - قطار افکار: startDifficultyOf(age) پیش‌گزینش دشواری منو.
    - شمارش مکعب‌ها: رفع کرش واقعی ageCapOf روی LEVELS ناشناخته در حوزهٔ ui.
    - اسکیما: همگامی levelMax نُه بازی عمیق‌شده (میراث موج ۱.۲۸.۱۷ — پابرجا).
  قاعدهٔ عددها: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
  ادامهٔ پیشرفت همیشه برنده است — آغاز فقط کفِ سن است، نه سقفِ راه.
*/
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const sessionJs = readFileSync(join(ROOT, 'public/assets/js/views/session-mode.js'), 'utf8');
const trailJs = readFileSync(join(ROOT, 'public/arcade/trail-fa/js/trail.js'), 'utf8');
const frogJs = readFileSync(join(ROOT, 'public/arcade/frog-memory-fa/js/frog-memory.js'), 'utf8');
const countingJs = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes.js'), 'utf8');
const countingUiJs = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes-ui.js'), 'utf8');
const trainCoreJs = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/js/train-core.js'), 'utf8');
const trainAppJs = readFileSync(join(ROOT, 'public/arcade/train-of-thoughts-fa/js/train-app.js'), 'utf8');
const schemaTs = readFileSync(join(ROOT, 'src/domain/games/arcade-schema.ts'), 'utf8');

describe('سن‌محور — بخش بازی‌ها فقط از تاریخ تولد می‌خواند (حذف لایهٔ پایهٔ تحصیلی)', () => {
  it('childAgeOf تنها از تولد می‌خواند و هیچ اثری از پل پایه→سن در نشست درمانگر نیست', () => {
    expect(sessionJs).toContain('return ageYearsOf(state.childBirthDate);');
    expect(sessionJs).not.toContain('gradeAgeOf');
    expect(sessionJs).not.toContain('from \'../child-grade.js\'');
  });

  it('پایهٔ دانش‌آموز همچنان از رکورد برداشت می‌شود — اما فقط دادهٔ پروفایل، نه سنِ نردبان', () => {
    expect(sessionJs).toContain('state.childGrade = s.grade ?? null;');
  });

  it('پروندهٔ پل پایه→سن حذف شده است', () => {
    expect(existsSync(join(ROOT, 'public/assets/js/child-grade.js'))).toBe(false);
  });
});

describe('آغاز سنی نردبان — تابع خالص entryLevelNum در بازی‌های بی‌پین و درون‌روند', () => {
  it('سه بازی درون‌روند تابع آغاز سنی را دارند و آغاز از پلهٔ هم‌سن می‌آید', () => {
    expect(trailJs).toContain('function entryLevelNum(age)');
    expect(trailJs).toContain('entryLevelNum(CHILD_AGE) - 1');
    expect(frogJs).toContain('function entryLevelNum(age)');
    expect(frogJs).toContain('session.level = entry;');
    expect(countingUiJs).toContain('function entryLevelNum(age)');
    expect(countingUiJs).toContain('S.level = entryLevelNum(CHILD_AGE);');
  });

  it('سقف سن‌گوش درون‌روند پابرجاست (میراث موج ۱.۲۸.۱۷)', () => {
    expect(trailJs).toContain('function runTotalOf()');
    expect(frogJs).toContain('function runCapOf()');
    expect(countingUiJs).toContain('function runTotalOf()');
    expect((countingJs.match(/minAge: \d+/g) ?? []).length).toBe(11);
  });

  it('رفع کرش واقعی شمارش مکعب‌ها: LEVELS در حوزهٔ ui از هسته خوانده می‌شود', () => {
    expect(countingUiJs).toContain('var LEVELS = core.LEVELS;');
  });

  it('قطار افکار: پیش‌گزینش دشواری از سن — تابع خالص در هسته و مصرف در منو', () => {
    expect(trainCoreJs).toContain('function startDifficultyOf(age)');
    expect(trainAppJs).toContain('state.difficulty = C.startDifficultyOf(CHILD_AGE);');
  });
});

describe('همگامی اسکیما با نردبان‌های تازه — arcade-schema.ts (میراث موج ۱.۲۸.۱۷)', () => {
  it('سقف مرحلهٔ نُه بازی عمیق‌شده عین نردبان‌های موج ۱.۲۸.۱۷ است', () => {
    expect(schemaTs).toContain("levelMax: 10, levelMessage: 'شماره مرحله جدول شولته باید ۱ تا ۱۰ باشد'");
    expect(schemaTs).toContain("levelMax: 9, levelMessage: 'شماره مرحله شولته چرخان باید ۱ تا ۹ باشد'");
    expect(schemaTs).toContain("levelMax: 10, levelMessage: 'شماره مرحله توقف در ده ثانیه باید ۱ تا ۱۰ باشد'");
    expect(schemaTs).toContain("levelMax: 13, levelMessage: 'شماره مرحله دنبال‌رو باید ۱ تا ۱۳ باشد'");
    expect(schemaTs).toContain("levelMax: 11, levelMessage: 'شماره مرحله چراغ واکنش باید ۱ تا ۱۱ باشد'");
    expect(schemaTs).toContain("levelMax: 11, levelMessage: 'شماره مرحله نگهبان توجه باید ۱ تا ۱۱ باشد'");
    expect(schemaTs).toContain("levelMax: 14, levelMessage: 'شماره مرحله پرش قورباغه باید ۱ تا ۱۴ باشد'");
    expect(schemaTs).toContain("levelMax: 11, levelMessage: 'شماره مرحله شمارش مکعب‌ها باید ۱ تا ۱۱ باشد'");
    expect(schemaTs).toContain("levelMax: 11, levelMessage: 'شماره مرحله مسیر پیوند باید ۱ تا ۱۱ باشد'");
  });
});

/*
  آزمون موج ۱.۲۸.۱۷ — لایه پایه‌محور نردبان («نردبان عمیق‌تر مناسب همه گروه‌های سنی و همه پایه‌ها»)
  همه ادعاها رفتاری‌اند و از توابع خالص صادرشده می‌آیند:
    - child-grade.js: GRADE_AGE_ROWS / gradeAgeOf — پایهٔ تحصیلی → سالِ آغازِ باند سنی (کف باند)
    - session-mode.js: اتصال childAgeOf به gradeAgeOf و برداشت grade از pickStudent/resolveChildName
    - بازی‌های سه‌گانهٔ درون‌روند (trail/frog/counting): سقف سن‌گوش درون‌روند — grep سورس
    - اسکیما: همگامی levelMax نُه بازی عمیق‌شده با نردبان‌های تازه
  قاعدهٔ عددها: کف باند سنی هر پایه — دانش‌آموزِ درونِ پایه دست‌کم هم‌سالِ ورود همان پایه است؛
  کف هرگز بیش‌نمایی نمی‌کند. تاریخ تولد همیشه برنده است؛ پایه فقط جایگزینِ نبودِ تولد است.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-ignore
import { GRADE_AGE_ROWS, gradeAgeOf } from '../../public/assets/js/child-grade.js';

const ROOT = join(__dirname, '../..');
const sessionJs = readFileSync(join(ROOT, 'public/assets/js/views/session-mode.js'), 'utf8');
const trailJs = readFileSync(join(ROOT, 'public/arcade/trail-fa/js/trail.js'), 'utf8');
const frogJs = readFileSync(join(ROOT, 'public/arcade/frog-memory-fa/js/frog-memory.js'), 'utf8');
const countingJs = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes.js'), 'utf8');
const countingUiJs = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes-ui.js'), 'utf8');
const schemaTs = readFileSync(join(ROOT, 'src/domain/games/arcade-schema.ts'), 'utf8');

const gradeOf = gradeAgeOf as (grade: unknown) => number | null;

describe('پل پایهٔ تحصیلی به سال سن — gradeAgeOf (کف باند سنی هر پایه)', () => {
  it('هفت پایهٔ قراردادی دانش‌آموز دقیقاً به کف باند سنی خودشان می‌رسند', () => {
    expect(GRADE_AGE_ROWS.map((r: { age: number }) => r.age)).toEqual([5, 6, 7, 8, 9, 10, 11]);
    expect(gradeOf('پیش‌دبستانی')).toBe(5);
    expect(gradeOf('اول')).toBe(6);
    expect(gradeOf('دوم')).toBe(7);
    expect(gradeOf('سوم')).toBe(8);
    expect(gradeOf('چهارم')).toBe(9);
    expect(gradeOf('پنجم')).toBe(10);
    expect(gradeOf('ششم')).toBe(11);
  });

  it('نرمال‌سازی ورودی: نیم‌فاصله/کشیده/فاصلهٔ سر و ته و «ي/ك» عربی بی‌اثرند', () => {
    expect(gradeOf('پیش‌دبستانی\u200C')).toBe(5);
    expect(gradeOf(' \u0634\u0634\u0645 ')).toBe(11);
    expect(gradeOf('\u0634\u0634\u0645')).toBe(11);
  });

  it('ورودی ناشناخته/نامعتبر → null (بی‌سن = همهٔ پله‌ها، عین رفتار امروز)', () => {
    expect(gradeOf('هفتم')).toBeNull();
    expect(gradeOf('')).toBeNull();
    expect(gradeOf(null)).toBeNull();
    expect(gradeOf(undefined)).toBeNull();
    expect(gradeOf(7)).toBeNull();
    expect(gradeOf(['اول'])).toBeNull();
  });

  it('همهٔ پایه‌ها در دامنهٔ خوانش age بازی‌ها (۳..۱۵) می‌مانند', () => {
    for (const row of GRADE_AGE_ROWS) {
      expect(row.age).toBeGreaterThanOrEqual(3);
      expect(row.age).toBeLessThanOrEqual(15);
    }
  });
});

describe('اتصال پایه به نشست درمانگر — session-mode.js', () => {
  it('childAgeOf نخست از تاریخ تولد و در نبودش از پایه می‌خواند', () => {
    expect(sessionJs).toContain("import { gradeAgeOf } from '../child-grade.js';");
    expect(sessionJs).toContain('const age = ageYearsOf(state.childBirthDate);');
    expect(sessionJs).toContain('return gradeAgeOf(state.childGrade);');
  });

  it('پایه از رکورد دانش‌آموز برداشت می‌شود — pickStudent و resolveChildName و ذخیره/بازیابی live', () => {
    expect(sessionJs).toContain('state.childGrade = s.grade ?? null;');
    expect(sessionJs).toContain('state.childGrade = state.childGrade ?? found.grade ?? null;');
    expect(sessionJs).toContain('childGrade: state.childGrade');
    expect(sessionJs).toContain('state.childGrade = saved.childGrade ?? null;');
  });
});

describe('سقف سن‌گوش درون‌روند در سه بازی بی‌پینِ پیشین — trail / frog / counting', () => {
  it('مسیر پیوند: ageCap روی minAge پله‌ها و نقشهٔ سن‌گوش', () => {
    expect(trailJs).toContain('function ageCap()');
    expect(trailJs).toContain('function runTotalOf()');
    expect(trailJs).toContain('if (session.level + 1 >= runTotalOf())');
    expect(trailJs).toMatch(/minAge: 4[\s\S]*minAge: 5[\s\S]*minAge: 6[\s\S]*minAge: 7/);
  });

  it('پرش قورباغه: LEVEL_MIN_AGE باندی و سقف درون‌روند runCapOf', () => {
    expect(frogJs).toContain('var LEVEL_MIN_AGE = [4, 4, 4, 6, 6, 6, 8, 8, 8, 10, 10, 10, 11, 12];');
    expect(frogJs).toContain('function runCapOf()');
    expect(frogJs).toContain('session.level >= runCapOf()');
  });

  it('شمارش مکعب‌ها: پین سنی همهٔ ردیف‌ها و runTotalOf در گردش دور', () => {
    expect((countingJs.match(/minAge: \d+/g) ?? []).length).toBe(11);
    expect(countingUiJs).toContain('function runTotalOf()');
    expect(countingUiJs).toContain('if (S.level < runTotalOf())');
    expect(countingUiJs).toContain('if (S.level > runTotalOf())');
  });
});

describe('همگامی اسکیما با نردبان‌های تازه — arcade-schema.ts', () => {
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

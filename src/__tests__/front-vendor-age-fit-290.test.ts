/*
  آزمون موج ۱.۲۹.۰ — ممیزی تناسب سنی وندور (نیمهٔ وندورِ «نردبان بر اساس سن پروفایل»)
  فرمان کارفرما: «برو موج بعدی و تکمیل نردبان بر اساس سن پروفایل دانش آموز».

  قرارداد تازهٔ دائمی (§۱۵ سند نقد پله کودک):
    هر تمرین وندور که پنجرهٔ مرکزش به ۷ سال یا پایین‌تر باز است یا بی‌پنجره است (همه سنین)،
    اگر شروع وندورش ۲ یا بالاتر باشد باید در نقشهٔ آغاز ≤۷ (PIN_START_LEVELS) پین داشته باشد —
    وگرنه کودکِ مرزِ پنجره عین شروع بزرگسال می‌گرفت. resources استثنای سند است (§۴-۹ — تمرین
    ابزاری، نه درمانی) و reading با پنجرهٔ ۸+ از قاعده بیرون است.

  سه ادعای ماشینی:
    ① قاعدهٔ تناسب — فهرست نقض باید همیشه تهی بماند (موج ۱.۲۹.۰ با پین math→۱ سبز شد).
    ② «پین هرگز بالا نمی‌کشد» — هر پین ≤ شروع وندور همان تمرین.
    ③ پین یتیم ممنوع — هر کلید نقشه‌های آغاز/میانه باید در باندل وندور موجود باشد.

  روش: استخراج جدول شروع وندور با عبارت باقاعده از هر دو تکهٔ باندل (نام‌های محتواتضمینی —
  با glob خوانده می‌شوند تا ارتقای وندور گیت را نکند) + پنجره‌های مرکز رفتاری از sdAgeBandOf
  + نقشه‌ها با شیم module.exports (الگوی front-child-levels-158).
  ادعاها همه مشتق‌شده‌اند (toEqual/toBe) — صفر پین سورس تازه؛ گیت ratchet دست‌نخورده می‌ماند.
*/
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-ignore
import { sdAgeBandOf } from '../../public/assets/js/rehacom.js';

const ROOT = join(__dirname, '../..');
const SD_ASSETS = join(ROOT, 'public/play/sd/assets');

const chunkOf = (prefix: string): string => {
  const names = readdirSync(SD_ASSETS).filter((n) => n.startsWith(prefix) && n.endsWith('.js'));
  expect(names.length, `دقیقاً یک تکهٔ ${prefix} در باندل وندور`).toBe(1);
  return readFileSync(join(SD_ASSETS, names[0]), 'utf8');
};

const exercisesJs = chunkOf('exercises-');
const spanJs = chunkOf('span-');

/* استخراج جدول شروع وندور: هر ورودی تمرین «id:`X`,icon:`...`» دارد و levels آن در همان
   ورودی پیش از run می‌آید؛ span در تکهٔ خودش است (min/max آن متغیر کوتاه‌شده است ولی
   start عدد لخت دارد). */
const VENDOR_STARTS: Record<string, number> = {};
for (const chunk of [exercisesJs, spanJs]) {
  for (const m of chunk.matchAll(/id:`(\w+)`,icon:/g)) {
    const lv = /levels:\{min:[^,]+,max:[^,]+,start:(\d+)\}/.exec(chunk.slice(m.index, m.index + 800));
    if (lv) VENDOR_STARTS[m[1]] = Number(lv[1]);
  }
}

type PinModule = {
  pinStartLevelOf: (exId: unknown, age: unknown) => number | null;
  PIN_START_LEVELS: Record<string, number>;
  MID_START_LEVELS: Record<string, number>;
};
const uiJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-fa-ui.js'), 'utf8');
const moduleShim = { exports: {} as PinModule };
new Function('module', 'exports', uiJs)(moduleShim, moduleShim.exports);
const pinOf = moduleShim.exports.pinStartLevelOf;
const PIN_MAP = moduleShim.exports.PIN_START_LEVELS;
const MID_MAP = moduleShim.exports.MID_START_LEVELS;

/* استثنای سند: تمرین ابزاری (§۴-۹ سند نقد) — درمانی نیست و پین آغاز نمی‌گیرد */
const RULE_EXEMPT = new Set(['resources']);

describe('موج ۱.۲۹.۰ — ممیزی تناسب سنی وندور (پایان‌بندی نردبان بر اساس سن پروفایل)', () => {
  it('استخراج باندل: دقیقاً ۴۰ تمرین با شروع عددی لخت — صحت مأخذ گیت', () => {
    const ids = Object.keys(VENDOR_STARTS);
    expect(ids.length).toBe(40);
    for (const id of ids) {
      expect(Number.isInteger(VENDOR_STARTS[id]), `شروع عددی ${id}`).toBe(true);
      expect(VENDOR_STARTS[id] >= 1 && VENDOR_STARTS[id] <= 5, `شروع در بازهٔ ۱..۵ برای ${id}`).toBe(true);
    }
  });

  it('مأخذ سوراخ ثبت است: math شروع ۲ · radar شروع ۱ · reading شروع ۱ (موج ۱.۳۰.۹ بازخورد خانم زمان‌زاری — متن‌ها برای خوانندهٔ ضعیف، آغاز از ۹۰wpm) · span شروع ۴', () => {
    expect(VENDOR_STARTS['math']).toBe(2);
    expect(VENDOR_STARTS['radar']).toBe(1);
    expect(VENDOR_STARTS['reading']).toBe(1);
    expect(VENDOR_STARTS['span']).toBe(4);
  });

  it('قاعدهٔ تناسب — هر تمرین «قابل اجرا در ≤۷» با شروع وندور ۲+ باید پین آغاز داشته باشد (نقض = تهی)', () => {
    const violations: string[] = [];
    for (const [id, start] of Object.entries(VENDOR_STARTS)) {
      if (RULE_EXEMPT.has(id) || start < 2) continue;
      const band = sdAgeBandOf('sd-' + id + '-fa') as { min: number; max: number } | null;
      const reachableAt7 = band === null || band.min <= 7;
      if (reachableAt7 && !(id in PIN_MAP)) violations.push(`${id}(start=${start})`);
    }
    expect(violations).toEqual([]);
  });

  it('پین هرگز بالا نمی‌کشد — هر پین ≤ شروع وندور همان تمرین', () => {
    const violations: string[] = [];
    for (const [id, pin] of Object.entries(PIN_MAP)) {
      const start = VENDOR_STARTS[id];
      if (start === undefined || pin > start) violations.push(`${id}(pin=${pin},start=${start})`);
    }
    expect(violations).toEqual([]);
  });

  it('پین یتیم ممنوع — کلیدهای هر دو نقشه در باندل وندور موجودند', () => {
    const orphans = Object.keys(PIN_MAP)
      .concat(Object.keys(MID_MAP))
      .filter((id) => !(id in VENDOR_STARTS));
    expect(orphans).toEqual([]);
  });

  it('رفتار مرز: math در ۷ پین ۱ و در ۸ بدون پین؛ reading و resources هیچ‌گاه پین نمی‌گیرند', () => {
    expect(pinOf('math', 7)).toBe(1);
    expect(pinOf('math', 8)).toBeNull();
    expect(pinOf('reading', 6)).toBeNull();
    expect(pinOf('resources', 6)).toBeNull();
  });
});

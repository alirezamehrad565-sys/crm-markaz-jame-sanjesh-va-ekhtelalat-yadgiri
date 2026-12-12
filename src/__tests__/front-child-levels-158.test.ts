/*
  آزمون موج ۱.۲۷.۱۵۸ — بافت سن پل، CL-1 (پین سطح شروع وندور) و CL-2 (سقف مؤثر آزمود)
  الگوی front-*-logic: همه ادعاها رفتاری‌اند و از توابع خالص صادرشده می‌آیند —
    - session-child-plan.js: capMinutesOf / childAgeUrlOf / childAgeOfUrl (هم‌منبع نشست و اجراگر خانواده)
    - session-mode.js: frameSrcFor با سن + activityMinutesOf (بانک مدت)
    - sd-fa-ui.js بخش ۵: pinStartLevelOf / pinnedStartLevelOf با شیم module.exports (الگوی sd-fa-results)
    - fam-runner.js: ثابت‌های کارت مکث آرامِ کودک
  نقشه پین هم‌بیت با سند نقد (docs/games/design/CHILD-LEVELS-CRITIQUE.fa.md §۳/§۴/§۵) آزموده می‌شود.
  صفر پین سورس تازه — گیت ratchet دست‌نخورده می‌ماند.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-ignore
import { capMinutesOf, childAgeUrlOf, childAgeOfUrl } from '../../public/assets/js/session-child-plan.js';
// @ts-ignore
import { frameSrcFor, activityMinutesOf } from '../../public/assets/js/views/session-mode.js';
// @ts-ignore
import { CAP_PAUSE_TITLE, CAP_PAUSE_MESSAGE, CAP_PAUSE_MS } from '../../public/fam-session/fam-runner.js';

const ROOT = join(__dirname, '../..');
const DOC = readFileSync(join(ROOT, 'docs/games/design/CHILD-LEVELS-CRITIQUE.fa.md'), 'utf8');
const uiJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-fa-ui.js'), 'utf8');
const bootJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-fa-boot.js'), 'utf8');
const redirectJs = readFileSync(join(ROOT, 'public/play/sd/assets/sd-redirect.js'), 'utf8');

const capOf = capMinutesOf as (age: unknown, minutesRange: unknown, slotKind: unknown) => number | null;
const ageUrlOf = childAgeUrlOf as (src: unknown, age: unknown) => string;
const ageOfUrl = childAgeOfUrl as (src: unknown) => number | null;
const frameSrc = frameSrcFor as (seq: unknown, token: string, index: number, age?: number | null) => string;
const minutesOf = activityMinutesOf as (item: unknown) => [number, number] | null;

type PinModule = {
  pinStartLevelOf: (exId: unknown, age: unknown) => number | null;
  pinnedStartLevelOf: (current: unknown, pin: number) => number;
  childAgeContextOf: () => number | null;
  PIN_START_LEVELS: Record<string, number>;
  MID_START_LEVELS: Record<string, number>;
};
const moduleShim = { exports: {} as PinModule };
new Function('module', 'exports', uiJs)(moduleShim, moduleShim.exports);
const pinOf = moduleShim.exports.pinStartLevelOf;
const pinApplyOf = moduleShim.exports.pinnedStartLevelOf;
const PIN_MAP = moduleShim.exports.PIN_START_LEVELS;
const MID_MAP = moduleShim.exports.MID_START_LEVELS;

const FA_LEVEL = (n: number): string => (n === 1 ? '۱' : '۲');

describe('CL-1 — نقشه پین سطح شروع (sd-fa-ui.js بخش ۵) هم‌بیت با سند نقد', () => {
  /* موج ۱.۲۷.۱۶۷ — ردیف تازه binding→۱ (§۲-۱۳ سند؛ فرمان کارفرما «پله مخصوص بچه ۴-۵ ساله»)
     موج ۱.۲۸.۱۴ — تکمیل نردبان آسان وندور به دستور کارفرما «رو نردبان بقیه بازی ها هم کار کن»:
     هفت تمرین با ردیف سند «آغاز = سطح ۱» و شروع پیش‌فرض وندور ۲ (path بدون ردیف سند)
     موج ۱.۲۸.۱۵ — پین ماندن clash→۱ (§۲-۶ سند؛ «برو سراغ دیگر بازی ها و نردبان اون ها رو درست کن») */
  const EXPECTED_MAP: Record<string, number> = {
    digits: 2, grid: 2, binding: 1, span: 1, memoria: 1, nonogram: 1, tangram: 1,
    crackTheCode: 1, game2048: 1, towers: 1, anagrams: 1, rhythm: 1,
    swipePattern: 1, tapSeq: 1,
    path: 1, sorting: 1, vault: 1, pairs: 1, stories: 1, matrix: 1, dots: 1,
    clash: 1, math: 1
  };

  it('نقشه صادرشده عین ۲۳ ردیف «پین سطح X» سند است — نه کمتر نه بیشتر', () => {
    expect(PIN_MAP).toEqual(EXPECTED_MAP);
    expect(Object.keys(PIN_MAP).length).toBe(23);
  });

  it('هر ردیف نقشه در بخش همان تمرین از سند «پین سطح ۱ یا ۲» دارد — هم‌بیت با متن سند', () => {
    const sections = DOC.split(/\n(?=### )/);
    for (const [exId, level] of Object.entries(EXPECTED_MAP)) {
      const sec = sections.find((s) => s.startsWith('### ') && s.includes(`(${exId})`));
      expect(sec, `سند نقد، بخش تمرین ${exId} یافت نشود`).toBeTruthy();
      expect(sec!, `پین سطح ${exId}`).toContain(`پین سطح ${FA_LEVEL(level)}`);
      expect(sec!, `پین ناهم‌سطح ${exId}`).not.toContain(`پین سطح ${FA_LEVEL(level === 1 ? 2 : 1)}`);
    }
  });

  it('سند دقیقاً ۴۰ بخش تمرین وندور دارد و ۲۳ بخش «پین سطح» — ردیف‌های تثبیت بدون پینِ آغاز سطح نمی‌گیرند', () => {
    const vendorSections = DOC.split(/\n(?=### )/).filter((s) => /^### [۲۳۴۵]-/.test(s));
    const pinned = vendorSections.filter((s) => s.includes('پین سطح'));
    expect(vendorSections.length).toBe(40);
    expect(pinned.length).toBe(23);
    for (const exId of ['reaction', 'reflex', 'flanker', 'gonogo', 'msit', 'switch', 'echo', 'odd', 'rotate', 'crossMove', 'dualTask', 'reading', 'resources']) {
      const sec = vendorSections.find((s) => s.includes(`(${exId})`));
      expect(sec, `بخش ${exId}`).toBeTruthy();
      expect(sec!, `ردیف ${exId} پین سطح ندارد`).not.toContain('پین سطح');
    }
  });

  it('موج ۱.۲۹.۰ — ردیف math→۱: فقط ≤۷ سال و مرز پنجرهٔ ۷+ صادق است', () => {
    expect(pinOf('math', 7)).toBe(1);
    expect(pinOf('math', 6)).toBe(1);
    expect(pinOf('math', 8)).toBeNull();
    expect(pinOf('math', 10)).toBeNull();
    expect(pinApplyOf(4, 1)).toBe(1);
  });

  it('شرط سن: پین آغاز فقط برای کودک ≤۷ سال — مرز ۷/۸ صادق است (۸ به باند میانه می‌رود)', () => {
    expect(pinOf('digits', 7)).toBe(2);
    expect(pinOf('digits', 8)).toBeNull();
    expect(pinOf('span', 6)).toBe(1);
    expect(pinOf('span', 7)).toBe(1);
    expect(pinOf('span', 8)).toBe(3);
    expect(pinOf('tangram', 7)).toBe(1);
    expect(pinOf('tangram', 8)).toBeNull();
  });

  it('موج ۱.۲۷.۱۶۷ — ردیف binding→۱: فقط ≤۷ سال و سطح ۱', () => {
    expect(pinOf('binding', 4)).toBe(1);
    expect(pinOf('binding', 7)).toBe(1);
    expect(pinOf('binding', 8)).toBeNull();
    expect(pinOf('binding', null)).toBeNull();
    expect(pinApplyOf(3, 1)).toBe(1);
    expect(pinApplyOf(1, 1)).toBe(1);
  });

  it('سن نامعتبر: بی‌سن، اعشاری، صفر و منفی — بدون پین', () => {
    expect(pinOf('digits', null)).toBeNull();
    expect(pinOf('digits', undefined)).toBeNull();
    expect(pinOf('digits', 6.5)).toBeNull();
    expect(pinOf('digits', 0)).toBeNull();
    expect(pinOf('digits', -1)).toBeNull();
    expect(pinOf('digits', '6')).toBeNull();
  });

  it('تمرین‌های بیرون نقشه حتی برای ۶ سال پین نمی‌گیرند (فلنکر/برو-نرو/پژواک/تندخوانی) — clash از ۱.۲۸.۱۵ در نقشه است', () => {
    for (const exId of ['flanker', 'gonogo', 'echo', 'reaction', 'reading', 'resources']) {
      expect(pinOf(exId, 6)).toBeNull();
    }
    expect(pinOf('clash', 6)).toBe(1);
    expect(pinOf('', 6)).toBeNull();
    expect(pinOf(null, 6)).toBeNull();
  });

  it('اعمال پین فقط پایین‌کشیدن است: سطح فعلی بالاتر → پین؛ پایین‌تر → دست‌نخورده؛ نبود → پین', () => {
    expect(pinApplyOf(5, 2)).toBe(2);
    expect(pinApplyOf(3, 2)).toBe(2);
    expect(pinApplyOf(2, 2)).toBe(2);
    expect(pinApplyOf(1, 2)).toBe(1);
    expect(pinApplyOf(undefined, 2)).toBe(2);
    expect(pinApplyOf(null, 2)).toBe(2);
    expect(pinApplyOf('4', 2)).toBe(2);
  });
});

describe('CL-10 — باند میانهٔ ۸–۱۰ سال (موج ۱.۲۸.۱۵): کودک ۸–۱۰ ساله عین شروع بزرگسال وندور نمی‌گیرد', () => {
  /* دستور کارفرما: «برو سراغ دیگر بازی ها و نردبان اون ها رو درست کن» — جدول باندل
     (استخراج موج ۱.۲۸.۱۵): span min=3/max=9/start=4 · nonogram min=1/max=8/start=3؛
     میانهٔ سند: span = ۳ (§۳-۴)، nonogram = ۲ (§۴-۳) — فقط پایین‌کشیدن، هرگز بالا. */
  it('نقشه میانه صادرشده عین دو ردیف سند است — نه کمتر نه بیشتر', () => {
    expect(MID_MAP).toEqual({ span: 3, nonogram: 2 });
    expect(Object.keys(MID_MAP).length).toBe(2);
  });

  it('مرز باند: ۸/۹/۱۰ میانه؛ ۷ آغاز؛ ۱۱ و بی‌سن بدون پین', () => {
    expect(pinOf('span', 8)).toBe(3);
    expect(pinOf('span', 9)).toBe(3);
    expect(pinOf('span', 10)).toBe(3);
    expect(pinOf('span', 11)).toBeNull();
    expect(pinOf('span', null)).toBeNull();
    expect(pinOf('nonogram', 8)).toBe(2);
    expect(pinOf('nonogram', 10)).toBe(2);
    expect(pinOf('nonogram', 11)).toBeNull();
  });

  it('تمرین‌هایی که شروع وندورشان هم‌میانهٔ سند است پین نمی‌گیرند (digits/grid شروع ۳، memoria شروع ۳، جفت‌ها شروع ۲)؛ clash هم در میانه پین نمی‌گیرد (شروع وندور خودش ۱ است و پین بالاتر از کف بالا-می‌کشید)', () => {
    for (const exId of ['digits', 'grid', 'memoria', 'pairs', 'tangram', 'towers', 'clash', 'switch', 'reaction']) {
      expect(pinOf(exId, 9)).toBeNull();
    }
  });

  it('هم‌بیت با متن سند: بخش span «پین میانه سطح ۳» و بخش nonogram «پین میانه سطح ۲» دارد و سند دقیقاً دو «پین میانه سطح» دارد', () => {
    const sections = DOC.split(/\n(?=### )/);
    const secOf = (exId: string) => sections.find((s) => s.startsWith('### ') && s.includes(`(${exId})`));
    expect(secOf('span')).toContain('پین میانه سطح ۳');
    expect(secOf('span')).not.toContain('پین میانه سطح ۲');
    expect(secOf('nonogram')).toContain('پین میانه سطح ۲');
    expect(secOf('nonogram')).not.toContain('پین میانه سطح ۳');
    expect(DOC.split('پین میانه سطح').length - 1).toBe(2);
  });

  it('اعمال پین میانه فقط پایین‌کشیدن است: سطح ۵ کودک ۹ساله → ۳؛ سطح ۲ دست‌نخورده؛ نبود → ۳', () => {
    expect(pinApplyOf(5, 3)).toBe(3);
    expect(pinApplyOf(2, 3)).toBe(2);
    expect(pinApplyOf(undefined, 3)).toBe(3);
  });
});

describe('CL-2 — سقف مدت نرم capMinutesOf (تقسیم اسلات §۷: ۱۸÷۲ = ۹ دقیقه)', () => {
  it('کودک ≤۱۰ و بلوک اصلی: سقف = min(سقف بانک، ۹) — بانک حاکم وقتی زیر سهم است', () => {
    expect(capOf(7, [6, 10], 'main')).toBe(9);
    expect(capOf(10, [6, 10], 'main')).toBe(9);
    expect(capOf(6, [4, 8], 'main')).toBe(8);
    expect(capOf(9, [2, 4], 'main')).toBe(4);
    expect(capOf(9, [12, 20], 'main')).toBe(9);
  });

  it('مرز باند بزرگسال: ۱۰ سال سقف دارد، ۱۱ سال هیچ', () => {
    expect(capOf(10, [6, 10], 'main')).toBe(9);
    expect(capOf(11, [6, 10], 'main')).toBeNull();
    expect(capOf(15, [6, 10], 'main')).toBeNull();
  });

  it('بی‌سن یا سن نامعتبر: بدون سقف (رفتار امروز دست‌نخورده)', () => {
    expect(capOf(null, [6, 10], 'main')).toBeNull();
    expect(capOf(undefined, [6, 10], 'main')).toBeNull();
    expect(capOf(8.5, [6, 10], 'main')).toBeNull();
    expect(capOf(0, [6, 10], 'main')).toBeNull();
  });

  it('اسلات‌های گرم‌کردن/آرامش و اسلات نامعتبر: بدون سقف', () => {
    expect(capOf(8, [6, 10], 'warmup')).toBeNull();
    expect(capOf(8, [6, 10], 'closing')).toBeNull();
    expect(capOf(8, [6, 10], null)).toBeNull();
    expect(capOf(8, [6, 10], 'other')).toBeNull();
  });

  it('بانک نامعلوم (پاکت خانواده): همان تقسیم اسلات ۹ دقیقه؛ بازه خراب هم به سهم می‌رسد', () => {
    expect(capOf(6, null, 'main')).toBe(9);
    expect(capOf(6, [], 'main')).toBe(9);
    expect(capOf(6, [0, 0], 'main')).toBe(9);
    expect(capOf(6, ['a', 'b'], 'main')).toBe(9);
    expect(capOf(6, [6], 'main')).toBe(9);
    expect(capOf(6, [3, 0], 'main')).toBe(9);
  });
});

describe('بافت سن پل — ساز URL و خواننده سن (childAgeUrlOf/childAgeOfUrl)', () => {
  it('افزودنیِ خالص: age صحیح فقط به مسیرهای بازی (arcade و /play/sd/) می‌نشیند', () => {
    expect(ageUrlOf('/arcade/sd-digits-fa/?bridge=t&ai=0', 7)).toBe('/arcade/sd-digits-fa/?bridge=t&ai=0&age=7');
    expect(ageUrlOf('/arcade/alertness-fa/', 6)).toBe('/arcade/alertness-fa/?age=6');
    expect(ageUrlOf('/play/sd/?ex=digits&locale=fa', 6)).toBe('/play/sd/?ex=digits&locale=fa&age=6');
  });

  it('مسیرهای غیربازی و قاب بسته /m/ دست‌نخورده می‌مانند', () => {
    expect(ageUrlOf('/m/tok1', 7)).toBe('/m/tok1');
    expect(ageUrlOf('/dashboard', 7)).toBe('/dashboard');
  });

  it('بدون سن یا سن نامعتبر: نشانی عیناً همان می‌ماند (بدون شکستن URLهای موجود)', () => {
    expect(ageUrlOf('/arcade/alertness-fa/', null)).toBe('/arcade/alertness-fa/');
    expect(ageUrlOf('/arcade/alertness-fa/', 0)).toBe('/arcade/alertness-fa/');
    expect(ageUrlOf('/arcade/alertness-fa/', 7.5)).toBe('/arcade/alertness-fa/');
    expect(ageUrlOf('/arcade/alertness-fa/', '7')).toBe('/arcade/alertness-fa/');
    expect(ageUrlOf('', 7)).toBe('');
    expect(ageUrlOf(null, 7)).toBeNull();
  });

  it('idempotent: اگر age از قبل هست دوباره نوشته نمی‌شود؛ پارامترهای هم‌خانواده (message) گیجش نمی‌کنند', () => {
    expect(ageUrlOf('/arcade/x/?age=8', 6)).toBe('/arcade/x/?age=8');
    expect(ageUrlOf('/arcade/x/?a=1&age=3&b=2', 6)).toBe('/arcade/x/?a=1&age=3&b=2');
    expect(ageUrlOf('/arcade/x/?message=1', 6)).toBe('/arcade/x/?message=1&age=6');
  });

  it('گردش کامل ساز/خواننده: سنِ نشسته در u پاکت در اجراگر خانواده همان خوانده می‌شود', () => {
    const u = ageUrlOf('/arcade/sd-span-fa/?bridge=t&ai=1', 7);
    expect(ageOfUrl(u)).toBe(7);
    expect(ageOfUrl('/arcade/sd-span-fa/?bridge=t&ai=1')).toBeNull();
    expect(ageOfUrl('/arcade/sd-span-fa/?age=abc')).toBeNull();
    expect(ageOfUrl('/arcade/sd-span-fa/?age=0')).toBeNull();
    expect(ageOfUrl('/arcade/sd-span-fa/?age=7.5')).toBeNull();
    expect(ageOfUrl('/m/tok1')).toBeNull();
    expect(ageOfUrl(null)).toBeNull();
    expect(ageOfUrl('')).toBeNull();
  });
});

describe('نشست درون‌اپ — قاب با سن (frameSrcFor + activityMinutesOf)', () => {
  it('قاب arcade با سن کودک: embed و theme اول، age در انتها — بدون سن رفتار قبل', () => {
    expect(frameSrc([{ url: '/arcade/vigilance-fa/?bridge=t&ai=0' }], 't', 0, 7))
      .toBe('/arcade/vigilance-fa/?bridge=t&ai=0&embed=1&theme=dark&age=7');
    expect(frameSrc(['/arcade/vigilance-fa/'], 't', 0, 6))
      .toBe('/arcade/vigilance-fa/?embed=1&theme=dark&age=6');
    expect(frameSrc([{ url: '/arcade/vigilance-fa/?bridge=t&ai=0' }], 't', 0))
      .toBe('/arcade/vigilance-fa/?bridge=t&ai=0&embed=1&theme=dark');
    expect(frameSrc([{ url: '/arcade/vigilance-fa/?bridge=t&ai=0' }], 't', 0, null))
      .toBe('/arcade/vigilance-fa/?bridge=t&ai=0&embed=1&theme=dark');
  });

  it('قاب بسته /m/<token> حتی با سن دست‌نخورده می‌ماند و مسیر play/sd سن می‌گیرد', () => {
    expect(frameSrc([{ url: '/m/tok2' }], 'tok2', 0, 7)).toBe('/m/tok2');
    expect(frameSrc(undefined, 'tok2', 0, 7)).toBe('/m/tok2');
    expect(frameSrc([{ url: '/play/sd/?ex=span&locale=fa' }], '', 0, 7))
      .toBe('/play/sd/?ex=span&locale=fa&age=7');
  });

  it('بانک مدت فعالیت: arcade واقعی بانک دارد؛ بسته و ناشناس نال — ورودی سقفِ CL-2', () => {
    expect(minutesOf({ ref: 'vigilance-fa', type: 'arcade' })).toEqual([6, 10]);
    expect(minutesOf({ ref: 'alertness-fa', type: 'arcade' })).toEqual([2, 4]);
    expect(minutesOf({ ref: 'attention', type: 'pkg' })).toBeNull();
    expect(minutesOf({ ref: 'unknown-fa', type: 'arcade' })).toBeNull();
    expect(minutesOf(null)).toBeNull();
    expect(minutesOf({ ref: 'vigilance-fa' })).toBeNull();
  });
});

describe('اجراگر خانواده — کارت مکث آرامِ سقف (CL-2 هم‌ارز) و سقف از سنِ پاکت', () => {
  it('متن کارت فارسی آرام بی‌شمارشگر و بی‌اموجی — هم‌الگوی موج ۱۵۶؛ مکث ۳۰ ثانیه‌ای §۷', () => {
    expect(CAP_PAUSE_TITLE).toBe('مکث آرام');
    expect(CAP_PAUSE_MESSAGE).toContain('بازی بعدی');
    expect(CAP_PAUSE_MESSAGE).toContain('باز می‌شود');
    expect(CAP_PAUSE_MESSAGE).not.toMatch(/[0-9۰-۹]/);
    expect(CAP_PAUSE_MESSAGE).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(CAP_PAUSE_TITLE).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(CAP_PAUSE_MS).toBe(30000);
  });

  it('سقف اجراگر خانواده از همان capMinutesOf می‌آید: بانک نامعلوم → سهم اسلات؛ بی‌سن → بدون سقف', () => {
    expect(capOf(6, null, 'main')).toBe(9);
    expect(capOf(7, null, 'main')).toBe(9);
    expect(capOf(10, null, 'main')).toBe(9);
    expect(capOf(11, null, 'main')).toBeNull();
    expect(capOf(null, null, 'main')).toBeNull();
    expect(ageOfUrl('/arcade/vigilance-fa/?bridge=t&ai=0&embed=1&theme=dark&age=6')).toBe(6);
  });
});

describe('sd-fa-boot.js — رفتار بافت سن پل (شیم مرورگر با حافظه موکت)', () => {
  function storage(seed: Array<[string, string]> = []) {
    const m = new Map(seed);
    return {
      getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k)
    };
  }
  function runBoot(href: string, ls: ReturnType<typeof storage>): void {
    const doc = { documentElement: { setAttribute: () => undefined, getAttribute: () => null } };
    const win = { location: { href, search: '', pathname: '/play/sd/' }, history: { state: null, replaceState: () => undefined }, navigator: {} };
    new Function('window', 'document', 'localStorage', bootJs)(win, doc, ls);
  }

  it('age=۷ صحیح → کلید فضای‌نام خودمان با {age, at} نوشته می‌شود و پروفایل وندور همان قفل زبان می‌ماند', () => {
    const ls = storage([['synapse-dojo/v1', JSON.stringify({ app: 'synapse-dojo', data: { levels: { digits: 4 } } })]]);
    runBoot('https://clinic.test/play/sd/?ex=digits&locale=fa&bridge=t&age=7', ls);
    const raw = ls.getItem('sd-fa-child-age');
    expect(raw).not.toBeNull();
    const rec = JSON.parse(raw as string) as { age: number; at: number };
    expect(rec.age).toBe(7);
    expect(typeof rec.at).toBe('number');
    expect(Number.isFinite(rec.at)).toBe(true);
    expect(JSON.parse(ls.getItem('synapse-dojo/v1') as string).data.levels.digits).toBe(4);
  });

  it('نبودِ age یا مقدار نامعتبر → نشانه کهنه پاک می‌شود (پین به بازدید بی‌سن نچسبد)', () => {
    const stale = JSON.stringify({ age: 6, at: 1 });
    for (const href of [
      'https://clinic.test/play/sd/?ex=digits',
      'https://clinic.test/play/sd/?ex=digits&age=abc',
      'https://clinic.test/play/sd/?ex=digits&age=6.5',
      'https://clinic.test/play/sd/?ex=digits&age=0'
    ]) {
      const ls = storage([['sd-fa-child-age', stale]]);
      runBoot(href, ls);
      expect(ls.getItem('sd-fa-child-age'), href).toBeNull();
    }
  });
});

describe('sd-redirect.js — عبور پارامتر age به مقصد SPA (شیم مرورگر)', () => {
  function runRedirect(search: string, ex = 'digits'): string | null {
    let captured: string | null = null;
    const doc = { currentScript: { getAttribute: (k: string) => (k === 'data-ex' ? ex : null) }, body: { textContent: '' } };
    const win = { location: { search, href: '', replace: (t: string) => { captured = t; } } };
    new Function('document', 'window', redirectJs)(doc, win);
    return captured;
  }

  it('نشست درمانگر با age: passthrough کل پرس‌وجو سن را به مقصد /play/sd/ می‌رساند (با نشانه‌های embed سشن)', () => {
    const target = runRedirect('?bridge=tok&ai=0&age=6');
    expect(target).toBe('/play/sd/?ex=digits&locale=fa&bridge=tok&ai=0&age=6&slug=sd-digits-fa&embed=1&theme=dark');
    expect(target).toContain('age=6');
    const withoutAge = runRedirect('?bridge=tok&ai=0');
    expect(withoutAge).toBe('/play/sd/?ex=digits&locale=fa&bridge=tok&ai=0&slug=sd-digits-fa&embed=1&theme=dark');
    expect(withoutAge).not.toContain('age=');
  });

  it('شناسه نامعتبر: هیچ پرشی نمی‌زند و پیام فارسی جایگزین می‌شود', () => {
    expect(runRedirect('?bridge=tok&age=6', 'bad!id')).toBeNull();
  });
});

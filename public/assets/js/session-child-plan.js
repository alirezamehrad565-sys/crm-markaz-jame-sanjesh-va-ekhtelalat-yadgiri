/*
  session-child-plan.js — برنامهٔ کودکِ مشترکِ نشست درمانگر و اجراگر خانواده (موج ۱.۲۷.۱۵۸)
  توابع خالص بدون DOM؛ هم‌منبع برای دو مصرف‌کننده:
    - public/assets/js/views/session-mode.js  (نشست درون‌اپ درمانگر)
    - public/fam-session/fam-runner.js        (تک‌لینک جلسهٔ خانواده)
  مبنای عددها: docs/games/design/CHILD-LEVELS-CRITIQUE.fa.md — §۷ (CL-3: اسلات کودک
  ≤۱۰ سال ۳/۱۸/۳ دقیقه با دو مکث نرم) و §۸ ردیف CL-2 (سقف مؤثر آزمود؛ پایان گزارشِ
  زودهنگامِ بدون شکست داده). قاعدهٔ صادقانهٔ §۲-۳: «وندور ادامه می‌دهد، ما زودتر
  گزارش می‌گیریم» — رکورد نیمه‌کاره در همان مسیر پل امروز (end_state ناتمام) ثبت
  می‌شود و هیچ قرارداد یا اسکیمایی عوض نمی‌شود. سقفِ پیشروی، هیچ‌چیز را قفل نمی‌کند:
  دکمهٔ «بعدی» همیشه در دسترس می‌ماند.
  هیچ عدد سختی تازه‌ای اینجا نیست؛ سقفِ دقیقه از «تقسیم اسلات» §۷ مشتق می‌شود و
  فقط تنگه‌کنندهٔ سقفِ بانک است (هرگز از سقف بانک فراتر نمی‌رود).
*/

export const CHILD_PLAN_MAX_AGE = 10;
export const CHILD_MAIN_MINUTES = 18;
export const CHILD_MAIN_CAPACITY = 2;

/** خالص: سقف مدت نرم (دقیقه) هر فعالیت؛ null یعنی «سقفی روی این ترکیب نیست».
    کودک ≤۱۰ سال و فقط فعالیت بلوک اصلی سقف می‌گیرد؛ باند بزرگسال یا بی‌سن و
    گرم‌کردن/آرامش بدون سقف می‌مانند. بانکِ نامعلوم (پاکت خانواده) → همان تقسیم اسلات. */
export function capMinutesOf(age, minutesRange, slotKind) {
  if (!Number.isInteger(age) || age < 1 || age > CHILD_PLAN_MAX_AGE) return null;
  if (slotKind !== 'main') return null;
  const share = Math.floor(CHILD_MAIN_MINUTES / CHILD_MAIN_CAPACITY);
  if (!Array.isArray(minutesRange) || minutesRange.length !== 2) return share;
  const bankMax = Number(minutesRange[1]);
  if (!Number.isFinite(bankMax) || bankMax <= 0) return share;
  return Math.max(1, Math.min(Math.round(bankMax), share));
}

/** خالص: افزودن پارامتر age=<سال کودک> به نشانی فعالیت‌های بازی (فقط افزودنی).
    تنها مسیرهای بازی (arcade و اپ وندور /play/sd/) نشانی می‌گیرند؛ قاب بستهٔ /m/
    و مسیرهای غیربازی دست‌نخورده می‌مانند؛ اگر age از قبل هست، دوباره نوشته نمی‌شود. */
export function childAgeUrlOf(src, age) {
  if (typeof src !== 'string' || !src) return src;
  if (!Number.isInteger(age) || age < 1) return src;
  if (src.indexOf('/arcade/') === -1 && src.indexOf('/play/sd/') === -1) return src;
  if (/(?:\?|&)age=\d/.test(src)) return src;
  return src + (src.indexOf('?') === -1 ? '?' : '&') + 'age=' + String(age);
}

/** خالص: خواندن سال کودک از نشانی (قرارداد پاکت خانواده: همان {n,u} با u غنی‌تر).
    بی‌سن یا مقدار نامعتبر → null؛ مصرف‌کننده در نبودِ سن سقف را اعمال نمی‌کند. */
export function childAgeOfUrl(src) {
  const m = /(?:\?|&)age=(\d+)(?:&|$)/.exec(String(src ?? ''));
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

<<<<<<< HEAD
export const APP_VERSION = '1.27.123';
=======
export const APP_VERSION = '1.27.122';
>>>>>>> c92bfaa (دستهٔ ۳۷: پایداری وب @1.27.122 — سشن مرده دیگر صفحه را نمی‌شکند: هر ۴۰۱ در doRequest به authLostRedirect وصل شد (گاردها: مسیرهای auth/عمومی و صفحهٔ لاگین، میزک Tauri، گیت دوباره‌سازی ۲ثانیه؛ پاک‌سازی cs.loginOk + ریدایرکت #/login) — رفع ریشه‌ای طوفان ۴۰۱ پس از استقرار/انقضای سشن — منبع سوم بنرها (sync/announcements) فقط در میزک Tauri فراخوانی می‌شود (رفع ۴۰۴ همیشگی بوت وب روی مسیر موتور دسکتاپ) — ریشه‌یابی تولیدی: بیلد تازهٔ محلی دقیقاً boot.XAGLOMDV.js تولیدی را می‌سازد (prod==HEAD؛ بدون دانگریدی)، ۴۰۱های کنسول کاربر نشست کهنه پس از استقرار بود، ۴۰۴ مسیر مخصوص موتور دسکتاپ، لاگین ~۲.۵s هزینهٔ PBKDF2 100k روی Workers است (دست‌نخورده — امنیت) — قراردادها: front-auth-lost-401 (تک‌پین regex) و به‌روزرسانی front-synced-ann به گیت میز؛ بهداشت پین ۸۰۰≤۸۰۲ — گیت‌ها: vitest ۳۴۶۱/۳۴۶۱، tsc هر دو صفر، build پنج‌گانه، ۱۱ گیت نسخه/مسیر/مهاجرت/d1/slop/پیچیدگی/صدا/کنتراست/امنیت/دسکتاپ سبز — تأیید مرورگر: syncCalls=0 در پوستهٔ وب، ۴۰۱ → پاک‌سازی نشست و ریدایرکت لاگین)

export const NODE_MIN_VERSION = '1.26.0';

function semverParts(v: string): [number, number, number] {
  const s = String(v ?? '').trim().replace(/^v/i, '');
  const segs = s.split('.');
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    const n = Number.parseInt(segs[i] ?? '', 10);
    if (Number.isFinite(n) && n >= 0) out[i] = n;
  }
  return out;
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = semverParts(a);
  const pb = semverParts(b);
  if (pa[0] !== pb[0]) return pa[0] < pb[0] ? -1 : 1;
  if (pa[1] !== pb[1]) return pa[1] < pb[1] ? -1 : 1;
  if (pa[2] !== pb[2]) return pa[2] < pb[2] ? -1 : 1;
  return 0;
}

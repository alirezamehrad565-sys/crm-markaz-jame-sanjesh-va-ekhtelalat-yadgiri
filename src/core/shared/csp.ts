const PUBLIC_PAGE_CSP_RULES =
  "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'self'";

export const PUBLIC_PAGE_CSP = `${PUBLIC_PAGE_CSP_RULES}; frame-ancestors 'none'`;

/**
 * صفحات فعالیت کودک (مأموریت /m/:token، پیش‌نمایش بستهٔ درمانگر /play/preview/:token و
 * صفحات فعالیت /arcade/*) که در حالت جلسهٔ درمانگر یا پخش‌کنندهٔ درون‌اپی بانک بازی‌ها
 * داخل iframe هم‌مبدا جاسازی می‌شوند. تنها تفاوت با PUBLIC_PAGE_CSP اجازهٔ
 * فریم همان‌مبداست؛ فریم از هر مبدا دیگر همچنان با frame-ancestors بسته می‌ماند.
 * frame-src 'self' (موج R1): پوستهٔ Synapse-Dojo (/play/sd/game.html — هم‌مبدأ) داخل
 * صحنهٔ تمرین جاسازی می‌شود؛ frame از هر مبدأ دیگر بسته است. — docs/games/sd-map/
 */
export const EMBEDDABLE_ACTIVITY_PAGE_CSP = `${PUBLIC_PAGE_CSP_RULES}; frame-src 'self'; frame-ancestors 'self'`;

export const JSON_API_CSP = "default-src 'none'; frame-ancestors 'none'";

export function safeJsonEmbed(v: unknown): string {
  return JSON.stringify(v ?? null)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

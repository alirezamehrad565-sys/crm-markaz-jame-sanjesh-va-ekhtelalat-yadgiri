import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('گیت فرانت ۱.۲۵.۸۱ — پیش‌نمایش از نگاه خانواده + سقف ۱۰۰ آیتمی', () => {
  const view = read('public/assets/js/views/case-event-types.js');
  const routes = read('src/domain/case-events/routes.ts');
  const pure = read('src/domain/case-events/pure.ts');
  const previewPage = read('src/domain/case-events/preview-form.ts');
  const previewBoot = read('public/assets/public/preview-form.js');
  const publicForm = read('src/domain/case-events/public-form.ts');
  const version = read('src/core/version.ts');

  it('① دکمهٔ پیش‌نمایش در نوار کنش فرم‌ساز، پیش از دکمهٔ ذخیره', () => {
    expect(view).toContain("'پیش‌نمایش از نگاه خانواده'");
    const actionsIdx = view.indexOf('actions: [');
    const previewBtnIdx = view.indexOf('openFamilyPreview()');
    const saveBtnIdx = view.indexOf("lockBtn(e.currentTarget, () => save(closeModal))");
    expect(actionsIdx).toBeGreaterThan(-1);
    expect(previewBtnIdx).toBeGreaterThan(actionsIdx);
    expect(saveBtnIdx).toBeGreaterThan(previewBtnIdx);
  });

  it('② save و پیش‌نمایش از یک definitionPayload می‌خوانند — پیش‌نمایش = عین ذخیره', () => {
    expect(view).toContain('function definitionPayload()');
    expect(view).toContain('const payload = definitionPayload();');
    const builderIdx = view.indexOf('function definitionPayload()');
    const saveUseIdx = view.indexOf('const payload = definitionPayload();');
    expect(builderIdx).toBeGreaterThan(-1);
    expect(saveUseIdx).toBeGreaterThan(builderIdx);
  });

  it('③ فرم POST مخفی به /public/case-events/preview — تب تازه؛ احراز با کوکی نشست (ADR-005 — ۱.۲۷.۸۲)', () => {
    expect(view).toContain("action: '/public/case-events/preview'");
    expect(view).toContain("target: '_blank'");
    expect(view).not.toContain("hidden('token'");
    expect(view).toContain("import { api } from '../api.js'");
    expect(view).not.toContain('getToken');
  });

  it('④ نقطهٔ پایانی تحلیل = خالص و بدون نوشتنی؛ توکن با verifySessionJwt + نقش مجاز', () => {
    expect(routes).toContain("/public/case-events/preview/analyze");
    const analyzeAt = routes.indexOf("app.post('/public/case-events/preview/analyze'");
    expect(analyzeAt).toBeGreaterThan(-1);
    expect(routes.slice(analyzeAt)).not.toMatch(/env\.DB\.prepare|\.run\(|INSERT INTO|UPDATE |DELETE FROM|service\./);
    expect(routes).toContain('verifySessionJwt');
    expect(routes).toContain("STAFF_ROLES = ['manager', 'secretary', 'therapist']");
    expect(routes).toContain('analyzeChecklist(def.fields, def.bands ?? null, numericValues, def.subscales ?? null)');
    expect(routes).toContain(".filter(([k]) => scoredKeys.has(k))");
  });

  it('⑤ سقف آیتم = ۱۲۰ با ریشهٔ گزارش همکار + پیام فارسی zod', () => {
    expect(pure).toContain('export const FIELDS_MAX = 120;');
    expect(pure).toMatch(/\.max\(FIELDS_MAX,/);
    expect(pure).toContain('حداکثر ${faNum(FIELDS_MAX)} آیتم در هر قالب مجاز است');
  });

  it('⑥ صفحهٔ پیش‌نمایش بنر «ذخیره نمی‌شود» دارد و بخش‌بندی مشترک می‌خواند', () => {
    expect(previewPage).toContain('هیچ پاسخی جایی ذخیره نمی‌شود');
    expect(previewPage).toContain('familySectionsOf');
    expect(previewBoot).toContain('/public/case-events/preview/analyze');
    expect(previewBoot).toContain('document.open(); document.write(html); document.close();');
    expect(previewPage).toContain('/assets/public/preview-form.js');
    expect(publicForm).toContain('export function familySectionsOf');
<<<<<<< HEAD
    expect(version).toContain("APP_VERSION = '1.27.123'");
=======
    expect(version).toContain("APP_VERSION = '1.27.122'");
>>>>>>> c92bfaa (دستهٔ ۳۷: پایداری وب @1.27.122 — سشن مرده دیگر صفحه را نمی‌شکند: هر ۴۰۱ در doRequest به authLostRedirect وصل شد (گاردها: مسیرهای auth/عمومی و صفحهٔ لاگین، میزک Tauri، گیت دوباره‌سازی ۲ثانیه؛ پاک‌سازی cs.loginOk + ریدایرکت #/login) — رفع ریشه‌ای طوفان ۴۰۱ پس از استقرار/انقضای سشن — منبع سوم بنرها (sync/announcements) فقط در میزک Tauri فراخوانی می‌شود (رفع ۴۰۴ همیشگی بوت وب روی مسیر موتور دسکتاپ) — ریشه‌یابی تولیدی: بیلد تازهٔ محلی دقیقاً boot.XAGLOMDV.js تولیدی را می‌سازد (prod==HEAD؛ بدون دانگریدی)، ۴۰۱های کنسول کاربر نشست کهنه پس از استقرار بود، ۴۰۴ مسیر مخصوص موتور دسکتاپ، لاگین ~۲.۵s هزینهٔ PBKDF2 100k روی Workers است (دست‌نخورده — امنیت) — قراردادها: front-auth-lost-401 (تک‌پین regex) و به‌روزرسانی front-synced-ann به گیت میز؛ بهداشت پین ۸۰۰≤۸۰۲ — گیت‌ها: vitest ۳۴۶۱/۳۴۶۱، tsc هر دو صفر، build پنج‌گانه، ۱۱ گیت نسخه/مسیر/مهاجرت/d1/slop/پیچیدگی/صدا/کنتراست/امنیت/دسکتاپ سبز — تأیید مرورگر: syncCalls=0 در پوستهٔ وب، ۴۰۱ → پاک‌سازی نشست و ریدایرکت لاگین)
  });
});

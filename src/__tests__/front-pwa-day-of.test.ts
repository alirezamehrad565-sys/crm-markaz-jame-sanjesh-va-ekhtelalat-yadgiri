import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { APP_VERSION } from '../core/version';

/* مرحلهٔ ۷ رودمپ ارائه — پین استحکام PWA/آفلاین روز ارائه (فقط خواندنی؛ sw.js دست‌نخورده):
 * service worker موجود است، نام کش نسخه‌دار است (هم‌ارز APP_VERSION)، هندلر fetch با
 * fallback آفلاین دارد و نسخهٔ آن با نسخهٔ اپ هم‌گام می‌ماند. */

const ROOT = join(__dirname, '../..');
const SW_PATH = join(ROOT, 'public/sw.js');
const SW_SRC = existsSync(SW_PATH) ? readFileSync(SW_PATH, 'utf8') : null;

describe('PWA روز ارائه — سرویس‌ورکر و کش نسخه‌دار', () => {
  it('public/sw.js موجود است و خالی نیست', () => {
    expect(SW_SRC, 'public/sw.js باید موجود باشد').toBeTruthy();
    expect(SW_SRC!.length).toBeGreaterThan(200);
  });

  it('نام کش نسخه‌دار است و با نسخهٔ اپ هم‌گام می‌ماند (shell-v + APP_VERSION)', () => {
    expect(SW_SRC).toContain("const CACHE = `shell-${VERSION}`;");
    const m = SW_SRC!.match(/const VERSION = 'v([^']+)';/);
    expect(m, 'ثابت VERSION در sw.js').toBeTruthy();
    expect(m![1]).toBe(APP_VERSION);
  });

  it('هندلر fetch دارد و برای ناوبری آفلاین به ریشه برمی‌گردد (fallback)', () => {
    expect(SW_SRC).toContain("addEventListener('fetch'");
    // فقط GET، فقط هم‌مبدأ، بدون /api/
    expect(SW_SRC).toContain("req.method !== 'GET'");
    expect(SW_SRC).toContain('url.origin !== location.origin');
    expect(SW_SRC).toContain("url.pathname.startsWith('/api/')");
    // fallback ناوبری: شبکه در شکست → کش خود مسیر → کش ریشه
    const navigate = SW_SRC!.indexOf("req.mode === 'navigate'");
    expect(navigate).toBeGreaterThan(0);
    const tail = SW_SRC!.slice(navigate);
    expect(tail).toContain("caches.match('/')");
  });

  it('حافظهٔ پایدار: تبریک‌های قدیمی کش در activate پاک می‌شوند و نصب مانیفست را پیش‌بار می‌کند', () => {
    expect(SW_SRC).toContain("addEventListener('activate'");
    expect(SW_SRC).toContain('caches.delete');
    expect(SW_SRC).toContain("caches.open(CACHE)");
    expect(existsSync(join(ROOT, 'public/manifest.webmanifest'))).toBe(true);
  });
});

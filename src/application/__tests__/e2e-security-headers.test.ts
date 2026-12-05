import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTestApp, createTestGamesApp, Api } from '../../test/harness';

async function rawRequest(A: ReturnType<typeof createTestApp>, url: string): Promise<Response> {
  const fakeCtx = {
    waitUntil: () => undefined,
    passThroughOnException: () => undefined
  } as unknown as ExecutionContext;
  return A.app.request(url, { method: 'GET' }, A.env as never, fakeCtx);
}

describe('هدرهای امنیتی سراسری (Worker)', () => {
  let A: ReturnType<typeof createTestApp>;

  beforeAll(() => {
    A = createTestApp();
  });

  it('پاسخ /api/* (۴۰۱ بدون توکن) — هر ۶ هدر امنیتی حاضر است', async () => {
    const res = await rawRequest(A, '/api/me');
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(res.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(res.headers.get('Strict-Transport-Security')).toBe('max-age=31536000; includeSubDomains');
  });

  it('پاسخ JSON بدون CSP صفحه‌ای — CSP حداقلی بسته می‌گیرد (security-007/ADR-004 — ۱.۲۷.۸۲)', async () => {
    const res = await rawRequest(A, '/api/me');
    expect(res.headers.get('Content-Type') ?? '').toContain('application/json');
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('پاسخ /api/* موفق (۲۰۰) — Cache-Control: no-store روی مسیر لاگین', async () => {
    const api = new Api(A);
    const login = await api.post('/api/auth/login', { username: 'manager', password: '1234' });
    expect(login.status).toBe(200);
    expect(login.cacheControl).toBe('no-store');
  });

  it('مسیر ناشناختهٔ API (۴۰۱ — احراز قبل از ۴۰۴) — هدرهای امنیتی حاضرند', async () => {
    const res = await rawRequest(A, '/api/no-such-route');
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it('مسیر ناشناختهٔ غیر-API (۴۰۴ JSON از notFound) — هدرهای امنیتی حاضرند', async () => {
    const res = await rawRequest(A, '/no-such-page');
    expect(res.status).toBe(404);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it('صفحهٔ مأموریت کودک /m/:token — فریم فقط هم‌مبدا (SAMEORIGIN + frame-ancestors self — حالت جلسه)', async () => {
    const res = await rawRequest(A, '/m/probe-token');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type') ?? '').toContain('text/html');
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("frame-ancestors 'none'");
    expect(csp).toContain("default-src 'none'");
  });

  it('صفحهٔ پیش‌نمایش /play/preview/:token — فریم فقط هم‌مبدا (SAMEORIGIN + frame-ancestors self — iframe پخش‌کنندهٔ درون‌اپی درمانگر — ۱.۲۷.۱۴۰)', async () => {
    const res = await rawRequest(A, '/play/preview/probe-token');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("frame-ancestors 'none'");
    expect(csp).toContain("default-src 'none'");
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('مسیر عمیق‌تر از صفحهٔ پیش‌نمایش (/play/preview/:token/extra) — همچنان DENY (فقط خود صفحه فریم‌شدنی است)', async () => {
    const res = await rawRequest(A, '/play/preview/probe-token/extra');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it('API JSON — CSP حداقلی با frame-ancestors none (بدون بازشدن فریم روی API)', async () => {
    const res = await rawRequest(A, '/api/me');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Content-Security-Policy') ?? '').toContain("frame-ancestors 'none'");
  });
});

describe('هدرهای امنیتی ورکر مستقل بازی‌ها (createGamesApp — همان معافیت XFO)', () => {
  let G: ReturnType<typeof createTestGamesApp>;

  beforeAll(() => {
    G = createTestGamesApp();
  });

  it('/play/preview/:token — SAMEORIGIN + frame-ancestors self (آینهٔ اپ اصلی)', async () => {
    const res = await rawRequest(G, '/play/preview/probe-token');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("frame-ancestors 'none'");
  });

  it('/m/:token — SAMEORIGIN مثل قبل', async () => {
    const res = await rawRequest(G, '/m/probe-token');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
  });

  it('مسیرهای دیگر (API و مسیر عمیق‌تر پیش‌نمایش) — DENY می‌مانند', async () => {
    expect((await rawRequest(G, '/api/me')).headers.get('X-Frame-Options')).toBe('DENY');
    expect((await rawRequest(G, '/play/preview/probe-token/extra')).headers.get('X-Frame-Options')).toBe('DENY');
    expect((await rawRequest(G, '/no-such-page')).headers.get('X-Frame-Options')).toBe('DENY');
  });
});

describe('هدرهای فریمینگ صفحات فعالیت در لایهٔ دارایی استاتیک (public/_headers)', () => {
  const headersSrc = readFileSync(join(__dirname, '../../../public/_headers'), 'utf8');

  it('قاعدهٔ /arcade/*: SAMEORIGIN + frame-ancestors self ست می‌شود — بدون سینتکس unset (جمع‌پذیری قواعد)', () => {
    // لنگر دقیق سطر قاعده (نه متن کامنت‌ها): قاعده به‌صورت سطر مستقل
    const arcadeAt = headersSrc.search(/^\/arcade\/\*$/m);
    expect(arcadeAt).toBeGreaterThan(-1);
    const arcadeBlock = headersSrc.slice(arcadeAt, headersSrc.indexOf('# ۲)', arcadeAt));
    expect(arcadeBlock).toMatch(/X-Frame-Options: SAMEORIGIN/);
    expect(arcadeBlock).toContain("frame-ancestors 'self'");
    expect(arcadeBlock).not.toContain("frame-ancestors 'none'");
    // درس موج ۲: قواعد _headers جمعی‌اند — پس سینتکس unset ممنوع و CSP/XFO فقط
    // در قواعد بدون هم‌پوشانی مسیر سندی؛ دقیقاً یک CSP/XFO برای هر مسیر.
    expect(arcadeBlock).not.toMatch(/!X-Frame-Options|!Content-Security-Policy/);
    const globalAt = headersSrc.search(/^\/\*$/m);
    expect(globalAt).toBeGreaterThan(-1);
    const globalRule = headersSrc.slice(globalAt, headersSrc.search(/^\/index\.html$/m));
    expect(globalRule).not.toContain('X-Frame-Options');
    expect(globalRule).not.toContain('Content-Security-Policy:');
  });

  it('پوستهٔ اپ (index.html) frame-ancestors none و DENY — بقیهٔ دارایی‌ها بدون CSP/XFO متضاد', () => {
    expect(headersSrc).toContain("frame-ancestors 'none'");
    expect(headersSrc).not.toMatch(/frame-ancestors \*|frame-ancestors(?! 'self'| 'none')/);
    const shellAt = headersSrc.search(/^\/index\.html$/m);
    expect(shellAt).toBeGreaterThan(-1);
    const shellBlock = headersSrc.slice(shellAt, headersSrc.search(/^\/arcade\/\*$/m));
    expect(shellBlock).toMatch(/X-Frame-Options: DENY/);
    // هیچ قاعدهٔ دیگری جز /arcade/* و /play/sd/* و پوسته و worker، CSP با 'self' نمی‌دهد.
    // موج یکدست‌سازی کارت‌ها: /play/sd/* هم برای iframe پخش‌کنندهٔ درون‌اپی باید هم‌مبدأ
    // فریم‌شدنی باشد — فریم‌پذیری همچنان 'self'-only است، پس شمارش دقیق از ۱ به ۲ می‌رسد.
    expect(headersSrc.match(/frame-ancestors 'self'/g)?.length).toBe(2);
  });
});

describe('سیاست کش مسیرهای عمومی', () => {
  let A: ReturnType<typeof createTestApp>;

  beforeAll(() => {
    A = createTestApp();
  });

  it('GET /health — Cache-Control: no-store', async () => {
    const res = await rawRequest(A, '/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('GET /public/announcements — کش عمومی ۶۰ ثانیه‌ای + هدرهای امنیتی', async () => {
    const res = await rawRequest(A, '/public/announcements');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('GET /public/exercise-files/:id (توکن نامعتبر → ۴۰۴) — private, no-store (دادهٔ شخصی خانواده)', async () => {
    const res = await rawRequest(A, '/public/exercise-files/00000000-0000-0000-0000-0000000000ff?token=bad');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});

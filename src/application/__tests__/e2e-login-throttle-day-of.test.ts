import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp } from '../../test/harness';

/* مرحلهٔ ۷ رودمپ ارائه — پین throttle سه‌لایهٔ ورود (src/application/auth/routes.ts):
 * پارامترهای لایه‌ها فقط «مصرف» می‌شوند (بدون تغییر): شناسه = ۵ خطا، IP = ۲۰ خطا، پنجره = ۱۵ دقیقه.
 * سناریوی روز ارائه: ۵ ورود اشتباه پیاپی از یک IP با یک نام کاربری → تلاش ششم ۴۲۹ می‌گیرد؛
 * حتی رمز درست هم تا پایان پنجره از همان نام کاربری ۴۲۹ می‌گیرد (لایهٔ شناسه مستقل از IP است).
 * پوشش قبلی e2e-auth فقط چرخش نام کاربری روی لایهٔ IP (۲۰ خطا) را پین کرده — این آزمون لایهٔ شناسه را پین می‌کند. */

const AUTH_SRC = readFileSync(join(__dirname, '../../application/auth/routes.ts'), 'utf8');

async function loginAs(A: ReturnType<typeof createTestApp>, username: string, password: string, ip = '198.51.100.77'): Promise<{ status: number; body: unknown }> {
  const res = await A.app.request(
    '/api/auth/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      body: JSON.stringify({ username, password })
    },
    A.env as never
  );
  return { status: res.status, body: await res.json() };
}

describe('throttle سه‌لایهٔ ورود روز ارائه', () => {
  let A: ReturnType<typeof createTestApp>;

  beforeAll(() => {
    A = createTestApp();
  });

  it('پارامترهای فعلی سه لایه پین است: شناسه ۵، IP ۲۰، پنجره ۱۵ دقیقه', () => {
    expect(AUTH_SRC).toContain('const LOGIN_MAX_FAILURES = 5;');
    expect(AUTH_SRC).toContain('const LOGIN_IP_MAX_FAILURES = 20;');
    expect(AUTH_SRC).toContain('const LOGIN_WINDOW_MINUTES = 15;');
    // سه لایه واقعاً مصرف می‌شوند: کلید شناسه، کلید IP و کلید staff
    expect(AUTH_SRC).toContain('`ip:${ip}`');
    expect(AUTH_SRC).toContain('`staff:${staff.id}`');
  });

  it('شش ورود اشتباه پیاپی از یک IP: پنج تلاش اول ۴۰۱ و ششمی ۴۲۹ با پاکت RATE_LIMITED', async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await loginAs(A, 'manager', `wrong-${i}`);
      expect(res.status).toBe(401);
    }
    const blocked = await loginAs(A, 'manager', 'wrong-5');
    expect(blocked.status).toBe(429);
    expect((blocked.body as { error?: string }).error).toBe('RATE_LIMITED');
    // پاکت فارسی: ثانیه‌های باقی‌ماندهٔ پنجره در پاسخ هست
    const detail = (blocked.body as { details?: { retryAfterSeconds?: number } }).details;
    expect(detail?.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('رمز درست هم تا پایان پنجره از همان نام کاربری ۴۲۹ می‌گیرد — حتی از IP دیگر (لایهٔ شناسه)', async () => {
    const res = await loginAs(A, 'manager', '1234', '203.0.113.55');
    expect(res.status).toBe(429);
    expect((res.body as { error?: string }).error).toBe('RATE_LIMITED');
  });
});

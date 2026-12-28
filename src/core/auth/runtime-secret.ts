export const SETTINGS_AUTH_SECRET_KEY = 'sys_auth_secret';

export const DEV_AUTH_SECRET = 'center-dev-session-secret';

export function isDevEnv(envValue: string | undefined): boolean {
  return envValue === 'development' || envValue === 'test';
}

interface SecretStore {
  queryOne<T>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
}

export function d1AsSecretStore(db: D1Database): SecretStore {
  return {
    async queryOne<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      return (await db.prepare(sql).bind(...params).first<T>()) ?? null;
    },
    async execute(sql: string, params: unknown[] = []) {
      return db.prepare(sql).bind(...params).run();
    }
  };
}

// کش ماژولی رمز نشست مبتنی بر settings — فقط وقتی AUTH_SECRET به‌عنوان سکرت تنظیم نشده.
// پیش‌تر هر درخواست احرازشده یک خواندن D1 روی settings می‌زد؛ با کش ۱۰ دقیقه‌ای به
// حداکثر ۶ خواندن در روز می‌رسد. مسیر env (پروداکشن اصلی) بی‌دیتابیس است و cache را
// دور می‌زند. WeakMap روی خود env.DB: در پروداکشن بایندینگ ثابتِ isolate یک مدخل دارد؛
// در آزمون‌ها هر fake D1 جدا مدخل خودش را می‌گیرد و بین تست‌ها نشتی نمی‌کند.
// چرخش رازِ settings حداکثر ۱۰ دقیقه کهنگی می‌گیرد؛ خود چرخش هم به‌هرحال
// نشست‌های موجود را باطل می‌کند (JWT با رمز تازه اعتبارسنجی نمی‌شود).
const SETTINGS_SECRET_CACHE_TTL_MS = 600_000;
const settingsSecretCache = new WeakMap<D1Database, { secret: string; at: number }>();

export async function resolveSessionSecret(env: {
  AUTH_SECRET?: string;
  ENV: string;
  DB: D1Database;
}): Promise<string> {
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 16) return env.AUTH_SECRET;
  if (isDevEnv(env.ENV)) return DEV_AUTH_SECRET;
  const now = Date.now();
  const cached = settingsSecretCache.get(env.DB);
  if (cached && now - cached.at < SETTINGS_SECRET_CACHE_TTL_MS) {
    return cached.secret;
  }
  const row = await d1AsSecretStore(env.DB).queryOne<{ value: string }>(
    `SELECT value FROM settings WHERE key = ? LIMIT 1`,
    [SETTINGS_AUTH_SECRET_KEY]
  );
  if (row) {
    try {
      const parsed = JSON.parse(row.value) as unknown;
      if (typeof parsed === 'string' && parsed.length >= 32) {
        settingsSecretCache.set(env.DB, { secret: parsed, at: now });
        return parsed;
      }
    } catch {
    }
  }
  throw new Error(
    'SEC-12776: در محیط تولید AUTH_SECRET تنظیم نشده است — با «npx wrangler secret put AUTH_SECRET» راز قوی (حداقل ۱۶ کاراکتر) بگذارید؛ ساخت خودکار راز نشست حذف شده است.'
  );
}

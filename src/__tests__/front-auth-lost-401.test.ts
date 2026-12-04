import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('پایداری وب — سشن مرده به لاگین برمی‌گردد، نه طوفان ۴۰۱ (۱.۲۷.۱۲۲) + ابطال کاربر حافظه (۱.۲۷.۱۲۸)', () => {
  const api = read('public/assets/js/api.js');

  it('قرارداد یکپارچهٔ authLostRedirect: سیم‌کشی روی ۴۰۱ + گاردها + پاک‌سازی نشست و ریدایرکت', () => {
    expect(api).toMatch(
      /function authLostRedirect\(path\) \{\s*if \(globalThis\.__TAURI__\) return;\s*if \(path\.startsWith\('\/api\/auth\/'\) \|\| path\.startsWith\('\/public\/'\)\) return;\s*if \(location\.hash\.startsWith\('#\/login'\)\) return;\s*if \(authLostGate\) return;[\s\S]*?sessionStorage\.removeItem\('cs\.loginOk'\);\s*\} catch \{\}\s*session\.user = null;[\s\S]*?location\.hash = '#\/login';[\s\S]*?if \(res\.status === 401\) authLostRedirect\(path\);/
    );
  });
});

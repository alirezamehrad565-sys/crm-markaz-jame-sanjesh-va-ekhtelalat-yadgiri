import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('م۵ رودمپ ارائه — چک‌لیست UX نمایش (استاتیک، هم‌ادعا با scripts/check-presentation-ux.mjs)', () => {
  test('index.html: RTL فارسی + viewport — موبایل داور زوم نمی‌زند و RTL می‌شکند', () => {
    const html = read('public/index.html');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('lang="fa"');
    expect(html).toContain('name="viewport"');
  });

  test('CSS هسته: هیچ عرض ثابت >375px بیرون max-width — صفحهٔ موبایل افقی نمی‌شود', () => {
    const cssDir = join(ROOT, 'public/assets/css');
    const offenders = [];
    for (const f of readdirSync(cssDir).filter((x) => x.endsWith('.css'))) {
      const body = readFileSync(join(cssDir, f), 'utf8');
      for (const m of body.matchAll(/(?:^|[{;,\s])width:\s*(\d{3,})px/g)) {
        if (Number(m[1]) > 375 && !/max-width/.test(m[0])) offenders.push(`${f}:${m[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test('جدول‌ها کانتینر اسکرول افقی دارند + فونت سیال clamp/rem برای پروژکتور', () => {
    const cssDir = join(ROOT, 'public/assets/css');
    const all = readdirSync(cssDir).filter((x) => x.endsWith('.css')).map((x) => readFileSync(join(cssDir, x), 'utf8')).join('\n');
    expect(all).toMatch(/overflow-x:\s*auto/);
    expect(all).toMatch(/font-size:\s*(clamp\(|[\d.]+rem)/);
  });

  test('پیمایش کیبورد داور کور نمی‌ماند: focus-visible در دست‌کم دو برگهٔ CSS', () => {
    const cssDir = join(ROOT, 'public/assets/css');
    const n = readdirSync(cssDir).filter((x) => x.endsWith('.css') && readFileSync(join(cssDir, x), 'utf8').includes('focus-visible')).length;
    expect(n).toBeGreaterThanOrEqual(2);
  });

  test('خطای فارسی دوستانه: fallback مشترک + کنش بعدی (تلاش دوباره) در ui.js', () => {
    const ui = read('public/assets/js/ui.js');
    expect(ui).toContain('خطای غیرمنتظره');
    expect(ui).toMatch(/دوباره|تلاش/);
  });

  test('چیدمان بازی‌ها lazy است — بوت ارائه سبک می‌ماند (الگوی lazyView)', () => {
    const app = read('public/assets/js/app.js');
    expect(app).toContain('lazyView(');
    expect(app).toMatch(/register\('#\/health-panel'.*lazyView/);
  });

  test('ratchet پیلود اولیه موجود و معتبر است', () => {
    const p = join(ROOT, 'scripts/presentation-ux-ratchet.json');
    expect(existsSync(p)).toBe(true);
    const r = JSON.parse(readFileSync(p, 'utf8'));
    expect(r.initialGzipBytes).toBeGreaterThan(50 * 1024);
    expect(r.initialGzipBytes).toBeLessThan(400 * 1024);
    expect(r.note).toContain('دستی بالا نبرید');
  });
});

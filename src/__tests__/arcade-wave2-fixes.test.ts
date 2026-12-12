import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const alJs = readFileSync(join(ROOT, 'public/arcade/alertness-fa/js/alertness.js'), 'utf8');
const alHtml = readFileSync(join(ROOT, 'public/arcade/alertness-fa/index.html'), 'utf8');
const vgJs = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/js/vigilance.js'), 'utf8');
const vgHtml = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/index.html'), 'utf8');
const vgCss = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/style/vigilance.css'), 'utf8');
const nbHtml = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/index.html'), 'utf8');
const prJs = readFileSync(join(ROOT, 'public/arcade/pursuit-rotor-fa/js/pursuit-rotor.js'), 'utf8');
const prHtml = readFileSync(join(ROOT, 'public/arcade/pursuit-rotor-fa/index.html'), 'utf8');
const trHtml = readFileSync(join(ROOT, 'public/arcade/trail-fa/index.html'), 'utf8');

/* موج ۱.۲۷.۱۷۶ — ترمز بازنشسته شد؛ منبعش از گیت‌های نمایشی کنار رفت */
const changedSources = [alJs, vgJs, prJs];

const FIVE_LIVE_HTML: Array<[string, string]> = [
  ['alertness-fa', alHtml],
  ['vigilance-fa', vgHtml],
  ['spatial-nback-fa', nbHtml],
  ['trail-fa', trHtml],
  ['pursuit-rotor-fa', prHtml]
];

const minAgesOf = (src: string) => (src.match(/minAge: (\d+)/g) ?? []).map((m) => Number(m.match(/minAge: (\d+)/)![1]));
const capFor = (ages: number[], age: number) => {
  let cap = 1;
  for (let i = 0; i < ages.length; i++) {
    if (ages[i] <= age) cap = i + 1;
  }
  return cap;
};

describe('گیت اصلاحات موج ۲ آرکید (اهرم سنی زنده، دوز صادقانه نگهبان، شروع تمام‌صفحه شش بازی زنده)', () => {
  test('صفر کامنت و صفر اموجی در منابع تغییر یافته و صفر کامنت در HTML بازی‌های زنده', () => {
    for (const src of changedSources) {
      expect(src).not.toMatch(/(^|\n)\s*\/\//);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
    for (const [, html] of FIVE_LIVE_HTML) {
      expect(html).not.toContain('<!--');
    }
  });

  test('اهرم سنی: سه بازی چراغ، نگهبان، دنبال‌رو کلید سنی فضانام‌شده و ورودی از پارامتر سن دارند', () => {
    expect(alJs).toContain('var AGE_KEY = "alertness-fa-age";');
    expect(vgJs).toContain("AGE_KEY: 'vigilance-fa-age'");
    for (const src of [alJs, vgJs, prJs]) {
      expect(src).toContain('function readAgeFromUrl()');
      expect(src).toMatch(/URLSearchParams\((window\.)?location\.search\)\.get\((['"])age\2\)/);
      expect(src).toContain('function ageCap()');
      expect(src).toContain('function playLevelNum()');
      expect(src).toMatch(/(state\.)?levelIndex = playLevelNum\(\) - 1;/);
      /* موج ۱.۲۸.۱۸ — آغاز سنی: floor = max(min(پیشرفت، سقف)، آغاز هم‌سن)؛ سقف خالص از آرگومان */
      expect(src).toMatch(/Math\.max\(Math\.min\(progress\.unlocked, ageCap\(\)\), entryLevelNum\(CHILD_AGE\)\)/);
      expect(src).toMatch(/if \(LEVELS\[i\]\.minAge <= age\)/);
      expect(src).toContain('function entryLevelNum(age)');
    }
  });

  test('اهرم سنی: سقف نردبان سه بازی از جدول minAge می‌آید و کودک کوچک‌تر به مراحل بالاتر نمی‌رسد', () => {
    const ladders = [
      { name: 'alertness-fa', ages: minAgesOf(alJs) },
      { name: 'vigilance-fa', ages: minAgesOf(vgJs) },
      { name: 'pursuit-rotor-fa', ages: minAgesOf(prJs) }
    ];
    expect(ladders[0].ages).toEqual([4, 4, 4, 7, 7, 7, 8, 9, 10, 11, 12]);
    expect(ladders[1].ages).toEqual([4, 4, 4, 7, 7, 7, 8, 9, 10, 11, 12]);
    /* موج ۱.۲۸.۱۳ — نردبان یازده‌مرحله‌ای دنبال‌رو: دو پلهٔ سرعت‌محور تازه روی هشت (۱۰+)؛
       موج ۱.۲۸.۱۷ — چرخهٔ بی‌همتا و افسانه برای پایه پنجم/ششم (۱۱+/۱۲+) */
    expect(ladders[2].ages).toEqual([4, 4, 6, 7, 7, 8, 8, 9, 10, 10, 10, 11, 12]);
    expect(ladders[2].ages).toHaveLength(13);
    for (const ladder of ladders.slice(0, 2)) {
      expect(capFor(ladder.ages, 5)).toBeLessThan(ladder.ages.length);
      expect(capFor(ladder.ages, 12)).toBe(ladder.ages.length);
      expect(capFor(ladder.ages, 15)).toBe(ladder.ages.length);
    }
    expect(capFor(ladders[2].ages, 5)).toBeLessThan(ladders[2].ages.length);
    expect(capFor(ladders[2].ages, 15)).toBe(ladders[2].ages.length);
    expect(capFor(ladders[0].ages, 5)).toBe(3);
    expect(capFor(ladders[1].ages, 5)).toBe(3);
    expect(capFor(ladders[2].ages, 5)).toBe(2);
    expect(capFor(ladders[2].ages, 7)).toBe(5);
    expect(capFor(ladders[2].ages, 9)).toBe(8);
    expect(capFor(ladders[2].ages, 10)).toBe(11);
    expect(capFor(ladders[2].ages, 11)).toBe(12);
    expect(capFor(ladders[2].ages, 12)).toBe(13);
  });

  test('نگهبان توجه: پرده آغاز فقط یک خط آموزش دارد و دوز پایان با رقم فارسی اعلام می‌شود؛ نوت منبع/یادداشت سنی حذف شده‌اند', () => {
    expect(vgHtml).toContain('به همه ستاره‌ها ضربه بزن؛ فقط ستاره خواب‌آلود');
    expect(vgHtml).not.toContain('این نگهبانی کوتاه است و حدود ۳ دقیقه طول می‌کشد');
    expect(vgHtml).not.toContain('یادداشت سنی');
    expect(vgHtml).not.toContain('SART');
    expect(vgHtml).not.toContain('RehaCom');
    expect(vgHtml).toContain('نگهبانی امروز حدود ۳ دقیقه طول کشید');
    expect((vgHtml.match(/vg-dose/g) ?? []).length).toBe(1);
    expect(vgCss).toContain('.vg-dose');
  });

  test('شش بازی زنده: اسکریپت مشترک تمام‌صفحه آخرین اسکریپت هر صفحه است (لینک مستقیم کودک با bridge/fs=1)', () => {
    for (const [slug, html] of FIVE_LIVE_HTML) {
      expect(html, slug).toContain('<script src="../../assets/arcade/fullscreen-start.js"></script>');
      const scripts = html.match(/<script[^>]*src="[^"]*"[^>]*><\/script>/g) ?? [];
      expect(scripts.length, slug).toBeGreaterThanOrEqual(3);
      expect(scripts[scripts.length - 1], slug).toContain('fullscreen-start.js');
    }
  });
});

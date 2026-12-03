import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const towerJs = readFileSync(join(ROOT, 'public/arcade/tower-fa/js/tower.js'), 'utf8');
const towerCss = readFileSync(join(ROOT, 'public/arcade/tower-fa/style/tower.css'), 'utf8');
const towerHtml = readFileSync(join(ROOT, 'public/arcade/tower-fa/index.html'), 'utf8');
const alJs = readFileSync(join(ROOT, 'public/arcade/alertness-fa/js/alertness.js'), 'utf8');
const vgJs = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/js/vigilance.js'), 'utf8');
const vgHtml = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/index.html'), 'utf8');
const vgCss = readFileSync(join(ROOT, 'public/arcade/vigilance-fa/style/vigilance.css'), 'utf8');
const ssJs = readFileSync(join(ROOT, 'public/arcade/stop-signal-fa/js/stop-signal.js'), 'utf8');
const prJs = readFileSync(join(ROOT, 'public/arcade/pursuit-rotor-fa/js/pursuit-rotor.js'), 'utf8');

const changedSources = [towerJs, towerCss, alJs, vgJs, ssJs, prJs];

const minAgesOf = (src: string) => (src.match(/minAge: (\d+)/g) ?? []).map((m) => Number(m.match(/minAge: (\d+)/)![1]));
const capFor = (ages: number[], age: number) => {
  let cap = 1;
  for (let i = 0; i < ages.length; i++) {
    if (ages[i] <= age) cap = i + 1;
  }
  return cap;
};

describe('گیت اصلاحات موج ۲ آرکید (لمس برج، اهرم سنی زنده، دوز صادقانهٔ نگهبان)', () => {
  test('صفر کامنت و صفر اموجی در منابع تغییر یافته', () => {
    for (const src of changedSources) {
      expect(src).not.toMatch(/(^|\n)\s*\/\//);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
    expect(towerHtml).not.toContain('<!--');
  });

  test('برج: نوار ستونِ هر میله عرض واقعی با کف ۴۸ پیکسل و پوشش کامل تخته دارد', () => {
    expect(towerJs).toContain('function zoneSpan(boardEl, i)');
    expect(towerJs).toContain('var colW = boardEl.clientWidth / 3;');
    expect(towerJs).toContain('Math.max(Math.round(colW), 48)');
    expect(towerJs).toContain('zone.style.left = span.left + "px";');
    expect(towerJs).toContain('zone.style.width = span.width + "px";');
    expect(towerCss).toContain('min-width: 48px');
    expect(towerCss).toMatch(/\.peg-zone\s*{[^}]*min-width: 48px/);
  });

  test('برج: انتخاب لمسی با وضعیت مرئی بی‌حرکت و مسیر صفحه‌کلید ۱ تا ۳ دست‌نخورده', () => {
    expect(towerJs).toContain('zones[k].classList.toggle("zone-selected", isSelected);');
    expect(towerJs).toContain('zones[k].setAttribute("aria-pressed", isSelected ? "true" : "false");');
    expect(towerJs).toContain('zone.setAttribute("aria-pressed", "false");');
    expect(towerCss).toMatch(/\.peg-zone\.zone-selected\s*{[^}]*box-shadow: inset/);
    expect(towerCss).toMatch(/\.zone-selected\s*{[^}]*}/);
    expect(towerCss).not.toMatch(/\.zone-selected\s*{[^}]*animation/);
    const reduceBlock = towerCss.slice(towerCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    const deniedPos = reduceBlock.indexOf('.peg-zone.denied');
    expect(deniedPos).toBeGreaterThan(-1);
    expect(reduceBlock.indexOf('animation: none')).toBeGreaterThan(deniedPos);
    expect(towerJs).toContain('if (e.key === "1" || e.key === "2" || e.key === "3")');
    expect(towerJs).toContain('function onPegTap(i)');
  });

  test('برج: صفحه خودبسنده با اسکریپت بیرونی و بدون اسکریپت درون‌خطی (CSP)', () => {
    expect(towerHtml).toContain('<script src="js/tower.js"></script>');
    expect(towerHtml).not.toMatch(/<script(?![^>]*src=)/);
  });

  test('اهرم سنی: چهار بازی چراغ، نگهبان، ترمز، دنبال‌رو کلید سنی فضانام‌شده و ورودی از پارامتر سن دارند', () => {
    expect(alJs).toContain('var AGE_KEY = "alertness-fa-age";');
    expect(vgJs).toContain("AGE_KEY: 'vigilance-fa-age'");
    expect(ssJs).toContain("var AGE_KEY = STORAGE_PREFIX + 'age';");
    expect(ssJs).toContain("var STORAGE_PREFIX = 'stop-signal-fa-';");
    expect(prJs).toContain("var AGE_KEY = LS_PREFIX + 'age';");
    expect(prJs).toContain("var LS_PREFIX = 'pursuit-rotor-fa-';");
    for (const src of [alJs, vgJs, ssJs, prJs]) {
      expect(src).toContain('function readAgeFromUrl()');
      expect(src).toMatch(/URLSearchParams\((window\.)?location\.search\)\.get\((['"])age\2\)/);
      expect(src).toContain('function ageCap()');
      expect(src).toContain('function playLevelNum()');
      expect(src).toMatch(/(state\.)?levelIndex = playLevelNum\(\) - 1;/);
      expect(src).toMatch(/progress\.unlocked <= ageCap\(\)/);
      expect(src).toMatch(/if \(LEVELS\[i\]\.minAge <= CHILD_AGE\)/);
    }
  });

  test('اهرم سنی: سقف نردبان هر بازی از جدول minAge می‌آید و کودک کوچک‌تر به مراحل ۷+ نمی‌رسد', () => {
    const ladders = [
      { name: 'alertness-fa', ages: minAgesOf(alJs) },
      { name: 'vigilance-fa', ages: minAgesOf(vgJs) },
      { name: 'stop-signal-fa', ages: minAgesOf(ssJs) },
      { name: 'pursuit-rotor-fa', ages: minAgesOf(prJs) }
    ];
    expect(ladders[0].ages).toEqual([4, 4, 4, 7, 7, 7]);
    expect(ladders[1].ages).toEqual([4, 4, 4, 7, 7, 7]);
    expect(ladders[2].ages).toEqual([4, 4, 7, 7, 7]);
    expect(ladders[3].ages).toEqual([4, 4, 7, 7, 7]);
    for (const ladder of ladders) {
      expect(capFor(ladder.ages, 5)).toBeLessThan(ladder.ages.length);
      expect(capFor(ladder.ages, 7)).toBe(ladder.ages.length);
      expect(capFor(ladder.ages, 15)).toBe(ladder.ages.length);
    }
    expect(capFor(ladders[0].ages, 5)).toBe(3);
    expect(capFor(ladders[1].ages, 5)).toBe(3);
    expect(capFor(ladders[2].ages, 5)).toBe(2);
    expect(capFor(ladders[3].ages, 5)).toBe(2);
  });

  test('نگهبان توجه: پوش آغاز و پایان دوز واقعی حدود ۳ دقیقه با رقم فارسی را اعلام می‌کند', () => {
    expect(vgHtml).toContain('این نگهبانی کوتاه است و حدود ۳ دقیقه طول می‌کشد');
    expect(vgHtml).toContain('نگهبانی امروز حدود ۳ دقیقه طول کشید');
    expect((vgHtml.match(/vg-dose/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(vgCss).toContain('.vg-dose');
  });
});

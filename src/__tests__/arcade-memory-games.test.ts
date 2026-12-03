import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const mmJs = readFileSync(join(ROOT, 'public/arcade/memory-match-fa/js/memory-match.js'), 'utf8');
const mmHtml = readFileSync(join(ROOT, 'public/arcade/memory-match-fa/index.html'), 'utf8');
const mmCss = readFileSync(join(ROOT, 'public/arcade/memory-match-fa/style/memory-match.css'), 'utf8');
const nbJs = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/js/spatial-nback.js'), 'utf8');
const nbHtml = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/index.html'), 'utf8');
const nbCss = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/style/spatial-nback.css'), 'utf8');

const mmLevelMatches = mmJs.match(/\{ phase: \d, pairs: \d, cols: \d, title: '[^']+' \}/g) ?? [];
const nbLevelMatches = nbJs.match(/\{ n: \d, trials: \d+, stim: \d+, isiMin: \d+, isiMax: \d+, title: '[^']+' \}/g) ?? [];
const phaseOf = (s: string) => Number(s.match(/phase: (\d)/)![1]);
const pairsOf = (s: string) => Number(s.match(/pairs: (\d)/)![1]);
const nOf = (s: string) => Number(s.match(/n: (\d)/)![1]);
const trialsOf = (s: string) => Number(s.match(/trials: (\d+)/)![1]);
const isiMinOf = (s: string) => Number(s.match(/isiMin: (\d+)/)![1]);
const isiMaxOf = (s: string) => Number(s.match(/isiMax: (\d+)/)![1]);

const FA_DIGITS_PIN = "var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';";

describe('گیت ساختار بازی‌های حافظهٔ مستقل (جفت‌یاب چهره‌ها و ن‌پشت فضایی)', () => {
  test('صفر کامنت در js/css و صفر اموجی در هر شش فایل دو بازی', () => {
    for (const src of [mmJs, mmCss, nbJs, nbCss]) {
      expect(src).not.toMatch(/(^|\n)\s*\/\//);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
    }
    for (const src of [mmHtml, nbHtml]) {
      expect(src).not.toContain('<!--');
    }
    for (const src of [mmJs, mmHtml, mmCss, nbJs, nbHtml, nbCss]) {
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });

  test('جفت‌یاب چهره‌ها (GESI): نردبان سه‌فازی شش‌مرحله‌ای با شمار جفتِ فزاینده در هر فاز', () => {
    expect(mmLevelMatches).toHaveLength(6);
    expect(mmLevelMatches.map(phaseOf)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(mmLevelMatches.map(pairsOf)).toEqual([6, 8, 6, 8, 6, 8]);
    expect(mmJs).toContain("var PHASE_FA = { 1: 'فقط چهره', 2: 'چهره و نام', 3: 'چهره، نام و شغل' };");
    expect(mmJs).toContain("var PROGRESS_KEY = 'level';");
    const names = mmJs.match(/var NAMES = \[([^\]]+)\]/)![1].split(',');
    const jobs = mmJs.match(/var JOBS = \[([^\]]+)\]/)![1].split(',');
    expect(names).toHaveLength(12);
    expect(jobs).toHaveLength(12);
    expect(names.join(' ')).toMatch(/[\u0600-\u06FF]/);
    expect(jobs.join(' ')).toMatch(/[\u0600-\u06FF]/);
    expect(mmJs).toContain("var LEARN_TITLE = { 2: 'یاد بگیر: چهره و نام', 3: 'یاد بگیر: چهره، نام و شغل' };");
    expect(mmJs).toContain('if (level.phase === 1)');
    expect(mmJs).toContain('renderLearn(level)');
    expect(mmJs).toContain('labelCardHTML(faceIndex, level.phase === 3)');
  });

  test('جفت‌یاب چهره‌ها: کارت آغاز با قهرمان و کیکر و «شروع»، نقشهٔ مراحل و خروج گرم', () => {
    expect(mmHtml).toContain('open-hero');
    expect(mmHtml).toContain('open-kicker">مرحلهٔ امروز</p>');
    expect(mmHtml).toContain('open-title">جفت‌یاب چهره‌ها</h2>');
    expect(mmHtml).toContain('id="start-btn">شروع</button>');
    expect(mmHtml).toContain('id="panel-learn"');
    expect(mmHtml).toContain('id="learn-grid"');
    expect(mmHtml).toContain('map-dots');
    expect(mmHtml).toContain('finish-stars');
    expect(mmHtml).toContain('تمام شد؛ کاری که کردی خوب بود.');
    expect(mmHtml).toContain('GESI');
    expect(mmCss).toContain('prefers-reduced-motion');
    expect(mmCss).toContain('orientation: landscape');
    expect(mmCss).toContain('.board[data-cols="4"]');
    expect(mmCss).toContain('.board[data-cards="16"]');
    expect(mmCss).toContain('.learn-grid');
    expect(mmCss).toContain(':focus-visible');
    expect(mmCss).toContain('minmax(96px, 118px)');
    expect(mmCss).toContain('min-height: 56px');
  });

  test('ن‌پشت فضایی (WOME): نردبان بار ۱ تا ۲ با سقف باند ۴-۶ و فاصلهٔ بین‌محرکی سند', () => {
    expect(nbLevelMatches).toHaveLength(6);
    expect(nbLevelMatches.map(nOf)).toEqual([1, 1, 2, 2, 2, 2]);
    expect(nbLevelMatches.map(isiMinOf)).toEqual([2600, 2200, 2400, 2200, 2000, 1800]);
    expect(nbLevelMatches.map(isiMaxOf)).toEqual([3200, 2800, 3000, 2800, 2600, 2400]);
    expect(nbLevelMatches.map(trialsOf)).toEqual([12, 14, 16, 18, 20, 22]);
    expect(nbJs).toContain("var LEVEL_NAME = { 1: 'یک‌پشتی', 2: 'دوپشتی' };");
    expect(nbJs).not.toContain('سه‌پشتی');
    expect(nbJs).toContain('trialIsi()');
    expect(nbJs).toContain('isiMin + Math.random()');
    expect(nbHtml).toContain('بیشینهٔ بار حافظه دوپشتی است');
    expect(nbHtml).toContain('۴ تا ۶ سال');
    expect(nbHtml).toContain('حداکثر بار دو');
    expect(nbHtml).toContain('WOME');
    expect(nbHtml).not.toContain('سه');
  });

  test('ن‌پشت فضایی: کارت آغاز با قهرمان و «شروع»، نقشهٔ مراحل، کم‌حرکتی و لمس', () => {
    expect(nbHtml).toContain('open-hero');
    expect(nbHtml).toContain('open-kicker">مرحلهٔ امروز</p>');
    expect(nbHtml).toContain('id="start-btn">شروع</button>');
    expect(nbHtml).toContain('open-band');
    expect(nbHtml).toContain('map-dots');
    expect(nbHtml).toContain('همسان بود');
    expect(nbHtml).toContain('تمام شد؛ کاری که کردی خوب بود.');
    expect(nbCss).toContain('prefers-reduced-motion: reduce');
    expect(nbCss).toContain('prefers-reduced-motion: no-preference');
    expect(nbCss).toContain('@keyframes soft-pulse');
    expect(nbCss).toContain('orientation: landscape');
    expect(nbCss).toContain(':focus-visible');
    expect(nbCss).toContain('min-height: 76px');
    expect(nbCss).toContain('min-height: 60px');
    expect(nbCss).not.toContain('url(http');
    expect(nbCss).not.toContain('@import');
  });

  test('لحن کودک: بدون پیام شکست و با اعداد فارسی محلی در هر دو ماژول', () => {
    for (const src of [mmJs, mmHtml, nbJs, nbHtml]) {
      expect(src).not.toMatch(/شکست|باختی|ناکام|غلط|بدترین/);
    }
    expect(mmJs).toContain(FA_DIGITS_PIN);
    expect(nbJs).toContain(FA_DIGITS_PIN);
    expect(mmJs).toContain("var NS = 'memory-match-fa-';");
    expect(nbJs).toContain("var NS = 'spatial-nback-fa-';");
    expect(mmJs).not.toMatch(/https?:\/\//);
    expect(nbJs).not.toMatch(/https?:\/\//);
  });
});

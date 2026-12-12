import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const nbJs = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/js/spatial-nback.js'), 'utf8');
const nbHtml = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/index.html'), 'utf8');
const nbCss = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/style/spatial-nback.css'), 'utf8');

const nbLevelsBlock = (nbJs.match(/var LEVELS = \[[\s\S]*?\];/) ?? [''])[0];
const nbLevelMatches = nbLevelsBlock.match(/\{ n: \d, trials: \d+, stim: \d+, isiMin: \d+, isiMax: \d+[^}]*\}/g) ?? [];
const nOf = (s: string) => Number(s.match(/n: (\d)/)![1]);
const trialsOf = (s: string) => Number(s.match(/trials: (\d+)/)![1]);
const isiMinOf = (s: string) => Number(s.match(/isiMin: (\d+)/)![1]);
const isiMaxOf = (s: string) => Number(s.match(/isiMax: (\d+)/)![1]);

const FA_DIGITS_PIN = "var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';";

describe('گیت ساختار بازی حافظه مکان (spatial-nback-fa)', () => {
  test('صفر کامنت در js/css و صفر اموجی و صفر کامنت در HTML', () => {
    for (const src of [nbJs, nbCss]) {
      expect(src).not.toMatch(/(^|\n)\s*\/\//);
      expect(src).not.toContain('/*');
      expect(src).not.toContain('*/');
    }
    expect(nbHtml).not.toContain('<!--');
    for (const src of [nbJs, nbHtml, nbCss]) {
      expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });

  test('موج ۱.۲۸.۱۴ — نردبان بار ۱ تا ۴ با سقف قهرمان پین‌سنی ۱۰ و فاصله بین‌محرکی سند', () => {
    expect(nbLevelMatches).toHaveLength(11);
    expect(nbLevelMatches.map(nOf)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4]);
    expect(nbLevelMatches.map(isiMinOf)).toEqual([2600, 2200, 2400, 2200, 2000, 1800, 2000, 1800, 1600, 1800, 1600]);
    expect(nbLevelMatches.map(isiMaxOf)).toEqual([3200, 2800, 3000, 2800, 2600, 2400, 2600, 2400, 2200, 2400, 2200]);
    expect(nbLevelMatches.map(trialsOf)).toEqual([12, 14, 16, 18, 20, 22, 18, 20, 22, 20, 22]);
    expect(nbJs).toContain("var LEVEL_NAME = { 1: 'یک‌پشتی', 2: 'دوپشتی', 3: 'سه‌پشتی', 4: 'چهارپشتی' };");
    expect(nbJs).toContain('سه‌پشتی');
    expect(nbJs).toContain('چهار قدم عقب‌تر');
    expect(nbJs).toContain('آلبوم بی‌همتا');
    expect(nbJs).toContain('var HERO_MIN_AGE = 10;');
    expect(nbJs).toContain('heroMinAge: HERO_MIN_AGE');
    expect(nbJs).toContain('trialIsi()');
    expect(nbJs).toContain('isiMin + Math.random()');
  });

  test('پله نرم‌کن کودک (CL-4) بیرون از نردبان پایه است و فقط برای سن ≤۷ میان مرحله ۲ و ۳ می‌نشیند؛ سقف قهرمان از فیلتر سنی می‌آید', () => {
    expect(nbJs).toContain("var SOFT_LEVEL = { n: 1, trials: 16, stim: 500, isiMin: 2400, isiMax: 3000, title: 'پله آرام' };");
    expect(nbJs).toContain('function levelsForAge(age)');
    expect(nbJs).toContain('base.slice(0, 2).concat([SOFT_LEVEL], base.slice(2))');
    expect(nbJs).toContain('LEVELS = levelsForAge(CHILD_AGE);');
    expect(nbJs).toContain('function reportLevelIndex(ladder, index)');
    expect(nbLevelsBlock).not.toContain('پله آرام');
    expect((nbLevelsBlock.match(/heroMinAge: HERO_MIN_AGE/g) ?? [])).toHaveLength(2);
  });

  test('کارت آغاز با عنوان تازه «حافظه مکان»، یک خط آموزش کوتاه، نقشه مراحل و کم‌حرکتی', () => {
    expect(nbHtml).toContain('<title>حافظه مکان — مرکز جامع سنجش</title>');
    expect(nbHtml).toContain('open-title">حافظه مکان</h2>');
    expect(nbHtml).toContain('open-hint">مکانِ محرکِ چند گامِ عقب را به خاطر بسپار');
    expect(nbHtml).toContain('open-hero');
    expect(nbHtml).toContain('open-kicker">مرحله امروز</p>');
    expect(nbHtml).toContain('id="start-btn">شروع</button>');
    expect(nbHtml).toContain('map-dots');
    expect(nbHtml).toContain('همسان بود');
    expect(nbHtml).toContain('تمام شد؛ کاری که کردی خوب بود.');
    expect(nbHtml).not.toContain('یادداشت سنی');
    expect(nbHtml).not.toContain('WOME');
    expect(nbHtml).not.toContain('jspsych');
    expect(nbHtml).not.toContain('RehaCom');
    expect(nbHtml).not.toContain('open-band');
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

  test('لحن کودک: بدون پیام شکست و با اعداد فارسی محلی', () => {
    for (const src of [nbJs, nbHtml]) {
      expect(src).not.toMatch(/شکست|باختی|ناکام|غلط|بدترین/);
    }
    expect(nbJs).toContain(FA_DIGITS_PIN);
    expect(nbJs).toContain("var NS = 'spatial-nback-fa-';");
    expect(nbJs).not.toMatch(/https?:\/\//);
  });
});

describe('موج ۱.۲۷.۱۷۰ — وقفه واقعی تب مخفی و قاب کوتاه', () => {
  test('visibilitychange: آزمون در جریان بی‌ثبت لغو می‌شود و همان آزمون در بازگشت از نو اجرا می‌شود', () => {
    expect(nbJs).toContain('addEventListener("visibilitychange"');
    expect(nbJs).toContain('interruptedTrial = { index: block.index }');
    expect(nbJs).toContain('runTrial(resume)');
    expect(nbJs).toMatch(/typeof document !== 'undefined' && typeof document\.addEventListener === 'function'/);
    expect(nbJs).toContain('interruptedTrial = null;');
    expect(nbJs).not.toContain('interruptedTrial = null; //');
  });

  test('هندسه قاب کوتاه: بورد وابسته dvh، سلول بدون min-height، پاسخ داخل دید در ۳۷۵×۳۹۰', () => {
    expect(nbCss).toMatch(/@media \(max-height: 480px\) \{[\s\S]*?max-width: min\(430px, 46dvh\)/);
    expect(nbCss).toMatch(/@media \(max-height: 480px\) \{[\s\S]*?#respond-btn \{ min-height: 52px/);
    expect(nbCss).toMatch(/@media \(max-height: 480px\) \{[\s\S]*?\.cell \{ min-height: 0; \}/);
    expect(nbCss).toContain('padding: 16px 16px 20px;');
  });
});

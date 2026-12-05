import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const shellJs = readFileSync(join(ROOT, 'public/arcade/2048-fa/js/shell.js'), 'utf8');
const gameJs = readFileSync(join(ROOT, 'public/arcade/2048-fa/js/game_manager.js'), 'utf8');
const indexHtml = readFileSync(join(ROOT, 'public/arcade/2048-fa/index.html'), 'utf8');
const shellCss = readFileSync(join(ROOT, 'public/assets/arcade/sd-shell.css'), 'utf8');

type AdadkhanehPayloadInput = {
  level: number;
  score: number;
  bestTile: number;
  moves: number;
  ageYears: number | null;
};

type AdadkhanehPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    best_tile: number;
    moves_count: number;
    stars: number;
    passed: number;
  };
};

type AdadkhanehCore = {
  LEVEL_GOALS: number[];
  STAR_MOVES: Record<string, [number, number]>;
  starsOf: (goal: number, moves: number) => number;
  bestTileOf: (container: unknown) => number;
  buildPayload: (input: AdadkhanehPayloadInput) => AdadkhanehPayload;
};

const loadCore = (): AdadkhanehCore => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', shellJs)(box.module, undefined, undefined);
  const core = box.module.exports as AdadkhanehCore;
  if (typeof core.buildPayload !== 'function') { throw new Error('ADCore صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال عددخانه (2048-fa) به پل نتیجهٔ arcade — هستهٔ خالص ADCore', () => {
  test('صادرات خالص با گارد module.exports و جدول ستارهٔ D2 عین سند طراحی', () => {
    expect(shellJs).toContain("var STAR_MOVES = { 64: [60, 110], 128: [115, 210], 256: [225, 400], 512: [435, 760], 1024: [845, 1400], 2048: [1640, 2700] };");
    expect(core.LEVEL_GOALS).toEqual([64, 128, 256, 512, 1024, 2048]);
    expect(core.STAR_MOVES['64']).toEqual([60, 110]);
    expect(core.STAR_MOVES['256']).toEqual([225, 400]);
    expect(core.STAR_MOVES['2048']).toEqual([1640, 2700]);
  });

  test('مرزهای ستارهٔ مرحلهٔ ۶۴: ۶۰ حرکت سه‌ستاره و ۱۱۱ حرکت یک‌ستاره', () => {
    expect(core.starsOf(64, 59)).toBe(3);
    expect(core.starsOf(64, 60)).toBe(3);
    expect(core.starsOf(64, 61)).toBe(2);
    expect(core.starsOf(64, 110)).toBe(2);
    expect(core.starsOf(64, 111)).toBe(1);
  });

  test('مرزهای ستارهٔ مرحلهٔ ۲۰۴۸: ۱۶۴۰ حرکت سه‌ستاره و ۲۷۰۱ حرکت یک‌ستاره', () => {
    expect(core.starsOf(2048, 1639)).toBe(3);
    expect(core.starsOf(2048, 1640)).toBe(3);
    expect(core.starsOf(2048, 1641)).toBe(2);
    expect(core.starsOf(2048, 2700)).toBe(2);
    expect(core.starsOf(2048, 2701)).toBe(1);
  });

  test('بارنامهٔ طلایی completed: ورودی {level:3, score:1240, bestTile:128, moves:234, ageYears:9} با ستارهٔ جدول ۲۵۶', () => {
    const payload = core.buildPayload({ level: 3, score: 1240, bestTile: 128, moves: 234, ageYears: 9 });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: '2048-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 1240,
      age_years: 9,
      metrics: { best_tile: 128, moves_count: 234, stars: 2, passed: 1 }
    });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['best_tile', 'moves_count', 'passed', 'stars']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
  });

  test('بارنامهٔ بدون سن: age_years نُل می‌ماند و ستاره از جدول هدف درست خوانده می‌شود', () => {
    const payload = core.buildPayload({ level: 1, score: 120, bestTile: 64, moves: 48, ageYears: null });
    expect(payload.age_years).toBeNull();
    expect(payload.level_index).toBe(1);
    expect(payload.metrics.stars).toBe(3);
    expect(payload.metrics.passed).toBe(1);
  });

  test('bestTileOf با تیپ‌زدگی اردکی روی querySelectorAll و اسکن className کاشی‌ها', () => {
    expect(shellJs).toContain('function bestTileOf');
    const fake = {
      querySelectorAll: () => [
        { className: 'tile tile-2 tile-position-0-1' },
        { className: 'tile tile-64 tile-position-3-2' },
        { className: 'tile tile-32 tile-position-1-1' }
      ]
    };
    expect(core.bestTileOf(fake)).toBe(64);
    expect(core.bestTileOf({ querySelectorAll: () => [] })).toBe(0);
    expect(core.bestTileOf(null)).toBe(0);
  });

  test('ساختار اتصال: گارد صادرات، رویداد وضعیت، قلاب‌های begin و report و شمارندهٔ حرکت', () => {
    expect(shellJs).toContain("if (typeof module !== 'undefined' && module.exports) {");
    expect(shellJs).toContain('module.exports = ADCore;');
    expect(shellJs).toContain("'adadkhaneh:state'");
    expect(shellJs).toContain('window.ArcadeBridge && window.ArcadeBridge.begin()');
    expect(shellJs).toContain('window.ArcadeBridge && window.ArcadeBridge.report(');
    expect(shellJs).toContain('var lastMoves = (lastState && lastState.moves) || 0;');
    expect(shellJs).toContain('var levelPassed = playLevelIndex() + 1;');
    expect(shellJs).toContain("var AGE_KEY = '2048-fa-age';");
    expect(shellJs).toContain("if (typeof window === 'undefined' || typeof document === 'undefined') {");
    expect((gameJs.match(/this\.moves\s*=\s*0;/g) || []).length).toBe(2);
    expect(gameJs).toContain('this.moves += 1;');
    expect(gameJs).toContain("document.dispatchEvent(new CustomEvent('adadkhaneh:state'");
  });

  test('کران سنی D10: هر دو گارد readStoredAge و readAgeFromUrl بازهٔ ۸ تا ۱۵ را می‌بندند (بدون بازهٔ ۳)', () => {
    expect((shellJs.match(/value >= 8 && value <= 15/g) || []).length).toBe(2);
    expect(shellJs).not.toContain('value >= 3 && value <= 15');
  });

  test('ساختار صفحه: تگ پل پیش از shell.js و متن سنی اصلاح‌شده و z-index پرده بالای ۵۰ در پوستهٔ مشترک', () => {
    expect(indexHtml).toContain('<script src="/assets/arcade/bridge/arcade-bridge.js" defer></script>');
    const bridgeIdx = indexHtml.indexOf('/assets/arcade/bridge/arcade-bridge.js');
    const shellIdx = indexHtml.indexOf('js/shell.js');
    expect(bridgeIdx).toBeGreaterThan(-1);
    expect(shellIdx).toBeGreaterThan(-1);
    expect(bridgeIdx).toBeLessThan(shellIdx);
    expect(indexHtml).toContain('مرحله‌های ۴ تا ۶ برای ۸ سال به بالا چیده شده‌اند.');
    const curtainStart = shellCss.indexOf('.play-open,');
    const curtainEnd = shellCss.indexOf('.play-open[hidden]');
    const curtainBlock = shellCss.slice(curtainStart, curtainEnd);
    const zMatch = curtainBlock.match(/z-index:\s*(\d+)/);
    if (!zMatch) { throw new Error('z-index پرده‌های پوسته یافت نشد'); }
    expect(Number(zMatch[1])).toBeGreaterThan(50);
  });
});

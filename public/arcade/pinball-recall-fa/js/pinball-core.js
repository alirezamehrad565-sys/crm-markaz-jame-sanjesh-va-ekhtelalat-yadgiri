(function () {
  'use strict';

  /* هسته خالص «آینه‌های پنهان» — پورت وفادار منطق open-pinball-recall (ISC — Mathieu CAROFF)
     هر تابع خالص و قطعی با بذر است؛ لایه نمایش (pinball-app.js) و آزمون‌های criterion هر دو
     از همین فایل می‌خوانند. ترتیب و معنای توابع عین منبع است: createStart، createBumperArray،
     createTrail، createGame، resolveRound. */

  var DIRECTIONS = ['up', 'down', 'left', 'right'];

  var MOVE_DELTA = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  var OPPOSITE = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left'
  };

  /* آینه "\" (diagonalDown) — کلید، جهتِ ورود توپ به خانه است */
  var DIAGONAL_DOWN_TURNS = {
    up: 'right',
    down: 'left',
    left: 'down',
    right: 'up'
  };

  /* آینه "/" (diagonalUp) */
  var DIAGONAL_UP_TURNS = {
    up: 'left',
    down: 'right',
    left: 'up',
    right: 'down'
  };

  function opposite(d) {
    return OPPOSITE[d];
  }

  function moveFromDirection(d) {
    return MOVE_DELTA[d];
  }

  function bumperTurn(bumper, enter) {
    if (bumper === 'empty') {
      return OPPOSITE[enter];
    }
    if (bumper === 'diagonalDown') {
      return DIAGONAL_DOWN_TURNS[enter];
    }
    return DIAGONAL_UP_TURNS[enter];
  }

  /* RNG قطعی mulberry32 — جای seedrandom منبع با گنج صفر-وابستگی؛ توزیع یکنواخت کافی است */
  function makeRandom(seed) {
    var h = 1779033703 ^ String(seed).length;
    var i;
    for (i = 0; i < String(seed).length; i++) {
      h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    var a = h >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newSeed() {
    return Math.random().toString(36).slice(2, 10).toUpperCase();
  }

  function createGrid(size, initialValue) {
    var rows = [];
    var y;
    for (y = 0; y < size; y++) {
      rows.push([]);
    }
    for (y = 0; y < size; y++) {
      var x;
      for (x = 0; x < size; x++) {
        rows[y].push(initialValue);
      }
    }
    return rows;
  }

  function createStart(size, random) {
    var pick = Math.floor(random() * 4) % 4;
    var position = Math.floor(random() * size) + 1;
    var start = { direction: 'up', x: position, y: size + 1 };
    if (pick === 1) {
      start = { direction: 'down', x: position, y: 0 };
    } else if (pick === 2) {
      start = { direction: 'left', x: size + 1, y: position };
    } else if (pick === 3) {
      start = { direction: 'right', x: 0, y: position };
    }
    return start;
  }

  function createBumperArray(size, bumperCount, random, grid) {
    var bumpers = [];
    var k;
    for (k = 0; k < bumperCount; k++) {
      var direction = random() >= 0.5 ? 'diagonalUp' : 'diagonalDown';
      var optionCount = size * size - k;
      var index = Math.floor(random() * optionCount) % optionCount;
      var position = null;
      var count = 0;
      for (var y = 0; y < size && position === null; y++) {
        for (var x = 0; x < size; x++) {
          if (grid[y][x] === 'empty') {
            count++;
          }
          if (count > index) {
            position = { y: y, x: x };
            break;
          }
        }
      }
      if (position === null) {
        position = { y: 0, x: 0 };
      }
      grid[position.y][position.x] = direction;
      bumpers.push({ x: position.x, y: position.y, direction: direction });
    }
    return bumpers;
  }

  function createTrail(size, start, grid, counter) {
    var trail = [];
    var cursor = { x: start.x, y: start.y };
    var direction = start.direction;
    var guard = 0;
    while (true) {
      var delta = MOVE_DELTA[direction];
      cursor.x += delta.x;
      cursor.y += delta.y;
      if (cursor.x <= 0 || cursor.x > size || cursor.y <= 0 || cursor.y > size) {
        trail.push({ x: cursor.x, y: cursor.y, in: OPPOSITE[direction], out: direction });
        break;
      }
      var bumper = grid[cursor.y - 1][cursor.x - 1];
      if (bumper !== 'empty') {
        counter.count += 1;
      }
      var enter = OPPOSITE[direction];
      var out = bumperTurn(bumper, enter);
      trail.push({ x: cursor.x, y: cursor.y, in: enter, out: out });
      direction = out;
      guard += 1;
      if (guard > 400) {
        break;
      }
    }
    return trail;
  }

  /* ساختن یک دور کامل؛ تضمین منبع: مسیر توپ دست‌کم از دو آینه می‌گذرد وگرنه بذر تازه */
  function createGame(size, bumperCount, random) {
    var cap = Math.min(bumperCount, size * size);
    var start = createStart(size, random);
    var grid = null;
    var bumpers = [];
    var trail = [];
    var attempt;
    for (attempt = 0; attempt < 1000; attempt++) {
      grid = createGrid(size, 'empty');
      bumpers = createBumperArray(size, cap, random, grid);
      var counter = { count: 0 };
      trail = createTrail(size, start, grid, counter);
      if (counter.count >= 2) {
        break;
      }
    }
    return { size: size, bumperCount: cap, start: start, grid: grid, bumperArray: bumpers, trail: trail };
  }

  /* نردبان سازگارشوی دشواری — عین resolveRound منبع (شامل آزمون‌های خود آن) */
  function resolveRound(state, victory) {
    var size = state.size;
    var bumperCount = state.bumperCount;
    var score = state.score;
    if (victory) {
      bumperCount += 1;
      score += size * bumperCount * 10;
    } else {
      bumperCount -= 3;
    }
    if (bumperCount < 3 * size - 10) {
      if (size > 3) {
        size -= 1;
        bumperCount += 2;
      }
    } else if (bumperCount > 3 * size - 5) {
      size += 1;
      bumperCount -= 2;
    }
    if (bumperCount < 2) {
      bumperCount = 2;
    }
    var remaining = state.remaining - 1;
    return {
      size: size,
      bumperCount: bumperCount,
      remaining: remaining,
      score: score,
      isGameOver: remaining <= 1
    };
  }

  /* موج ۱.۲۸.۱۶ — پلهٔ نرم شکست کودک (نردبان تخصصی): برای سن ≤۷ باخت فقط یک آینه پس
     می‌دهد نه سه — شکست باید اطلاع بدهد نه غرق کند؛ نقد پله کودک §۶-۷ «باخت اول −۳
     آینه به آشفتگی می‌رسد» فقط آغاز را نرم کرده بود، خودِ گام مردود نه. مسیر پیروزی
     و باند اندازه و کف ۲ عین resolveRound است؛ برای بالای ۷ سال همان منبع. */
  function resolveRoundForAge(state, victory, age) {
    if (!isChildAge(age)) {
      return resolveRound(state, victory);
    }
    var size = state.size;
    var bumperCount = state.bumperCount;
    var score = state.score;
    if (victory) {
      bumperCount += 1;
      score += size * bumperCount * 10;
    } else {
      bumperCount -= 1;
    }
    if (bumperCount < 3 * size - 10) {
      if (size > 3) {
        size -= 1;
        bumperCount += 2;
      }
    } else if (bumperCount > 3 * size - 5) {
      size += 1;
      bumperCount -= 2;
    }
    if (bumperCount < 2) {
      bumperCount = 2;
    }
    var remaining = state.remaining - 1;
    return {
      size: size,
      bumperCount: bumperCount,
      remaining: remaining,
      score: score,
      isGameOver: remaining <= 1
    };
  }

  function clampInt(value, min, max) {
    var n = Number(value);
    if (!Number.isFinite(n)) {
      return min;
    }
    n = Math.round(n);
    if (n < min) {
      return min;
    }
    if (n > max) {
      return max;
    }
    return n;
  }

  function buildPayload(input) {
    var data = input || {};
    var rounds = clampInt(data.rounds, 1, 30);
    var hits = clampInt(data.hits, 0, rounds);
    var score = clampInt(data.score, 0, 100000);
    var acc = rounds > 0 ? hits / rounds : 0;
    return {
      schema_version: 1,
      game_slug: 'pinball-recall-fa',
      level_index: clampInt(data.levelIndex, 1, 16),
      end_state: 'completed',
      score_raw: score,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : clampInt(data.ageYears, 3, 15),
      metrics: {
        pb_rounds: rounds,
        pb_hits: hits,
        pb_misses: clampInt(data.misses, 0, rounds),
        pb_accuracy: acc,
        pb_score: score,
        pb_best_size: clampInt(data.bestSize, 3, 12),
        pb_best_bumpers: clampInt(data.bestBumpers, 2, 60)
      }
    };
  }

  /* زمان نمایش آینه‌ها — عین منبع: پایه ۲۰۰۰ + ۲۰۰ به‌ازای هر آینه */
  function bumperViewTimeMs(bumperCount) {
    return 2000 + 200 * bumperCount;
  }

  var DEFAULT_ROUND_COUNT = 7;

  /* پله کودک (CL-5) — آغاز تخته ۴×۴ با ۳ آینه و سرعت آرام برای سن ≤۷؛ نردبان resolveRound و کف ۲ همان است */
  var START_BUMPERS = 5;
  var CHILD_START_BUMPERS = 3;
  var BASE_CELLS_PER_SECOND = 6;
  var CHILD_CELLS_PER_SECOND = 4.5;
  var CHILD_MAX_AGE = 7;

  function isChildAge(age) {
    return age !== null && age !== undefined && age <= CHILD_MAX_AGE;
  }

  function startBumperCountFor(age) {
    return isChildAge(age) ? CHILD_START_BUMPERS : START_BUMPERS;
  }

  function cellsPerSecondFor(age) {
    return isChildAge(age) ? CHILD_CELLS_PER_SECOND : BASE_CELLS_PER_SECOND;
  }

  var PinballCore = {
    DIRECTIONS: DIRECTIONS,
    MOVE_DELTA: MOVE_DELTA,
    OPPOSITE: OPPOSITE,
    opposite: opposite,
    moveFromDirection: moveFromDirection,
    bumperTurn: bumperTurn,
    makeRandom: makeRandom,
    newSeed: newSeed,
    createGrid: createGrid,
    createStart: createStart,
    createBumperArray: createBumperArray,
    createTrail: createTrail,
    createGame: createGame,
    resolveRound: resolveRound,
    resolveRoundForAge: resolveRoundForAge,
    buildPayload: buildPayload,
    bumperViewTimeMs: bumperViewTimeMs,
    DEFAULT_ROUND_COUNT: DEFAULT_ROUND_COUNT,
    startBumperCountFor: startBumperCountFor,
    cellsPerSecondFor: cellsPerSecondFor
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PinballCore;
  }
  if (typeof window !== 'undefined') {
    window.PinballCore = PinballCore;
  }
})();

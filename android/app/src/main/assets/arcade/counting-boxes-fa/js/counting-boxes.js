(function () {
  "use strict";

  /* شمارش مکعب‌ها — هسته خالص پورت وفادار از بازی Counting Boxes
     (https://github.com/loethen/freefocusgames @ 4b413da — AGPL-3.0).
     این فایل فقط هسته تست‌پذیر است: نردبان سطوح، مولدهای الگو، قواعد برج و
     بارنامه نتیجه — بدون هیچ DOM/نمایش. لایه نمایش Three.js در js/counting-boxes-ui.js
     است (پورت وفادار GameComponent.tsx). اقتباس کد از منبع AGPL-3.0 با اجازه کارفرما
     برای پروژه آموزشی؛ مستند در docs/provenance/counting-boxes-fa-source.md. */

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  var LEVELS_TOTAL = 11;
  var GRID = 5;
  var FLY_IN_MS = 3000;

  /* نردبان سطوح — پایه از LEVEL_CONFIGS منبع؛ موج ۱.۲۷.۱۷۶ به حکم کارفرما «زمانش کمه»:
     زمان مشاهده همه مراحل بلندتر شد (سطح‌های پرشمار random_fill تا ۳ برابر) —
     انحراف آگاهانه از مأخذ به دستور مالک؛ در سند منشأ ثبت شده است.
     موج ۱.۲۸.۱۷ — همه پایه‌ها: پین سنی هر پله (قرارداد نردبان سراسری — کودک کم‌سن‌تر
     ناحیهٔ بالاتر را نمی‌بیند؛ این بازی تا امروز هیچ پینی نداشت و کودک ۴ ساله به شمارش
     پرشمار می‌رسید) + دو پلهٔ قهرمان پایه پنجم و ششم (L10/L11) — سختی فقط از شمار مکعب،
     پرواز و وقت دیدنِ هم‌فلسفهٔ ۱۷۶؛ مکانیک دست نخورده */
  var LEVELS = [
    { blocks: [3, 4], patterns: ["corner"], observeMs: [1200, 1500], flyInChance: 0, minAge: 4 },
    { blocks: [4, 6], patterns: ["line", "tower"], observeMs: [1000, 1300], flyInChance: 0.5, minAge: 5 },
    { blocks: [5, 7], patterns: ["cross", "tower"], observeMs: [900, 1200], flyInChance: 0.5, minAge: 6 },
    { blocks: [7, 9], patterns: ["scattered", "tower"], observeMs: [900, 1200], flyInChance: 0.5, minAge: 7 },
    { blocks: [3, 4], patterns: ["random_fill"], observeMs: [650, 800], flyInChance: 0, minAge: 8 },
    { blocks: [20, 23], patterns: ["random_fill"], observeMs: [900, 1100], flyInChance: 0, minAge: 8 },
    /* موج ۱.۲۸.۱۳ — سه پلهٔ سخت‌تر نردبان: پراکندهٔ تند، پرندهٔ پراکنده، شمارش تندِ پرشمار؛
       بازهٔ مکعب‌ها زیر ظرفیت ۲۵ خانه می‌ماند
       موج ۱.۲۸.۱۵ — حکم کارفرما «شمارش مکعب ها زمانش کمه» به این سه پلهٔ تازه هم رسید:
       این مراحل پس از رژیم زمانی موج ۱۷۶ نوشته شده بودند اما با فلسفهٔ قدیمی (زمان کوتاهِ
       بزرگسال) — شمارش ۱۸ تا ۲۲ مکعب پراکنده در ۶۰۰ تا ۷۵۰ میلی‌ثانیه برای هیچ‌کس ناممکن
       است و سقف قهرمان «چالش» نمی‌شد، «شکست تصادفی» می‌شد. زمان مشاهده هم‌فلسفهٔ موج ۱۷۶
       بلند شد: L7/L8 هم‌دورهٔ L4 پراکنده (۹۰۰–۱۲۰۰) و L9 هم‌الگوی L6 پرشمارِ random_fill
       (۹۰۰–۱۱۰۰)؛ سخت‌ترشدن فقط از راه شمار مکعب و پرواز و الگو می‌آید، نه از بریدن وقت دیدن —
       انحراف آگاهانهٔ دوم از مأخذ به دستور مالک؛ در سند منشأ ثبت شده است. */
    { blocks: [8, 10], patterns: ["scattered"], observeMs: [900, 1150], flyInChance: 0.5, minAge: 9 },
    { blocks: [10, 13], patterns: ["scattered", "tower"], observeMs: [900, 1150], flyInChance: 0.75, minAge: 9 },
    { blocks: [18, 22], patterns: ["random_fill"], observeMs: [900, 1100], flyInChance: 0, minAge: 10 },
    /* پله‌های قهرمان پایه پنجم و ششم — تراکم تا ظرفیت ۲۵ خانه، وقت دیدن هم‌فلسفهٔ L6/L9 */
    { blocks: [20, 24], patterns: ["random_fill"], observeMs: [850, 1050], flyInChance: 0.5, minAge: 11 },
    { blocks: [22, 25], patterns: ["random_fill"], observeMs: [800, 1000], flyInChance: 0, minAge: 12 }
  ];

  /* قواعد برج — عین مولد tower منبع: یک تا دو برج روی خانه‌های گوشه، ارتفاع ۲ تا ۳؛
     تک‌مکعب‌های باقی‌مانده فقط در خانه‌های دیده‌شدنی (ده تلاش بازتولید، بازگشت به
     تک‌مکعب تخت). */
  var TOWER_CELLS = [[0, 0], [0, 4], [4, 0], [4, 4]];
  var TOWER_MIN_HEIGHT = 2;
  var TOWER_MAX_HEIGHT = 3;
  var SINGLE_PLACE_ATTEMPTS = 10;

  /* خانه‌های هر الگو — عین معنای PatternGenerators منبع:
     corner = چهار ربع گوشه ۲×۲ — خانه‌هایی که ردیف و ستون میانی را کنار می‌گذارند (۱۶ خانه)
     line / cross = ردیف میانی ∪ ستون میانی (۹ خانه — در منبع هم‌بایت‌اند)
     scattered / random_fill = همه ۲۵ خانه */
  function patternCells(pattern) {
    var cells = [];
    for (var r = 0; r < GRID; r++) {
      for (var c = 0; c < GRID; c++) {
        var take = false;
        if (pattern === "corner") {
          take = (r <= 1 || r >= 3) && (c <= 1 || c >= 3);
        } else if (pattern === "line" || pattern === "cross") {
          take = r === 2 || c === 2;
        } else if (pattern === "scattered" || pattern === "random_fill") {
          take = true;
        }
        if (take) { cells.push([r, c]); }
      }
    }
    return cells;
  }

  function sumHeights(heightMap) {
    var total = 0;
    if (!heightMap) { return 0; }
    for (var r = 0; r < heightMap.length; r++) {
      var row = heightMap[r];
      for (var c = 0; c < row.length; c++) {
        if (typeof row[c] === "number" && isFinite(row[c]) && row[c] > 0) {
          total += Math.floor(row[c]);
        }
      }
    }
    return total;
  }

  /* خانه‌های پشتِ سرِ برج از دید دوربین — تعبیر مستند انحراف: در نمای دوربین منبع (۱۰،۱۰،۱۰)
     قطرِ دید راستای قطر اصلی شبکه است؛ برج در خانه (r0,c0) تک‌مکعب خانه‌های (r0−k, c0−k) را می‌پوشاند.
     (منبع با هندسه پرتو دوربین همین راستای دید را می‌دهد.) */
  function occludedCells(towers) {
    var blocked = {};
    for (var i = 0; i < towers.length; i++) {
      var r0 = towers[i].r;
      var c0 = towers[i].c;
      for (var k = 1; k < GRID; k++) {
        var r = r0 - k;
        var c = c0 - k;
        if (r < 0 || c < 0) { break; }
        blocked[r + "," + c] = true;
      }
    }
    return blocked;
  }

  function randInt(min, max, random) {
    return min + Math.floor(random() * (max - min + 1));
  }

  function shuffled(cells, random) {
    var out = cells.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function placeSingles(heightMap, towers, remaining, random) {
    if (remaining <= 0) { return; }
    var empty = [];
    for (var r = 0; r < GRID; r++) {
      for (var c = 0; c < GRID; c++) {
        if (heightMap[r][c] === 0) { empty.push([r, c]); }
      }
    }
    var blocked = occludedCells(towers);
    for (var attempt = 0; attempt < SINGLE_PLACE_ATTEMPTS; attempt++) {
      var candidates = shuffled(empty, random).filter(function (cell) {
        return !blocked[cell[0] + "," + cell[1]];
      });
      if (candidates.length >= remaining) {
        for (var i = 0; i < remaining; i++) {
          heightMap[candidates[i][0]][candidates[i][1]] = 1;
        }
        return;
      }
    }
    /* بازگشت به امن منبع (fallback منبع): تک‌مکعب‌های تخت روی هر خانه خالی */
    var fallback = shuffled(empty, random);
    for (var j = 0; j < remaining && j < fallback.length; j++) {
      heightMap[fallback[j][0]][fallback[j][1]] = 1;
    }
  }

  function buildLevel(levelIndex, random) {
    var spec = LEVELS[Math.min(LEVELS_TOTAL, Math.max(1, levelIndex)) - 1];
    var rnd = typeof random === "function" ? random : Math.random;
    var targetBlocks = randInt(spec.blocks[0], spec.blocks[1], rnd);
    var pattern = spec.patterns[Math.floor(rnd() * spec.patterns.length)];
    var heightMap = [];
    for (var r = 0; r < GRID; r++) {
      var row = [];
      for (var c = 0; c < GRID; c++) { row.push(0); }
      heightMap.push(row);
    }
    if (pattern === "tower") {
      var numTowers = randInt(1, 2, rnd);
      var corners = shuffled(TOWER_CELLS, rnd);
      var towerSum = 0;
      for (var t = 0; t < numTowers; t++) {
        /* ارتفاع هر برج ۲ تا ۳؛ در بندِ گنجایش شمار مکعبِ همان سطح کوتاه‌تر می‌شود
           (قرارداد پین‌شده آزمون معیار: پاسخ همیشه برابر targetBlocks است). */
        var maxH = Math.min(TOWER_MAX_HEIGHT, targetBlocks - towerSum - 2 * (numTowers - 1 - t));
        if (maxH < TOWER_MIN_HEIGHT) { break; }
        var h = randInt(TOWER_MIN_HEIGHT, maxH, rnd);
        heightMap[corners[t][0]][corners[t][1]] = h;
        towerSum += h;
      }
      var towers = [];
      for (var tr = 0; tr < GRID; tr++) {
        for (var tc = 0; tc < GRID; tc++) {
          if (heightMap[tr][tc] > 1) { towers.push({ r: tr, c: tc }); }
        }
      }
      placeSingles(heightMap, towers, targetBlocks - towerSum, rnd);
    } else {
      var cells = shuffled(patternCells(pattern), rnd);
      for (var i = 0; i < targetBlocks && i < cells.length; i++) {
        heightMap[cells[i][0]][cells[i][1]] = 1;
      }
    }
    return {
      levelIndex: Math.min(LEVELS_TOTAL, Math.max(1, levelIndex)),
      pattern: pattern,
      targetBlocks: targetBlocks,
      heightMap: heightMap,
      answer: sumHeights(heightMap),
      observeMs: randInt(spec.observeMs[0], spec.observeMs[1], rnd),
      flyIn: rnd() < spec.flyInChance
    };
  }

  /* نرمال‌سازی ورودی دوبیس: ارقام فارسی (۰-۹)، عربی (٠-٩) و لاتین همه به عدد */
  function normalizeDigits(raw) {
    var s = String(raw === null || raw === undefined ? "" : raw)
      .replace(/[\u06F0-\u06F9]/g, function (ch) { return String(ch.charCodeAt(0) - 0x06F0); })
      .replace(/[\u0660-\u0669]/g, function (ch) { return String(ch.charCodeAt(0) - 0x0660); })
      .replace(/\s+/g, "");
    if (s === "") { return NaN; }
    return /^[0-9]+$/.test(s) ? parseInt(s, 10) : NaN;
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  /* بارنامه نتیجه — قرارداد پل arcade؛ بدون duration_ms و بدون هیچ رشته فارسی.
     موج ۱۷۲ (F-A4): سنجه خام دوره‌ای metrics.cb_detail — آرایه حداکثر ۱۱ آیتم
     {l,u,a,ok,rt} عددی/بولی خالص؛ هر آیتم بی‌اعتبار دور ریخته می‌شود.
     موج ۱.۲۸.۱۳: سقف‌ها با نردبان نه‌مرحله‌ای همگام شد (۶ → ۹).
     موج ۱.۲۸.۱۷: سقف‌ها با نردبان یازده‌مرحله‌ای همگام شد (۹ → ۱۱). */
  function normalizeDetail(raw) {
    if (!Array.isArray(raw)) { return []; }
    var out = [];
    for (var i = 0; i < raw.length && out.length < LEVELS_TOTAL; i++) {
      var it = raw[i] || {};
      if (typeof it.level !== "number" || !isFinite(it.level)) { continue; }
      out.push({
        l: Math.min(LEVELS_TOTAL, Math.max(1, Math.round(it.level))),
        u: typeof it.userAnswer === "number" && isFinite(it.userAnswer)
          ? Math.min(99, Math.max(0, Math.round(it.userAnswer))) : 0,
        a: typeof it.correctAnswer === "number" && isFinite(it.correctAnswer)
          ? Math.min(99, Math.max(0, Math.round(it.correctAnswer))) : 0,
        ok: it.correct === true,
        rt: typeof it.rt === "number" && isFinite(it.rt)
          ? Math.min(600000, Math.max(0, Math.round(it.rt))) : 0
      });
    }
    return out;
  }

  function buildPayload(input) {
    var data = input || {};
    /* موج ۱.۲۸.۱۷ — کلمپ‌ها از ۹ ثابت به LEVELS_TOTAL رسیدند (۱۱ پله؛ دو پلهٔ قهرمان تازه) */
    var correct = typeof data.correct === "number" && isFinite(data.correct)
      ? Math.min(LEVELS_TOTAL, Math.max(0, Math.round(data.correct))) : 0;
    var rounds = typeof data.rounds === "number" && isFinite(data.rounds)
      ? Math.min(LEVELS_TOTAL, Math.max(1, Math.round(data.rounds))) : 1;
    var blocks = typeof data.blocks === "number" && isFinite(data.blocks)
      ? Math.min(200, Math.max(0, Math.round(data.blocks))) : 0;
    var level = typeof data.levelIndex === "number" && isFinite(data.levelIndex)
      ? Math.min(LEVELS_TOTAL, Math.max(1, Math.round(data.levelIndex))) : 1;
    return {
      schema_version: 1,
      game_slug: "counting-boxes-fa",
      level_index: level,
      end_state: "completed",
      score_raw: correct,
      age_years: normalizeAge(data.ageYears),
      metrics: {
        cb_correct: correct,
        cb_rounds: rounds,
        cb_blocks: blocks,
        cb_level: level,
        cb_detail: normalizeDetail(data.detail)
      }
    };
  }

  var CountingBoxesCore = {
    LEVELS_TOTAL: LEVELS_TOTAL,
    GRID: GRID,
    FLY_IN_MS: FLY_IN_MS,
    LEVELS: LEVELS,
    TOWER_CELLS: TOWER_CELLS,
    TOWER_MIN_HEIGHT: TOWER_MIN_HEIGHT,
    TOWER_MAX_HEIGHT: TOWER_MAX_HEIGHT,
    SINGLE_PLACE_ATTEMPTS: SINGLE_PLACE_ATTEMPTS,
    faNum: faNum,
    patternCells: patternCells,
    sumHeights: sumHeights,
    occludedCells: occludedCells,
    buildLevel: buildLevel,
    normalizeDigits: normalizeDigits,
    normalizeAge: normalizeAge,
    normalizeDetail: normalizeDetail,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = CountingBoxesCore;
  }

  if (typeof window !== "undefined") {
    window.CountingBoxesCore = CountingBoxesCore;
  }
})();

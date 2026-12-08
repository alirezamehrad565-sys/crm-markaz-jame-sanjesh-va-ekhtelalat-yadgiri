(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* شمارش مکعب‌ها — بازپیاده‌سازی آزاد (clean-room) از پارادایم Counting Boxes
     پارادایم FreeFocusGames؛ هیچ کدی از منبع کپی نشده است. صحنهٔ ایزومتریک با شبکهٔ
     زمین ۵×۵ و مکعب‌های یکنواخت تصادفی؛ بازیکن شمار کل مکعب‌ها (مجموع ارتفاع برج‌ها)
     را می‌گوید. شش سطح ثابت با پارامترهای عین منبع؛ دوربین ایزومتریک با Canvas 2D
     بازسازی شده (انحراف سندشده: Canvas 2D به‌جای Three.js WebGL). بدون تایمر مرئی،
     بدون امتیاز، بدون رکورد؛ ارقام فارسی. */

  var LEVELS_TOTAL = 6;
  var GRID = 5;
  var FLY_IN_MS = 3000;

  /* نردبان سطوح — عین منبع: بازهٔ شمار مکعب، استخر الگو، بازهٔ زمان مشاهده، شانس fly-in */
  var LEVELS = [
    { blocks: [3, 4], patterns: ["corner"], observeMs: [800, 1000], flyInChance: 0 },
    { blocks: [4, 6], patterns: ["line", "tower"], observeMs: [700, 800], flyInChance: 0.5 },
    { blocks: [5, 7], patterns: ["cross", "tower"], observeMs: [600, 800], flyInChance: 0.5 },
    { blocks: [7, 9], patterns: ["scattered", "tower"], observeMs: [600, 800], flyInChance: 0.5 },
    { blocks: [3, 4], patterns: ["random_fill"], observeMs: [250, 300], flyInChance: 0 },
    { blocks: [20, 23], patterns: ["random_fill"], observeMs: [300, 400], flyInChance: 0 }
  ];

  /* قواعد برج — عین منبع: یک تا دو برج روی خانه‌های گوشه، ارتفاع ۲ تا ۳؛ تک‌مکعب‌های
     باقی‌مانده فقط در خانه‌های دیده‌شدنی (ده تلاش بازتولید، بازگشت به تک‌مکعب تخت) */
  var TOWER_CELLS = [[0, 0], [0, 4], [4, 0], [4, 4]];
  var TOWER_MIN_HEIGHT = 2;
  var TOWER_MAX_HEIGHT = 3;
  var SINGLE_PLACE_ATTEMPTS = 10;

  /* خانه‌های هر الگو — عین معنای منبع:
     corner = چهار ربع گوشهٔ ۲×۲ — خانه‌هایی که ردیف و ستون میانی را کنار می‌گذارند (۱۶ خانه)
     line / cross = ردیف میانی ∪ ستون میانی (۹ خانه — در منبع هم‌بایت‌اند)
     scattered / random_fill = همهٔ ۲۵ خانه */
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

  /* خانه‌های پشتِ سرِ برج از دید دوربین — تعبیر مستند انحراف: در نمای ایزومتریک قطرِ دید
     راستای قطر اصلی شبکه است؛ برج در خانهٔ (r0,c0) تک‌مکعب خانه‌های (r0−k, c0−k) را می‌پوشاند. */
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
    /* بازگشت به امن منبع: تک‌مکعب‌های تخت روی هر خانهٔ خالی */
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
        /* ارتفاع هر برج ۲ تا ۳؛ در بندِ گنجایش شمار مکعبِ همان سطح کوتاه‌تر می‌شود */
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

  /* بارنامهٔ نتیجه — قرارداد پل arcade؛ بدون duration_ms و بدون هیچ رشتهٔ فارسی */
  function buildPayload(input) {
    var data = input || {};
    var correct = typeof data.correct === "number" && isFinite(data.correct)
      ? Math.min(6, Math.max(0, Math.round(data.correct))) : 0;
    var rounds = typeof data.rounds === "number" && isFinite(data.rounds)
      ? Math.min(6, Math.max(1, Math.round(data.rounds))) : 1;
    var blocks = typeof data.blocks === "number" && isFinite(data.blocks)
      ? Math.min(200, Math.max(0, Math.round(data.blocks))) : 0;
    var level = typeof data.levelIndex === "number" && isFinite(data.levelIndex)
      ? Math.min(6, Math.max(1, Math.round(data.levelIndex))) : 1;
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
        cb_level: level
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
    patternCells: patternCells,
    sumHeights: sumHeights,
    occludedCells: occludedCells,
    buildLevel: buildLevel,
    normalizeDigits: normalizeDigits,
    normalizeAge: normalizeAge,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = CountingBoxesCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  window.CountingBoxesCore = CountingBoxesCore;

  /* ---------- لایهٔ نمایش (فقط مرورگر) ---------- */

  var AGE_KEY = "counting-boxes-fa-age";
  var SHARED_AGE_KEY = "spatial-nback-fa-age";

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      if (raw === null) { raw = window.localStorage.getItem(SHARED_AGE_KEY); }
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (e) {
      return null;
    }
  }

  function storeAge(age) {
    try {
      window.localStorage.setItem(AGE_KEY, String(age));
    } catch (e) {
      return;
    }
  }

  function readAgeFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search).get("age");
      var value = q === null ? NaN : parseInt(q, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (e) {
      return null;
    }
  }

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }

  /* رنگ‌های صحنه — عین منبع: پس‌زمینهٔ صحنه، وجه بالا، وجوه کناری و رنگ موفقیت */
  var COLORS = {
    sceneBg: "#f5f5f5",
    gridLine: "#434343",
    border: "#000000",
    edge: "#111111",
    top: "#ffffff",
    right: "#e1eaf0",
    left: "#d2dde6",
    goodTop: "#1eba38",
    goodRight: "#17a02f",
    goodLeft: "#128527"
  };

  var els = {
    canvas: document.getElementById("cb-canvas"),
    phaseBadge: document.getElementById("cb-phase"),
    levelBadge: document.getElementById("cb-level"),
    ask: document.getElementById("cb-ask"),
    input: document.getElementById("cb-input"),
    submitBtn: document.getElementById("cb-submit"),
    openScreen: document.getElementById("cb-open"),
    startBtn: document.getElementById("cb-start"),
    finishScreen: document.getElementById("cb-finish"),
    finishMsg: document.getElementById("cb-finish-msg"),
    againBtn: document.getElementById("cb-again"),
    stopBtn: document.getElementById("cb-stop")
  };
  els.ctx = els.canvas.getContext("2d");

  var session = {
    level: 1,
    phase: "idle",
    current: null,
    correct: 0,
    blocksTotal: 0,
    timers: [],
    rafId: null,
    flyStartMs: 0,
    startedAtMs: null,
    lastDraw: { offsetX: 0, offsetY: 0, mode: "hidden" }
  };

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  function setPill(text) {
    els.phaseBadge.textContent = text;
  }

  function canvasSize() {
    var rect = els.canvas.getBoundingClientRect();
    var css = Math.min(rect.width || 500, rect.height || rect.width || 500, 600);
    var dpr = window.devicePixelRatio || 1;
    return { css: css, px: Math.max(1, Math.round(css * dpr)), dpr: dpr };
  }

  function project(cx, cy, u, v, x, y, z) {
    /* تصویر ایزومتریک ۲:۱ — راستای دوربین عین منبع (۱،۱،۱) */
    return {
      x: cx + (x - z) * u,
      y: cy + (x + z) * 0.5 * u - y * v
    };
  }

  function drawGrid(ctx, cx, cy, u) {
    var i, a, b;
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.gridLine;
    ctx.beginPath();
    for (i = 0; i <= GRID; i++) {
      a = project(cx, cy, u, 0, i, 0, 0);
      b = project(cx, cy, u, 0, i, 0, GRID);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      a = project(cx, cy, u, 0, 0, 0, i);
      b = project(cx, cy, u, 0, GRID, 0, i);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    /* کادر سیاه دور زمین ۵×۵ */
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLORS.border;
    ctx.beginPath();
    var p0 = project(cx, cy, u, 0, 0, 0, 0);
    var p1 = project(cx, cy, u, 0, GRID, 0, 0);
    var p2 = project(cx, cy, u, 0, GRID, 0, GRID);
    var p3 = project(cx, cy, u, 0, 0, 0, GRID);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.stroke();
  }

  function drawCube(ctx, cx, cy, u, v, x, z, y, mode) {
    var px = cx + (x - z) * u;
    var pyBase = cy + (x + z) * 0.5 * u - y * v;
    var topFill = mode === "good" ? COLORS.goodTop : COLORS.top;
    var rightFill = mode === "good" ? COLORS.goodRight : COLORS.right;
    var leftFill = mode === "good" ? COLORS.goodLeft : COLORS.left;
    /* وجه بالا — درخشان‌ترین */
    ctx.beginPath();
    ctx.moveTo(px, pyBase - v);
    ctx.lineTo(px + u, pyBase - v + u / 2);
    ctx.lineTo(px, pyBase - v + u);
    ctx.lineTo(px - u, pyBase - v + u / 2);
    ctx.closePath();
    ctx.fillStyle = topFill;
    ctx.fill();
    ctx.stroke();
    /* وجه راست — روشنایی میانه */
    ctx.beginPath();
    ctx.moveTo(px + u, pyBase - v + u / 2);
    ctx.lineTo(px, pyBase - v + u);
    ctx.lineTo(px, pyBase + u);
    ctx.lineTo(px + u, pyBase + u / 2);
    ctx.closePath();
    ctx.fillStyle = rightFill;
    ctx.fill();
    ctx.stroke();
    /* وجه چپ — تیره‌تر از راست (سایهٔ ایزومتریک) */
    ctx.beginPath();
    ctx.moveTo(px - u, pyBase - v + u / 2);
    ctx.lineTo(px, pyBase - v + u);
    ctx.lineTo(px, pyBase + u);
    ctx.lineTo(px - u, pyBase + u / 2);
    ctx.closePath();
    ctx.fillStyle = leftFill;
    ctx.fill();
    ctx.stroke();
  }

  function drawCubes(ctx, cx, cy, u, v, heightMap, mode) {
    var order = [];
    for (var r = 0; r < GRID; r++) {
      for (var c = 0; c < GRID; c++) {
        if (heightMap[r][c] > 0) { order.push([r, c]); }
      }
    }
    /* الگوریتم نقاش: نزدیک‌ها بعد از دورها کشیده می‌شوند */
    order.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]); });
    for (var i = 0; i < order.length; i++) {
      var h = heightMap[order[i][0]][order[i][1]];
      for (var y = 0; y < h; y++) {
        drawCube(ctx, cx, cy, u, v, order[i][0], order[i][1], y, mode);
      }
    }
  }

  function drawScene(offsetX, offsetY, mode) {
    var ctx = els.ctx;
    var size = canvasSize();
    if (els.canvas.width !== size.px || els.canvas.height !== size.px) {
      els.canvas.width = size.px;
      els.canvas.height = size.px;
    }
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.fillStyle = COLORS.sceneBg;
    ctx.fillRect(0, 0, size.css, size.css);
    var u = size.css / 11;
    var v = u;
    var cx = size.css / 2;
    var cy = size.css / 2 - u;
    ctx.lineJoin = "round";
    ctx.save();
    if (offsetX !== 0 || offsetY !== 0) { ctx.translate(offsetX, offsetY); }
    drawGrid(ctx, cx, cy, u);
    if (mode !== "hidden" && session.current) {
      drawCubes(ctx, cx, cy, u, v, session.current.heightMap, mode);
    }
    ctx.restore();
    session.lastDraw = { offsetX: offsetX, offsetY: offsetY, mode: mode };
  }

  function redrawLast() {
    drawScene(session.lastDraw.offsetX, session.lastDraw.offsetY, session.lastDraw.mode);
  }

  /* fly-in — انحراف سندشده: جابه‌جایی فضای صفحهٔ کل گروه تخته در ۳۰۰۰ms خطی،
     به‌جای حرکت دوربین Three.js از (−۱۲،۸،۸) به (۱۲،−۸،−۸) */
  function flyStep(now) {
    var t = Math.min(1, (now - session.flyStartMs) / FLY_IN_MS);
    var size = canvasSize();
    var k = t * 2 - 1;
    drawScene(k * 0.55 * size.css, k * 0.35 * size.css, "plain");
    if (t < 1) {
      session.rafId = window.requestAnimationFrame(flyStep);
    } else {
      session.rafId = null;
      hideAndAsk();
    }
  }

  function startLevel() {
    clearTimers();
    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
    session.current = window.CountingBoxesCore.buildLevel(session.level, Math.random);
    session.blocksTotal += session.current.targetBlocks;
    els.levelBadge.textContent = "مرحله " + faNum(session.level);
    els.ask.hidden = true;
    els.input.value = "";
    if (session.current.flyIn) {
      session.phase = "flyin";
      setPill("در حال مشاهده…");
      session.flyStartMs = performance.now();
      session.rafId = window.requestAnimationFrame(flyStep);
    } else {
      session.phase = "observe";
      setPill("در حال مشاهده…");
      drawScene(0, 0, "plain");
      later(hideAndAsk, session.current.observeMs);
    }
  }

  function hideAndAsk() {
    session.phase = "input";
    drawScene(0, 0, "hidden");
    setPill("مکعب‌ها پنهان شدند");
    els.ask.hidden = false;
    els.input.value = "";
    els.input.placeholder = "عدد را بنویس";
    els.input.focus();
  }

  function submitAnswer() {
    if (session.phase !== "input" || !session.current) { return; }
    var value = window.CountingBoxesCore.normalizeDigits(els.input.value);
    if (!isFinite(value)) {
      els.input.value = "";
      els.input.placeholder = "عدد را با ارقام فارسی یا لاتین بنویس";
      return;
    }
    session.phase = "reveal";
    els.ask.hidden = true;
    var isCorrect = value === session.current.answer;
    if (isCorrect) { session.correct += 1; }
    drawScene(0, 0, isCorrect ? "good" : "plain");
    setPill(isCorrect
      ? "درست بود!"
      : "شمارش واقعی: " + faNum(session.current.answer) + " بود؛ دوباره می‌شماریم");
    var isLast = session.level >= window.CountingBoxesCore.LEVELS_TOTAL;
    later(function () {
      if (session.level < window.CountingBoxesCore.LEVELS_TOTAL) {
        session.level += 1;
        startLevel();
      } else {
        completeSession();
      }
    }, isLast ? 1000 : 3000);
  }

  function completeSession() {
    clearTimers();
    session.phase = "done";
    drawScene(0, 0, "hidden");
    var totalSeconds = null;
    if (session.startedAtMs !== null) {
      totalSeconds = Math.max(0, Math.round((performance.now() - session.startedAtMs) / 1000));
    }
    window.ArcadeBridge && window.ArcadeBridge.report(window.CountingBoxesCore.buildPayload({
      correct: session.correct,
      rounds: window.CountingBoxesCore.LEVELS_TOTAL,
      blocks: session.blocksTotal,
      levelIndex: window.CountingBoxesCore.LEVELS_TOTAL,
      ageYears: CHILD_AGE
    }));
    var percent = Math.round((session.correct / window.CountingBoxesCore.LEVELS_TOTAL) * 100);
    var msg = "شمارش درست: " + faNum(session.correct) + " از " + faNum(window.CountingBoxesCore.LEVELS_TOTAL) +
      " (" + faNum(percent) + "٪)";
    if (totalSeconds !== null) {
      msg += " — زمان کل: " + faNum(totalSeconds) + " ثانیه";
    }
    els.finishMsg.textContent = msg;
    els.finishScreen.hidden = false;
  }

  function beginSession() {
    session.level = 1;
    session.phase = "idle";
    session.current = null;
    session.correct = 0;
    session.blocksTotal = 0;
    session.startedAtMs = performance.now();
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startLevel();
  }

  function stopSession() {
    clearTimers();
    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
    session.phase = "idle";
    session.current = null;
    els.finishScreen.hidden = true;
    els.ask.hidden = true;
    els.openScreen.hidden = false;
    setPill("آماده");
    drawScene(0, 0, "hidden");
  }

  els.submitBtn.addEventListener("click", submitAnswer);
  els.input.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      submitAnswer();
    }
  });
  els.startBtn.addEventListener("click", beginSession);
  els.againBtn.addEventListener("click", beginSession);
  els.stopBtn.addEventListener("click", stopSession);
  window.addEventListener("resize", function () {
    if (session.phase === "idle" || session.phase === "flyin") { return; }
    redrawLast();
  });
  drawScene(0, 0, "hidden");
})();

(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* شولته چرخان — بازپیاده‌سازی آزاد (clean-room) از پارادایم FreeFocusGames؛
     هیچ کدی از منبع کپی نشده است؛ فقط واقعیت‌های مکانیکی (شعاع/شمار بخش‌ها/سرعت حلقه‌ها).
     فرمان کارفرما: نمایش زمان و بهترین‌زمان حذف شده — فقط نشانگر «عدد بعدی» و شمارش خطا؛
     صفحه همیشه روشن می‌ماند، حتی در embed تیره. */
  var SVG_NS = "http://www.w3.org/2000/svg";
  var TOTAL_NUMBERS = 42;
  var BOARD_CENTER = 50;
  var START_ANGLE_DEG = -90;
  var MAX_GAP_DEG = 1.4;
  var FONT_LARGE = 4.25;
  var FONT_SMALL = 3.15;
  var WRONG_TAPS_MAX = 300;
  var ERROR_BLINK_MS = 340;

  /* چیدمان سه حلقه — واقعیت مکانیکی منبع؛ پین‌شده در آزمون معیار.
     موج ۱.۲۸.۱۳: این همان مرحلهٔ ۴ نردبان شش‌مرحله‌ای تازه است. */
  var RING_LAYOUT = [
    { innerRadius: 7, outerRadius: 19, count: 6 },
    { innerRadius: 20, outerRadius: 34, count: 12 },
    { innerRadius: 35, outerRadius: 48, count: 24 }
  ];

  /* حرکت حلقه‌ها بر حسب ثانیه — turn ۱+ ساعتگرد و ۱- پادساعتگرد؛ delay منفی یعنی فاز آغازین */
  var RING_MOTION = [
    { duration: 20, turn: 1, delay: -4 },
    { duration: 26, turn: -1, delay: -12 },
    { duration: 33, turn: 1, delay: -21 }
  ];

  /* نردبان نه‌مرحله‌ای (موج ۱.۲۸.۱۳ + ۱.۲۸.۱۶ + ۱.۲۸.۱۷) — از تک‌حلقهٔ آهستهٔ ۱۲ عددی تا
     سقف ۵۴ عددی؛ پین سنی هر پله و گشایش با دقت ۸۵٪؛ مکانیک همان چرخش و ترتیب است، فقط پله‌ها بیشترند */
  var LEVELS = [
    {
      title: "حلقهٔ تنها", total: 12, minAge: 4,
      layout: [{ innerRadius: 7, outerRadius: 34, count: 12 }],
      motion: [{ duration: 40, turn: 1, delay: 0 }]
    },
    {
      title: "دو حلقهٔ آرام", total: 20, minAge: 5,
      layout: [{ innerRadius: 7, outerRadius: 26, count: 8 }, { innerRadius: 27, outerRadius: 48, count: 12 }],
      motion: [{ duration: 36, turn: 1, delay: 0 }, { duration: 44, turn: -1, delay: -10 }]
    },
    {
      title: "دو حلقهٔ پرشمار", total: 30, minAge: 6,
      layout: [{ innerRadius: 7, outerRadius: 26, count: 10 }, { innerRadius: 27, outerRadius: 48, count: 20 }],
      motion: [{ duration: 30, turn: 1, delay: -6 }, { duration: 38, turn: -1, delay: -12 }]
    },
    {
      title: "سه حلقهٔ استاندارد", total: 42, minAge: 7,
      layout: RING_LAYOUT,
      motion: RING_MOTION
    },
    {
      title: "سه حلقهٔ تند", total: 42, minAge: 8,
      layout: RING_LAYOUT,
      motion: [{ duration: 15, turn: 1, delay: -3 }, { duration: 20, turn: -1, delay: -9 }, { duration: 25, turn: 1, delay: -16 }]
    },
    /* موج ۱.۲۸.۱۶ — پلهٔ ۹ ساله میان «تند» و «چهل‌وهشت»: چرخشی میان ۲۵ و ۲۰ ثانیه
       تا فلات سنی ۹ سال بسته شود؛ گام پارامتری نرم، نه جهش */
    {
      title: "سه حلقهٔ تندتر", total: 42, minAge: 9,
      layout: RING_LAYOUT,
      motion: [{ duration: 13, turn: 1, delay: -3 }, { duration: 17, turn: -1, delay: -10 }, { duration: 22, turn: 1, delay: -18 }]
    },
    {
      title: "چهل‌وهشت", total: 48, minAge: 10,
      layout: [{ innerRadius: 7, outerRadius: 19, count: 8 }, { innerRadius: 20, outerRadius: 34, count: 14 }, { innerRadius: 35, outerRadius: 48, count: 26 }],
      motion: [{ duration: 12, turn: 1, delay: -2 }, { duration: 16, turn: -1, delay: -7 }, { duration: 20, turn: 1, delay: -13 }]
    },
    /* موج ۱.۲۸.۱۷ — همه پایه‌ها: سقف قهرمان پایه پنجم و ششم؛ تراکم ۵۴ عددی با همان
       سه حلقه و همان حرکت چهل‌وهشتی (سختی از شمار عدد می‌آید نه از تندترکردن ناگهانی)،
       و پلهٔ تندترِ همان تراکم برای ششمِ قوی */
    {
      title: "پنجاه‌وچهار", total: 54, minAge: 11,
      layout: [{ innerRadius: 7, outerRadius: 19, count: 8 }, { innerRadius: 20, outerRadius: 34, count: 18 }, { innerRadius: 35, outerRadius: 48, count: 28 }],
      motion: [{ duration: 12, turn: 1, delay: -2 }, { duration: 16, turn: -1, delay: -7 }, { duration: 20, turn: 1, delay: -13 }]
    },
    {
      title: "پنجاه‌وچهار تندتر", total: 54, minAge: 12,
      layout: [{ innerRadius: 7, outerRadius: 19, count: 8 }, { innerRadius: 20, outerRadius: 34, count: 18 }, { innerRadius: 35, outerRadius: 48, count: 28 }],
      motion: [{ duration: 10, turn: 1, delay: -2 }, { duration: 13, turn: -1, delay: -6 }, { duration: 17, turn: 1, delay: -11 }]
    }
  ];
  var UNLOCK_ACCURACY = 85;
  var LEVEL_KEY = "rotating-schulte-fa-level";

  /* پیکربندی فعال نشست — پیش‌فرض همان پین‌شدهٔ آزمون معیار (مرحلهٔ ۴) */
  var ACTIVE_TOTAL = TOTAL_NUMBERS;
  var ACTIVE_LAYOUT = RING_LAYOUT;
  var ACTIVE_MOTION = RING_MOTION;

  function setLevelConfig(levelIndex) {
    var level = LEVELS[Math.min(LEVELS.length, Math.max(1, levelIndex)) - 1];
    ACTIVE_TOTAL = level.total;
    ACTIVE_LAYOUT = level.layout;
    ACTIVE_MOTION = level.motion;
    return level;
  }

  function polar(centerX, centerY, radius, angleDeg) {
    var rad = (angleDeg * Math.PI) / 180;
    return {
      x: centerX + radius * Math.cos(rad),
      y: centerY + radius * Math.sin(rad)
    };
  }

  function fmt(value) {
    return String(Math.round(value * 1000) / 1000);
  }

  function sectorPath(innerRadius, outerRadius, spanDeg, startDeg, centerX, centerY) {
    var start = typeof startDeg === "number" ? startDeg : 0;
    var cx = typeof centerX === "number" ? centerX : 0;
    var cy = typeof centerY === "number" ? centerY : 0;
    var end = start + spanDeg;
    var largeArc = spanDeg > 180 ? 1 : 0;
    var outerStart = polar(cx, cy, outerRadius, start);
    var outerEnd = polar(cx, cy, outerRadius, end);
    var innerEnd = polar(cx, cy, innerRadius, end);
    var innerStart = polar(cx, cy, innerRadius, start);
    return "M " + fmt(outerStart.x) + " " + fmt(outerStart.y) +
      " A " + fmt(outerRadius) + " " + fmt(outerRadius) + " 0 " + largeArc + " 1 " +
      fmt(outerEnd.x) + " " + fmt(outerEnd.y) +
      " L " + fmt(innerEnd.x) + " " + fmt(innerEnd.y) +
      " A " + fmt(innerRadius) + " " + fmt(innerRadius) + " 0 " + largeArc + " 0 " +
      fmt(innerStart.x) + " " + fmt(innerStart.y) + " Z";
  }

  function sequentialNumbers() {
    var out = [];
    for (var i = 1; i <= ACTIVE_TOTAL; i++) {
      out.push(i);
    }
    return out;
  }

  function shuffledNumbers(rng) {
    var nums = sequentialNumbers();
    var random = typeof rng === "function" ? rng : Math.random;
    for (var i = nums.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var swap = nums[i];
      nums[i] = nums[j];
      nums[j] = swap;
    }
    return nums;
  }

  function accuracyOf(correctTaps, wrongTaps) {
    var correct = Number(correctTaps) || 0;
    var wrong = Number(wrongTaps) || 0;
    if (correct + wrong <= 0) {
      return 0;
    }
    return Math.round((correct * 100) / (correct + wrong));
  }

  function clampWrongTaps(value) {
    if (typeof value !== "number" || !isFinite(value)) {
      return 0;
    }
    var n = Math.round(value);
    if (n < 0) {
      return 0;
    }
    if (n > WRONG_TAPS_MAX) {
      return WRONG_TAPS_MAX;
    }
    return n;
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || value < 3 || value > 15) {
      return null;
    }
    return Math.round(value);
  }

  function buildPayload(input) {
    var data = input || {};
    var level = typeof data.levelIndex === "number" && isFinite(data.levelIndex)
      ? Math.min(LEVELS.length, Math.max(1, Math.round(data.levelIndex)))
      : 1;
    var wrong = clampWrongTaps(data.wrongTaps);
    var detailIn = Array.isArray(data.detail) ? data.detail : [];
    var detail = [];
    for (var i = 0; i < detailIn.length && i < 45; i++) {
      var d = detailIn[i] || {};
      var rt = typeof d.rt === "number" && isFinite(d.rt) ? Math.max(0, Math.min(600000, Math.round(d.rt))) : 0;
      var err = typeof d.err === "number" && isFinite(d.err) ? Math.max(0, Math.min(20, Math.round(d.err))) : 0;
      detail.push({ rt: rt, err: err });
    }
    var totalForScore = typeof data.totalNumbers === "number" && isFinite(data.totalNumbers)
      ? Math.max(1, Math.round(data.totalNumbers))
      : TOTAL_NUMBERS;
    return {
      schema_version: 1,
      game_slug: "rotating-schulte-fa",
      level_index: level,
      end_state: "completed",
      score_raw: accuracyOf(totalForScore, wrong),
      age_years: normalizeAge(data.ageYears),
      metrics: {
        rs_wrong_taps: wrong,
        rs_detail: detail,
        passed: 1
      }
    };
  }

  function createBoard(numbers) {
    var nums = numbers && numbers.length === ACTIVE_TOTAL ? numbers.slice() : sequentialNumbers();
    var sectors = [];
    var cursor = 0;
    for (var r = 0; r < ACTIVE_LAYOUT.length; r++) {
      var ring = ACTIVE_LAYOUT[r];
      var step = 360 / ring.count;
      var gap = Math.min(MAX_GAP_DEG, step * 0.12) / 2;
      for (var i = 0; i < ring.count; i++) {
        var start = START_ANGLE_DEG + i * step + gap;
        var end = START_ANGLE_DEG + (i + 1) * step - gap;
        sectors.push({
          ring: r,
          index: i,
          number: nums[cursor],
          startAngle: start,
          endAngle: end,
          midAngle: (start + end) / 2,
          labelRadius: (ring.innerRadius + ring.outerRadius) / 2,
          fontSize: r === ACTIVE_LAYOUT.length - 1 ? FONT_SMALL : FONT_LARGE
        });
        cursor++;
      }
    }
    return sectors;
  }

  var RotatingSchulteCore = {
    RING_LAYOUT: RING_LAYOUT,
    RING_MOTION: RING_MOTION,
    TOTAL_NUMBERS: TOTAL_NUMBERS,
    LEVELS: LEVELS,
    UNLOCK_ACCURACY: UNLOCK_ACCURACY,
    setLevelConfig: setLevelConfig,
    createBoard: createBoard,
    polar: polar,
    sectorPath: sectorPath,
    buildPayload: buildPayload,
    accuracyOf: accuracyOf,
    entryLevelNum: entryLevelNum,
    clampWrongTaps: clampWrongTaps,
    shuffledNumbers: shuffledNumbers,
    faNum: faNum
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = RotatingSchulteCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ---------- بخش DOM — ساخت تخته، چرخش حلقه‌ها، ضربه‌ها ---------- */

  var AGE_KEY = "rotating-schulte-fa-age";

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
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

  /* حافظهٔ نردبان + پین سنی — الگوی جدول شولته */
  function readProgress() {
    try {
      var value = parseInt(window.localStorage.getItem(LEVEL_KEY) || "1", 10);
      return value >= 1 && value <= LEVELS.length ? value : 1;
    } catch (e) {
      return 1;
    }
  }

  function saveProgress(levelNum) {
    try {
      window.localStorage.setItem(LEVEL_KEY, String(levelNum));
    } catch (e) {
      return;
    }
  }

  /* موج ۱.۲۸.۱۸ — سقف سنی خالص: از آرگومان می‌خواند تا در هارنس بی‌DOM هم تعیین‌رفتار باشد */
  function capLevelNum(age) {
    if (age === null || age === undefined) { return LEVELS.length; }
    var cap = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCap() { return capLevelNum(CHILD_AGE); }

  /* موج ۱.۲۸.۱۸ — آغاز سنی نردبان (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه»):
     نخستین پله‌ای که برای «سن − ۲» یا بالاتر ساخته شده است نقطهٔ آغاز کودک است —
     پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک.
     بی‌سن = پلهٔ ۱ (قرارداد کهن). خروجی هرگز از سقف سنی فراتر نمی‌رود. */
  function entryLevelNum(age) {
    if (age === null || age === undefined) { return 1; }
    var entry = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge >= age - 2) { entry = i + 1; break; }
    }
    if (entry === 0) { entry = LEVELS.length; }
    return Math.min(Math.max(1, entry), capLevelNum(age));
  }

  function playLevelNum() {
    /* موج ۱.۲۸.۱۸ — آغاز سنی: ادامهٔ پیشرفت هرگز پایین‌تر از پلهٔ هم‌سنِ کودک نمی‌افتد */
    return Math.max(Math.min(readProgress(), ageCap()), entryLevelNum(CHILD_AGE));
  }

  function level() { return LEVELS[levelIndex]; }

  var els = {
    nextBadge: document.getElementById("rs-next"),
    mistakesBadge: document.getElementById("rs-mistakes"),
    restartBtn: document.getElementById("rs-restart"),
    endBtn: document.getElementById("rs-end"),
    svg: document.getElementById("rs-board"),
    openScreen: document.getElementById("rs-open"),
    startBtn: document.getElementById("rs-start"),
    openKicker: document.getElementById("rs-open-kicker"),
    openHint: document.getElementById("rs-open-hint"),
    map: document.getElementById("rs-map"),
    finishScreen: document.getElementById("rs-finish"),
    finishMsg: document.getElementById("rs-finish-msg"),
    finishLine: document.getElementById("rs-finish-line"),
    finishUnlock: document.getElementById("rs-finish-unlock"),
    nextBtn: document.getElementById("rs-next"),
    againBtn: document.getElementById("rs-again")
  };

  var levelIndex = 0;

  var session = {
    expected: 1,
    mistakes: 0,
    playing: false,
    ringEls: [],
    sectorByNumber: {},
    errorEl: null,
    errorTimer: null,
    startedAt: 0,
    lastAcceptAt: null,
    wrongSinceLast: 0,
    detail: []
  };

  function applyRingMotion(ringEl, motion) {
    ringEl.style.setProperty("--spin-duration", motion.duration + "s");
    ringEl.style.setProperty("--spin-delay", motion.delay + "s");
    ringEl.style.setProperty("--spin-turn", motion.turn + "turn");
    ringEl.style.setProperty("--label-turn", (motion.turn * -1) + "turn");
  }

  function addCircle(parent, radius, className) {
    var c = document.createElementNS(SVG_NS, "circle");
    c.setAttribute("cx", String(BOARD_CENTER));
    c.setAttribute("cy", String(BOARD_CENTER));
    c.setAttribute("r", String(radius));
    c.setAttribute("class", className);
    parent.appendChild(c);
    return c;
  }

  function addDecorations(svg) {
    addCircle(svg, 49, "rs-frame");
    addCircle(svg, 6.4, "rs-hub");
    addCircle(svg, 4.4, "rs-hub-mark");
    addCircle(svg, 1.35, "rs-hub-dot");
  }

  function createCellPath(sector) {
    var ring = ACTIVE_LAYOUT[sector.ring];
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", "rs-cell");
    path.setAttribute("d", sectorPath(
      ring.innerRadius,
      ring.outerRadius,
      sector.endAngle - sector.startAngle,
      sector.startAngle,
      BOARD_CENTER,
      BOARD_CENTER
    ));
    return path;
  }

  function createLabel(sector) {
    var flip = document.createElementNS(SVG_NS, "g");
    var text = document.createElementNS(SVG_NS, "text");
    var point = polar(BOARD_CENTER, BOARD_CENTER, sector.labelRadius, sector.midAngle);
    flip.setAttribute("class", "rs-labelflip");
    text.setAttribute("x", fmt(point.x));
    text.setAttribute("y", fmt(point.y));
    text.setAttribute("class", "rs-num");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("font-size", String(sector.fontSize));
    text.textContent = faNum(sector.number);
    flip.appendChild(text);
    return flip;
  }

  function createSectorEl(sector) {
    var g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", "rs-sector");
    if ((sector.ring + sector.index) % 2 === 1) {
      g.classList.add("rs-sector--dark");
    }
    g.setAttribute("role", "button");
    g.setAttribute("tabindex", "-1");
    g.setAttribute("aria-label", "عدد " + faNum(sector.number));
    g.setAttribute("data-number", String(sector.number));
    g.appendChild(createCellPath(sector));
    g.appendChild(createLabel(sector));
    g.addEventListener("click", onSectorEvent);
    g.addEventListener("keydown", onSectorKey);
    return g;
  }

  function buildBoard() {
    var sectors = createBoard(shuffledNumbers());
    while (els.svg.firstChild) {
      els.svg.removeChild(els.svg.firstChild);
    }
    session.sectorByNumber = {};
    session.ringEls = [];
    addDecorations(els.svg);
    for (var r = 0; r < ACTIVE_LAYOUT.length; r++) {
      var ring = document.createElementNS(SVG_NS, "g");
      ring.setAttribute("class", "rs-ring rs-ring--" + r);
      applyRingMotion(ring, ACTIVE_MOTION[r]);
      els.svg.appendChild(ring);
      session.ringEls.push(ring);
    }
    for (var s = 0; s < sectors.length; s++) {
      var el = createSectorEl(sectors[s]);
      session.ringEls[sectors[s].ring].appendChild(el);
      session.sectorByNumber[sectors[s].number] = el;
    }
  }

  function onSectorEvent(e) {
    onSectorTap(Number(e.currentTarget.getAttribute("data-number")));
  }

  function onSectorKey(e) {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      onSectorTap(Number(e.currentTarget.getAttribute("data-number")));
    }
  }

  function onSectorTap(number) {
    if (!session.playing || typeof number !== "number" || isNaN(number)) {
      return;
    }
    if (number < session.expected) {
      return;
    }
    if (number > session.expected) {
      registerError(number);
      return;
    }
    var now = performance.now();
    var rt = Math.round(now - (session.lastAcceptAt === null ? session.startedAt : session.lastAcceptAt));
    session.detail.push({
      rt: Math.max(0, Math.min(600000, rt)),
      err: Math.max(0, Math.min(20, session.wrongSinceLast))
    });
    session.wrongSinceLast = 0;
    session.lastAcceptAt = now;
    markFound(number);
    session.expected += 1;
    updateHud();
    if (session.expected > ACTIVE_TOTAL) {
      completeRound();
    }
  }

  function clearError() {
    if (session.errorTimer) {
      window.clearTimeout(session.errorTimer);
      session.errorTimer = null;
    }
    if (session.errorEl) {
      session.errorEl.classList.remove("is-error");
      session.errorEl = null;
    }
  }

  function registerError(number) {
    clearError();
    session.mistakes += 1;
    session.wrongSinceLast += 1;
    updateHud();
    var el = session.sectorByNumber[number];
    if (!el) {
      return;
    }
    session.errorEl = el;
    el.classList.add("is-error");
    session.errorTimer = window.setTimeout(clearError, ERROR_BLINK_MS);
  }

  function markFound(number) {
    var el = session.sectorByNumber[number];
    if (el) {
      el.classList.add("is-found");
    }
  }

  function updateHud() {
    var next = Math.min(session.expected, ACTIVE_TOTAL);
    els.nextBadge.textContent = "عدد بعدی: " + faNum(next) + " از " + faNum(ACTIVE_TOTAL);
    els.mistakesBadge.textContent = "خطاها: " + faNum(session.mistakes);
  }

  function setRingSpin(on) {
    for (var i = 0; i < session.ringEls.length; i++) {
      session.ringEls[i].classList.toggle("is-spinning", on);
    }
  }

  function setPlaying(on) {
    session.playing = on;
    setRingSpin(on);
    if (on) {
      document.body.classList.remove("is-idle");
    }
    els.restartBtn.hidden = !on;
    els.endBtn.hidden = !on;
  }

  function startRound() {
    clearError();
    session.expected = 1;
    session.mistakes = 0;
    session.startedAt = performance.now();
    session.lastAcceptAt = null;
    session.wrongSinceLast = 0;
    session.detail = [];
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    setLevelConfig(levelIndex + 1);
    buildBoard();
    updateHud();
    setPlaying(true);
    window.ArcadeBridge && window.ArcadeBridge.begin();
  }

  function completeRound() {
    setPlaying(false);
    var accuracy = accuracyOf(ACTIVE_TOTAL, session.mistakes);
    var unlockedBefore = readProgress();
    var passed = accuracy >= UNLOCK_ACCURACY;
    if (passed && levelIndex + 1 === unlockedBefore && unlockedBefore < LEVELS.length) {
      saveProgress(unlockedBefore + 1);
    }
    els.finishMsg.textContent = "تمام شد؛ همه " + faNum(ACTIVE_TOTAL) +
      " عدد را پیدا کردی و کاری که کردی خوب بود.";
    els.finishLine.textContent = "خطاها: " + faNum(session.mistakes);
    var unlockedNow = readProgress();
    if (unlockedNow > unlockedBefore && unlockedNow <= ageCap()) {
      els.finishUnlock.textContent = "مرحلهٔ بعد باز شد: " + LEVELS[unlockedNow - 1].title;
      els.finishUnlock.hidden = false;
    } else if (levelIndex + 1 < LEVELS.length && !passed) {
      els.finishUnlock.textContent = "برای باز شدن مرحلهٔ بعد، خطاها را کمتر کن";
      els.finishUnlock.hidden = false;
    } else {
      els.finishUnlock.hidden = true;
    }
    /* موج بازخورد خانم زمان‌زایی — «باید گزینه مرحله بعد هم بیاد نه فقط گزینه دوباره» */
    if (els.nextBtn) {
      els.nextBtn.hidden = !(unlockedNow > unlockedBefore && unlockedNow <= ageCap());
    }
    els.finishScreen.hidden = false;
    window.ArcadeBridge && window.ArcadeBridge.report(RotatingSchulteCore.buildPayload({
      wrongTaps: session.mistakes,
      totalNumbers: ACTIVE_TOTAL,
      levelIndex: levelIndex + 1,
      detail: session.detail,
      ageYears: CHILD_AGE
    }));
  }

  function endRound() {
    clearError();
    setPlaying(false);
    document.body.classList.add("is-idle");
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
    refreshOpen();
  }

  /* نقشهٔ نردبان و متن آغاز — الگوی جدول شولته */
  function makeMapNode() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M12 2.4l2.94 6.32 6.66.62-5.04 4.44 1.5 6.52L12 16.86l-6.06 3.44 1.5-6.52-5.04-4.44 6.66-.62z");
    svg.appendChild(path);
    return svg;
  }

  function renderMap() {
    if (!els.map) { return; }
    while (els.map.firstChild) { els.map.removeChild(els.map.firstChild); }
    var playLevel = playLevelNum();
    var doneCount = readProgress() - 1;
    for (var i = 1; i <= LEVELS.length; i++) {
      if (i > 1) {
        var trail = document.createElement("span");
        trail.className = "play-map__trail";
        els.map.appendChild(trail);
      }
      var node = document.createElement("span");
      node.className = "play-map__node";
      if (i <= doneCount) {
        node.classList.add("play-map__node--done");
      } else if (i === playLevel) {
        node.classList.add("play-map__node--cur");
      } else {
        node.classList.add("play-map__node--lock");
      }
      node.appendChild(makeMapNode());
      els.map.appendChild(node);
    }
  }

  function refreshOpen() {
    levelIndex = playLevelNum() - 1;
    setLevelConfig(levelIndex + 1);
    if (els.openKicker) {
      els.openKicker.textContent = "مرحلهٔ امروز: " + level().title + " (" + faNum(level().total) + " عدد)";
    }
    if (els.openHint) {
      els.openHint.textContent = faNum(level().total) + " عدد روی " + faNum(level().layout.length) + " حلقهٔ چرخان داری؛ از ۱ شروع کن و هر بار عدد بعدی را پیدا کن. حلقه‌ها می‌چرخند ولی عددها راست می‌مانند؛ عجله نکن، مهم کم کردن خطاهاست.";
    }
    renderMap();
  }

  refreshOpen();
  buildBoard();
  updateHud();

  els.startBtn.addEventListener("click", startRound);
  els.againBtn.addEventListener("click", startRound);
  if (els.nextBtn) {
    /* موج بازخورد خانم زمان‌زایی — مرحلهٔ بعد از پیشانی تازهٔ نردبان آغاز می‌شود */
    els.nextBtn.addEventListener("click", function () {
      refreshOpen();
      startRound();
    });
  }
  els.restartBtn.addEventListener("click", startRound);
  els.endBtn.addEventListener("click", endRound);

  /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): دورِ در جریان با پنهان‌شدن برگه بی‌ثبات
     می‌شود — بدون گزارش پل؛ بازگشت به صفحه آغاز با همان مسیر «پایان». الگوی چالش ده‌ثانیه ۱۷۴؛
     حلقه‌های چرخان با setPlaying(false) می‌ایستند. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && session.playing) {
      endRound();
    }
  });
})();

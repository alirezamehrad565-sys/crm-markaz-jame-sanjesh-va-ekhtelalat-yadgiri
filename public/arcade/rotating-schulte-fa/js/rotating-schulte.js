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

  /* چیدمان سه حلقه — واقعیت مکانیکی منبع؛ پین‌شده در آزمون معیار */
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
    for (var i = 1; i <= TOTAL_NUMBERS; i++) {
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
    var wrong = clampWrongTaps(data.wrongTaps);
    var detailIn = Array.isArray(data.detail) ? data.detail : [];
    var detail = [];
    for (var i = 0; i < detailIn.length && i < 45; i++) {
      var d = detailIn[i] || {};
      var rt = typeof d.rt === "number" && isFinite(d.rt) ? Math.max(0, Math.min(600000, Math.round(d.rt))) : 0;
      var err = typeof d.err === "number" && isFinite(d.err) ? Math.max(0, Math.min(20, Math.round(d.err))) : 0;
      detail.push({ rt: rt, err: err });
    }
    return {
      schema_version: 1,
      game_slug: "rotating-schulte-fa",
      level_index: 1,
      end_state: "completed",
      score_raw: accuracyOf(TOTAL_NUMBERS, wrong),
      age_years: normalizeAge(data.ageYears),
      metrics: {
        rs_wrong_taps: wrong,
        rs_detail: detail,
        passed: 1
      }
    };
  }

  function createBoard(numbers) {
    var nums = numbers && numbers.length === TOTAL_NUMBERS ? numbers.slice() : sequentialNumbers();
    var sectors = [];
    var cursor = 0;
    for (var r = 0; r < RING_LAYOUT.length; r++) {
      var ring = RING_LAYOUT[r];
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
          fontSize: r === RING_LAYOUT.length - 1 ? FONT_SMALL : FONT_LARGE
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
    createBoard: createBoard,
    polar: polar,
    sectorPath: sectorPath,
    buildPayload: buildPayload,
    accuracyOf: accuracyOf,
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

  var els = {
    nextBadge: document.getElementById("rs-next"),
    mistakesBadge: document.getElementById("rs-mistakes"),
    restartBtn: document.getElementById("rs-restart"),
    endBtn: document.getElementById("rs-end"),
    svg: document.getElementById("rs-board"),
    openScreen: document.getElementById("rs-open"),
    startBtn: document.getElementById("rs-start"),
    finishScreen: document.getElementById("rs-finish"),
    finishMsg: document.getElementById("rs-finish-msg"),
    finishLine: document.getElementById("rs-finish-line"),
    againBtn: document.getElementById("rs-again")
  };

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
    var ring = RING_LAYOUT[sector.ring];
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
    for (var r = 0; r < RING_LAYOUT.length; r++) {
      var ring = document.createElementNS(SVG_NS, "g");
      ring.setAttribute("class", "rs-ring rs-ring--" + r);
      applyRingMotion(ring, RING_MOTION[r]);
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
    if (session.expected > TOTAL_NUMBERS) {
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
    var next = Math.min(session.expected, TOTAL_NUMBERS);
    els.nextBadge.textContent = "عدد بعدی: " + faNum(next) + " از " + faNum(TOTAL_NUMBERS);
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
    buildBoard();
    updateHud();
    setPlaying(true);
    window.ArcadeBridge && window.ArcadeBridge.begin();
  }

  function completeRound() {
    setPlaying(false);
    els.finishMsg.textContent = "تمام شد؛ همه " + faNum(TOTAL_NUMBERS) +
      " عدد را پیدا کردی و کاری که کردی خوب بود.";
    els.finishLine.textContent = "خطاها: " + faNum(session.mistakes);
    els.finishScreen.hidden = false;
    window.ArcadeBridge && window.ArcadeBridge.report(RotatingSchulteCore.buildPayload({
      wrongTaps: session.mistakes,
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
  }

  buildBoard();
  updateHud();

  els.startBtn.addEventListener("click", startRound);
  els.againBtn.addEventListener("click", startRound);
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

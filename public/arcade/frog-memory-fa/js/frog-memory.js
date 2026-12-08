(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* پرش قورباغه — بازپیاده‌سازی آزاد (clean-room) از پارادایم Frog Memory Leap
     پارادایم FreeFocusGames؛ هیچ کدی از منبع کپی نشده است. ده جای ثابت نیلوفر (٪)،
     نردبان عین منبع: نیلوفر min(4+⌊(ل−۱)/۲⌋,10) · پرش min(1+ل,9) · فاصلهٔ نمایش
     max(1200×0.94^(ل−۱),500)ms — بچه تماشا می‌کند و همان مسیر را به ترتیب لمس می‌کند.
     جلسه با نخستین خطا تمام می‌شود؛ تایمر/رکورد نداریم. */

  var ALL_POSITIONS = [
    { id: 0, px: 18, py: 15 },
    { id: 1, px: 50, py: 10 },
    { id: 2, px: 82, py: 15 },
    { id: 3, px: 12, py: 42 },
    { id: 4, px: 36, py: 38 },
    { id: 5, px: 62, py: 38 },
    { id: 6, px: 88, py: 42 },
    { id: 7, px: 22, py: 68 },
    { id: 8, px: 52, py: 72 },
    { id: 9, px: 80, py: 68 }
  ];

  var CUE_MS = 900;
  var MAX_LEVEL = 9;

  function levelParams(level) {
    return {
      padCount: Math.min(4 + Math.floor((level - 1) / 2), 10),
      jumpCount: Math.min(1 + level, 9),
      jumpDelay: Math.max(Math.round(1200 * Math.pow(0.94, level - 1)), 500)
    };
  }

  function pickPads(count) {
    var pool = ALL_POSITIONS.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count);
  }

  function generateSequence(padIds, jumpCount) {
    var seq = [];
    seq.push(padIds[Math.floor(Math.random() * padIds.length)]);
    for (var i = 0; i < jumpCount; i++) {
      var next;
      var attempts = 0;
      do {
        next = padIds[Math.floor(Math.random() * padIds.length)];
        attempts += 1;
      } while (next === seq[seq.length - 1] && attempts < 20 && padIds.length > 1);
      seq.push(next);
    }
    return seq;
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  function buildPayload(input) {
    var data = input || {};
    var level = Math.min(MAX_LEVEL, Math.max(1, Math.round(data.topLevel || 1)));
    var rounds = typeof data.roundsDone === "number" && isFinite(data.roundsDone) ? Math.max(1, Math.round(data.roundsDone)) : 1;
    return {
      schema_version: 1,
      game_slug: "frog-memory-fa",
      level_index: level,
      end_state: "completed",
      score_raw: level,
      age_years: normalizeAge(data.ageYears),
      metrics: {
        fg_top_level: level,
        fg_rounds_done: Math.min(MAX_LEVEL, rounds),
        fg_wrong_taps: typeof data.wrongTaps === "number" && isFinite(data.wrongTaps) ? Math.max(0, Math.round(data.wrongTaps)) : 0,
        passed: level >= 3 ? 1 : 0
      }
    };
  }

  var FrogMemoryCore = {
    ALL_POSITIONS: ALL_POSITIONS,
    MAX_LEVEL: MAX_LEVEL,
    levelParams: levelParams,
    pickPads: pickPads,
    generateSequence: generateSequence,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FrogMemoryCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  var AGE_KEY = "frog-memory-fa-age";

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

  var SVG_NS = "http://www.w3.org/2000/svg";
  var els = {
    svg: document.getElementById("fg-svg"),
    phaseBadge: document.getElementById("fg-phase"),
    levelBadge: document.getElementById("fg-level"),
    openScreen: document.getElementById("fg-open"),
    startBtn: document.getElementById("fg-start"),
    finishScreen: document.getElementById("fg-finish"),
    finishMsg: document.getElementById("fg-finish-msg"),
    againBtn: document.getElementById("fg-again"),
    stopBtn: document.getElementById("fg-stop")
  };

  var session = {
    level: 1,
    roundsDone: 0,
    wrongTaps: 0,
    pads: [],
    sequence: [],
    expectIndex: 1,
    phase: "idle",
    timers: [],
    padNodes: {}
  };

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG_NS, name);
    for (var key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key)) { node.setAttribute(key, attrs[key]); }
    }
    if (parent) { parent.appendChild(node); }
    return node;
  }

  function buildPond() {
    els.svg.innerHTML = "";
    el("ellipse", { cx: 50, cy: 50, rx: 49, ry: 46, fill: "#dbe7f0", "class": "fg-water" }, els.svg);
    for (var i = 0; i < ALL_POSITIONS.length; i++) {
      var pos = ALL_POSITIONS[i];
      var group = el("g", {
        transform: "translate(" + pos.px + " " + pos.py + ")",
        "data-pad": String(pos.id),
        "class": "fg-pad"
      }, els.svg);
      el("ellipse", { cx: 0, cy: 1.6, rx: 8.2, ry: 6.4, fill: "rgba(43,84,58,.25)" }, group);
      el("ellipse", { cx: 0, cy: 0, rx: 8, ry: 6.2, fill: "#5fae6f" }, group);
      el("path", { d: "M0 0 L7.6 -2.4 A8 6.2 0 0 0 5.6 -5.6 Z", fill: "#3f8c50" }, group);
      el("circle", { cx: 3.2, cy: 1.4, r: 1.7, fill: "#e9f5ec" }, group);
      session.padNodes[pos.id] = group;
    }
  }

  function frogNode() {
    var group = el("g", { "class": "fg-frog" }, els.svg);
    el("ellipse", { cx: 0, cy: 0, rx: 4.6, ry: 3.4, fill: "#5b8c3e" }, group);
    el("circle", { cx: -1.6, cy: -3.6, r: 2.2, fill: "#6ea34a" }, group);
    el("circle", { cx: 1.6, cy: -3.6, r: 2.2, fill: "#6ea34a" }, group);
    el("circle", { cx: -1.6, cy: -3.8, r: 0.9, fill: "#1b1d2a" }, group);
    el("circle", { cx: 1.6, cy: -3.8, r: 0.9, fill: "#1b1d2a" }, group);
    return group;
  }

  var frog = null;

  function placeFrog(padId, pop) {
    var pos = ALL_POSITIONS[padId];
    if (frog === null) { frog = frogNode(); }
    frog.setAttribute("transform", "translate(" + pos.px + " " + (pos.py - 5) + ")");
    frog.classList.toggle("is-pop", pop === true);
  }

  function hopTo(padId, ms, cue, onLand) {
    var pos = ALL_POSITIONS[padId];
    frog.classList.toggle("is-cue", cue === true);
    frog.style.transition = "transform " + ms + "ms ease-out";
    later(function () {
      frog.setAttribute("transform", "translate(" + pos.px + " " + (pos.py - 5) + ")");
      later(function () {
        frog.classList.remove("is-cue");
        if (typeof onLand === "function") { onLand(padId); }
      }, ms);
    }, 30);
  }

  function setPhaseBadge(text) { els.phaseBadge.textContent = text; }

  function startRound() {
    clearTimers();
    var params = levelParams(session.level);
    var pads = pickPads(params.padCount);
    var padIds = pads.map(function (p) { return p.id; });
    session.pads = padIds;
    session.sequence = generateSequence(padIds, params.jumpCount);
    session.expectIndex = 1;
    session.phase = "watching";
    buildPond();
    frog = null;
    els.levelBadge.textContent = "مرحله " + faNum(session.level);
    setPhaseBadge("تماشا — قورباغه می‌پرد، مسیر را به خاطر بسپار");
    els.svg.classList.remove("is-playing");
    var i = 0;
    placeFrog(session.sequence[0], true);
    var hopNext = function () {
      if (i >= session.sequence.length - 1) {
        later(function () {
          session.phase = "playing";
          els.svg.classList.add("is-playing");
          setPhaseBadge("حالا تو — همان مسیر را به ترتیب لمس کن");
        }, 350);
        return;
      }
      i += 1;
      var from = session.sequence[i - 1];
      var to = session.sequence[i];
      var dist = Math.hypot(
        ALL_POSITIONS[to].px - ALL_POSITIONS[from].px,
        ALL_POSITIONS[to].py - ALL_POSITIONS[from].py
      );
      var t = Math.max(0, Math.min(1, (dist - 10) / 70));
      var ms = Math.round(400 + t * 800);
      hopTo(to, ms, true, function () {
        later(hopNext, params.jumpDelay);
      });
    };
    later(hopNext, 600);
  }

  function onPadTap(event) {
    if (session.phase !== "playing") { return; }
    var padEl = event.target.closest(".fg-pad");
    if (!padEl) { return; }
    var padId = Number(padEl.getAttribute("data-pad"));
    var expected = session.sequence[session.expectIndex];
    if (padId === expected) {
      session.expectIndex += 1;
      placeFrog(padId, true);
      padEl.classList.add("is-ok");
      later(function () { padEl.classList.remove("is-ok"); }, 260);
      if (session.expectIndex >= session.sequence.length) {
        session.phase = "between";
        session.roundsDone += 1;
        setPhaseBadge("آفرین! مسیر کامل بود");
        later(function () {
          if (session.level >= MAX_LEVEL) {
            completeSession(true);
          } else {
            session.level += 1;
            startRound();
          }
        }, 1100);
      }
      return;
    }
    if (session.sequence.indexOf(padId) < 0 || padId !== expected) {
      session.wrongTaps += 1;
      padEl.classList.add("is-bad");
      later(function () { padEl.classList.remove("is-bad"); }, 320);
      session.phase = "between";
      setPhaseBadge("مسیر جا خورد؛ همان مرحله را دوباره تمرین می‌کنیم");
      later(function () {
        completeSession(false);
      }, 1300);
    }
  }

  function completeSession(passedAll) {
    session.phase = "idle";
    window.ArcadeBridge && window.ArcadeBridge.report(FrogMemoryCore.buildPayload({
      topLevel: Math.min(MAX_LEVEL, session.roundsDone),
      roundsDone: session.roundsDone,
      wrongTaps: session.wrongTaps,
      ageYears: CHILD_AGE
    }));
    var reached = Math.min(MAX_LEVEL, session.roundsDone);
    els.finishMsg.textContent = passedAll
      ? "همهٔ " + faNum(MAX_LEVEL) + " مرحله را رد کردی؛ حافظه‌ات شگفت‌انگیز است."
      : "تا مرحلهٔ " + faNum(Math.max(1, reached)) + " پیش رفتی؛ هر پرش تمرینی برای حافظه است.";
    els.finishScreen.hidden = false;
  }

  els.svg.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    onPadTap(event);
  });
  els.startBtn.addEventListener("click", function () {
    session.level = 1;
    session.roundsDone = 0;
    session.wrongTaps = 0;
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.againBtn.addEventListener("click", function () {
    session.level = 1;
    session.roundsDone = 0;
    session.wrongTaps = 0;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.stopBtn.addEventListener("click", function () {
    clearTimers();
    session.phase = "idle";
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  });

  buildPond();
})();

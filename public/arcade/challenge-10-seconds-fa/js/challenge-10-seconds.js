(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function faDecimal(text) {
    return faNum(String(text).replace(".", "٫"));
  }

  /* توقف در ده ثانیه — بازپیاده‌سازی آزاد (clean-room) از پارادایم Challenge 10 Seconds
     پارادایم FreeFocusGames؛ هیچ کدی از منبع کپی نشده است. هدف همیشه ده ثانیه است؛ دو حالت
     عین منبع: عادی (رقم‌ها زنده بالا می‌روند) و پنهان (نمایشگر خاموش و فقط شمارش درونی).
     نمایش زمان اینجا جزئِ مکانیک است (سند ممیزی کتابخانه §۸) و با قاعدهٔ بی‌تایمر شولته تفاوت دارد.
     هستهٔ خالص بالای فایل — لایهٔ نمایش پایین با گارد نبودِ window/document. */

  var TARGET_MS = 10000;
  var MAX_RESULT_MS = 180000;
  var MAX_ERROR_MS = 60000;
  var MODE_STANDARD = 1;
  var MODE_HIDDEN = 2;

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  /* رتبهٔ توقف فقط با فاصلهٔ میلی‌ثانیه‌ای از ده ثانیه — مرزهای عین منبع بر حسب ثانیه:
     بی‌نقص < ۰٫۰۰۰۰۵ · پیشه‌رس < ۰٫۰۱ · نزدیک < ۰٫۰۵ · خوب < ۰٫۱ · وگرنه ادامه بده */
  function rankOf(errorMs) {
    var diff = (typeof errorMs === "number" && isFinite(errorMs) ? Math.abs(errorMs) : 0) / 1000;
    if (diff < 0.00005) { return "perfect"; }
    if (diff < 0.01) { return "excellent"; }
    if (diff < 0.05) { return "great"; }
    if (diff < 0.1) { return "good"; }
    return "normal";
  }

  function buildPayload(input) {
    var data = input || {};
    var resultMs = typeof data.resultMs === "number" && isFinite(data.resultMs)
      ? Math.round(data.resultMs)
      : 0;
    resultMs = Math.min(MAX_RESULT_MS, Math.max(0, resultMs));
    var mode = data.mode === MODE_HIDDEN ? MODE_HIDDEN : MODE_STANDARD;
    var errorMs = Math.abs(resultMs - TARGET_MS);
    return {
      schema_version: 1,
      game_slug: "challenge-10-seconds-fa",
      level_index: 1,
      end_state: "completed",
      score_raw: resultMs,
      age_years: normalizeAge(data.ageYears),
      metrics: {
        c10_error_ms: Math.min(MAX_ERROR_MS, Math.max(0, errorMs)),
        c10_result_ms: resultMs,
        c10_mode: mode
      }
    };
  }

  var Challenge10Core = {
    TARGET_MS: TARGET_MS,
    MAX_RESULT_MS: MAX_RESULT_MS,
    MAX_ERROR_MS: MAX_ERROR_MS,
    MODE_STANDARD: MODE_STANDARD,
    MODE_HIDDEN: MODE_HIDDEN,
    normalizeAge: normalizeAge,
    rankOf: rankOf,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = Challenge10Core;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ---------- لایهٔ نمایش ---------- */

  var AGE_KEY = "spatial-nback-fa-age";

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
    panel: document.getElementById("c10-panel"),
    digits: document.getElementById("c10-digits"),
    trust: document.getElementById("c10-trust"),
    pill: document.getElementById("c10-pill"),
    pillNum: document.getElementById("c10-pill-num"),
    medal: document.getElementById("c10-medal"),
    banner: document.getElementById("c10-banner"),
    main: document.getElementById("c10-main"),
    again: document.getElementById("c10-again"),
    hint: document.getElementById("c10-hint"),
    card: document.getElementById("c10-card"),
    rank: document.getElementById("c10-rank"),
    feedback: document.getElementById("c10-feedback"),
    live: document.getElementById("c10-live"),
    tabStandard: document.getElementById("c10-tab-standard"),
    tabHidden: document.getElementById("c10-tab-hidden"),
    openScreen: document.getElementById("c10-open"),
    startBtn: document.getElementById("c10-start")
  };

  /* واژه‌گذاری بی‌شکست — هیچ «باخت/شکست/بد» در هیچ رتبه‌ای (قاعدهٔ لحن مرکز) */
  var RANK_TITLES = {
    perfect: "دقیق بی‌نقص",
    excellent: "پیشه‌رس",
    great: "نزدیک",
    good: "خوب",
    normal: "ادامه بده"
  };

  var RANK_TEXTS = {
    perfect: "دقیقاً ده ثانیه!",
    excellent: "خیلی نزدیک بود؛ فقط یک لحظه!",
    great: "نزدیک بود؛ دوباره بشمار.",
    good: "نزدیک شدی؛ دوباره تمرین کن.",
    normal: "ده ثانیه در دل خودت می‌آید؛ دوباره بشمار."
  };

  var HINTS = {
    standard: "دکمهٔ شروع را بزن؛ شمارنده بالا می‌رود و تو باید درست روی ده ثانیه بایستی.",
    hidden: "در حالت پنهان نمایشگر خاموش می‌شود؛ با شمارش درونیِ خودت درست روی ده ثانیه بایست."
  };

  /* هفت‌قسمتی LED — چهارضلعی هر قسمت در viewBox «0 0 52 88» با ضخامت ۸ و شیب ۶ درجه */
  var DIGIT_VIEWBOX = "-9 0 61 88";
  var SEGMENT_ORDER = ["a", "b", "c", "d", "e", "f", "g"];
  var SEGMENT_POINTS = {
    a: "8,0 44,0 48,4 44,8 8,8 4,4",
    b: "48,4 52,8 52,40 48,44 44,40 44,8",
    c: "48,44 52,48 52,80 48,84 44,80 44,48",
    d: "8,80 44,80 48,84 44,88 8,88 4,84",
    e: "4,44 8,48 8,80 4,84 0,80 0,48",
    f: "4,4 8,8 8,40 4,44 0,40 0,8",
    g: "8,40 44,40 48,44 44,48 8,48 4,44"
  };
  /* تقريب هفت‌قسمتی ارقام فارسی روی LED — انحراف سندشده در پروندهٔ نسب‌شناسی */
  var DIGIT_SEGMENTS = {
    "0": ["a", "b", "c", "d", "e", "f"],
    "1": ["b", "c"],
    "2": ["a", "b", "g", "e", "d"],
    "3": ["a", "b", "g", "c", "d"],
    "4": ["f", "g", "b", "c"],
    "5": ["a", "f", "g", "c", "d"],
    "6": ["a", "f", "g", "e", "d", "c"],
    "7": ["a", "b", "c"],
    "8": ["a", "b", "c", "d", "e", "f", "g"],
    "9": ["a", "b", "c", "d", "f", "g"]
  };

  var session = {
    state: "idle",
    mode: MODE_STANDARD,
    startAt: 0,
    rafId: null
  };

  var digitSlots = [];

  function buildLed() {
    for (var i = 0; i < 6; i++) {
      var svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", DIGIT_VIEWBOX);
      svg.setAttribute("class", "c10-digit");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      var g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("transform", "skewX(-6)");
      var segs = {};
      for (var s = 0; s < SEGMENT_ORDER.length; s++) {
        var name = SEGMENT_ORDER[s];
        var poly = document.createElementNS(SVG_NS, "polygon");
        poly.setAttribute("points", SEGMENT_POINTS[name]);
        g.appendChild(poly);
        segs[name] = poly;
      }
      svg.appendChild(g);
      els.digits.appendChild(svg);
      digitSlots.push(segs);
      if (i === 1) {
        var dot = document.createElementNS(SVG_NS, "svg");
        dot.setAttribute("viewBox", "0 0 12 12");
        dot.setAttribute("class", "c10-dot");
        dot.setAttribute("aria-hidden", "true");
        dot.setAttribute("focusable", "false");
        var circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("cx", "6");
        circle.setAttribute("cy", "6");
        circle.setAttribute("r", "6");
        circle.setAttribute("class", "on");
        dot.appendChild(circle);
        els.digits.appendChild(dot);
      }
    }
  }

  function setSlot(slotEl, char) {
    var on = DIGIT_SEGMENTS[char] || null;
    for (var s = 0; s < SEGMENT_ORDER.length; s++) {
      var name = SEGMENT_ORDER[s];
      if (on && on.indexOf(name) !== -1) {
        slotEl[name].setAttribute("class", "on");
      } else {
        slotEl[name].setAttribute("class", "off");
      }
    }
  }

  function setLed(secondsText) {
    var parts = String(secondsText).split(".");
    var intPart = parts[0] || "0";
    var frac = parts[1] || "";
    while (intPart.length < 2) { intPart = "0" + intPart; }
    while (frac.length < 4) { frac += "0"; }
    var chars = intPart.substring(intPart.length - 2) + frac.substring(0, 4);
    for (var i = 0; i < 6; i++) {
      setSlot(digitSlots[i], chars.charAt(i));
    }
  }

  function formatLed(ms) {
    var sec = Math.max(0, ms) / 1000;
    if (sec >= 99.99995) { return "99.9999"; }
    var fixed = sec.toFixed(4);
    var intPart = Math.floor(sec).toString();
    while (intPart.length < 2) { intPart = "0" + intPart; }
    return intPart + fixed.substring(fixed.indexOf("."));
  }

  function setHint() {
    els.hint.textContent = HINTS[session.mode === MODE_HIDDEN ? "hidden" : "standard"];
  }

  function cancelRaf() {
    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
  }

  function resetToIdle() {
    cancelRaf();
    session.state = "idle";
    els.panel.dataset.state = "idle";
    els.panel.removeAttribute("data-freeze");
    els.digits.hidden = false;
    els.trust.hidden = true;
    setLed("00.0000");
    els.main.hidden = false;
    els.main.textContent = "شروع";
    els.main.classList.remove("is-stop", "is-pulse");
    els.again.hidden = true;
    els.pill.hidden = true;
    els.medal.hidden = true;
    els.card.hidden = true;
    setHint();
    els.hint.hidden = false;
  }

  function setTabPressed() {
    els.tabStandard.setAttribute("aria-pressed", session.mode === MODE_STANDARD ? "true" : "false");
    els.tabHidden.setAttribute("aria-pressed", session.mode === MODE_HIDDEN ? "true" : "false");
  }

  function setMode(mode) {
    if (session.mode === mode) { return; }
    session.mode = mode;
    els.panel.dataset.mode = mode === MODE_HIDDEN ? "hidden" : "standard";
    setTabPressed();
    resetToIdle();
  }

  function tick() {
    if (session.state !== "running") { return; }
    setLed(formatLed(performance.now() - session.startAt));
    session.rafId = window.requestAnimationFrame(tick);
  }

  function startRun() {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    cancelRaf();
    session.state = "running";
    session.startAt = performance.now();
    els.panel.dataset.state = "running";
    els.panel.removeAttribute("data-freeze");
    setLed("00.0000");
    els.hint.hidden = true;
    els.card.hidden = true;
    els.pill.hidden = true;
    els.medal.hidden = true;
    els.again.hidden = true;
    var isHidden = session.mode === MODE_HIDDEN;
    els.digits.hidden = isHidden;
    els.trust.hidden = !isHidden;
    els.main.hidden = false;
    els.main.textContent = "توقف";
    if (!isHidden) {
      /* عادی: دکمهٔ توقف بزرگ می‌شود و تپش دارد (عین منبع) */
      els.main.classList.add("is-stop", "is-pulse");
      tick();
    }
  }

  function stopRun() {
    if (session.state !== "running") { return; }
    cancelRaf();
    var elapsedMs = Math.max(0, performance.now() - session.startAt);
    var resultMs = Math.round(elapsedMs);
    var errorMs = Math.abs(resultMs - Challenge10Core.TARGET_MS);
    var rank = Challenge10Core.rankOf(errorMs);
    session.state = "stopped";
    els.panel.dataset.state = "stopped";
    els.panel.dataset.freeze = errorMs < 10 ? "green" : (errorMs < 100 ? "yellow" : "red");
    setLed(formatLed(elapsedMs));
    els.digits.hidden = false;
    els.trust.hidden = true;
    els.main.hidden = true;
    els.main.classList.remove("is-stop", "is-pulse");
    els.main.textContent = "شروع";
    els.again.hidden = false;
    els.hint.hidden = true;
    var deltaSec = (resultMs - Challenge10Core.TARGET_MS) / 1000;
    var sign = deltaSec > 0 ? "+" : (deltaSec < 0 ? "−" : "");
    els.pillNum.textContent = faDecimal(sign + Math.abs(deltaSec).toFixed(4));
    els.medal.hidden = errorMs >= 10;
    els.pill.hidden = false;
    els.rank.textContent = RANK_TITLES[rank];
    els.rank.dataset.rank = rank;
    els.feedback.textContent = RANK_TEXTS[rank];
    els.card.hidden = false;
    els.live.textContent = "زمان ثبت‌شده " + faDecimal((resultMs / 1000).toFixed(4)) + " ثانیه؛ " + RANK_TITLES[rank];
    window.ArcadeBridge && window.ArcadeBridge.report(Challenge10Core.buildPayload({
      resultMs: resultMs,
      mode: session.mode,
      ageYears: CHILD_AGE
    }));
  }

  buildLed();
  setTabPressed();
  resetToIdle();

  els.tabStandard.addEventListener("click", function () { setMode(MODE_STANDARD); });
  els.tabHidden.addEventListener("click", function () { setMode(MODE_HIDDEN); });
  els.main.addEventListener("click", function () {
    if (session.state === "running") { stopRun(); } else { startRun(); }
  });
  els.again.addEventListener("click", resetToIdle);
  els.startBtn.addEventListener("click", function () {
    els.openScreen.hidden = true;
    resetToIdle();
  });
  window.addEventListener("keydown", function (event) {
    if (event.code !== "Space" && event.key !== " ") { return; }
    if (event.repeat) { return; }
    /* موج ۱۶۳ بازبینی: Space روی پوششِ شروع کار نمی‌کند — شروع فقط با دکمه تا نتیجهٔ ساختگی پشت پوشش ثبت نشود */
    if (els.openScreen && els.openScreen.hidden === false) { return; }
    var target = event.target;
    if (target && typeof target.closest === "function" && target.closest("button, input, textarea, select, a")) { return; }
    event.preventDefault();
    if (session.state === "running") { stopRun(); } else { startRun(); }
  });
})();

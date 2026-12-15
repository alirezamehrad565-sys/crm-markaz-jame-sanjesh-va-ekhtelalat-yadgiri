/* موج ۱.۲۷.۱۶۷ — مینیمال‌سازی توقف در ده ثانیه (دستور کارفرما): کرنومتر با ارقام فارسی واقعی
   (faNum/faDecimal روی متن، جای LED هفت‌قسمتی تزئینی)، یک دکمه کنش در هر لحظه
   (شروع ← توقف ← دوباره روی همان دکمه اصلی؛ چیپ حالت پنهان فقط در سکون)، یک خط بازخورد آرام
   (کارت نتیجه در میانه تصویر زیر پنل، جای پیل اختلاف + مدال + بنر + راهنمای تکراری)، حذف تپش و
   درخشش و فیگورهای تزئینی. هسته خالص و قرارداد پیلود (game_slug/level_index/score_raw/metrics)
   بایت‌به‌بایت دست‌نخورده. */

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
     عین منبع: عادی (رقم‌های فارسی زنده بالا می‌روند) و پنهان (نمایشگر خاموش و فقط شمارش درونی).
     نمایش زمان اینجا جزئِ مکانیک است (سند ممیزی کتابخانه §۸) و با قاعده بی‌تایمر شولته تفاوت دارد.
     هسته خالص بالای فایل — لایه نمایش پایین با گارد نبودِ window/document. */

  var TARGET_MS = 10000;
  var MAX_RESULT_MS = 180000;
  var MAX_ERROR_MS = 60000;
  var MODE_STANDARD = 1;
  var MODE_HIDDEN = 2;

  /* نردبان هشت‌مرحله‌ای (موج ۱.۲۸.۱۶) — هدف از ۵ ثانیهٔ آسان تا ۲۰ ثانیهٔ پنهان؛
     سه پلهٔ نخست با نمایشگر، پنج پلهٔ آخر در حالت پنهان عین منبع؛ فلات‌های ۷ و ۹ سال
     با دوازده و هجده ثانیهٔ پنهان بسته شد — نردبان زمانی نرم ۵→۷→۱۰→۱۰h→۱۲h→۱۵h→۱۸h→۲۰h */
  var LEVELS = [
    { title: "شمارش کوتاه", targetMs: 5000, hidden: false, minAge: 4 },
    { title: "شمارش بلندتر", targetMs: 7000, hidden: false, minAge: 4 },
    { title: "ده ثانیهٔ استاندارد", targetMs: 10000, hidden: false, minAge: 5 },
    { title: "ده ثانیهٔ پنهان", targetMs: 10000, hidden: true, minAge: 6 },
    { title: "دوازده ثانیهٔ پنهان", targetMs: 12000, hidden: true, minAge: 7 },
    { title: "پانزده ثانیهٔ پنهان", targetMs: 15000, hidden: true, minAge: 8 },
    { title: "هجده ثانیهٔ پنهان", targetMs: 18000, hidden: true, minAge: 9 },
    { title: "بیست ثانیهٔ پنهان", targetMs: 20000, hidden: true, minAge: 10 },
    { title: "بیست‌ودو ثانیهٔ پنهان", targetMs: 22000, hidden: true, minAge: 11 },
    { title: "بیست‌وپنج ثانیهٔ پنهان", targetMs: 25000, hidden: true, minAge: 12 }
  ];
  var PASS_ERROR_MS = 100;
  /* موج بازخورد خانم زمان‌زایی — «هر چقدر هم نزدیک می‌زنی باز هم مرحله بعد باز نمیشه و خیلی سخته»:
     آستانهٔ گشایش حالا پله‌به‌پله سخت‌تر می‌شود — پله‌های اول ±۴۰۰ms برای کودک، پله‌های آخر ±۱۵۰ms
     برای چالش کهن؛ بازهٔ رتبه‌ها (rankOf) دست‌نخورده می‌ماند. */
  var PASS_ERROR_MS_BY_LEVEL = [400, 350, 300, 300, 250, 250, 200, 200, 150, 150];
  var LEVEL_KEY = "challenge-10-seconds-fa-level";

  function targetOf(levelIndex) {
    var level = LEVELS[Math.min(LEVELS.length, Math.max(1, levelIndex)) - 1];
    return level.targetMs;
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  /* رتبه توقف فقط با فاصله میلی‌ثانیه‌ای از ده ثانیه — مرزهای عین منبع بر حسب ثانیه:
     بی‌نقص < ۰٫۰۰۰۰۵ · پیشه‌رس < ۰٫۰۱ · نزدیک < ۰٫۰۵ · خوب < ۰٫۱ · وگرنه ادامه بده */
  function rankOf(errorMs) {
    var diff = (typeof errorMs === "number" && isFinite(errorMs) ? Math.abs(errorMs) : 0) / 1000;
    if (diff < 0.00005) { return "perfect"; }
    if (diff < 0.01) { return "excellent"; }
    if (diff < 0.05) { return "great"; }
    if (diff < 0.1) { return "good"; }
    return "normal";
  }

  /* آستانهٔ گشایش هر پله — هرچه بالاتر می‌رویم تنگ‌تر؛ بیرون از نردبان = قرارداد کهن ±۱۰۰ */
  function passMsFor(levelIndex) {
    var idx = Math.min(LEVELS.length, Math.max(1, Math.round(levelIndex))) - 1;
    var v = PASS_ERROR_MS_BY_LEVEL[idx];
    return typeof v === "number" ? v : PASS_ERROR_MS;
  }

  function buildPayload(input) {
    var data = input || {};
    var level = typeof data.levelIndex === "number" && isFinite(data.levelIndex)
      ? Math.min(LEVELS.length, Math.max(1, Math.round(data.levelIndex)))
      : 1;
    var resultMs = typeof data.resultMs === "number" && isFinite(data.resultMs)
      ? Math.round(data.resultMs)
      : 0;
    resultMs = Math.min(MAX_RESULT_MS, Math.max(0, resultMs));
    var mode = data.mode === MODE_HIDDEN ? MODE_HIDDEN : MODE_STANDARD;
    var targetMs = targetOf(level);
    var errorMs = Math.abs(resultMs - targetMs);
    return {
      schema_version: 1,
      game_slug: "challenge-10-seconds-fa",
      level_index: level,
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
    LEVELS: LEVELS,
    PASS_ERROR_MS: PASS_ERROR_MS,
    passMsFor: passMsFor,
    targetOf: targetOf,
    normalizeAge: normalizeAge,
    entryLevelNum: entryLevelNum,
    rankOf: rankOf,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = Challenge10Core;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ---------- لایه نمایش (مینیمال) ---------- */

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

  var levelIndex = 0;

  function level() { return LEVELS[levelIndex]; }

  function levelTargetMs() { return level().targetMs; }

  var els = {
    panel: document.getElementById("c10-panel"),
    digits: document.getElementById("c10-digits"),
    trust: document.getElementById("c10-trust"),
    card: document.getElementById("c10-card"),
    rank: document.getElementById("c10-rank"),
    feedback: document.getElementById("c10-feedback"),
    main: document.getElementById("c10-main"),
    mode: document.getElementById("c10-mode"),
    live: document.getElementById("c10-live"),
    openScreen: document.getElementById("c10-open"),
    openKicker: document.getElementById("c10-open-kicker"),
    openHint: document.getElementById("c10-open-hint"),
    map: document.getElementById("c10-map"),
    startBtn: document.getElementById("c10-start")
  };

  /* واژه‌گذاری بی‌شکست — هیچ «باخت/شکست/بد» در هیچ رتبه‌ای (قاعده لحن مرکز) */
  var RANK_TITLES = {
    perfect: "دقیق بی‌نقص",
    excellent: "پیشه‌رس",
    great: "نزدیک",
    good: "خوب",
    normal: "ادامه بده"
  };

  var RANK_TEXTS = {
    perfect: "دقیقاً هدف!",
    excellent: "خیلی نزدیک بود؛ فقط یک لحظه!",
    great: "نزدیک بود؛ دوباره بشمار.",
    good: "نزدیک شدی؛ دوباره تمرین کن.",
    normal: "شمارش در دل خودت می‌آید؛ دوباره بشمار."
  };

  var session = {
    state: "idle",
    mode: MODE_STANDARD,
    startAt: 0,
    rafId: null
  };

  /* قالب نمایش عین منبع: دو رقم صحیح + ممیز + چهار رقم اعشار — این‌بار با ارقام فارسی */
  function formatLed(ms) {
    var sec = Math.max(0, ms) / 1000;
    if (sec >= 99.99995) { return "99.9999"; }
    var fixed = sec.toFixed(4);
    var intPart = Math.floor(sec).toString();
    while (intPart.length < 2) { intPart = "0" + intPart; }
    return intPart + fixed.substring(fixed.indexOf("."));
  }

  /* کرنومتر — متن ارقام فارسی روی شمارگر (حکم کارفرما: «کرنومتر هم با اعداد فارسی») */
  function setDigits(ms) {
    els.digits.textContent = faDecimal(formatLed(ms));
  }

  function cancelRaf() {
    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
  }

  /* تنها خط بازخورد: اختلاف سه‌رقمی با هدف مرحله + رتبه — بدون پیل دوم و بدون مدال */
  function deltaLineOf(resultMs) {
    var targetMs = levelTargetMs();
    var deltaSec = (resultMs - targetMs) / 1000;
    var errorMs = Math.abs(resultMs - targetMs);
    var rank = Challenge10Core.rankOf(errorMs);
    if (errorMs === 0) { return "دقیقاً هدف — " + RANK_TITLES[rank]; }
    var word = deltaSec > 0 ? "دیرتر" : "زودتر";
    return faDecimal(Math.abs(deltaSec).toFixed(3)) + " ثانیه " + word + " — " + RANK_TITLES[rank];
  }

  /* چیپ نمایش — از مرحله می‌آید و فقط نشانگر است (نه کلید) */
  function syncModeLabel() {
    var isHidden = level().hidden;
    els.mode.textContent = "نمایش زمان: " + (isHidden ? "پنهان" : "عادی");
    els.mode.setAttribute("aria-pressed", isHidden ? "true" : "false");
  }

  function resetToIdle() {
    cancelRaf();
    session.state = "idle";
    session.mode = level().hidden ? MODE_HIDDEN : MODE_STANDARD;
    els.panel.dataset.state = "idle";
    els.panel.dataset.mode = level().hidden ? "hidden" : "standard";
    els.panel.removeAttribute("data-freeze");
    els.digits.hidden = false;
    els.trust.hidden = true;
    setDigits(0);
    els.main.textContent = "شروع";
    els.main.classList.remove("is-stop");
    els.mode.hidden = false;
    syncModeLabel();
    els.card.hidden = true;
  }

  function tick() {
    if (session.state !== "running") { return; }
    setDigits(performance.now() - session.startAt);
    session.rafId = window.requestAnimationFrame(tick);
  }

  function startRun() {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    cancelRaf();
    session.state = "running";
    session.startAt = performance.now();
    els.panel.dataset.state = "running";
    els.panel.removeAttribute("data-freeze");
    var isHidden = level().hidden;
    els.digits.hidden = isHidden;
    els.trust.hidden = !isHidden;
    if (isHidden) {
      els.trust.textContent = "به زمان خودت اعتماد کن؛ وقتی " + faNum(level().targetMs / 1000) + " ثانیه گذشت، متوقف کن.";
    }
    setDigits(0);
    els.card.hidden = true;
    /* یک دکمه در لحظه اجرا — چیپ نمایش می‌رود تا تنها کنش، توقف باشد */
    els.mode.hidden = true;
    els.main.classList.add("is-stop");
    els.main.textContent = "توقف";
    if (!isHidden) {
      tick();
    }
  }

  function stopRun() {
    if (session.state !== "running") { return; }
    cancelRaf();
    var elapsedMs = Math.max(0, performance.now() - session.startAt);
    var resultMs = Math.round(elapsedMs);
    var targetMs = levelTargetMs();
    var errorMs = Math.abs(resultMs - targetMs);
    var rank = Challenge10Core.rankOf(errorMs);
    session.state = "stopped";
    els.panel.dataset.state = "stopped";
    els.panel.dataset.freeze = errorMs < 10 ? "green" : (errorMs < 100 ? "yellow" : "red");
    setDigits(elapsedMs);
    els.digits.hidden = false;
    els.trust.hidden = true;
    els.main.classList.remove("is-stop");
    els.main.textContent = "دوباره";
    els.mode.hidden = false;
    syncModeLabel();
    els.rank.textContent = deltaLineOf(resultMs);
    var feedbackText = RANK_TEXTS[rank];
    /* گشایش پلهٔ بعد — آستانهٔ پله‌به‌پله (پله‌های اول بخشنده‌تر) */
    var unlockedBefore = readProgress();
    if (errorMs <= Challenge10Core.passMsFor(levelIndex + 1) && levelIndex + 1 === unlockedBefore && unlockedBefore < LEVELS.length) {
      saveProgress(unlockedBefore + 1);
    }
    var unlockedNow = readProgress();
    if (unlockedNow > unlockedBefore && unlockedNow <= ageCap()) {
      feedbackText += " مرحلهٔ بعد باز شد: " + LEVELS[unlockedNow - 1].title + ".";
    } else if (errorMs > Challenge10Core.passMsFor(levelIndex + 1) && levelIndex + 1 < LEVELS.length) {
      feedbackText += " برای باز شدن مرحلهٔ بعد، به هدف نزدیک‌تر شو.";
    }
    els.feedback.textContent = feedbackText;
    els.card.hidden = false;
    els.live.textContent = CHILD_AGE !== null && CHILD_AGE > 10
      ? "زمان ثبت‌شده " + faDecimal((resultMs / 1000).toFixed(3)) + " ثانیه؛ " + RANK_TITLES[rank]
      : "شمارش ثبت شد؛ " + RANK_TEXTS[rank];
    window.ArcadeBridge && window.ArcadeBridge.report(Challenge10Core.buildPayload({
      resultMs: resultMs,
      mode: level().hidden ? MODE_HIDDEN : MODE_STANDARD,
      levelIndex: levelIndex + 1,
      ageYears: CHILD_AGE
    }));
  }

  /* نقشهٔ نردبان و متن آغاز — الگوی جدول شولته؛ چیپ نمایش دیگر کلید نیست */
  function makeMapNode() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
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
    if (els.openKicker) {
      els.openKicker.textContent = "مرحلهٔ امروز: " + level().title + " (هدف " + faNum(level().targetMs / 1000) + " ثانیه)";
    }
    if (els.openHint) {
      els.openHint.textContent = level().hidden
        ? "شمارش را در دل خودت آغاز کن و وقتی حس کردی " + faNum(level().targetMs / 1000) + " ثانیه گذشت، درست همان‌جا متوقف شو؛ نمایشگر کمکت نمی‌کند."
        : "شمارش را آغاز کن و تلاش کن دقیقاً روی " + faNum(level().targetMs / 1000) + " ثانیه متوقف شو؛ رقم‌های بالای صفحه کمکت می‌کنند.";
    }
    renderMap();
    resetToIdle();
  }

  refreshOpen();

  els.main.addEventListener("click", function () {
    if (session.state === "running") { stopRun(); } else { startRun(); }
  });
  /* موج ۱.۲۷.۱۷۴ — پنهان‌شدن برگه وسطِ شمارش، این شمارش را بی‌ثبت رها می‌کند:
     بدون گزارش به پل و بدون رتبه؛ بازی به حالت آغاز برمی‌گردد تا شمارش تازه صورت بگیرد */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && session.state === "running") {
      resetToIdle();
    }
  });
  els.startBtn.addEventListener("click", function () {
    els.openScreen.hidden = true;
    resetToIdle();
  });
  window.addEventListener("keydown", function (event) {
    if (event.code !== "Space" && event.key !== " ") { return; }
    if (event.repeat) { return; }
    /* موج ۱۶۳ بازبینی: Space روی پوششِ شروع کار نمی‌کند — شروع فقط با دکمه تا نتیجه ساختگی پشت پوشش ثبت نشود */
    if (els.openScreen && els.openScreen.hidden === false) { return; }
    var target = event.target;
    if (target && typeof target.closest === "function" && target.closest("button, input, textarea, select, a")) { return; }
    event.preventDefault();
    if (session.state === "running") { stopRun(); } else { startRun(); }
  });
})();

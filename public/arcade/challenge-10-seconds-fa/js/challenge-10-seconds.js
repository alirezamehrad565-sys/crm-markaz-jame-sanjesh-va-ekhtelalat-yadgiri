/* موج ۱.۲۷.۱۶۷ — مینیمال‌سازی توقف در ده ثانیه (دستور کارفرما): کرنومتر با ارقام فارسی واقعی
   (faNum/faDecimal روی متن، جای LED هفت‌قسمتی تزئینی)، یک دکمهٔ کنش در هر لحظه
   (شروع ← توقف ← دوباره روی همان دکمهٔ اصلی؛ چیپ حالت پنهان فقط در سکون)، یک خط بازخورد آرام
   (کارت نتیجه در میانهٔ تصویر زیر پنل، جای پیل اختلاف + مدال + بنر + راهنمای تکراری)، حذف تپش و
   درخشش و فیگورهای تزئینی. هستهٔ خالص و قرارداد پیلود (game_slug/level_index/score_raw/metrics)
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

  /* ---------- لایهٔ نمایش (مینیمال) ---------- */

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

  /* تنها خط بازخورد: اختلاف سه‌رقمی با ده ثانیه + رتبه — بدون پیل دوم و بدون مدال */
  function deltaLineOf(resultMs) {
    var deltaSec = (resultMs - Challenge10Core.TARGET_MS) / 1000;
    var errorMs = Math.abs(resultMs - Challenge10Core.TARGET_MS);
    var rank = Challenge10Core.rankOf(errorMs);
    if (errorMs === 0) { return "دقیقاً ده ثانیه — " + RANK_TITLES[rank]; }
    var word = deltaSec > 0 ? "دیرتر" : "زودتر";
    return faDecimal(Math.abs(deltaSec).toFixed(3)) + " ثانیه " + word + " — " + RANK_TITLES[rank];
  }

  function syncModeLabel() {
    var isHidden = session.mode === MODE_HIDDEN;
    els.mode.textContent = isHidden ? "نمایش زمان: پنهان" : "نمایش زمان: عادی";
    els.mode.setAttribute("aria-pressed", isHidden ? "true" : "false");
  }

  function resetToIdle() {
    cancelRaf();
    session.state = "idle";
    els.panel.dataset.state = "idle";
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

  function setMode(mode) {
    if (session.mode === mode) { return; }
    session.mode = mode;
    els.panel.dataset.mode = mode === MODE_HIDDEN ? "hidden" : "standard";
    resetToIdle();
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
    var isHidden = session.mode === MODE_HIDDEN;
    els.digits.hidden = isHidden;
    els.trust.hidden = !isHidden;
    setDigits(0);
    els.card.hidden = true;
    /* یک دکمه در لحظهٔ اجرا — چیپ حالت پنهان می‌رود تا تنها کنش، توقف باشد */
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
    var errorMs = Math.abs(resultMs - Challenge10Core.TARGET_MS);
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
    els.feedback.textContent = RANK_TEXTS[rank];
    els.card.hidden = false;
    els.live.textContent = CHILD_AGE !== null && CHILD_AGE > 10
      ? "زمان ثبت‌شده " + faDecimal((resultMs / 1000).toFixed(3)) + " ثانیه؛ " + RANK_TITLES[rank]
      : "شمارش ثبت شد؛ " + RANK_TEXTS[rank];
    window.ArcadeBridge && window.ArcadeBridge.report(Challenge10Core.buildPayload({
      resultMs: resultMs,
      mode: session.mode,
      ageYears: CHILD_AGE
    }));
  }

  resetToIdle();

  els.mode.addEventListener("click", function () {
    setMode(session.mode === MODE_HIDDEN ? MODE_STANDARD : MODE_HIDDEN);
  });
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
    /* موج ۱۶۳ بازبینی: Space روی پوششِ شروع کار نمی‌کند — شروع فقط با دکمه تا نتیجهٔ ساختگی پشت پوشش ثبت نشود */
    if (els.openScreen && els.openScreen.hidden === false) { return; }
    var target = event.target;
    if (target && typeof target.closest === "function" && target.closest("button, input, textarea, select, a")) { return; }
    event.preventDefault();
    if (session.state === "running") { stopRun(); } else { startRun(); }
  });
})();

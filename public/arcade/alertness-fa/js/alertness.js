"use strict";

/*
 * چراغ واکنش (alertness-fa) — بازی سطح صفر خط تولید «کپی-اول»
 * پورت مفهومی پارادایم «واکنش ساده» از پروژهٔ متن‌باز jsPsych (لایسنس MIT)
 *   — مبنای منطق: @jspsych/plugin-html-keyboard-response (اندازه‌گیری RT از لحظهٔ
 *     روی‌دادن محرک، ثبت فقط نخستین پاسخ، پایان آزمون با پاسخ) و
 *     @jspsych/plugin-serial-reaction-time-mouse (مکث پیش از محرک = ISI).
 * معادل مرجع: ماژول ALTA — Alertness، دستهٔ توجه RehaCom.
 * نگاشت و مبدأ: docs/provenance/alertness-fa-source.md
 * اجرا: وانیلا JS بدون وابستگی، آفلاین کامل، بدون fetch، بدون صدا، بدون تایمر مرئی.
 */

(function () {
  // ---------- تنظیمات تمرین ----------
  var ROUNDS = 2;            // ۲ دور × ۱۲ آزمون = ۲۴ آزمون
  var TRIALS_PER_ROUND = 12;
  // بازهٔ ISI هر دور (میلی‌ثانیه): دور اول ۱۵۰۰ تا ۴۰۰۰؛ دور دوم کمی سخت‌تر با سقف ۳۰۰۰
  var ISI_RANGES = [
    { min: 1500, max: 4000 },
    { min: 1200, max: 3000 }
  ];
  var RETRY_NOTE_MS = 1400;  // مدت نمایش یادداشت خنثی پس از لمسِ پیش از روشن‌شدن
  var INTER_TRIAL_MS = 700;  // مکث کوتاه خاموشی بین آزمون‌ها (بدون شمارش مرئی)
  var RESUME_TRIAL_MS = 400; // مکث کوتاه پیش از تکرار آزمون پس از برگشتن به صفحه

  // تنها کلید localStorage — فضانام‌گذاری‌شده برای این بازی
  var BEST_KEY = "alertness-fa-best-rt";

  // ---------- ابزار ----------
  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  /** تبدیل ارقام لاتین به فارسی برای همهٔ نمایش‌ها */
  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
  }

  /** فاصلهٔ زمانی تصادفی یکنواخت در بازهٔ داده‌شده */
  function randomIsi(range) {
    return Math.floor(range.min + Math.random() * (range.max - range.min + 1));
  }

  function $(id) { return document.getElementById(id); }

  // ---------- وضعیت نشست ----------
  var state = {
    phase: "start",   // start | waiting | lit | pause | retry | break | summary
    round: 0,         // شمارهٔ دور جاری (از صفر)
    trial: 0,         // آزمون‌های کامل‌شدهٔ دور جاری (از صفر)
    rts: [],          // زمان‌های واکنش معتبر نشست (میلی‌ثانیه)
    isiTimer: null,
    nextTimer: null,
    onsetTime: 0,     // لحظهٔ روشن‌شدن چراغ بر پایهٔ ساعت performance
    responded: false  // فقط نخستین پاسخ ثبت می‌شود (الگوی jsPsych)
  };

  // ---------- عناصر صفحه ----------
  var screens = {
    start: $("screen-start"),
    play: $("screen-play"),
    break: $("screen-break"),
    summary: $("screen-summary")
  };
  var stage = $("stage");
  var lamp = $("lamp");
  var roundLabel = $("round-label");
  var trialLabel = $("trial-label");
  var note = $("note");
  var deviceBestLine = $("device-best-line");
  var btnStart = $("btn-start");
  var btnContinue = $("btn-continue");
  var btnRestart = $("btn-restart");
  var sumMean = $("sum-mean");
  var sumFastest = $("sum-fastest");
  var sumBest = $("sum-best");
  var rowBest = $("row-best");

  // ---------- بهترینِ دستگاه (localStorage فضانام‌گذاری‌شده) ----------
  function readBest() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY);
      var value = raw === null ? null : parseInt(raw, 10);
      return value !== null && isFinite(value) && value > 0 ? value : null;
    } catch (err) {
      return null; // بی‌صدا: بدون localStorage هم بازی کامل کار می‌کند
    }
  }

  function writeBest(rt) {
    try {
      window.localStorage.setItem(BEST_KEY, String(rt));
    } catch (err) {
      /* بی‌اثر */
    }
  }

  function refreshDeviceBestLine() {
    var best = readBest();
    if (best !== null) {
      deviceBestLine.hidden = false;
      deviceBestLine.textContent = "بهترین واکنش این دستگاه: " + faNum(best) + " میلی‌ثانیه";
    }
  }

  // ---------- جریان بازی ----------
  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].hidden = (key !== name);
    });
  }

  function setNote(text) {
    note.textContent = text;
  }

  function clearTimers() {
    if (state.isiTimer !== null) {
      window.clearTimeout(state.isiTimer);
      state.isiTimer = null;
    }
    if (state.nextTimer !== null) {
      window.clearTimeout(state.nextTimer);
      state.nextTimer = null;
    }
  }

  function startSession() {
    clearTimers();
    state.round = 0;
    state.rts = [];
    startRound(0);
  }

  function startRound(round) {
    clearTimers();
    state.round = round;
    state.trial = 0;
    roundLabel.textContent = "دور " + faNum(round + 1) + " از " + faNum(ROUNDS);
    setNote("");
    showScreen("play");
    startTrial();
  }

  /** آغاز یک آزمون: چراغ خاموش، سپس روشن‌شدن پس از ISI تصادفی */
  function startTrial() {
    state.phase = "waiting";
    state.responded = false;
    lamp.classList.remove("is-on");
    trialLabel.textContent = "آزمون " + faNum(state.trial + 1) + " از " + faNum(TRIALS_PER_ROUND);
    clearTimers();
    var isi = randomIsi(ISI_RANGES[state.round]);
    state.isiTimer = window.setTimeout(lightOn, isi);
  }

  /** روی‌دادن محرک: لحظهٔ روشن‌شدن مبنای اندازه‌گیری RT است */
  function lightOn() {
    if (state.phase !== "waiting") { return; }
    state.phase = "lit";
    state.onsetTime = performance.now();
    lamp.classList.add("is-on");
  }

  /** لمس صحنهٔ بازی: تنها مسیر پاسخ کودک */
  function onStageTap() {
    if (state.phase === "waiting") {
      // لمس پیش از روشن‌شدن: بدون پیام شکست و بدون جریمه؛ همان آزمون تکرار می‌شود
      clearTimers();
      state.phase = "retry";
      setNote("هنوز روشن نشده بود؛ این آزمون تکرار می‌شود");
      state.nextTimer = window.setTimeout(function () {
        setNote("");
        startTrial(); // شمارندهٔ آزمون جلو نمی‌رود؛ ISI از نو تصادفی می‌شود
      }, RETRY_NOTE_MS);
      return;
    }
    if (state.phase === "lit") {
      if (state.responded) { return; } // فقط نخستین پاسخ ثبت می‌شود
      state.responded = true;
      var rt = Math.max(1, Math.round(performance.now() - state.onsetTime));
      state.rts.push(rt);
      trialDone();
    }
    // در دیگر فازها لمس بی‌اثر است
  }

  /** پایان یک آزمون معتبر: پیشروی در دور یا گذار به پنل/خلاصه */
  function trialDone() {
    state.phase = "pause";
    lamp.classList.remove("is-on");
    state.trial += 1;
    if (state.trial < TRIALS_PER_ROUND) {
      state.nextTimer = window.setTimeout(startTrial, INTER_TRIAL_MS);
    } else if (state.round + 1 < ROUNDS) {
      state.phase = "break";
      showScreen("break");
    } else {
      finishSession();
    }
  }

  /** خلاصهٔ خنثی پایان: اعداد فارسی، بدون رتبهٔ اجتماعی، بدون ثبت سروری */
  function finishSession() {
    state.phase = "summary";
    var total = state.rts.reduce(function (sum, rt) { return sum + rt; }, 0);
    var mean = Math.round(total / state.rts.length);
    var fastest = Math.min.apply(null, state.rts);

    var best = readBest();
    if (best === null || fastest < best) {
      writeBest(fastest);
      best = fastest;
    }

    sumMean.textContent = faNum(mean) + " میلی‌ثانیه";
    sumFastest.textContent = faNum(fastest) + " میلی‌ثانیه";
    if (best !== null) {
      rowBest.hidden = false;
      sumBest.textContent = faNum(best) + " میلی‌ثانیه";
    } else {
      rowBest.hidden = true;
    }
    showScreen("summary");
  }

  /** اگر تبلت هنگام انتظار از صفحه بیفتد، همان آزمون بدون جریمه از نو اجرا می‌شود */
  function onVisibilityChange() {
    if (!document.hidden) { return; }
    if (state.phase === "waiting" || state.phase === "lit" || state.phase === "retry") {
      clearTimers();
      state.phase = "pause";
      state.nextTimer = window.setTimeout(startTrial, RESUME_TRIAL_MS);
    }
  }

  // ---------- رویدادها ----------
  // هدف لمسی بزرگ: کل صحنه پاسخ‌دهنده است؛ pointerdown کوتاه‌ترین مسیر لمس است
  stage.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    onStageTap();
  });

  btnStart.addEventListener("click", startSession);
  btnContinue.addEventListener("click", function () {
    startRound(state.round + 1);
  });
  btnRestart.addEventListener("click", startSession);
  document.addEventListener("visibilitychange", onVisibilityChange);

  // ---------- آغاز ----------
  refreshDeviceBestLine();
  showScreen("start");
})();

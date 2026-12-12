(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* پرش قورباغه — پورت وفادار مبتنی بر منبع از Frog Memory Leap (موج ۱.۲۷.۱۶۳)
     منبع: https://github.com/loethen/freefocusgames @ 4b413da — AGPL-3.0؛ اقتباس کد با
     اجازه صریح کارفرما برای پروژه آموزشی مرکز. این فایل دو بخش دارد:
       ۱) هسته خالص (قرارداد پین‌شده آزمون معیار — بدون تغییر): ده جای ثابت نیلوفر (٪)،
          نردبان عین منبع: نیلوفر min(4+⌊(ل−۱)/۲⌋,10) · پرش min(1+ل,9) · فاصله نمایش
          max(1200×0.94^(ل−۱),500)ms؛ دنباله بدون تکرار پیاپی؛ بارنامه نتیجه.
       ۲) لایه نمایش (پورت وفادار components/GameComponent.tsx): ماشین فاز
          watching → playing → success/fail، بنرها، نقطه‌های دمو، امتیاز
          100 + ل×20 + پاداش زمان (۵۰ اگر <۵ث، ۲۵ اگر <۱۰ث)؛ جلسه مرکز با نخستین خطا بسته می‌شود.
     صحنه بوم در js/frog-scene.js است (پورت engine.ts/pond.ts/frog.ts). */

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

  /* موج ۱.۲۸.۱۳ — سقف نردبان ۹ به ۱۲: پرش تا ۱۲ (سقف jumpCount از ۹ به ۱۲ کشیده شد)
     و کف تأخیر ۵۰۰ms؛ پدها سقف ۱۰ می‌مانند (همهٔ برکهٔ منبع)؛ مکانیک بی‌تغییر
     موج ۱.۲۸.۱۷ — همه پایه‌ها: سقف قهرمان پایه پنجم و ششم (۱۲→۱۴؛ توالی ۱۵تایی) و
     پین سنی هر پله با باند سه‌پله‌ای رشدی (۴/۶/۸/۱۰) + پله‌های ۱۱/۱۲ — کودک کم‌سن‌تر
     ناحیهٔ بالاتر را نمی‌بیند؛ نشست با آخرین پلهٔ مجازِ سنِ او کامل می‌شود */
  var MAX_LEVEL = 14;
  var LEVEL_MIN_AGE = [4, 4, 4, 6, 6, 6, 8, 8, 8, 10, 10, 10, 11, 12];

  function levelParams(level) {
    return {
      padCount: Math.min(4 + Math.floor((level - 1) / 2), 10),
      jumpCount: Math.min(1 + level, 14),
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
    LEVEL_MIN_AGE: LEVEL_MIN_AGE,
    ageCapOf: ageCapOf,
    entryLevelNum: entryLevelNum,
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

  /* ─────────── لایه نمایش — پورت وفادار GameComponent.tsx (vanilla) ─────────── */

  window.FrogMemoryCore = FrogMemoryCore;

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

  /* موج ۱.۲۸.۱۷ — سقف سن‌گوش نردبان درون‌روند: کودکِ کم‌سن‌تر ناحیهٔ بالاتر را نمی‌بیند؛
     بی‌سن = همهٔ پله‌ها (عین قرارداد ageCap بازی‌های منوِدار) */
  /* موج ۱.۲۸.۱۸ — سقف سنی خالص: از آرگومان می‌خواند تا در هارنس بی‌DOM هم تعیین‌رفتار باشد */
  function capLevelNum(age) {
    if (age === null || age === undefined) { return MAX_LEVEL; }
    var cap = 0;
    for (var i = 0; i < LEVEL_MIN_AGE.length; i++) {
      if (LEVEL_MIN_AGE[i] <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCapOf() { return capLevelNum(CHILD_AGE); }

  function runCapOf() {
    return Math.min(MAX_LEVEL, ageCapOf());
  }

  /* موج ۱.۲۸.۱۸ — آغاز سنی نردبان (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه»):
     نخستین پله‌ای که برای «سن − ۲» یا بالاتر ساخته شده است نقطهٔ آغاز کودک است —
     پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک.
     بی‌سن = پلهٔ ۱ (قرارداد کهن). خروجی هرگز از سقف سنی فراتر نمی‌رود؛
     نشست با نخستین خطا تمام می‌شود، پس آغازِ هم‌سن یعنی چالش واقعی، نه پله‌های نوزادانه. */
  function entryLevelNum(age) {
    if (age === null || age === undefined) { return 1; }
    var entry = 0;
    for (var i = 0; i < LEVEL_MIN_AGE.length; i++) {
      if (LEVEL_MIN_AGE[i] >= age - 2) { entry = i + 1; break; }
    }
    if (entry === 0) { entry = LEVEL_MIN_AGE.length; }
    return Math.min(Math.max(1, entry), capLevelNum(age));
  }

  /* صحنه بوم — کلاس‌های پورت‌شده engine/pond/frog در frog-scene.js (همیشه با هم عرضه می‌شوند) */
  var SceneLib = window.FrogSceneLib;
  if (!SceneLib) {
    SceneLib = {
      FrogPondScene: function () {
        this.setPads = function () {};
        this.placeFrog = function () {};
        this.hopTo = function () {};
        this.cue = function () {};
        this.markWrong = function () {};
        this.showHint = function () {};
        this.setAmbientHops = function () {};
        this.resize = function () {};
        this.destroy = function () {};
      },
      padRadiusFor: function () { return 40; },
      jumpDuration: function () { return 600; },
      PAD_TILT: 0.72
    };
  }

  /* رشته‌های رابط — ترجمه games.frogMemoryLeap.gameUI از messages/en/games.json؛
     متن خطا با واژه‌گزینی بی‌آسیبِ قاعده لحن مرکز (نه رونوشتِ رشته منبع) */
  var MSG = {
    idle: "مسیر قورباغه را به خاطر بسپار", // idleStatus
    getReady: "آماده باش…", // getReady
    watchStatus: "قورباغه را تماشا کن…", // watchStatus
    yourTurn: "نوبت توست! نیلوفرها را به ترتیب لمس کن", // yourTurn
    turnBanner: "نوبت توست!", // yourTurnBanner
    startHint: "قورباغه روی نیلوفرِ درخشانِ شروع نشسته؛ نخستین پرش‌اش را لمس کن", // startHint
    fail: "این دور سخت بود؛ دوباره تمرین می‌کنیم" // wrongTitle — بی‌آسیب طبق قاعده مرکز
  };
  function levelUpMsg(nextJumps) {
    return "آفرین! مسیر بعدی: " + faNum(nextJumps) + " پرش"; // levelUp
  }

  /* آیکن‌های وضعیت — هم‌ارز inline lucide (بدون وابستگی) */
  var ICONS = {
    brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4.7a2.9 2.9 0 0 0-5.7-.7A3.4 3.4 0 0 0 4 10.6a3.2 3.2 0 0 0-.5 5.7A2.9 2.9 0 0 0 9 18.4"/><path d="M12 4.7a2.9 2.9 0 0 1 5.7-.7A3.4 3.4 0 0 1 20 10.6a3.2 3.2 0 0 1 .5 5.7A2.9 2.9 0 0 1 15 18.4"/><path d="M12 4.7v13.7"/><path d="M9.3 8.7h.01"/><path d="M14.7 8.7h.01"/><path d="M9.3 12.4h.01"/><path d="M14.7 12.4h.01"/><path d="M11 15.6h.01"/><path d="M13 15.6h.01"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    click: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 9 5 12 1.8-5.2L21 14Z"/><path d="M7.2 2.2 8 5.1"/><path d="m5.1 8-2.9-.8"/><path d="M14 4.1 12 6"/><path d="m6 12-1.9 2"/></svg>',
    popper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5.9 11.4 2.3 21.7l10.3-3.6Z"/><path d="M12.6 8.6c.7-1.9 2.3-3.4 4.2-4.1"/><path d="M9 5.2 8.2 3"/><path d="M14.9 12.1l2.2.7"/><path d="M18.4 6.6 20 5.4"/><path d="M7.6 9.1C8.2 6.7 9.7 4.8 11.6 3.6"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>'
  };

  /* وضعیت‌ها — لحن هر فاز عین منبع: watching کهربایی، playing/success سبز، fail سرخابی */
  var STATUS = {
    idle: { icon: "brain", tone: "is-idle" },
    watching: { icon: "eye", tone: "is-watching" },
    playing: { icon: "click", tone: "is-playing" },
    success: { icon: "popper", tone: "is-playing" },
    fail: { icon: "cross", tone: "is-fail" }
  };

  var els = {
    board: document.getElementById("fg-svg"),
    canvas: document.getElementById("fg-canvas"),
    phaseBadge: document.getElementById("fg-phase"),
    phaseIcon: document.getElementById("fg-phase-icon"),
    phaseText: document.getElementById("fg-phase-text"),
    levelBadge: document.getElementById("fg-level"),
    scoreBadge: document.getElementById("fg-score"),
    banner: document.getElementById("fg-banner"),
    bannerText: document.getElementById("fg-banner-text"),
    pop: document.getElementById("fg-pop"),
    popText: document.getElementById("fg-pop-text"),
    dots: document.getElementById("fg-dots"),
    hint: document.getElementById("fg-hint"),
    bar: document.getElementById("fg-bar"),
    barFill: document.getElementById("fg-bar-fill"),
    openScreen: document.getElementById("fg-open"),
    startBtn: document.getElementById("fg-start"),
    finishScreen: document.getElementById("fg-finish"),
    finishMsg: document.getElementById("fg-finish-msg"),
    againBtn: document.getElementById("fg-again"),
    stopBtn: document.getElementById("fg-stop")
  };

  var session = {
    level: 1,
    score: 0,
    roundsDone: 0,
    wrongTaps: 0,
    phase: "idle",
    message: MSG.idle,
    pads: [],
    sequence: [],
    expectIndex: 1,
    demoStep: 0,
    startTime: 0,
    timers: [],
    padNodes: {},
    /* موج ۱.۲۷.۱۷۰ — زمینه دمو برای وقفه تب مخفی (الگوی ترمز): همان مرحله، همان نیلوفرها،
       همان توالی از نو در بازگشت — کودک دموی نیمه‌دیده را کامل می‌بیند */
    demoCtx: null,
    interruptedDemo: false
  };
  var sceneRef = null;
  var padRadius = 40;
  var progress = { total: 0, start: 0, raf: 0 };
  var bannerTimer = 0;
  var popTimer = 0;

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
    window.clearTimeout(bannerTimer);
    window.clearTimeout(popTimer);
    cancelAnimationFrame(progress.raf);
    progress.total = 0;
    els.bar.hidden = true;
    els.pop.hidden = true;
    els.banner.hidden = true;
    els.banner.classList.remove("is-out");
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  /* موج ۱.۲۷.۱۷۰ — وقفه واقعی تب مخفی در دمو (حکم مهم تیم ممیزی، الگوی ترمز موج ۱۶۹):
     زنجیره later() دمو را بی‌ثبت می‌لغو می‌کند و در بازگشت، همان مرحله با همان نیلوفرها
     و همان توالی از نو چیده می‌شود — کودک دیگر دمو را گم نمی‌کند و بی‌آمده خطا نمی‌زند.
     فاز playing در تب مخفی نیازی به لغو ندارد (پاسخ خودپایه و زمان‌سنج رندر است). */
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      if (session.phase === "watching" && session.demoCtx) {
        clearTimers();
        session.interruptedDemo = true;
      }
      return;
    }
    if (session.interruptedDemo && session.demoCtx) {
      runDemo(session.level, session.demoCtx.params, session.demoCtx.pads, session.demoCtx.seq);
    }
  });

  function padById(pads, id) {
    for (var i = 0; i < pads.length; i++) {
      if (pads[i].id === id) { return pads[i]; }
    }
    return pads[0];
  }

  /* امتیاز دور موفق — عین calculateScore از useFrogEngine.ts */
  function calculateScore(level, elapsedMs) {
    var base = 100;
    var levelBonus = level * 20;
    var timeBonus = elapsedMs < 5000 ? 50 : elapsedMs < 10000 ? 25 : 0;
    return base + levelBonus + timeBonus;
  }

  function setMessage(text) {
    session.message = text;
    els.phaseText.textContent = text;
  }

  function setPhase(phase) {
    session.phase = phase;
    var st = STATUS[phase];
    els.phaseBadge.className = "fg-pill " + st.tone;
    els.phaseIcon.innerHTML = ICONS[st.icon];
    els.phaseText.textContent = session.message;
    els.scoreBadge.hidden = phase === "idle";
    syncPadEnabled();
    renderDots();
  }

  function syncPadEnabled() {
    for (var id in session.padNodes) {
      if (Object.prototype.hasOwnProperty.call(session.padNodes, id)) {
        session.padNodes[id].disabled = session.phase !== "playing";
      }
    }
  }

  /* ── نیلوفرهای تعاملی — همان دکمه‌های نامرئی روی تخته منبع (padsInOrder)،
        با شناسه QA پایدار: تخته #fg-svg و دکمه‌های .fg-pad ── */
  function buildPads(pads) {
    for (var key in session.padNodes) {
      if (Object.prototype.hasOwnProperty.call(session.padNodes, key)) {
        session.padNodes[key].remove();
      }
    }
    session.padNodes = {};
    session.pads = pads;
    var ordered = pads.slice().sort(function (a, b) { return a.py - b.py || a.px - b.px; });
    for (var i = 0; i < ordered.length; i++) {
      var pad = ordered[i];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fg-pad";
      btn.setAttribute("data-pad", String(pad.id));
      btn.setAttribute("aria-label", "نیلوفر " + faNum(i + 1)); // padLabel
      btn.style.left = pad.px + "%";
      btn.style.top = pad.py + "%";
      btn.addEventListener("click", function (event) {
        var padId = Number(event.currentTarget.getAttribute("data-pad"));
        onPadTap(padId);
      });
      sizePad(btn);
      btn.disabled = session.phase !== "playing";
      els.board.appendChild(btn);
      session.padNodes[pad.id] = btn;
    }
  }

  function sizePad(btn) {
    btn.style.width = padRadius * 2 + "px";
    btn.style.height = padRadius * 2 * SceneLib.PAD_TILT + "px";
  }

  function resizePads() {
    for (var id in session.padNodes) {
      if (Object.prototype.hasOwnProperty.call(session.padNodes, id)) {
        sizePad(session.padNodes[id]);
      }
    }
  }

  /* ── نقطه‌های مسیر دمو — JumpDots منبع: پرِ تماشا کهربایی، پرِ بازی سبز ── */
  function renderDots() {
    var total = Math.max(0, session.sequence.length - 1);
    var phase = session.phase;
    var show = total > 0 && (phase === "watching" || phase === "playing" || phase === "success");
    els.dots.hidden = !show;
    els.hint.hidden = !show;
    if (!show) { return; }
    var done = phase === "watching" ? session.demoStep : phase === "success" ? total : Math.max(0, session.expectIndex - 1);
    els.dots.className = "fg-dots " + (phase === "watching" ? "is-watch" : "is-play");
    var html = "";
    for (var i = 0; i < total; i++) {
      html += '<span class="fg-dot' + (i < done ? " is-done" : "") + '"></span>';
    }
    els.dots.innerHTML = html;
    if (phase === "watching") {
      els.hint.textContent = faNum(total) + " پرش برای به خاطر سپردن"; // jumpsToWatch
    } else if (phase === "playing" && done === 0) {
      els.hint.textContent = MSG.startHint;
    } else {
      els.hint.textContent = faNum(done) + " از " + faNum(total) + " پرش"; // jumpProgress
    }
  }

  /* ── بنرهای مرحله و نوبت — قاب سفید مرحله / سبز نوبت، با کلید‌فریم CSS به‌جای framer-motion ── */
  function showBanner(text, isLevel) {
    window.clearTimeout(bannerTimer);
    els.bannerText.textContent = text;
    els.banner.className = "fg-banner-layer " + (isLevel ? "is-level" : "is-turn");
    els.banner.hidden = false;
    els.bannerText.style.animation = "none";
    void els.bannerText.offsetWidth;
    els.bannerText.style.animation = "";
  }

  function hideBanner() {
    if (els.banner.hidden) { return; }
    els.banner.classList.add("is-out");
    bannerTimer = window.setTimeout(function () {
      els.banner.hidden = true;
      els.banner.classList.remove("is-out");
    }, 320);
  }

  /* ── پاپ‌آپ امتیاز دور — +N بالارونده منبع ── */
  function showPop(points) {
    window.clearTimeout(popTimer);
    els.popText.textContent = "+" + faNum(points);
    els.pop.hidden = false;
    els.popText.style.animation = "none";
    void els.popText.offsetWidth;
    els.popText.style.animation = "";
    popTimer = window.setTimeout(function () {
      els.pop.hidden = true;
    }, 1250);
  }

  /* ── نوار پیشرفت دمو — همان rAF تیک منبع ── */
  function startProgress(totalMs) {
    cancelAnimationFrame(progress.raf);
    progress.total = totalMs;
    progress.start = Date.now();
    els.bar.hidden = !(totalMs > 0);
    if (!(totalMs > 0)) {
      els.barFill.style.width = "0%";
      return;
    }
    var tick = function () {
      var elapsed = Date.now() - progress.start;
      var clamped = Math.min(elapsed, progress.total);
      els.barFill.style.width = (Math.max(0, 1 - clamped / progress.total) * 100) + "%";
      if (elapsed < progress.total) { progress.raf = requestAnimationFrame(tick); }
    };
    progress.raf = requestAnimationFrame(tick);
  }

  /* ── آغاز دور عین startRound منبع: INTRO ۱۵۰۰، شروع‌نشانه ۵۰۰، مکث بین پرش‌ها از نردبان
     jumpDelay (۱۲۰۰×۰٫۹۴^(ل−۱) کف ۵۰۰ — موج ۱۷۰: نردبان سرعتِ مرده سورس وصل شد؛ پین‌های
     levelParams عیناً پابرجا)، OUTRO ۳۰۰ ── */
  var INTRO = 1500;
  var START_CUE = 500;
  var OUTRO = 300;

  function startRound(lvl) {
    var params = levelParams(lvl);
    var pads = pickPads(params.padCount);
    var padIds = pads.map(function (p) { return p.id; });
    var seq = generateSequence(padIds, params.jumpCount);
    runDemo(lvl, params, pads, seq);
  }

  /* توالی نمایش دمو — از startRound جداسازی شد تا وقفه تب مخفی همان دمو را از نو بچیند */
  function runDemo(lvl, params, pads, seq) {
    clearTimers();
    session.demoCtx = { params: params, pads: pads, seq: seq };
    session.interruptedDemo = false;

    session.level = lvl;
    session.sequence = seq;
    session.expectIndex = 1;
    session.demoStep = 0;
    setPhase("watching");
    showBanner("مرحله " + faNum(lvl), true); // level banner
    setMessage(MSG.getReady);
    els.levelBadge.textContent = "مرحله " + faNum(lvl);
    buildPads(pads);

    var scene = sceneRef;
    scene.setAmbientHops(false);
    scene.setPads(pads);
    scene.placeFrog(seq[0], true);

    // Per-jump durations based on distance
    var durations = [];
    for (var i = 0; i < seq.length - 1; i++) {
      durations.push(SceneLib.jumpDuration(padById(pads, seq[i]), padById(pads, seq[i + 1])));
    }
    var totalDemoTime = INTRO + START_CUE + durations.reduce(function (sum, d) { return sum + d + params.jumpDelay; }, 0) + OUTRO;
    startProgress(totalDemoTime);

    later(function () {
      hideBanner();
      setMessage(MSG.watchStatus);
      sceneRef.cue(seq[0]);
    }, INTRO);

    var at = INTRO + START_CUE;
    for (var j = 0; j < durations.length; j++) {
      (function (idx, dur) {
        later(function () {
          sceneRef.hopTo(seq[idx + 1], dur, true);
          session.demoStep = idx + 1;
          renderDots();
        }, at);
      })(j, durations[j]);
      at += durations[j] + params.jumpDelay;
    }

    // Demo done → player turn, with the frog back on the start pad
    later(function () {
      setPhase("playing");
      setMessage(MSG.yourTurn);
      showBanner(MSG.turnBanner, false);
      sceneRef.placeFrog(seq[0], true);
      sceneRef.cue(seq[0]);
      session.expectIndex = 1;
      session.startTime = Date.now();
      startProgress(0);
      later(hideBanner, 1100);
    }, at + OUTRO);
  }

  /* ── لمس نیلوفر عین handlePadClick منبع ── */
  function onPadTap(padId) {
    if (session.phase !== "playing") { return; }

    var expected = session.sequence[session.expectIndex];
    hideBanner();

    if (padId === expected) {
      // Correct! Jump to the pad with distance-based duration
      var from = padById(session.pads, session.sequence[session.expectIndex - 1]);
      sceneRef.hopTo(padId, SceneLib.jumpDuration(from, padById(session.pads, padId)));

      var nextIdx = session.expectIndex + 1;
      session.expectIndex = nextIdx;
      renderDots();

      if (nextIdx >= session.sequence.length) {
        // Round complete!
        handleSuccess();
      }
    } else {
      // Wrong!
      session.wrongTaps += 1;
      sceneRef.markWrong(padId);
      sceneRef.showHint(expected);
      handleFailure();
    }
  }

  /* ── موفقیت عین handleSuccess: امتیاز + پاپ‌آپ + پیشروی خودکار پس از ۲۲۰۰ms ── */
  function handleSuccess() {
    setPhase("success");
    var elapsed = Date.now() - session.startTime;
    var points = calculateScore(session.level, elapsed);
    showPop(points);
    session.score += points;
    session.roundsDone += 1;
    els.scoreBadge.textContent = "امتیاز: " + faNum(session.score);
    setMessage(levelUpMsg(levelParams(session.level + 1).jumpCount));
    renderDots();

    later(function () {
      if (session.level >= runCapOf()) {
        completeSession(true);
      } else {
        startRound(session.level + 1);
      }
    }, 2200);
  }

  /* ── خطا: پایان جلسه مرکز (قاعده بالینی)؛ متن بی‌آسیب ── */
  function handleFailure() {
    setPhase("fail");
    setMessage(MSG.fail);
    later(function () {
      completeSession(false);
    }, 1300);
  }

  function completeSession(passedAll) {
    clearTimers();
    session.phase = "idle";
    var runCap = runCapOf();
    /* موج ۱.۲۸.۱۸ — «تا مرحله» با آغاز سنی مطلق می‌شود: بالاترین پلهٔ تلاش‌شده،
       نه شمارِ موفقیت‌های همین نشست (کودکی که از پلهٔ ۷ آغاز کرد و در ۱۰ ایستاد،
       تا ۱۰ پیش رفته است، نه تا ۳). */
    var reached = Math.min(runCap, session.level);
    window.ArcadeBridge && window.ArcadeBridge.report(FrogMemoryCore.buildPayload({
      topLevel: reached,
      roundsDone: session.roundsDone,
      wrongTaps: session.wrongTaps,
      ageYears: CHILD_AGE
    }));
    els.finishMsg.textContent = passedAll
      ? "همه " + faNum(runCap) + " مرحله را رد کردی؛ حافظه‌ات شگفت‌انگیز است."
      : "تا مرحله " + faNum(Math.max(1, reached)) + " پیش رفتی؛ هر پرش تمرینی برای حافظه است.";
    els.finishScreen.hidden = false;
  }

  function resetAndBegin() {
    /* موج ۱.۲۸.۱۸ — آغاز سنی: کودک از پلهٔ هم‌سنِ خودش بالا می‌رود، نه همیشه از پلهٔ ۱ */
    var entry = entryLevelNum(CHILD_AGE);
    session.level = entry;
    session.score = 0;
    session.roundsDone = 0;
    session.wrongTaps = 0;
    session.sequence = [];
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    els.scoreBadge.textContent = "امتیاز: " + faNum(0);
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound(entry);
  }

  els.startBtn.addEventListener("click", resetAndBegin);
  els.againBtn.addEventListener("click", resetAndBegin);
  els.stopBtn.addEventListener("click", function () {
    clearTimers();
    session.phase = "idle";
    session.sequence = [];
    setMessage(MSG.idle);
    setPhase("idle");
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
    var idlePads = pickPads(5);
    sceneRef.setPads(idlePads);
    sceneRef.placeFrog(idlePads[0].id, true);
    sceneRef.setAmbientHops(true);
  });

  /* ── صحنه بوم + اندازه — عین mount منبع؛ روی صفحه آغاز قورباغه خودش می‌پرد ── */
  sceneRef = new SceneLib.FrogPondScene(els.canvas);
  var idlePads = pickPads(5);
  sceneRef.setPads(idlePads);
  sceneRef.placeFrog(idlePads[0].id);
  sceneRef.setAmbientHops(true);

  if (typeof ResizeObserver === "function") {
    var ro = new ResizeObserver(function (entries) {
      var rect = entries[0].contentRect;
      sceneRef.resize(rect.width, rect.height);
      padRadius = SceneLib.padRadiusFor(rect.width, rect.height);
      resizePads();
    });
    ro.observe(els.board);
  } else {
    var rect = els.board.getBoundingClientRect();
    sceneRef.resize(rect.width, rect.height);
    padRadius = SceneLib.padRadiusFor(rect.width, rect.height);
  }

  setMessage(MSG.idle);
  setPhase("idle");
  els.levelBadge.textContent = "مرحله " + faNum(1);
})();

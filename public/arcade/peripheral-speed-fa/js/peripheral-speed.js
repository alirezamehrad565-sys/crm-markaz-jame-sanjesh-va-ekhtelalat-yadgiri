(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* نگاه مرکز، نشانهٔ پیرامون — پورت وفادار بازی «تصمیم دوگانه» (Double Decision)
     از پروژهٔ FreeFocusGames (upstream-ref games/double-decision @ 4b413da؛ لایسنس AGPL-3.0؛
     اقتباس کد با مجوز صریح کارفرما و ارجاع کامل در docs/provenance/peripheral-speed-fa-source.md).
     ترجمهٔ وفادار منطق components/PeripheralSpeedGame.tsx + lib/double-decision-score.ts به
     vanilla JS: ماشین فاز intro→countdown→stimulus→mask(۱۲۰ms)→vehicle-answer→
     location-answer→feedback→results، نمایش تطبیقی (آغاز ۱۲۰۰؛ کاستن ۱۲۰/۴۰؛ افزودن ۲۲۰؛
     جبران ۱۸۰ هنگام بازشدن میدان؛ کران ۱۲۰..۲۲۰۰)، میدان سه‌سطحی عین منبع، امتیازگذاری
     درون‌رضفه‌ای (سقف ۳۷۵ برای هر آزمود) برای نمایش پایان‌بندی؛ بارنامهٔ پل arcade همان
     قرارداد منجمد پیشین می‌ماند. توجه: upstream «peripheral-speed-training» یک استابِ
     ریدایرکت است — بازی واقعی همان double-decision است که همراه آن آرشیو شده است. */

  var TRIALS_TOTAL = 20;
  var INITIAL_DISPLAY_MS = 1200;
  var MASK_DURATION_MS = 120;
  var COUNTDOWN_STEP_MS = 700;
  var FEEDBACK_DURATION_MS = 1100;
  var MIN_DISPLAY_MS = 120;
  var MAX_DISPLAY_MS = 2200;
  var MAX_TRIAL_POINTS = 375;
  var TRIAL_OPTIONS = [10, 20, 30];
  var SPEED_OPTIONS = [800, 1200, 1600];
  var FIELD_OPTIONS = [1, 2, 3];
  var FIELD_LEVELS = {
    1: { rx: 31, ry: 28, distractors: 0 },
    2: { rx: 39, ry: 36, distractors: 3 },
    3: { rx: 43, ry: 41, distractors: 7 }
  };
  var FIELD_MULTIPLIERS = { 1: 1, 2: 1.25, 3: 1.5 };
  var DISTRACTOR_SIGNS = ["P", "50", "→", "!", "STOP", "H", "↗"];
  var VEHICLE_PAIRS = {
    1: [["sedan", "truck"], ["taxi", "bus"]],
    2: [["sedan", "bus"], ["taxi", "truck"]],
    3: [["sedan", "taxi"], ["bus", "truck"]]
  };

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  function createTrial(fieldLevel) {
    var cfg = FIELD_LEVELS[fieldLevel];
    var targetPosition = Math.floor(Math.random() * 8);
    var pairs = VEHICLE_PAIRS[fieldLevel];
    var pair = pairs[Math.floor(Math.random() * pairs.length)];
    var options = [];
    var i;
    for (i = 0; i < 8; i++) {
      if (i !== targetPosition) { options.push(i); }
    }
    for (var j = options.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var tmp = options[j];
      options[j] = options[k];
      options[k] = tmp;
    }
    return {
      vehicle: pair[Math.floor(Math.random() * 2)],
      vehicleOptions: pair,
      targetPosition: targetPosition,
      distractors: options.slice(0, cfg.distractors),
      fieldLevel: fieldLevel
    };
  }

  /* امتیاز آزمود — ترجمهٔ وفادار calculateDoubleDecisionTrialPoints (double-decision-score.ts) */
  function calculateTrialPoints(correct, displayMs, fieldLevel) {
    if (!correct) { return 0; }
    var fieldMultiplier = FIELD_MULTIPLIERS[fieldLevel] || 1;
    var speedMultiplier = Math.min(2.5, Math.max(0.75, Math.sqrt(1200 / displayMs)));
    return Math.round(100 * fieldMultiplier * speedMultiplier);
  }

  /* امتیاز تصمیم پایان‌بندی — ترجمهٔ وفادار calculateDoubleDecisionScore */
  function calculateDecisionRating(pointsTotal, totalTrials) {
    if (!(totalTrials > 0)) { return 0; }
    return Math.round((pointsTotal / totalTrials / MAX_TRIAL_POINTS) * 1000);
  }

  function buildPayload(input) {
    var data = input || {};
    var trials = Math.min(50, Math.max(1, Math.round(data.trials || TRIALS_TOTAL)));
    var both = typeof data.bothCorrect === "number" && isFinite(data.bothCorrect) ? Math.max(0, Math.round(data.bothCorrect)) : 0;
    var vehicle = typeof data.vehicleCorrect === "number" && isFinite(data.vehicleCorrect) ? Math.max(0, Math.round(data.vehicleCorrect)) : 0;
    var location = typeof data.locationCorrect === "number" && isFinite(data.locationCorrect) ? Math.max(0, Math.round(data.locationCorrect)) : 0;
    var accuracy = Math.round((both * 100) / trials);
    return {
      schema_version: 1,
      game_slug: "peripheral-speed-fa",
      level_index: Math.min(3, Math.max(1, Math.round(data.fieldLevel || 1))),
      end_state: "completed",
      score_raw: accuracy,
      age_years: normalizeAge(data.ageYears),
      metrics: {
        ps_trials: trials,
        ps_both_correct: both,
        ps_vehicle_correct: vehicle,
        ps_location_correct: location,
        ps_field_level: Math.min(3, Math.max(1, Math.round(data.fieldLevel || 1))),
        ps_fastest_ms: Math.min(2200, Math.max(120, Math.round(data.fastestMs || INITIAL_DISPLAY_MS))),
        passed: accuracy >= 70 ? 1 : 0
      }
    };
  }

  var PeripheralSpeedCore = {
    TRIALS_TOTAL: TRIALS_TOTAL,
    INITIAL_DISPLAY_MS: INITIAL_DISPLAY_MS,
    MASK_DURATION_MS: MASK_DURATION_MS,
    COUNTDOWN_STEP_MS: COUNTDOWN_STEP_MS,
    FEEDBACK_DURATION_MS: FEEDBACK_DURATION_MS,
    MIN_DISPLAY_MS: MIN_DISPLAY_MS,
    MAX_DISPLAY_MS: MAX_DISPLAY_MS,
    FIELD_LEVELS: FIELD_LEVELS,
    FIELD_MULTIPLIERS: FIELD_MULTIPLIERS,
    DISTRACTOR_SIGNS: DISTRACTOR_SIGNS,
    VEHICLE_PAIRS: VEHICLE_PAIRS,
    TRIAL_OPTIONS: TRIAL_OPTIONS,
    SPEED_OPTIONS: SPEED_OPTIONS,
    FIELD_OPTIONS: FIELD_OPTIONS,
    faNum: faNum,
    normalizeAge: normalizeAge,
    createTrial: createTrial,
    calculateTrialPoints: calculateTrialPoints,
    calculateDecisionRating: calculateDecisionRating,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PeripheralSpeedCore;
  }

  if (typeof window !== "undefined") {
    window.PeripheralSpeedCore = PeripheralSpeedCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ---------------- رابط کاربری (زیر پنجرهٔ محافظ) ---------------- */

  var AGE_KEY = "peripheral-speed-fa-age";
  var BEST_RATING_KEY = "peripheral-speed-fa-best-rating";
  var BEST_ACCURACY_KEY = "peripheral-speed-fa-best-accuracy";
  var SVG_NS = "http://www.w3.org/2000/svg";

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

  function readBestNumber(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null || raw === "") { return null; }
      var value = Number(raw);
      return isFinite(value) ? value : null;
    } catch (e) {
      return null;
    }
  }

  function writeBestNumber(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (e) {
      return;
    }
  }

  /* نمادهای لوساید (lucide — ISC License) با مسیرهای عین منبع در viewBox ۲۴؛
     BusFront/CarFront/CarTaxiFront/Truck برای وسیله‌ها + LocateFixed/Gauge/Play/
     RotateCcw/Settings2/Check/X برای مراحل — بدون کتابخانهٔ اجرایی. */
  var ICON_PATHS = {
    sedan: "<path d='m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8'/><path d='M7 14h.01'/><path d='M17 14h.01'/><rect width='18' height='8' x='3' y='10' rx='2'/><path d='M5 18v2'/><path d='M19 18v2'/>",
    taxi: "<path d='M10 2h4'/><path d='m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8'/><path d='M7 14h.01'/><path d='M17 14h.01'/><rect width='18' height='8' x='3' y='10' rx='2'/><path d='M5 18v2'/><path d='M19 18v2'/>",
    bus: "<path d='M4 6 2 7'/><path d='M10 6h4'/><path d='m22 7-2-1'/><rect width='16' height='16' x='4' y='3' rx='2'/><path d='M4 11h16'/><path d='M8 15h.01'/><path d='M16 15h.01'/><path d='M6 19v2'/><path d='M18 21v-2'/>",
    truck: "<path d='M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2'/><path d='M15 18H9'/><path d='M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14'/><circle cx='17' cy='18' r='2'/><circle cx='7' cy='18' r='2'/>",
    locate: "<line x1='2' x2='5' y1='12' y2='12'/><line x1='19' x2='22' y1='12' y2='12'/><line x1='12' x2='12' y1='2' y2='5'/><line x1='12' x2='12' y1='19' y2='22'/><circle cx='12' cy='12' r='7'/><circle cx='12' cy='12' r='3'/>",
    gauge: "<path d='m12 14 4-4'/><path d='M3.34 19a10 10 0 1 1 17.32 0'/>",
    play: "<polygon points='6 3 20 12 6 21 6 3'/>",
    replay: "<path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'/><path d='M3 3v5h5'/>",
    check: "<path d='M20 6 9 17l-5-5'/>",
    close: "<path d='M18 6 6 18'/><path d='m6 6 12 12'/>"
  };

  var VEHICLE_NAMES = { sedan: "سدان", taxi: "تاکسی", bus: "اتوبوس", truck: "کامیون" };

  var PHASE_LABELS = {
    intro: "آماده",
    countdown: "شمارش معکوس",
    stimulus: "نمایش",
    mask: "پوشش",
    "vehicle-answer": "کدام وسیله؟",
    "location-answer": "پلاک کجا بود؟",
    feedback: "بازخورد",
    paused: "مکث",
    results: "پایان"
  };

  function iconNode(kind, strokeWidth) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth || 2));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.innerHTML = ICON_PATHS[kind] || "";
    return svg;
  }

  var els = {
    field: document.getElementById("ps-field"),
    countdown: document.getElementById("ps-countdown"),
    countdownNum: document.getElementById("ps-countdown-num"),
    stimulus: document.getElementById("ps-stimulus"),
    stimulusContent: document.getElementById("ps-stimulus-content"),
    center: document.getElementById("ps-center"),
    fixation: document.getElementById("ps-fixation"),
    mask: document.getElementById("ps-mask"),
    vehicleAnswer: document.getElementById("ps-vehicle-answer"),
    locationAnswer: document.getElementById("ps-location-answer"),
    locationContent: document.getElementById("ps-location-content"),
    locate: document.getElementById("ps-locate"),
    locPill: document.getElementById("ps-loc-pill"),
    feedback: document.getElementById("ps-feedback"),
    phaseBadge: document.getElementById("ps-phase"),
    trialBadge: document.getElementById("ps-trial"),
    openScreen: document.getElementById("ps-open"),
    startBtn: document.getElementById("ps-start"),
    finishScreen: document.getElementById("ps-finish"),
    finishMsg: document.getElementById("ps-finish-msg"),
    rating: document.getElementById("ps-rating"),
    resAccuracy: document.getElementById("ps-res-accuracy"),
    resField: document.getElementById("ps-res-field"),
    resFastest: document.getElementById("ps-res-fastest"),
    againBtn: document.getElementById("ps-again"),
    stopBtn: document.getElementById("ps-stop"),
    best: document.getElementById("ps-best"),
    settingsBtn: document.getElementById("ps-settings-btn"),
    settings: document.getElementById("ps-settings"),
    settingsClose: document.getElementById("ps-settings-close")
  };

  var session = {
    phase: "intro",
    trialIndex: 0,
    trial: null,
    displayMs: INITIAL_DISPLAY_MS,
    fieldLevel: 1,
    successStreak: 0,
    correctCount: 0,
    pointsTotal: 0,
    vehicleCorrect: 0,
    locationCorrect: 0,
    maxFieldReached: 1,
    fastestDisplayMs: INITIAL_DISPLAY_MS,
    fastestMs: null,
    countdown: 3,
    totalTrials: TRIALS_TOTAL,
    settings: { totalTrials: 20, startingDisplayMs: INITIAL_DISPLAY_MS, startingFieldLevel: 1 },
    timers: []
  };

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  function setPhase(phase) {
    session.phase = phase;
    els.phaseBadge.textContent = PHASE_LABELS[phase] || PHASE_LABELS.intro;
    els.countdown.hidden = phase !== "countdown";
    els.stimulus.hidden = phase !== "stimulus";
    els.mask.hidden = phase !== "mask";
    els.vehicleAnswer.hidden = phase !== "vehicle-answer";
    els.locationAnswer.hidden = phase !== "location-answer";
    els.feedback.hidden = phase !== "feedback";
    if (phase !== "stimulus") {
      els.center.hidden = true;
      els.fixation.hidden = true;
    }
  }

  function completedRounds() {
    return session.trialIndex + (session.phase === "results" ? 1 : 0);
  }

  function currentAccuracy() {
    return Math.round((session.correctCount / Math.max(1, completedRounds())) * 100);
  }

  function visibleRound() {
    if (session.phase === "intro") { return 0; }
    if (session.phase === "results") { return session.totalTrials; }
    return Math.min(session.trialIndex + 1, session.totalTrials);
  }

  function updateHud() {
    els.trialBadge.textContent = faNum(visibleRound()) + "/" + faNum(session.totalTrials) + " · " + faNum(currentAccuracy()) + "٪";
  }

  function updateBestLine() {
    var rating = readBestNumber(BEST_RATING_KEY);
    var accuracy = readBestNumber(BEST_ACCURACY_KEY);
    if (rating === null && accuracy === null) {
      els.best.hidden = true;
      return;
    }
    var parts = [];
    if (rating !== null) { parts.push("بهترین امتیاز تصمیم: " + faNum(rating)); }
    if (accuracy !== null) { parts.push("بهترین دقت: " + faNum(accuracy) + "٪"); }
    els.best.textContent = parts.join(" — ");
    els.best.hidden = false;
  }

  /* پس‌زمینهٔ جادهٔ شهر — ترجمهٔ وفادار CityRoadBackground (CSS/SVG خالص به‌جای tailwind) */
  var ROAD_MAIN_A = "M-20 330 C115 255 230 345 345 245 S560 155 790 225";
  var ROAD_MAIN_B = "M120 -20 C145 110 265 135 360 185 S505 315 548 460";
  var ROAD_TOP = "M-10 102 C190 65 340 105 610 22";

  function buildBackground(host, fieldLevel) {
    var bg = document.createElement("div");
    bg.className = "ps-bg";
    var base = document.createElement("div");
    base.className = "ps-bg-base";
    var strip = document.createElement("div");
    strip.className = "ps-bg-strip";
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 760 440");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var inner =
      "<path d='" + ROAD_MAIN_A + "' fill='none' stroke='white' stroke-width='44' stroke-linecap='round'/>" +
      "<path d='" + ROAD_MAIN_A + "' fill='none' stroke='#94a3a3' stroke-width='3' stroke-dasharray='13 13'/>" +
      "<path d='" + ROAD_MAIN_B + "' fill='none' stroke='white' stroke-width='38' stroke-linecap='round'/>" +
      "<path d='" + ROAD_MAIN_B + "' fill='none' stroke='#94a3a3' stroke-width='3' stroke-dasharray='13 13'/>";
    if (fieldLevel >= 2) {
      inner +=
        "<path d='" + ROAD_TOP + "' fill='none' stroke='white' stroke-width='30'/>" +
        "<path d='" + ROAD_TOP + "' fill='none' stroke='#94a3a3' stroke-width='3' stroke-dasharray='11 11'/>";
    }
    svg.innerHTML = inner;
    var grid = document.createElement("div");
    grid.className = "ps-bg-grid";
    bg.appendChild(base);
    bg.appendChild(strip);
    bg.appendChild(svg);
    bg.appendChild(grid);
    host.appendChild(bg);
  }

  /* پلاک «مسیر ۶۶» — ترجمهٔ وفادار RouteTarget (اندازهٔ فشرده در میدان ۳) */
  function routeTargetNode() {
    var glow = document.createElement("div");
    glow.className = "ps-target-glow";
    var card = document.createElement("div");
    card.className = "ps-route-target";
    var name = document.createElement("span");
    name.className = "ps-route-name";
    name.textContent = "ROUTE";
    var num = document.createElement("span");
    num.className = "ps-route-num";
    num.textContent = "66";
    card.appendChild(name);
    card.appendChild(num);
    glow.appendChild(card);
    return glow;
  }

  /* مزاحم‌ها — ترجمهٔ وفادار DistractorSign: نشانهٔ هر جایگاه از DISTRACTOR_SIGNS
     با شکل چرخشی بر پایهٔ باقیماندهٔ جایگاه (دایرهٔ قرمز / مربع آبی / لوزی کهربایی) */
  function distractorNode(index) {
    var box = document.createElement("div");
    box.className = "ps-distractor";
    box.setAttribute("data-shape", String(index % 3));
    var label = document.createElement("span");
    label.textContent = DISTRACTOR_SIGNS[index % DISTRACTOR_SIGNS.length];
    box.appendChild(label);
    return box;
  }

  function makeSlot(position) {
    var slot = document.createElement("div");
    slot.className = "ps-slot";
    slot.dataset.pos = String(position);
    var angle = (position * Math.PI) / 4 - Math.PI / 2;
    slot.style.setProperty("--sx", String(Math.cos(angle).toFixed(4)));
    slot.style.setProperty("--sy", String(Math.sin(angle).toFixed(4)));
    return slot;
  }

  function buildStimulusScene() {
    var trial = session.trial;
    var cfg = FIELD_LEVELS[trial.fieldLevel];
    var content = els.stimulusContent;
    content.innerHTML = "";
    content.style.setProperty("--ps-rx", String(cfg.rx));
    content.style.setProperty("--ps-ry", String(cfg.ry));
    els.field.setAttribute("data-field", String(trial.fieldLevel));
    buildBackground(content, trial.fieldLevel);
    var i;
    for (i = 0; i < 8; i++) {
      var slot = makeSlot(i);
      var isTarget = i === trial.targetPosition;
      var isDistractor = trial.distractors.indexOf(i) !== -1;
      if (isTarget) {
        slot.setAttribute("data-target", "1");
        slot.appendChild(routeTargetNode());
      } else if (isDistractor) {
        slot.appendChild(distractorNode(i));
      }
      content.appendChild(slot);
    }
    els.center.innerHTML = "";
    var icon = iconNode(trial.vehicle, 1.8);
    icon.setAttribute("data-vehicle", trial.vehicle);
    els.center.appendChild(icon);
    els.center.hidden = false;
    els.fixation.hidden = false;
  }

  function buildVehicleAnswerScene() {
    els.vehicleAnswer.innerHTML = "";
    var ask = document.createElement("h3");
    ask.className = "ps-ask";
    ask.textContent = "وسیلهٔ وسط چه بود؟";
    var grid = document.createElement("div");
    grid.className = "ps-vehicle-grid";
    var options = session.trial.vehicleOptions;
    for (var i = 0; i < options.length; i++) {
      (function (kind) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ps-vehicle-btn";
        btn.setAttribute("data-vehicle", kind);
        btn.appendChild(iconNode(kind, 1.5));
        var name = document.createElement("span");
        name.textContent = VEHICLE_NAMES[kind];
        btn.appendChild(name);
        btn.addEventListener("click", function () { chooseVehicle(kind); });
        grid.appendChild(btn);
      })(options[i]);
    }
    els.vehicleAnswer.appendChild(ask);
    els.vehicleAnswer.appendChild(grid);
  }

  function buildLocationScene() {
    var trial = session.trial;
    var cfg = FIELD_LEVELS[trial.fieldLevel];
    var content = els.locationContent;
    content.innerHTML = "";
    content.style.setProperty("--ps-rx", String(cfg.rx));
    content.style.setProperty("--ps-ry", String(cfg.ry));
    els.field.setAttribute("data-field", String(trial.fieldLevel));
    buildBackground(content, trial.fieldLevel);
    for (var i = 0; i < 8; i++) {
      (function (pos) {
        var slot = makeSlot(pos);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ps-pos-btn";
        btn.setAttribute("data-pos", String(pos));
        btn.setAttribute("aria-label", "بخشِ شمارهٔ " + faNum(pos + 1));
        btn.textContent = faNum(pos + 1);
        btn.addEventListener("click", function () { chooseLocation(pos); });
        slot.appendChild(btn);
        content.appendChild(slot);
      })(i);
    }
    els.locate.hidden = false;
    els.locPill.hidden = false;
  }

  function buildFeedbackScene(vehicleCorrect, locationCorrect) {
    var good = vehicleCorrect && locationCorrect === true;
    els.feedback.setAttribute("data-good", good ? "1" : "0");
    els.feedback.innerHTML = "";
    var iconWrap = document.createElement("div");
    iconWrap.className = "ps-feedback-icon";
    iconWrap.appendChild(iconNode(good ? "check" : "close", 2));
    var title = document.createElement("h3");
    title.className = "ps-feedback-title";
    title.textContent = good
      ? "هر دو پاسخ درست بود!"
      : (!vehicleCorrect ? "وسیلهٔ وسط اشتباه بود" : "جای پلاک اشتباه بود");
    els.feedback.appendChild(iconWrap);
    els.feedback.appendChild(title);
    if (!good) {
      var reveal = document.createElement("p");
      reveal.className = "ps-feedback-reveal";
      reveal.textContent = "وسط " + VEHICLE_NAMES[session.trial.vehicle] + " بود؛ پلاک در بخشِ شمارهٔ " + faNum(session.trial.targetPosition + 1) + " بود.";
      els.feedback.appendChild(reveal);
    }
  }

  function startStimulus(nextIndex, nextFieldLevel) {
    session.trial = createTrial(nextFieldLevel);
    session.trialIndex = nextIndex;
    buildStimulusScene();
    setPhase("stimulus");
    updateHud();
    later(function () {
      if (session.phase !== "stimulus") { return; }
      setPhase("mask");
      later(function () {
        if (session.phase !== "mask") { return; }
        buildVehicleAnswerScene();
        setPhase("vehicle-answer");
        updateHud();
      }, MASK_DURATION_MS);
    }, session.displayMs);
  }

  function chooseVehicle(vehicle) {
    if (session.phase !== "vehicle-answer") { return; }
    if (vehicle === session.trial.vehicle) {
      session.vehicleCorrect += 1;
      buildLocationScene();
      setPhase("location-answer");
      updateHud();
    } else {
      finishTrial(false, null, null);
    }
  }

  function chooseLocation(position) {
    if (session.phase !== "location-answer") { return; }
    finishTrial(true, position === session.trial.targetPosition, position);
  }

  /* پایان آزمود — ترجمهٔ خط‌به‌خط finishTrial منبع: کوتاه‌شدن نمایش با موفقیت
     (−۱۲۰ بالای ۵۰۰ms وگرنه −۴۰؛ کف ۱۲۰)، بلندشدن با خطا (+۲۲۰؛ سقف ۲۲۰۰)،
     بازشدن میدان با سه موفقیت کامل پیاپی همراه جبران +۱۸۰ میلی‌ثانیه. */
  function finishTrial(vehicleCorrect, locationCorrect, selectedPosition) {
    var fullyCorrect = vehicleCorrect && locationCorrect === true;
    var nextCorrectCount = session.correctCount + (fullyCorrect ? 1 : 0);
    var nextStreak = fullyCorrect ? session.successStreak + 1 : 0;
    var shouldExpandField = nextStreak >= 3 && session.fieldLevel < 3;
    var nextFieldLevel = shouldExpandField ? session.fieldLevel + 1 : session.fieldLevel;
    var trialPoints = calculateTrialPoints(fullyCorrect, session.displayMs, session.trial.fieldLevel);
    var nextPointsTotal = session.pointsTotal + trialPoints;
    var nextMaxFieldReached = Math.max(session.maxFieldReached, session.trial.fieldLevel);
    var nextFastestDisplayMs = fullyCorrect
      ? Math.min(session.fastestDisplayMs, session.displayMs)
      : session.fastestDisplayMs;
    if (fullyCorrect) {
      session.fastestMs = session.fastestMs === null
        ? session.displayMs
        : Math.min(session.fastestMs, session.displayMs);
    }
    var nextDisplayMs = fullyCorrect
      ? Math.max(MIN_DISPLAY_MS, session.displayMs - (session.displayMs > 500 ? 120 : 40))
      : Math.min(MAX_DISPLAY_MS, session.displayMs + 220);

    buildFeedbackScene(vehicleCorrect, locationCorrect);
    session.correctCount = nextCorrectCount;
    session.pointsTotal = nextPointsTotal;
    session.maxFieldReached = nextMaxFieldReached;
    session.fastestDisplayMs = nextFastestDisplayMs;
    session.successStreak = shouldExpandField ? 0 : nextStreak;
    session.fieldLevel = nextFieldLevel;
    session.displayMs = shouldExpandField
      ? Math.min(MAX_DISPLAY_MS, nextDisplayMs + 180)
      : nextDisplayMs;
    if (locationCorrect === true) { session.locationCorrect += 1; }
    setPhase("feedback");
    updateHud();

    later(function () {
      if (session.phase !== "feedback") { return; }
      if (session.trialIndex + 1 >= session.totalTrials) {
        completeSession();
      } else {
        startStimulus(session.trialIndex + 1, session.fieldLevel);
      }
    }, FEEDBACK_DURATION_MS);
  }

  function completeSession() {
    var accuracy = Math.round((session.correctCount / session.totalTrials) * 100);
    var rating = calculateDecisionRating(session.pointsTotal, session.totalTrials);
    var bestRating = readBestNumber(BEST_RATING_KEY);
    var bestAccuracy = readBestNumber(BEST_ACCURACY_KEY);
    writeBestNumber(BEST_RATING_KEY, Math.max(bestRating === null ? 0 : bestRating, rating));
    writeBestNumber(BEST_ACCURACY_KEY, Math.max(bestAccuracy === null ? 0 : bestAccuracy, accuracy));

    window.ArcadeBridge && window.ArcadeBridge.report(PeripheralSpeedCore.buildPayload({
      trials: session.totalTrials,
      bothCorrect: session.correctCount,
      vehicleCorrect: session.vehicleCorrect,
      locationCorrect: session.locationCorrect,
      fieldLevel: session.fieldLevel,
      fastestMs: session.fastestMs === null ? INITIAL_DISPLAY_MS : session.fastestMs,
      ageYears: CHILD_AGE
    }));

    els.rating.textContent = faNum(rating);
    els.finishMsg.textContent = "در " + faNum(session.correctCount) + " آزمود از " + faNum(session.totalTrials) + "، هر دو پاسخ را درست دادی.";
    els.resAccuracy.textContent = faNum(accuracy) + "٪";
    els.resField.textContent = faNum(session.maxFieldReached);
    els.resFastest.textContent = faNum(session.fastestDisplayMs) + " میلی‌ثانیه";
    setPhase("results");
    updateHud();
    els.finishScreen.hidden = false;
    updateBestLine();
  }

  function resetRun() {
    clearTimers();
    session.displayMs = session.settings.startingDisplayMs;
    session.fieldLevel = session.settings.startingFieldLevel;
    session.totalTrials = session.settings.totalTrials;
    session.successStreak = 0;
    session.correctCount = 0;
    session.pointsTotal = 0;
    session.vehicleCorrect = 0;
    session.locationCorrect = 0;
    session.maxFieldReached = session.settings.startingFieldLevel;
    session.fastestDisplayMs = session.settings.startingDisplayMs;
    session.fastestMs = null;
    session.trialIndex = 0;
    session.countdown = 3;
  }

  function startGame() {
    resetRun();
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    closeSettings();
    els.field.hidden = false; /* موج ۱۶۲: میدان بلافاصله پس از شروع دیده شود */
    window.ArcadeBridge && window.ArcadeBridge.begin();
    setPhase("countdown");
    updateHud();
    tickCountdown();
  }

  function tickCountdown() {
    if (session.phase !== "countdown") { return; }
    if (session.countdown === 0) {
      startStimulus(0, session.fieldLevel);
      return;
    }
    els.countdownNum.textContent = faNum(session.countdown);
    later(function () {
      if (session.phase !== "countdown") { return; }
      session.countdown -= 1;
      tickCountdown();
    }, COUNTDOWN_STEP_MS);
  }

  /* موج ۱.۲۷.۱۷۴ — پنهان‌شدن برگه، آزمود جاری را بی‌ثبت رها می‌کند (الگوی ترمز ۱۶۹):
     نمایش/پوشش که در پس‌زمینه می‌دوند و کودک محرک را نمی‌بیند هرگز جریمه +۲۲۰ نمی‌گیرند؛
     هنگام بازگشت همان شمارهٔ آزمود با محرک تازه از نو اجرا می‌شود */
  var resumePlan = null;

  function onVisibilityChange() {
    if (document.hidden) {
      if (session.phase === "countdown") {
        clearTimers();
        resumePlan = { kind: "countdown" };
        setPhase("paused");
      } else if (session.phase === "stimulus" || session.phase === "mask") {
        clearTimers();
        resumePlan = { kind: "trial", index: session.trialIndex, fieldLevel: session.fieldLevel };
        setPhase("paused");
      } else if (session.phase === "feedback") {
        clearTimers();
        resumePlan = { kind: "advance" };
        setPhase("paused");
      }
      return;
    }
    if (!resumePlan) { return; }
    var plan = resumePlan;
    resumePlan = null;
    if (plan.kind === "countdown") {
      setPhase("countdown");
      session.countdown = 3;
      tickCountdown();
    } else if (plan.kind === "trial") {
      startStimulus(plan.index, plan.fieldLevel);
    } else {
      setPhase("feedback");
      updateHud();
      later(function () {
        if (session.phase !== "feedback") { return; }
        if (session.trialIndex + 1 >= session.totalTrials) {
          completeSession();
        } else {
          startStimulus(session.trialIndex + 1, session.fieldLevel);
        }
      }, FEEDBACK_DURATION_MS);
    }
  }

  /* گفت‌وگوی تنظیمات — ترجمهٔ وفادار SettingsDialog (دکمهٔ چرخ‌دنده، سه گروه گزینه) */
  function openSettings() {
    els.settings.hidden = false;
  }

  function closeSettings() {
    els.settings.hidden = true;
  }

  function refreshSettingsUI() {
    var groups = els.settings.querySelectorAll("[data-ps-setting]");
    for (var i = 0; i < groups.length; i++) {
      var key = groups[i].getAttribute("data-ps-setting");
      var buttons = groups[i].querySelectorAll("[data-ps-value]");
      for (var j = 0; j < buttons.length; j++) {
        var value = Number(buttons[j].getAttribute("data-ps-value"));
        buttons[j].setAttribute("aria-pressed", session.settings[key] === value ? "true" : "false");
      }
    }
  }

  els.startBtn.addEventListener("click", startGame);
  els.againBtn.addEventListener("click", startGame);
  els.stopBtn.addEventListener("click", function () {
    clearTimers();
    closeSettings();
    setPhase("intro");
    els.field.hidden = true;
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
    updateHud();
    updateBestLine();
  });

  els.settingsBtn.addEventListener("click", function () {
    if (els.settings.hidden) { openSettings(); } else { closeSettings(); }
  });
  els.settingsClose.addEventListener("click", closeSettings);
  els.settings.addEventListener("click", function (event) {
    if (event.target === els.settings) { closeSettings(); }
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !els.settings.hidden) { closeSettings(); }
  });

  document.addEventListener("visibilitychange", onVisibilityChange);

  (function bindSettingGroups() {
    var groups = els.settings.querySelectorAll("[data-ps-setting]");
    for (var i = 0; i < groups.length; i++) {
      (function (group) {
        group.addEventListener("click", function (event) {
          var btn = event.target && event.target.closest ? event.target.closest("[data-ps-value]") : null;
          if (!btn || !group.contains(btn)) { return; }
          var key = group.getAttribute("data-ps-setting");
          var value = Number(btn.getAttribute("data-ps-value"));
          if (!isFinite(value)) { return; }
          session.settings[key] = value; /* فقط از شروعِ اجرای بعدی اثر می‌کند */
          refreshSettingsUI();
        });
      })(groups[i]);
    }
  })();

  setPhase("intro");
  updateHud();
  updateBestLine();
  refreshSettingsUI();
})();

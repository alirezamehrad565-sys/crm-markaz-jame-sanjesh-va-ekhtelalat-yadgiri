(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* نگاه مرکز، نشانهٔ پیرامون — بازپیاده‌سازی آزاد (clean-room) از پارادایم Double Decision
     سادهٔ FreeFocusGames (Peripheral Speed Training)؛ هیچ کدی از منبع کپی نشده است. در هر
     آزمود: وسیلهٔ مرکز در نمایش کوتاه + یک پلاک «مسیر» در یکی از هشت جای پیرامون با مزاحم‌ها؛
     سپس دو پاسخ: کدام وسیله، کدام جای پلاک. نمایش با موفقیت کوتاه‌تر و با خطا بلندتر می‌شود
     (۱۲۰۰ آغاز؛ کاستن ۱۲۰/۴۰ و افزودن ۲۲۰؛ کران ۱۲۰..۲۲۰۰) و میدان با دو موفقیت پیاپی
     باز می‌شود (مزاحم ۰/۳/۷ و شعاع میدان عین منبع). تایمر سپری‌شده برای کودک نمایش داده
     نمی‌شود — مدت نمایش جزئِ مکانیک است نه سنجهٔ تایمری. */

  var TRIALS_TOTAL = 20;
  var INITIAL_DISPLAY_MS = 1200;
  var MIN_DISPLAY_MS = 120;
  var MAX_DISPLAY_MS = 2200;
  var FIELD_LEVELS = {
    1: { rx: 31, ry: 28, distractors: 0 },
    2: { rx: 39, ry: 36, distractors: 3 },
    3: { rx: 43, ry: 41, distractors: 7 }
  };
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
    FIELD_LEVELS: FIELD_LEVELS,
    createTrial: createTrial,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PeripheralSpeedCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  var AGE_KEY = "peripheral-speed-fa-age";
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

  var VEHICLES = {
    sedan: "<path d='M10 34 L14 24 Q16 20 22 19 L34 19 Q42 20 45 24 L50 34 Z' fill='#5b8fd6' stroke='#1b1d2a' stroke-width='2'/><path d='M24 21 L24 30 M24 30 Q28 33 34 32' stroke='#1b1d2a' stroke-width='2' fill='none'/><circle cx='18' cy='34' r='5' fill='#2b2f3d'/><circle cx='44' cy='34' r='5' fill='#2b2f3d'/>",
    taxi: "<path d='M10 34 L14 24 Q16 20 22 19 L34 19 Q42 20 45 24 L50 34 Z' fill='#f2c23c' stroke='#1b1d2a' stroke-width='2'/><rect x='28' y='12' width='8' height='5' rx='1.5' fill='#e2a23c' stroke='#1b1d2a' stroke-width='1.4'/><circle cx='18' cy='34' r='5' fill='#2b2f3d'/><circle cx='44' cy='34' r='5' fill='#2b2f3d'/><path d='M24 21 L24 30' stroke='#1b1d2a' stroke-width='2'/>",
    bus: "<rect x='8' y='14' width='46' height='22' rx='5' fill='#e28b8b' stroke='#1b1d2a' stroke-width='2'/><rect x='13' y='19' width='9' height='7' rx='1.5' fill='#d9e6f2'/><rect x='26' y='19' width='9' height='7' rx='1.5' fill='#d9e6f2'/><rect x='39' y='19' width='9' height='7' rx='1.5' fill='#d9e6f2'/><circle cx='17' cy='36' r='5' fill='#2b2f3d'/><circle cx='45' cy='36' r='5' fill='#2b2f3d'/>",
    truck: "<rect x='8' y='14' width='28' height='20' rx='3' fill='#7ea36f' stroke='#1b1d2a' stroke-width='2'/><path d='M36 20 L48 20 L52 27 L52 34 L36 34 Z' fill='#9db98a' stroke='#1b1d2a' stroke-width='2'/><circle cx='16' cy='36' r='5' fill='#2b2f3d'/><circle cx='44' cy='36' r='5' fill='#2b2f3d'/><rect x='39' y='23' width='8' height='6' rx='1.5' fill='#d9e6f2'/>"
  };

  var SIGNS = ["arrow", "fifty", "stop", "wind"];

  function signNode(kind) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 40 40");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var group = document.createElementNS(SVG_NS, "g");
    if (kind === "arrow") {
      group.innerHTML = "<path d='M6 26 L34 26 M26 18 L34 26 L26 34' stroke='#14532d' stroke-width='4' fill='none' stroke-linecap='round' stroke-linejoin='round'/>";
    } else if (kind === "fifty") {
      group.innerHTML = "<circle cx='20' cy='20' r='15' fill='#dbe7f0' stroke='#14532d' stroke-width='2.5'/><text x='20' y='25' text-anchor='middle' font-size='13' font-weight='700' fill='#14532d'>۵۰</text>";
    } else if (kind === "stop") {
      group.innerHTML = "<path d='M13 6 L27 6 L34 13 L34 27 L27 34 L13 34 L6 27 L6 13 Z' fill='#c93c3c' stroke='#7e1f1f' stroke-width='2'/><rect x='14' y='18' width='12' height='4' rx='2' fill='#fff'/>";
    } else {
      group.innerHTML = "<path d='M6 14 Q13 8 20 14 T34 14' stroke='#3b82f6' stroke-width='3.5' fill='none' stroke-linecap='round'/><path d='M6 24 Q13 18 20 24 T34 24' stroke='#3b82f6' stroke-width='3.5' fill='none' stroke-linecap='round'/>";
    }
    svg.appendChild(group);
    return svg;
  }

  function vehicleNode(kind) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 60 44");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var group = document.createElementNS(SVG_NS, "g");
    group.innerHTML = VEHICLES[kind];
    svg.appendChild(group);
    return svg;
  }

  var els = {
    field: document.getElementById("ps-field"),
    center: document.getElementById("ps-center"),
    stimulus: document.getElementById("ps-stimulus"),
    vehicleAnswer: document.getElementById("ps-vehicle-answer"),
    locationAnswer: document.getElementById("ps-location-answer"),
    phaseBadge: document.getElementById("ps-phase"),
    trialBadge: document.getElementById("ps-trial"),
    openScreen: document.getElementById("ps-open"),
    startBtn: document.getElementById("ps-start"),
    finishScreen: document.getElementById("ps-finish"),
    finishMsg: document.getElementById("ps-finish-msg"),
    againBtn: document.getElementById("ps-again"),
    stopBtn: document.getElementById("ps-stop")
  };

  var session = {
    trialIndex: 0,
    fieldLevel: 1,
    displayMs: INITIAL_DISPLAY_MS,
    streak: 0,
    bothCorrect: 0,
    vehicleCorrect: 0,
    locationCorrect: 0,
    fastestMs: null,
    phase: "idle",
    trial: null,
    timers: []
  };

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  function setPhaseBadge(text) { els.phaseBadge.textContent = text; }

  function updateTrialBadge() {
    els.trialBadge.textContent = "آزمود " + faNum(session.trialIndex + 1) + " از " + faNum(TRIALS_TOTAL);
  }

  function buildField() {
    els.field.innerHTML = "";
    var cfg = FIELD_LEVELS[session.fieldLevel];
    els.field.style.setProperty("--ps-rx", String(cfg.rx));
    els.field.style.setProperty("--ps-ry", String(cfg.ry));
    var i;
    for (i = 0; i < 8; i++) {
      var slot = document.createElement("div");
      slot.className = "ps-slot";
      slot.dataset.pos = String(i);
      var angle = (i * Math.PI) / 4 - Math.PI / 2;
      slot.style.setProperty("--sx", String(Math.cos(angle).toFixed(4)));
      slot.style.setProperty("--sy", String(Math.sin(angle).toFixed(4)));
      els.field.appendChild(slot);
    }
  }

  function centerWrapNode() {
    var wrap = document.createElement("div");
    wrap.className = "ps-center-wrap";
    return wrap;
  }

  function showStimulus() {
    buildField();
    var centerWrap = centerWrapNode();
    centerWrap.appendChild(vehicleNode(session.trial.vehicle));
    els.field.appendChild(centerWrap);
    var slots = els.field.querySelectorAll(".ps-slot");
    slots[session.trial.targetPosition].appendChild(signNode(SIGNS[Math.floor(Math.random() * SIGNS.length)]));
    for (var i = 0; i < session.trial.distractors.length; i++) {
      slots[session.trial.distractors[i]].appendChild(signNode(SIGNS[Math.floor(Math.random() * SIGNS.length)]));
    }
    setPhaseBadge("خوب نگاه کن: وسیلهٔ وسط و جای پلاک");
    updateTrialBadge();
    els.field.hidden = false;
    later(function () {
      els.field.innerHTML = "";
      showVehicleAnswer();
    }, session.displayMs);
  }

  function showVehicleAnswer() {
    setPhaseBadge("کدام وسیله بود؟");
    els.vehicleAnswer.innerHTML = "";
    var options = session.trial.vehicleOptions;
    for (var i = 0; i < options.length; i++) {
      (function (kind) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ps-vehicle-btn";
        btn.appendChild(vehicleNode(kind));
        btn.addEventListener("click", function () { onVehicleAnswer(kind); });
        els.vehicleAnswer.appendChild(btn);
      })(options[i]);
    }
    els.vehicleAnswer.hidden = false;
  }

  function onVehicleAnswer(kind) {
    var vehicleOk = kind === session.trial.vehicle;
    if (vehicleOk) { session.vehicleCorrect += 1; }
    els.vehicleAnswer.hidden = true;
    showLocationAnswer(vehicleOk);
  }

  function showLocationAnswer(vehicleOk) {
    setPhaseBadge("پلاک «مسیر» کجا بود؟");
    buildField();
    var i;
    var slots = els.field.querySelectorAll(".ps-slot");
    for (i = 0; i < 8; i++) {
      (function (pos) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ps-pos-btn";
        btn.setAttribute("aria-label", "جای " + faNum(pos + 1));
        btn.addEventListener("click", function () { onLocationAnswer(pos, vehicleOk); });
        slots[pos].appendChild(btn);
      })(i);
    }
  }

  function onLocationAnswer(pos, vehicleOk) {
    var locationOk = pos === session.trial.targetPosition;
    if (locationOk) { session.locationCorrect += 1; }
    var bothOk = vehicleOk && locationOk;
    if (bothOk) {
      session.bothCorrect += 1;
      session.streak += 1;
      if (session.fastestMs === null || session.displayMs < session.fastestMs) {
        session.fastestMs = session.displayMs;
      }
      session.displayMs = session.displayMs > 500 ? session.displayMs - 120 : session.displayMs - 40;
      if (session.streak >= 2 && session.fieldLevel < 3) {
        session.fieldLevel += 1;
        session.streak = 0;
      }
    } else {
      session.streak = 0;
      session.displayMs = Math.min(MAX_DISPLAY_MS, session.displayMs + 220);
    }
    session.displayMs = Math.max(MIN_DISPLAY_MS, Math.min(MAX_DISPLAY_MS, session.displayMs));
    nextTrial();
  }

  function nextTrial() {
    session.trialIndex += 1;
    if (session.trialIndex >= TRIALS_TOTAL) {
      completeSession();
      return;
    }
    session.trial = createTrial(session.fieldLevel);
    updateTrialBadge();
    showStimulus();
  }

  function completeSession() {
    session.phase = "idle";
    window.ArcadeBridge && window.ArcadeBridge.report(PeripheralSpeedCore.buildPayload({
      trials: TRIALS_TOTAL,
      bothCorrect: session.bothCorrect,
      vehicleCorrect: session.vehicleCorrect,
      locationCorrect: session.locationCorrect,
      fieldLevel: session.fieldLevel,
      fastestMs: session.fastestMs === null ? INITIAL_DISPLAY_MS : session.fastestMs,
      ageYears: CHILD_AGE
    }));
    var accuracy = Math.round((session.bothCorrect * 100) / TRIALS_TOTAL);
    els.finishMsg.textContent = "در " + faNum(TRIALS_TOTAL) + " آزمود، " + faNum(session.bothCorrect) + " بار هر دو پاسخ درست بود؛ نگاهت هم مرکز را می‌گیرد هم پیرامون را.";
    els.finishScreen.hidden = false;
  }

  els.startBtn.addEventListener("click", function () {
    session.trialIndex = 0;
    session.fieldLevel = 1;
    session.displayMs = INITIAL_DISPLAY_MS;
    session.streak = 0;
    session.bothCorrect = 0;
    session.vehicleCorrect = 0;
    session.locationCorrect = 0;
    session.fastestMs = null;
    session.trial = createTrial(1);
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    showStimulus();
  });
  els.againBtn.addEventListener("click", function () {
    session.trialIndex = 0;
    session.fieldLevel = 1;
    session.displayMs = INITIAL_DISPLAY_MS;
    session.streak = 0;
    session.bothCorrect = 0;
    session.vehicleCorrect = 0;
    session.locationCorrect = 0;
    session.fastestMs = null;
    session.trial = createTrial(1);
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    showStimulus();
  });
  els.stopBtn.addEventListener("click", function () {
    clearTimers();
    session.phase = "idle";
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  });
})();

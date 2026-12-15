"use strict";

(function () {
  var LEVELS = [
    { title: "چراغ اول", window: 1800, isiMin: 1200, isiMax: 3000, trials: 12, rounds: 2, warn: false, minAge: 4 },
    { title: "چراغ‌های شب", window: 1800, isiMin: 1500, isiMax: 3200, trials: 12, rounds: 2, warn: true, minAge: 4 },
    { title: "روشنای پارک", window: 1800, isiMin: 1200, isiMax: 3200, trials: 12, rounds: 2, warn: false, minAge: 4 },
    { title: "شهاب‌ها", window: 1500, isiMin: 1200, isiMax: 3200, trials: 12, rounds: 2, warn: true, minAge: 7 },
    { title: "ستاره‌باران", window: 1350, isiMin: 1200, isiMax: 3000, trials: 14, rounds: 2, warn: false, minAge: 7 },
    { title: "قهرمان چراغ‌ها", window: 1200, isiMin: 1000, isiMax: 2600, trials: 14, rounds: 2, warn: true, minAge: 7 },
    { title: "چراغ‌های دوردست", window: 1100, isiMin: 1000, isiMax: 2400, trials: 14, rounds: 2, warn: false, minAge: 8 },
    { title: "جرقه‌ها", window: 1000, isiMin: 900, isiMax: 2200, trials: 16, rounds: 2, warn: true, minAge: 9 },
    { title: "صاعقه", window: 900, isiMin: 800, isiMax: 2000, trials: 16, rounds: 2, warn: true, minAge: 10 },
    { title: "برق‌آسا", window: 850, isiMin: 750, isiMax: 1900, trials: 16, rounds: 2, warn: true, minAge: 11 },
    { title: "آذرخش", window: 800, isiMin: 700, isiMax: 1800, trials: 18, rounds: 2, warn: true, minAge: 12 }
  ];

  var RETRY_NOTE_MS = 1400;
  var INTER_TRIAL_MS = 700;
  var RESUME_TRIAL_MS = 400;
  var WARN_AHEAD_MS = 700;
  var LEVEL_KEY = "alertness-fa-level";
  var BEST_KEY = "alertness-fa-best-rt";
  var AGE_KEY = "alertness-fa-age";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
  }

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (err) {
      return null;
    }
  }

  function storeAge(age) {
    try {
      window.localStorage.setItem(AGE_KEY, String(age));
    } catch (err) {
      return;
    }
  }

  function readAgeFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search).get("age");
      var value = q === null ? NaN : parseInt(q, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (err) {
      return null;
    }
  }

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }

  function capLevelNum(age) {
    if (age === null || age === undefined) { return LEVELS.length; }
    var cap = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCap() { return capLevelNum(CHILD_AGE); }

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
    return Math.max(Math.min(progress.unlocked, ageCap()), entryLevelNum(CHILD_AGE));
  }

  function drawIsi(level) {
    return Math.floor(level.isiMin + Math.random() * (level.isiMax - level.isiMin + 1));
  }

  function isiPlan(level) {
    var plan = [];
    var total = level.trials * level.rounds;
    for (var i = 0; i < total; i++) {
      plan.push(drawIsi(level));
    }
    return plan;
  }

  function median(values) {
    if (!values.length) { return null; }
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) { return sorted[mid]; }
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function clampRt(value, floor, ceiling) {
    if (typeof value !== "number" || !isFinite(value)) { return null; }
    return Math.max(floor, Math.min(ceiling, Math.round(value)));
  }

  function buildPayload(input) {
    var data = input || {};
    var roundsIn = Array.isArray(data.rounds) ? data.rounds : [];
    var rounds = [];
    for (var i = 0; i < roundsIn.length && i < 4; i++) {
      var r = roundsIn[i] || {};
      rounds.push({
        median_ms: clampRt(r.median_ms, 80, 3000),
        fastest_ms: clampRt(r.fastest_ms, 20, 3000),
        count: typeof r.count === "number" && isFinite(r.count) ? Math.max(0, Math.min(100, Math.round(r.count))) : 0,
        omissions: typeof r.omissions === "number" && isFinite(r.omissions) ? Math.max(0, Math.min(100, Math.round(r.omissions))) : 0
      });
    }
    return {
      schema_version: 1,
      game_slug: "alertness-fa",
      level_index: data.levelIndex,
      end_state: "completed",
      score_raw: data.stars,
      age_years: data.ageYears,
      metrics: {
        srt_median_ms: data.medianMs,
        srt_fastest_ms: data.fastestMs,
        srt_omissions: data.omissions,
        srt_trials: data.trials,
        srt_omission_rate: data.omissionRate,
        srt_rounds: rounds,
        stars: data.stars,
        passed: data.passed
      }
    };
  }

  var AlertnessCore = { buildPayload: buildPayload, entryLevelNum: entryLevelNum };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlertnessCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  function $(id) { return document.getElementById(id); }

  function readProgress() {
    try {
      var raw = window.localStorage.getItem(LEVEL_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== "object") { return null; }
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1 || unlocked > LEVELS.length) { return null; }
      var stars = {};
      if (data.stars && typeof data.stars === "object") {
        for (var key in data.stars) {
          var lv = Number(key);
          var st = Number(data.stars[key]);
          if (lv >= 1 && lv <= LEVELS.length && st >= 0 && st <= 3) { stars[lv] = Math.floor(st); }
        }
      }
      return { unlocked: Math.floor(unlocked), stars: stars };
    } catch (err) {
      return null;
    }
  }

  function writeProgress(progress) {
    try {
      window.localStorage.setItem(LEVEL_KEY, JSON.stringify(progress));
    } catch (err) {
      return;
    }
  }

  var progress = readProgress() || { unlocked: 1, stars: {} };

  var screens = {
    open: $("screen-open"),
    play: $("screen-play"),
    break: $("screen-break"),
    finish: $("screen-finish")
  };
  var stage = $("stage");
  var lamp = $("lamp");
  var roundLabel = $("round-label");
  var note = $("note");
  var levelMap = $("level-map");
  var mapSr = $("map-sr");
  var openKicker = $("open-kicker");
  var finishKicker = $("finish-kicker");
  var finishMsg = $("finish-msg");
  var finishUnlock = $("finish-unlock");
  var deviceBestLine = $("device-best-line");
  var starEls = document.querySelectorAll("#screen-finish .play-star");
  var btnStart = $("btn-start");
  var btnContinue = $("btn-continue");
  var btnRestart = $("btn-restart");

  var state = {
    phase: "open",
    levelIndex: 0,
    plan: [],
    planIndex: 0,
    round: 0,
    trial: 0,
    roundRts: [],
    roundOmissions: [],
    omissions: 0,
    onsetTime: 0,
    responded: false,
    isiTimer: null,
    warnTimer: null,
    windowTimer: null,
    nextTimer: null,
    resumePending: false
  };

  function level() { return LEVELS[state.levelIndex]; }

  function readBest() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY);
      var value = raw === null ? null : parseInt(raw, 10);
      return value !== null && isFinite(value) && value > 0 ? value : null;
    } catch (err) {
      return null;
    }
  }

  function writeBest(rt) {
    try {
      window.localStorage.setItem(BEST_KEY, String(rt));
    } catch (err) {
      return;
    }
  }

  function refreshDeviceBestLine() {
    var best = readBest();
    if (best !== null) {
      deviceBestLine.hidden = false;
      deviceBestLine.textContent = "بهترینِ تو در این دستگاه: " + faNum(best) + " میلی‌ثانیه";
    }
  }

  function buildMapRow() {
    while (levelMap.firstChild) { levelMap.removeChild(levelMap.firstChild); }
    var playLevel = playLevelNum();
    for (var i = 1; i <= LEVELS.length; i++) {
      if (i > 1) {
        var trail = document.createElement("span");
        trail.className = "play-map__trail";
        levelMap.appendChild(trail);
      }
      var node = document.createElement("span");
      node.className = "play-map__node";
      var glyph = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      glyph.setAttribute("viewBox", "0 0 24 24");
      glyph.setAttribute("focusable", "false");
      glyph.setAttribute("aria-hidden", "true");
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M12 2.4l2.94 6.32 6.66.62-5.04 4.44 1.5 6.52L12 16.86l-6.06 3.44 1.5-6.52-5.04-4.44 6.66-.62z");
      glyph.appendChild(path);
      if (progress.stars[i] > 0) {
        node.classList.add("play-map__node--done");
      } else if (i === playLevel) {
        node.classList.add("play-map__node--cur");
      } else {
        node.classList.add("play-map__node--lock");
      }
      node.appendChild(glyph);
      levelMap.appendChild(node);
    }
    mapSr.textContent = "مسیر مراحل: مرحله " + faNum(playLevel) + " از " + faNum(LEVELS.length) + " امروز";
  }

  function refreshOpen() {
    var playLevel = playLevelNum();
    openKicker.textContent = "مرحله امروز: " + LEVELS[playLevel - 1].title;
    buildMapRow();
    refreshDeviceBestLine();
    showScreen("open");
  }

  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].hidden = (key !== name);
    });
  }

  function setNote(text) {
    note.textContent = text;
  }

  function clearTimers() {
    if (state.isiTimer !== null) { window.clearTimeout(state.isiTimer); state.isiTimer = null; }
    if (state.warnTimer !== null) { window.clearTimeout(state.warnTimer); state.warnTimer = null; }
    if (state.windowTimer !== null) { window.clearTimeout(state.windowTimer); state.windowTimer = null; }
    if (state.nextTimer !== null) { window.clearTimeout(state.nextTimer); state.nextTimer = null; }
  }

  function lampWarn(on) {
    lamp.classList.toggle("is-warn", on);
  }

  function randomizeLamp() {
    try {
      if (!stage || !stage.offsetWidth || !stage.offsetHeight) { return; }
      var left = 18 + Math.random() * 62;
      var top = 16 + Math.random() * 62;
      lamp.style.left = left.toFixed(1) + "%";
      lamp.style.top = top.toFixed(1) + "%";
    } catch (e) {}
  }

  function startSession() {
    clearTimers();
    state.levelIndex = playLevelNum() - 1;
    state.plan = isiPlan(level());
    state.planIndex = 0;
    state.omissions = 0;
    state.resumePending = false;
    stage.className = "stage scene--" + (state.levelIndex + 1);
    startRound(0);
  }

  function startRound(round) {
    clearTimers();
    state.round = round;
    state.trial = 0;
    state.roundRts[round] = [];
    state.roundOmissions[round] = state.roundOmissions[round] || 0;
    roundLabel.textContent = "دور " + faNum(round + 1) + " از " + faNum(level().rounds);
    setNote("");
    showScreen("play");
    startTrial();
  }

  function startTrial() {
    state.phase = "waiting";
    state.responded = false;
    lamp.classList.remove("is-on");
    lampWarn(false);
    clearTimers();
    randomizeLamp();
    var isi = state.plan[state.planIndex];
    if (level().warn && isi > WARN_AHEAD_MS + 200) {
      state.warnTimer = window.setTimeout(function () {
        if (state.phase === "waiting") { lampWarn(true); }
      }, isi - WARN_AHEAD_MS);
    }
    state.isiTimer = window.setTimeout(lightOn, isi);
  }

  function lightOn() {
    if (state.phase !== "waiting") { return; }
    state.phase = "lit";
    state.onsetTime = performance.now();
    lampWarn(false);
    lamp.classList.add("is-on");
    state.windowTimer = window.setTimeout(closeWindow, level().window);
  }

  function closeWindow() {
    if (state.phase !== "lit") { return; }
    state.omissions += 1;
    state.roundOmissions[state.round] = (state.roundOmissions[state.round] || 0) + 1;
    trialDone();
  }

  function onStageTap() {
    if (state.phase === "waiting") {
      clearTimers();
      state.phase = "retry";
      state.plan[state.planIndex] = drawIsi(level());
      setNote("هنوز روشن نشده بود؛ این چراغ دوباره روشن می‌شود");
      state.nextTimer = window.setTimeout(function () {
        setNote("");
        startTrial();
      }, RETRY_NOTE_MS);
      return;
    }
    if (state.phase === "lit") {
      if (state.responded) { return; }
      state.responded = true;
      var rt = Math.max(1, Math.round(performance.now() - state.onsetTime));
      state.roundRts[state.round].push(rt);
      trialDone();
      return;
    }
  }

  function trialDone() {
    clearTimers();
    state.phase = "pause";
    lamp.classList.remove("is-on");
    lampWarn(false);
    state.trial += 1;
    if (state.planIndex < state.plan.length) { state.planIndex += 1; }
    if (state.trial < level().trials) {
      state.nextTimer = window.setTimeout(startTrial, INTER_TRIAL_MS);
    } else if (state.round + 1 < level().rounds) {
      state.phase = "break";
      showScreen("break");
    } else {
      finishSession();
    }
  }

  function finishSession() {
    state.phase = "finish";
    var all = [];
    var r, i;
    for (r = 0; r < level().rounds; r++) {
      for (i = 0; i < state.roundRts[r].length; i++) { all.push(state.roundRts[r][i]); }
    }
    var totalTrials = level().trials * level().rounds;
    var omissionRate = all.length + state.omissions > 0 ? state.omissions / totalTrials : 1;
    var medianAll = median(all);
    var pass = all.length > 0 && omissionRate <= 0.2 && medianAll !== null && medianAll <= level().window;

    var stars = 0;
    if (pass) {
      var lowerThird = level().window / 3;
      var bothLower = true;
      var anyRound = false;
      for (r = 0; r < level().rounds; r++) {
        var m = median(state.roundRts[r]);
        if (m !== null) { anyRound = true; }
        if (m === null || m > lowerThird) { bothLower = false; }
      }
      if (anyRound && bothLower) {
        stars = 3;
      } else if (medianAll <= lowerThird) {
        stars = 2;
      } else {
        stars = 1;
      }
    }

    var unlockedBefore = progress.unlocked;
    if (pass) {
      progress.stars[state.levelIndex + 1] = Math.max(progress.stars[state.levelIndex + 1] || 0, stars);
      if (state.levelIndex + 1 === progress.unlocked && progress.unlocked < LEVELS.length) {
        progress.unlocked += 1;
      }
      writeProgress(progress);
    }

    var fastest = all.length > 0 ? Math.min.apply(null, all) : null;
    if (fastest !== null) {
      var best = readBest();
      if (best === null || fastest < best) { writeBest(fastest); }
    }

    var roundsPayload = [];
    for (r = 0; r < level().rounds; r++) {
      var roundMedian = median(state.roundRts[r]);
      var roundFastest = state.roundRts[r].length > 0 ? Math.min.apply(null, state.roundRts[r]) : null;
      roundsPayload.push({
        median_ms: roundMedian === null ? null : Math.round(roundMedian),
        fastest_ms: roundFastest === null ? null : Math.round(roundFastest),
        count: state.roundRts[r].length,
        omissions: state.roundOmissions[r] || 0
      });
    }

    finishKicker.textContent = "مرحله امروز: " + level().title;
    if (stars === 3) {
      finishMsg.textContent = "تمام شد؛ واکنش‌هایت هم تند بودند هم منظم.";
    } else if (stars === 2) {
      finishMsg.textContent = "تمام شد؛ واکنش‌هایت تند و خوب بودند.";
    } else if (stars === 1) {
      finishMsg.textContent = "تمام شد؛ کاری که کردی خوب بود.";
    } else {
      finishMsg.textContent = "تمرین تمام شد؛ هر چراغ یک فرصت تازه است.";
    }
    finishUnlock.hidden = !(pass && progress.unlocked > unlockedBefore && progress.unlocked <= ageCap());
    for (i = 0; i < starEls.length; i++) {
      starEls[i].classList.toggle("is-filled", i < stars);
    }
    window.ArcadeBridge && window.ArcadeBridge.report(AlertnessCore.buildPayload({
      medianMs: medianAll === null ? null : Math.round(medianAll),
      fastestMs: Number.isFinite(fastest) ? Math.round(fastest) : null,
      omissions: state.omissions,
      trials: totalTrials,
      omissionRate: omissionRate,
      rounds: roundsPayload,
      stars: stars,
      passed: pass ? 1 : 0,
      levelIndex: state.levelIndex + 1,
      ageYears: CHILD_AGE
    }));
    showScreen("finish");
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (state.phase === "waiting" || state.phase === "lit" || state.phase === "retry") {
        clearTimers();
        state.phase = "pause";
        state.resumePending = true;
        lamp.classList.remove("is-on");
        lampWarn(false);
        setNote("");
      }
      return;
    }
    if (state.resumePending && state.phase === "pause") {
      state.resumePending = false;
      state.nextTimer = window.setTimeout(startTrial, RESUME_TRIAL_MS);
    }
  }

  stage.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    onStageTap();
  });

  btnStart.addEventListener("click", function () {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startSession();
  });
  btnContinue.addEventListener("click", function () {
    startRound(state.round + 1);
  });
  btnRestart.addEventListener("click", function () {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    refreshOpen();
  });
  document.addEventListener("visibilitychange", onVisibilityChange);

  refreshOpen();
})();

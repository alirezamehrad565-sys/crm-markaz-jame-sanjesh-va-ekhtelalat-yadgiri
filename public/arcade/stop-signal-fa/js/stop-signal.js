(function () {
  'use strict';

  var LEVELS_BY_BAND = {
    '4-6': [
      { title: 'خیابان آرام', ssdStart: 250, ssdMax: 400, window: 1500, blocks: 2, trials: 16, stops: 4 },
      { title: 'پیاده‌رو مدرسه', ssdStart: 250, ssdMax: 430, window: 1450, blocks: 2, trials: 16, stops: 4 },
      { title: 'کوچهٔ رنگ‌ها', ssdStart: 250, ssdMax: 460, window: 1400, blocks: 2, trials: 16, stops: 4 },
      { title: 'میدان کوچک', ssdStart: 250, ssdMax: 490, window: 1350, blocks: 2, trials: 16, stops: 4 },
      { title: 'پل پایین', ssdStart: 250, ssdMax: 520, window: 1300, blocks: 2, trials: 16, stops: 4 },
      { title: 'جادهٔ روستا', ssdStart: 250, ssdMax: 550, window: 1250, blocks: 2, trials: 16, stops: 4 },
      { title: 'سرپوشیده', ssdStart: 250, ssdMax: 580, window: 1200, blocks: 2, trials: 16, stops: 4 },
      { title: 'چهارجادهٔ مهربان', ssdStart: 250, ssdMax: 600, window: 1200, blocks: 2, trials: 16, stops: 4 }
    ],
    '7-12': [
      { title: 'ترمز آرام', ssdStart: 200, ssdMax: 450, window: 1100, blocks: 2, trials: 24, stops: 6 },
      { title: 'جادهٔ مدرسه', ssdStart: 200, ssdMax: 480, window: 1050, blocks: 2, trials: 24, stops: 6 },
      { title: 'پیچ جاده', ssdStart: 200, ssdMax: 510, window: 1000, blocks: 2, trials: 24, stops: 6 },
      { title: 'بزرگراه', ssdStart: 200, ssdMax: 540, window: 950, blocks: 2, trials: 24, stops: 6 },
      { title: 'جادهٔ کوهستان', ssdStart: 200, ssdMax: 570, window: 900, blocks: 3, trials: 24, stops: 6 },
      { title: 'تونل', ssdStart: 200, ssdMax: 600, window: 860, blocks: 3, trials: 24, stops: 6 },
      { title: 'شب‌راه', ssdStart: 200, ssdMax: 630, window: 830, blocks: 3, trials: 24, stops: 6 },
      { title: 'ترمز قهرمان‌ها', ssdStart: 200, ssdMax: 650, window: 800, blocks: 3, trials: 24, stops: 6 }
    ],
    '13+': [
      { title: 'اتوبان', ssdStart: 150, ssdMax: 450, window: 850, blocks: 3, trials: 24, stops: 6 },
      { title: 'جادهٔ دره', ssdStart: 150, ssdMax: 480, window: 810, blocks: 3, trials: 24, stops: 6 },
      { title: 'پل بادخور', ssdStart: 150, ssdMax: 510, window: 770, blocks: 3, trials: 24, stops: 6 },
      { title: 'مسیر بارانی', ssdStart: 150, ssdMax: 540, window: 740, blocks: 3, trials: 24, stops: 6 },
      { title: 'تونل دوم', ssdStart: 150, ssdMax: 570, window: 710, blocks: 3, trials: 24, stops: 6 },
      { title: 'کمربند شهر', ssdStart: 150, ssdMax: 600, window: 690, blocks: 3, trials: 24, stops: 6 },
      { title: 'شب‌راه تند', ssdStart: 150, ssdMax: 630, window: 670, blocks: 3, trials: 24, stops: 6 },
      { title: 'ترمز استادان', ssdStart: 150, ssdMax: 650, window: 650, blocks: 3, trials: 24, stops: 6 }
    ]
  };

  var BANDS = {
    '4-6': {
      ssdStepMs: 100,
      itiMinMs: 800,
      itiMaxMs: 1400,
      practiceSsdMs: 200,
      passStopRate: 0.5,
      starTwoStopRate: 0.65,
      starThreeStopRate: 0.8,
      goAccuracyMin: 0.7,
      goAbsenceMax: 0.25,
      goRtCapMs: 900
    },
    '7-12': {
      ssdStepMs: 50,
      itiMinMs: 600,
      itiMaxMs: 1000,
      practiceSsdMs: 150,
      passStopRate: 0.55,
      starTwoStopRate: 0.7,
      starThreeStopRate: 0.85,
      goAccuracyMin: 0.8,
      goAbsenceMax: 0.15,
      goRtCapMs: 650
    },
    '13+': {
      ssdStepMs: 50,
      itiMinMs: 400,
      itiMaxMs: 900,
      practiceSsdMs: 100,
      passStopRate: 0.55,
      starTwoStopRate: 0.75,
      starThreeStopRate: 0.9,
      goAccuracyMin: 0.85,
      goAbsenceMax: 0.1,
      goRtCapMs: 500
    }
  };

  var BAND_TITLES = {
    '4-6': 'جاده‌های آرام',
    '7-12': 'جاده‌های شهر',
    '13+': 'اتوبان'
  };

  var PRACTICE_TRIALS = 8;
  var PRACTICE_STOPS = 2;
  var PRACTICE_MAX_RUNS = 3;
  var STOP_MIN_GAP = 3;
  var SSD_MIN_MS = 50;
  var SSRT_MIN_COMPLETED_GO = 10;
  var LEGACY_UNLOCK_CAP = 3;

  var STORAGE_PREFIX = 'stop-signal-fa-';
  var LEGACY_LEVEL_KEY = STORAGE_PREFIX + 'level';
  var AGE_KEY = STORAGE_PREFIX + 'age';

  var CHILD_AGE = null;
  var BAND = '4-6';

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
  }

  function mean(values) {
    if (!values.length) { return null; }
    var sum = 0;
    for (var i = 0; i < values.length; i += 1) { sum += values[i]; }
    return sum / values.length;
  }

  function median(values) {
    if (!values.length) { return null; }
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) { return sorted[mid]; }
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function bandParams(band) {
    return BANDS[band] || BANDS['4-6'];
  }

  function bandOf(age) {
    if (age === null || age <= 6) { return '4-6'; }
    if (age <= 12) { return '7-12'; }
    return '13+';
  }

  function stopRateOf(stopSuccess, stopFail) {
    var total = stopSuccess + stopFail;
    return total > 0 ? stopSuccess / total : 0;
  }

  function starsOf(stopRate, band) {
    var params = bandParams(band);
    if (stopRate >= params.starThreeStopRate) { return 3; }
    if (stopRate >= params.starTwoStopRate) { return 2; }
    if (stopRate >= params.passStopRate) { return 1; }
    return 0;
  }

  function ssrtOf(medianGo, meanSsd) {
    return (medianGo !== null && meanSsd !== null)
      ? Math.max(0, Math.round(medianGo - meanSsd))
      : null;
  }

  function ssrtValidOf(completedGo, meanSsd) {
    return completedGo >= SSRT_MIN_COMPLETED_GO && meanSsd !== null;
  }

  function completedGoOf(goRts) {
    var values = [];
    for (var i = 0; i < goRts.length; i += 1) {
      if (typeof goRts[i] === 'number' && isFinite(goRts[i])) { values.push(goRts[i]); }
    }
    return values;
  }

  function goRtCapOf(stageWindow, band) {
    var cap = bandParams(band).goRtCapMs;
    if (typeof stageWindow !== 'number' || !isFinite(stageWindow)) { return cap; }
    return Math.min(cap, stageWindow - 200);
  }

  function criterionOf(summary) {
    var params = bandParams(summary.band);
    var goValues = completedGoOf(summary.goRts);
    var medianGo = median(goValues);
    var meanSsd = mean(summary.ssdUsed);
    var ssrtValid = ssrtValidOf(goValues.length, meanSsd);
    var ssrt = ssrtOf(medianGo, meanSsd);
    var stopRate = stopRateOf(summary.stopSuccess, summary.stopFail);
    var goCorrect = goValues.length;
    var goAnswered = goCorrect + summary.wrongGo;
    var goTrials = goAnswered + summary.expiredGo;
    var goAccuracy = goCorrect / Math.max(1, goAnswered);
    var goResponseRate = goTrials > 0 ? goAnswered / goTrials : 0;
    var goAbsence = goTrials > 0 ? summary.expiredGo / goTrials : 1;
    var goRtCap = goRtCapOf(summary.window, summary.band);
    var passed = stopRate >= params.passStopRate
      && goAccuracy >= params.goAccuracyMin
      && goAbsence <= params.goAbsenceMax
      && medianGo !== null
      && medianGo <= goRtCap;
    return {
      band: summary.band,
      stopRate: stopRate,
      stopSuccess: summary.stopSuccess,
      stopFail: summary.stopFail,
      completedGo: goCorrect,
      expiredGo: summary.expiredGo,
      wrongGo: summary.wrongGo,
      goTrials: goTrials,
      goAccuracy: goAccuracy,
      goResponseRate: goResponseRate,
      goAbsence: goAbsence,
      medianGo: medianGo,
      meanSsd: meanSsd,
      goRtCap: goRtCap,
      ssrt: ssrt,
      ssrtValid: ssrtValid,
      passed: passed,
      stars: passed ? starsOf(stopRate, summary.band) : 0
    };
  }

  function clamp01(value) {
    if (typeof value !== 'number' || !isFinite(value)) { return 0; }
    return Math.min(1, Math.max(0, value));
  }

  function rawScoreOf(stopRate, goAccuracy, goResponseRate) {
    var score = 1000 * (0.5 * clamp01(stopRate) + 0.3 * clamp01(goAccuracy) + 0.2 * clamp01(goResponseRate));
    return Math.round(score);
  }

  function reportPayloadOf(criterion, stageNum, finalSsd) {
    return {
      schema_version: 1,
      game_slug: 'stop-signal-fa',
      level_index: stageNum,
      end_state: 'completed',
      score_raw: criterion.stars,
      age_years: CHILD_AGE,
      metrics: {
        ssrt_ms: criterion.ssrtValid && criterion.ssrt !== null ? criterion.ssrt : null,
        ssrt_valid: criterion.ssrtValid ? 1 : 0,
        stop_rate: Math.round(criterion.stopRate * 1000) / 1000,
        go_count: criterion.completedGo + criterion.expiredGo + criterion.wrongGo,
        stop_count: criterion.stopSuccess + criterion.stopFail,
        final_ssd_ms: Math.round(finalSsd),
        median_go_rt_ms: criterion.medianGo === null ? null : Math.round(criterion.medianGo),
        stars: criterion.stars,
        passed: criterion.passed ? 1 : 0
      }
    };
  }

  function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function buildBlockPlan(trialCount, stopCount, minGap) {
    var positions = [];
    var guard = 0;
    while (positions.length < stopCount && guard < 500) {
      guard += 1;
      var candidate = randomInt(0, trialCount - 1);
      var ok = true;
      for (var i = 0; i < positions.length; i += 1) {
        if (Math.abs(positions[i] - candidate) < minGap) { ok = false; break; }
      }
      if (ok) { positions.push(candidate); }
    }
    if (positions.length < stopCount) {
      positions = [];
      for (var j = 0; j < stopCount; j += 1) {
        positions.push(Math.floor(((j + 0.5) / stopCount) * trialCount));
      }
    }
    var flags = [];
    for (var t = 0; t < trialCount; t += 1) { flags.push(positions.indexOf(t) !== -1); }
    return flags;
  }

  var SSCore = {
    faNum: faNum,
    LEVELS_BY_BAND: LEVELS_BY_BAND,
    BANDS: BANDS,
    bandOf: bandOf,
    PRACTICE_TRIALS: PRACTICE_TRIALS,
    PRACTICE_STOPS: PRACTICE_STOPS,
    PRACTICE_MAX_RUNS: PRACTICE_MAX_RUNS,
    STOP_MIN_GAP: STOP_MIN_GAP,
    SSD_MIN_MS: SSD_MIN_MS,
    SSRT_MIN_COMPLETED_GO: SSRT_MIN_COMPLETED_GO,
    mean: mean,
    median: median,
    stopRateOf: stopRateOf,
    starsOf: starsOf,
    ssrtOf: ssrtOf,
    ssrtValidOf: ssrtValidOf,
    goRtCapOf: goRtCapOf,
    criterionOf: criterionOf,
    rawScoreOf: rawScoreOf,
    reportPayloadOf: reportPayloadOf,
    buildBlockPlan: buildBlockPlan
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SSCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var road = document.getElementById('road');
  var carWrap = document.getElementById('carWrap');
  var stopSignalEl = document.getElementById('stopSignal');
  var statusLine = document.getElementById('statusLine');
  var panel = document.getElementById('panel');
  var panelBody = document.getElementById('panelBody');
  var panelAction = document.getElementById('panelAction');
  var btnLeft = document.getElementById('btnLeft');
  var btnRight = document.getElementById('btnRight');
  var screens = {
    open: document.getElementById('screen-open'),
    play: document.getElementById('screen-play'),
    finish: document.getElementById('screen-finish')
  };
  var levelMap = document.getElementById('level-map');
  var mapSr = document.getElementById('map-sr');
  var openKicker = document.getElementById('open-kicker');
  var finishKicker = document.getElementById('finish-kicker');
  var finishUnlock = document.getElementById('finish-unlock');
  var finishMsg = document.getElementById('finish-msg');
  var rowMedian = document.getElementById('row-median');
  var rowSsd = document.getElementById('row-ssd');
  var rowSsrt = document.getElementById('row-ssrt');
  var rowBest = document.getElementById('row-best');
  var finishTitle = typeof document.querySelector === 'function' ? document.querySelector('#screen-finish h2') : null;
  var starEls = document.querySelectorAll('#screen-finish .play-star');
  var btnStart = document.getElementById('btn-start');
  var btnAgain = document.getElementById('btn-again');
  var stageEl = document.getElementById('stage');
  var playAgeEl = typeof document.querySelector === 'function' ? document.querySelector('.play-age') : null;

  if (!road || !carWrap || !stopSignalEl || !statusLine || !panel || !panelBody || !panelAction || !btnLeft || !btnRight || !screens.open || !screens.play || !screens.finish) {
    return;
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
      var q = new URLSearchParams(window.location.search).get('age');
      var value = q === null ? NaN : parseInt(q, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (err) {
      return null;
    }
  }

  CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }
  BAND = bandOf(CHILD_AGE);

  function levelKey() {
    return STORAGE_PREFIX + 'level-' + BAND;
  }

  function loadStore(key) {
    try {
      var raw = window.localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function saveStore(key, value) {
    try {
      window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      return;
    }
  }

  function readLegacyProgress() {
    try {
      var raw = window.localStorage.getItem(LEGACY_LEVEL_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') { return null; }
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1) { return null; }
      return {
        unlocked: Math.floor(unlocked),
        stars: data.stars && typeof data.stars === 'object' ? data.stars : {}
      };
    } catch (err) {
      return null;
    }
  }

  function migrateLegacyProgress() {
    if (BAND !== '7-12') { return; }
    if (loadStore('level-' + BAND) !== null) { return; }
    var legacy = readLegacyProgress();
    if (legacy === null) { return; }
    var capped = Math.min(legacy.unlocked, LEGACY_UNLOCK_CAP);
    var stars = {};
    for (var lv = 1; lv <= capped; lv += 1) {
      var st = Number(legacy.stars[lv]);
      if (st >= 1 && st <= 3) { stars[lv] = Math.floor(st); }
    }
    writeProgress({ unlocked: capped, stars: stars });
  }

  function readProgress() {
    try {
      var raw = window.localStorage.getItem(levelKey());
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') { return null; }
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1 || unlocked > LEVELS_BY_BAND[BAND].length) { return null; }
      var stars = {};
      if (data.stars && typeof data.stars === 'object') {
        for (var key in data.stars) {
          var lv = Number(key);
          var st = Number(data.stars[key]);
          if (lv >= 1 && lv <= LEVELS_BY_BAND[BAND].length && st >= 0 && st <= 3) { stars[lv] = Math.floor(st); }
        }
      }
      return { unlocked: Math.floor(unlocked), stars: stars };
    } catch (err) {
      return null;
    }
  }

  function writeProgress(progress) {
    try {
      window.localStorage.setItem(levelKey(), JSON.stringify(progress));
    } catch (err) {
      return;
    }
  }

  migrateLegacyProgress();
  var progress = readProgress() || { unlocked: 1, stars: {} };

  function ageCap() {
    return BAND;
  }

  function bandLevels() {
    return LEVELS_BY_BAND[ageCap()];
  }

  function playLevelNum() {
    return Math.min(progress.unlocked, bandLevels().length);
  }

  var timers = [];

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function clearLater() {
    for (var i = 0; i < timers.length; i += 1) { window.clearTimeout(timers[i]); }
    timers = [];
  }

  var session = null;
  var levelIndex = 0;

  function level() { return bandLevels()[levelIndex]; }

  function stageSsdKey() {
    return 'ssd-' + BAND + '-s' + (levelIndex + 1);
  }

  function stageStartSsd(stage) {
    var stored = loadStore(stageSsdKey());
    var value = stored === null ? NaN : Number(stored);
    if (!isFinite(value)) { return stage.ssdStart; }
    return Math.min(Math.max(value, stage.ssdStart), stage.ssdMax);
  }

  function newSession() {
    var stage = level();
    var startSsd = stageStartSsd(stage);
    return {
      phase: 'practice',
      isPractice: true,
      practiceRuns: 0,
      practiceStopFail: 0,
      blockIndex: 0,
      trialIndex: 0,
      plan: [],
      stageSsdStart: startSsd,
      ssd: startSsd,
      active: false,
      isStop: false,
      direction: null,
      stimTime: null,
      dirRun: 0,
      lastDir: null,
      goRts: [],
      wrongGo: 0,
      noResponseGo: 0,
      ssdUsed: [],
      stopSuccess: 0,
      stopFail: 0
    };
  }

  function saveResult(criterion, rawScore) {
    var record = {
      rawScore: rawScore,
      stars: criterion.stars,
      stopRate: Math.round(criterion.stopRate * 1000) / 1000,
      ssrt: criterion.ssrtValid && criterion.ssrt !== null ? criterion.ssrt : null,
      meanSsd: criterion.meanSsd === null ? null : Math.round(criterion.meanSsd),
      medianGo: criterion.medianGo === null ? null : Math.round(criterion.medianGo)
    };
    saveStore('last-' + BAND, record);
  }

  function setCarDirection(direction) {
    carWrap.classList.toggle('car--left', direction === 'left');
    carWrap.classList.toggle('car--right', direction === 'right');
    if (typeof carWrap.querySelector === 'function') {
      var carSvg = carWrap.querySelector('svg');
      if (carSvg) {
        carSvg.setAttribute('aria-label', direction === 'left' ? 'ماشین به چپ می‌رود' : 'ماشین به راست می‌رود');
      }
    }
  }

  function showCar(visible) { carWrap.hidden = !visible; }

  function showStopSignal(visible) { stopSignalEl.hidden = !visible; }

  function pulse() {
    road.classList.remove('road--pulse');
    void road.offsetWidth;
    road.classList.add('road--pulse');
  }

  function clearTrialFx() {
    carWrap.classList.remove('is-braking');
    road.classList.remove('road--brake');
    stopSignalEl.classList.remove('is-caught');
    btnLeft.classList.remove('is-hold');
    btnRight.classList.remove('is-hold');
  }

  function setStatus(text) { statusLine.textContent = text; }

  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].hidden = (key !== name);
    });
  }

  function buildMapRow() {
    while (levelMap.firstChild) { levelMap.removeChild(levelMap.firstChild); }
    var playLevel = playLevelNum();
    for (var i = 1; i <= bandLevels().length; i++) {
      if (i > 1) {
        var trail = document.createElement('span');
        trail.className = 'play-map__trail';
        levelMap.appendChild(trail);
      }
      var node = document.createElement('span');
      node.className = 'play-map__node';
      var glyph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      glyph.setAttribute('viewBox', '0 0 24 24');
      glyph.setAttribute('focusable', 'false');
      glyph.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 2.4l2.94 6.32 6.66.62-5.04 4.44 1.5 6.52L12 16.86l-6.06 3.44 1.5-6.52-5.04-4.44 6.66-.62z');
      glyph.appendChild(path);
      if (progress.stars[i] > 0) {
        node.classList.add('play-map__node--done');
      } else if (i === playLevel) {
        node.classList.add('play-map__node--cur');
      } else {
        node.classList.add('play-map__node--lock');
      }
      node.appendChild(glyph);
      levelMap.appendChild(node);
    }
    mapSr.textContent = 'مسیر مراحل: مرحلهٔ ' + faNum(playLevel) + ' از ' + faNum(bandLevels().length) + ' امروز';
  }

  function refreshOpen() {
    var playLevel = playLevelNum();
    openKicker.textContent = 'مرحلهٔ امروز: ' + bandLevels()[playLevel - 1].title;
    if (playAgeEl) { playAgeEl.textContent = BAND_TITLES[BAND]; }
    buildMapRow();
    showScreen('open');
  }

  var panelActionHandler = null;

  function showPanel(lines, actionLabel, handler) {
    panel.hidden = false;
    while (panelBody.firstChild) { panelBody.removeChild(panelBody.firstChild); }
    var items = Array.isArray(lines) ? lines : [lines];
    for (var i = 0; i < items.length; i += 1) {
      var p = document.createElement('p');
      p.textContent = items[i];
      if (i === 0) { p.className = 'panel-lead'; }
      panelBody.appendChild(p);
    }
    panelAction.textContent = actionLabel;
    panelActionHandler = handler;
  }

  function hidePanel() {
    panel.hidden = true;
    panelActionHandler = null;
  }

  var RULE_LINES = [
    'قاعدهٔ تمرین: ماشین به یکی از دو طرف می‌رود؛ سریع دکمهٔ همان طرف را لمس کن.',
    'گاهی کمی بعد از ماشین، نشان قرمز ایست روشن می‌شود؛ آن لحظه دستت را نگه دار و هیچ دکمه‌ای را لمس نکن.',
    'هر وقت آماده بودی، «ادامه» را لمس کن.'
  ];

  var PRACTICE_DONE_LINES = [
    'تمرین تمام شد. حالا مرحلهٔ اصلی شروع می‌شود.',
    'هر وقت آماده بودی، «ادامه» را لمس کن.'
  ];

  function showRulePanel() {
    setStatus('تمرین');
    showScreen('play');
    showPanel(RULE_LINES, 'ادامه', function () { runPractice(); });
  }

  function startSession() {
    clearLater();
    levelIndex = playLevelNum() - 1;
    session = newSession();
    if (stageEl) { stageEl.dataset.level = String(levelIndex + 1); }
    window.ArcadeBridge?.begin();
    showRulePanel();
  }

  function runPractice() {
    session.phase = 'practice';
    session.isPractice = true;
    session.practiceRuns += 1;
    session.practiceStopFail = 0;
    session.blockIndex = 0;
    session.trialIndex = 0;
    session.ssd = BANDS[BAND].practiceSsdMs;
    session.plan = buildBlockPlan(PRACTICE_TRIALS, PRACTICE_STOPS, STOP_MIN_GAP);
    setStatus('تمرین');
    hidePanel();
    showScreen('play');
    later(nextTrial, 600);
  }

  function startBlock(index) {
    session.phase = 'block';
    session.isPractice = false;
    session.blockIndex = index;
    session.trialIndex = 0;
    if (index === 1) { session.ssd = session.stageSsdStart; }
    session.plan = buildBlockPlan(level().trials, level().stops, STOP_MIN_GAP);
    setStatus('بخش ' + faNum(index) + ' از ' + faNum(level().blocks));
    hidePanel();
    later(nextTrial, 600);
  }

  function itiDelay() {
    return randomInt(BANDS[BAND].itiMinMs, BANDS[BAND].itiMaxMs);
  }

  function nextTrial() {
    if (session.trialIndex >= session.plan.length) {
      finishSection();
      return;
    }
    runTrial(session.plan[session.trialIndex]);
  }

  function runTrial(isStop) {
    clearTrialFx();
    session.active = true;
    session.isStop = isStop;
    session.direction = pickDirection();
    setCarDirection(session.direction);
    showCar(true);
    session.stimTime = performance.now();

    if (isStop) {
      later(function () {
        if (!session.active) { return; }
        showStopSignal(true);
        carWrap.classList.add('is-braking');
        road.classList.add('road--brake');
      }, session.ssd);
    }

    later(endTrialByWindow, level().window);
  }

  function adjustSsd(success) {
    var step = BANDS[BAND].ssdStepMs;
    session.ssd = success
      ? Math.min(session.ssd + step, level().ssdMax)
      : Math.max(session.ssd - step, SSD_MIN_MS);
  }

  function pickDirection() {
    var direction = Math.random() < 0.5 ? 'left' : 'right';
    if (direction === session.lastDir && session.dirRun >= 3) {
      direction = direction === 'left' ? 'right' : 'left';
    }
    session.dirRun = direction === session.lastDir ? session.dirRun + 1 : 1;
    session.lastDir = direction;
    return direction;
  }

  function endTrialAfterResponse(choice) {
    if (!session.active) { return; }
    session.active = false;
    clearLater();

    if (session.isStop) {
      if (session.isPractice) {
        session.practiceStopFail += 1;
      } else {
        session.stopFail += 1;
        session.ssdUsed.push(session.ssd);
        adjustSsd(false);
      }
    } else if (choice === session.direction) {
      if (!session.isPractice) { session.goRts.push(Math.round(performance.now() - session.stimTime)); }
      pulse();
    } else if (!session.isPractice) {
      session.wrongGo += 1;
    }

    clearTrialFx();
    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, itiDelay());
  }

  function endTrialByWindow() {
    if (!session.active) { return; }
    session.active = false;
    clearLater();
    clearTrialFx();

    if (session.isStop) {
      if (!session.isPractice) {
        session.stopSuccess += 1;
        session.ssdUsed.push(session.ssd);
        adjustSsd(true);
      }
      pulse();
      stopSignalEl.classList.add('is-caught');
      btnLeft.classList.add('is-hold');
      btnRight.classList.add('is-hold');
    } else if (!session.isPractice) {
      session.noResponseGo += 1;
    }

    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, itiDelay());
  }

  function finishSection() {
    showCar(false);
    showStopSignal(false);
    clearTrialFx();
    setStatus('');

    if (session.phase === 'practice') {
      if (session.practiceStopFail === PRACTICE_STOPS && session.practiceRuns < PRACTICE_MAX_RUNS) {
        showPanel(RULE_LINES, 'ادامه', function () { runPractice(); });
        return;
      }
      showPanel(PRACTICE_DONE_LINES, 'ادامه', function () { startBlock(1); });
      return;
    }

    if (session.blockIndex < level().blocks) {
      showPanel([
        'بخش ' + faNum(session.blockIndex) + ' از ' + faNum(level().blocks) + ' تمام شد. کمی استراحت کن.',
        'هر وقت آماده بودی، «ادامه» را لمس کن.'
      ], 'ادامه', function () { startBlock(session.blockIndex + 1); });
      return;
    }

    finishSession();
  }

  function finishMessageOf(stars) {
    if (stars >= 3) { return 'پاهای تند و دستِ آرام داری'; }
    if (stars === 2) { return 'لحظه‌های ایستت رشد کرده'; }
    if (stars === 1) { return 'ترمز دستت را شنید'; }
    return 'این جاده هنوز ادامه دارد؛ دوباره با هم برویم.';
  }

  function finishSession() {
    session.phase = 'end';

    var criterion = criterionOf({
      band: BAND,
      window: level().window,
      goRts: session.goRts,
      ssdUsed: session.ssdUsed,
      stopSuccess: session.stopSuccess,
      stopFail: session.stopFail,
      expiredGo: session.noResponseGo,
      wrongGo: session.wrongGo
    });
    var rawScore = rawScoreOf(criterion.stopRate, criterion.goAccuracy, criterion.goResponseRate);

    saveResult(criterion, rawScore);
    saveStore(stageSsdKey(), Math.round(session.ssd));

    var unlockedBefore = progress.unlocked;
    if (criterion.passed) {
      progress.stars[levelIndex + 1] = Math.max(progress.stars[levelIndex + 1] || 0, criterion.stars);
      if (levelIndex + 1 === progress.unlocked && progress.unlocked < bandLevels().length) {
        progress.unlocked += 1;
      }
      writeProgress(progress);
    }

    finishKicker.textContent = 'مرحلهٔ امروز: ' + level().title;
    if (finishTitle) { finishTitle.textContent = 'جادهٔ امروز تمام شد'; }
    if (finishMsg) { finishMsg.textContent = finishMessageOf(criterion.stars); }
    if (rowMedian) { rowMedian.hidden = true; }
    if (rowSsd) { rowSsd.hidden = true; }
    if (rowSsrt) { rowSsrt.hidden = true; }
    if (rowBest) { rowBest.hidden = true; }
    finishUnlock.hidden = !(criterion.passed && progress.unlocked > unlockedBefore);
    for (var i = 0; i < starEls.length; i++) {
      starEls[i].classList.toggle('is-filled', i < criterion.stars);
    }
    showScreen('finish');
    window.ArcadeBridge?.report(reportPayloadOf(criterion, levelIndex + 1, session.ssd));
  }

  function bindChoice(button, choice) {
    button.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      if (!session || !session.active) { return; }
      endTrialAfterResponse(choice);
    });
    button.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') { return; }
      event.preventDefault();
      if (!session || !session.active) { return; }
      endTrialAfterResponse(choice);
    });
  }

  bindChoice(btnLeft, 'left');
  bindChoice(btnRight, 'right');

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') { return; }
    event.preventDefault();
    if (!session || !session.active) { return; }
    endTrialAfterResponse(event.key === 'ArrowLeft' ? 'left' : 'right');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') { return; }
    if (!session || !session.active) { return; }
    session.active = false;
    clearLater();
    clearTrialFx();
    showCar(false);
    showStopSignal(false);
    later(function () { runTrial(session.plan[session.trialIndex]); }, itiDelay());
  });

  panelAction.addEventListener('click', function () {
    if (typeof panelActionHandler === 'function') { panelActionHandler(); }
  });

  btnStart.addEventListener('click', startSession);
  btnAgain.addEventListener('click', refreshOpen);

  document.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  showCar(false);
  showStopSignal(false);
  setStatus('');
  refreshOpen();
  window.StopSignalCore = SSCore;
}());

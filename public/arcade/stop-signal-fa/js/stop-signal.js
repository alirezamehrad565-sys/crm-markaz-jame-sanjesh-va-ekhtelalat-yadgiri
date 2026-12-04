(function () {
  'use strict';

  var LEVELS = [
    { title: 'ترمز آرام', ssdStart: 250, ssdMax: 500, window: 1200, blocks: 2, minAge: 4 },
    { title: 'جادهٔ مدرسه', ssdStart: 250, ssdMax: 450, window: 1100, blocks: 2, minAge: 4 },
    { title: 'پیچ جاده', ssdStart: 250, ssdMax: 400, window: 1000, blocks: 3, minAge: 7 },
    { title: 'بزرگراه', ssdStart: 250, ssdMax: 350, window: 950, blocks: 3, minAge: 7 },
    { title: 'ترمز قهرمان‌ها', ssdStart: 250, ssdMax: 300, window: 900, blocks: 3, minAge: 7 }
  ];

  var PRACTICE_TRIALS = 8;
  var TRIALS_PER_BLOCK = 24;
  var STOPS_PER_BLOCK = 6;
  var STOP_MIN_GAP = 3;
  var SSD_STEP_MS = 50;
  var SSD_MIN_MS = 50;
  var ITI_MIN_MS = 400;
  var ITI_MAX_MS = 900;
  var POST_RESPONSE_MS = 250;
  var PASS_STOP_RATE = 0.6;
  var SSRT_MIN_COMPLETED_GO = 8;
  var STAR_LEVELS = [PASS_STOP_RATE, 0.75, 0.85];

  var STORAGE_PREFIX = 'stop-signal-fa-';
  var LEVEL_KEY = STORAGE_PREFIX + 'level';
  var AGE_KEY = STORAGE_PREFIX + 'age';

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

  function stopRateOf(stopSuccess, stopFail) {
    var total = stopSuccess + stopFail;
    return total > 0 ? stopSuccess / total : 0;
  }

  function starsOf(stopRate) {
    if (stopRate >= STAR_LEVELS[2]) { return 3; }
    if (stopRate >= STAR_LEVELS[1]) { return 2; }
    if (stopRate >= STAR_LEVELS[0]) { return 1; }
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

  function criterionOf(summary) {
    var goValues = completedGoOf(summary.goRts);
    var medianGo = median(goValues);
    var meanSsd = mean(summary.ssdUsed);
    var ssrtValid = ssrtValidOf(goValues.length, meanSsd);
    var stopRate = stopRateOf(summary.stopSuccess, summary.stopFail);
    return {
      stopRate: stopRate,
      stopSuccess: summary.stopSuccess,
      stopFail: summary.stopFail,
      completedGo: goValues.length,
      expiredGo: summary.expiredGo,
      wrongGo: summary.wrongGo,
      medianGo: medianGo,
      meanSsd: meanSsd,
      ssrt: ssrtOf(medianGo, meanSsd),
      ssrtValid: ssrtValid,
      passed: stopRate >= PASS_STOP_RATE && ssrtValid,
      stars: starsOf(stopRate)
    };
  }

  var SSCore = {
    faNum: faNum,
    LEVELS: LEVELS,
    PASS_STOP_RATE: PASS_STOP_RATE,
    SSRT_MIN_COMPLETED_GO: SSRT_MIN_COMPLETED_GO,
    STAR_LEVELS: STAR_LEVELS,
    mean: mean,
    median: median,
    stopRateOf: stopRateOf,
    starsOf: starsOf,
    ssrtOf: ssrtOf,
    ssrtValidOf: ssrtValidOf,
    criterionOf: criterionOf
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
  var sumMedian = document.getElementById('sum-median');
  var sumSsd = document.getElementById('sum-ssd');
  var sumSsrt = document.getElementById('sum-ssrt');
  var sumBest = document.getElementById('sum-best');
  var rowMedian = document.getElementById('row-median');
  var rowSsd = document.getElementById('row-ssd');
  var rowSsrt = document.getElementById('row-ssrt');
  var rowBest = document.getElementById('row-best');
  var starEls = document.querySelectorAll('#screen-finish .play-star');
  var btnStart = document.getElementById('btn-start');
  var btnAgain = document.getElementById('btn-again');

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

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }

  function ageCap() {
    if (CHILD_AGE === null) { return LEVELS.length; }
    var cap = 1;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= CHILD_AGE) { cap = i + 1; }
    }
    return cap;
  }

  function playLevelNum() {
    return Math.min(progress.unlocked, ageCap());
  }

  function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function readProgress() {
    try {
      var raw = window.localStorage.getItem(LEVEL_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') { return null; }
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1 || unlocked > LEVELS.length) { return null; }
      var stars = {};
      if (data.stars && typeof data.stars === 'object') {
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

  function level() { return LEVELS[levelIndex]; }

  function newSession() {
    return {
      phase: 'practice',
      isPractice: true,
      blockIndex: 0,
      trialIndex: 0,
      plan: [],
      ssd: level().ssdStart,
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

  function saveResult(criterion) {
    var record = {
      medianGoRt: criterion.medianGo === null ? null : Math.round(criterion.medianGo),
      meanSsd: criterion.meanSsd === null ? null : Math.round(criterion.meanSsd),
      ssrt: criterion.ssrt,
      ssrtValid: criterion.ssrtValid,
      passed: criterion.passed,
      stars: criterion.stars,
      stopRate: Math.round(criterion.stopRate * 1000) / 1000,
      stopSuccess: criterion.stopSuccess,
      stopFail: criterion.stopFail,
      completedGo: criterion.completedGo,
      expiredGo: criterion.expiredGo,
      wrongGo: criterion.wrongGo
    };
    saveStore('last', record);
    var best = loadStore('best');
    if (record.ssrtValid && (best === null || typeof best.ssrt !== 'number' || record.ssrt < best.ssrt)) {
      saveStore('best', record);
    }
  }

  function setCarDirection(direction) {
    carWrap.classList.toggle('car--left', direction === 'left');
    carWrap.classList.toggle('car--right', direction === 'right');
  }

  function showCar(visible) { carWrap.hidden = !visible; }

  function showStopSignal(visible) { stopSignalEl.hidden = !visible; }

  function pulse() {
    road.classList.remove('road--pulse');
    void road.offsetWidth;
    road.classList.add('road--pulse');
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
    for (var i = 1; i <= LEVELS.length; i++) {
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
    mapSr.textContent = 'مسیر مراحل: مرحلهٔ ' + faNum(playLevel) + ' از ' + faNum(LEVELS.length) + ' امروز';
  }

  function refreshOpen() {
    var playLevel = playLevelNum();
    openKicker.textContent = 'مرحلهٔ امروز: ' + LEVELS[playLevel - 1].title;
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

  function pickDirection() {
    var direction = Math.random() < 0.5 ? 'left' : 'right';
    if (direction === session.lastDir && session.dirRun >= 2) {
      direction = direction === 'left' ? 'right' : 'left';
    }
    session.dirRun = direction === session.lastDir ? session.dirRun + 1 : 1;
    session.lastDir = direction;
    return direction;
  }

  function startSession() {
    clearLater();
    levelIndex = playLevelNum() - 1;
    session = newSession();
    runPractice();
  }

  function runPractice() {
    session.phase = 'practice';
    session.isPractice = true;
    session.blockIndex = 0;
    session.trialIndex = 0;
    session.plan = buildBlockPlan(PRACTICE_TRIALS, 0, STOP_MIN_GAP);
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
    session.plan = buildBlockPlan(TRIALS_PER_BLOCK, STOPS_PER_BLOCK, STOP_MIN_GAP);
    setStatus('بخش ' + faNum(index) + ' از ' + faNum(level().blocks));
    hidePanel();
    later(nextTrial, 600);
  }

  function nextTrial() {
    if (session.trialIndex >= session.plan.length) {
      finishSection();
      return;
    }
    var isStop = session.plan[session.trialIndex];
    later(function () { runTrial(isStop); }, randomInt(ITI_MIN_MS, ITI_MAX_MS));
  }

  function runTrial(isStop) {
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
      }, session.ssd);
    }

    later(endTrialByWindow, level().window);
  }

  function adjustSsd(success) {
    session.ssd = success
      ? Math.min(session.ssd + SSD_STEP_MS, level().ssdMax)
      : Math.max(session.ssd - SSD_STEP_MS, SSD_MIN_MS);
  }

  function endTrialAfterResponse(choice) {
    session.active = false;
    clearLater();

    if (session.isStop) {
      session.stopFail += 1;
      session.ssdUsed.push(session.ssd);
      adjustSsd(false);
    } else if (choice === session.direction) {
      if (!session.isPractice) { session.goRts.push(Math.round(performance.now() - session.stimTime)); }
      pulse();
    } else {
      session.wrongGo += 1;
    }

    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, POST_RESPONSE_MS);
  }

  function endTrialByWindow() {
    if (!session.active) { return; }
    session.active = false;
    clearLater();

    if (session.isStop) {
      session.stopSuccess += 1;
      session.ssdUsed.push(session.ssd);
      adjustSsd(true);
      pulse();
    } else {
      session.noResponseGo += 1;
    }

    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, randomInt(ITI_MIN_MS, ITI_MAX_MS));
  }

  function finishSection() {
    showCar(false);
    showStopSignal(false);
    setStatus('');

    if (session.phase === 'practice') {
      showPanel([
        'تمرین تمام شد. حالا بازی اصلی شروع می‌شود: گاهی کمی بعد از ماشین، دایرهٔ آبی «س» روشن می‌شود؛ آن لحظه دستت را نگه دار و هیچ دکمه‌ای را لمس نکن.',
        'هر وقت آماده بودی، «ادامه» را لمس کن.'
      ], 'ادامه', function () { startBlock(1); });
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

  function finishSession() {
    session.phase = 'end';

    var criterion = criterionOf({
      goRts: session.goRts,
      ssdUsed: session.ssdUsed,
      stopSuccess: session.stopSuccess,
      stopFail: session.stopFail,
      expiredGo: session.noResponseGo,
      wrongGo: session.wrongGo
    });
    var medianGo = criterion.medianGo;
    var meanSsd = criterion.meanSsd;
    var ssrt = criterion.ssrt;
    var stars = criterion.stars;

    saveResult(criterion);
    var best = loadStore('best');

    var unlockedBefore = progress.unlocked;
    if (criterion.passed) {
      progress.stars[levelIndex + 1] = Math.max(progress.stars[levelIndex + 1] || 0, stars);
      if (levelIndex + 1 === progress.unlocked && progress.unlocked < LEVELS.length) {
        progress.unlocked += 1;
      }
      writeProgress(progress);
    }

    finishKicker.textContent = 'مرحلهٔ امروز: ' + level().title;
    rowMedian.hidden = medianGo === null;
    if (medianGo !== null) { sumMedian.textContent = faNum(Math.round(medianGo)) + ' میلی‌ثانیه'; }
    rowSsd.hidden = meanSsd === null;
    if (meanSsd !== null) { sumSsd.textContent = faNum(Math.round(meanSsd)) + ' میلی‌ثانیه'; }
    rowSsrt.hidden = ssrt === null;
    if (ssrt !== null) { sumSsrt.textContent = faNum(ssrt) + ' میلی‌ثانیه'; }
    rowBest.hidden = !(best !== null && typeof best.ssrt === 'number');
    if (best !== null && typeof best.ssrt === 'number') {
      sumBest.textContent = faNum(Math.round(best.ssrt)) + ' میلی‌ثانیه';
    }
    finishUnlock.hidden = !(criterion.passed && progress.unlocked > unlockedBefore && progress.unlocked <= ageCap());
    for (var i = 0; i < starEls.length; i++) {
      starEls[i].classList.toggle('is-filled', i < stars);
    }
    showScreen('finish');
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

(function () {
  'use strict';

  var LEVEL_GOALS = [64, 128, 256, 512, 1024, 2048];
  var LEVEL_KEY = 'adadkhaneh-level';
  var AGE_KEY = '2048-fa-age';

  var STAR_MOVES = { 64: [60, 110], 128: [115, 210], 256: [225, 400], 512: [435, 760], 1024: [845, 1400], 2048: [1640, 2700] };

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
  }

  function starsOf(goal, moves) {
    var t = STAR_MOVES[goal] || [999999, 999999];
    if (moves <= t[0]) { return 3; }
    if (moves <= t[1]) { return 2; }
    return 1;
  }

  function bestTileOf(container) {
    var best = 0;
    if (!container || typeof container.querySelectorAll !== 'function') { return best; }
    var nodes = container.querySelectorAll('.tile');
    for (var i = 0; i < nodes.length; i++) {
      var match = String(nodes[i].className || '').match(/tile-(\d+)/);
      if (match) {
        var value = parseInt(match[1], 10);
        if (value > best) { best = value; }
      }
    }
    return best;
  }

  function goalForLevel(level) {
    return LEVEL_GOALS[level - 1];
  }

  function buildPayload(input) {
    var data = input || {};
    return {
      schema_version: 1,
      game_slug: '2048-fa',
      level_index: data.level,
      end_state: 'completed',
      score_raw: data.score,
      age_years: data.ageYears,
      metrics: {
        best_tile: data.bestTile,
        moves_count: data.moves,
        stars: starsOf(goalForLevel(data.level), data.moves),
        passed: 1
      }
    };
  }

  var ADCore = {
    LEVEL_GOALS: LEVEL_GOALS,
    STAR_MOVES: STAR_MOVES,
    starsOf: starsOf,
    bestTileOf: bestTileOf,
    buildPayload: buildPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ADCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  function $(id) { return document.getElementById(id); }

  var openCurtain = $('dk-open');
  var finishCurtain = $('dk-finish');
  var openBtn = $('dk-start');
  var againBtn = $('dk-again');
  var kickerEl = $('dk-kicker');
  var goalLine = $('dk-goal-line');
  var mapRow = $('dk-map');
  var mapSr = $('dk-map-sr');
  var finishKicker = $('dk-finish-kicker');
  var finishUnlock = $('dk-finish-unlock');
  var starEls = finishCurtain ? finishCurtain.querySelectorAll('.play-finish__star') : [];
  var tileContainer = document.querySelector('.tile-container');

  if (!openCurtain || !finishCurtain || !openBtn || !againBtn || !kickerEl || !goalLine || !mapRow || !mapSr || !finishKicker || !finishUnlock || !tileContainer || starEls.length !== 3) {
    return;
  }

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 8 && value <= 15 ? value : null;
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
      return value >= 8 && value <= 15 ? value : null;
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

  function readProgress() {
    try {
      var raw = window.localStorage.getItem(LEVEL_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') { return null; }
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1 || unlocked > LEVEL_GOALS.length) { return null; }
      var stars = {};
      if (data.stars && typeof data.stars === 'object') {
        for (var key in data.stars) {
          var lv = Number(key);
          var st = Number(data.stars[key]);
          if (lv >= 1 && lv <= LEVEL_GOALS.length && st >= 0 && st <= 3) { stars[lv] = Math.floor(st); }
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

  var watching = false;
  var goalReached = false;
  var observer = null;
  var lastState = null;

  document.addEventListener('adadkhaneh:state', function (event) {
    var detail = event && event.detail ? event.detail : null;
    if (!detail) { return; }
    lastState = { score: detail.score, moves: detail.moves };
  });

  function buildMapRow() {
    while (mapRow.firstChild) { mapRow.removeChild(mapRow.firstChild); }
    var playLevel = Math.min(progress.unlocked, LEVEL_GOALS.length);
    for (var i = 1; i <= LEVEL_GOALS.length; i++) {
      if (i > 1) {
        var trail = document.createElement('span');
        trail.className = 'play-map__trail';
        mapRow.appendChild(trail);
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
      mapRow.appendChild(node);
    }
    mapSr.textContent = 'مسیر مراحل: مرحلهٔ ' + faNum(playLevel) + ' از ' + faNum(LEVEL_GOALS.length) + ' امروز';
  }

  function playLevelIndex() {
    return Math.min(progress.unlocked, LEVEL_GOALS.length) - 1;
  }

  function refreshOpen() {
    var goal = LEVEL_GOALS[playLevelIndex()];
    kickerEl.textContent = 'مرحلهٔ امروز: کاشی ' + faNum(goal);
    goalLine.innerHTML = 'کاشی‌های هم‌عدد را به هم برسان و کاشی <strong>' + faNum(goal) + '</strong> را بساز.';
    buildMapRow();
    openCurtain.hidden = false;
    finishCurtain.hidden = true;
    stopWatching();
  }

  function startWatching() {
    goalReached = false;
    if (observer === null) {
      observer = new MutationObserver(function () {
        checkGoal();
      });
    }
    observer.observe(tileContainer, { childList: true, subtree: true, attributes: true });
    watching = true;
  }

  function stopWatching() {
    watching = false;
    if (observer !== null) {
      observer.disconnect();
    }
  }

  function checkGoal() {
    if (!watching || goalReached) { return; }
    var goal = LEVEL_GOALS[playLevelIndex()];
    if (tileContainer.querySelector('.tile-' + goal) === null) { return; }
    goalReached = true;
    stopWatching();

    var lastMoves = (lastState && lastState.moves) || 0;
    var stars = ADCore.starsOf(goal, lastMoves);

    var levelPassed = playLevelIndex() + 1;
    var unlockedBefore = progress.unlocked;
    progress.stars[levelPassed] = Math.max(progress.stars[levelPassed] || 0, stars);
    if (levelPassed === progress.unlocked && progress.unlocked < LEVEL_GOALS.length) {
      progress.unlocked += 1;
    }
    writeProgress(progress);

    finishKicker.textContent = 'مرحلهٔ امروز: کاشی ' + faNum(goal);
    finishUnlock.hidden = !(progress.unlocked > unlockedBefore);
    for (var i = 0; i < starEls.length; i++) {
      if (i < stars) {
        starEls[i].classList.add('is-filled');
      } else {
        starEls[i].classList.remove('is-filled');
      }
    }
    finishCurtain.hidden = false;

    window.ArcadeBridge && window.ArcadeBridge.report(ADCore.buildPayload({ level: levelPassed, score: (lastState && lastState.score) || 0, bestTile: ADCore.bestTileOf(tileContainer), moves: lastMoves, ageYears: CHILD_AGE }));
  }

  openBtn.addEventListener('click', function () {
    openCurtain.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startWatching();
    var restartButton = document.querySelector('.restart-button');
    if (restartButton) { restartButton.click(); }
  });

  againBtn.addEventListener('click', function () {
    refreshOpen();
  });

  refreshOpen();
}());

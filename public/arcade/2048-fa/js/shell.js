(function () {
  'use strict';

  var LEVEL_GOALS = [64, 128, 256, 512, 1024, 2048];
  var LEVEL_KEY = 'adadkhaneh-level';

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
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
    checkGoal();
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

    var unlockedBefore = progress.unlocked;
    progress.stars[playLevelIndex() + 1] = Math.max(progress.stars[playLevelIndex() + 1] || 0, 3);
    if (playLevelIndex() + 1 === progress.unlocked && progress.unlocked < LEVEL_GOALS.length) {
      progress.unlocked += 1;
    }
    writeProgress(progress);

    finishKicker.textContent = 'مرحلهٔ امروز: کاشی ' + faNum(goal);
    finishUnlock.hidden = !(progress.unlocked > unlockedBefore);
    for (var i = 0; i < starEls.length; i++) {
      starEls[i].classList.add('is-filled');
    }
    finishCurtain.hidden = false;
  }

  openBtn.addEventListener('click', function () {
    openCurtain.hidden = true;
    startWatching();
    var restartButton = document.querySelector('.restart-button');
    if (restartButton) { restartButton.click(); }
  });

  againBtn.addEventListener('click', function () {
    refreshOpen();
  });

  refreshOpen();
}());

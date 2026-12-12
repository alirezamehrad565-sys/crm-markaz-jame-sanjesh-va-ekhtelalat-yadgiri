(function () {
  'use strict';

  var ROUND_DURATION = 20000;
  var ROUNDS_PER_LEVEL = 2;
  var ON_TARGET_RADIUS = 46;
  var DOT_RADIUS = 30;
  var DT_CAP = 50;
  var BETWEEN_MS = 900;
  var LS_PREFIX = 'pursuit-rotor-fa-';
  var LEVEL_KEY = LS_PREFIX + 'level';
  var AGE_KEY = LS_PREFIX + 'age';

  var LEVELS = [
    { title: 'دایره آهسته', kind: 'circle', speed: 0.18, direction: 1, startAngle: -Math.PI / 2, pathScale: 1, pass: 30, star2: 45, star3: 58, minAge: 4 },
    { title: 'دایره تندتر', kind: 'circle', speed: 0.38, direction: -1, startAngle: Math.PI / 2, pathScale: 1, pass: 26, star2: 41, star3: 54, minAge: 4 },
    { title: 'مربع آرام', kind: 'square', speed: 0.2, direction: 1, pathScale: 1, pass: 25, star2: 39, star3: 52, minAge: 6 },
    { title: 'مثلث آرام', kind: 'triangle', speed: 0.2, direction: 1, pathScale: 1, pass: 23, star2: 36, star3: 48, minAge: 7 },
    { title: 'مربع تند', kind: 'square', speed: 0.34, direction: -1, pathScale: 1, pass: 21, star2: 33, star3: 45, minAge: 7 },
    { title: 'مثلث تند', kind: 'triangle', speed: 0.34, direction: -1, pathScale: 1, pass: 19, star2: 30, star3: 42, minAge: 8 },
    { title: 'مسیر هشت', kind: 'eight', speed: 0.22, direction: 1, startAngle: 0, xScale: 1, yScale: 0.52, pass: 17, star2: 27, star3: 39, minAge: 8 },
    { title: 'هشتِ تند', kind: 'eight', speed: 0.34, direction: -1, startAngle: 0, xScale: 1, yScale: 0.52, pass: 15, star2: 24, star3: 36, minAge: 9 },
    { title: 'مسیر قهرمان', kind: 'eight', speed: 0.42, direction: 1, startAngle: 0, xScale: 1, yScale: 0.62, pass: 13, star2: 22, star3: 33, minAge: 10 },
    { title: 'هشتِ تندتر', kind: 'eight', speed: 0.46, direction: -1, startAngle: 0, xScale: 1, yScale: 0.62, pass: 12, star2: 20, star3: 30, minAge: 10 },
    { title: 'چرخهٔ اسطوره‌ها', kind: 'eight', speed: 0.5, direction: 1, startAngle: Math.PI / 2, xScale: 1, yScale: 0.7, pass: 11, star2: 18, star3: 27, minAge: 10 },
    { title: 'چرخهٔ بی‌همتا', kind: 'eight', speed: 0.54, direction: -1, startAngle: Math.PI / 2, xScale: 1, yScale: 0.7, pass: 10, star2: 17, star3: 25, minAge: 11 },
    { title: 'چرخهٔ افسانه', kind: 'eight', speed: 0.58, direction: 1, startAngle: 0, xScale: 1, yScale: 0.7, pass: 9, star2: 15, star3: 23, minAge: 12 }
  ];

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  var CHILD_MAX_AGE = 7;
  var CHILD_PASS_LEVEL1 = 22;

  function passThreshold(levelIndex, age) {
    if (levelIndex === 0 && age !== null && age !== undefined && age <= CHILD_MAX_AGE) {
      return CHILD_PASS_LEVEL1;
    }
    return LEVELS[levelIndex].pass;
  }

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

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
      var q = new URLSearchParams(window.location.search).get('age');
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

    function polygonVerts(cfg, usableRadius) {
    var R = usableRadius * (cfg.pathScale || 1);
    if (cfg.kind === 'square') {
      var a = R / Math.SQRT2;
      return [[a, a], [-a, a], [-a, -a], [a, -a]];
    }
    var verts = [];
    for (var k = 0; k < 3; k++) {
      var ang = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
      verts.push([R * Math.cos(ang), R * Math.sin(ang)]);
    }
    return verts;
  }

  function polygonAt(cfg, elapsedMs, cx, cy, usableRadius) {
    var verts = polygonVerts(cfg, usableRadius);
    var R = usableRadius * (cfg.pathScale || 1);
    var per = 0;
    var segs = [];
    for (var i = 0; i < verts.length; i++) {
      var p1 = verts[i];
      var p2 = verts[(i + 1) % verts.length];
      var len = Math.sqrt((p2[0] - p1[0]) * (p2[0] - p1[0]) + (p2[1] - p1[1]) * (p2[1] - p1[1]));
      segs.push([p1, p2, len]);
      per += len;
    }
    var seconds = elapsedMs / 1000;
    var linear = 2 * Math.PI * R * cfg.speed;
    var d = (seconds * linear * cfg.direction) % per;
    if (d < 0) { d += per; }
    for (var j = 0; j < segs.length; j++) {
      var s = segs[j];
      if (d <= s[2]) {
        var f = d / s[2];
        return { x: cx + s[0][0] + (s[1][0] - s[0][0]) * f, y: cy + s[0][1] + (s[1][1] - s[0][1]) * f };
      }
      d -= s[2];
    }
    return { x: cx + verts[0][0], y: cy + verts[0][1] };
  }

  function targetAt(cfg, elapsedMs, cx, cy, usableRadius) {
    var seconds = elapsedMs / 1000;

    if (cfg.kind === 'circle') {
      var angle = cfg.startAngle + (cfg.direction * seconds) * 2 * Math.PI * cfg.speed;
      var r = usableRadius * cfg.pathScale;
      return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    }

    if (cfg.kind === 'square' || cfg.kind === 'triangle') {
      return polygonAt(cfg, elapsedMs, cx, cy, usableRadius);
    }

    var theta = cfg.startAngle + (cfg.direction * seconds) * 2 * Math.PI * cfg.speed;
    return {
      x: cx + usableRadius * cfg.xScale * Math.sin(theta),
      y: cy + usableRadius * cfg.yScale * Math.sin(2 * theta)
    };
  }

  function isOnTarget(px, py, tx, ty) {
    if (px === null || py === null) { return false; }
    var dx = px - tx;
    var dy = py - ty;
    return Math.sqrt(dx * dx + dy * dy) <= ON_TARGET_RADIUS;
  }

  function distanceTo(px, py, tx, ty) {
    if (px === null || py === null) { return null; }
    var dx = px - tx;
    var dy = py - ty;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function createTracker() {
    return {
      timeOnTarget: 0,
      elapsed: 0,
      step: function (dtMs, px, py, tx, ty) {
        var dt = clamp(dtMs, 0, DT_CAP);
        this.elapsed += dt;
        if (isOnTarget(px, py, tx, ty)) {
          this.timeOnTarget += dt;
        }
      },
      percent: function () {
        if (ROUND_DURATION <= 0) { return 0; }
        return Math.round((this.timeOnTarget / ROUND_DURATION) * 100);
      }
    };
  }

  function buildPayload(input) {
    var data = input || {};
    var results = data.results || [];
    return {
      schema_version: 1,
      game_slug: 'pursuit-rotor-fa',
      level_index: data.levelIndex,
      end_state: 'completed',
      score_raw: data.mean,
      age_years: data.ageYears,
      metrics: {
        pr_on_target_mean: data.mean,
        pr_on_target_round1: results.length > 0 ? results[0] : null,
        pr_on_target_round2: results.length > 1 ? results[1] : null,
        stars: data.stars,
        passed: data.passed
      }
    };
  }

  var PRCore = {
    faNum: faNum,
    LEVELS: LEVELS,
    ROUND_DURATION: ROUND_DURATION,
    ON_TARGET_RADIUS: ON_TARGET_RADIUS,
    DOT_RADIUS: DOT_RADIUS,
    passThreshold: passThreshold,
    targetAt: targetAt,
    polygonVerts: polygonVerts,
    polygonAt: polygonAt,
    isOnTarget: isOnTarget,
    distanceTo: distanceTo,
    createTracker: createTracker,
    entryLevelNum: entryLevelNum,
    buildPayload: buildPayload
  };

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
    } catch (e) {
      return null;
    }
  }

  function writeProgress(progress) {
    try {
      window.localStorage.setItem(LEVEL_KEY, JSON.stringify(progress));
    } catch (e) {
      return;
    }
  }

  function loadBest() {
    try {
      var raw = window.localStorage.getItem(LS_PREFIX + 'best');
      var v = raw ? Number(raw) : NaN;
      return isFinite(v) ? v : null;
    } catch (e) { return null; }
  }

  function saveBest(avg) {
    try {
      var prev = loadBest();
      if (prev === null || avg > prev) {
        window.localStorage.setItem(LS_PREFIX + 'best', String(avg));
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  var progress = readProgress() || { unlocked: 1, stars: {} };

  function initGame() {
    var canvas = document.getElementById('rotor-canvas');
    if (!canvas || !canvas.getContext) { return; }

    var reduceMotion = false;
    try {
      if (window.matchMedia) {
        reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
    } catch (e) {
      reduceMotion = false;
    }

    var ctx = canvas.getContext('2d');
    var hintEl = document.getElementById('board-hint');
    var screens = {
      open: document.getElementById('screen-open'),
      play: document.getElementById('screen-play'),
      finish: document.getElementById('screen-finish')
    };
    var levelMap = document.getElementById('level-map');
    var mapSr = document.getElementById('map-sr');
    var openKicker = document.getElementById('open-kicker');
    var finishKicker = document.getElementById('finish-kicker');
    var finishMsg = document.getElementById('finish-msg');
    var bestEl = document.getElementById('best-line');
    var finishUnlock = document.getElementById('finish-unlock');
    var starEls = document.querySelectorAll('#screen-finish .play-star');
    var roundLabel = document.getElementById('round-label');
    var btnStart = document.getElementById('btn-start');
    var btnAgain = document.getElementById('btn-again');

    var cssSize = 480;
    var centerX = 240;
    var centerY = 240;
    var usableRadius = 170;

    var state = 'open';
    var levelIndex = 0;
    var roundIdx = 0;
    var tracker = createTracker();
    var results = [];
    var trail = [];
    var pointerX = null;
    var pointerY = null;
    var activePointerId = null;
    var startTime = 0;
    var lastFrameTime = 0;

    function level() { return LEVELS[levelIndex]; }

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
      mapSr.textContent = 'مسیر مراحل: مرحله ' + faNum(playLevel) + ' از ' + faNum(LEVELS.length) + ' امروز';
    }

    function refreshOpen() {
      var playLevel = playLevelNum();
      openKicker.textContent = 'مرحله امروز: ' + LEVELS[playLevel - 1].title;
      buildMapRow();
      showScreen('open');
    }

    function resizeCanvas() {
      var frame = canvas.closest('.container') || canvas.parentNode;
      var avail;
      if (window.innerWidth > window.innerHeight) {
        avail = Math.min(frame.clientWidth - 28, window.innerHeight * 0.86);
      } else {
        avail = Math.min(frame.clientWidth - 28, window.innerHeight * 0.62);
      }
      cssSize = Math.max(240, Math.floor(avail));
      canvas.width = cssSize;
      canvas.height = cssSize;
      canvas.style.width = cssSize + 'px';
      canvas.style.height = cssSize + 'px';
      centerX = cssSize / 2;
      centerY = cssSize / 2;
      usableRadius = cssSize * 0.37;
    }

    function setHint(text) {
      if (hintEl) { hintEl.textContent = text; }
    }

    function drawPathGuide() {
      var cfg = level();
      ctx.strokeStyle = 'rgba(226, 232, 248, 0.16)';
      ctx.lineWidth = 2;
      var k, p;
      ctx.beginPath();
      if (cfg.kind === 'circle') {
        ctx.arc(centerX, centerY, usableRadius * cfg.pathScale, 0, Math.PI * 2);
      } else if (cfg.kind === 'square' || cfg.kind === 'triangle') {
        var verts = polygonVerts(cfg, usableRadius);
        ctx.moveTo(centerX + verts[0][0], centerY + verts[0][1]);
        for (k = 1; k <= verts.length; k++) {
          var v = verts[k % verts.length];
          ctx.lineTo(centerX + v[0], centerY + v[1]);
        }
      } else {
        for (k = 0; k <= 128; k++) {
          p = targetAt(cfg, (k / 128) * 1000 / cfg.speed, centerX, centerY, usableRadius);
          if (k === 0) { ctx.moveTo(p.x, p.y); } else { ctx.lineTo(p.x, p.y); }
        }
      }
      ctx.stroke();
      if (!reduceMotion && trail.length > 1) {
        for (k = 1; k < trail.length; k++) {
          var prev = 1 - k / trail.length;
          ctx.beginPath();
          ctx.arc(trail[k][0], trail[k][1], DOT_RADIUS * 0.55 * prev, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(126, 205, 224, ' + (0.10 * prev).toFixed(3) + ')';
          ctx.fill();
        }
      }
    }

    function drawFrame(now) {
      var tx;
      var ty;
      var elapsed;
      var cfg = level();

      if (state === 'running') {
        elapsed = now - startTime;
        var p = targetAt(cfg, elapsed, centerX, centerY, usableRadius);
        tx = p.x; ty = p.y;
      } else {
        elapsed = 0;
        var ps = targetAt(cfg, 0, centerX, centerY, usableRadius);
        tx = ps.x; ty = ps.y;
      }

      ctx.clearRect(0, 0, cssSize, cssSize);
      drawPathGuide();

      var dist = distanceTo(pointerX, pointerY, tx, ty);
      var on = isOnTarget(pointerX, pointerY, tx, ty);
      var glow = dist === null ? 0 : clamp(1 - dist / (ON_TARGET_RADIUS * 1.8), 0, 1);
      if (on) { glow = 1; }

      var pulse = 0;
      if (!reduceMotion && state !== 'running') {
        pulse = 0.5 + 0.5 * Math.sin(now / 450);
      }

      if (!reduceMotion && state === 'running') {
        trail.push([tx, ty]);
        if (trail.length > 12) { trail.shift(); }
      } else {
        trail.length = 0;
      }

      ctx.save();
      ctx.shadowColor = on ? 'rgba(255, 205, 110, 0.95)' : 'rgba(126, 205, 224, 0.65)';
      ctx.shadowBlur = (14 + 30 * glow + 8 * pulse) * (reduceMotion ? 0.6 : 1);
      ctx.beginPath();
      ctx.arc(tx, ty, DOT_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = on ? 'rgb(255, 216, 133)' : 'rgb(133, 205, 224)';
      ctx.fill();
      ctx.restore();

      if (activePointerId !== null) {
        ctx.save();
        ctx.shadowColor = on ? 'rgba(255, 205, 110, 0.9)' : 'rgba(126, 205, 224, 0.7)';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(tx, ty, DOT_RADIUS + 12, 0, Math.PI * 2);
        ctx.strokeStyle = on ? 'rgba(255, 216, 133, 0.95)' : 'rgba(133, 205, 224, 0.85)';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
        if (on) {
          ctx.beginPath();
          ctx.arc(tx, ty, DOT_RADIUS * 0.55, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
          ctx.fill();
        }
      }

      ctx.beginPath();
      ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    }

    function loop(now) {
      if (state === 'running') {
        var dt = lastFrameTime ? (now - lastFrameTime) : 16;
        lastFrameTime = now;
        var p = targetAt(level(), now - startTime, centerX, centerY, usableRadius);
        tracker.step(dt, pointerX, pointerY, p.x, p.y);

        if (now - startTime >= ROUND_DURATION) {
          finishRound();
        }
      }

      drawFrame(now);
      window.requestAnimationFrame(loop);
    }

    function finishRound() {
      results[roundIdx] = tracker.percent();
      roundIdx += 1;
      tracker = createTracker();
      lastFrameTime = 0;
      state = 'between';

      if (roundIdx < ROUNDS_PER_LEVEL) {
        window.setTimeout(function () {
          if (state === 'between') {
            state = 'ready';
            roundLabel.textContent = 'دور ' + faNum(roundIdx + 1) + ' از ' + faNum(ROUNDS_PER_LEVEL);
            setHint('برای شروع دور ' + faNum(roundIdx + 1) + '، نقطه نورانی را با انگشت بگیر.');
          }
        }, BETWEEN_MS);
        return;
      }
      finishLevel();
    }

    function finishLevel() {
      state = 'done';
      var mean = 0;
      var i;
      for (i = 0; i < results.length; i++) { mean += results[i]; }
      mean = Math.round(mean / results.length);

      var lv = level();
      var passLine = passThreshold(levelIndex, CHILD_AGE);
      var stars = 0;
      if (mean >= passLine) {
        stars = 1;
        if (mean >= lv.star2) { stars = 2; }
        if (mean >= lv.star3) { stars = 3; }
      }

      var unlockedBefore = progress.unlocked;
      if (stars > 0) {
        progress.stars[levelIndex + 1] = Math.max(progress.stars[levelIndex + 1] || 0, stars);
        if (levelIndex + 1 === progress.unlocked && progress.unlocked < LEVELS.length) {
          progress.unlocked += 1;
        }
        writeProgress(progress);
      }

      if (bestEl) {
        var isNewBest = saveBest(mean);
        bestEl.hidden = false;
        bestEl.textContent = isNewBest
          ? 'بهترین همراهی تو تا امروز هم تازه شد: ' + faNum(mean) + '٪.'
          : 'بهترین همراهی تو تا امروز: ' + faNum(loadBest()) + '٪.';
      }

      finishKicker.textContent = 'مرحله امروز: ' + lv.title;
      if (stars === 3) {
        finishMsg.textContent = 'تمام شد؛ همراهی‌ات با نور عالی بود.';
      } else if (stars === 2) {
        finishMsg.textContent = 'تمام شد؛ همراهی خوبی با نور داشتی.';
      } else if (stars === 1) {
        finishMsg.textContent = 'تمام شد؛ کاری که کردی خوب بود.';
      } else {
        finishMsg.textContent = 'تمرین تمام شد؛ هر مسیر یک فرصت تازه است.';
      }
      finishUnlock.hidden = !(stars > 0 && progress.unlocked > unlockedBefore && progress.unlocked <= ageCap());
      for (i = 0; i < starEls.length; i++) {
        starEls[i].classList.toggle('is-filled', i < stars);
      }
      window.ArcadeBridge && window.ArcadeBridge.report(PRCore.buildPayload({
        mean: mean,
        results: results,
        stars: stars,
        passed: stars > 0 ? 1 : 0,
        levelIndex: levelIndex + 1,
        ageYears: CHILD_AGE
      }));
      showScreen('finish');
    }

    function startLevel() {
      levelIndex = playLevelNum() - 1;
      results = [];
      roundIdx = 0;
      tracker = createTracker();
      state = 'ready';
      lastFrameTime = 0;
      pointerX = null;
      pointerY = null;
      activePointerId = null;
      trail.length = 0;
      roundLabel.textContent = 'دور ' + faNum(1) + ' از ' + faNum(ROUNDS_PER_LEVEL);
      setHint('نقطه نورانی را با انگشت بگیر و نگه دار.');
      showScreen('play');
    }

    function invalidateRunningRound() {
      state = 'ready';
      tracker = createTracker();
      lastFrameTime = 0;
      pointerX = null;
      pointerY = null;
      activePointerId = null;
      trail.length = 0;
      roundLabel.textContent = 'دور ' + faNum(roundIdx + 1) + ' از ' + faNum(ROUNDS_PER_LEVEL);
      setHint('برای شروع دوباره این دور، نقطه نورانی را با انگشت بگیر.');
    }

    function onVisibilityChange() {
      if (!document.hidden || state !== 'running') { return; }
      invalidateRunningRound();
    }

    function pointerPos(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (cssSize / rect.width),
        y: (e.clientY - rect.top) * (cssSize / rect.height)
      };
    }

    function onPointerDown(e) {
      e.preventDefault();
      if (activePointerId !== null) { return; }
      var pos = pointerPos(e);
      pointerX = pos.x;
      pointerY = pos.y;
      activePointerId = e.pointerId;

      try { canvas.setPointerCapture(e.pointerId); } catch (err) {
      }

      if (state === 'ready') {
        var p = targetAt(level(), 0, centerX, centerY, usableRadius);
        if (isOnTarget(pos.x, pos.y, p.x, p.y)) {
          window.ArcadeBridge && window.ArcadeBridge.begin();
          state = 'running';
          startTime = performance.now();
          lastFrameTime = 0;
          tracker = createTracker();
          setHint('همراه نور برو.');
        }
      }
    }

    function onPointerMove(e) {
      if (e.pointerId !== activePointerId) { return; }
      var pos = pointerPos(e);
      pointerX = pos.x;
      pointerY = pos.y;
    }

    function onPointerUp(e) {
      if (e.pointerId !== activePointerId) { return; }
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {
      }
      activePointerId = null;
      pointerX = null;
      pointerY = null;
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    if (btnStart) { btnStart.addEventListener('click', startLevel); }
    if (btnAgain) { btnAgain.addEventListener('click', function () { window.ArcadeBridge && window.ArcadeBridge.begin(); refreshOpen(); }); }

    document.addEventListener('visibilitychange', onVisibilityChange);

    function toLandscapeSafely() {
      try {
        if (window.screen && window.screen.orientation && window.screen.orientation.lock) {
          window.screen.orientation.lock('landscape').catch(function () {});
        }
      } catch (e) {  }
    }
    document.body.setAttribute('data-land', '1');
    toLandscapeSafely();
    function onOrientationFlip() {
      var veil = document.querySelector('.rotate-veil');
      var portrait = window.innerHeight > window.innerWidth;
      if (veil) { veil.hidden = !portrait; }
      if (portrait && state === 'running') { invalidateRunningRound(); }
    }
    window.addEventListener('resize', onOrientationFlip);

    window.addEventListener('resize', function () {
      resizeCanvas();
    });

    resizeCanvas();
    onOrientationFlip();
    refreshOpen();
    window.requestAnimationFrame(loop);
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.PursuitRotor = PRCore;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initGame);
    } else {
      initGame();
    }
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PRCore;
  }
}());

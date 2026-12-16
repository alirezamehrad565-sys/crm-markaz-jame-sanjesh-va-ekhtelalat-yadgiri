(function () {
  'use strict';

  /* لایه نمایش «آینه‌های پنهان» — SVG و DOM خالص، بدون وابستگی
     منطق بازی از PinballCore (پورت وفادار open-pinball-recall) می‌آید؛ اینجا فقط صحنه،
     زمان‌بندی نمایش آینه‌ها و انیمیشن توپ است. ریتم خودپایه: پس از هر دور، دیدن مسیر و
     زدن «دور بعد» با کودک است — هیچ شمارنده فشار و هیچ نمره درصدی روی چهره کودک نیست. */

  var C = window.PinballCore;

  function byId(id) {
    return document.getElementById(id);
  }

  var NS_SVG = 'http://www.w3.org/2000/svg';
  var SIDE = 48;
  var CELLS_PER_SECOND = 6;

  var NS = 'pinball-recall-fa-';

  function storeGet(key) {
    try {
      return window.localStorage.getItem(NS + key);
    } catch (e) {
      return null;
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(NS + key, String(value));
    } catch (e) {
      return;
    }
  }

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(NS_SVG, tag);
    for (var key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key)) {
        el.setAttribute(key, attrs[key]);
      }
    }
    return el;
  }

  /* چرخش پیکان ورود — همان نگاشت منبع trigonometricRotationFromDirection */
  var ARROW_ROTATION = { up: 180, down: 0, left: 90, right: -90 };

  var state = {
    phase: 'intro',
    round: null,
    progress: null,
    guess: null,
    raf: null,
    viewTimer: null,
    viewTick: null,
    played: 0,
    hits: 0,
    misses: 0,
    bestSize: 0,
    bestBumpers: 0
  };

  function clearTimers() {
    if (state.raf !== null) {
      cancelAnimationFrame(state.raf);
      state.raf = null;
    }
    if (state.viewTimer !== null) {
      clearTimeout(state.viewTimer);
      state.viewTimer = null;
    }
    if (state.viewTick !== null) {
      clearInterval(state.viewTick);
      state.viewTick = null;
    }
  }

  function setPhase(phase) {
    state.phase = phase;
    byId('pb-root').setAttribute('data-phase', phase);
  }

  function showPanel(name) {
    byId('panel-intro').hidden = name !== 'intro';
    byId('panel-game').hidden = name !== 'game';
    byId('panel-summary').hidden = name !== 'summary';
    byId('next-btn').hidden = name !== 'game';
    byId('early-finish-btn').hidden = name !== 'game' || state.played < 1;
  }

  /* ---------- ساخت صحنه SVG ---------- */

  function buildScene() {
    var size = state.round.size;
    var total = (size + 2) * SIDE;
    var board = byId('pb-board');
    board.setAttribute('viewBox', '0 0 ' + total + ' ' + total);
    board.innerHTML = '';

    board.appendChild(svgEl('rect', {
      x: 0, y: 0, width: total, height: total, rx: 14,
      'class': 'pb-frame'
    }));

    var slates = svgEl('g', { 'class': 'pb-slates' });
    var kx;
    var ky;
    for (ky = 0; ky < size; ky++) {
      for (kx = 0; kx < size; kx++) {
        slates.appendChild(svgEl('rect', {
          x: (kx + 1) * SIDE - 1,
          y: (ky + 1) * SIDE - 1,
          width: SIDE - 2,
          height: SIDE - 2,
          rx: 6
        }));
      }
    }
    board.appendChild(slates);

    var ring = svgEl('g', { 'class': 'pb-ring' });
    var radius = Math.floor((2 * SIDE) / 7);
    var k;
    for (k = 0; k < size; k++) {
      ring.appendChild(indicator(k + 1, 0, radius));
      ring.appendChild(indicator(k + 1, size + 1, radius));
      ring.appendChild(indicator(0, k + 1, radius));
      ring.appendChild(indicator(size + 1, k + 1, radius));
    }
    board.appendChild(ring);

    board.appendChild(svgEl('g', { 'class': 'pb-trail', id: 'pb-trail' }));
    board.appendChild(svgEl('g', { 'class': 'pb-bumpers', id: 'pb-bumpers' }));
    board.appendChild(svgEl('g', { 'class': 'pb-entry-layer', id: 'pb-arrow' }));
    board.appendChild(svgEl('g', { id: 'pb-ball-layer' }));
    board.appendChild(svgEl('g', { id: 'pb-disk' }));

    renderBumpers();
    renderArrow();
  }

  function indicator(x, y, radius) {
    var g = svgEl('g', {
      transform: 'translate(' + (Math.floor(SIDE / 2) + x * SIDE) + ' ' + (Math.floor(SIDE / 2) + y * SIDE) + ')'
    });
    /* موج ۱.۲۷.۱۷۰ — هدف لمسی (حکم مهم تیم ممیزی): دایره شفاف بزرگ‌تر زیر نشانگر؛
       شعاع ۲۴ واحد viewBox ≈ قطر ۴۵px روی تخته ۳۱۳px — کف ۴۴px لمس مرکز.
       data-x/data-y مثل نشانگر تا closest(حکمه دوکلاسه) همان خروج را می‌گیرد. */
    g.appendChild(svgEl('circle', {
      r: 24,
      cx: 0, cy: 0,
      'class': 'pb-indicator-hit',
      'data-x': x,
      'data-y': y
    }));
    g.appendChild(svgEl('circle', {
      r: radius,
      cx: 0, cy: 0,
      'class': 'pb-indicator',
      'data-x': x,
      'data-y': y
    }));
    return g;
  }

  function renderBumpers() {
    var layer = byId('pb-bumpers');
    layer.innerHTML = '';
    var width = (4 * SIDE) / 5;
    var height = SIDE / 8;
    state.round.bumperArray.forEach(function (bumper, index) {
      var cx = SIDE / 2 + (bumper.x + 1) * SIDE;
      var cy = SIDE / 2 + (bumper.y + 1) * SIDE;
      var rotation = bumper.direction === 'diagonalDown' ? 45 : -45;
      var g = svgEl('g', {
        transform: 'translate(' + cx + ' ' + cy + ') rotate(' + rotation + ')',
        'class': 'pb-bumper-g',
        'data-bumper': index
      });
      g.appendChild(svgEl('rect', {
        x: -width / 2, y: -height / 2, width: width, height: height, rx: SIDE / 8,
        'class': 'pb-bumper'
      }));
      layer.appendChild(g);
    });
  }

  function renderArrow() {
    var layer = byId('pb-arrow');
    layer.innerHTML = '';
    var start = state.round.start;
    var width = SIDE * 0.7;
    var height = SIDE * 0.45;
    var cx = (start.x + 0.5) * SIDE;
    var cy = (start.y + 0.5) * SIDE;
    var g = svgEl('g', {
      transform: 'translate(' + cx + ' ' + cy + ') rotate(' + ARROW_ROTATION[start.direction] + ')',
      'class': 'pb-entry'
    });
    var polygon = width / 2 + ' 0, 0 ' + height + ', ' + (-width / 2) + ' 0';
    g.appendChild(svgEl('polygon', {
      points: polygon,
      'class': 'pb-entry-shape'
    }));
    layer.appendChild(g);
  }

  function trailDot(mark, direction, dotRadius) {
    var delta = C.moveFromDirection(direction);
    return svgEl('circle', {
      cx: SIDE * (mark.x + 0.5 + delta.x / 4),
      cy: SIDE * (mark.y + 0.5 + delta.y / 4),
      r: dotRadius,
      'class': 'pb-trail-dot'
    });
  }

  function renderTrailDots(trailLayer, visibleCount, frac) {
    trailLayer.innerHTML = '';
    var dotRadius = Math.floor(SIDE / 8);
    var count = visibleCount === null ? state.round.trail.length : visibleCount;
    for (var i = 0; i < count; i++) {
      var mark = state.round.trail[i];
      var showIn = visibleCount === null || i < visibleCount - 1 || frac >= 0.25;
      var showOut = visibleCount === null || i < visibleCount - 1 || frac >= 0.75;
      if (showIn) {
        trailLayer.appendChild(trailDot(mark, mark.in, dotRadius));
      }
      if (showOut) {
        trailLayer.appendChild(trailDot(mark, mark.out, dotRadius));
      }
    }
  }

  function ballPositionAt(journey) {
    var index = Math.min(Math.floor(journey), state.round.trail.length - 1);
    var mark = state.round.trail[index];
    var frac = journey - index;
    var diff = Math.abs(frac - 0.5);
    var direction = frac < 0.5 ? mark.in : mark.out;
    var delta = C.moveFromDirection(direction);
    return {
      x: (mark.x + 0.5 + delta.x * diff) * SIDE,
      y: (mark.y + 0.5 + delta.y * diff) * SIDE
    };
  }

  function drawBall(x, y) {
    var layer = byId('pb-ball-layer');
    layer.innerHTML = '';
    var radius = Math.floor(SIDE / 3);
    layer.appendChild(svgEl('circle', {
      cx: x, cy: y, r: radius, 'class': 'pb-ball'
    }));
  }

  function drawDisk(good, guess) {
    var layer = byId('pb-disk');
    layer.innerHTML = '';
    if (!guess) {
      return;
    }
    var indicatorRadius = Math.floor((2 * SIDE) / 7);
    var radius = good ? Math.floor(SIDE / 3) : indicatorRadius - Math.floor(indicatorRadius / 5);
    layer.appendChild(svgEl('circle', {
      cx: SIDE * (guess.x + 0.5),
      cy: SIDE * (guess.y + 0.5),
      r: radius,
      'class': good ? 'pb-disk-good' : 'pb-disk-bad'
    }));
  }

  /* ---------- فازها ---------- */

  function startRound() {
    clearTimers();
    var random = C.makeRandom(C.newSeed());
    state.round = C.createGame(state.progress.size, state.progress.bumperCount, random);
    state.guess = null;
    setPhase('view');
    buildScene();
    showPanel('game');
    byId('next-btn').hidden = true;
    byId('early-finish-btn').hidden = state.played < 1;

    var total = C.bumperViewTimeMs(state.round.bumperCount);
    var beganAt = Date.now();
    var chip = byId('status-memo');
    chip.textContent = 'به‌خاطر بسپار… ' + faNum(Math.ceil(total / 1000));
    state.viewTick = setInterval(function () {
      var left = Math.max(0, total - (Date.now() - beganAt));
      chip.textContent = 'به‌خاطر بسپار… ' + faNum(Math.ceil(left / 1000));
    }, 250);
    state.viewTimer = setTimeout(function () {
      clearTimers();
      toGuess();
    }, total);

    byId('status-round').textContent =
      'دور ' + faNum(state.played + 1) + ' از ' + faNum(C.DEFAULT_ROUND_COUNT);
    byId('status-score').textContent = 'امتیاز ' + faNum(state.progress.score);
  }

  function toGuess() {
    setPhase('guess');
    byId('status-memo').textContent = 'توپ از کجا بیرون می‌آید؟ جای خروج را لمس کن.';
  }

  function onIndicatorTap(x, y) {
    if (state.phase !== 'guess') {
      return;
    }
    state.guess = { x: x, y: y };
    setPhase('result');
    byId('status-memo').textContent = 'مسیر را دنبال کن…';
    animateTrail();
  }

  function bumperIndexOf(mark) {
    for (var i = 0; i < state.round.bumperArray.length; i++) {
      var b = state.round.bumperArray[i];
      if (b.x === mark.x - 1 && b.y === mark.y - 1) {
        return i;
      }
    }
    return -1;
  }

  function animateTrail() {
    var trailLength = state.round.trail.length;
    var journey = 0;
    var lastAt = null;
    var revealed = {};
    var p0 = ballPositionAt(0);
    drawBall(p0.x, p0.y);

    var step = function (now) {
      if (lastAt === null) {
        lastAt = now;
      }
      var dt = Math.min(64, now - lastAt);
      lastAt = now;
      journey += (dt * CELLS_PER_SECOND) / 1000;
      if (journey >= trailLength - 0.5) {
        finishAnimation();
        return;
      }
      var index = Math.floor(journey);
      var frac = journey - index;
      var mark = state.round.trail[index];
      if (frac >= 0.5 && !revealed[index] && mark.in !== C.opposite(mark.out)) {
        revealed[index] = true;
        var shape = byId('pb-bumpers').querySelector('[data-bumper="' + bumperIndexOf(mark) + '"]');
        if (shape) {
          shape.classList.add('pb-bumper--on');
        }
      }
      var p = ballPositionAt(journey);
      drawBall(p.x, p.y);
      renderTrailDots(byId('pb-trail'), index + 1, frac);
      state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
  }

  function revealAllBumpers() {
    var shapes = byId('pb-bumpers').querySelectorAll('.pb-bumper-g');
    for (var i = 0; i < shapes.length; i++) {
      shapes[i].classList.add('pb-bumper--on');
    }
  }

  function finishAnimation() {
    if (state.raf !== null) {
      cancelAnimationFrame(state.raf);
      state.raf = null;
    }
    var target = state.round.trail[state.round.trail.length - 1];
    var p = ballPositionAt(state.round.trail.length - 1 + 0.5);
    drawBall(p.x, p.y);
    renderTrailDots(byId('pb-trail'), null, null);
    var victory = state.guess !== null && target.x === state.guess.x && target.y === state.guess.y;
    drawDisk(victory, state.guess);
    revealAllBumpers();
    setPhase(victory ? 'end' : 'review');
    byId('status-memo').textContent = victory
      ? 'مسیر را درست یافتی.'
      : 'مسیر کامل را می‌بینی؛ آینه‌ها هم یک‌بار دیگر نشان داده شدند.';
    byId('next-btn').hidden = false;
    byId('next-btn').textContent = 'دور بعد';
    byId('early-finish-btn').hidden = false;
  }

  function advance() {
    if (state.phase !== 'end' && state.phase !== 'review') {
      return;
    }
    var victory = state.phase === 'end';
    state.played += 1;
    if (victory) {
      state.hits += 1;
    } else {
      state.misses += 1;
    }
    /* موج ۱.۲۸.۱۶ — گام مردود کودک ≤۷ سال نرم است (−۱ نه −۳)؛ بالای ۷ سال عین منبع */
    var progress = C.resolveRoundForAge(state.progress, victory, CHILD_AGE);
    state.bestSize = Math.max(state.bestSize, progress.size);
    state.bestBumpers = Math.max(state.bestBumpers, progress.bumperCount);
    state.progress = progress;

    if (progress.isGameOver) {
      showSummary();
      return;
    }
    startRound();
  }

  function summaryLines() {
    return [
      'در ' + faNum(state.played) + ' دور، ' + faNum(state.hits) + ' مسیر درست پیش‌گویی شد.',
      'بزرگ‌ترین تخته این دست: ' + faNum(state.bestSize) + ' در ' + faNum(state.bestSize) + ' با ' + faNum(state.bestBumpers) + ' آینه.',
      'امتیاز این دست: ' + faNum(state.progress.score) + '.'
    ];
  }

  function showSummary() {
    clearTimers();
    setPhase('summary');
    showPanel('summary');

    var report = C.buildPayload({
      rounds: Math.max(1, state.played),
      hits: state.hits,
      misses: state.misses,
      score: state.progress.score,
      bestSize: Math.max(3, state.bestSize),
      bestBumpers: Math.max(2, state.bestBumpers),
      levelIndex: Math.max(1, state.played),
      ageYears: CHILD_AGE
    });
    window.ArcadeBridge && window.ArcadeBridge.report(report);

    var best = Number(storeGet('best-score') || 0);
    if (state.progress.score > best) {
      storeSet('best-score', String(state.progress.score));
      byId('summary-best').textContent = 'رکورد این دستگاه تازه شد.';
    } else {
      byId('summary-best').textContent = best > 0 ? 'رکورد این دستگاه: ' + faNum(best) + '.' : '';
    }

    var box = byId('summary-lines');
    box.innerHTML = '';
    summaryLines().forEach(function (line) {
      var p = document.createElement('p');
      p.textContent = line;
      box.appendChild(p);
    });
    byId('summary-msg').textContent = 'تمام شد؛ کاری که کردی خوب بود.';
  }

  function backToIntro() {
    clearTimers();
    setPhase('intro');
    showPanel('intro');
    renderBest();
  }

  function renderBest() {
    var best = Number(storeGet('best-score') || 0);
    var el = byId('intro-best');
    if (best > 0) {
      el.textContent = 'رکورد این دستگاه: ' + faNum(best) + '.';
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  var AGE_KEY = 'pinball-recall-fa-age';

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

  CELLS_PER_SECOND = C.cellsPerSecondFor(CHILD_AGE);

  function newProgress() {
    /* موج ۱.۲۷.۱۷۰ — رفع off-by-one دستِ کامل (حکم مهم تیم ممیزی): هسته پین‌شده
       resolveRound هر دور remaining−۱ می‌گذارد و در remaining<=1 خلاصه می‌کند؛
       پس شروع باید DEFAULT_ROUND_COUNT+1 باشد تا دست کامل ۷ دور بازی شود و
       چیپ «دور ۷ از ۷» و pb_rounds=۷ واقعاً رخ دهند (هسته core دست‌نخورده). */
    return { size: 4, bumperCount: C.startBumperCountFor(CHILD_AGE), remaining: C.DEFAULT_ROUND_COUNT + 1, score: 0, isGameOver: false };
  }

  function init() {
    renderBest();

    byId('start-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      state.played = 0;
      state.hits = 0;
      state.misses = 0;
      state.bestSize = 0;
      state.bestBumpers = 0;
      state.progress = newProgress();
      startRound();
    });

    byId('next-btn').addEventListener('click', advance);

    byId('again-btn').addEventListener('click', backToIntro);

    byId('pb-board').addEventListener('pointerdown', function (event) {
      var target = event.target.closest('.pb-indicator, .pb-indicator-hit');
      if (!target) {
        return;
      }
      onIndicatorTap(Number(target.getAttribute('data-x')), Number(target.getAttribute('data-y')));
    });

    byId('early-finish-btn').addEventListener('click', function () {
      if (state.played >= 1 && state.progress) {
        showSummary();
      }
    });

    /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): دستِ در جریان با پنهان‌شدن برگه بی‌ثبات
       می‌شود — بدون گزارش پل؛ تایمرهای مشاهده/نتیجه با backToIntro پاک می‌شوند. الگوی چالش ده‌ثانیه ۱۷۴؛
       روی صفحه آغاز و خلاصه بی‌اثر است. */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.phase !== 'intro' && state.phase !== 'summary') {
        backToIntro();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

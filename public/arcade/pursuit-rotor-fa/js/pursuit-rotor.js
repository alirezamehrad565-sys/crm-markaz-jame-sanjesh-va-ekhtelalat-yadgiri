/*
 * دنبال‌رو (pursuit-rotor-fa) — پورت فارسی مکانیک افزونهٔ «pursuit-rotor» از
 * پروژهٔ jspsych-contrib (نویسندهٔ افزونه: Josh de Leeuw) — لایسنس MIT.
 * مکانیک پورت‌شده: مسیر چرخان نقطهٔ هدف (فرمول زاویهٔ مسیر)، شمارش زمان همراهی
 * با گام نمونه‌برداری، شروع پس از لمس نقطهٔ هدف (الگوی wait_for_start) و
 * بازخورد رنگ/درخشش هنگام همراه بودن. بقیهٔ بخش‌ها (لایهٔ نمایش، زبان فارسی،
 * ستاره‌های دورها، مسیر هشتِ لیساژو، بازخورد پیوستهٔ درخشش) بازنویسی شده‌اند.
 */
(function () {
  'use strict';

  /* ---------- ثابت‌ها ---------- */

  var ROUND_DURATION = 20000;   // هر دور ۲۰ ثانیهٔ زمان داخلی (بدون نمایش به کودک)
  var ON_TARGET_RADIUS = 36;    // فاصلهٔ مجاز انگشت تا مرکز نقطه (px)
  var DOT_RADIUS = 22;          // شعاع نقطهٔ نورانی (px)
  var DT_CAP = 50;              // سقف گام زمانی هر فریم برای شمارش (ms)
  var LS_PREFIX = 'pursuit-rotor-fa-';

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  /* ---------- ابزار ---------- */

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  /* ---------- هستهٔ خالص بازی (پورت مکانیک افزونهٔ مبنا) ----------
   * این بخش بدون DOM است تا در آزمون دودی Node هم قابل استفاده باشد.
   */

  var ROUNDS = [
    // دور ۱: دایرهٔ آرام (نزدیک به سرعت پیش‌فرض افزونهٔ مبنا: ۰٫۱۲۵ دور بر ثانیه)
    { kind: 'circle', speed: 0.18, direction: 1, startAngle: -Math.PI / 2, pathScale: 1 },
    // دور ۲: دایرهٔ تندتر، جهت مخالف
    { kind: 'circle', speed: 0.38, direction: -1, startAngle: Math.PI / 2, pathScale: 1 },
    // دور ۳: مسیر هشتِ لیساژو
    { kind: 'eight', speed: 0.22, direction: 1, startAngle: 0, xScale: 1, yScale: 0.52 }
  ];

  function targetAt(roundIdx, elapsedMs, cx, cy, usableRadius) {
    var cfg = ROUNDS[roundIdx];
    var seconds = elapsedMs / 1000;

    if (cfg.kind === 'circle') {
      // پورت مستقیم getTargetPosition افزونهٔ مبنا:
      // angle = startAngle + (direction * elapsed / 1000) * 2π * rotation_speed
      var angle = cfg.startAngle + (cfg.direction * seconds) * 2 * Math.PI * cfg.speed;
      var r = usableRadius * cfg.pathScale;
      return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    }

    // مسیر هشتِ لیساژو: x = sin(θ)، y = sin(2θ) — هشت افقی گذرنده از مرکز
    var theta = cfg.startAngle + (cfg.direction * seconds) * 2 * Math.PI * cfg.speed;
    return {
      x: cx + usableRadius * cfg.xScale * Math.sin(theta),
      y: cy + usableRadius * cfg.yScale * Math.sin(2 * theta)
    };
  }

  // پورت مستقیم منطق isOnTarget افزونهٔ مبنا: فاصله تا مرکز هدف
  function isOnTarget(px, py, tx, ty) {
    if (px === null || py === null) { return false; }
    var dx = px - tx;
    var dy = py - ty;
    return Math.sqrt(dx * dx + dy * dy) <= ON_TARGET_RADIUS;
  }

  // فاصلهٔ انگشت تا نقطه؛ برای درخشش پیوسته (نرم) استفاده می‌شود
  function distanceTo(px, py, tx, ty) {
    if (px === null || py === null) { return null; }
    var dx = px - tx;
    var dy = py - ty;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // شمارش زمان همراهی؛ به‌جای گام نمونه‌برداری ثابت افزونهٔ مبنا (sample_interval
  // = 16ms)، در اینجا dt هر فریم با سقف DT_CAP انباشته می‌شود — همان نسبت نهایی.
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

  var PRCore = {
    faNum: faNum,
    ROUNDS: ROUNDS,
    ROUND_DURATION: ROUND_DURATION,
    ON_TARGET_RADIUS: ON_TARGET_RADIUS,
    DOT_RADIUS: DOT_RADIUS,
    targetAt: targetAt,
    isOnTarget: isOnTarget,
    distanceTo: distanceTo,
    createTracker: createTracker
  };

  /* ---------- لایهٔ نمایش (فقط مرورگر) ---------- */

  function initGame() {
    var canvas = document.getElementById('rotor-canvas');
    if (!canvas || !canvas.getContext) { return; }

    var reduceMotion = false;
    try {
      if (window.matchMedia) {
        reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
    } catch (e) { /* بدون تاثیر */ }

    var ctx = canvas.getContext('2d');
    var hintEl = document.getElementById('board-hint');
    var messageEl = document.getElementById('game-message');
    var summaryEl = document.getElementById('summary-lines');
    var bestEl = document.getElementById('best-line');
    var restartEl = document.getElementById('restart-button');
    var starEls = [];
    var i;
    for (i = 0; i < ROUNDS.length; i++) {
      var el = document.querySelector('.star[data-round="' + i + '"]');
      if (el) { starEls[i] = el; }
    }

    var cssSize = 480;
    var centerX = 240;
    var centerY = 240;
    var usableRadius = 170;

    var state = 'ready';        // ready | running | between | done
    var roundIdx = 0;
    var tracker = createTracker();
    var startTime = 0;
    var lastFrameTime = 0;
    var results = [];
    var trail = [];
    var pointerX = null;
    var pointerY = null;
    var activePointerId = null;

    /* --- localStorage فقط با پیشوند اختصاصی --- */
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
      } catch (e) { /* بی‌اهمیت */ }
      return false;
    }

    /* --- اندازهٔ بوم --- */
    function resizeCanvas() {
      var wrap = canvas.parentNode;
      var avail = Math.min(wrap.clientWidth, window.innerHeight * 0.62);
      cssSize = Math.max(240, Math.floor(avail));
      canvas.width = cssSize;
      canvas.height = cssSize;
      canvas.style.width = cssSize + 'px';
      canvas.style.height = cssSize + 'px';
      centerX = cssSize / 2;
      centerY = cssSize / 2;
      usableRadius = cssSize * 0.37;
    }

    /* --- مسیر راهنما --- */
    function drawPathGuide() {
      ctx.strokeStyle = 'rgba(226, 232, 248, 0.16)';
      ctx.lineWidth = 2;
      var cfg = ROUNDS[roundIdx];
      var k, p, prev;
      ctx.beginPath();
      if (cfg.kind === 'circle') {
        ctx.arc(centerX, centerY, usableRadius * cfg.pathScale, 0, Math.PI * 2);
      } else {
        for (k = 0; k <= 128; k++) {
          p = targetAt(roundIdx, (k / 128) * 1000 / cfg.speed, centerX, centerY, usableRadius);
          if (k === 0) { ctx.moveTo(p.x, p.y); } else { ctx.lineTo(p.x, p.y); }
        }
      }
      ctx.stroke();
      // دنبالهٔ ملایم حرکت (در حالت کاهش حرکت خاموش می‌شود)
      if (!reduceMotion && trail.length > 1) {
        for (k = 1; k < trail.length; k++) {
          prev = 1 - k / trail.length;
          ctx.beginPath();
          ctx.arc(trail[k][0], trail[k][1], DOT_RADIUS * 0.55 * prev, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(126, 205, 224, ' + (0.10 * prev).toFixed(3) + ')';
          ctx.fill();
        }
      }
    }

    /* --- رسم هر فریم --- */
    function drawFrame(now) {
      var tx;
      var ty;
      var elapsed;

      if (state === 'running') {
        elapsed = now - startTime;
        var p = targetAt(roundIdx, elapsed, centerX, centerY, usableRadius);
        tx = p.x; ty = p.y;
      } else {
        // ready/between/done: نقطه در نقطهٔ شروع دور (یا دور نخست پس از پایان) می‌نشیند
        elapsed = 0;
        var ps = targetAt(roundIdx < ROUNDS.length ? roundIdx : 0, 0, centerX, centerY, usableRadius);
        tx = ps.x; ty = ps.y;
      }

      ctx.clearRect(0, 0, cssSize, cssSize);
      drawPathGuide();

      var dist = distanceTo(pointerX, pointerY, tx, ty);
      var on = isOnTarget(pointerX, pointerY, tx, ty);
      // درخشش پیوسته: هرچه نزدیک‌تر، درخشان‌تر — بدون پیام شکست
      var glow = dist === null ? 0 : clamp(1 - dist / (ON_TARGET_RADIUS * 1.8), 0, 1);
      if (on) { glow = 1; }

      var pulse = 0;
      if (!reduceMotion && state !== 'running') {
        pulse = 0.5 + 0.5 * Math.sin(now / 450); // تنفس نرم در انتظار لمس
      }

      if (!reduceMotion && state === 'running') {
        trail.push([tx, ty]);
        if (trail.length > 12) { trail.shift(); }
      } else {
        trail.length = 0;
      }

      ctx.save();
      ctx.shadowColor = on ? 'rgba(255, 205, 110, 0.95)' : 'rgba(126, 205, 224, 0.65)';
      ctx.shadowBlur = (10 + 26 * glow + 8 * pulse) * (reduceMotion ? 0.6 : 1);
      ctx.beginPath();
      ctx.arc(tx, ty, DOT_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = on ? 'rgb(255, 216, 133)' : 'rgb(133, 205, 224)';
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    }

    /* --- حلقهٔ اصلی با requestAnimationFrame (بدون کتابخانه) --- */
    function loop(now) {
      if (state === 'running') {
        var dt = lastFrameTime ? (now - lastFrameTime) : 16;
        lastFrameTime = now;
        var p = targetAt(roundIdx, now - startTime, centerX, centerY, usableRadius);
        tracker.step(dt, pointerX, pointerY, p.x, p.y);

        if (now - startTime >= ROUND_DURATION) {
          finishRound(now);
        }
      }

      drawFrame(now);
      window.requestAnimationFrame(loop);
    }

    function finishRound(now) {
      results[roundIdx] = tracker.percent();
      if (starEls[roundIdx]) { starEls[roundIdx].classList.add('done'); }
      roundIdx += 1;
      tracker = createTracker();
      lastFrameTime = 0;

      if (roundIdx >= ROUNDS.length) {
        state = 'done';
        showSummary();
      } else {
        state = 'between';
        window.setTimeout(function () {
          if (state === 'between') {
            state = 'ready';
            setHint('برای شروع دور ' + faNum(roundIdx + 1) + '، نقطهٔ نورانی را با انگشت بگیر.');
          }
        }, 900);
      }
    }

    /* --- متن راهنمای نرم --- */
    function setHint(text) {
      if (hintEl) { hintEl.textContent = text; }
    }

    /* --- پایان بازی: خنثی و مثبت --- */
    function showSummary() {
      if (!messageEl) { return; }
      var lines = [];
      var i;
      for (i = 0; i < results.length; i++) {
        lines.push('در دور ' + faNum(i + 1) + ' انگشتت ' + faNum(results[i]) + '٪ وقت همراه نور بود.');
      }
      if (summaryEl) { summaryEl.textContent = lines.join(' '); }

      var total = 0;
      for (i = 0; i < results.length; i++) { total += results[i]; }
      var avg = Math.round(total / results.length);
      if (bestEl) {
        var isNewBest = saveBest(avg);
        bestEl.hidden = false;
        bestEl.textContent = isNewBest
          ? 'بهترین همراهی تو تا امروز هم تازه شد: ' + faNum(avg) + '٪.'
          : 'بهترین همراهی تو تا امروز: ' + faNum(loadBest()) + '٪.';
      }
      messageEl.hidden = false;
    }

    /* --- رویدادهای اشاره‌گر (Pointer Events؛ بدون hover و کیبورد) --- */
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

      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* بی‌اهمیت */ }

      if (state === 'ready') {
        var p = targetAt(roundIdx, 0, centerX, centerY, usableRadius);
        if (isOnTarget(pos.x, pos.y, p.x, p.y)) {
          // الگوی wait_for_start افزونهٔ مبنا: شروع با گرفتن نقطهٔ هدف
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
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* بی‌اهمیت */ }
      activePointerId = null;
      pointerX = null;
      pointerY = null;
      // قطع شدن: بدون پیام شکست؛ مسیر به‌کار خودش ادامه می‌دهد.
    }

    function restart() {
      results = [];
      roundIdx = 0;
      tracker = createTracker();
      state = 'ready';
      lastFrameTime = 0;
      pointerX = null;
      pointerY = null;
      activePointerId = null;
      trail.length = 0;
      for (var k = 0; k < starEls.length; k++) {
        if (starEls[k]) { starEls[k].classList.remove('done'); }
      }
      if (messageEl) { messageEl.hidden = true; }
      setHint('نقطهٔ نورانی را با انگشت بگیر و نگه دار.');
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    if (restartEl) { restartEl.addEventListener('click', restart); }

    window.addEventListener('resize', function () {
      resizeCanvas();
    });

    resizeCanvas();
    setHint('نقطهٔ نورانی را با انگشت بگیر و نگه دار.');
    window.requestAnimationFrame(loop);
  }

  /* ---------- راه‌اندازی ---------- */

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.PursuitRotor = PRCore;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initGame);
    } else {
      initGame();
    }
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PRCore; // برای آزمون دودی Node
  }
}());

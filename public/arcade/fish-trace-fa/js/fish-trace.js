(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* ردیابی ماهی درخشان — پورت وفادار مبتنی بر منبع از «Glowing Fish Trace»
     مخزن freefocusgames (کامیت 4b413da؛ AGPL-3.0) با مجوز کتبی کارفرما برای اشتقاق
     از سورس با ذکر مبدأ. بخش زیر (هستهٔ خالص) ترجمهٔ یک‌به‌یک hooks/useFishEngine.ts است:
     levelParams امین منبع (ماهی/هدف/سرعت/ردگیری)، امتیاز pointsOf امین منبع، و بارنامهٔ
     پل arcade مرکز. بخش رابط (بعد از گارد window/document) ترجمهٔ GameComponent.tsx و
     SunfishSVG.tsx به vanilla است. انحراف‌های سندشده: رابط فارسی/ارقام فارسی، جلسهٔ
     سه‌دوری مرکز، بدون لیدربورد/رکورد، صفحهٔ همیشه‌روشن — docs/provenance/fish-trace-fa-source.md */

  var ROUNDS_TOTAL = 3;
  var FISH_RADIUS = 40;
  var GLOW_MS = 3500;

  function levelParams(level) {
    return {
      fishCount: Math.min(4 + level, 20),
      targetCount: Math.min(Math.max(1, 1 + Math.floor(level / 3)), 6),
      speed: Math.min(0.8 + level * 0.1, 3.0),
      trackMs: Math.min(3000 + level * 500, 10000)
    };
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  function pointsOf(correct, wrong, level, isPerfect) {
    var points = correct * 100;
    if (isPerfect) { points += level * 50; }
    return Math.max(0, points - wrong * 50);
  }

  function buildPayload(input) {
    var data = input || {};
    var hits = typeof data.hits === "number" && isFinite(data.hits) ? Math.max(0, Math.round(data.hits)) : 0;
    var wrong = typeof data.wrong === "number" && isFinite(data.wrong) ? Math.max(0, Math.round(data.wrong)) : 0;
    var missed = typeof data.missed === "number" && isFinite(data.missed) ? Math.max(0, Math.round(data.missed)) : 0;
    var level = Math.min(20, Math.max(1, Math.round(data.levelIndex || 1)));
    return {
      schema_version: 1,
      game_slug: "fish-trace-fa",
      level_index: level,
      end_state: "completed",
      score_raw: Math.min(100000, Math.max(0, Math.round(data.points || 0))),
      age_years: normalizeAge(data.ageYears),
      metrics: {
        ft_hits: hits,
        ft_wrong: wrong,
        ft_missed: missed,
        ft_rounds: Math.min(ROUNDS_TOTAL, Math.max(1, Math.round(data.rounds || ROUNDS_TOTAL))),
        ft_level: level,
        passed: data.hits >= data.missed ? 1 : 0
      }
    };
  }

  var FishTraceCore = {
    ROUNDS_TOTAL: ROUNDS_TOTAL,
    levelParams: levelParams,
    pointsOf: pointsOf,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FishTraceCore;
  }

  if (typeof window !== "undefined") {
    window.FishTraceCore = FishTraceCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ================================================================
     لایهٔ رابط — ترجمهٔ vanilla از GameComponent.tsx + SunfishSVG.tsx
     ================================================================ */

  var AGE_KEY = "fish-trace-fa-age";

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

  /* رشته‌های رابط — ترجمهٔ فارسی namespace ی games.fishTrace از پیام‌های مشترک منبع */
  var T = {
    ready: "آماده",
    title: "ردیابی ماهی درخشان",
    start: "ماهی‌های درخشان را به خاطر بسپار!",
    glowEnding: "درخشش کم‌رنگ می‌شود…",
    tracking: "دنبال ماهی‌های درخشان باش…",
    selection: "همان ماهی‌های درخشان را انتخاب کن!",
    perfect: "بی‌نقص!",
    partial: "بخشی درست",
    gameOver: "پایان بازی!",
    scorePrefix: "امتیاز:",
    round: "مرحله",
    confirm: "تأیید انتخاب",
    tryAgain: "تلاش دوباره",
    endSession: "پایان جلسه",
    settings: "تنظیمات",
    startLevel: "مرحلهٔ شروع",
    cancel: "انصراف",
    save: "ذخیره",
    finishLine: "در سه دور، {hits} ماهی هدف را درست پیدا کردی؛ نگاهت ردگیری‌گر است."
  };

  var SVG_NS = "http://www.w3.org/2000/svg";

  var INIT_DELAY_MS = 100;          /* GameComponent: setTimeout(startGame body, 100) */
  var PERFECT_ADVANCE_MS = 2000;    /* auto-advance on perfect (upstream) */
  var NEXT_LEVEL_DELAY_MS = 300;    /* upstream: setTimeout(startGame, 300) after level up */

  var els = {
    stage: document.getElementById("ft-stage"),
    svg: document.getElementById("ft-svg"),
    deco: document.getElementById("ft-deco"),
    dimmer: document.getElementById("ft-dimmer"),
    announce: document.getElementById("ft-announce"),
    announceText: document.getElementById("ft-announce-text"),
    popup: document.getElementById("ft-popup"),
    popupValue: document.getElementById("ft-popup-value"),
    phaseBadge: document.getElementById("ft-phase"),
    levelBadge: document.getElementById("ft-level"),
    scoreBadge: document.getElementById("ft-score"),
    confirmBtn: document.getElementById("ft-confirm"),
    tryBtn: document.getElementById("ft-try"),
    stopBtn: document.getElementById("ft-stop"),
    result: document.getElementById("ft-result"),
    progress: document.getElementById("ft-progress"),
    progressFill: document.getElementById("ft-progress-fill"),
    openScreen: document.getElementById("ft-open"),
    startBtn: document.getElementById("ft-start"),
    settingsBtn: document.getElementById("ft-settings"),
    dialog: document.getElementById("ft-dialog"),
    levelInput: document.getElementById("ft-level-input"),
    cancelBtn: document.getElementById("ft-cancel"),
    saveBtn: document.getElementById("ft-save"),
    finishScreen: document.getElementById("ft-finish"),
    finishMsg: document.getElementById("ft-finish-msg"),
    againBtn: document.getElementById("ft-again")
  };

  var session = {
    level: 1,
    round: 1,
    phase: "idle",
    board: { x0: 0, y0: 0, w: 640, h: 420 },
    scale: 0.42,
    fish: [],
    points: 0,
    totals: { hits: 0, wrong: 0, missed: 0 },
    isMoving: false,
    rafId: null,
    timers: [],
    lastTime: 0,
    nextPerturbTime: 0
  };

  var progress = { total: 0, start: 0, raf: null };

  var SETTINGS_KEY = "fish-trace-fa-settings";
  var settings = { startLevel: 1 };
  try {
    var rawSettings = window.localStorage.getItem(SETTINGS_KEY);
    if (rawSettings) {
      var parsedSettings = JSON.parse(rawSettings);
      if (parsedSettings && parsedSettings.startLevel) {
        settings.startLevel = Math.min(20, Math.max(1, parseInt(parsedSettings.startLevel, 10) || 1));
      }
    }
  } catch (e) { /* upstream: catch {} */ }

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) { window.clearTimeout(session.timers[i]); }
    session.timers = [];
  }

  function later(fn, ms) { session.timers.push(window.setTimeout(fn, ms)); }

  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG_NS, name);
    for (var key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key)) { node.setAttribute(key, attrs[key]); }
    }
    if (parent) { parent.appendChild(node); }
    return node;
  }

  function setPhaseBadge(text) { els.phaseBadge.textContent = text; }

  function setLevelBadge(text) { els.levelBadge.textContent = text; }

  /* ---------- SunfishSVG.tsx → vanilla (هم‌ارز دقیق مارک‌آپ و رنگ‌های وضعیت) ---------- */

  function sunfishParts(parent) {
    /* Top Fin */
    el("path", { "class": "ft-fin-fill ft-fin-top", d: "M35 30 Q45 5 65 25 Z", "stroke-linejoin": "round" }, parent);
    /* Bottom Fin */
    el("path", { "class": "ft-fin-fill ft-fin-bottom", d: "M40 70 Q50 95 65 75 Z", "stroke-linejoin": "round" }, parent);
    /* Tail */
    el("path", { "class": "ft-fin-fill ft-tail", d: "M25 50 L5 25 Q15 50 5 75 Z", "stroke-linejoin": "round" }, parent);
    /* Body layer bundled together (stripes/eyes breath together) */
    var body = el("g", { "class": "ft-body-g" }, parent);
    el("ellipse", { "class": "ft-body-fill", cx: "55", cy: "50", rx: "35", ry: "28" }, body);
    el("path", { "class": "ft-stripe-line", d: "M 35 27 Q 45 50 35 73" }, body);
    el("path", { "class": "ft-stripe-line", d: "M 50 22 Q 60 50 50 78" }, body);
    el("ellipse", { cx: "68", cy: "48", rx: "4", ry: "2.5", fill: "#FF0054", opacity: "0.3" }, body);
    /* Cross over eyes for wrong selection mapping */
    var xEyes = el("g", { "class": "ft-eye-x" }, body);
    el("line", { "class": "ft-xline", x1: "70", y1: "35", x2: "80", y2: "45" }, xEyes);
    el("line", { "class": "ft-xline", x1: "80", y1: "35", x2: "70", y2: "45" }, xEyes);
    /* Normal eyes (white + pupil + catchlight) */
    var eyes = el("g", { "class": "ft-eye-normal" }, body);
    el("circle", { "class": "ft-eye-white", cx: "73", cy: "38", r: "5" }, eyes);
    el("circle", { "class": "ft-pupil", cx: "75", cy: "38", r: "2.5" }, eyes);
    el("circle", { cx: "76", cy: "37", r: "1.2", fill: "#FFFFFF" }, eyes);
    /* Mouth — cute smile */
    el("path", { "class": "ft-mouth", d: "M82 55 Q86 58 84 62" }, body);
  }

  function buildFishNode(sizeUnits) {
    var group = el("g", { "class": "ft-fish" });
    group.setAttribute("data-i", "");
    var pose = el("g", { "class": "ft-fish__pose" }, group);
    var half = sizeUnits / 2;
    var inner = el("svg", {
      viewBox: "0 0 100 100",
      x: String(-half),
      y: String(-half),
      width: String(sizeUnits),
      height: String(sizeUnits)
    }, pose);
    inner.style.overflow = "visible";
    /* ناحیهٔ لمس مربعی — هم‌ارز div مربعیِ منبع */
    el("rect", { x: "0", y: "0", width: "100", height: "100", fill: "transparent", "pointer-events": "all" }, inner);
    sunfishParts(inner);
    els.svg.appendChild(group);
    return group;
  }

  /* ماهی‌های تزئینی صفحهٔ آرام (Idle Decorative Fishes در GameComponent) */
  function buildDecoFish() {
    els.deco.innerHTML = "";
    var sizes = [40, 50, 60];
    for (var i = 0; i < 3; i++) {
      var wrap = document.createElement("div");
      wrap.className = "ft-deco-fish ft-deco-fish--" + i;
      var svg = el("svg", { viewBox: "0 0 100 100", width: String(sizes[i]), height: String(sizes[i]), "aria-hidden": "true" });
      svg.classList.add("ft-sunfish");
      sunfishParts(svg);
      wrap.appendChild(svg);
      els.deco.appendChild(wrap);
    }
  }

  /* ---------- useFishEngine.ts → vanilla (هر ثابت عین منبع) ---------- */

  /* صحنهٔ شنا = ناحیهٔ دیدِ viewBox 640×420 پس از slice — هم‌ارز مختصات پیکسلیِ
     play-area منبع؛ فرمول speedScale = min(w,h)/1000 عین منبع می‌ماند. */
  function measureBoard() {
    var rect = els.svg.getBoundingClientRect();
    var rw = rect.width || 640;
    var rh = rect.height || 420;
    var aspect = rw / rh;
    var visW = Math.min(640, 420 * aspect);
    var visH = Math.min(420, 640 / aspect);
    return { x0: (640 - visW) / 2, y0: (420 - visH) / 2, w: visW, h: visH };
  }

  function randomVelocity(speedMultiplier, scale) {
    var minSpeed = -80 * speedMultiplier;
    var maxSpeed = 80 * speedMultiplier;
    var v = (Math.random() * (maxSpeed - minSpeed) + minSpeed) * scale;
    /* Avoid speeds too close to 0 */
    if (Math.abs(v) < 20 * scale) {
      v = v > 0 ? 20 * scale : -20 * scale;
    }
    /* ±20% random variation for natural feel */
    v *= 0.8 + Math.random() * 0.4;
    return v;
  }

  function initFishes() {
    var board = measureBoard();
    session.board = board;
    session.scale = Math.min(board.w, board.h) / 1000;
    var params = levelParams(session.level);

    var targetIndices = {};
    while (Object.keys(targetIndices).length < params.targetCount) {
      targetIndices[Math.floor(Math.random() * params.fishCount)] = true;
    }

    /* اندازهٔ ماهی بر پایهٔ پهنای رندرشده — fishScale/fishSize عین GameComponent */
    var rect = els.svg.getBoundingClientRect();
    var rw = rect.width || 640;
    var fishPx = Math.round(60 * Math.max(0.6, Math.min(1, rw / 800)));
    var fishUnits = fishPx * (board.w / rw);

    els.svg.innerHTML = "";
    session.fish = [];
    for (var i = 0; i < params.fishCount; i++) {
      var node = buildFishNode(fishUnits);
      var fish = {
        id: i,
        x: board.x0 + 60 + Math.random() * (board.w - 120),
        y: board.y0 + 60 + Math.random() * (board.h - 120),
        vx: randomVelocity(params.speed, session.scale),
        vy: randomVelocity(params.speed, session.scale),
        isTarget: targetIndices[i] === true,
        isSelected: false,
        isChecking: false,
        node: node
      };
      node.setAttribute("data-i", String(i));
      node.setAttribute("transform", "translate(" + fish.x + " " + fish.y + ") scale(" + (fish.vx < 0 ? -1 : 1) + " 1)");
      if (fish.isTarget) { node.classList.add("is-target", "is-glow"); }
      session.fish.push(fish);
    }
  }

  function stopMovement() {
    session.isMoving = false;
    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
  }

  function startMovement() {
    session.isMoving = true;
    session.lastTime = performance.now();
    /* Random mid-tracking velocity perturbation timer */
    session.nextPerturbTime = performance.now() + 2000 + Math.random() * 3000;

    var loop = function (time) {
      if (!session.isMoving) { return; }

      var dt = Math.min((time - session.lastTime) / 1000, 0.1);
      session.lastTime = time;
      var board = session.board;
      var scale = session.scale;
      var fishes = session.fish;
      var i, j, f;

      /* Random velocity perturbations for more natural movement */
      if (time > session.nextPerturbTime && fishes.length > 0) {
        var randomFish = fishes[Math.floor(Math.random() * fishes.length)];
        randomFish.vx *= 0.85 + Math.random() * 0.3;
        randomFish.vy *= 0.85 + Math.random() * 0.3;
        /* Ensure minimum speed */
        if (Math.abs(randomFish.vx) < 15 * scale) {
          randomFish.vx = (randomFish.vx > 0 ? 1 : -1) * 20 * scale;
        }
        if (Math.abs(randomFish.vy) < 15 * scale) {
          randomFish.vy = (randomFish.vy > 0 ? 1 : -1) * 20 * scale;
        }
        session.nextPerturbTime = time + 1500 + Math.random() * 2500;
      }

      /* Update positions + wall collisions */
      for (i = 0; i < fishes.length; i++) {
        f = fishes[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x <= board.x0 + FISH_RADIUS) {
          f.x = board.x0 + FISH_RADIUS;
          f.vx = Math.abs(f.vx);
        } else if (f.x >= board.x0 + board.w - FISH_RADIUS) {
          f.x = board.x0 + board.w - FISH_RADIUS;
          f.vx = -Math.abs(f.vx);
        }
        if (f.y <= board.y0 + FISH_RADIUS) {
          f.y = board.y0 + FISH_RADIUS;
          f.vy = Math.abs(f.vy);
        } else if (f.y >= board.y0 + board.h - FISH_RADIUS) {
          f.y = board.y0 + board.h - FISH_RADIUS;
          f.vy = -Math.abs(f.vy);
        }
      }

      /* Fish-to-fish collision: velocity swap + overlap separation */
      for (i = 0; i < fishes.length; i++) {
        for (j = i + 1; j < fishes.length; j++) {
          var f1 = fishes[i];
          var f2 = fishes[j];
          var dx = f2.x - f1.x;
          var dy = f2.y - f1.y;
          var distSq = dx * dx + dy * dy;
          var minDist = FISH_RADIUS * 1.5;
          if (distSq < minDist * minDist) {
            var tempVx = f1.vx;
            var tempVy = f1.vy;
            f1.vx = f2.vx;
            f1.vy = f2.vy;
            f2.vx = tempVx;
            f2.vy = tempVy;
            var dist = Math.sqrt(distSq) || 1;
            var overlap = (minDist - dist) / 2;
            var nx = dx / dist;
            var ny = dy / dist;
            f1.x -= nx * overlap;
            f1.y -= ny * overlap;
            f2.x += nx * overlap;
            f2.y += ny * overlap;
          }
        }
      }

      /* Sync Loop: کپی مختصات روی گره‌های DOM (عین render loop منبع) */
      for (i = 0; i < fishes.length; i++) {
        f = fishes[i];
        f.node.setAttribute("transform", "translate(" + f.x + " " + f.y + ") scale(" + (f.vx < 0 ? -1 : 1) + " 1)");
      }

      session.rafId = window.requestAnimationFrame(loop);
    };
    session.rafId = window.requestAnimationFrame(loop);
  }

  /* ---------- نوار پیشرفت شمارش‌معکوس فاز (Progress Bar منبع) ---------- */

  function stopProgressLoop() {
    if (progress.raf !== null) {
      window.cancelAnimationFrame(progress.raf);
      progress.raf = null;
    }
    progress.total = 0;
  }

  function startProgress(totalMs) {
    stopProgressLoop();
    progress.total = totalMs;
    progress.start = Date.now();
    els.progress.hidden = false;
    var tick = function () {
      if (progress.total <= 0) { return; }
      var elapsed = Math.min(Date.now() - progress.start, progress.total);
      els.progressFill.style.width = (Math.max(0, 1 - elapsed / progress.total) * 100) + "%";
      if (elapsed < progress.total) {
        progress.raf = window.requestAnimationFrame(tick);
      }
    };
    progress.raf = window.requestAnimationFrame(tick);
  }

  function stopProgress() {
    stopProgressLoop();
    els.progress.hidden = true;
  }

  /* ---------- پوپر امتیاز و اعلام مرحله (AnimatePresence منبع → CSS) ---------- */

  function showPopup(points) {
    els.popupValue.textContent = "+" + faNum(points);
    els.popup.classList.remove("is-run");
    void els.popup.offsetWidth;
    els.popup.classList.add("is-run");
  }

  function showAnnounce(text) {
    els.announceText.textContent = text;
    els.announce.classList.remove("is-in", "is-out");
    void els.announce.offsetWidth;
    els.announce.classList.add("is-in");
  }

  function hideAnnounce(instant) {
    if (instant) {
      els.announce.classList.remove("is-in", "is-out");
      return;
    }
    els.announce.classList.remove("is-in");
    void els.announce.offsetWidth;
    els.announce.classList.add("is-out");
    later(function () {
      els.announce.classList.remove("is-out");
    }, 850);
  }

  /* ---------- ماشین فاز — عین startGame/confirmSelection منبع ---------- */

  function startRound() {
    clearTimers();
    stopMovement();
    stopProgress();
    els.confirmBtn.hidden = true;
    els.tryBtn.hidden = true;
    els.result.hidden = true;
    els.deco.hidden = true;
    hideAnnounce(true);
    session.phase = "watching";
    setPhaseBadge(T.start);
    setLevelBadge(T.round + " " + faNum(session.level));
    els.scoreBadge.hidden = false;
    els.scoreBadge.textContent = T.scorePrefix + " " + faNum(session.points);
    startProgress(GLOW_MS);
    showAnnounce(T.round + " " + faNum(session.level));

    later(function () {
      initFishes();
      startMovement();

      later(function () {
        setPhaseBadge(T.glowEnding);
      }, GLOW_MS - 1000);

      later(function () {
        session.phase = "tracking";
        setPhaseBadge(T.tracking);
        hideAnnounce(false);
        els.dimmer.classList.add("is-on");
        startProgress(levelParams(session.level).trackMs);

        later(function () {
          stopMovement();
          session.phase = "selecting";
          setPhaseBadge(T.selection);
          els.confirmBtn.hidden = false;
          stopProgress();
          for (var i = 0; i < session.fish.length; i++) {
            session.fish[i].node.classList.add("is-static");
          }
        }, levelParams(session.level).trackMs);
      }, GLOW_MS);
    }, INIT_DELAY_MS);
  }

  function onStageTap(event) {
    if (session.phase !== "selecting") { return; }
    var target = event.target.closest(".ft-fish");
    if (!target) { return; }
    var fish = session.fish[Number(target.getAttribute("data-i"))];
    if (!fish) { return; }
    fish.isSelected = !fish.isSelected;
    fish.node.classList.toggle("is-picked", fish.isSelected);
  }

  function advanceSession() {
    if (session.round < ROUNDS_TOTAL) {
      session.round += 1;
      startRound();
    } else {
      completeSession();
    }
  }

  /* موج ۱.۲۷.۱۷۴ — پنهان‌شدن برگه در فاز دیدن/ردگیری، همان دور را بی‌ثبت رها می‌کند:
       ماهی‌ها منجمد نمی‌مانند و دور با شمارش خودش از نو اجرا می‌شود (الگوی ترمز ۱۶۹) */
  var resumeRoundPending = false;

  function onVisibilityChange() {
    if (document.hidden) {
      if (session.phase === "watching" || session.phase === "tracking") {
        clearTimers();
        stopMovement();
        stopProgress();
        els.dimmer.classList.remove("is-on");
        hideAnnounce(true);
        session.phase = "paused";
        resumeRoundPending = true;
        setPhaseBadge(T.ready);
      }
      return;
    }
    if (resumeRoundPending && session.phase === "paused") {
      resumeRoundPending = false;
      startRound();
    }
  }

  function confirmSelection() {
    if (session.phase !== "selecting") { return; }
    session.phase = "completed";
    els.confirmBtn.hidden = true;
    stopProgress();
    els.dimmer.classList.remove("is-on");

    /* markResults عین منبع */
    var hits = 0, wrong = 0, missed = 0, total = 0;
    for (var i = 0; i < session.fish.length; i++) {
      var f = session.fish[i];
      f.isChecking = true;
      f.node.classList.remove("is-glow");
      f.node.classList.add("is-check");
      if (f.isTarget) { total += 1; }
      if (f.isTarget && f.isSelected) {
        hits += 1;
        f.node.classList.add("is-hit");
      } else if (!f.isTarget && f.isSelected) {
        wrong += 1;
        f.node.classList.add("is-wrong", "is-x");
      } else if (f.isTarget) {
        missed += 1;
        f.node.classList.add("is-missed");
      }
    }

    var isPerfect = wrong === 0 && missed === 0;
    var points = pointsOf(hits, wrong, session.level, isPerfect);
    session.points += points;
    session.totals.hits += hits;
    session.totals.wrong += wrong;
    session.totals.missed += missed;
    els.scoreBadge.textContent = T.scorePrefix + " " + faNum(session.points);

    if (points > 0) { showPopup(points); }
    els.result.hidden = false;
    els.result.textContent = faNum(hits) + " از " + faNum(total) + " درست · " + T.scorePrefix + " +" + faNum(points);
    setPhaseBadge(isPerfect ? T.perfect : (hits > 0 ? T.partial : T.gameOver));

    if (!isPerfect) {
      els.tryBtn.textContent = session.round < ROUNDS_TOTAL ? T.tryAgain : T.endSession;
      els.tryBtn.hidden = false;
      /* انحراف سندشدهٔ پوشش سه‌دوری: دور ناقص هم با همان ریتم ۲ثانیه+۳۰۰ms پیش می‌رود */
      later(advanceSession, PERFECT_ADVANCE_MS + NEXT_LEVEL_DELAY_MS);
    } else {
      /* Auto-advance if perfect — عین منبع: ۲۰۰۰ms سپس ۳۰۰ms */
      later(function () {
        session.level += 1;
        later(advanceSession, NEXT_LEVEL_DELAY_MS);
      }, PERFECT_ADVANCE_MS);
    }
  }

  function completeSession() {
    session.phase = "idle";
    window.ArcadeBridge && window.ArcadeBridge.report(FishTraceCore.buildPayload({
      hits: session.totals.hits,
      wrong: session.totals.wrong,
      missed: session.totals.missed,
      rounds: ROUNDS_TOTAL,
      levelIndex: session.level,
      points: session.points,
      ageYears: CHILD_AGE
    }));
    els.finishMsg.textContent = T.finishLine.replace("{hits}", faNum(session.totals.hits));
    els.finishScreen.hidden = false;
  }

  function resetSession() {
    session.level = settings.startLevel;
    session.round = 1;
    session.points = 0;
    session.totals = { hits: 0, wrong: 0, missed: 0 };
    setLevelBadge(T.round + " " + faNum(session.level));
  }

  function backToIdle() {
    clearTimers();
    stopMovement();
    stopProgress();
    session.phase = "idle";
    session.round = 1;
    session.points = 0;
    session.totals = { hits: 0, wrong: 0, missed: 0 };
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
    els.deco.hidden = false;
    els.svg.innerHTML = "";
    els.dimmer.classList.remove("is-on");
    hideAnnounce(true);
    els.scoreBadge.hidden = true;
    els.confirmBtn.hidden = true;
    els.tryBtn.hidden = true;
    els.result.hidden = true;
    setPhaseBadge(T.ready);
    setLevelBadge(T.round + " " + faNum(settings.startLevel));
    buildDecoFish();
  }

  /* ---------- گفت‌وگوی تنظیمات (GameSettingsDialog منبع → dialog ساده) ---------- */

  function openSettings() {
    els.levelInput.value = String(settings.startLevel);
    els.dialog.hidden = false;
  }

  function closeSettings() {
    els.dialog.hidden = true;
  }

  els.settingsBtn.addEventListener("click", openSettings);
  els.cancelBtn.addEventListener("click", closeSettings);
  els.dialog.addEventListener("click", function (event) {
    if (event.target === els.dialog) { closeSettings(); }
  });
  els.levelInput.addEventListener("change", function () {
    var val = parseInt(els.levelInput.value, 10) || 1;
    els.levelInput.value = String(Math.min(20, Math.max(1, val)));
  });
  els.saveBtn.addEventListener("click", function () {
    var val = parseInt(els.levelInput.value, 10) || 1;
    settings.startLevel = Math.min(20, Math.max(1, val));
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ startLevel: settings.startLevel }));
    } catch (e) { /* ignore */ }
    setLevelBadge(T.round + " " + faNum(settings.startLevel));
    closeSettings();
  });

  /* ---------- اتصال‌ها ---------- */

  els.svg.addEventListener("pointerdown", onStageTap);
  els.confirmBtn.addEventListener("click", confirmSelection);
  els.tryBtn.addEventListener("click", function () {
    if (session.phase !== "completed") { return; }
    clearTimers();
    advanceSession();
  });
  els.startBtn.addEventListener("click", function () {
    resetSession();
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.againBtn.addEventListener("click", function () {
    resetSession();
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.stopBtn.addEventListener("click", backToIdle);

  document.addEventListener("visibilitychange", onVisibilityChange);

  setLevelBadge(T.round + " " + faNum(settings.startLevel));
  setPhaseBadge(T.ready);
  buildDecoFish();
})();

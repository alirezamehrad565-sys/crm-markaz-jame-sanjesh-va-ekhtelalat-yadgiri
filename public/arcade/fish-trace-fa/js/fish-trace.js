(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* ردیابی ماهی درخشان — بازپیاده‌سازی آزاد (clean-room) از پارادایم Glowing Fish Trace
     پارادایم FreeFocusGames؛ هیچ کدی از منبع کپی نشده است. سه فاز عین منبع: تماشا (درخشش
     هدف‌ها)، ردگیری (شنا با فیزیک برخورد)، انتخاب (لمس هدف‌ها). جلسهٔ مرکز = سه دور؛
     تایمر رکورد نداریم؛ نوار فاز فقط نشانگر گذار فاز است نه شمارش معکوس امتیازی. */

  var ROUNDS_TOTAL = 3;
  var FISH_RADIUS = 40;
  var WATCH_MS = 3500;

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

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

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

  var SVG_NS = "http://www.w3.org/2000/svg";
  var els = {
    stage: document.getElementById("ft-stage"),
    svg: document.getElementById("ft-svg"),
    phaseBadge: document.getElementById("ft-phase"),
    levelBadge: document.getElementById("ft-level"),
    confirmBtn: document.getElementById("ft-confirm"),
    openScreen: document.getElementById("ft-open"),
    startBtn: document.getElementById("ft-start"),
    finishScreen: document.getElementById("ft-finish"),
    finishMsg: document.getElementById("ft-finish-msg"),
    againBtn: document.getElementById("ft-again"),
    stopBtn: document.getElementById("ft-stop")
  };

  var session = {
    level: 1,
    round: 1,
    phase: "idle",
    fish: [],
    points: 0,
    totals: { hits: 0, wrong: 0, missed: 0 },
    rafId: null,
    timers: [],
    lastTime: 0
  };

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

  function fishNode() {
    var group = el("g", { "class": "ft-fish" }, els.svg);
    var body = el("ellipse", { cx: 0, cy: 0, rx: 34, ry: 22, "class": "ft-fish__body" }, group);
    var tail = el("path", { d: "M30 0 L52 -16 L52 16 Z", "class": "ft-fish__tail" }, group);
    var eye = el("circle", { cx: -20, cy: -6, r: 4, "class": "ft-fish__eye" }, group);
    return { group: group, body: body, tail: tail, eye: eye };
  }

  function sizeOf() {
    var rect = els.svg.getBoundingClientRect();
    return { w: rect.width || 600, h: rect.height || 380 };
  }

  function initFish(params) {
    var size = sizeOf();
    var scale = Math.min(size.w, size.h) / 1000;
    var targets = {};
    while (Object.keys(targets).length < params.targetCount) {
      targets[Math.floor(Math.random() * params.fishCount)] = true;
    }
    session.fish = [];
    for (var i = 0; i < params.fishCount; i++) {
      var base = (Math.random() * 160 - 80) * params.speed * scale;
      if (Math.abs(base) < 20 * scale) { base = (base > 0 ? 1 : -1) * 20 * scale; }
      var vx = base * (0.8 + Math.random() * 0.4);
      var baseY = (Math.random() * 160 - 80) * params.speed * scale;
      if (Math.abs(baseY) < 20 * scale) { baseY = (baseY > 0 ? 1 : -1) * 20 * scale; }
      var vy = baseY * (0.8 + Math.random() * 0.4);
      var node = fishNode();
      var x = 60 + Math.random() * Math.max(40, size.w - 120);
      var y = 60 + Math.random() * Math.max(40, size.h - 120);
      session.fish.push({
        x: x, y: y, vx: vx, vy: vy,
        isTarget: targets[i] === true,
        isSelected: false,
        node: node,
        tailPhase: Math.random() * Math.PI * 2
      });
      node.group.setAttribute("transform", "translate(" + x + " " + y + ")");
      if (targets[i] === true) { node.group.classList.add("is-target", "is-glow"); }
    }
  }

  function step() {
    if (session.phase !== "tracking") { return; }
    var now = performance.now();
    var dt = Math.min(0.1, (now - session.lastTime) / 1000);
    session.lastTime = now;
    var size = sizeOf();
    var scale = Math.min(size.w, size.h) / 1000;
    var i, j, f;
    for (i = 0; i < session.fish.length; i++) {
      f = session.fish[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x <= FISH_RADIUS * scale) { f.x = FISH_RADIUS * scale; f.vx = Math.abs(f.vx); }
      else if (f.x >= size.w - FISH_RADIUS * scale) { f.x = size.w - FISH_RADIUS * scale; f.vx = -Math.abs(f.vx); }
      if (f.y <= FISH_RADIUS * scale) { f.y = FISH_RADIUS * scale; f.vy = Math.abs(f.vy); }
      else if (f.y >= size.h - FISH_RADIUS * scale) { f.y = size.h - FISH_RADIUS * scale; f.vy = -Math.abs(f.vy); }
      f.tailPhase += dt * 9;
      f.node.tail.setAttribute("transform", "rotate(" + Math.sin(f.tailPhase) * 16 + " 30 0)");
    }
    for (i = 0; i < session.fish.length; i++) {
      for (j = i + 1; j < session.fish.length; j++) {
        var a = session.fish[i];
        var b = session.fish[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var minDist = FISH_RADIUS * 1.5 * scale;
        var distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 0) {
          var dist = Math.sqrt(distSq);
          var tmpA = a.vx, tmpB = a.vy;
          a.vx = b.vx; a.vy = b.vy;
          b.vx = tmpA; b.vy = tmpB;
          var overlap = (minDist - dist) / 2;
          var nx = dx / dist;
          var ny = dy / dist;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
        }
      }
    }
    for (i = 0; i < session.fish.length; i++) {
      f = session.fish[i];
      f.node.group.setAttribute("transform", "translate(" + f.x + " " + f.y + ")");
    }
    session.rafId = window.requestAnimationFrame(step);
  }

  function setPhaseBadge(text) {
    els.phaseBadge.textContent = text;
  }

  function startRound() {
    clearTimers();
    if (session.rafId !== null) { window.cancelAnimationFrame(session.rafId); session.rafId = null; }
    els.svg.innerHTML = "";
    var params = levelParams(session.level);
    initFish(params);
    session.phase = "watching";
    setPhaseBadge("درخشش ماهی‌های هدف — خوب نگاه کن");
    els.levelBadge.textContent = "مرحله " + faNum(session.level);
    els.confirmBtn.hidden = true;
    later(function () {
      session.phase = "tracking";
      session.lastTime = performance.now();
      setPhaseBadge("ردیابی — به همان ماهی‌ها چسبیده بمان");
      for (var i = 0; i < session.fish.length; i++) {
        session.fish[i].node.group.classList.remove("is-glow");
      }
      session.rafId = window.requestAnimationFrame(step);
      later(function () {
        if (session.rafId !== null) { window.cancelAnimationFrame(session.rafId); session.rafId = null; }
        session.phase = "selecting";
        setPhaseBadge("انتخاب — ماهی‌های هدف را لمس کن");
        els.confirmBtn.hidden = false;
      }, params.trackMs);
    }, WATCH_MS);
  }

  function onStageTap(event) {
    if (session.phase !== "selecting") { return; }
    var target = event.target.closest(".ft-fish");
    if (!target) { return; }
    var index = session.fish.findIndex(function (f) { return f.node.group === target; });
    if (index < 0) { return; }
    var fish = session.fish[index];
    fish.isSelected = !fish.isSelected;
    fish.node.group.classList.toggle("is-picked", fish.isSelected);
    event.preventDefault();
  }

  function confirmSelection() {
    if (session.phase !== "selecting") { return; }
    session.phase = "completed";
    var hits = 0, wrong = 0, missed = 0;
    for (var i = 0; i < session.fish.length; i++) {
      var f = session.fish[i];
      if (f.isTarget && f.isSelected) { hits += 1; f.node.group.classList.add("is-hit"); }
      else if (!f.isTarget && f.isSelected) { wrong += 1; f.node.group.classList.add("is-wrong"); }
      else if (f.isTarget) { missed += 1; f.node.group.classList.add("is-target", "is-glow"); }
    }
    var isPerfect = wrong === 0 && missed === 0;
    session.points += pointsOf(hits, wrong, session.level, isPerfect);
    session.totals.hits += hits;
    session.totals.wrong += wrong;
    session.totals.missed += missed;
    els.confirmBtn.hidden = true;
    setPhaseBadge(isPerfect ? "بی‌نقص! همهٔ هدف‌ها پیدا شد" : (hits > 0 ? "خوب بود؛ ادامه می‌دهیم" : "این دور سخت بود؛ دوباره تمرین می‌کنیم"));
    later(function () {
      if (isPerfect) { session.level += 1; }
      if (session.round < ROUNDS_TOTAL) {
        session.round += 1;
        startRound();
      } else {
        completeSession();
      }
    }, 1600);
  }

  function completeSession() {
    window.ArcadeBridge && window.ArcadeBridge.report(FishTraceCore.buildPayload({
      hits: session.totals.hits,
      wrong: session.totals.wrong,
      missed: session.totals.missed,
      rounds: ROUNDS_TOTAL,
      levelIndex: session.level,
      points: session.points,
      ageYears: CHILD_AGE
    }));
    els.finishMsg.textContent = "در سه دور، " + faNum(session.totals.hits) + " ماهی هدف را درست پیدا کردی؛ نگاهت ردگیری‌گر است.";
    els.finishScreen.hidden = false;
  }

  els.svg.addEventListener("pointerdown", onStageTap);
  els.confirmBtn.addEventListener("click", confirmSelection);
  els.startBtn.addEventListener("click", function () {
    session.level = 1;
    session.round = 1;
    session.points = 0;
    session.totals = { hits: 0, wrong: 0, missed: 0 };
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.againBtn.addEventListener("click", function () {
    session.level = 1;
    session.round = 1;
    session.points = 0;
    session.totals = { hits: 0, wrong: 0, missed: 0 };
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    startRound();
  });
  els.stopBtn.addEventListener("click", function () {
    clearTimers();
    if (session.rafId !== null) { window.cancelAnimationFrame(session.rafId); session.rafId = null; }
    session.phase = "idle";
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  });
})();

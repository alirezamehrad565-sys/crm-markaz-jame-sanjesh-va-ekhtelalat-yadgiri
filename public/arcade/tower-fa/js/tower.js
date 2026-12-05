(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function prefersReducedMotion() {
    return window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  var PEG_CAPACITIES = [3, 2, 1];

  var BALL_COLORS = {
    R: "ball-red",
    B: "ball-blue",
    G: "ball-green",
    Y: "ball-yellow"
  };

  var LEVELS = [
    {
      title: "برج دوتایی",
      cap: 4,
      problems: [
        { start: [["R", "B"], [], []], goal: [[], ["R"], ["B"]], min: 2 },
        { start: [["R", "B"], [], []], goal: [[], ["B"], ["R"]], min: 2 }
      ]
    },
    {
      title: "برج سه‌توپ",
      cap: 5,
      problems: [
        { start: [["R", "B"], [], []], goal: [["B"], ["R"], []], min: 3 },
        { start: [["R", "B"], [], []], goal: [["B"], [], ["R"]], min: 3 }
      ]
    },
    {
      title: "نخستین جابه‌جایی",
      cap: 6,
      problems: [
        { start: [["G", "R", "Y"], [], []], goal: [["R"], ["Y"], ["G"]], min: 4 },
        { start: [["G", "R", "Y"], [], []], goal: [["Y"], ["R", "G"], []], min: 4 }
      ]
    },
    {
      title: "برج رنگین‌کمان",
      cap: 8,
      problems: [
        { start: [["G", "R", "Y"], [], []], goal: [["Y"], ["R"], ["G"]], min: 5 },
        { start: [["G", "R", "Y"], [], []], goal: [["R", "G"], ["Y"], []], min: 5 }
      ]
    },
    {
      title: "برج معما",
      cap: 9,
      problems: [
        { start: [["G", "R", "Y"], [], []], goal: [["R", "Y", "G"], [], []], min: 6 },
        { start: [["G", "R", "Y"], [], []], goal: [["Y", "G"], [], ["R"]], min: 6 }
      ]
    },
    {
      title: "مهندس برج",
      cap: 10,
      problems: [
        { start: [["G", "R", "Y"], [], []], goal: [["R"], ["G"], ["Y"]], min: 7 },
        { start: [["G", "R", "Y"], [], []], goal: [["Y", "R", "G"], [], []], min: 7 }
      ]
    }
  ];

  var METRICS = {
    ball: 52,
    gap: 8,
    pegW: 16,
    baseH: 14,
    slotH: 60
  };

  var PROGRESS_KEY = "tower-fa-level";
  var AGE_KEY = "tower-fa-age";

  var SVG_NS = "http://www.w3.org/2000/svg";

  function bandSizeOf(ageYears) {
    return ageYears === null || ageYears < 7 ? 3 : 6;
  }

  function problemStars(moves, min, cap) {
    if (moves <= min) return 3;
    if (moves <= min + 1) return 2;
    if (moves <= cap) return 1;
    return 0;
  }

  function starsOfRun(levelStars) {
    var stars = 3;
    for (var i = 0; i < levelStars.length; i++) { if (levelStars[i] < stars) stars = levelStars[i]; }
    return levelStars.length ? stars : 0;
  }

  function buildPayload(input) {
    var data = input || {};
    var runMoves = data.runMoves || [], levelStars = data.levelStars || [];
    var total = 0, score = 0, perfect = 0;
    for (var i = 0; i < runMoves.length; i++) { total += runMoves[i]; }
    for (var j = 0; j < levelStars.length; j++) { score += levelStars[j]; }
    for (var k = 0; k < runMoves.length && k < data.bandSize * 2; k++) {
      if (runMoves[k] === LEVELS[Math.floor(k / 2)].problems[k % 2].min) { perfect += 1; }
    }
    return {
      schema_version: 1, game_slug: "tower-fa",
      level_index: data.bandSize, end_state: "completed",
      score_raw: score, age_years: data.ageYears,
      metrics: { moves_total: total, perfect_problems: perfect, levels_done: data.bandSize, stars: starsOfRun(levelStars), passed: 1 }
    };
  }

  var TowerCore = {
    LEVELS: LEVELS, bandSizeOf: bandSizeOf, buildPayload: buildPayload,
    problemStars: problemStars, starsOfRun: starsOfRun
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TowerCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var els = {
    levelBadge: document.getElementById("tower-level"),
    problemBadge: document.getElementById("tower-problem"),
    movesBadge: document.getElementById("tower-moves"),
    restartBtn: document.getElementById("tower-restart"),
    goalBoard: document.getElementById("tower-goal"),
    playBoard: document.getElementById("tower-play"),
    solvedBadge: document.getElementById("tower-solved"),
    hint: document.getElementById("tower-hint"),
    levelDonePanel: document.getElementById("tower-level-done"),
    levelStars: document.getElementById("tower-level-stars"),
    levelNote: document.getElementById("tower-level-note"),
    nextBtn: document.getElementById("tower-next"),
    openScreen: document.getElementById("tower-open"),
    startBtn: document.getElementById("tower-start"),
    mapOpen: document.getElementById("tower-map-open"),
    finishScreen: document.getElementById("tower-finish"),
    finishNote: document.getElementById("tower-finish-note"),
    mapFinish: document.getElementById("tower-map-finish"),
    againBtn: document.getElementById("tower-finish-again")
  };

  var session = {
    level: 0,
    prob: 0,
    state: null,
    selected: null,
    moves: 0,
    levelMoves: [],
    runMoves: [],
    levelStars: [],
    locked: false,
    ballEls: {}
  };

  function loadProgress() {
    try {
      var v = parseInt(window.localStorage.getItem(PROGRESS_KEY) || "0", 10);
      if (v >= 0 && v <= LEVELS.length) return v;
    } catch (e) {
      return 0;
    }
    return 0;
  }

  function saveProgress(value) {
    try {
      window.localStorage.setItem(PROGRESS_KEY, String(value));
    } catch (e) {
      return;
    }
  }

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 7 && value <= 15 ? value : null;
    } catch (e) { return null; }
  }

  function storeAge(age) {
    try {
      window.localStorage.setItem(AGE_KEY, String(age));
    } catch (e) { return; }
  }

  function readAgeFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search).get("age");
      var value = q === null ? NaN : parseInt(q, 10);
      return value >= 7 && value <= 15 ? value : null;
    } catch (e) { return null; }
  }

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) { storeAge(CHILD_AGE); } else { CHILD_AGE = readStoredAge(); }

  var bandSize = bandSizeOf(CHILD_AGE);

  function makeStar(filled) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M12 2.2l2.9 6.1 6.7.7-5 4.5 1.4 6.6-6-3.4-6 3.4 1.4-6.6-5-4.5 6.7-.7z");
    path.setAttribute("fill", filled ? "#E4AA46" : "none");
    path.setAttribute("stroke", "#153E50");
    path.setAttribute("stroke-width", "1.6");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function renderMap(container, doneCount, curIndex, nodeCount) {
    container.innerHTML = "";
    var row = document.createElement("div");
    row.className = "play-map__row";
    row.setAttribute("aria-hidden", "true");
    var cap = document.createElement("p");
    cap.className = "play-map__cap";
    cap.textContent = "مسیر مراحل امروز";
    for (var i = 0; i < nodeCount; i++) {
      if (i > 0) {
        var trail = document.createElement("span");
        trail.className = "play-map__trail";
        row.appendChild(trail);
      }
      var node = document.createElement("span");
      if (i === curIndex && doneCount < nodeCount) {
        node.className = "play-map__node play-map__node--cur";
        node.appendChild(makeStar(false));
      } else if (i < doneCount) {
        node.className = "play-map__node play-map__node--done";
        node.appendChild(makeStar(true));
      } else {
        node.className = "play-map__node play-map__node--lock";
        var dot = document.createElement("span");
        dot.className = "play-map__glyph-dot";
        node.appendChild(dot);
      }
      row.appendChild(node);
    }
    var sr = document.createElement("p");
    sr.className = "play-sr";
    sr.textContent = "مرحلهٔ " + faNum(Math.min(doneCount + 1, nodeCount)) + " از " + faNum(nodeCount);
    container.appendChild(cap);
    container.appendChild(row);
    container.appendChild(sr);
  }

  function pegX(boardEl, i) {
    return boardEl.clientWidth / 4 * (i + 1);
  }

  function baseTop(boardEl) {
    return boardEl.clientHeight - METRICS.baseH;
  }

  function positionBall(el, boardEl, peg, slot) {
    var d = METRICS.ball;
    el.style.width = d + "px";
    el.style.height = d + "px";
    el.style.left = Math.round(pegX(boardEl, peg) - d / 2) + "px";
    el.style.top = Math.round(baseTop(boardEl) - (slot + 1) * d - slot * METRICS.gap) + "px";
  }

  function zoneSpan(boardEl, i) {
    var colW = boardEl.clientWidth / 3;
    var left = Math.round(colW * i);
    var width = Math.max(Math.round(colW), 48);
    if (left + width > boardEl.clientWidth) {
      left = Math.max(0, Math.round(boardEl.clientWidth - width));
    }
    return { left: left, width: width };
  }

  function layoutStatic(boardEl, withInteraction) {
    boardEl.innerHTML = "";
    var base = document.createElement("div");
    base.className = "board-base";
    boardEl.appendChild(base);
    for (var i = 0; i < 3; i++) {
      var cap = PEG_CAPACITIES[i];
      var pegH = cap * METRICS.slotH + METRICS.gap;
      var peg = document.createElement("div");
      peg.className = "peg";
      peg.style.left = Math.round(pegX(boardEl, i) - METRICS.pegW / 2) + "px";
      peg.style.top = Math.round(baseTop(boardEl) - pegH) + "px";
      peg.style.height = Math.round(pegH) + "px";
      boardEl.appendChild(peg);
      if (withInteraction) {
        var span = zoneSpan(boardEl, i);
        var zone = document.createElement("div");
        zone.className = "peg-zone";
        zone.dataset.peg = String(i);
        zone.setAttribute("role", "button");
        zone.setAttribute("tabindex", "0");
        zone.setAttribute("aria-pressed", "false");
        zone.setAttribute("aria-label",
          "میلهٔ " + faNum(i + 1) + " با ظرفیت " + faNum(cap) + " توپ");
        zone.style.left = span.left + "px";
        zone.style.width = span.width + "px";
        zone.addEventListener("click", onZoneEvent);
        zone.addEventListener("keydown", onZoneKey);
        boardEl.appendChild(zone);
      }
    }
  }

  function renderGoal(goalState) {
    layoutStatic(els.goalBoard, false);
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < goalState[i].length; j++) {
        var ball = document.createElement("div");
        ball.className = "ball " + BALL_COLORS[goalState[i][j]];
        positionBall(ball, els.goalBoard, i, j);
        els.goalBoard.appendChild(ball);
      }
    }
  }

  function renderPlay() {
    layoutStatic(els.playBoard, true);
    session.ballEls = {};
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < session.state[i].length; j++) {
        var color = session.state[i][j];
        var ball = document.createElement("div");
        ball.className = "ball " + BALL_COLORS[color];
        positionBall(ball, els.playBoard, i, j);
        els.playBoard.appendChild(ball);
        session.ballEls[color] = ball;
      }
    }
    markSelection();
  }

  function positionAll() {
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < session.state[i].length; j++) {
        positionBall(session.ballEls[session.state[i][j]], els.playBoard, i, j);
      }
    }
  }

  function markSelection() {
    var zones = els.playBoard.querySelectorAll(".peg-zone");
    for (var k = 0; k < zones.length; k++) {
      var isSelected = session.selected !== null &&
        Number(zones[k].dataset.peg) === session.selected;
      zones[k].classList.toggle("zone-selected", isSelected);
      zones[k].setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
    var topColor = null;
    if (session.selected !== null) {
      var stack = session.state[session.selected];
      topColor = stack.length ? stack[stack.length - 1] : null;
    }
    for (var color in session.ballEls) {
      session.ballEls[color].classList.toggle("selected", color === topColor);
    }
  }

  function denyPeg(peg) {
    var zones = els.playBoard.querySelectorAll(".peg-zone");
    for (var k = 0; k < zones.length; k++) {
      if (Number(zones[k].dataset.peg) === peg) {
        zones[k].classList.remove("denied");
        void zones[k].offsetWidth;
        zones[k].classList.add("denied");
        window.setTimeout(function (el) {
          el.classList.remove("denied");
        }, 340, zones[k]);
        break;
      }
    }
  }

  function tryMove(from, to) {
    var fromPeg = session.state[from];
    var toPeg = session.state[to];
    var capacity = PEG_CAPACITIES[to];
    if (fromPeg.length === 0) return false;
    if (toPeg.length >= capacity) return false;
    var ball = fromPeg.pop();
    toPeg.push(ball);
    session.moves += 1;
    return true;
  }

  function checkGoal() {
    var goal = LEVELS[session.level].problems[session.prob].goal;
    for (var i = 0; i < 3; i++) {
      if (session.state[i].length !== goal[i].length) return false;
      for (var j = 0; j < session.state[i].length; j++) {
        if (session.state[i][j] !== goal[i][j]) return false;
      }
    }
    return true;
  }

  function onPegTap(i) {
    if (!session.state || session.locked) return;
    if (session.selected === null) {
      if (session.state[i].length > 0) {
        session.selected = i;
        markSelection();
      }
      return;
    }
    if (session.selected === i) {
      session.selected = null;
      markSelection();
      return;
    }
    if (tryMove(session.selected, i)) {
      session.selected = null;
      positionAll();
      markSelection();
      afterMove();
    } else {
      session.selected = null;
      markSelection();
      denyPeg(i);
    }
  }

  function onZoneEvent(e) {
    onPegTap(Number(e.currentTarget.dataset.peg));
  }

  function onZoneKey(e) {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      onPegTap(Number(e.currentTarget.dataset.peg));
    }
  }

  function afterMove() {
    updateBadges();
    if (checkGoal()) {
      session.locked = true;
      els.solvedBadge.hidden = false;
      window.setTimeout(problemSolved, prefersReducedMotion() ? 350 : 950);
    }
  }

  function problemSolved() {
    session.levelMoves.push(session.moves);
    session.runMoves.push(session.moves);
    els.solvedBadge.hidden = true;
    if (session.prob + 1 < LEVELS[session.level].problems.length) {
      session.prob += 1;
      session.locked = false;
      loadProblem(session.level, session.prob);
    } else {
      showLevelDone();
    }
  }

  function showLevelDone() {
    var level = LEVELS[session.level];
    var stars = 3;
    for (var i = 0; i < session.levelMoves.length; i++) {
      var s = problemStars(session.levelMoves[i], level.problems[i].min, level.cap);
      if (s < stars) stars = s;
    }
    session.levelStars.push(stars);
    els.levelStars.innerHTML = "";
    for (var st = 0; st < 3; st++) {
      els.levelStars.appendChild(makeStar(st < stars));
    }
    var total = session.levelMoves.reduce(function (a, b) { return a + b; }, 0);
    els.levelNote.textContent =
      "حرکت‌های تو در این مرحله: " + faNum(total) +
      " — کمینهٔ ممکن: " + faNum(level.problems[0].min + level.problems[1].min);
    var doneCount = loadProgress();
    if (session.level + 1 > doneCount) {
      saveProgress(session.level + 1);
    }
    var bandOver = session.level + 1 >= bandSize;
    els.nextBtn.textContent = bandOver ? "پایان" : "ادامه";
    els.levelDonePanel.hidden = false;
    if (bandOver) {
      window.ArcadeBridge && window.ArcadeBridge.report(TowerCore.buildPayload({
        bandSize: bandSize, levelStars: session.levelStars,
        runMoves: session.runMoves, ageYears: CHILD_AGE
      }));
    }
    session.locked = true;
  }

  function gotoNextLevel() {
    els.levelDonePanel.hidden = true;
    if (session.level + 1 >= bandSize) {
      showFinish();
      return;
    }
    session.locked = false;
    loadProblem(session.level + 1, 0);
  }

  function showFinish() {
    var total = 0;
    for (var i = 0; i < session.runMoves.length; i++) {
      total += session.runMoves[i];
    }
    els.finishNote.textContent =
      "حرکت‌های تو در این دور: " + faNum(total) + " در " + faNum(session.runMoves.length) + " مسأله";
    renderMap(els.mapFinish, Math.min(loadProgress(), bandSize), -1, bandSize);
    els.finishScreen.hidden = false;
  }

  function updateBadges() {
    els.levelBadge.textContent =
      "مرحلهٔ " + faNum(session.level + 1) + " از " + faNum(bandSize);
    els.problemBadge.textContent =
      "مسألهٔ " + faNum(session.prob + 1) + " از " +
      faNum(LEVELS[session.level].problems.length);
    els.movesBadge.textContent = "حرکت‌های تو: " + faNum(session.moves);
    els.hint.textContent =
      "مرحلهٔ «" + LEVELS[session.level].title + "» — توپِ بالای یک میله را لمس کن و بعد میلهٔ مقصد را.";
  }

  function loadProblem(levelIndex, probIndex) {
    var problem = LEVELS[levelIndex].problems[probIndex];
    session.level = levelIndex;
    session.prob = probIndex;
    if (probIndex === 0) {
      session.levelMoves = [];
    }
    session.state = JSON.parse(JSON.stringify(problem.start));
    session.selected = null;
    session.moves = 0;
    renderGoal(problem.goal);
    renderPlay();
    updateBadges();
  }

  function beginRun(startLevel) {
    session.levelMoves = [];
    session.runMoves = [];
    session.levelStars = [];
    session.over = false;
    session.locked = false;
    els.levelDonePanel.hidden = true;
    els.solvedBadge.hidden = true;
    els.finishScreen.hidden = true;
    els.openScreen.hidden = true;
    loadProblem(startLevel, 0);
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      onPegTap(Number(e.key) - 1);
    } else if (e.key === "Escape" && session.selected !== null) {
      session.selected = null;
      markSelection();
    }
  });

  els.restartBtn.addEventListener("click", function () {
    if (!session.state || session.locked) return;
    loadProblem(session.level, session.prob);
  });

  els.nextBtn.addEventListener("click", gotoNextLevel);
  els.startBtn.addEventListener("click", function () {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    beginRun(0);
  });
  els.againBtn.addEventListener("click", function () {
    window.ArcadeBridge && window.ArcadeBridge.begin();
    beginRun(0);
  });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (!session.state) return;
      renderGoal(LEVELS[session.level].problems[session.prob].goal);
      renderPlay();
    }, 150);
  });

  var openDone = Math.min(loadProgress(), bandSize);
  renderMap(els.mapOpen, openDone, openDone, bandSize);
})();

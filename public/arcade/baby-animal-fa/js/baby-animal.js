(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* جفت‌یابی بچه‌جانوران — بازپیاده‌سازی آزاد (clean-room) از پارادایم Baby Animal Matching
     پارادایم FreeFocusGames؛ هیچ کدی از منبع کپی نشده است. تایمر/بهترین‌زمان/رکورد نداریم —
     سنجهٔ تمرین «شمار حرکت» است و کارت‌ها با تصویرسازی وکتوری خودِ مرکز رندر می‌شوند. */

  var LEVELS = [
    { cols: 3, rows: 2, pairs: 3, minAge: 4 },
    { cols: 4, rows: 2, pairs: 4, minAge: 4 },
    { cols: 4, rows: 3, pairs: 6, minAge: 6 },
    { cols: 4, rows: 4, pairs: 8, minAge: 7 }
  ];

  var CHECK_DELAY_MS = 550;
  var FLIP_BACK_MS = 800;
  var MOVES_MAX = 200;

  function clampMoves(value) {
    var n = typeof value === "number" && isFinite(value) ? Math.round(value) : 0;
    return Math.min(MOVES_MAX, Math.max(0, n));
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  function efficiencyOf(pairs, moves) {
    if (moves <= 0) {
      return 100;
    }
    return Math.min(100, Math.round((pairs * 100) / moves));
  }

  function buildPayload(input) {
    var data = input || {};
    var level = Math.min(4, Math.max(1, Math.round(data.levelIndex || 1)));
    var pairs = LEVELS[level - 1].pairs;
    var moves = clampMoves(data.moves);
    return {
      schema_version: 1,
      game_slug: "baby-animal-fa",
      level_index: level,
      end_state: "completed",
      score_raw: efficiencyOf(pairs, moves),
      age_years: normalizeAge(data.ageYears),
      metrics: {
        bm_moves: moves,
        bm_pairs: pairs,
        bm_level: level,
        passed: 1
      }
    };
  }

  var BabyAnimalCore = {
    LEVELS: LEVELS,
    efficiencyOf: efficiencyOf,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = BabyAnimalCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  var AGE_KEY = "baby-animal-fa-age";
  var LEVEL_KEY = "baby-animal-fa-level";

  function readStored(key, lo, hi) {
    try {
      var raw = window.localStorage.getItem(key);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= lo && value <= hi ? value : null;
    } catch (e) {
      return null;
    }
  }

  function store(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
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
    store(AGE_KEY, CHILD_AGE);
  } else {
    CHILD_AGE = readStored(AGE_KEY, 3, 15);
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
    var unlocked = readStored(LEVEL_KEY, 1, LEVELS.length) || 1;
    return Math.min(unlocked, ageCap());
  }

  /* هشت صورت جانور — تصویرسازی وکتوری خود مرکز (بدون تصویر بیرونی) */
  var ANIMALS = [
    "<circle cx='24' cy='26' r='16' fill='#9aa3b2'/><circle cx='13' cy='12' r='7' fill='#9aa3b2'/><circle cx='35' cy='12' r='7' fill='#9aa3b2'/><circle cx='19' cy='24' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='24' r='2.4' fill='#1b1d2a'/><path d='M22 30 Q24 32 26 30' stroke='#1b1d2a' stroke-width='1.6' fill='none' stroke-linecap='round'/><path d='M24 32 L24 35' stroke='#e28b8b' stroke-width='2' stroke-linecap='round'/>",
    "<circle cx='24' cy='22' r='14' fill='#f7d774'/><circle cx='24' cy='36' r='9' fill='#fce9b0'/><circle cx='19' cy='20' r='2.2' fill='#1b1d2a'/><circle cx='29' cy='20' r='2.2' fill='#1b1d2a'/><path d='M22 26 Q24 28 26 26' stroke='#e2a23c' stroke-width='1.8' fill='none' stroke-linecap='round'/><path d='M24 27 L24 31' stroke='#e2734f' stroke-width='2.4' stroke-linecap='round'/>",
    "<circle cx='24' cy='24' r='16' fill='#b9c4cf'/><path d='M12 12 Q6 4 14 6 Q18 9 15 14 Z' fill='#a7b2bd'/><path d='M36 12 Q42 4 34 6 Q30 9 33 14 Z' fill='#a7b2bd'/><circle cx='19' cy='23' r='2.6' fill='#1b1d2a'/><circle cx='29' cy='23' r='2.6' fill='#1b1d2a'/><path d='M20 31 Q24 34 28 31' stroke='#1b1d2a' stroke-width='1.8' fill='none' stroke-linecap='round'/>",
    "<circle cx='24' cy='24' r='15' fill='#c49a6c'/><circle cx='24' cy='14' r='9' fill='#d9b08c'/><circle cx='16' cy='10' r='3.6' fill='#8a6f52'/><circle cx='32' cy='10' r='3.6' fill='#8a6f52'/><circle cx='19' cy='23' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='23' r='2.4' fill='#1b1d2a'/><path d='M20 30 Q24 33 28 30' stroke='#1b1d2a' stroke-width='1.8' fill='none' stroke-linecap='round'/>",
    "<circle cx='24' cy='25' r='15' fill='#efe7dd'/><circle cx='13' cy='13' r='6.5' fill='#e4d8cb'/><circle cx='35' cy='13' r='6.5' fill='#e4d8cb'/><circle cx='19' cy='23' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='23' r='2.4' fill='#1b1d2a'/><ellipse cx='24' cy='30' rx='3' ry='2.2' fill='#3b3f4d'/><path d='M21 35 Q24 37 27 35' stroke='#1b1d2a' stroke-width='1.6' fill='none' stroke-linecap='round'/>",
    "<circle cx='24' cy='24' r='16' fill='#e8a13c'/><circle cx='24' cy='27' r='11' fill='#f6c977'/><path d='M13 10 Q17 4 21 10 Q24 7 27 10 Q31 4 35 10 Q32 13 30 11 Q27 8 24 11 Q21 8 18 11 Q16 13 13 10 Z' fill='#b5651d'/><circle cx='19' cy='22' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='22' r='2.4' fill='#1b1d2a'/><path d='M21 30 Q24 33 27 30' stroke='#1b1d2a' stroke-width='1.8' fill='none' stroke-linecap='round'/>",
    "<circle cx='24' cy='23' r='15' fill='#e3b573'/><path d='M10 12 L15 8 L15 15 Z' fill='#c98f45'/><path d='M38 12 L33 8 L33 15 Z' fill='#c98f45'/><circle cx='19' cy='22' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='22' r='2.4' fill='#1b1d2a'/><ellipse cx='24' cy='28' rx='2.8' ry='2' fill='#3b3f4d'/><path d='M20 33 Q24 36 28 33' stroke='#1b1d2a' stroke-width='1.8' fill='none' stroke-linecap='round'/>",
    "<circle cx='24' cy='24' r='16' fill='#d9a05b'/><ellipse cx='13' cy='11' rx='6' ry='9' fill='#c98f45' transform='rotate(-24 13 11)'/><ellipse cx='35' cy='11' rx='6' ry='9' fill='#c98f45' transform='rotate(24 35 11)'/><circle cx='19' cy='23' r='2.4' fill='#1b1d2a'/><circle cx='29' cy='23' r='2.4' fill='#1b1d2a'/><path d='M21 30 Q24 33 27 30' stroke='#1b1d2a' stroke-width='1.8' fill='none' stroke-linecap='round'/><ellipse cx='24' cy='32' rx='3.2' ry='2.4' fill='#3b3f4d'/>"
  ];

  function buildDeck(pairs) {
    var ids = [];
    var i;
    for (i = 0; i < pairs; i++) {
      ids.push(i);
      ids.push(i);
    }
    for (var j = ids.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var tmp = ids[j];
      ids[j] = ids[k];
      ids[k] = tmp;
    }
    return ids;
  }

  var els = {
    board: document.getElementById("ba-board"),
    movesBadge: document.getElementById("ba-moves"),
    levelBadge: document.getElementById("ba-level"),
    openScreen: document.getElementById("ba-open"),
    startBtn: document.getElementById("ba-start"),
    finishScreen: document.getElementById("ba-finish"),
    finishMsg: document.getElementById("ba-finish-msg"),
    againBtn: document.getElementById("ba-again"),
    stopBtn: document.getElementById("ba-stop"),
    restartBtn: document.getElementById("ba-restart")
  };

  var session = {
    levelIndex: 0,
    deck: [],
    states: [],
    flipped: [],
    moves: 0,
    matchedPairs: 0,
    checking: false,
    timers: [],
    done: false
  };

  function level() { return LEVELS[session.levelIndex]; }

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) {
      window.clearTimeout(session.timers[i]);
    }
    session.timers = [];
  }

  function later(fn, ms) {
    session.timers.push(window.setTimeout(fn, ms));
  }

  function updateHud() {
    els.movesBadge.textContent = "حرکت: " + faNum(session.moves);
    els.levelBadge.textContent = "جدول " + faNum(level().cols) + "×" + faNum(level().rows);
  }

  function makeCard(index) {
    var card = document.createElement("button");
    card.type = "button";
    card.className = "ba-card";
    card.setAttribute("aria-label", "کارت پوشیده");
    var inner = document.createElement("span");
    inner.className = "ba-card__inner";
    var back = document.createElement("span");
    back.className = "ba-card__face ba-card__face--back";
    var face = document.createElement("span");
    face.className = "ba-card__face ba-card__face--front";
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 48 44");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.innerHTML = ANIMALS[session.deck[index]];
    svg.appendChild(group);
    face.appendChild(svg);
    inner.appendChild(back);
    inner.appendChild(face);
    card.appendChild(inner);
    card.addEventListener("click", function () { onCardTap(index); });
    return card;
  }

  function renderBoard() {
    els.board.innerHTML = "";
    els.board.style.setProperty("--ba-cols", String(level().cols));
    for (var i = 0; i < session.deck.length; i++) {
      els.board.appendChild(makeCard(i));
    }
  }

  function cardEl(index) {
    return els.board.children[index];
  }

  function onCardTap(index) {
    if (session.checking || session.done) { return; }
    if (session.states[index] !== 0) { return; }
    if (session.flipped.length >= 2) { return; }
    session.states[index] = 1;
    cardEl(index).classList.add("is-flipped");
    session.flipped.push(index);
    if (session.flipped.length === 2) {
      session.checking = true;
      session.moves += 1;
      updateHud();
      later(checkPair, CHECK_DELAY_MS);
    }
  }

  function checkPair() {
    var a = session.flipped[0];
    var b = session.flipped[1];
    session.flipped = [];
    if (session.deck[a] === session.deck[b]) {
      session.states[a] = 2;
      session.states[b] = 2;
      cardEl(a).classList.add("is-matched");
      cardEl(b).classList.add("is-matched");
      session.matchedPairs += 1;
      session.checking = false;
      if (session.matchedPairs >= level().pairs) {
        completeRound();
      }
      return;
    }
    later(function () {
      session.states[a] = 0;
      session.states[b] = 0;
      cardEl(a).classList.remove("is-flipped");
      cardEl(b).classList.remove("is-flipped");
      session.checking = false;
    }, FLIP_BACK_MS);
  }

  function resetRound() {
    clearTimers();
    session.deck = buildDeck(level().pairs);
    session.states = [];
    for (var i = 0; i < session.deck.length; i++) { session.states.push(0); }
    session.flipped = [];
    session.moves = 0;
    session.matchedPairs = 0;
    session.checking = false;
    session.done = false;
    renderBoard();
    updateHud();
  }

  function startRound() {
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    resetRound();
  }

  function stopRound() {
    session.done = true;
    clearTimers();
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  }

  function completeRound() {
    session.done = true;
    var levelNum = session.levelIndex + 1;
    var unlocked = readStored(LEVEL_KEY, 1, LEVELS.length) || 1;
    if (levelNum === unlocked && unlocked < LEVELS.length) {
      store(LEVEL_KEY, unlocked + 1);
    }
    window.ArcadeBridge && window.ArcadeBridge.report(BabyAnimalCore.buildPayload({
      moves: session.moves,
      levelIndex: levelNum,
      ageYears: CHILD_AGE
    }));
    els.finishMsg.textContent = "همهٔ جفت‌ها را با " + faNum(session.moves) + " حرکت پیدا کردی؛ حافظه‌ات تیز است.";
    els.finishScreen.hidden = false;
  }

  function syncIntro() {
    var levelNum = playLevelNum();
    session.levelIndex = levelNum - 1;
  }

  els.startBtn.addEventListener("click", startRound);
  els.againBtn.addEventListener("click", startRound);
  els.stopBtn.addEventListener("click", stopRound);
  els.restartBtn.addEventListener("click", resetRound);

  syncIntro();
  resetRound();
})();

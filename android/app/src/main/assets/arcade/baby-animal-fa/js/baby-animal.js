(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* جفت‌یابی بچه‌جانوران — پورت وفادار (source-derived) از بازی «Baby Animal Matching»
     مخزن https://github.com/loethen/freefocusgames @4b413da (لایسنس AGPL-3.0)؛
     بازتولید کد از منبع بالای با اجازه کارفرما و ذکر انتساب انجام شده است.
     هسته خالص (بالای این کامنت تا module.exports) قرارداد بارنامه را حفظ می‌کند:
     buildPayload / efficiencyOf / LEVELS — موج ۱.۲۸.۱۳ نردبان هفت‌مرحله‌ای شد؛ آزمون معیار همگام شده است. */

  /* نردبان هشت‌مرحله‌ای (موج ۱.۲۸.۱۶ — نردبان تخصصی کودک) — از ۳ جفت تا ۱۵ جفت با
     چهار بچه‌جانور تازه؛ روانشناسانه: فلات ۹ ساله با ۱۲ جفت در ۹ سالگی بسته شد و
     سقف قهرمان ۱۵ جفت (۶×۵) برای بچه‌های قوی است — حافظهٔ کاری گام‌به‌گام
     ۳→۴→۵→۶→۸→۱۰→۱۲→۱۵ جفت؛ هسته خالص (بالای این کامنت تا module.exports)
     قرارداد بارنامه را حفظ می‌کند: buildPayload / efficiencyOf / LEVELS — آزمون معیار همگام شده است. */
  var LEVELS = [
    { cols: 3, rows: 2, pairs: 3, minAge: 4 },
    { cols: 4, rows: 2, pairs: 4, minAge: 4 },
    { cols: 5, rows: 2, pairs: 5, minAge: 5 },
    { cols: 4, rows: 3, pairs: 6, minAge: 6 },
    { cols: 4, rows: 4, pairs: 8, minAge: 7 },
    { cols: 5, rows: 4, pairs: 10, minAge: 8 },
    { cols: 6, rows: 4, pairs: 12, minAge: 9 },
    { cols: 6, rows: 5, pairs: 15, minAge: 10 }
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

  /* قاعده عبور موج ۱.۲۷.۱۷۰ — passed دیگر بی‌اطلاع نیست: بازدهی پذیرفته یعنی
     حرکت‌ها ≤ دو برابر جفت‌ها (حافظه کاری کافی برای نشاندن نمادها)؛
     طلایی ۴ جفت با ۷ حرکت پابرجا می‌ماند (۷ ≤ ۸). */
  function passedOf(pairs, moves) {
    return moves <= pairs * 2 ? 1 : 0;
  }

  function buildPayload(input) {
    var data = input || {};
    var level = Math.min(LEVELS.length, Math.max(1, Math.round(data.levelIndex || 1)));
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
        passed: passedOf(pairs, moves)
      }
    };
  }

  var BabyAnimalCore = {
    LEVELS: LEVELS,
    efficiencyOf: efficiencyOf,
    passedOf: passedOf,
    entryLevelNum: entryLevelNum,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = BabyAnimalCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  /* ================================================================
     لایه رابط — بازسازی یک‌به‌یک vanilla از components/GameClient.tsx (۳۹۶ خط)
     و components/FlipCard.tsx (۹۸ خط) با متن فارسی و ارقام فارسی.
     ================================================================ */

  var AGE_KEY = "baby-animal-fa-age";
  var LEVEL_KEY = "baby-animal-fa-level";
  var BEST_KEY_PREFIX = "animalMatchBestTime_"; /* کلید رکورد عیناً از منبع */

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

  /* موج ۱.۲۸.۱۸ — سقف سنی خالص: از آرگومان می‌خواند تا در هارنس بی‌DOM هم تعیین‌رفتار باشد */
  function capLevelNum(age) {
    if (age === null || age === undefined) { return LEVELS.length; }
    var cap = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCap() { return capLevelNum(CHILD_AGE); }

  /* موج ۱.۲۸.۱۸ — آغاز سنی نردبان (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه»):
     نخستین پله‌ای که برای «سن − ۲» یا بالاتر ساخته شده است نقطهٔ آغاز کودک است —
     پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک.
     بی‌سن = پلهٔ ۱ (قرارداد کهن). خروجی هرگز از سقف سنی فراتر نمی‌رود؛
     این فقط پیش‌گزینش کارت منوست — کارت‌های باز زیرِ کف هم همچنان انتخاب‌شدنی می‌مانند. */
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
    var unlocked = readStored(LEVEL_KEY, 1, LEVELS.length) || 1;
    /* موج ۱.۲۸.۱۸ — آغاز سنی: کارت پیش‌گزینش هرگز پایین‌تر از پلهٔ هم‌سنِ کودک نمی‌افتد */
    return Math.max(Math.min(unlocked, ageCap()), entryLevelNum(CHILD_AGE));
  }

  /* دوازده تصویرسازی بچه‌جانور — هشت نشانی عین animals در GameClient.tsx
     (توله گربه خاکستری، جوجه اردک، فیل نوزاد، میمون، بره، گربه نارنجی، شیرزاد، آهو)
     + چهار نشانی تازهٔ موج ۱.۲۸.۱۳ برای نردبان عمیق‌تر (توله خرگوش، توله پاندا، توله روباه، توله خرس قطبی)
     + چهار نشانی تازهٔ موج ۱.۲۸.۱۶ برای سقف قهرمان ۱۵ جفتی (توله پنگوئن، توله خوک، سنجاپ، جغد)
     — بازتولید تمیز توله خرس قطبی هم‌موج (نسخهٔ پیشین متن مزاحم داشت) */
  var ANIMALS = [
    { id: 0, url: "img/animal-0.png" },
    { id: 1, url: "img/animal-1.png" },
    { id: 2, url: "img/animal-2.png" },
    { id: 3, url: "img/animal-3.png" },
    { id: 4, url: "img/animal-4.png" },
    { id: 5, url: "img/animal-5.png" },
    { id: 6, url: "img/animal-6.png" },
    { id: 7, url: "img/animal-7.png" },
    { id: 8, url: "img/animal-8.png" },
    { id: 9, url: "img/animal-9.png" },
    { id: 10, url: "img/animal-10.png" },
    { id: 11, url: "img/animal-11.png" },
    /* موج ۱.۲۸.۱۶ — چهار نشانی تازه برای سقف قهرمان ۱۵ جفتی (۶×۵=۳۰ خانه؛ ۱۵ جفت ≤ ۱۶ جانور) */
    { id: 12, url: "img/animal-12.png" },
    { id: 13, url: "img/animal-13.png" },
    { id: 14, url: "img/animal-14.png" },
    { id: 15, url: "img/animal-15.png" }
  ];

  /* difficultySettings + gridLayouts بر پایهٔ منبع (Easy 3×2/3، Medium 4×2/4، Hard 4×3/6،
     Expert 4×4/8) + سه پلهٔ تازهٔ نردبان ۱.۲۸.۱۳ (۵×۲ پرمهره، ۵×۴ قهرمان، ۶×۴ اسطوره)
     + پلهٔ تازهٔ موج ۱.۲۸.۱۶ (۶×۵ افسانه — سقف قهرمان با چهار جانور تازه) */
  var DIFFICULTIES = [
    { level: 0, label: "آسان", cols: 3, rows: 2, pairs: LEVELS[0].pairs, layoutClass: "ba-max-lg", cardPb: 110 },
    { level: 1, label: "متوسط", cols: 4, rows: 2, pairs: LEVELS[1].pairs, layoutClass: "ba-max-2xl", cardPb: 110 },
    { level: 2, label: "پرمهره", cols: 5, rows: 2, pairs: LEVELS[2].pairs, layoutClass: "ba-max-2xl", cardPb: 105 },
    { level: 3, label: "سخت", cols: 4, rows: 3, pairs: LEVELS[3].pairs, layoutClass: "ba-max-lg", cardPb: 105 },
    { level: 4, label: "حرفه‌ای", cols: 4, rows: 4, pairs: LEVELS[4].pairs, layoutClass: "ba-max-sm", cardPb: 100 },
    { level: 5, label: "قهرمان", cols: 5, rows: 4, pairs: LEVELS[5].pairs, layoutClass: "ba-max-lg", cardPb: 100 },
    { level: 6, label: "اسطوره", cols: 6, rows: 4, pairs: LEVELS[6].pairs, layoutClass: "ba-max-2xl", cardPb: 100 },
    /* موج ۱.۲۸.۱۶ — سقف قهرمان: ۳۰ خانه/۱۵ جفت؛ همان پهنای وسیع اسطوره، کارت کمی باریک‌تر */
    { level: 7, label: "افسانه", cols: 6, rows: 5, pairs: LEVELS[7].pairs, layoutClass: "ba-max-2xl", cardPb: 100 }
  ];

  var els = {
    board: document.getElementById("ba-board"),
    movesBadge: document.getElementById("ba-moves"),
    levelBadge: document.getElementById("ba-level"),
    timeBadge: document.getElementById("ba-time"),
    openScreen: document.getElementById("ba-open"),
    startBtn: document.getElementById("ba-start"),
    finishScreen: document.getElementById("ba-finish"),
    finishMsg: document.getElementById("ba-finish-msg"),
    againBtn: document.getElementById("ba-again"),
    stopBtn: document.getElementById("ba-stop"),
    restartBtn: document.getElementById("ba-restart"),
    difficultyBar: document.getElementById("ba-difficulty"),
    loading: document.getElementById("ba-loading"),
    resultMoves: document.getElementById("ba-result-moves"),
    resultTime: document.getElementById("ba-result-time"),
    resultBestLabel: document.getElementById("ba-result-best-label"),
    resultBest: document.getElementById("ba-result-best"),
    resultLevel: document.getElementById("ba-result-level")
  };

  var session = {
    levelIndex: 0,
    cards: [],
    flippedIndices: [],
    isChecking: false,
    checkDelayId: null,
    matchingSet: new Set(),
    moves: 0,
    startTime: 0,
    gameTime: 0,
    bestTime: null,
    showResults: false,
    isLoading: true,
    done: false,
    bootSeq: 0,
    timers: [],
    timerId: null
  };

  var diffBtns = [];

  function faTime(value) {
    return faNum(value.toFixed(1)).replace(".", "٫");
  }

  function difficulty() { return DIFFICULTIES[session.levelIndex]; }

  function clearTimers() {
    for (var i = 0; i < session.timers.length; i++) {
      window.clearTimeout(session.timers[i]);
    }
    session.timers = [];
    session.checkDelayId = null;
  }

  function later(fn, ms) {
    var id = window.setTimeout(fn, ms);
    session.timers.push(id);
    return id;
  }

  /* shuffleArray عیناً از منبع */
  function shuffleArray(array) {
    var shuffledArray = array.slice();
    for (var i = shuffledArray.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = shuffledArray[i];
      shuffledArray[i] = shuffledArray[j];
      shuffledArray[j] = tmp;
    }
    return shuffledArray;
  }

  /* createInitialCards عیناً از منبع */
  function createInitialCards(numPairs) {
    var availableAnimals = ANIMALS.slice(0, Math.min(numPairs, ANIMALS.length));
    if (availableAnimals.length < numPairs) {
      numPairs = availableAnimals.length;
    }
    var pairedAnimals = availableAnimals.concat(availableAnimals);
    var shuffledPairs = shuffleArray(pairedAnimals);
    return shuffledPairs.map(function (animal, index) {
      return {
        id: index,
        animalId: animal.id,
        imageUrl: animal.url,
        isFlipped: false,
        matched: false
      };
    });
  }

  /* preloadImages عیناً از منبع */
  function preloadImages(urls) {
    var promises = urls.map(function (url) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.src = url;
        img.onload = function () { resolve(); };
        img.onerror = function (err) { reject(err); };
      });
    });
    return Promise.all(promises);
  }

  function uniqueAnimalUrls() {
    var seen = {};
    var out = [];
    for (var i = 0; i < ANIMALS.length; i++) {
      var url = ANIMALS[i].url;
      if (!seen[url]) { seen[url] = true; out.push(url); }
    }
    return out;
  }

  function loadBestTime() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY_PREFIX + difficulty().pairs);
      return raw === null ? null : parseFloat(raw);
    } catch (e) {
      return null;
    }
  }

  /* updateBestTime عیناً از منبع */
  function updateBestTime(newTime) {
    var key = BEST_KEY_PREFIX + difficulty().pairs;
    if (session.bestTime === null || newTime < session.bestTime) {
      session.bestTime = newTime;
      try { window.localStorage.setItem(key, newTime.toString()); } catch (e) { /* دسترسی آزاد نیست */ }
    }
  }

  function stopLiveTimer() {
    if (session.timerId !== null) {
      window.clearInterval(session.timerId);
      session.timerId = null;
    }
  }

  function renderTimeBadge() {
    var t = session.showResults || session.done
      ? session.gameTime
      : (session.startTime ? (Date.now() - session.startTime) / 1000 : 0);
    els.timeBadge.textContent = "زمان: " + faTime(t);
  }

  function startLiveTimer() {
    stopLiveTimer();
    renderTimeBadge();
    session.timerId = window.setInterval(renderTimeBadge, 100);
  }

  function renderHud() {
    els.movesBadge.textContent = "حرکت: " + faNum(session.moves);
    var d = difficulty();
    els.levelBadge.textContent = d.label + " (" + faNum(d.cols) + "×" + faNum(d.rows) + ")";
    renderTimeBadge();
  }

  function renderLoading() {
    els.loading.hidden = !session.isLoading;
    els.restartBtn.disabled = session.isLoading;
  }

  function makeCard(index) {
    var card = document.createElement("button");
    card.type = "button";
    card.className = "ba-card";
    card.setAttribute("aria-label", "کارت پوشیده");
    var inner = document.createElement("span");
    inner.className = "ba-card__inner";
    var front = document.createElement("span"); /* FlipCard: Front of card — روی «؟» */
    front.className = "ba-card__face ba-card__face--front";
    var qmark = document.createElement("span");
    qmark.className = "ba-card__qmark";
    qmark.textContent = "؟";
    qmark.setAttribute("aria-hidden", "true");
    front.appendChild(qmark);
    var back = document.createElement("span"); /* FlipCard: Back of card — تصویر بچه‌جانور */
    back.className = "ba-card__face ba-card__face--back";
    var photo = document.createElement("span");
    photo.className = "ba-card__photo";
    var img = document.createElement("img");
    img.src = session.cards[index].imageUrl;
    img.alt = "بچه‌جانور " + faNum(session.cards[index].animalId + 1);
    img.draggable = false;
    img.decoding = "async";
    photo.appendChild(img);
    back.appendChild(photo);
    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);
    card.addEventListener("click", function () { onCardTap(index); });
    return card;
  }

  function renderBoard() {
    els.board.innerHTML = "";
    var d = difficulty();
    els.board.className = "ba-board cols-" + d.cols + " " + d.layoutClass;
    els.board.style.setProperty("--ba-card-pb", d.cardPb + "%");
    for (var i = 0; i < session.cards.length; i++) {
      els.board.appendChild(makeCard(i));
    }
  }

  function cardEl(index) {
    return els.board.children[index];
  }

  function applyCardState(index) {
    var card = session.cards[index];
    var el = cardEl(index);
    if (!el) { return; }
    el.classList.toggle("is-flipped", !!(card.isFlipped || card.matched));
    el.classList.toggle("is-matched", !!card.matched);
    el.classList.toggle("is-matching", session.matchingSet.has(index));
  }

  function hideResults() {
    els.finishScreen.hidden = true;
    els.board.classList.remove("ba-round-over");
  }

  function renderResults() {
    var d = difficulty();
    els.finishMsg.textContent = "آفرین!";
    els.resultMoves.textContent = faNum(session.moves);
    els.resultTime.textContent = faTime(session.gameTime);
    els.resultBestLabel.textContent = "بهترین زمان (" + d.label + "):";
    els.resultBest.textContent = session.bestTime !== null ? faTime(session.bestTime) : "—";
    els.resultLevel.textContent = d.label;
    els.board.classList.add("ba-round-over");
    els.finishScreen.hidden = false;
  }

  function renderDifficulty() {
    for (var i = 0; i < diffBtns.length; i++) {
      var locked = (DIFFICULTIES[i].level + 1) > ageCap();
      var blocked = (session.moves > 0 && !session.showResults) || session.isLoading;
      var btn = diffBtns[i];
      btn.disabled = blocked || locked;
      btn.classList.toggle("is-active", session.levelIndex === i);
      btn.setAttribute("aria-pressed", session.levelIndex === i ? "true" : "false");
    }
  }

  function buildDifficultyButtons() {
    for (var i = 0; i < DIFFICULTIES.length; i++) {
      (function (setting) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ba-btn ba-btn--secondary ba-btn--sm ba-diff-btn";
        btn.textContent = setting.label + " (" + faNum(setting.cols) + "×" + faNum(setting.rows) + ")";
        btn.addEventListener("click", function () { handleDifficultyChange(setting.level); });
        els.difficultyBar.appendChild(btn);
        diffBtns.push(btn);
      })(DIFFICULTIES[i]);
    }
  }

  function onCardTap(index) {
    /* guard عیناً از handleCardClick منبع */
    if (session.isLoading || session.isChecking || session.checkDelayId !== null || session.done) { return; }
    var card = session.cards[index];
    if (!card || card.isFlipped || card.matched || session.matchingSet.has(index) || session.flippedIndices.length === 2) { return; }
    card.isFlipped = true;
    applyCardState(index);
    session.flippedIndices.push(index);
    if (session.flippedIndices.length === 2) {
      /* «Block clicks immediately» + setCheckDelay(550) از منبع */
      session.isChecking = true;
      session.checkDelayId = later(checkPair, CHECK_DELAY_MS);
    }
  }

  /* checkMatchCallback عیناً از منبع (با ۵۵۰ms تأخیر و ۸۰۰ms بازگشت) */
  function checkPair() {
    session.checkDelayId = null;
    if (session.flippedIndices.length !== 2) { return; }
    var a = session.flippedIndices[0];
    var b = session.flippedIndices[1];
    var card1 = session.cards[a];
    var card2 = session.cards[b];
    if (!card1 || !card2) {
      session.flippedIndices = [];
      session.isChecking = false;
      return;
    }
    session.moves += 1;
    renderHud();
    if (card1.animalId === card2.animalId) {
      /* جفت درست — همه کارت‌های هم‌شناسه ماندگار می‌شوند و پاپ می‌کنند */
      for (var i = 0; i < session.cards.length; i++) {
        if (session.cards[i].animalId === card1.animalId) {
          session.cards[i].matched = true;
          session.matchingSet.add(session.cards[i].id);
          applyCardState(i);
        }
      }
      session.flippedIndices = [];
      session.isChecking = false;
      var allMatched = session.cards.length > 0 && !session.showResults && session.cards.every(function (c) { return c.matched; });
      if (allMatched) { completeRound(); }
    } else {
      /* جفت نادرست — پس از ۸۰۰ms برمی‌گردند */
      session.isChecking = true;
      session.checkDelayId = later(function () {
        session.cards[a].isFlipped = false;
        session.cards[b].isFlipped = false;
        applyCardState(a);
        applyCardState(b);
        session.flippedIndices = [];
        session.isChecking = false;
        session.checkDelayId = null;
      }, FLIP_BACK_MS);
    }
  }

  /* effect پایان بازی منبع: زمان پیش از تأخیر ۶۰۰ms قفل می‌شود؛ سپس رکورد + نتایج + کانفتی */
  function completeRound() {
    var endTime = Date.now();
    var elapsedTime = (endTime - session.startTime) / 1000;
    session.gameTime = elapsedTime;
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
    later(function () {
      if (session.done) { return; }
      updateBestTime(elapsedTime);
      session.showResults = true;
      session.done = true;
      stopLiveTimer();
      renderHud();
      renderResults();
      renderDifficulty();
      fireConfetti();
    }, 600);
  }

  /* مسیر mount/difficulty-change منبع — با پیش‌بارگیری تصویرها */
  function bootRound() {
    var seq = ++session.bootSeq;
    session.isLoading = true;
    session.showResults = false;
    session.done = false;
    session.startTime = 0;
    clearTimers();
    session.matchingSet = new Set();
    stopLiveTimer();
    hideResults();
    renderHud();
    renderDifficulty();
    renderLoading();
    preloadImages(uniqueAnimalUrls())
      .then(function () {
        if (session.done || seq !== session.bootSeq) { return; }
        setupCards();
      })
      .catch(function (error) {
        console.error("Failed to preload images:", error);
        if (seq !== session.bootSeq) { return; }
        session.isLoading = false;
        renderLoading();
        renderDifficulty();
      });
  }

  function setupCards() {
    session.cards = createInitialCards(difficulty().pairs);
    session.flippedIndices = [];
    session.isChecking = false;
    session.moves = 0;
    session.bestTime = loadBestTime();
    renderBoard();
    renderHud();
    renderDifficulty();
    renderLoading();
    session.startTime = Date.now();
    session.isLoading = false;
    renderLoading();
    renderDifficulty();
    startLiveTimer();
  }

  /* resetGame عیناً از منبع — بدون پیش‌بارگیری، با تأخیر ۱۰۰ms */
  function resetRound() {
    session.isLoading = true;
    session.showResults = false;
    session.done = false;
    session.startTime = 0;
    clearTimers();
    session.matchingSet = new Set();
    session.gameTime = 0;
    stopLiveTimer();
    hideResults();
    session.cards = createInitialCards(difficulty().pairs);
    session.flippedIndices = [];
    session.isChecking = false;
    session.moves = 0;
    session.bestTime = loadBestTime();
    renderBoard();
    renderHud();
    renderDifficulty();
    renderLoading();
    later(function () {
      if (session.done) { return; }
      session.startTime = Date.now();
      session.isLoading = false;
      renderLoading();
      renderDifficulty();
      startLiveTimer();
    }, 100);
  }

  /* شروع دور جلسه — ArcadeBridge.begin() روی «شروع» و «دوباره» */
  function startRound(usePreload) {
    els.openScreen.hidden = true;
    els.finishScreen.hidden = true;
    window.ArcadeBridge && window.ArcadeBridge.begin();
    if (usePreload) { bootRound(); } else { resetRound(); }
  }

  function stopRound() {
    session.done = true;
    session.bootSeq += 1;
    clearTimers();
    stopLiveTimer();
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  }

  /* handleDifficultyChange عیناً از منبع + پین سنی مرکز */
  function handleDifficultyChange(newLevel) {
    if ((session.moves > 0 && !session.showResults) || session.isLoading) { return; }
    if (newLevel + 1 > ageCap()) { return; }
    if (session.levelIndex === newLevel) { return; }
    session.levelIndex = newLevel;
    if (session.showResults) {
      startRound(true);
    } else {
      bootRound();
    }
  }

  /* کانفتی پایان — بستِ vanilla معادل confetti({particleCount:200, spread:120, origin:{y:0.5}, zIndex:100})
     موج ۱.۲۷.۱۷۰ — گارد reduce-motion: با ترجیح کاهش حرکت، کانفتی در همان برکه تعریف بی‌اجرا می‌ماند
     (بنر و پاپ‌های پایان از قبل با CSS خاموش می‌شوند؛ اینجا جلوی ۲۰۰ ذره متحرک روی canvas گرفته می‌شود). */
  function fireConfetti() {
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
    } catch (e) { /* محیط بدون matchMedia: کانفتی مثل قبل می‌ماند */ }
    var canvas = document.createElement("canvas");
    canvas.className = "ba-confetti";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var COLORS = ["#26ccff", "#a25ffc", "#93b23c", "#e8becc", "#ffdc00"];
    var parts = [];
    for (var i = 0; i < 200; i++) {
      var angle = Math.PI / 2 + (Math.random() - 0.5) * (120 * Math.PI / 180);
      var speed = 50 * (0.75 + Math.random() * 0.5);
      parts.push({
        x: W / 2,
        y: H / 2,
        vx: Math.cos(angle) * speed,
        vy: -Math.sin(angle) * speed,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        ticks: 200
      });
    }
    (function frame() {
      ctx.clearRect(0, 0, W, H);
      var alive = 0;
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        if (p.ticks <= 0) { continue; }
        alive += 1;
        p.ticks -= 1;
        p.vx *= 0.9;
        p.vy = p.vy * 0.9 + 1; /* decay + gravity مثل canvas-confetti */
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.ticks / 60));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive > 0) {
        window.requestAnimationFrame(frame);
      } else if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    })();
  }

  els.startBtn.addEventListener("click", function () { startRound(true); });
  els.againBtn.addEventListener("click", function () { startRound(false); });
  els.stopBtn.addEventListener("click", stopRound);
  els.restartBtn.addEventListener("click", resetRound);

  /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): دورِ در جریان با پنهان‌شدن برگه بی‌ثبات
     می‌شود — بدون گزارش پل؛ همان مسیر دکمه «پایان». الگوی چالش ده‌ثانیه ۱۷۴؛ روی صفحه آغاز
     و صحنه نتایج بی‌اثر است. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !session.done && els.openScreen.hidden) {
      stopRound();
    }
  });

  buildDifficultyButtons();

  function syncIntro() {
    var levelNum = playLevelNum();
    session.levelIndex = levelNum - 1;
  }

  syncIntro();
  bootRound();
})();

(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* جدول شولته — بازپیاده‌سازی آزاد (clean-room) از پارادایم FreeFocusGames؛
     هیچ کدی از منبع کپی نشده است. فرمان کارفرما: تایمر و بهترین‌زمان حذف شده‌اند —
     فقط شمارش خطا و نشانگر «عدد بعدی»؛ صفحه همیشه روشن می‌ماند.
     موج ۱.۲۸.۱۳ — نردبان شش‌مرحله‌ای از ۳×۳ تا ۷×۷ به حکم «عمیق‌تر کردن نردبان‌ها»:
     گشایش با دقت ۸۵٪، پین سنی هر پله، و سقف قهرمان بی‌نشانگر؛ مکانیک بی‌تغییر.
     موج ۱.۲۸.۱۶ — نردبان هشت‌مرحله‌ای: ۸×۸ در ۹ سالگی و ۸×۸ بی‌نشانگر به‌عنوان سقف قهرمان. */
  var GRID_SIZE = 5;
  var CELL_TOTAL = GRID_SIZE * GRID_SIZE;
  var HIT_FLASH_MS = 150;
  var ERR_FLASH_MS = 300;
  var WRONG_TAPS_MAX = 200;

  /* نردبان ده‌مرحله‌ای (موج ۱.۲۸.۱۶ نردبان تخصصی کودک + ۱.۲۸.۱۷ همه پایه‌ها) — پین سنی هر پله؛
     روانشناسانه: نخست تراکم (اندازهٔ جدول تا ۸×۸) و بعد شفافیت (حذف نشانگر) — هر سن
     ۴ تا ۱۰ پلهٔ تازهٔ خودش را دارد (فلات ۹ ساله با ۸×۸ بسته شد)؛ موج ۱.۲۸.۱۷ سقف قهرمان
     پایه پنجم و ششم را داد: نه‌درنه (۸۱ لمس) در ۱۱+ و اسطورهٔ هشتادویک بی‌نشانگر در ۱۲+ —
     همان محور تراکم‌سپس‌شفافیت، مکانیک و ملاک گشایش ۸۵٪ بی‌تغییر */
  var LEVELS = [
    { title: "گرمایش", size: 3, hiddenNext: false, minAge: 4 },
    { title: "کوچک", size: 4, hiddenNext: false, minAge: 5 },
    { title: "استاندارد", size: 5, hiddenNext: false, minAge: 6 },
    { title: "بزرگ", size: 6, hiddenNext: false, minAge: 7 },
    { title: "پیشه‌ور", size: 7, hiddenNext: false, minAge: 8 },
    { title: "بزرگ‌تر", size: 8, hiddenNext: false, minAge: 9 },
    { title: "بدون نشانگر", size: 7, hiddenNext: true, minAge: 10 },
    { title: "اسطورهٔ بی‌نشانگر", size: 8, hiddenNext: true, minAge: 10 },
    { title: "نه‌درنه", size: 9, hiddenNext: false, minAge: 11 },
    { title: "اسطورهٔ هشتادویک", size: 9, hiddenNext: true, minAge: 12 }
  ];
  var UNLOCK_ACCURACY = 85;
  var LEVEL_KEY = "schulte-table-fa-level";

  function cellTotalOf(levelIndex) {
    var level = LEVELS[Math.min(LEVELS.length, Math.max(1, levelIndex)) - 1];
    return level.size * level.size;
  }

  function buildBoard(size) {
    var total = typeof size === "number" && isFinite(size) && size >= 2 && size <= 9
      ? Math.round(size) * Math.round(size)
      : CELL_TOTAL;
    var values = [];
    var n;
    for (n = 1; n <= total; n++) {
      values.push(n);
    }
    for (var i = values.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = values[i];
      values[i] = values[j];
      values[j] = swap;
    }
    return values;
  }

  function accuracyOf(correctTaps, wrongTaps) {
    var total = correctTaps + wrongTaps;
    if (total <= 0) {
      return 100;
    }
    return Math.round((correctTaps * 100) / total);
  }

  function clampWrongTaps(value) {
    if (typeof value !== "number" || !isFinite(value)) {
      return 0;
    }
    var n = Math.round(value);
    if (n < 0) {
      return 0;
    }
    if (n > WRONG_TAPS_MAX) {
      return WRONG_TAPS_MAX;
    }
    return n;
  }

  function normalizeAge(value) {
    if (typeof value !== "number" || !isFinite(value) || !Number.isInteger(value)) {
      return null;
    }
    return value >= 3 && value <= 15 ? value : null;
  }

  function buildPayload(input) {
    var data = input || {};
    var level = typeof data.levelIndex === "number" && isFinite(data.levelIndex)
      ? Math.min(LEVELS.length, Math.max(1, Math.round(data.levelIndex)))
      : 1;
    var wrong = clampWrongTaps(data.wrongTaps);
    var correct = typeof data.correctTaps === "number" && isFinite(data.correctTaps)
      ? Math.max(0, Math.round(data.correctTaps))
      : cellTotalOf(level);
    var detailIn = Array.isArray(data.detail) ? data.detail : [];
    var detail = [];
    for (var i = 0; i < detailIn.length && i < 30; i++) {
      var d = detailIn[i] || {};
      var rt = typeof d.rt === "number" && isFinite(d.rt) ? Math.max(0, Math.min(600000, Math.round(d.rt))) : 0;
      var err = typeof d.err === "number" && isFinite(d.err) ? Math.max(0, Math.min(20, Math.round(d.err))) : 0;
      detail.push({ rt: rt, err: err });
    }
    return {
      schema_version: 1,
      game_slug: "schulte-table-fa",
      level_index: level,
      end_state: "completed",
      score_raw: accuracyOf(correct, wrong),
      age_years: normalizeAge(data.ageYears),
      metrics: {
        st_wrong_taps: wrong,
        st_detail: detail,
        passed: 1
      }
    };
  }

  var SchulteTableCore = {
    GRID_SIZE: GRID_SIZE,
    CELL_TOTAL: CELL_TOTAL,
    LEVELS: LEVELS,
    cellTotalOf: cellTotalOf,
    UNLOCK_ACCURACY: UNLOCK_ACCURACY,
    buildBoard: buildBoard,
    accuracyOf: accuracyOf,
    entryLevelNum: entryLevelNum,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = SchulteTableCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  var AGE_KEY = "schulte-table-fa-age";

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

  /* حافظهٔ نردبان + پین سنی — الگوی چراغ واکنش */
  function readProgress() {
    try {
      var value = parseInt(window.localStorage.getItem(LEVEL_KEY) || "1", 10);
      return value >= 1 && value <= LEVELS.length ? value : 1;
    } catch (e) {
      return 1;
    }
  }

  function saveProgress(levelNum) {
    try {
      window.localStorage.setItem(LEVEL_KEY, String(levelNum));
    } catch (e) {
      return;
    }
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
     بی‌سن = پلهٔ ۱ (قرارداد کهن). خروجی هرگز از سقف سنی فراتر نمی‌رود. */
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
    /* موج ۱.۲۸.۱۸ — آغاز سنی: ادامهٔ پیشرفت هرگز پایین‌تر از پلهٔ هم‌سنِ کودک نمی‌افتد */
    return Math.max(Math.min(readProgress(), ageCap()), entryLevelNum(CHILD_AGE));
  }

  var els = {
    nextBadge: document.getElementById("st-next"),
    errorsBadge: document.getElementById("st-errors"),
    board: document.getElementById("st-board"),
    stopBtn: document.getElementById("st-stop"),
    restartBtn: document.getElementById("st-restart"),
    openScreen: document.getElementById("st-open"),
    startBtn: document.getElementById("st-start"),
    openKicker: document.getElementById("st-open-kicker"),
    openHint: document.getElementById("st-open-hint"),
    map: document.getElementById("st-map"),
    finishScreen: document.getElementById("st-finish"),
    finishErrors: document.getElementById("st-finish-errors"),
    finishLine: document.getElementById("st-finish-line"),
    nextBtn: document.getElementById("st-next"),
    againBtn: document.getElementById("st-again")
  };

  var session = {
    levelIndex: 0,
    cellTotal: CELL_TOTAL,
    values: [],
    cellEls: [],
    expected: 1,
    correctTaps: 0,
    wrong: 0,
    locked: true,
    startedAt: 0,
    lastAcceptAt: null,
    wrongSinceLast: 0,
    detail: []
  };

  function level() { return LEVELS[session.levelIndex]; }

  function updateHud() {
    if (level().hiddenNext) {
      els.nextBadge.textContent = "بدون نشانگر — اعداد را به ترتیب لمس کن";
    } else {
      els.nextBadge.textContent = "عدد بعدی: " + faNum(session.expected);
    }
    els.errorsBadge.textContent = "خطاها: " + faNum(session.wrong);
  }

  function makeCell(value) {
    var cell = document.createElement("button");
    cell.type = "button";
    cell.className = "st-cell";
    cell.dataset.value = String(value);
    cell.setAttribute("aria-label", "عدد " + faNum(value));
    cell.textContent = faNum(value);
    cell.addEventListener("click", onCellEvent);
    return cell;
  }

  function renderBoard() {
    els.board.innerHTML = "";
    els.board.style.gridTemplateColumns = "repeat(" + level().size + ", 1fr)";
    els.board.dataset.size = String(level().size);
    els.board.setAttribute("aria-label", "جدول شولته " + faNum(level().size) + " در " + faNum(level().size));
    session.cellEls = [];
    for (var i = 0; i < session.values.length; i++) {
      var cell = makeCell(session.values[i]);
      els.board.appendChild(cell);
      session.cellEls.push(cell);
    }
  }

  function flashCell(cell, cls, ms, after) {
    cell.classList.add(cls);
    window.setTimeout(function () {
      cell.classList.remove(cls);
      if (typeof after === "function") {
        after(cell);
      }
    }, ms);
  }

  function onCellEvent(e) {
    onCellTap(e.currentTarget);
  }

  function onCellTap(cell) {
    if (session.locked) {
      return;
    }
    var value = Number(cell.dataset.value);
    if (value < session.expected) {
      return;
    }
    if (value === session.expected) {
      acceptCell(cell);
      return;
    }
    session.wrong += 1;
    session.wrongSinceLast += 1;
    updateHud();
    flashCell(cell, "err", ERR_FLASH_MS);
  }

  function acceptCell(cell) {
    var now = performance.now();
    var rt = Math.round(now - (session.lastAcceptAt === null ? session.startedAt : session.lastAcceptAt));
    session.detail.push({
      rt: Math.max(0, Math.min(600000, rt)),
      err: Math.max(0, Math.min(20, session.wrongSinceLast))
    });
    session.wrongSinceLast = 0;
    session.lastAcceptAt = now;
    session.correctTaps += 1;
    session.expected += 1;
    updateHud();
    flashCell(cell, "hit", HIT_FLASH_MS, function (el) {
      el.classList.add("found");
    });
    if (session.expected > session.cellTotal) {
      completeRound();
    }
  }

  function resetRound() {
    session.values = buildBoard(level().size);
    session.cellTotal = level().size * level().size;
    session.expected = 1;
    session.correctTaps = 0;
    session.wrong = 0;
    session.locked = false;
    session.startedAt = performance.now();
    session.lastAcceptAt = null;
    session.wrongSinceLast = 0;
    session.detail = [];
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
    session.locked = true;
    els.finishScreen.hidden = true;
    els.openScreen.hidden = false;
  }

  function completeRound() {
    session.locked = true;
    var accuracy = accuracyOf(session.correctTaps, session.wrong);
    var unlockedBefore = readProgress();
    var passed = accuracy >= UNLOCK_ACCURACY;
    if (passed && session.levelIndex + 1 === unlockedBefore && unlockedBefore < LEVELS.length) {
      saveProgress(unlockedBefore + 1);
    }
    window.ArcadeBridge && window.ArcadeBridge.report(SchulteTableCore.buildPayload({
      wrongTaps: session.wrong,
      correctTaps: session.correctTaps,
      levelIndex: session.levelIndex + 1,
      detail: session.detail,
      ageYears: CHILD_AGE
    }));
    els.finishErrors.textContent = "خطاها: " + faNum(session.wrong);
    var unlockedNow = readProgress();
    if (unlockedNow > unlockedBefore && unlockedNow <= ageCap()) {
      els.finishLine.hidden = false;
      els.finishLine.textContent = "مرحلهٔ بعد باز شد: " + LEVELS[unlockedNow - 1].title;
    } else if (session.levelIndex + 1 < LEVELS.length && !passed) {
      els.finishLine.hidden = false;
      els.finishLine.textContent = "برای باز شدن مرحلهٔ بعد، خطاها را کمتر کن";
    } else {
      els.finishLine.hidden = true;
    }
    /* موج بازخورد خانم زمان‌زایی — «باید گزینه مرحله بعد هم بیاد نه فقط گزینه دوباره» */
    if (els.nextBtn) {
      els.nextBtn.hidden = !(unlockedNow > unlockedBefore && unlockedNow <= ageCap());
    }
    els.finishScreen.hidden = false;
  }

  els.startBtn.addEventListener("click", startRound);
  els.againBtn.addEventListener("click", startRound);
  if (els.nextBtn) {
    /* مرحلهٔ بعد — نردبان به پیشانی تازه رسیده و همان‌جا آغاز می‌شود */
    els.nextBtn.addEventListener("click", function () {
      refreshOpen();
      startRound();
    });
  }
  els.stopBtn.addEventListener("click", stopRound);
  els.restartBtn.addEventListener("click", resetRound);

  /* نقشهٔ نردبان و متن آغاز — الگوی چراغ واکنش/مسیر پیوند */
  function makeMapNode() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M12 2.4l2.94 6.32 6.66.62-5.04 4.44 1.5 6.52L12 16.86l-6.06 3.44 1.5-6.52-5.04-4.44 6.66-.62z");
    svg.appendChild(path);
    return svg;
  }

  function renderMap() {
    if (!els.map) { return; }
    while (els.map.firstChild) { els.map.removeChild(els.map.firstChild); }
    var playLevel = playLevelNum();
    var doneCount = readProgress() - 1;
    for (var i = 1; i <= LEVELS.length; i++) {
      if (i > 1) {
        var trail = document.createElement("span");
        trail.className = "play-map__trail";
        els.map.appendChild(trail);
      }
      var node = document.createElement("span");
      node.className = "play-map__node";
      if (i <= doneCount) {
        node.classList.add("play-map__node--done");
      } else if (i === playLevel) {
        node.classList.add("play-map__node--cur");
      } else {
        node.classList.add("play-map__node--lock");
      }
      node.appendChild(makeMapNode());
      els.map.appendChild(node);
    }
  }

  function refreshOpen() {
    var levelNum = playLevelNum();
    session.levelIndex = levelNum - 1;
    session.cellTotal = level().size * level().size;
    if (els.openKicker) {
      els.openKicker.textContent = "مرحلهٔ امروز: " + level().title + " (" + faNum(level().size) + " در " + faNum(level().size) + ")";
    }
    if (els.openHint) {
      els.openHint.textContent = level().hiddenNext
        ? "جدولی " + faNum(level().size) + " در " + faNum(level().size) + " داری؛ نشانگر عدد بعدی خاموش است — اعداد را از ۱ به ترتیب پیدا کن و لمس کن."
        : "جدولی " + faNum(level().size) + " در " + faNum(level().size) + " داری؛ از ۱ شروع کن و هر بار عدد بعدی را تا " + faNum(level().size * level().size) + " در جدول پیدا کن و لمس کن. عجله نکن؛ مهم این است که خطاها کم باشند.";
    }
    renderMap();
  }

  refreshOpen();
  session.values = buildBoard(level().size);
  session.cellTotal = level().size * level().size;
  renderBoard();
  updateHud();

  /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): دورِ در جریان با پنهان‌شدن برگه بی‌ثبات
     می‌شود — بدون گزارش پل و بدون رتبه؛ بازگشت به صفحه آغاز. الگوی چالش ده‌ثانیه ۱۷۴؛
     روی صفحه آغاز/پایان بی‌اثر است (locked=true). */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !session.locked) {
      stopRound();
    }
  });
})();

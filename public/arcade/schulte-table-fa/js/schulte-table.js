(function () {
  "use strict";

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  /* جدول شولته کلاسیک ۵×۵ — بازپیاده‌سازی آزاد (clean-room) از پارادایم FreeFocusGames؛
     هیچ کدی از منبع کپی نشده است. فرمان کارفرما: تایمر و بهترین‌زمان حذف شده‌اند —
     فقط شمارش خطا و نشانگر «عدد بعدی»؛ صفحه همیشه روشن می‌ماند. */
  var GRID_SIZE = 5;
  var CELL_TOTAL = GRID_SIZE * GRID_SIZE;
  var HIT_FLASH_MS = 150;
  var ERR_FLASH_MS = 300;
  var WRONG_TAPS_MAX = 200;

  function buildBoard() {
    var values = [];
    var n;
    for (n = 1; n <= CELL_TOTAL; n++) {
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
    var wrong = clampWrongTaps(data.wrongTaps);
    var correct = typeof data.correctTaps === "number" && isFinite(data.correctTaps)
      ? Math.max(0, Math.round(data.correctTaps))
      : CELL_TOTAL;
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
      level_index: 1,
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
    buildBoard: buildBoard,
    accuracyOf: accuracyOf,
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

  var els = {
    nextBadge: document.getElementById("st-next"),
    errorsBadge: document.getElementById("st-errors"),
    board: document.getElementById("st-board"),
    stopBtn: document.getElementById("st-stop"),
    restartBtn: document.getElementById("st-restart"),
    openScreen: document.getElementById("st-open"),
    startBtn: document.getElementById("st-start"),
    finishScreen: document.getElementById("st-finish"),
    finishErrors: document.getElementById("st-finish-errors"),
    againBtn: document.getElementById("st-again")
  };

  var session = {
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

  function updateHud() {
    els.nextBadge.textContent = "عدد بعدی: " + faNum(session.expected);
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
    if (session.expected > CELL_TOTAL) {
      completeRound();
    }
  }

  function resetRound() {
    session.values = buildBoard();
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
    window.ArcadeBridge && window.ArcadeBridge.report(SchulteTableCore.buildPayload({
      wrongTaps: session.wrong,
      detail: session.detail,
      ageYears: CHILD_AGE
    }));
    els.finishErrors.textContent = "خطاها: " + faNum(session.wrong);
    els.finishScreen.hidden = false;
  }

  els.startBtn.addEventListener("click", startRound);
  els.againBtn.addEventListener("click", startRound);
  els.stopBtn.addEventListener("click", stopRound);
  els.restartBtn.addEventListener("click", resetRound);

  /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): دورِ در جریان با پنهان‌شدن برگه بی‌ثبات
     می‌شود — بدون گزارش پل و بدون رتبه؛ بازگشت به صفحه آغاز. الگوی چالش ده‌ثانیه ۱۷۴؛
     روی صفحه آغاز/پایان بی‌اثر است (locked=true). */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !session.locked) {
      stopRound();
    }
  });

  session.values = buildBoard();
  renderBoard();
  updateHud();
})();

/* برج برنامه‌ریزی (tower-fa) — مرکز جامع سنجش
 *
 * پورت مفهومی از افزونهٔ متن‌باز @jspsych-contrib/plugin-tower-of-london
 * (لایسنس MIT، Josh de Leeuw — src/index.ts) به جاوااسکریپت خالص خودکفا:
 *   - سه میله با ظرفیت کلاسیک TOL یعنی ۳/۲/۱ توپ؛
 *   - هر حرکت فقط توپِ بالای یک میله (pop/push) با بررسی ظرفیت مقصد؛
 *   - تعامل دو-لمسی (انتخاب میلهٔ مبدأ، سپس میلهٔ مقصد؛ لمس دوباره = لغو)؛
 *   - مقایسهٔ حالت جاری با حالت هدف (طول هر میله + ترتیب توپ‌ها)؛
 *   - شمارش حرکت در برابر کمینهٔ از پیش معلوم.
 * هیچ فایلی از افزونهٔ مبنا عیناً کپی نشده است؛ نگاشت کامل در
 * docs/provenance/tower-fa-source.md.
 */
(function () {
  "use strict";

  /* ---------- اعداد فارسی (همان الگوی arcade/2048-fa) ---------- */

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function faDec(value, places) {
    return faNum(value.toFixed(places)).replace(".", "٫");
  }

  function prefersReducedMotion() {
    return window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ---------- ثابت‌های بازی ---------- */

  // ظرفیت کلاسیک برج لندن: میلهٔ بلند ۳، میانه ۲، کوتاه ۱
  var PEG_CAPACITIES = [3, 2, 1];

  var BALL_COLORS = {
    R: "ball-red",
    B: "ball-blue",
    G: "ball-green",
    Y: "ball-yellow"
  };

  // هشت مسئلهٔ نردبان؛ شروع کلاسیک TOL-C (هر سه توپ روی میلهٔ بلند).
  // توپ‌ها در هر آرایه از پایین به بالا؛ «min» کمینهٔ حرکت است که با
  // پیمایش BFS کامل فضای حالت راستی‌آزمایی شده است.
  var PROBLEMS = [
    { start: [["R", "B", "G"], [], []], goal: [["R"], ["B"], ["G"]], min: 2 },
    { start: [["B", "G", "Y"], [], []], goal: [["B"], ["Y", "G"], []], min: 2 },
    { start: [["G", "R", "Y"], [], []], goal: [["G", "Y"], ["R"], []], min: 3 },
    { start: [["Y", "B", "G"], [], []], goal: [[], ["G", "B"], ["Y"]], min: 3 },
    { start: [["R", "Y", "B"], [], []], goal: [["Y"], ["B"], ["R"]], min: 4 },
    { start: [["G", "B", "R"], [], []], goal: [["B"], ["R"], ["G"]], min: 4 },
    { start: [["B", "R", "Y"], [], []], goal: [["Y"], ["R"], ["B"]], min: 5 },
    { start: [["Y", "G", "B"], [], []], goal: [["G", "B"], [], ["Y"]], min: 5 }
  ];

  var TOTAL_MIN = PROBLEMS.reduce(function (sum, p) { return sum + p.min; }, 0);

  // هندسهٔ بورد — هماهنگ با style/tower.css (ارتفاع بورد ۲۲۴، میلهٔ پایه ۱۴)
  var METRICS = {
    ball: 52,      // قطر توپ
    gap: 8,        // فاصلهٔ عمودی میان توپ‌ها
    pegW: 16,      // پهنای میله
    baseH: 14,     // ارتفاع میلهٔ پایه
    slotH: 60      // ball + gap
  };

  var BEST_KEY = "tower-fa-best"; // پیشوند مجاز localStorage

  /* ---------- عناصر صفحه ---------- */

  var els = {
    problemBadge: document.getElementById("tower-problem"),
    movesBadge: document.getElementById("tower-moves"),
    restartBtn: document.getElementById("tower-restart"),
    goalBoard: document.getElementById("tower-goal"),
    playBoard: document.getElementById("tower-play"),
    solvedBadge: document.getElementById("tower-solved"),
    endPanel: document.getElementById("tower-end"),
    endAvg: document.getElementById("tower-end-avg"),
    endBest: document.getElementById("tower-end-best"),
    againBtn: document.getElementById("tower-again")
  };

  var session = {
    index: 0,
    state: null,      // وضعیت جاری: سه آرایه از پایین به بالا
    selected: null,   // میلهٔ انتخاب‌شده یا null
    moves: 0,         // حرکت‌های مسئلهٔ جاری
    totalMoves: 0,    // مجموع حرکت‌های دور (هشت مسئله)
    locked: false,    // پس از رسیدن به هدف تا جابه‌جایی بعدی
    over: false,      // پایان دور
    ballEls: {}       // رنگ توپ → عنصر DOM (برای انیمیشن نرم)
  };

  /* ---------- ابزارهای نگاشت هندسی ---------- */

  // موقعیت افقی میله‌ها: پهنای بورد تقسیم بر ۴ — الگوی افزونهٔ مبنا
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
        var zone = document.createElement("div");
        zone.className = "peg-zone";
        zone.dataset.peg = String(i);
        zone.setAttribute("role", "button");
        zone.setAttribute("tabindex", "0");
        zone.setAttribute("aria-label",
          "میلهٔ " + faNum(i + 1) + " با ظرفیت " + faNum(cap) + " توپ");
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

  // بازچینش همهٔ توپ‌ها پس از حرکت — transition در CSS نرم حرکت می‌دهد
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
      zones[k].classList.toggle(
        "zone-selected",
        session.selected !== null && Number(zones[k].dataset.peg) === session.selected
      );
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
        // شروع دوبارهٔ انیمیشن در لمس‌های پشت‌سرهم
        void zones[k].offsetWidth;
        zones[k].classList.add("denied");
        window.setTimeout(function (el) {
          el.classList.remove("denied");
        }, 340, zones[k]);
        break;
      }
    }
  }

  /* ---------- منطق بازی (پورت قواعد افزونهٔ مبنا) ---------- */

  // پورت tryMove: برداشتن توپِ بالای میلهٔ مبدأ و گذاشتن روی میلهٔ مقصد
  // در صورت وجود جا؛ در غیر این صورت بدون تغییر.
  function tryMove(from, to) {
    var fromPeg = session.state[from];
    var toPeg = session.state[to];
    var capacity = PEG_CAPACITIES[to];

    if (fromPeg.length === 0) return false;
    if (toPeg.length >= capacity) return false;

    var ball = fromPeg.pop();
    toPeg.push(ball);
    session.moves += 1;
    session.totalMoves += 1;
    return true;
  }

  // پورت checkGoal: مقایسهٔ طول هر میله و ترتیب توپ‌ها با حالت هدف
  function checkGoal() {
    var goal = PROBLEMS[session.index].goal;
    for (var i = 0; i < 3; i++) {
      if (session.state[i].length !== goal[i].length) return false;
      for (var j = 0; j < session.state[i].length; j++) {
        if (session.state[i][j] !== goal[i][j]) return false;
      }
    }
    return true;
  }

  // پورت handleInteraction: انتخاب/لغو/حرکت با دو لمس
  function onPegTap(i) {
    if (session.over || session.locked) return;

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
      // مقصد پر است یا مبدأ خالی: لرزش نرم، بدون پیام، بدون شمارش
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
      window.setTimeout(nextProblem, prefersReducedMotion() ? 350 : 950);
    }
  }

  function nextProblem() {
    els.solvedBadge.hidden = true;
    session.locked = false;
    if (session.index + 1 >= PROBLEMS.length) {
      showEnd();
    } else {
      loadProblem(session.index + 1);
    }
  }

  /* ---------- نشان‌ها و پایان دور ---------- */

  function updateBadges() {
    els.problemBadge.textContent =
      "برج " + faNum(session.index + 1) + " از " + faNum(PROBLEMS.length);
    var min = PROBLEMS[session.index].min;
    // شمارش دقیق می‌ماند؛ عبور از کمینه بدون هیچ پیام شکست
    els.movesBadge.textContent = session.moves <= min
      ? "حرکت " + faNum(session.moves) + " از " + faNum(min)
      : "حرکت " + faNum(session.moves) + " (کمینهٔ " + faNum(min) + ")";
  }

  function loadBest() {
    try {
      var v = window.localStorage.getItem(BEST_KEY);
      return v === null ? null : Number(v);
    } catch (e) {
      return null;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {
      /* حالت مرورگر بدون localStorage — بی‌اثر */
    }
  }

  function showEnd() {
    session.over = true;
    var avg = session.totalMoves / PROBLEMS.length;
    var avgMin = TOTAL_MIN / PROBLEMS.length;
    els.endAvg.textContent =
      "میانگین حرکت‌ها برای هر برج: " + faDec(avg, 1) +
      " — کمینهٔ ممکن: " + faDec(avgMin, 1);

    var best = loadBest();
    if (best === null || avg < best) {
      best = avg;
      saveBest(best);
    }
    els.endBest.textContent = "بهترین میانگین این دستگاه: " + faDec(best, 1);
    els.endPanel.hidden = false;
  }

  function loadProblem(index) {
    var problem = PROBLEMS[index];
    session.index = index;
    session.state = JSON.parse(JSON.stringify(problem.start));
    session.selected = null;
    session.moves = 0;
    renderGoal(problem.goal);
    renderPlay();
    updateBadges();
  }

  function newSession() {
    session.totalMoves = 0;
    session.over = false;
    session.locked = false;
    els.endPanel.hidden = true;
    els.solvedBadge.hidden = true;
    loadProblem(0);
  }

  /* ---------- افزودهٔ اختیاری کیبورد (کلیدهای ۱ تا ۳) ---------- */

  document.addEventListener("keydown", function (e) {
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      onPegTap(Number(e.key) - 1);
    } else if (e.key === "Escape" && session.selected !== null) {
      session.selected = null;
      markSelection();
    }
  });

  /* ---------- رویدادها و شروع ---------- */

  els.restartBtn.addEventListener("click", newSession);
  els.againBtn.addEventListener("click", newSession);

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (session.over) return;
      renderGoal(PROBLEMS[session.index].goal);
      renderPlay();
    }, 150);
  });

  newSession();
})();

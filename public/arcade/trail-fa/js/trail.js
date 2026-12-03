/* مسیر پیوند (trail-fa) — مرکز جامع سنجش
 *
 * پورت مفهومی از افزونهٔ متن‌باز @jspsych-contrib/plugin-trail-making
 * (لایسنس MIT، Josh de Leeuw — src/index.ts) به جاوااسکریپت خالص خودکفا:
 *   - پراکندن نقاط با نمونه‌گیری ردشوندهٔ قطعی (seed + فاصلهٔ کمینهٔ مراکز
 *     و حاشیهٔ امن از لبه — پورت generateTargets افزونهٔ مبنا)؛
 *   - ضربهٔ درست → کشیدن خط نرم از نقطهٔ قبلی به نقطهٔ جدید؛
 *   - ضربهٔ غلط → لرزش نرم کوتاه همان نقطه و شمارش بی‌صدا (بدون پیام
 *     شکست و بدون جریمه — بازخورد خطای افزونهٔ مبنا به شکل ملایم برگردانده شد)؛
 *   - سه سطح: ارقام ۱..۸، یک‌درمیان رقم و حرف، ارقام ۱..۱۰.
 * نگاشت کامل در docs/provenance/trail-fa-source.md.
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

  function prefersReducedMotion() {
    return window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ---------- ثابت‌ها ---------- */

  var DOT_SIZE = 68;          // قطر نقطه‌ها (حداقل ۶۴ پیکسل برای انگشت کودک)
  var MIN_SEPARATION = 80;    // فاصلهٔ کمینهٔ مراکز نقاط
  var EDGE_PAD = 56;          // حاشیهٔ امن از لبهٔ بورد (قطر/۲ + فاصله)
  var MAX_ATTEMPTS = 1000;    // سقف نمونه‌گیری ردشونده — الگوی افزونهٔ مبنا

  var BEST_KEY = "trail-fa-best"; // پیشوند مجاز localStorage

  var SVG_NS = "http://www.w3.org/2000/svg";

  // تابع تصادفی قطعی — پورت عیناً از plugin-trail-making (MIT):
  // seed = (seed * 1103515245 + 12345) & 0x7fffffff
  function makeRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
  }

  function levelLabels(kind) {
    var labels = [];
    var i;
    if (kind === "digits8") {
      for (i = 1; i <= 8; i++) labels.push(faNum(i));
    } else if (kind === "mixed") {
      // یک‌درمیان رقم و حرف: ۱، الف، ۲، ب، … (معادل Part B)
      return ["۱", "الف", "۲", "ب", "۳", "ج", "۴", "د", "۵", "ه"];
    } else if (kind === "digits10") {
      for (i = 1; i <= 10; i++) labels.push(faNum(i));
    }
    return labels;
  }

  var LEVELS = [
    { kind: "digits8", hint: "ارقام را به ترتیب از ۱ تا ۸ لمس کن." },
    { kind: "mixed", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «ه»." },
    { kind: "digits10", hint: "ارقام را به ترتیب از ۱ تا ۱۰ لمس کن." }
  ];

  /* ---------- عناصر صفحه ---------- */

  var els = {
    levelBadge: document.getElementById("trail-level"),
    stepBadge: document.getElementById("trail-step"),
    board: document.getElementById("trail-board"),
    lines: document.getElementById("trail-lines"),
    hint: document.getElementById("trail-hint"),
    donePanel: document.getElementById("trail-done"),
    nextBtn: document.getElementById("trail-next"),
    endPanel: document.getElementById("trail-end"),
    endSummary: document.getElementById("trail-end-summary"),
    endBest: document.getElementById("trail-end-best"),
    againBtn: document.getElementById("trail-again")
  };

  var session = {
    level: 0,
    labels: [],
    points: [],      // مختصات نرمال (۰ تا ۱) برای بازچینش در تغییر اندازه
    dotEls: [],
    lineEls: [],
    segments: [],    // [{a, b}] اندیس نقاطِ وصل‌شده
    expected: 0,
    lastPoint: null,
    wrong: 0,        // مجموع لمس‌های اشتباه دور — شمارش بی‌صدا
    locked: false
  };

  /* ---------- پراکندن نقاط (پورت generateTargets افزونهٔ مبنا) ---------- */

  function generatePositions(count, width, height, seed, minSep) {
    var random = makeRandom(seed);
    var points = [];
    var pad = EDGE_PAD;

    for (var n = 0; n < count; n++) {
      var placed = false;
      var attempts = 0;
      var x = 0;
      var y = 0;

      while (!placed && attempts < MAX_ATTEMPTS) {
        x = pad + random() * (width - 2 * pad);
        y = pad + random() * (height - 2 * pad);

        var valid = true;
        for (var p = 0; p < points.length; p++) {
          var dx = x - points[p].x;
          var dy = y - points[p].y;
          if (Math.sqrt(dx * dx + dy * dy) < minSep) {
            valid = false;
            break;
          }
        }
        if (valid) {
          points.push({ x: x, y: y });
          placed = true;
        }
        attempts++;
      }

      if (!placed) {
        // راهکار افزونهٔ مبنا: ادامه با فاصلهٔ کمینهٔ کاهش‌یافته
        var relaxed = minSep * 0.6;
        var fallbackAttempts = 0;
        while (!placed && fallbackAttempts < MAX_ATTEMPTS) {
          x = pad + random() * (width - 2 * pad);
          y = pad + random() * (height - 2 * pad);
          var ok = true;
          for (var q = 0; q < points.length; q++) {
            var ddx = x - points[q].x;
            var ddy = y - points[q].y;
            if (Math.sqrt(ddx * ddx + ddy * ddy) < relaxed) {
              ok = false;
              break;
            }
          }
          if (ok) {
            points.push({ x: x, y: y });
            placed = true;
          }
          fallbackAttempts++;
        }
        if (!placed) {
          points.push({ x: x, y: y });
        }
      }
    }
    return points;
  }

  /* ---------- ساخت صفحهٔ هر مسیر ---------- */

  function clearBoard() {
    els.lines.innerHTML = "";
    var dots = els.board.querySelectorAll(".dot");
    for (var i = 0; i < dots.length; i++) {
      els.board.removeChild(dots[i]);
    }
    session.dotEls = [];
    session.lineEls = [];
    session.segments = [];
  }

  function dotCenter(index, width, height) {
    var p = session.points[index];
    return {
      x: p.fx * width,
      y: p.fy * height
    };
  }

  function renderLevel() {
    clearBoard();
    var width = els.board.clientWidth;
    var height = els.board.clientHeight;
    var count = session.labels.length;

    for (var i = 0; i < count; i++) {
      var dot = document.createElement("div");
      dot.className = "dot";
      dot.dataset.index = String(i);
      dot.setAttribute("role", "button");
      dot.setAttribute("tabindex", "0");
      dot.setAttribute("aria-label", "نقطهٔ " + session.labels[i]);
      dot.textContent = session.labels[i];
      placeDot(dot, i, width, height);
      dot.addEventListener("click", onDotEvent);
      dot.addEventListener("keydown", onDotKey);
      els.board.appendChild(dot);
      session.dotEls.push(dot);
    }
  }

  function placeDot(dot, index, width, height) {
    var c = dotCenter(index, width, height);
    dot.style.left = Math.round(c.x - DOT_SIZE / 2) + "px";
    dot.style.top = Math.round(c.y - DOT_SIZE / 2) + "px";
  }

  function drawSegment(a, b, animate) {
    var width = els.board.clientWidth;
    var height = els.board.clientHeight;
    var pa = dotCenter(a, width, height);
    var pb = dotCenter(b, width, height);

    var line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", String(Math.round(pa.x)));
    line.setAttribute("y1", String(Math.round(pa.y)));
    line.setAttribute("x2", String(Math.round(pb.x)));
    line.setAttribute("y2", String(Math.round(pb.y)));
    line.setAttribute("class", "trail-line");

    var length = Math.sqrt(
      (pb.x - pa.x) * (pb.x - pa.x) + (pb.y - pa.y) * (pb.y - pa.y)
    );

    if (animate && !prefersReducedMotion()) {
      line.style.strokeDasharray = String(length);
      line.style.strokeDashoffset = String(length);
    }

    els.lines.appendChild(line);
    session.lineEls.push(line);
    session.segments.push({ a: a, b: b });

    if (animate && !prefersReducedMotion()) {
      window.requestAnimationFrame(function () {
        line.style.strokeDashoffset = "0";
      });
    }
  }

  function repositionAll() {
    var width = els.board.clientWidth;
    var height = els.board.clientHeight;
    for (var i = 0; i < session.dotEls.length; i++) {
      placeDot(session.dotEls[i], i, width, height);
    }
    for (var s = 0; s < session.segments.length; s++) {
      var seg = session.segments[s];
      var pa = dotCenter(seg.a, width, height);
      var pb = dotCenter(seg.b, width, height);
      session.lineEls[s].setAttribute("x1", String(Math.round(pa.x)));
      session.lineEls[s].setAttribute("y1", String(Math.round(pa.y)));
      session.lineEls[s].setAttribute("x2", String(Math.round(pb.x)));
      session.lineEls[s].setAttribute("y2", String(Math.round(pb.y)));
    }
  }

  /* ---------- تعامل و پیشرفت ---------- */

  function onDotEvent(e) {
    onDotTap(Number(e.currentTarget.dataset.index));
  }

  function onDotKey(e) {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      onDotTap(Number(e.currentTarget.dataset.index));
    }
  }

  function onDotTap(index) {
    if (session.locked) return;

    if (index === session.expected) {
      session.dotEls[index].classList.add("visited");
      if (session.lastPoint !== null) {
        drawSegment(session.lastPoint, index, true);
      }
      session.lastPoint = index;
      session.expected += 1;
      updateBadges();
      if (session.expected >= session.labels.length) {
        completeLevel();
      }
    } else {
      // لمس غلط: فقط لرزش نرم کوتاه و شمارش بی‌صدا — بدون پیام، بدون جریمه
      session.wrong += 1;
      shakeDot(index);
    }
  }

  function shakeDot(index) {
    var dot = session.dotEls[index];
    if (!dot) return;
    dot.classList.remove("shake");
    void dot.offsetWidth; // شروع دوبارهٔ انیمیشن در لمس‌های پشت‌سرهم
    dot.classList.add("shake");
    window.setTimeout(function (el) {
      el.classList.remove("shake");
    }, 360, dot);
  }

  function updateBadges() {
    var total = session.labels.length;
    var step = Math.min(session.expected + 1, total);
    els.levelBadge.textContent =
      "مسیر " + faNum(session.level + 1) + " از " + faNum(LEVELS.length);
    els.stepBadge.textContent =
      "گام " + faNum(step) + " از " + faNum(total);
  }

  function startLevel(index) {
    var width = els.board.clientWidth;
    var height = els.board.clientHeight;
    var level = LEVELS[index];
    var seed = (Date.now() ^ (index * 2654435761) ^ Math.floor(Math.random() * 4294967295)) >>> 0;
    var points = generatePositions(levelLabels(level.kind).length, width, height, seed, MIN_SEPARATION);

    session.level = index;
    session.labels = levelLabels(level.kind);
    session.points = points.map(function (p) {
      return { fx: p.x / width, fy: p.y / height };
    });
    session.expected = 0;
    session.lastPoint = null;
    session.locked = false;

    els.hint.textContent = level.hint;
    els.donePanel.hidden = true;
    renderLevel();
    updateBadges();
  }

  function completeLevel() {
    session.locked = true;
    if (session.level + 1 < LEVELS.length) {
      els.donePanel.hidden = false;
    } else {
      showEnd();
    }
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
    els.endSummary.textContent =
      "در مجموع " + faNum(session.wrong) + " لمس اشتباه";
    var best = loadBest();
    if (best === null || session.wrong < best) {
      best = session.wrong;
      saveBest(best);
    }
    els.endBest.textContent = "کمترین خطای این دستگاه: " + faNum(best);
    els.endPanel.hidden = false;
  }

  function newSession() {
    session.wrong = 0;
    els.endPanel.hidden = true;
    startLevel(0);
  }

  /* ---------- رویدادها و شروع ---------- */

  els.nextBtn.addEventListener("click", function () {
    els.donePanel.hidden = true;
    startLevel(session.level + 1);
  });
  els.againBtn.addEventListener("click", newSession);

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(repositionAll, 150);
  });

  newSession();
})();

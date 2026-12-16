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

  var DOT_SIZE = 68;
  var DOT_SIZE_DENSE = 56;
  var MIN_SEPARATION = 80;
  var MIN_SEPARATION_DENSE = 60;
  var EDGE_PAD_EXTRA = 22;
  var MAX_ATTEMPTS = 1000;
  var PAUSE_LONG_MS = 4000;
  /* موج ۱.۲۸.۱۳ — پلهٔ فشردهٔ نقشه‌های ۲۵ و ۳۰ گام؛ کوچک‌تر از متراکم تا نقشهٔ قهرمان
     بدون همپوشانی در موبایل جا شود (fallback ضدهمپوشانی generatePositions پابرجاست) */
  var DOT_SIZE_COMPACT = 48;
  var MIN_SEPARATION_COMPACT = 54;

  /* موج ۱.۲۷.۱۷۱ — ثابت‌های فشرده قاب کوتاه (ارتفاع بورد < ۴۸۰px): رفع ممیزی
     هندسه قاب کوتاه؛ رفعِ CSS-محض سطوح متراکم را به همپوشانی نقطه‌ها می‌کشید
     (لنداسکیپ ۳۷۵×۳۹۰: usable ۲۴۳×۱۴۰ → sepMax ۴۴٫۳ < جداکی ۶۰). با این ثابت‌ها
     لنداسکیپ usable ۲۷۵×۲۱۲ → sepMax ۵۸ ≥ ۴۶ ✓ و پرتره usable ۲۴۳×۲۹۹ → ۶۴٫۸ ≥ ۶۰ ✓. */
  var DOT_SIZE_SHORT = 52;
  var DOT_SIZE_DENSE_SHORT = 44;
  var MIN_SEPARATION_SHORT = 64;
  var MIN_SEPARATION_DENSE_SHORT = 46;
  var DOT_SIZE_COMPACT_SHORT = 40;
  var MIN_SEPARATION_COMPACT_SHORT = 44;
  var EDGE_PAD_SHORT = 12;
  var SHORT_FRAME_MAX = 480;

  var PROGRESS_KEY = "trail-fa-level";
  var SVG_NS = "http://www.w3.org/2000/svg";

  var CHILD_MAX_AGE = 7;
  var PRACTICE_TITLE = "تمرینی";
  var PRACTICE_HINT = "تمرینی — ارقام را به ترتیب از ۱ تا ۴ لمس کن.";
  var PRACTICE_LABELS = ["۱", "۲", "۳", "۴"];
  var practicePlayed = false;

  function isChildAge(age) {
    return age !== null && age !== undefined && age <= CHILD_MAX_AGE;
  }

  function practiceRoundFor(age, doneCount) {
    if (isChildAge(age) && doneCount === 0) {
      return { title: PRACTICE_TITLE, labels: PRACTICE_LABELS };
    }
    return null;
  }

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
    } else if (kind === "digits10") {
      for (i = 1; i <= 10; i++) labels.push(faNum(i));
    } else if (kind === "digits12") {
      for (i = 1; i <= 12; i++) labels.push(faNum(i));
    } else if (kind === "mixed8") {
      labels = ["۱", "الف", "۲", "ب", "۳", "ج", "۴", "د"];
    } else if (kind === "mixed12") {
      labels = ["۱", "الف", "۲", "ب", "۳", "ج", "۴", "د", "۵", "ه", "۶", "و"];
    } else if (kind === "mixed15") {
      labels = ["۱", "الف", "۲", "ب", "۳", "ج", "۴", "د", "۵", "ه", "۶", "و", "۷", "ز", "۸"];
    } else if (kind === "mixed20") {
      var letters = ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی"];
      for (i = 1; i <= 10; i++) {
        labels.push(faNum(i));
        labels.push(letters[i - 1]);
      }
    } else if (kind === "mixed25") {
      var letters25 = ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م"];
      for (i = 1; i <= 12; i++) {
        labels.push(faNum(i));
        labels.push(letters25[i - 1]);
      }
    } else if (kind === "mixed30") {
      var letters30 = ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م", "ن", "س"];
      for (i = 1; i <= 15; i++) {
        labels.push(faNum(i));
        labels.push(letters30[i - 1]);
      }
    } else if (kind === "mixed35") {
      /* موج ۱.۲۸.۱۷ — ادامهٔ ترتیب مأخذ (ع، ف)؛ ۱۸ رقم + ۱۷ حرف */
      var letters35 = ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م", "ن", "س", "ع", "ف"];
      for (i = 1; i <= 18; i++) {
        labels.push(faNum(i));
        labels.push(letters35[i - 1]);
      }
    } else if (kind === "mixed40") {
      /* موج ۱.۲۸.۱۷ — ادامهٔ ترتیب مأخذ (ص، ق، ر)؛ ۲۰ رقم + ۲۰ حرف */
      var letters40 = ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م", "ن", "س", "ع", "ف", "ص", "ق", "ر"];
      for (i = 1; i <= 20; i++) {
        labels.push(faNum(i));
        labels.push(letters40[i - 1]);
      }
    }
    return labels;
  }

  /* نردبان یازده‌مرحله‌ای (موج ۱.۲۸.۱۳ + ۱.۲۸.۱۷) — جهش میان‌پلهٔ digits12/mixed12 پر شد؛
     سقف قهرمان mixed25 و mixed30 با پلهٔ فشرده؛ موج ۱.۲۸.۱۷ «همه پایه‌ها»: پین سنی هر پله
     (قرارداد نردبان سراسری — تا امروز این بازی هیچ پینی نداشت و کودک ۴ ساله به نقشهٔ ۳۰ گامی
     می‌رسید؛ سقف نشست با ageCap به آخرین پلهٔ مجازِ سنِ او کامل می‌شود، نه بریده) + دو پلهٔ
     قهرمان پایه پنجم و ششم (mixed35/mixed40 فشرده) با ادامهٔ ترتیب مأخذ حروف؛
     مکانیک لمس ترتیبی بی‌تایمر بی‌تغییر */
  var LEVELS = [
    { title: "نخستین مسیر", kind: "digits8", hint: "ارقام را به ترتیب از ۱ تا ۸ لمس کن.", dense: false, minAge: 4 },
    { title: "مسیر دوصدا", kind: "mixed8", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، ۳، ج، ۴، د.", dense: false, minAge: 5 },
    { title: "مسیر بلند", kind: "digits10", hint: "ارقام را به ترتیب از ۱ تا ۱۰ لمس کن.", dense: false, minAge: 6 },
    { title: "مسیر بلندتر", kind: "digits12", hint: "ارقام را به ترتیب از ۱ تا ۱۲ لمس کن.", dense: false, minAge: 7 },
    { title: "دوصدای بلند", kind: "mixed12", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «و».", dense: true, minAge: 8 },
    { title: "مسیر پرپیچ", kind: "mixed15", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «۸».", dense: true, minAge: 8 },
    { title: "نقشه قهرمان", kind: "mixed20", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «ی».", dense: true, minAge: 9 },
    { title: "نقشه استادان", kind: "mixed25", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «م».", dense: true, compact: true, minAge: 10 },
    { title: "نقشه اسطوره‌ها", kind: "mixed30", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «س».", dense: true, compact: true, minAge: 10 },
    { title: "نقشهٔ سی‌وپنج", kind: "mixed35", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «ف».", dense: true, compact: true, minAge: 11 },
    { title: "نقشهٔ چهل", kind: "mixed40", hint: "یک‌درمیان رقم و حرف را لمس کن: ۱، الف، ۲، ب، … تا «ر».", dense: true, compact: true, minAge: 12 }
  ];

  /* موج ۱.۲۷.۱۷۱ — پرچم اعتبار رکورد: passed دیگر بی‌اطلاع نیست (عین یافت موج ۱۷۰
     جفت‌یابی). خطای ≥ سقفِ نیمی از گام‌ها = لمس تصادفی و رکورد ناعتمد؛ کلید و
     دامنه ۰/۱ قرارداد arcade-schema دست‌نخورده می‌ماند و هر چهار پین موجود
     (f(0,20)=1، f(0,10)=1، f(3,8)=1، f(7,15)=1) پابرجاست. */
  function passedOf(wrong, steps) {
    return wrong <= Math.ceil(steps / 2) ? 1 : 0;
  }

  function buildPayload(input) {
    var data = input || {};
    var stars = data.stars;
    return {
      schema_version: 1,
      game_slug: "trail-fa",
      level_index: data.levelIndex,
      end_state: "completed",
      score_raw: stars,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : data.ageYears,
      metrics: {
        tr_wrong_taps: data.wrong,
        tr_long_pauses: data.longPauses,
        tr_steps_total: data.steps,
        stars: stars,
        passed: passedOf(data.wrong, data.steps)
      }
    };
  }

  var TrailCore = {
    LEVELS: LEVELS,
    PRACTICE_TITLE: PRACTICE_TITLE,
    PRACTICE_LABELS: PRACTICE_LABELS,
    practiceRoundFor: practiceRoundFor,
    entryLevelNum: entryLevelNum,
    buildPayload: buildPayload
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = TrailCore;
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  var AGE_KEY = "trail-fa-age";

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

  /* موج ۱.۲۸.۱۷ — سقف سن‌گوش نردبان درون‌روند: کودکِ کم‌سن‌تر ناحیهٔ بالاتر را نمی‌بیند؛
     بی‌سن = همهٔ پله‌ها (عین قرارداد ageCap بازی‌های منودار) */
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

  function runTotalOf() {
    return Math.min(LEVELS.length, ageCap());
  }

  /* موج ۱.۲۸.۱۸ — آغاز سنی نردبان (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه»):
     نخستین پله‌ای که برای «سن − ۲» یا بالاتر ساخته شده است نقطهٔ آغاز کودک است —
     پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک.
     بی‌سن = پلهٔ ۱ (قرارداد کهن). خروجی هرگز از سقف سنی فراتر نمی‌رود.
     ادامهٔ پیشرفت همیشه برنده است: آغاز فقط کفِ سن است، نه سقفِ راه. */
  function entryLevelNum(age) {
    if (age === null || age === undefined) { return 1; }
    var entry = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge >= age - 2) { entry = i + 1; break; }
    }
    if (entry === 0) { entry = LEVELS.length; }
    return Math.min(Math.max(1, entry), capLevelNum(age));
  }

  var els = {
    levelBadge: document.getElementById("trail-level"),
    stepBadge: document.getElementById("trail-step"),
    board: document.getElementById("trail-board"),
    lines: document.getElementById("trail-lines"),
    hint: document.getElementById("trail-hint"),
    donePanel: document.getElementById("trail-done"),
    levelStars: document.getElementById("trail-level-stars"),
    nextBtn: document.getElementById("trail-next"),
    openScreen: document.getElementById("trail-open"),
    startBtn: document.getElementById("trail-start"),
    mapOpen: document.getElementById("trail-map-open"),
    finishScreen: document.getElementById("trail-finish"),
    mapFinish: document.getElementById("trail-map-finish"),
    againBtn: document.getElementById("trail-finish-again")
  };

  var session = {
    level: 0,
    labels: [],
    dotSize: DOT_SIZE,
    points: [],
    dotEls: [],
    lineEls: [],
    segments: [],
    expected: 0,
    lastPoint: null,
    wrong: 0,
    longPauses: 0,
    lastStars: 0,
    lastTapAt: 0,
    locked: false,
    practice: false,
    pauseMs: PAUSE_LONG_MS,
    edgePad: EDGE_PAD_EXTRA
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

  function renderMap(container, doneCount, curIndex, total) {
    var mapTotal = typeof total === "number" && isFinite(total) && total >= 1 ? Math.min(total, LEVELS.length) : LEVELS.length;
    container.innerHTML = "";
    var row = document.createElement("div");
    row.className = "play-map__row";
    row.setAttribute("aria-hidden", "true");
    var cap = document.createElement("p");
    cap.className = "play-map__cap";
    cap.textContent = "مسیر مراحل امروز";
    for (var i = 0; i < mapTotal; i++) {
      if (i > 0) {
        var trail = document.createElement("span");
        trail.className = "play-map__trail";
        row.appendChild(trail);
      }
      var node = document.createElement("span");
      if (i === curIndex) {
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
    sr.textContent = "مرحله " + faNum(Math.min(doneCount + 1, mapTotal)) + " از " + faNum(mapTotal);
    container.appendChild(cap);
    container.appendChild(row);
    container.appendChild(sr);
  }

  function generatePositions(count, width, height, seed, minSep) {
    var random = makeRandom(seed);
    var points = [];
    var pad = session.dotSize / 2 + session.edgePad;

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
        /* موج ۱.۲۷.۱۷۱ — گارانتی بی‌همپوشانی fallback: اگر شل‌شدن ۴۰٪ هم کافی
           نشود، حداقل قطر نقطه را نگه دار تا دو نقطه روی هم نیفتند. */
        var relaxed = Math.max(minSep * 0.6, session.dotSize);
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
      dot.style.width = session.dotSize + "px";
      dot.style.height = session.dotSize + "px";
      dot.style.fontSize = (session.dotSize >= DOT_SIZE ? 30 : 24) + "px";
      dot.setAttribute("role", "button");
      dot.setAttribute("tabindex", "0");
      dot.setAttribute("aria-label", "نقطه " + session.labels[i]);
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
    dot.style.left = Math.round(c.x - session.dotSize / 2) + "px";
    dot.style.top = Math.round(c.y - session.dotSize / 2) + "px";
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
    if (session.locked || !session.labels.length) return;

    if (index === session.expected) {
      if (session.expected === 0) {
        window.ArcadeBridge && window.ArcadeBridge.begin();
      }
      var now = Date.now();
      if (session.lastTapAt && now - session.lastTapAt > session.pauseMs) {
        session.longPauses += 1;
      }
      session.lastTapAt = now;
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
      session.wrong += 1;
      shakeDot(index);
    }
  }

  function shakeDot(index) {
    var dot = session.dotEls[index];
    if (!dot) return;
    dot.classList.remove("shake");
    void dot.offsetWidth;
    dot.classList.add("shake");
    window.setTimeout(function (el) {
      el.classList.remove("shake");
    }, 360, dot);
  }

  function updateBadges() {
    var total = session.labels.length;
    var step = Math.min(session.expected + 1, total);
    els.levelBadge.textContent = session.practice ?
      PRACTICE_TITLE :
      "مرحله " + faNum(session.level + 1) + " از " + faNum(runTotalOf());
    els.stepBadge.textContent =
      "گام " + faNum(step) + " از " + faNum(total);
  }

  function startLevel(index) {
    var width = els.board.clientWidth;
    var height = els.board.clientHeight;
    var level = LEVELS[index];
    /* موج ۱.۲۸.۱۸ — تمرینِ آموختنِ کار به سن بسته است نه به پله: کودک ≤۷ سال حتی وقتی
       آغاز سنی او را به پلهٔ ۲ یا ۳ می‌برد، نخست مسیر کوتاه تمرینی را می‌بیند. */
    var practice = !practicePlayed && loadProgress() === 0 ?
      practiceRoundFor(CHILD_AGE, loadProgress()) : null;
    if (practice !== null) {
      practicePlayed = true;
    }
    /* موج ۱.۲۷.۱۷۱ — قاب کوتاه: نقطه کوچک‌تر و جداکی متراکم‌تر با پد لبه کمتر
       تا چیدمان در لنداسکیپ ۳۷۵×۳۹۰ بدون همپوشانی جا شود (جدول ممیزی F2-④). */
    var shortFrame = height > 0 && height < SHORT_FRAME_MAX;
    session.edgePad = shortFrame ? EDGE_PAD_SHORT : EDGE_PAD_EXTRA;
    /* موج ۱.۲۸.۱۳ — پلهٔ فشرده برای نقشه‌های ۲۵/۳۰ گام */
    var compact = level.compact === true;
    var minSep = shortFrame ?
      (compact ? MIN_SEPARATION_COMPACT_SHORT : (level.dense ? MIN_SEPARATION_DENSE_SHORT : MIN_SEPARATION_SHORT)) :
      (compact ? MIN_SEPARATION_COMPACT : (level.dense ? MIN_SEPARATION_DENSE : MIN_SEPARATION));
    session.dotSize = shortFrame ?
      (compact ? DOT_SIZE_COMPACT_SHORT : (level.dense ? DOT_SIZE_DENSE_SHORT : DOT_SIZE_SHORT)) :
      (compact ? DOT_SIZE_COMPACT : (level.dense ? DOT_SIZE_DENSE : DOT_SIZE));
    /* موج ۱.۲۷.۱۷۱ — ستاره ۳ در سطوح متراکم با آستانه مکث نرم‌تر: ۱۹ گذار
       متوالی زیر ۴ ثانیه برای ۶-۷ ساله تقریباً دست‌نیافتنی بود (ممیزی F7).
       پین‌های آزمون به مقدار عددی وابسته نیستند. */
    session.pauseMs = level.dense ? 6000 : PAUSE_LONG_MS;
    var seed = (Date.now() ^ (index * 2654435761) ^ Math.floor(Math.random() * 4294967295)) >>> 0;
    var labels = practice !== null ? practice.labels : levelLabels(level.kind);
    var points = generatePositions(labels.length, width, height, seed, minSep);

    session.level = index;
    session.labels = labels;
    session.points = points.map(function (p) {
      return { fx: p.x / width, fy: p.y / height };
    });
    session.practice = practice !== null;
    session.expected = 0;
    session.lastPoint = null;
    session.lastTapAt = 0;
    session.wrong = 0;
    session.longPauses = 0;
    session.locked = false;

    els.hint.textContent = practice !== null ?
      PRACTICE_HINT :
      level.title + " — " + level.hint;
    els.donePanel.hidden = true;
    renderLevel();
    updateBadges();
  }

  function completeLevel() {
    session.locked = true;
    if (session.practice) {
      els.levelStars.innerHTML = "";
      els.nextBtn.textContent = "شروع مرحله " + faNum(entryLevelNum(CHILD_AGE));
      els.donePanel.hidden = false;
      return;
    }
    var stars = 1;
    if (session.wrong === 0) stars = 2;
    if (session.wrong === 0 && session.longPauses === 0) stars = 3;
    session.lastStars = stars;
    els.levelStars.innerHTML = "";
    for (var i = 0; i < 3; i++) {
      els.levelStars.appendChild(makeStar(i < stars));
    }
    var doneCount = loadProgress();
    if (session.level + 1 > doneCount) {
      saveProgress(session.level + 1);
    }
    if (session.level + 1 >= runTotalOf()) {
      els.nextBtn.textContent = "پایان";
    } else {
      els.nextBtn.textContent = "مرحله بعد";
    }
    els.donePanel.hidden = false;
  }

  function gotoNextLevel() {
    els.donePanel.hidden = true;
    if (session.practice) {
      startLevel(entryLevelNum(CHILD_AGE) - 1);
      return;
    }
    if (session.level + 1 >= runTotalOf()) {
      showFinish();
      return;
    }
    startLevel(session.level + 1);
  }

  function showFinish() {
    window.ArcadeBridge && window.ArcadeBridge.report(TrailCore.buildPayload({
      wrong: session.wrong,
      longPauses: session.longPauses,
      steps: session.labels.length,
      stars: session.lastStars,
      levelIndex: session.level + 1,
      ageYears: CHILD_AGE
    }));
    renderMap(els.mapFinish, runTotalOf(), -1, runTotalOf());
    els.finishScreen.hidden = false;
  }

  function beginRun(startIndex) {
    session.wrong = 0;
    session.longPauses = 0;
    session.labels = [];
    els.donePanel.hidden = true;
    els.finishScreen.hidden = true;
    els.openScreen.hidden = true;
    startLevel(startIndex);
  }

  els.nextBtn.addEventListener("click", gotoNextLevel);
  els.startBtn.addEventListener("click", function () {
    /* موج ۱.۲۸.۱۸ — آغاز سنی: ادامهٔ پیشرفت هرگز پایین‌تر از پلهٔ هم‌سنِ کودک نمی‌افتد */
    beginRun(Math.max(Math.min(loadProgress(), runTotalOf() - 1), entryLevelNum(CHILD_AGE) - 1));
  });
  els.againBtn.addEventListener("click", function () {
    /* موج ۱.۲۸.۱۸ — دوباره هم از کفِ سن آغاز می‌کند، نه از پلهٔ ۱ */
    beginRun(entryLevelNum(CHILD_AGE) - 1);
  });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(repositionAll, 150);
  });

  /* موج ۱.۲۷.۱۷۹ — گارد تب مخفی (W2 دور ۸، قلم ۴): سطحِ در جریان با پنهان‌شدن برگه بی‌ثبات
     می‌شود — بدون گزارش پل؛ سطح‌های کامل‌شده همان دست با ستاره‌هایشان در progress مانده‌اند
     و «شروع» از همان‌جا ادامه می‌دهد. الگوی چالش ده‌ثانیه ۱۷۴. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !session.locked && session.labels.length) {
      session.locked = true;
      els.donePanel.hidden = true;
      els.openScreen.hidden = false;
    }
  });

  /* موج ۱.۲۷.۱۷۱ — نقشه شروع پس از اتمام کامل: گره آخر «done» نه «current» (ممیزی F6).
     موج ۱.۲۸.۱۷ — نقشه سن‌گوش: طول نقشه = سقف نشستِ کودکِ همان سن */
  renderMap(
    els.mapOpen,
    Math.min(loadProgress(), runTotalOf()),
    loadProgress() >= runTotalOf() ? -1 : Math.min(loadProgress(), runTotalOf() - 1),
    runTotalOf()
  );
})();

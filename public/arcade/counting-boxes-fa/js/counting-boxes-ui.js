/*
  counting-boxes-ui.js — شمارش مکعب‌ها (arcade/counting-boxes-fa)
  پورت وفادار vanilla از GameComponent.tsx بازی Counting Boxes
  (https://github.com/loethen/freefocusgames @ 4b413da — AGPL-3.0)؛ اقتباس کد از
  منبع با اجازه کارفرما برای پروژه آموزشی. مستند: docs/provenance/counting-boxes-fa-source.md

  ساختار: <script type="module"> بومی مرورگر که Three.js را از همین پوشه وارد می‌کند.
  نکته ابزار: خطِ «import * as THREE from './three.module.min.js';» معادلِ پویای همان
  واردکردن است — چون js/package.json {"type":"commonjs"} است (قیدِ آزمون معیار)،
  دستور پین‌شده «node --check js/counting-boxes-ui.js» فقط با فرم پویای import پاس می‌شود.
  بدون importmap و بدون اسکریپت خطی (CSP اجازه نمی‌دهد).

  چسبِ جلسه مرکز: ArcadeBridge.begin() در شروع/دوباره، ArcadeBridge.report(core.buildPayload(...))
  در پایان؛ نگه‌داشتن شناسه‌های cb-open/cb-start/cb-canvas؛ سن از ?age= یا
  localStorage «counting-boxes-fa-age» (نگه‌داشتن منطق AGE_KEY موجود). ارقام فارسی،
  بدون هیچ ایموجی؛ به‌جای «تبریک» ایموجیِ منبع، متن فارسی.
*/
import('./three.module.min.js').then(function (THREE) {
  "use strict";

  var core = window.CountingBoxesCore;
  if (!core) {
    throw new Error("counting-boxes.js بارگذاری نشده است");
  }
  var faNum = core.faNum;

  var GRID = core.GRID;                 /* ۵ — GAME_CONFIG.gridSize منبع */
  var LEVELS_TOTAL = core.LEVELS_TOTAL; /* ۹ — موج ۱.۲۸.۱۳ نردبان نه‌مرحله‌ای */
  /* موج ۱.۲۸.۱۸ — رفع کرش واقعی: ageCapOf از LEVELS می‌خواند که در همین حوزه تعریف نشده بود و
     با هر نشستِ سن‌دار ReferenceError می‌گرفت (پنهان از آزمون criterion که فقط هسته را بار می‌کند) */
  var LEVELS = core.LEVELS;
  var FLY_IN_MS = core.FLY_IN_MS;       /* ۳۰۰۰ — کنترلر flyIn منبع */

  /* موج ۱۷۲ (F-A7) — گارد کاهش‌جنبش؛ الگوی جفت‌یابی موج ۱۷۰ */
  var REDUCED_MOTION = false;
  try {
    REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (eRed) {
    REDUCED_MOTION = false;
  }

  /* رشته‌های رابط — ترجمه games.countingBoxes.gameUI (messages/en/games.json منبع) */
  var T = {
    observing: "در حال مشاهده…",                                              // observing
    howMany: "چند مکعب دیدی؟",                                                // howMany
    startGame: "شروع بازی",                                                   // startGame
    gameOver: "بازی تمام شد!",                                                // gameOver
    playAgain: "دوباره بازی کن",                                              // playAgain
    accuracyLabel: "دقت:",                                                    // accuracyLabel
    totalTimeLabel: "زمان کل:",                                               // totalTimeLabel
    seconds: "ثانیه",                                                          // seconds
    correctFeedback: function (n) {
      return "درست بود! شمارش واقعی: " + faNum(n) + " بود";                    // correct + actualCount
    },
    wrongFeedback: function (n) {
      /* واژه‌های «شکست/نادرست» ممنوع — واژه‌گزینی بی‌آسیب به‌جای «Incorrect» منبع؛
         موج ۱۷۲ (F-A10): پیام قدیمی «دوباره می‌شماریم» یعنی رفتن به سطح بعد —
         برای کودک گمراه‌کننده بود؛ اکنون همان معنا صادقانه گفته می‌شود. */
      return "شمارش واقعی: " + faNum(n) + " بود؛ در دور بعد دوباره می‌شماریم";
    },
    nextLevel: function (s) {
      return "سطح بعدی: " + faNum(s) + " ثانیه";                               // nextLevel {seconds}
    },
    encouragement: {
      perfect: "عالی بود! تو استادِ شمارش مکعب‌ها هستی!",                       // encouragement.perfect
      great: "آفرین! چند بار دیگر تمرین کن تا بهتر هم بشوی!",                   // encouragement.great
      good: "خوب بود! همین‌طور پیگیر تمرین کن؛ حافظه‌ات بهتر و بهتر می‌شود!",    // encouragement.good
      keepTrying: "ناامید نشو؛ بیشتر تمرین کن تا قطعاً بهتر می‌شوی!"             // encouragement.keepTrying
    },
    /* موج ۱۷۲ (F-A2) — بی‌WebGL یا کانتکستِ لُست؛ بدون ایموجی و بدون واژه خشن */
    threeUnavailable: "نمایش سه‌بعدی روی این دستگاه در دسترس نیست"
  };

  /* آیکن‌های نتیجه — معادل inline CheckCircle/XCircle کتابخانه lucide منبع (w-8 h-8 = ۳۲px) */
  var ICON_CHECK = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>';
  var GREEN_500 = "#22c55e";
  var RED_500 = "#ef4444";

  function byId(id) { return document.getElementById(id); }

  var els = {
    canvas: byId("cb-canvas"),
    pill: byId("cb-phase"),
    levelBadge: byId("cb-level"),
    ask: byId("cb-ask"),
    question: byId("cb-question"),
    form: byId("cb-form"),
    input: byId("cb-input"),
    result: byId("cb-result"),
    resultIcon: byId("cb-result-icon"),
    resultText: byId("cb-result-text"),
    openScreen: byId("cb-open"),
    startBtn: byId("cb-start"),
    finish: byId("cb-finish"),
    accuracy: byId("cb-accuracy"),
    time: byId("cb-time"),
    encourage: byId("cb-encourage"),
    againBtn: byId("cb-again"),
    stopBtn: byId("cb-stop"),
    scene: byId("cb-canvas").parentElement /* معادل sceneRef منبع */
  };

  /* ---------- سن کودک — نگه‌داشتن منطق AGE_KEY موجود ---------- */
  var AGE_KEY = "counting-boxes-fa-age";
  var SHARED_AGE_KEY = "spatial-nback-fa-age";

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      if (raw === null) { raw = window.localStorage.getItem(SHARED_AGE_KEY); }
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
     نشست با آخرین پلهٔ مجازِ سنِ او کامل و «تمام‌شده» گزارش می‌شود، نه بریده؛ بی‌سن = همهٔ پله‌ها */
  /* موج ۱.۲۸.۱۸ — سقف سنی خالص: از آرگومان می‌خواند تا تعیین‌رفتار مستقیم باشد */
  function capLevelNum(age) {
    if (age === null || age === undefined) { return LEVELS_TOTAL; }
    var cap = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCapOf() { return capLevelNum(CHILD_AGE); }

  function runTotalOf() {
    return Math.min(LEVELS_TOTAL, ageCapOf());
  }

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
    return Math.min(Math.max(1, entry), Math.min(LEVELS_TOTAL, capLevelNum(age)));
  }

  /* ---------- وضعیت بازی — معادل useStateهای GameComponent ---------- */
  var S = {
    state: "start",            /* start | observing | animating | input | result | gameOver */
    level: 1,
    correctBlockCount: 0,
    timerDisplay: "",
    userAnswer: "",
    countdown: 0,
    lastResult: null,
    stats: { totalLevels: 0, correctAnswers: 0, totalTime: 0, levelResults: [] },
    gameStartTime: 0,
    heightMap: [],
    selectedAnimation: "",
    blocksTotal: 0,
    containerSize: 0,
    timers: [],
    countdownTimer: null,
    observeTimer: null,
    flyRaf: null,
    /* موج ۱۷۲ — پیوست‌های رفع F-A1/A2/A4: نقشه ساخته‌شده جاری، پرچم وقفه تب،
       مهر ورود به فاز پاسخ برای RT و گارد بی‌WebGL */
    lastBuilt: null,
    interrupted: false,
    inputAt: 0,
    threeFailed: false
  };

  function later(fn, ms) {
    var id = window.setTimeout(fn, ms);
    S.timers.push(id);
    return id;
  }

  function clearTimers() {
    for (var i = 0; i < S.timers.length; i++) { window.clearTimeout(S.timers[i]); }
    S.timers = [];
    if (S.observeTimer !== null) { window.clearTimeout(S.observeTimer); S.observeTimer = null; }
    clearCountdown();
    cancelFly();
  }

  function clearCountdown() {
    if (S.countdownTimer !== null) {
      window.clearInterval(S.countdownTimer);
      S.countdownTimer = null;
    }
  }

  function cancelFly() {
    if (S.flyRaf !== null) {
      window.cancelAnimationFrame(S.flyRaf);
      S.flyRaf = null;
    }
  }

  /* ---------- Three.js — initThree منبع، یک‌به‌یک ---------- */

  /* رنگ‌های Three.js منبع (useMemo) */
  var CUBE_COLOR = new THREE.Color(0xffffff);
  var SUCCESS_COLOR = new THREE.Color(0x1eba38);
  var EDGE_COLOR = new THREE.Color(0x000000);
  var GRID_COLOR = new THREE.Color(0x434343);
  var BACKGROUND_COLOR = new THREE.Color(0xf5f5f5);

  var scene = null;
  var camera = null;
  var renderer = null;
  var cubesGroup = null;
  var gridHelper = null;
  var gridBorder = null;

  function initThree() {
    /* ۲. دوربین — اورتوگرافیک (−۵،۵،۵،−۵،۱،۱۰۰۰) در (۱۰،۱۰،۱۰) رو به مرکز؛ نسبت ثابت ۱ */
    camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 1, 1000);
    camera.position.set(10, 10, 10);
    camera.lookAt(0, 0, 0);

    /* ۱. صحنه */
    scene = new THREE.Scene();
    scene.background = BACKGROUND_COLOR;

    /* ۳. رندرر — عین گزینه‌های منبع؛ روی بوم #cb-canvas (چسب جلسه مرکز).
       موج ۱۷۲ (F-A2): بی‌WebGL یا شکست کانتکست → threeFailed و پیام فارسی؛
       جریان هرگز کورکورانه وارد observing/input نمی‌شود. */
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: els.canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        precision: "highp",
        stencil: false,
        depth: true,
        logarithmicDepthBuffer: false
      });
      if (!renderer || !renderer.getContext()) { renderer = null; }
    } catch (errRenderer) {
      renderer = null;
    }
    if (!renderer) {
      S.threeFailed = true;
      return;
    }

    var containerRect = els.scene.getBoundingClientRect();
    var size = Math.min(containerRect.width, containerRect.height, 600);
    S.containerSize = size;
    renderer.setSize(size, size);
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    var canvas = renderer.domElement;
    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
    canvas.style.display = "block";

    /* ۴. شبکه زمین ۵×۵ */
    gridHelper = new THREE.GridHelper(GRID, GRID, GRID_COLOR, GRID_COLOR);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);

    /* ۵. کادر سیاه دور شبکه */
    var s = GRID / 2;
    var points = [
      new THREE.Vector3(-s, 0, -s),
      new THREE.Vector3(s, 0, -s),
      new THREE.Vector3(s, 0, s),
      new THREE.Vector3(-s, 0, s)
    ];
    var borderGeometry = new THREE.BufferGeometry().setFromPoints(points);
    var borderMaterial = new THREE.LineBasicMaterial({ color: EDGE_COLOR });
    gridBorder = new THREE.LineLoop(borderGeometry, borderMaterial);
    scene.add(gridBorder);

    /* ۶. نورها — عین منبع: محیطی ۰٫۵ + اصلی ۱٫۲ از (−۱۵،−۱۰،۱۰) + پرکننده ۰٫۳ از (۱۰،۱۵،۵) + بالایی ۰٫۴ از (۰،۲۰،۰) */
    var ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    var mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
    mainLight.position.set(-15, -10, 10);
    mainLight.target.position.set(0, 0, 0);
    scene.add(mainLight);
    scene.add(mainLight.target);
    var fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
    fillLight.position.set(10, 15, 5);
    scene.add(fillLight);
    var topLight = new THREE.DirectionalLight(0xffffff, 0.4);
    topLight.position.set(0, 20, 0);
    scene.add(topLight);

    /* ۷. گروه مکعب‌ها */
    cubesGroup = new THREE.Group();
    cubesGroup.visible = false;
    scene.add(cubesGroup);

    /* حلقه رندر پیوسته — عین منبع */
    var animate = function () {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();
  }

  /* ---------- مکعب‌ها — addCube/renderCubesFromHeightMap منبع، یک‌به‌یک ---------- */

  function clearBoard() {
    if (cubesGroup) {
      while (cubesGroup.children.length > 0) {
        cubesGroup.remove(cubesGroup.children[0]);
      }
    }
  }

  function addCube(index, heightLevel, color) {
    if (!cubesGroup) { return; }

    var CUBE_SIZE = 1;
    var geometry = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);

    /* هر وجه ماتریال خودش را دارد؛ وجه بالا رنگ ورودی + خودتابی ×۰٫۳ با شدت ۱٫۰ */
    var isSuccessColor = color.getHex() === SUCCESS_COLOR.getHex();
    var sideColor = isSuccessColor ? color.getHex() : 0xe1eaf0;
    function sideMaterial() {
      return new THREE.MeshStandardMaterial({
        color: sideColor,
        roughness: 0.1,
        metalness: 0.0
      });
    }
    var materials = [
      sideMaterial(), /* راست */
      sideMaterial(), /* چپ */
      new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.1,
        metalness: 0.0,
        emissive: new THREE.Color(color).multiplyScalar(0.3),
        emissiveIntensity: 1.0
      }), /* بالا */
      sideMaterial(), /* پایین */
      sideMaterial(), /* جلو */
      sideMaterial()  /* عقب */
    ];

    var cube = new THREE.Mesh(geometry, materials);

    var gridOffset = GRID / 2 - CUBE_SIZE / 2;
    var x = (index % GRID) - gridOffset;
    var y = heightLevel * CUBE_SIZE + CUBE_SIZE / 2;
    var z = Math.floor(index / GRID) - gridOffset;
    cube.position.set(x, y, z);

    /* لبه‌های سیاه با جابه‌جایی ۱٫۰۰۱ برای جلوگیری از z-fighting — عین منبع */
    var edges = new THREE.EdgesGeometry(geometry);
    var line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: EDGE_COLOR }));
    line.scale.setScalar(1.001);
    cube.add(line);

    cubesGroup.add(cube);
  }

  function renderCubesFromHeightMap(heightMap, color) {
    clearBoard();
    heightMap.forEach(function (height, index) {
      if (height > 0) {
        for (var h = 0; h < height; h++) {
          addCube(index, h, color);
        }
      }
    });
  }

  /* ---------- کنترلر انیمیشن flyIn — عین AnimationControllers.flyIn منبع ----------
     موج ۱۷۲ (F-A7): با prefers-reduced-motion پرواز بی‌درنگ به پایان می‌رسد —
     گروه در مبدأ می‌نشیند و پنهان می‌شود، onComplete همان‌جا اجرا می‌شود. */
  var AnimationControllers = {
    flyIn: {
      name: "flyIn",
      execute: function (group, sceneRef, onComplete) {
        if (REDUCED_MOTION) {
          group.position.set(0, 0, 0);
          group.visible = false;
          if (gridHelper) { gridHelper.position.set(0, -0.01, 0); }
          if (gridBorder) { gridBorder.position.set(0, 0, 0); }
          onComplete();
          return;
        }
        var duration = FLY_IN_MS;
        var startTime = Date.now();
        var startPosition = { x: -12, y: 8, z: 8 };
        var endPosition = { x: 12, y: -8, z: -8 };

        var gh = gridHelper;
        var gb = gridBorder;

        var animate = function () {
          var elapsed = Date.now() - startTime;
          var progress = Math.min(elapsed / duration, 1);

          var currentX = startPosition.x + (endPosition.x - startPosition.x) * progress;
          var currentY = startPosition.y + (endPosition.y - startPosition.y) * progress;
          var currentZ = startPosition.z + (endPosition.z - startPosition.z) * progress;

          group.position.set(currentX, currentY, currentZ);
          if (gh) { gh.position.set(currentX, currentY - 0.01, currentZ); }
          if (gb) { gb.position.set(currentX, currentY, currentZ); }

          if (progress < 1) {
            S.flyRaf = requestAnimationFrame(animate);
          } else {
            S.flyRaf = null;
            group.position.set(0, 0, 0);
            group.visible = false;
            if (gh) { gh.position.set(0, -0.01, 0); }
            if (gb) { gb.position.set(0, 0, 0); }
            onComplete();
          }
        };

        animate();
      }
    }
  };

  /* ---------- تولید سطح — معادل generateLevel منبع با مولدهای هسته پین‌شده ---------- */

  function generateLevel() {
    clearBoard();
    S.correctBlockCount = 0;

    if (S.level > runTotalOf()) { return; }

    /* نردبان عین LEVEL_CONFIGS منبع؛ انتخاب الگو/بازه/زمان مشاهده در هسته پین‌شده */
    var built = core.buildLevel(S.level, Math.random);
    var selectedAnimation = built.flyIn ? "flyIn" : ""; /* animation:["flyIn",""] منبع = شانس ۵۰٪ در سطح‌های ۲ تا ۴ */
    S.selectedAnimation = selectedAnimation;

    S.lastBuilt = built; /* موج ۱۷۲ (F-A1) — همان نقشه برای بازپخش پس از وقفه تب نگه داشته می‌شود */

    /* نقشه ارتفاع ۲بعدی هسته به آرایه تخت ۲۵تایی منبع (index = row*5+col) */
    var heightMap = [];
    for (var r = 0; r < GRID; r++) {
      for (var c = 0; c < GRID; c++) {
        heightMap.push(built.heightMap[r][c]);
      }
    }
    S.heightMap = heightMap;
    S.correctBlockCount = core.sumHeights(built.heightMap); /* پاسخ = مجموع ارتفاع برج‌ها */
    S.blocksTotal += S.correctBlockCount;

    els.levelBadge.textContent = "مرحله " + faNum(S.level);

    renderCubesFromHeightMap(heightMap, CUBE_COLOR);
    /* موج ۱۷۲ (F-A12 — بحرانی): گروه مکعب‌ها در init پنهان می‌ماند و در پورت فقط
       checkAnswer آن را روشن می‌کرد — یعنی مکعب‌ها در فاز مشاهده هرگز رندر نمی‌شدند
       و کودک به شبکه خالی پاسخ می‌داد (اثبات تصویری موج ۱۷۲). رفع: همان‌جا که نقشه
       رندر می‌شود، گروه دیده می‌شود؛ پنهان‌شدن‌های بعدی (پایان fly-in، فاز ورود)
       عین خودشان می‌مانند و فاز نتیجه همان true خودش را دارد. */
    if (cubesGroup) { cubesGroup.visible = true; }

    if (selectedAnimation === "flyIn" && cubesGroup && scene) {
      S.state = "animating";
      syncUi();
      cubesGroup.position.set(-12, 8, 8);
      scene.children.forEach(function (child) {
        if (child === gridHelper) {
          child.position.set(-12, 8 - 0.01, 8);
        } else if (child === gridBorder) {
          child.position.set(-12, 8, 8);
        }
      });
      AnimationControllers.flyIn.execute(cubesGroup, scene, function () {
        setPhase("input");
      });
      return;
    }

    /* جریان عادی: زمان‌سنج مشاهده (زمان تصادفی در بازه سطح، همان‌جا در هسته انتخاب شده) */
    startTimer(built.observeMs);
  }

  /* معادل startTimer منبع — زمان مشاهده در هسته همان توزیع randomInRange(observer) را دارد */
  function startTimer(observeTime) {
    if (S.level > runTotalOf()) { return; }
    S.observeTimer = later(startInputPhase, observeTime);
  }

  /* معادل startInputPhase منبع */
  function startInputPhase() {
    S.observeTimer = null;
    var animationController = AnimationControllers[S.selectedAnimation];
    if (animationController && cubesGroup && scene) {
      animationController.execute(cubesGroup, scene, function () {
        setPhase("input");
      });
    } else {
      setPhase("input");
      if (cubesGroup) { cubesGroup.visible = false; }
    }
  }

  /* ورود به مشاهده — معادل اثر useEffect بر gameState==='observing' منبع:
     یک بار در هر ورود، سطح ساخته می‌شود و در مسیر عادی زمان‌سنج مشاهده می‌نشیند. */
  function enterObserving() {
    S.state = "observing";
    syncUi();
    generateLevel();
  }

  /* ---------- گردش دور — معادل checkAnswer/goToNextLevel/gameOver منبع ---------- */

  function setPhase(name) {
    S.state = name;
    if (name === "input") { S.inputAt = performance.now(); } /* موج ۱۷۲ (F-A4) — مهر آغاز فاز پاسخ */
    syncUi();
  }

  function checkAnswer(event) {
    event.preventDefault();
    if (S.state !== "input" || !S.heightMap.length) { return; }

    var userAnswerNum = core.normalizeDigits(S.userAnswer);
    if (!isFinite(userAnswerNum)) {
      /* ورودی غیرعددی — درخواست دوباره ( upstream با type=number می‌ماند؛ ما دوبیس فارسی می‌پذیریم) */
      els.input.value = "";
      els.input.placeholder = "عدد را با ارقام فارسی یا لاتین بنویس";
      return;
    }

    var isCorrect = userAnswerNum === S.correctBlockCount;
    /* موج ۱۷۲ (F-A4) — سنجه خام دوره‌ای: زمان پاسخ هر دور ثبت می‌شود و جهت خطا
       (بیش‌شماری/کم‌شماری) از زوج u/a در مصرف‌کننده استخراج می‌شود؛ کلیدهای
       بارنامه عددی/بولی خالص می‌مانند — بدون رشته فارسی و بدون duration_ms. */
    var rtMs = Math.max(0, Math.round(performance.now() - (S.inputAt || 0)));
    S.stats.totalLevels = S.level;
    S.stats.correctAnswers += isCorrect ? 1 : 0;
    S.stats.levelResults.push({
      level: S.level,
      correct: isCorrect,
      userAnswer: userAnswerNum,
      correctAnswer: S.correctBlockCount,
      rt: rtMs
    });

    if (cubesGroup) { cubesGroup.visible = true; }
    S.lastResult = { correct: isCorrect };
    if (isCorrect) {
      renderCubesFromHeightMap(S.heightMap, SUCCESS_COLOR);
      S.timerDisplay = T.correctFeedback(S.correctBlockCount);
    } else {
      renderCubesFromHeightMap(S.heightMap, CUBE_COLOR);
      S.timerDisplay = T.wrongFeedback(S.correctBlockCount);
    }

    S.countdown = 3; /* پیش از گذار حالت — مانند منبع که setCountdown(3) همان رندر با result است */
    setPhase("result");
    startCountdown();
    if (S.level < runTotalOf()) {
      later(goToNextLevel, 3000);
    } else {
      later(finishGame, 1000);
    }
  }

  /* شمارش معکوس «سطح بعدی» — معادل useInterval ۱۰۰۰ms منبع */
  function startCountdown() {
    clearCountdown();
    S.countdownTimer = window.setInterval(function () {
      if (S.state === "result" && S.countdown > 0) {
        S.countdown -= 1;
        syncUi();
      } else {
        clearCountdown();
      }
    }, 1000);
  }

  function goToNextLevel() {
    clearCountdown();
    S.level += 1;
    S.userAnswer = "";
    S.timerDisplay = "";
    S.lastResult = null;
    enterObserving();
  }

  function finishGame() {
    clearCountdown();
    S.stats.totalTime = Date.now() - S.gameStartTime;
    setPhase("gameOver");

    /* چسب جلسه مرکز — گزارش بارنامه در پایان دور، دقیقاً مانند سیم‌کشی موجود؛
       موج ۱۷۲ (F-A4): سنجه خام دوره‌ای در metrics.cb_detail می‌رود */
    window.ArcadeBridge && window.ArcadeBridge.report(core.buildPayload({
      correct: S.stats.correctAnswers,
      rounds: S.stats.totalLevels,
      blocks: S.blocksTotal,
      levelIndex: S.stats.totalLevels,
      ageYears: CHILD_AGE,
      detail: S.stats.levelResults
    }));

    /* فقط برای پایانِ تمام‌درست — معادل useEffect confetti منبع */
    if (S.stats.totalLevels > 0 && S.stats.correctAnswers === S.stats.totalLevels) {
      fireConfetti();
    }
  }

  function startGame() {
    /* موج ۱۷۲ (F-A2) — با بی‌WebGL شروع نمی‌کنیم؛ پیام فارسی روی قرص و پرده آغاز */
    if (S.threeFailed) {
      showThreeFailure();
      return;
    }
    S.gameStartTime = Date.now();
    S.lastBuilt = null;
    S.interrupted = false;
    S.inputAt = 0;
    S.stats = { totalLevels: 0, correctAnswers: 0, totalTime: 0, levelResults: [] };
    /* موج ۱.۲۸.۱۸ — آغاز سنی: کودک از پلهٔ هم‌سنِ خودش بالا می‌رود، نه همیشه از پلهٔ ۱ */
    S.level = entryLevelNum(CHILD_AGE);
    S.userAnswer = "";
    S.timerDisplay = "";
    S.lastResult = null;
    S.correctBlockCount = 0;
    S.blocksTotal = 0;
    S.selectedAnimation = "";

    window.ArcadeBridge && window.ArcadeBridge.begin();
    els.openScreen.hidden = true;
    els.finish.hidden = true;
    enterObserving();
  }

  /* پیام ناکامی نمایش سه‌بعدی — موج ۱۷۲ (F-A2): روی قرص و روی پرده آغاز */
  function showThreeFailure() {
    els.pill.textContent = T.threeUnavailable;
    els.pill.hidden = false;
    var hint = document.querySelector(".play-open__hint");
    if (hint) { hint.textContent = T.threeUnavailable; }
  }

  /* توقف جلسه — چسب جلسه مرکز (بدون معادل در منبع)؛ بازگشت امن به صفحه آغاز */
  function stopSession() {
    clearTimers();
    S.state = "start";
    S.level = 1;
    S.userAnswer = "";
    S.timerDisplay = "";
    S.lastResult = null;
    S.selectedAnimation = "";
    S.interrupted = false;
    S.inputAt = 0;
    if (cubesGroup) {
      cubesGroup.visible = false;
      cubesGroup.position.set(0, 0, 0);
    }
    if (gridHelper) { gridHelper.position.set(0, -0.01, 0); }
    if (gridBorder) { gridBorder.position.set(0, 0, 0); }
    els.finish.hidden = true;
    els.openScreen.hidden = false;
    els.pill.hidden = true;
    els.levelBadge.textContent = "مرحله " + faNum(1);
    syncUi();
  }

  /* ---------- همگام‌سازی رابط — معادل JSX شرطی منبع ---------- */

  function syncUi() {
    var st = S.state;
    els.ask.hidden = st !== "input";
    els.result.hidden = st !== "result";
    els.finish.hidden = st !== "gameOver";

    if (st === "input") {
      els.question.textContent = T.howMany;
      els.input.value = "";
      els.input.placeholder = "عدد را بنویس";
      els.input.focus();
    }

    if (st === "result") {
      var correct = !!(S.lastResult && S.lastResult.correct);
      els.resultIcon.innerHTML = correct ? ICON_CHECK : ICON_X;
      els.resultIcon.style.color = correct ? GREEN_500 : RED_500;
      els.resultText.textContent = S.timerDisplay;
    }

    /* قرص بالای صحنه — عین منبع: در مشاهده فقط قرص ایستا (بدون شمارش معکوس)؛
       در نتیجه سطوح ۱ تا ۵ «سطح بعدی: N ثانیه» */
    var pillText = "";
    if (st === "observing") {
      pillText = T.observing;
    } else if (st === "result" && S.countdown > 0 && S.level < LEVELS_TOTAL) {
      pillText = T.nextLevel(S.countdown);
    }
    if (pillText) {
      els.pill.textContent = pillText;
      els.pill.hidden = false;
    } else {
      els.pill.hidden = true;
    }

    if (st === "gameOver") {
      var stats = S.stats;
      els.accuracy.textContent = stats.totalLevels > 0
        ? faNum(stats.correctAnswers) + " از " + faNum(stats.totalLevels) +
          " (" + faNum(Math.round((stats.correctAnswers / stats.totalLevels) * 100)) + "٪)"
        : "—";
      els.time.textContent = faNum(Math.round(stats.totalTime / 1000)) + " " + T.seconds;
      var rate = stats.totalLevels > 0 ? stats.correctAnswers / stats.totalLevels : 0;
      els.encourage.textContent = rate === 1
        ? T.encouragement.perfect
        : rate >= 0.7
          ? T.encouragement.great
          : rate >= 0.4
            ? T.encouragement.good
            : T.encouragement.keepTrying;
    }
  }

  /* ---------- کانفتی vanilla — معادل confetti({particleCount:100, spread:70, origin:{y:0.6}}) منبع ----------
     موج ۱۷۲ (F-A7): با کاهش‌جنبش کانفتی اجرا نمی‌شود (الگوی جفت‌یابی موج ۱۷۰). */
  function fireConfetti() {
    if (REDUCED_MOTION) { return; }
    var canvas = document.createElement("canvas");
    canvas.className = "cb-confetti";
    var w = window.innerWidth || 360;
    var h = window.innerHeight || 740;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var PALETTE = ["#26ccff", "#a13afd", "#ff5293", "#c2e9ff", "#70ddff"];
    var parts = [];
    for (var i = 0; i < 100; i++) {
      var rad = ((90 + (Math.random() * 70 - 35)) * Math.PI) / 180; /* زاویه ۹۰ با پراکندگی ۷۰ */
      var v = 16 * (0.8 + Math.random() * 0.5);
      parts.push({
        x: w * 0.5, y: h * 0.6, /* origin y=۰٫۶ */
        vx: Math.cos(rad) * v,
        vy: -Math.sin(rad) * v,
        g: 0.7, decay: 0.95, ticks: 200, age: 0,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        bw: 7 + Math.random() * 5, bh: 4 + Math.random() * 3,
        rot: Math.random() * Math.PI, rotV: (Math.random() - 0.5) * 0.35
      });
    }

    var frame = function () {
      ctx.clearRect(0, 0, w, h);
      var alive = 0;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.age >= p.ticks) { continue; }
        alive += 1;
        p.age += 1;
        p.vx *= p.decay;
        p.vy = p.vy * p.decay + p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.rotV;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (p.ticks - p.age) / 40));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.bw / 2, -p.bh / 2, p.bw, p.bh);
        ctx.restore();
      }
      if (alive > 0) {
        requestAnimationFrame(frame);
      } else {
        if (canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
      }
    };
    requestAnimationFrame(frame);
  }

  /* ---------- رویدادها ---------- */
  els.form.addEventListener("submit", checkAnswer);
  els.input.addEventListener("input", function () { S.userAnswer = els.input.value; });
  els.startBtn.addEventListener("click", startGame);
  els.againBtn.addEventListener("click", startGame);
  els.stopBtn.addEventListener("click", stopSession);

  /* موج ۱۷۲ (F-A2) — ازدست‌رفتن کانتکست وسط دور: جلسه امن به پرده آغاز برمی‌گردد
       و پیام فارسی نشان داده می‌شود؛ preventDefault طبق دستورالعمل مرورگر */
  els.canvas.addEventListener("webglcontextlost", function (event) {
    event.preventDefault();
    S.threeFailed = true;
    stopSession();
    showThreeFailure();
  });

  /* موج ۱۷۲ (F-A1) — وقفه واقعی تب مخفی (الگوی ترمز موج ۱۶۹ و حافظه/قورباغه ۱۷۰):
     آزمونِ در جریانِ مشاهده/پرواز بی‌ثبت لغو می‌شود — بدون scored/misses، بدون لغزش
     شماره مرحله — و با بازگشت تب، همان نقشه همان مرحله با همان زمان مشاهده از نو */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (S.state === "observing" || S.state === "animating") {
        clearTimers();
        S.interrupted = true;
      }
      return;
    }
    if (S.interrupted) { replayObservation(); }
  });

  /* بازپخش همان نقشه پس از وقفه — مسیر fly-in و مسیر عادی هر یک عین خودش */
  function replayObservation() {
    if (!S.lastBuilt || !S.heightMap.length) { S.interrupted = false; return; }
    S.interrupted = false;
    renderCubesFromHeightMap(S.heightMap, CUBE_COLOR);
    if (cubesGroup) { cubesGroup.visible = true; } /* F-A12 */
    if (gridHelper) { gridHelper.position.set(0, -0.01, 0); }
    if (gridBorder) { gridBorder.position.set(0, 0, 0); }
    if (S.selectedAnimation === "flyIn" && cubesGroup && scene) {
      S.state = "animating";
      syncUi();
      cubesGroup.position.set(-12, 8, 8);
      scene.children.forEach(function (child) {
        if (child === gridHelper) {
          child.position.set(-12, 8 - 0.01, 8);
        } else if (child === gridBorder) {
          child.position.set(-12, 8, 8);
        }
      });
      AnimationControllers.flyIn.execute(cubesGroup, scene, function () {
        setPhase("input");
      });
      return;
    }
    S.state = "observing";
    syncUi();
    startTimer(S.lastBuilt.observeMs);
  }

  /* تغییر اندازه — معادل هر دو handler منبع: نسبت پیکسل + اندازه مجدد مربعی */
  window.addEventListener("resize", function () {
    if (!renderer) { return; }
    if (renderer.getPixelRatio() !== (window.devicePixelRatio || 1)) {
      renderer.setPixelRatio(window.devicePixelRatio || 1);
    }
    var containerRect = els.scene.getBoundingClientRect();
    var size = Math.min(containerRect.width, containerRect.height, 600);
    if (size !== S.containerSize) {
      S.containerSize = size;
      renderer.setSize(size, size);
      var canvas = renderer.domElement;
      canvas.style.width = size + "px";
      canvas.style.height = size + "px";
    }
  });

  /* ---------- راه‌اندازی ---------- */
  initThree();
  if (cubesGroup) { cubesGroup.visible = false; }
  syncUi();
}).catch(function (err) {
  /* خطای بارگذاری Three.js فقط در کنسول می‌رود؛ صفحه آغاز همچنان کار می‌کند */
  if (window.console && window.console.error) { window.console.error(err); }
});

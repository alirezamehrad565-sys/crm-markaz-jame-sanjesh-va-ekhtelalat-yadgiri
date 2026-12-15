(function () {
  'use strict';

  /* هسته خالص «قطار افکار: مسیرگردان» — پورت وفادار به مکانیک بازی Train of Thoughts
     (https://github.com/MNaguib2611/Train-of-thoughts- ؛ سازندگان: علی اسماعیل، اسلام حنفی،
     منی عماد، محمد نجیب، محمد طارق — شرح در LICENSE.txt کنار همین پوشه).

     درس موج ۱۴۸: «همسان‌سازی بالینی» به هسته قابل‌بازی آسیب زده بود؛ این نسخه مکانیک را
     عین منبع بازمی‌گرداند و فقط متن/نما/ثبت نتیجه بومی است:
       - جریان پیوسته ۵۰ قطار عین GameInitializer.js — نه نردبان چهار دوره‌ای.
       - هر ۵۰ قطار با «Math.floor(Math.random() * 7) + 1» kind می‌گیرند — همه هفت رنگ،
         از جمله kindهای ۲ و ۳ که در گراف منبع به ایستگاه هم‌رنگ خود نمی‌رسند؛ این
         «شورِ» منبع عیناً حفظ شده است. تنها تفاوت: توالی kindها به‌جای Math.random از
         mulberry32 با بذر نشست می‌آید تا صددرصد قطعی و بازتولیدپذیر باشد.
       - فاصله تولید عین منبع: تأخیر قطار j برابر «(۱۰۰۰۰ ÷ دشواری) × j» میلی‌ثانیه —
         آسان یک قطار در هر ۱۰ ثانیه، متوسط ۵ ثانیه، سخت ۳٫۳ ثانیه.
       - منوی دشواری عین setDifficulty.js: سرعت تیک = ۳۰ ÷ دشواری (۳۰/۱۵/۱۰ میلی‌ثانیه).
       - پایان طبیعی: منبع «باخت/برد» ندارد؛ هر قطار در نخستین ایستگاهی که می‌رسد حل
         می‌شود (درست +۱۰۰ و صد سکه، نادرست و بوق) و پس از حل‌شدن هر ۵۰ قطار بازی
         تمام می‌شود — همین‌جا نتیجه از پل استاندارد ArcadeBridge ثبت می‌گردد.
       - قفل کلید، قاعده ایستگاه (kind == railId + ۱)، طول قطعه‌ها و تیک ۱ پیکسلی
         همه عین moveTrains.js و switchFunction.js.

     تفاوت مستندشده با منبع در «زمانِ مورب»: در منبع، موربِ ۴۵ پیکسلیِ کلید و پیچ دو
     پا دارد و پای دوم آن روی قطعه بعد می‌نشیند (شیء limit یک نقطه مشترک در سراسر سفر
     است و پاده عمودیِ باقی‌مانده به طول قطعه بعدی اضافه می‌شود). این نشت تنها زمان
     بصری را اندکی طولانی می‌کند و در «مسیریابی» هیچ اثری ندارد؛ اینجا هر قطعه طول کامل
     خودش را می‌گیرد تا زمان‌بندی ساده، شفاف و قابل‌آزمون بماند. تمام تصمیم‌های
     مسیریابی (nextId، nextType، قفل، جابه‌جایی کلید، قاعده ایستگاه) بدون تغییرند. */

  var UPSTREAM_CONFIG = {
    TICK_BASE_MS: 30,          /* عین golbal.js: speed پیش‌فرض ۳۰؛ تیک دشواری d برابر ۳۰÷d */
    TOTAL_TRAINS: 50,          /* عین GameInitializer.js: پنجاه قطار برای همه نشست */
    SPAWN_BASE_MS: 10000,      /* عین ضریب ۱۰۰۰۰ در زمان‌بندی تولید منبع */
    SCORE_PER_CORRECT: 100,    /* عین moveTrains.js: ۱۰۰ امتیاز برای هر رسیدن درست */
    TURN_TICKS: 45,            /* طول پیچ در منبع: limit ۴۵ به ۴۵ */
    SWITCH_DIAGONAL_TICKS: 45, /* کلیدِ مورب */
    SWITCH_STRAIGHT_TICKS: 50, /* کلیدِ مستقیم؛ اندازه تصویر کلید در منبع ۵۰ پیکسل */
    KIND_COUNT: 7,             /* عین Math.floor(Math.random() * 7) + 1 */
    METRICS_MAX: 50,           /* سقف سنجه‌ها در بارنامه = سقف قطارهای منبع */
    SCORE_CAP: 100000
  };

  /* نمودار ریل — کپی عینی از GameInitializer.js منبع.
     nextType: ۰ ریل، ۱ کلید، ۲ پیچ، ۳ ایستگاه. direction: ۱ پایین، ۰ افقی، ۲ بالا.
     length برابر ارتفاع تصویر همان ریل در css/main.css منبع است (ارتفاع تصویر مستقل از
     چرخش CSS، همان چیزی که moveTrains در limit می‌نشیند). چهار ریل آخر «پیچ»اند. */
  var RAILS = [
    /* r0 ریل شروع، عمودی پایین */ { nextId: 0, nextType: 1, direction: 1, length: 150, turn: false },
    /* r1 */ { nextId: 1, nextType: 1, direction: 0, length: 50, turn: false },
    /* r2 */ { nextId: 17, nextType: 2, direction: 0, length: 100, turn: false },
    /* r3 */ { nextId: 19, nextType: 2, direction: 1, length: 220, turn: false },
    /* r4 به ایستگاه kind 7 */ { nextId: 6, nextType: 3, direction: 0, length: 120, turn: false },
    /* r5 عمودی بالا */ { nextId: 18, nextType: 2, direction: 2, length: 90, turn: false },
    /* r6 به کلید s2 */ { nextId: 2, nextType: 1, direction: 0, length: 180, turn: false },
    /* r7 به کلید s3 */ { nextId: 3, nextType: 1, direction: 0, length: 260, turn: false },
    /* r8 به ایستگاه kind 1 */ { nextId: 0, nextType: 3, direction: 1, length: 115, turn: false },
    /* r9 به ایستگاه kind 2 (در منبع از کلید s3 می‌آید و s3 رس‌ناپذیر است) */ { nextId: 1, nextType: 3, direction: 1, length: 115, turn: false },
    /* r10 به ایستگاه kind 3 (مانند r9) */ { nextId: 2, nextType: 3, direction: 0, length: 360, turn: false },
    /* r11 به کلید s4 */ { nextId: 4, nextType: 1, direction: 0, length: 170, turn: false },
    /* r12 به کلید s5 */ { nextId: 5, nextType: 1, direction: 0, length: 240, turn: false },
    /* r13 به ایستگاه kind 6 */ { nextId: 5, nextType: 3, direction: 0, length: 320, turn: false },
    /* r14 به ایستگاه kind 4 */ { nextId: 3, nextType: 3, direction: 1, length: 120, turn: false },
    /* r15 به ایستگاه kind 5 */ { nextId: 4, nextType: 3, direction: 1, length: 190, turn: false },
    /* r16 پیچ */ { nextId: 1, nextType: 0, direction: 1, length: 45, turn: true },
    /* r17 پیچ */ { nextId: 5, nextType: 0, direction: 0, length: 45, turn: true },
    /* r18 پیچ */ { nextId: 6, nextType: 0, direction: 2, length: 45, turn: true },
    /* r19 پیچ */ { nextId: 4, nextType: 0, direction: 1, length: 45, turn: true }
  ];

  /* نمودار کلیدها — کپی عینی از GameInitializer.js. nextType و firstNextType در سازنده
     Switch منبع پیش‌فرض ۰ دارند؛ تنها s0.firstNextType=2 و s5.firstNextType=0 صریح‌اند.
     state پیش‌فرض سازنده ۰ است؛ منبع فقط برای s1 تا s5 مقدار ۱ می‌گذارد؛ s0 روی ۰ می‌ماند.
     s3 در منبع از هیچ رال رسیدنی نیست — عین منبع نگه داشته شده (کپی وفادار). */
  var SWITCHES = [
    /* s0 */ { nextId: 2, firstNextId: 16, nextType: 0, firstNextType: 2, direction: 1, state: 0 },
    /* s1 */ { nextId: 3, firstNextId: 11, nextType: 0, firstNextType: 0, direction: 0, state: 1 },
    /* s2 */ { nextId: 8, firstNextId: 7, nextType: 0, firstNextType: 0, direction: 0, state: 1 },
    /* s3 دسترس‌ناپذیر در منبع */ { nextId: 9, firstNextId: 10, nextType: 0, firstNextType: 0, direction: 0, state: 1 },
    /* s4 */ { nextId: 14, firstNextId: 12, nextType: 0, firstNextType: 0, direction: 0, state: 1 },
    /* s5 */ { nextId: 15, firstNextId: 13, nextType: 0, firstNextType: 0, direction: 0, state: 1 }
  ];

  /* هندسه صحنه — نمای بازترسیم‌شده ما (ترسیم منبع با تصویر و چیدمان مطلق بود).
     محورها: x از چپ، y از بالا (همسو با SVG). برای هر ریل، نقطه (x,y) «نقطه ورود»
     قطار است و نقطه خروج از روی direction ساخته می‌شود:
       جهت ۱: خروج (x, y+len) ؛ جهت ۰: خروج (x+len, y) ؛ جهت ۲: خروج (x, y-len).
     ورود هر قطعه دقیقاً روی خروج قطعه پیشین می‌نشیند، پس زنجیره نقاط هر مسیر پیوسته است.
     ایستگاه‌ها بر انتهای ریلِ تغذیه‌کننده‌شان نشسته‌اند؛ kind هر ایستگاه railId+1 است.
     هر هفت ایستگاه ترسیم می‌شوند — عین index.html منبع که station1 تا station7 دارد. */
  var LAYOUT = {
    width: 1160,
    height: 640,
    depot: { x: 120, y: 80 },
    rails: [
      { x: 120, y: 80, len: 150, dir: 1 },   /* r0 */
      { x: 120, y: 275, len: 50, dir: 0 },   /* r1 */
      { x: 120, y: 230, len: 100, dir: 0 },  /* r2 */
      { x: 170, y: 275, len: 220, dir: 1 },  /* r3 */
      { x: 170, y: 540, len: 120, dir: 0 },  /* r4 */
      { x: 265, y: 230, len: 90, dir: 2 },   /* r5 */
      { x: 265, y: 95, len: 180, dir: 0 },   /* r6 */
      { x: 445, y: 95, len: 260, dir: 0 },   /* r7 */
      { x: 445, y: 95, len: 115, dir: 1 },   /* r8 */
      { x: 705, y: 95, len: 115, dir: 1 },   /* r9 */
      { x: 705, y: 95, len: 360, dir: 0 },   /* r10 */
      { x: 170, y: 275, len: 170, dir: 0 },  /* r11 */
      { x: 340, y: 275, len: 240, dir: 0 },  /* r12 */
      { x: 580, y: 275, len: 320, dir: 0 },  /* r13 */
      { x: 340, y: 275, len: 120, dir: 1 },  /* r14 */
      { x: 580, y: 275, len: 190, dir: 1 },  /* r15 */
      { x: 120, y: 230, len: 45, dir: 1 },   /* r16 پیچ */
      { x: 220, y: 230, len: 45, dir: 0 },   /* r17 پیچ */
      { x: 265, y: 140, len: 45, dir: 2 },   /* r18 پیچ */
      { x: 170, y: 495, len: 45, dir: 1 }    /* r19 پیچ */
    ],
    switches: [
      { x: 120, y: 230 },  /* s0 */
      { x: 170, y: 275 },  /* s1 */
      { x: 445, y: 95 },   /* s2 */
      { x: 705, y: 95 },   /* s3 */
      { x: 340, y: 275 },  /* s4 */
      { x: 580, y: 275 }   /* s5 */
    ],
    stations: [
      { kind: 1, x: 445, y: 210, drawn: true },
      { kind: 2, x: 705, y: 210, drawn: true },
      { kind: 3, x: 1065, y: 95, drawn: true },
      { kind: 4, x: 340, y: 395, drawn: true },
      { kind: 5, x: 580, y: 465, drawn: true },
      { kind: 6, x: 900, y: 275, drawn: true },
      { kind: 7, x: 290, y: 540, drawn: true }
    ]
  };

  /* RNG قطعی — عین همان تابع makeRandom در pinball-core (هش xmur3-مانند روی رشته بذر
     و سپس mulberry32). با گنج صفر-وابستگی؛ جایگزین قطعیِ Math.random منبع. */
  function mulberry32(seed) {
    var h = 1779033703 ^ String(seed).length;
    var i;
    for (i = 0; i < String(seed).length; i++) {
      h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    var a = h >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newSeed() {
    return Math.random().toString(36).slice(2, 10).toUpperCase();
  }

  /* عین setDifficulty.js: speed = 30 ÷ دشواری؛ تیک یک پیکسل در هر speed میلی‌ثانیه */
  function tickMsFor(difficulty) {
    return UPSTREAM_CONFIG.TICK_BASE_MS / clampDifficulty(difficulty);
  }

  /* موج ۱.۲۸.۱۸ — آغاز سنی دشواری قطار (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه»):
     بی‌سن و ≤۶ سال دشواری ۱ · ۷–۹ سال دشواری ۲ · ۱۰ سال و بالاتر دشواری ۳ —
     این فقط پیش‌گزینش منوست؛ کودک می‌تواند هر دشواری را برگزیند. */
  function startDifficultyOf(age) {
    if (!Number.isInteger(age) || age <= 6) { return 1; }
    if (age <= 9) { return 2; }
    return 3;
  }

  function clampDifficulty(value) {
    var d = Number(value);
    if (!Number.isFinite(d)) {
      return 1;
    }
    d = Math.round(d);
    if (d < 1) {
      return 1;
    }
    /* موج ۱.۲۸.۱۳ — سقف دشواری ۳ به ۵ (حکم «عمیق‌تر کردن نردبان‌ها»): فرمول عین
       منبع «تیک = ۳۰ ÷ دشواری» دست‌نخورده می‌ماند؛ دشواری ۴ و ۵ با تیک ۷٫۵ و ۶
       میلی‌ثانیه گام‌های تازهٔ سقف‌اند. انحراف آگاهانه از مأخذ؛ ثبت در منشأ. */
    if (d > 5) {
      return 5;
    }
    return d;
  }

  /* عین زمان‌بندی GameInitializer.js: «(۱۰۰۰۰ ÷ (۳۰ ÷ speed)) × j» میلی‌ثانیه که
     با speed = ۳۰ ÷ دشواری ساده می‌شود به «(۱۰۰۰۰ ÷ دشواری) × j» */
  function spawnDelayMs(difficulty, index) {
    return (UPSTREAM_CONFIG.SPAWN_BASE_MS / clampDifficulty(difficulty)) * index;
  }

  /* همان زمان‌بندی بر حسب تیک — از تقسیم تأخیر بر مدت تیک، دشواری حذف می‌شود:
     (۱۰۰۰۰ × j ÷ دشواری) ÷ (۳۰ ÷ دشواری) = ۳۳۳٫۳۳ × j؛ پس زمان‌بندی تیک مستقل از دشواری است */
  function spawnTickOf(index) {
    return Math.round((UPSTREAM_CONFIG.SPAWN_BASE_MS / UPSTREAM_CONFIG.TICK_BASE_MS) * index);
  }

  /* توالی kind هر ۵۰ قطار — عین فرمول منبع با RNG قطعی */
  function buildKindQueue(seed) {
    var rng = mulberry32(seed);
    var queue = [];
    var i;
    for (i = 0; i < UPSTREAM_CONFIG.TOTAL_TRAINS; i++) {
      queue.push(Math.floor(rng() * UPSTREAM_CONFIG.KIND_COUNT) + 1);
    }
    return queue;
  }

  function createSession(options) {
    var opts = options || {};
    var seed = opts.seed === undefined || opts.seed === null ? newSeed() : opts.seed;
    var difficulty = clampDifficulty(opts.difficulty);
    return {
      seed: seed,
      difficulty: difficulty,
      tickMs: tickMsFor(difficulty),
      kindQueue: buildKindQueue(seed),
      trains: [],
      spawned: 0,
      resolved: 0,
      correct: 0,
      wrong: 0,
      score: 0,
      tickCount: 0,
      done: false,
      switches: SWITCHES.map(function (sw) {
        return {
          nextId: sw.nextId,
          firstNextId: sw.firstNextId,
          nextType: sw.nextType,
          firstNextType: sw.firstNextType,
          direction: sw.direction,
          state: sw.state,
          locked: false
        };
      })
    };
  }

  function spawnTrain(session, kind) {
    if (!session) {
      throw new Error('نشست نامعتبر است');
    }
    if (session.spawned >= UPSTREAM_CONFIG.TOTAL_TRAINS) {
      throw new Error('همه قطارهای منبع پیش‌تر ساخته شده‌اند');
    }
    var chosen;
    if (kind === undefined || kind === null) {
      chosen = session.kindQueue.shift();
    } else {
      chosen = kind;
    }
    if (!Number.isInteger(chosen) || chosen < 1 || chosen > UPSTREAM_CONFIG.KIND_COUNT) {
      throw new Error('kind بیرون از بازه ۱ تا ۷ است: ' + chosen);
    }
    var train = {
      id: session.spawned,
      kind: chosen,
      railId: 0,
      railType: 0,
      direction: 1,
      remaining: RAILS[0].length,
      ticks: 0,
      state: 'run',
      correct: null,
      /* مسیر پیموده‌شده برای نمایش؛ هر قطعه یک پاره با طول تیک خودش */
      legs: [legOfRail(0)]
    };
    session.trains.push(train);
    session.spawned += 1;
    return train;
  }

  /* هندسه قطعه‌ها برای نمایش — از LAYOUT ثابت ساخته می‌شود؛ صددرصد قطعی */
  function legOfRail(railId) {
    var g = LAYOUT.rails[railId];
    var leg = { x0: g.x, y0: g.y, x1: g.x, y1: g.y, ticks: g.len };
    if (g.dir === 1) {
      leg.y1 = g.y + g.len;
    } else if (g.dir === 2) {
      leg.y1 = g.y - g.len;
    } else {
      leg.x1 = g.x + g.len;
    }
    return leg;
  }

  function legOfSwitch(switchId) {
    var g = LAYOUT.switches[switchId];
    /* قطار هنگام گذر از کلید روی خودِ گره مکث می‌کند (تعداد تیک‌ها عین منبع است) */
    return { x0: g.x, y0: g.y, x1: g.x, y1: g.y, ticks: 0 };
  }

  /* ورود به قطعه بعد — عین switch(railType) دوم در moveTrains.js */
  function enterSegment(session, train, nextType, nextId) {
    if (nextType === 3) {
      /* ایستگاه: قاعده عین منبع — درست اگر kind == railId + 1 */
      train.correct = train.kind === nextId + 1;
      if (train.correct) {
        session.correct += 1;
        session.score += UPSTREAM_CONFIG.SCORE_PER_CORRECT;
      } else {
        session.wrong += 1;
      }
      train.state = 'done';
      session.resolved += 1;
      return;
    }
    var entryDir = train.direction;
    train.railId = nextId;
    train.railType = nextType;
    if (nextType === 1) {
      var sw = session.switches[nextId];
      /* ورود به کلید: قفل (لمس نادیده می‌شود تا خروج قطار) */
      sw.locked = true;
      /* مورب یا مستقیم — همان نامتقارنِ عین منبع: ورود از پایین با !state و
         ورود افقی/بالا با state سنجیده می‌شود */
      var diagonal = entryDir === 1 ? sw.state === 0 : sw.state === 1;
      train.direction = sw.direction;
      train.remaining = diagonal ? UPSTREAM_CONFIG.SWITCH_DIAGONAL_TICKS : UPSTREAM_CONFIG.SWITCH_STRAIGHT_TICKS;
      train.legs.push(legOfSwitch(nextId));
      return;
    }
    var rail = RAILS[nextId];
    train.direction = rail.direction;
    train.remaining = rail.length;
    train.legs.push(legOfRail(nextId));
  }

  /* یک گام قطار — عین trainMove منبع؛ هر تیک ۱ پیکسل */
  function stepTrain(session, train) {
    if (train.state !== 'run') {
      return;
    }
    if (train.remaining > 0) {
      train.remaining -= 1;
      train.ticks += 1;
      return;
    }
    /* پایان قطعه — گذار به قطعه بعد */
    train.ticks += 1;
    var nextId;
    var nextType;
    if (train.railType === 1) {
      /* خروج از کلید: نخست قفل‌گشایی، سپس خواندن next از نسخه زنده کلید */
      session.switches[train.railId].locked = false;
      nextId = session.switches[train.railId].nextId;
      nextType = session.switches[train.railId].nextType;
    } else {
      /* روی ریل یا پیچ */
      nextId = RAILS[train.railId].nextId;
      nextType = RAILS[train.railId].nextType;
    }
    enterSegment(session, train, nextType, nextId);
  }

  /* تیک بازی — عین ضرب‌الاجل‌های setTimeout منبع: هر قطار در تیکِ خودش بیرون می‌آید
     و همه قطارهای فعال هم‌زمان یک پیکسل جلو می‌روند */
  function tick(session) {
    if (!session || session.done) {
      return;
    }
    session.tickCount += 1;
    while (session.spawned < UPSTREAM_CONFIG.TOTAL_TRAINS && spawnTickOf(session.spawned) <= session.tickCount) {
      spawnTrain(session);
    }
    var i;
    for (i = 0; i < session.trains.length; i++) {
      stepTrain(session, session.trains[i]);
    }
    if (session.spawned === UPSTREAM_CONFIG.TOTAL_TRAINS && session.resolved === session.spawned) {
      session.done = true;
    }
  }

  /* لمس کلید — عین switchFunc منبع: جابه‌جایی جفت‌ها و برعکس‌شدن state؛
     هنگام قفل (قطار روی کلید است) بی‌اثر است */
  function toggleSwitch(session, index) {
    var sw = session ? session.switches[index] : null;
    if (!sw || sw.locked) {
      return false;
    }
    var tmp = sw.firstNextId;
    sw.firstNextId = sw.nextId;
    sw.nextId = tmp;
    tmp = sw.firstNextType;
    sw.firstNextType = sw.nextType;
    sw.nextType = tmp;
    sw.state = sw.state ? 0 : 1;
    return true;
  }

  function isSessionOver(session) {
    return !!(session && session.done);
  }

  function sessionTotals(session) {
    return {
      correct: session ? session.correct : 0,
      wrong: session ? session.wrong : 0,
      score: session ? session.score : 0,
      trains: session ? session.resolved : 0
    };
  }

  /* جای فعلی قطار روی صحنه — پیمایش پاره‌ها با شمار تیک؛ برای لایه نمایش.
     موج بازخورد خانم زمان‌زاری — آرگومان دوم اختیاری frac (۰..۱) درون‌یابی پیوسته میان دو تیک
     است؛ فقط وقتی قطار در میانه قطعه است (remaining > 0) اعمال می‌شود، تا گذرِ پیچ/کلید بدون
     پرش بماند. با یک آرگومان، رفتار کهن بایت‌به‌بایت حفظ می‌شود. */
  function trainPosition(train, frac) {
    var fExtra = (train.remaining > 0 && typeof frac === "number" && isFinite(frac))
      ? Math.max(0, Math.min(1, frac))
      : 0;
    var t = train.ticks + fExtra;
    var i;
    var leg;
    var f;
    for (i = 0; i < train.legs.length; i++) {
      leg = train.legs[i];
      if (t <= leg.ticks || i === train.legs.length - 1) {
        f = leg.ticks > 0 ? Math.min(1, t / leg.ticks) : 1;
        return {
          x: leg.x0 + (leg.x1 - leg.x0) * f,
          y: leg.y0 + (leg.y1 - leg.y0) * f,
          dir: train.direction
        };
      }
      t -= leg.ticks;
    }
    var depot = LAYOUT.depot;
    return { x: depot.x, y: depot.y, dir: train.direction };
  }

  function clampInt(value, min, max) {
    var n = Number(value);
    if (!Number.isFinite(n)) {
      return min;
    }
    n = Math.round(n);
    if (n < min) {
      return min;
    }
    if (n > max) {
      return max;
    }
    return n;
  }

  /* بارنامه نتیجه — دقیقاً هم‌شکل pinball-core با سنجه‌های tt_* این بازی */
  function buildPayload(input) {
    var data = input || {};
    var correct = clampInt(data.correct, 0, UPSTREAM_CONFIG.METRICS_MAX);
    var wrong = clampInt(data.wrong, 0, UPSTREAM_CONFIG.METRICS_MAX);
    var trains = clampInt(correct + wrong, 1, UPSTREAM_CONFIG.METRICS_MAX);
    var accuracy = trains > 0 ? correct / trains : 0;
    accuracy = Math.round(accuracy * 10000) / 10000;
    if (accuracy < 0) {
      accuracy = 0;
    }
    if (accuracy > 1) {
      accuracy = 1;
    }
    var score = clampInt(data.score, 0, UPSTREAM_CONFIG.SCORE_CAP);
    return {
      schema_version: 1,
      game_slug: 'train-of-thoughts-fa',
      level_index: clampInt(data.levelIndex, 1, 16),
      end_state: 'completed',
      score_raw: score,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : clampInt(data.ageYears, 3, 15),
      metrics: {
        tt_correct: correct,
        tt_wrong: wrong,
        tt_trains: trains,
        tt_accuracy: accuracy,
        tt_score: score
      }
    };
  }

  var TrainCore = {
    UPSTREAM_CONFIG: UPSTREAM_CONFIG,
    RAILS: RAILS,
    SWITCHES: SWITCHES,
    LAYOUT: LAYOUT,
    mulberry32: mulberry32,
    newSeed: newSeed,
    clampDifficulty: clampDifficulty,
    startDifficultyOf: startDifficultyOf,
    tickMsFor: tickMsFor,
    spawnDelayMs: spawnDelayMs,
    spawnTickOf: spawnTickOf,
    buildKindQueue: buildKindQueue,
    createSession: createSession,
    spawnTrain: spawnTrain,
    tick: tick,
    toggleSwitch: toggleSwitch,
    isSessionOver: isSessionOver,
    sessionTotals: sessionTotals,
    trainPosition: trainPosition,
    clampInt: clampInt,
    buildPayload: buildPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TrainCore;
  }
  if (typeof window !== 'undefined') {
    window.TrainCore = TrainCore;
  }
})();

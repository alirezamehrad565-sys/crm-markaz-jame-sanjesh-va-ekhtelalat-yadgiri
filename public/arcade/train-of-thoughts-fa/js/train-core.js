(function () {
  'use strict';

  /* هستهٔ خالص «قطار افکار» — پورت بالینی از بازی متن‌باز Train of Thoughts
     (https://github.com/MNaguib2611/Train-of-thoughts- ، بازسازی آزادِ مفهوم Lumosity
     Train of Thought؛ سازندگان: علی اسماعیل، اسلام حنفی، منی عماد، محمد نجیب، محمد طارق).
     پروندهٔ منبع پروانه ندارد؛ «نمودار ریل، کلیدها و قاعدهٔ ایستگاه» عیناً از
     GameInitializer.js و moveTrains.js و switchFunction.js کپی شده و «نما» از صفر
     با SVG بازترسیم شده است (شرح کامل در LICENSE.txt کنار همین پوشه).

     معناشناسی عین منبع:
       - قطار در هر تیک ۱ پیکسل جلو می‌رود؛ تیک پایه ۳۰ میلی‌ثانیه (speed پیش‌فرض منبع).
       - جهت ۱ پایین، ۰ افقی (راست)، ۲ بالا.
       - پایان قطعه: اگر قطار روی ریل یا پیچ باشد next از rails[id].nextId/nextType؛
         اگر روی کلید باشد نخست کلید «قفل‌گشایی» می‌شود و سپس next از
         switchs[id].nextId/nextType خوانده می‌شود.
       - ورود به ریل: جهت و طول از ریل مقصد؛ ورود به پیچ: ۴۵ تیک با جهتِ ریلِ پیچ؛
         ورود به کلید: کلید «قفل» می‌شود (لمس تا خروج قطار نادیده گرفته می‌شود).
       - قاعدهٔ کلید (switchFunction.js): جابه‌جایی nextId با firstNextId و nextType با
         firstNextType و برعکس‌شدن state؛ فقط هنگام آزاد بودن کلید.
       - طول قطعهٔ کلید (moveTrains.js): ورود از جهت ۱ (پایین) مورب است اگر state خالی
         باشد (۴۵ تیک) وگرنه مستقیم (۵۰ تیک)؛ ورود از جهت ۰ یا ۲ برعکسِ همین. جهتِ
         حرکت روی قطعهٔ کلید، جهتِ خودِ کلید است.
       - ایستگاه (nextType ۳): درست است اگر kind قطار برابر railId ایستگاه + ۱ باشد؛
         درست ۱۰۰ امتیاز، وگرنه خطا؛ در هر دو حال قطار همان‌جا حل می‌شود
         (clearInterval منبع) و دیگر حرکت نمی‌کند.

     تصمیم‌های بالینی عمدی (همگی متمرکز در همین فایل):
       - تنها kindهای قابل‌تحویل [۱، ۴، ۵، ۶، ۷] ساخته می‌شوند. در منبع kindهای ۲ و ۳
         فقط از کلید s3 (که خودش دسترس‌ناپذیر است) به ایستگاه‌های r9 و r10 می‌رسند؛
         یعنی قطاری با آن دو رنگ هرگز به ایستگاه هم‌رنگ خود نمی‌رسد و شکستش حتمی است.
         تولد قطاری با شکست حتمی برای کودک با اختلال یادگیری آزاردهنده است، پس این دو
         kind حذف شدند و ایستگاه‌هایشان ترسیم نمی‌شود (خودِ ریل‌ها و کلید s3 عین منبع
         در نمودار می‌مانند و مسیر خطا همچنان امکان‌پذیر است).
       - منوی سختی حذف شد و به نردبان خودپایهٔ چهار دوره‌ای تبدیل شد: دور r تعداد
         4+r قطار و فاصلهٔ تولید max(4500, 9000-700*(r-1)) میلی‌ثانیه.
       - صدا، انتخاب شخصیت، ورودِ نام بازیکن و منوهای تبلیغاتی منبع حذف شدند.
       - هسته صددرصد قطعی است: توالی kindها از بذر با mulberry32 (همان الگوی
         pinball-core) می‌آید؛ tick گام‌به‌گام خالص است؛ toggleSwitch یک گذار خالص.
       - حالت کلیدها در آغاز هر دور به مقدار اولیهٔ منبع بازمی‌گردد (منبع ساختار «دور»
         ندارد؛ آغاز یکسانِ دوره‌ها برای کودک منصفانه‌تر و پیش‌بینی‌پذیرتر است).

     تفاوت مستندشده با منبع در «زمانِ مورب»: در منبع، موربِ ۴۵ پیکسلیِ کلید و پیچ دو
     پا دارد و پای دوم آن روی قطعهٔ بعد می‌نشیند (شیء limit یک نقطهٔ مشترک در سراسر سفر
     است و پادهٔ عمودیِ باقی‌مانده به طول قطعهٔ بعدی اضافه می‌شود). این نشت تنها زمان
     بصری را اندکی طولانی می‌کند و در «مسیریابی» هیچ اثری ندارد؛ اینجا هر قطعه طول کامل
     خودش را می‌گیرد تا زمان‌بندی ساده، شفاف و قابل‌آزمون بماند. تمام تصمیم‌های
     مسیریابی (nextId، nextType، قفل، جابه‌جایی کلید، قاعدهٔ ایستگاه) بدون تغییرند. */

  var CLINICAL_CONFIG = {
    SESSION_ROUNDS: 4,          /* نشست = ۴ دور */
    BASE_TRAINS: 4,             /* دور r دارای 4+r قطار */
    TICK_MS: 30,                /* عین speed منبع: ۱ پیکسل در هر ۳۰ میلی‌ثانیه */
    SPAWN_BASE_MS: 9000,        /* فاصلهٔ تولید دور اول */
    SPAWN_STEP_MS: 700,         /* هر دور ۷۰۰ میلی‌ثانیه تنگ‌تر */
    SPAWN_MIN_MS: 4500,         /* کف خودپایه؛ هیچ‌گاه تنگ‌تر از این نمی‌شود */
    SCORE_PER_CORRECT: 100,     /* عین منبع: ۱۰۰ امتیاز برای هر رسیدن درست */
    TURN_TICKS: 45,             /* طول پیچ در منبع: limit ۴۵ به ۴۵ */
    SWITCH_DIAGONAL_TICKS: 45,  /* کلیدِ مورب */
    SWITCH_STRAIGHT_TICKS: 50,  /* کلیدِ مستقیم؛ اندازهٔ تصویر کلید در منبع ۵۰ پیکسل */
    METRICS_MAX: 40             /* سقف سنجه‌ها در بارنامه */
  };

  /* تنها kindهایی که به ایستگاه هم‌رنگ خود می‌رسند — اصلاح بالینیِ مستندشده بالا */
  var DELIVERABLE_KINDS = [1, 4, 5, 6, 7];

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
    /* r9 به ایستگاه kind 2 (مرده در منبع) */ { nextId: 1, nextType: 3, direction: 1, length: 115, turn: false },
    /* r10 به ایستگاه kind 3 (مرده در منبع) */ { nextId: 2, nextType: 3, direction: 0, length: 360, turn: false },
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

  /* نمودار کلیدها — کپی عینی از GameInitializer.js. nextType و firstNextType در سازندهٔ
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

  /* هندسهٔ صحنه — نمای بازترسیم‌شدهٔ ما (ترسیم منبع با تصویر و چیدمان مطلق بود).
     محورها: x از چپ، y از بالا (همسو با SVG). برای هر ریل، نقطهٔ (x,y) «نقطهٔ ورود»
     قطار است و نقطهٔ خروج از روی direction ساخته می‌شود:
       جهت ۱: خروج (x, y+len) ؛ جهت ۰: خروج (x+len, y) ؛ جهت ۲: خروج (x, y-len).
     ورود هر قطعه دقیقاً روی خروج قطعهٔ پیشین می‌نشیند، پس زنجیرهٔ نقاط هر مسیر پیوسته است.
     ایستگاه‌ها بر انتهای ریلِ تغذیه‌کننده‌شان نشسته‌اند؛ kind هر ایستگاه railId+1 است.
     ایستگاه‌های kind ۲ و ۳ (مرده در منبع) drawn:false دارند و ترسیم نمی‌شوند. */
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
      { kind: 2, x: 705, y: 210, drawn: false },
      { kind: 3, x: 1065, y: 95, drawn: false },
      { kind: 4, x: 340, y: 395, drawn: true },
      { kind: 5, x: 580, y: 465, drawn: true },
      { kind: 6, x: 900, y: 275, drawn: true },
      { kind: 7, x: 290, y: 540, drawn: true }
    ]
  };

  /* RNG قطعی — عین همان تابع makeRandom در pinball-core (هش xmur3-مانند روی رشتهٔ بذر
     و سپس mulberry32). با گنج صفر-وابستگی؛ توزیع یکنواخت کافی است. */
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

  function trainsForRound(roundIndex) {
    return CLINICAL_CONFIG.BASE_TRAINS + roundIndex;
  }

  function spawnIntervalForRound(roundIndex) {
    var value = CLINICAL_CONFIG.SPAWN_BASE_MS - CLINICAL_CONFIG.SPAWN_STEP_MS * (roundIndex - 1);
    return Math.max(CLINICAL_CONFIG.SPAWN_MIN_MS, value);
  }

  /* توالی kindهای هر چهار دور، یک‌بار از بذر ساخته می‌شود — قطعی و بازتولیدپذیر */
  function buildKindPlan(seed) {
    var rng = mulberry32(seed);
    var plan = [];
    var r;
    var i;
    for (r = 1; r <= CLINICAL_CONFIG.SESSION_ROUNDS; r++) {
      var kinds = [];
      for (i = 0; i < trainsForRound(r); i++) {
        kinds.push(DELIVERABLE_KINDS[Math.floor(rng() * DELIVERABLE_KINDS.length) % DELIVERABLE_KINDS.length]);
      }
      plan.push(kinds);
    }
    return plan;
  }

  function createSession(options) {
    var opts = options || {};
    var seed = opts.seed === undefined || opts.seed === null ? newSeed() : opts.seed;
    return {
      seed: seed,
      kindPlan: buildKindPlan(seed),
      roundIndex: 1,
      rounds: [],          /* خلاصهٔ دوره‌های بسته‌شده */
      currentRound: null,  /* دورِ باز */
      done: false
    };
  }

  function makeRound(index, kinds) {
    return {
      index: index,
      trainsTotal: trainsForRound(index),
      spawnIntervalMs: spawnIntervalForRound(index),
      kindQueue: kinds.slice(),
      trains: [],
      spawned: 0,
      resolved: 0,
      correct: 0,
      wrong: 0,
      score: 0,
      over: false,
      /* نسخهٔ زندهٔ کلیدها برای این دور — از مقدار اولیهٔ منبع آغاز می‌شود */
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

  function beginRound(session) {
    var round = makeRound(session.roundIndex, session.kindPlan[session.roundIndex - 1]);
    session.currentRound = round;
    return round;
  }

  function spawnTrain(round, kind) {
    if (!round) {
      throw new Error('دور نامعتبر است');
    }
    if (round.spawned >= round.trainsTotal) {
      throw new Error('همهٔ قطارهای این دور پیش‌تر ساخته شده‌اند');
    }
    if (DELIVERABLE_KINDS.indexOf(kind) === -1) {
      throw new Error('kind بیرون از فهرست قابل‌تحویل است: ' + kind);
    }
    var train = {
      id: round.spawned,
      kind: kind,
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
    round.trains.push(train);
    round.spawned += 1;
    return train;
  }

  /* هندسهٔ قطعه‌ها برای نمایش — از LAYOUT ثابت ساخته می‌شود؛ صددرصد قطعی */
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

  /* ورود به قطعهٔ بعد — عین switch(railType) دوم در moveTrains.js */
  function enterSegment(round, train, nextType, nextId) {
    if (nextType === 3) {
      /* ایستگاه: قاعدهٔ عین منبع — درست اگر kind == railId + 1 */
      train.correct = train.kind === nextId + 1;
      if (train.correct) {
        round.correct += 1;
        round.score += CLINICAL_CONFIG.SCORE_PER_CORRECT;
      } else {
        round.wrong += 1;
      }
      train.state = 'done';
      round.resolved += 1;
      return;
    }
    var entryDir = train.direction;
    train.railId = nextId;
    train.railType = nextType;
    if (nextType === 1) {
      var sw = round.switches[nextId];
      /* ورود به کلید: قفل (لمس نادیده می‌شود تا خروج قطار) */
      sw.locked = true;
      /* مورب یا مستقیم — همان نامتقارنِ عین منبع: ورود از پایین با !state و
         ورود افقی/بالا با state سنجیده می‌شود */
      var diagonal = entryDir === 1 ? sw.state === 0 : sw.state === 1;
      train.direction = sw.direction;
      train.remaining = diagonal ? CLINICAL_CONFIG.SWITCH_DIAGONAL_TICKS : CLINICAL_CONFIG.SWITCH_STRAIGHT_TICKS;
      train.legs.push(legOfSwitch(nextId));
      return;
    }
    var rail = RAILS[nextId];
    train.direction = rail.direction;
    train.remaining = rail.length;
    train.legs.push(legOfRail(nextId));
  }

  /* یک گام قطار — عین trainMove منبع؛ هر تیک ۱ پیکسل */
  function stepTrain(round, train) {
    if (train.state !== 'run') {
      return;
    }
    if (train.remaining > 0) {
      train.remaining -= 1;
      train.ticks += 1;
      return;
    }
    /* پایان قطعه — گذار به قطعهٔ بعد */
    train.ticks += 1;
    var nextId;
    var nextType;
    if (train.railType === 1) {
      /* خروج از کلید: نخست قفل‌گشایی، سپس خواندن next از نسخهٔ زندهٔ کلید */
      round.switches[train.railId].locked = false;
      nextId = round.switches[train.railId].nextId;
      nextType = round.switches[train.railId].nextType;
    } else {
      /* روی ریل یا پیچ */
      nextId = RAILS[train.railId].nextId;
      nextType = RAILS[train.railId].nextType;
    }
    enterSegment(round, train, nextType, nextId);
  }

  /* تیک دور — پیش‌بردن همهٔ قطارهای فعال، یک گام؛ خالص و گام‌به‌گام */
  function tick(round) {
    if (!round || round.over) {
      return;
    }
    var i;
    for (i = 0; i < round.trains.length; i++) {
      stepTrain(round, round.trains[i]);
    }
    if (round.spawned === round.trainsTotal && round.resolved === round.spawned) {
      round.over = true;
    }
  }

  /* لمس کلید — عین switchFunc منبع: جابه‌جایی جفت‌ها و برعکس‌شدن state؛
     هنگام قفل (قطار روی کلید است) بی‌اثر است */
  function toggleSwitch(round, index) {
    var sw = round ? round.switches[index] : null;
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

  function isRoundOver(round) {
    if (!round) {
      return false;
    }
    return round.spawned === round.trainsTotal && round.resolved === round.spawned;
  }

  /* بستن دورِ باز و رفتن به دور بعد؛ پس از دور چهارم نشست تمام است و null برمی‌گردد */
  function advanceRound(session) {
    if (session.currentRound !== null) {
      session.rounds.push({
        index: session.currentRound.index,
        correct: session.currentRound.correct,
        wrong: session.currentRound.wrong,
        score: session.currentRound.score,
        trains: session.currentRound.resolved
      });
      session.currentRound = null;
    }
    if (session.rounds.length >= CLINICAL_CONFIG.SESSION_ROUNDS) {
      session.done = true;
      return null;
    }
    session.roundIndex = session.rounds.length + 1;
    return beginRound(session);
  }

  /* جمع کل نشست — دوره‌های بسته‌شده به‌علاوهٔ پیشرفت زندهٔ دورِ باز */
  function sessionTotals(session) {
    var correct = 0;
    var wrong = 0;
    var score = 0;
    var i;
    for (i = 0; i < session.rounds.length; i++) {
      correct += session.rounds[i].correct;
      wrong += session.rounds[i].wrong;
      score += session.rounds[i].score;
    }
    if (session.currentRound !== null) {
      correct += session.currentRound.correct;
      wrong += session.currentRound.wrong;
      score += session.currentRound.score;
    }
    return { correct: correct, wrong: wrong, score: score, trains: correct + wrong };
  }

  /* جای فعلی قطار روی صحنه — پیمایش پاره‌ها با شمار تیک؛ برای لایهٔ نمایش */
  function trainPosition(train) {
    var t = train.ticks;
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

  /* بارنامهٔ نتیجه — دقیقاً هم‌شکل pinball-core با سنجه‌های tt_* این بازی */
  function buildPayload(input) {
    var data = input || {};
    var correct = clampInt(data.correct, 0, CLINICAL_CONFIG.METRICS_MAX);
    var wrong = clampInt(data.wrong, 0, CLINICAL_CONFIG.METRICS_MAX);
    var trains = clampInt(correct + wrong, 1, CLINICAL_CONFIG.METRICS_MAX);
    var accuracy = trains > 0 ? correct / trains : 0;
    accuracy = Math.round(accuracy * 10000) / 10000;
    if (accuracy < 0) {
      accuracy = 0;
    }
    if (accuracy > 1) {
      accuracy = 1;
    }
    var score = clampInt(data.score, 0, 100000);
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
    CLINICAL_CONFIG: CLINICAL_CONFIG,
    DELIVERABLE_KINDS: DELIVERABLE_KINDS,
    RAILS: RAILS,
    SWITCHES: SWITCHES,
    LAYOUT: LAYOUT,
    mulberry32: mulberry32,
    newSeed: newSeed,
    trainsForRound: trainsForRound,
    spawnIntervalForRound: spawnIntervalForRound,
    createSession: createSession,
    beginRound: beginRound,
    spawnTrain: spawnTrain,
    tick: tick,
    toggleSwitch: toggleSwitch,
    isRoundOver: isRoundOver,
    advanceRound: advanceRound,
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

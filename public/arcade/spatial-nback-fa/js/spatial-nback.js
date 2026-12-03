/*
 * ن‌پشت فضایی — public/arcade/spatial-nback-fa
 * خط تولید «کپی-اول» بازی‌های درمانی مرکز جامع سنجش (سطح صفر)
 * معادل بالینی: ماژول WOME — Working Memory (RehaCom، دستهٔ حافظه)؛
 * مکمل نسخهٔ فضایی بازی n-back موجود سامانه.
 *
 * مبنای ساختار آزمون (کپی-اول): پلاگین @jspsych-contrib/plugin-spatial-nback
 *   نسخهٔ ۱٫۱٫۰ — لایسنس MIT (اعلام‌شده در package.json همان پکیج؛ نویسندهٔ
 *   A. Hunter Farhat). پورت‌شده به DOM خالص:
 *   شبکهٔ rows×cols با خانه‌های cell-r-c، روشن‌کردن خانهٔ محرک،
 *   جریان trial = stimulus_duration → پنهان‌سازی → ISI → پایان آزمون،
 *   نگهبان‌های response_allowed/response_gived برای «فقط یک پاسخ در هر آزمون»،
 *   و منطق درستیِ پاسخ: دکمهٔ همسان فقط روی آزمون هدف درست است.
 * دنبالهٔ محرک‌ها پورت نیست (پلاگین، ترتیب را از بالا می‌گیرد) و طبق
 *   پارادایم مفهومی n-back فضایی (Kane et al. 2007) ساخته می‌شود:
 *   بدون تکرار پشت‌سرهم، هدف ~۲۸٪ (محدودهٔ ۲۵–۳۰٪)، غیرهدف هرگز برابر
 *   خانهٔ n-پشت نیست (پرهیز از هدف تصادفی).
 * تفاوت‌ها: بدون jsPsych و وابستگی، بدون بازخورد متنی درست/نادرست
 *   (فقط پالس نرم برای پاسخ درست؛ هیچ پیام شکست)، زمان‌بندی کودک‌پسند
 *   (۵۰۰ms روشن + ۲۵۰۰ms فاصله)، تدرج تمرین n=۱ → بلوک‌های n=۲/۳ با
 *   سازگاری دقت، اعداد فارسی، کلیدهای پیشونددار spatial-nback-fa-*.
 */
(function () {
  'use strict';

  /* ---------- ابزارهای پایه ---------- */

  function faNum(value) {
    var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  var NS = 'spatial-nback-fa-';

  function storeGet(key) {
    try {
      return window.localStorage.getItem(NS + key);
    } catch (e) {
      return null;
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(NS + key, String(value));
    } catch (e) {
      /* حافظهٔ محلی همیشه در دسترس نیست؛ بازی بدون آن هم کامل می‌ماند */
    }
  }

  function byId(id) {
    return document.getElementById(id);
  }

  /* ---------- ثابت‌های آزمون ---------- */

  var ROWS = 3;
  var COLS = 3;
  var CELLS = ROWS * COLS;

  var STIM_MS = 500;      /* روشن‌ماندن خانهٔ محرک */
  var ISI_MS = 2500;      /* فاصلهٔ بین محرکی */
  var TARGET_RATE = 0.28; /* نسبت هدف ~۲۸٪ */
  var MIN_TARGETS = 3;    /* کمینهٔ هدف‌های یک بلوک */
  var PRACTICE_TRIALS = 10;        /* بلوک تمرین n=۱ */
  var MAIN_SCORED = 20;            /* آزمون‌های امتیازی هر بلوک اصلی؛
                                      طول بلوک = n + MAIN_SCORED (n=۲ → ۲۰+۲) */

  var LEVEL_NAME = { 1: 'یک‌پشتی', 2: 'دوپشتی', 3: 'سه‌پشتی' };

  /* ---------- تولید دنبالهٔ محرک (پارادایم Kane et al. 2007) ---------- */

  /*
   * قواعد:
   *  - در n≥۲ هیچ دو آزمون پشت‌سرهم خانهٔ یکسان ندارند (هدف و غیرهدف).
   *  - آزمون هدف: خانهٔ آزمون، همان خانهٔ n آزمون پیش‌تر است (در n=۱ این
   *    یعنی تکرار آزمون پیشین که ماهیت تک‌پشتی است).
   *  - آزمون غیرهدف: هرگز برابر خانهٔ n-پشت نیست (بدون هدف تصادفی).
   *  - هدف‌ها فاصلهٔ حداقل دوآزمونی دارند و سهمشان ~TARGET_RATE است؛
   *    اگر هدفِ نامزد با قاعدهٔ بدون تکرار تعارض داشته باشد، به غیرهدف
   *    تبدیل می‌شود و نرخ جبرانیِ آزمون‌های باقی‌مانده سهم هدف را نگاه می‌دارد.
   */
  function makeSequence(n, count) {
    var seq = new Array(count);
    var scoredCount = count - n;
    var wanted = Math.max(MIN_TARGETS, Math.round(scoredCount * TARGET_RATE));
    var placed = 0;
    var prevWasTarget = false;
    var prev = -1;

    for (var i = 0; i < count; i++) {
      var pos;
      if (i < n) {
        /* آزمون‌های نهال: فقط بدون تکرار پشت‌سرهم */
        var bannedSeed = {};
        if (prev >= 0) bannedSeed[prev] = true;
        pos = pickCell(bannedSeed);
        prevWasTarget = false;
      } else {
        var scoredLeft = count - i;
        var collision = n >= 2 && seq[i - n] === prev;
        var wantTarget = !prevWasTarget && placed < wanted && !collision &&
          Math.random() < (wanted - placed) / scoredLeft;
        if (wantTarget) {
          pos = seq[i - n]; /* همسان با خانهٔ n-پشت */
          placed++;
          prevWasTarget = true;
        } else {
          var banned = {};
          if (prev >= 0) banned[prev] = true;        /* بدون تکرار پشت‌سرهم */
          banned[seq[i - n]] = true;                 /* بدون هدف تصادفی */
          pos = pickCell(banned);
          prevWasTarget = false;
        }
      }
      seq[i] = pos;
      prev = pos;
    }
    return seq;
  }

  function pickCell(banned) {
    var options = [];
    for (var c = 0; c < CELLS; c++) {
      if (banned[c] === undefined) options.push(c);
    }
    return options[Math.floor(Math.random() * options.length)];
  }

  /* ---------- وضعیت نشست و بلوک ---------- */

  var session = { best: null, blocks: [] };
  var block = null; /* { n, isPractice, seq, index, scored, correct, hits, misses, falseAlarms } */
  var trial = null; /* { pos, isTarget, allowed, given, timers } */
  var cells = [];

  function clearTimers(list) {
    while (list.length) clearTimeout(list.pop());
  }

  /* ---------- رندر شبکه ---------- */

  function buildGrid() {
    var board = byId('nback-board');
    board.innerHTML = '';
    cells = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.cell = r + '-' + c;
        board.appendChild(cell);
        cells.push(cell);
      }
    }
  }

  function setLit(pos, lit) {
    cells[pos].classList.toggle('lit', lit);
  }

  /* ---------- جریان بلوک و آزمون (پورت جریان پلاگین) ---------- */

  function updateTrialChip() {
    byId('status-trial').textContent =
      'آزمون ' + faNum(block.index + 1) + ' از ' + faNum(block.seq.length);
  }

  function startBlock(opts) {
    var n = opts.n;
    var count = opts.isPractice ? PRACTICE_TRIALS : n + MAIN_SCORED;
    block = {
      n: n,
      isPractice: !!opts.isPractice,
      seq: makeSequence(n, count),
      index: 0,
      scored: 0,
      correct: 0,
      hits: 0,
      misses: 0,
      falseAlarms: 0
    };
    byId('status-level').textContent =
      (opts.isPractice ? 'تمرین — ' : 'سطح — ') + LEVEL_NAME[n];
    byId('panel-intro').hidden = true;
    byId('panel-between').hidden = true;
    byId('panel-summary').hidden = true;
    byId('panel-game').hidden = false;
    runTrial(0);
  }

  function runTrial(i) {
    block.index = i;
    updateTrialChip();

    var pos = block.seq[i];
    var isTarget = i >= block.n && pos === block.seq[i - block.n];

    trial = {
      pos: pos,
      isTarget: isTarget,
      /* در آزمون‌های نهال (پیش از پر شدن پنجرهٔ n) پاسخ بسته است */
      allowed: i >= block.n,
      given: false,
      timers: []
    };

    byId('respond-btn').classList.toggle('dim', !trial.allowed);
    setLit(pos, true);

    /* پورت PHASE 1: پنهان‌سازی محرک پس از stimulus_duration */
    trial.timers.push(setTimeout(function () {
      setLit(pos, false);
    }, STIM_MS));

    /* پورت PHASE 2: پایان آزمون پس از ISI (در نبودِ پاسخ) */
    trial.timers.push(setTimeout(function () {
      endTrial();
    }, STIM_MS + ISI_MS));
  }

  function endTrial() {
    clearTimers(trial.timers);
    setLit(trial.pos, false);

    if (trial.allowed) {
      block.scored++;
      var correct = (trial.isTarget && trial.given) || (!trial.isTarget && !trial.given);
      if (correct) block.correct++;
      if (trial.isTarget && trial.given) block.hits++;
      if (trial.isTarget && !trial.given) block.misses++;
      if (!trial.isTarget && trial.given) block.falseAlarms++;
    }

    var next = block.index + 1;
    if (next < block.seq.length) {
      runTrial(next);
    } else {
      finishBlock();
    }
  }

  /* پورت handleResponse پلاگین: فقط یک پاسخ در هر آزمون؛
     دکمهٔ «همسان بود» تنها روی آزمون هدف درست است. */
  function onResponse() {
    if (!trial || !trial.allowed || trial.given) return;
    trial.given = true;

    if (trial.isTarget) {
      /* بازخورد فقط پالس نرمِ پاسخ درست؛ هیچ پیام شکست وجود ندارد */
      var btn = byId('respond-btn');
      btn.classList.remove('pulse');
      void btn.offsetWidth; /* بازراه‌اندازی انیمیشن پالس */
      btn.classList.add('pulse');
    }
    /* پاسخ ناهمسان: بی‌صدا نادیده گرفته می‌شود */
  }

  /* ---------- پایان بلوک، سازگاری و خلاصه ---------- */

  function blockLine(record) {
    return 'در ' + (record.isPractice ? 'تمرین ' : 'سطح ') + record.label + ': ' +
      faNum(record.correct) + ' از ' + faNum(record.scored) + ' مورد را درست یافتی.';
  }

  function finishBlock() {
    var acc = block.scored > 0 ? block.correct / block.scored : 0;
    var record = {
      n: block.n,
      isPractice: block.isPractice,
      scored: block.scored,
      correct: block.correct,
      label: LEVEL_NAME[block.n]
    };
    session.blocks.push(record);

    if (!block.isPractice) {
      var best = session.best === null ? block.n : Math.max(session.best, block.n);
      session.best = best;
      storeSet('best-level', best);
    }

    byId('panel-game').hidden = true;

    if (block.isPractice) {
      byId('between-title').textContent = 'تمرین تمام شد.';
      byId('between-text').textContent = blockLine(record) +
        ' حالا بازی اصلی را شروع می‌کنیم؛ این‌بار باید دو آزمون پیش‌تر را به یاد داشته باشی.';
      byId('next-btn').dataset.action = 'start-main';
      byId('panel-between').hidden = false;
      return;
    }

    if (acc >= 0.8 && block.n >= 3) {
      showSummary();
      return;
    }

    /* تدرج: ≥۸۰٪ و دست‌کم یک هدف یافته‌شده → سطح بعد؛ <۵۰٪ → برگشت به یک‌پشتی */
    var nextN;
    if (acc >= 0.8 && block.hits >= 1) nextN = Math.min(block.n + 1, 3);
    else if (acc < 0.5) nextN = 1;
    else nextN = block.n;

    var tail;
    if (nextN > block.n) tail = ' سطح بعدی: ' + LEVEL_NAME[nextN] + '.';
    else if (nextN < block.n) tail = ' به سطح ' + LEVEL_NAME[nextN] + ' برمی‌گردیم.';
    else tail = ' باز هم در همین سطح تمرین می‌کنیم.';

    byId('between-title').textContent = 'پایان این بخش.';
    byId('between-text').textContent = blockLine(record) + tail;
    byId('next-btn').dataset.action = String(nextN);
    byId('panel-between').hidden = false;
  }

  function showSummary() {
    var box = byId('summary-lines');
    box.innerHTML = '';
    session.blocks.forEach(function (record) {
      var p = document.createElement('p');
      p.textContent = blockLine(record);
      box.appendChild(p);
    });
    if (session.best !== null) {
      var bestLine = document.createElement('p');
      bestLine.className = 'summary-best';
      bestLine.textContent = 'بالاترین سطح این دستگاه: ' + LEVEL_NAME[session.best] + '.';
      box.appendChild(bestLine);
    }
    byId('panel-game').hidden = true;
    byId('panel-between').hidden = true;
    byId('panel-intro').hidden = true;
    byId('panel-summary').hidden = false;
  }

  /* ---------- راه‌اندازی ---------- */

  function init() {
    var raw = storeGet('best-level');
    session.best = raw === null ? null : Number(raw);
    if (session.best !== null) {
      byId('intro-best').textContent =
        'بالاترین سطح این دستگاه: ' + LEVEL_NAME[session.best] + '.';
      byId('intro-best').hidden = false;
    }

    buildGrid();

    byId('start-practice-btn').addEventListener('click', function () {
      startBlock({ n: 1, isPractice: true });
    });

    byId('next-btn').addEventListener('click', function () {
      var action = byId('next-btn').dataset.action;
      if (action === 'start-main') startBlock({ n: 2, isPractice: false });
      else startBlock({ n: Number(action), isPractice: false });
    });

    byId('respond-btn').addEventListener('click', onResponse);

    byId('finish-btn').addEventListener('click', function () {
      /* پایان زودهنگام برای درمانگر: بلوکِ نیمه‌کاره کنار گذاشته می‌شود */
      if (trial) {
        clearTimers(trial.timers);
        setLit(trial.pos, false);
        trial = null;
      }
      showSummary();
    });

    byId('again-btn').addEventListener('click', function () {
      session.blocks = [];
      byId('panel-summary').hidden = true;
      byId('panel-intro').hidden = false;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

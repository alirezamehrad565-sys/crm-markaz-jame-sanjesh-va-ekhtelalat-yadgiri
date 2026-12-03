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
 * نردبان شش‌سطحی مطابق سند نردبان سختی (نگاشت WOME): بار n یک → دو → سه؛
 *   طول دنباله در هر سطح بلندتر و فاصلهٔ بین‌محرکی (ISI) کوتاه‌تر می‌شود؛
 *   دو سطح آخر (بار سه) پس از تسلط بر سطح چهارم باز می‌شود — سقف باند سنی
 *   ۴ تا ۶ سال (حداکثر بار دو) از همین گذر تدریجی برمی‌آید. مولد دنباله
 *   بدون تغییر مانده است.
 * تفاوت‌ها: بدون jsPsych و وابستگی، بدون بازخورد متنی درست/نادرست
 *   (فقط پالس نرم برای پاسخ درست؛ هیچ پیام شکست)، اعداد فارسی،
 *   کلیدهای پیشونددار spatial-nback-fa-*.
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

  var TARGET_RATE = 0.28; /* نسبت هدف ~۲۸٪ */
  var MIN_TARGETS = 3;    /* کمینهٔ هدف‌های یک بلوک */
  var PASS_ACC = 0.8;     /* آستانهٔ گذر سطح */

  var LEVEL_NAME = { 1: 'یک‌پشتی', 2: 'دوپشتی', 3: 'سه‌پشتی' };

  /*
   * نردبان شش‌سطحی (سند نردبان سختی، نگاشت WOME):
   *   n بار حافظه، trials طول دنباله، stim مدت روشن‌ماندن خانه،
   *   isi فاصلهٔ بین‌محرکی — تراکم ارائه به‌تدریج بالا می‌رود و
   *   هیچ‌کدام نمایش داده نمی‌شود.
   */
  var LEVELS = [
    { n: 1, trials: 12, stim: 500, isi: 2500, title: 'خانهٔ آشنا' },
    { n: 1, trials: 14, stim: 500, isi: 2200, title: 'خانهٔ دوباره' },
    { n: 2, trials: 16, stim: 500, isi: 2000, title: 'دو پشت عقب' },
    { n: 2, trials: 18, stim: 450, isi: 1800, title: 'دو پشت بلند' },
    { n: 3, trials: 20, stim: 450, isi: 1600, title: 'سه پشت عقب' },
    { n: 3, trials: 22, stim: 400, isi: 1400, title: 'سه پشت بلند' }
  ];

  var LEVEL_COUNT = LEVELS.length;
  var PROGRESS_KEY = 'fa-level'; /* با پیشوند NS → spatial-nback-fa-level */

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

  var session = { best: null, blocks: [], lastPassed: false };
  var block = null; /* { level, n, seq, index, scored, correct, hits, misses, falseAlarms, stimMs, isiMs } */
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

  /* ---------- نقشهٔ مراحل (نقطه‌های پیشرفت) ---------- */

  function renderDots() {
    var row = byId('nback-dots');
    var endRow = byId('nback-end-dots');
    var rows = [row, endRow];
    for (var r = 0; r < rows.length; r++) {
      if (!rows[r]) continue;
      rows[r].innerHTML = '';
      for (var i = 0; i < LEVEL_COUNT; i++) {
        var dot = document.createElement('span');
        dot.className = 'map-dot';
        var done = Number(storeGet(PROGRESS_KEY) || 0);
        if (i < done) {
          dot.classList.add('map-dot--done');
        } else if (i === Math.min(done, LEVEL_COUNT - 1)) {
          dot.classList.add('map-dot--cur');
        } else {
          dot.classList.add('map-dot--lock');
        }
        dot.textContent = faNum(i + 1);
        rows[r].appendChild(dot);
      }
    }
    var sr = byId('dots-sr');
    if (sr) {
      var done2 = Number(storeGet(PROGRESS_KEY) || 0);
      sr.textContent = 'مرحلهٔ ' +
        faNum(Math.min(done2, LEVEL_COUNT - 1) + 1) +
        ' از ' + faNum(LEVEL_COUNT);
    }
  }

  /* ---------- جریان بلوک و آزمون (پورت جریان پلاگین) ---------- */

  function updateTrialChip() {
    byId('status-trial').textContent =
      'آزمون ' + faNum(block.index + 1) + ' از ' + faNum(block.seq.length);
  }

  function startLevel(index) {
    var lvl = LEVELS[index];
    block = {
      level: index,
      n: lvl.n,
      seq: makeSequence(lvl.n, lvl.trials),
      index: 0,
      scored: 0,
      correct: 0,
      hits: 0,
      misses: 0,
      falseAlarms: 0,
      stimMs: lvl.stim,
      isiMs: lvl.isi
    };
    byId('status-level').textContent =
      'مرحلهٔ ' + faNum(index + 1) + ' از ' + faNum(LEVEL_COUNT) +
      ' — ' + lvl.title + ' (' + LEVEL_NAME[lvl.n] + ')';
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

    /* پورت PHASE 1: پنهان‌سازی محرک پس از stimulus_duration سطح جاری */
    trial.timers.push(setTimeout(function () {
      setLit(pos, false);
    }, block.stimMs));

    /* پورت PHASE 2: پایان آزمون پس از ISI سطح جاری (در نبودِ پاسخ) */
    trial.timers.push(setTimeout(function () {
      endTrial();
    }, block.stimMs + block.isiMs));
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

  /* ---------- پایان بلوک، گذر نردبان و خلاصه ---------- */

  function blockLine(record) {
    return 'در مرحلهٔ ' + faNum(record.level + 1) + ' (' + LEVEL_NAME[record.n] + '): ' +
      faNum(record.correct) + ' از ' + faNum(record.scored) + ' مورد را درست یافتی.';
  }

  function finishBlock() {
    var acc = block.scored > 0 ? block.correct / block.scored : 0;
    var record = {
      level: block.level,
      n: block.n,
      scored: block.scored,
      correct: block.correct,
      passed: acc >= PASS_ACC && block.hits >= 1
    };
    session.blocks.push(record);
    session.lastPassed = record.passed;

    var done = Number(storeGet(PROGRESS_KEY) || 0);
    var best = session.best === null ? block.n : Math.max(session.best, block.n);
    session.best = best;
    storeSet('best-level', best);
    if (record.passed && block.level + 1 > done) {
      storeSet(PROGRESS_KEY, String(block.level + 1));
    }
    renderDots();

    byId('panel-game').hidden = true;

    if (record.passed && block.level + 1 < LEVEL_COUNT) {
      var nextLvl = LEVELS[block.level + 1];
      byId('between-title').textContent = 'پایان این مرحله.';
      byId('between-text').textContent = blockLine(record) +
        ' مرحلهٔ بعد: ' + nextLvl.title + ' (' + LEVEL_NAME[nextLvl.n] + ').';
      byId('next-btn').dataset.action = String(block.level + 1);
      byId('panel-between').hidden = false;
      return;
    }

    if (record.passed && block.level + 1 === LEVEL_COUNT) {
      showSummary();
      return;
    }

    /* بدون گذر: همان سطح دوباره تمرین می‌شود — بی‌سروصدا و بدون پیام شکست */
    byId('between-title').textContent = 'پایان این بخش.';
    byId('between-text').textContent = blockLine(record) +
      ' باز هم در همین سطح تمرین می‌کنیم.';
    byId('next-btn').dataset.action = String(block.level);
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
      bestLine.textContent = 'بالاترین سطح این نشست: ' + LEVEL_NAME[session.best] + '.';
      box.appendChild(bestLine);
    }
    byId('summary-stars').hidden = !session.lastPassed;
    byId('summary-msg').hidden = !session.lastPassed;
    renderDots();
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
        'بالاترین بار تمرین‌شده در این دستگاه: ' + LEVEL_NAME[session.best] + '.';
      byId('intro-best').hidden = false;
    }

    renderDots();
    buildGrid();

    byId('start-btn').addEventListener('click', function () {
      var done = Number(storeGet(PROGRESS_KEY) || 0);
      startLevel(Math.min(done, LEVEL_COUNT - 1));
    });

    byId('next-btn').addEventListener('click', function () {
      startLevel(Number(byId('next-btn').dataset.action));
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
      renderDots();
      byId('panel-intro').hidden = false;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

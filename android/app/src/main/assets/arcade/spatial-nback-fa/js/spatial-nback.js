(function () {
  'use strict';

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
      return;
    }
  }

  function byId(id) {
    return document.getElementById(id);
  }

  var ROWS = 3;
  var COLS = 3;
  var CELLS = ROWS * COLS;

  var TARGET_RATE = 0.28;
  var MIN_TARGETS = 3;
  var PASS_ACC = 0.8;

  var LEVEL_NAME = { 1: 'یک‌پشتی', 2: 'دوپشتی', 3: 'سه‌پشتی', 4: 'چهارپشتی' };

  var HERO_MIN_AGE = 10;

  var LEVELS = [
    { n: 1, trials: 12, stim: 500, isiMin: 2600, isiMax: 3200, title: 'آلبوم گرم می‌شود' },
    { n: 1, trials: 14, stim: 500, isiMin: 2200, isiMax: 2800, title: 'آلبوم تمرین' },
    { n: 2, trials: 16, stim: 500, isiMin: 2400, isiMax: 3000, title: 'دو قدم عقب‌تر' },
    { n: 2, trials: 18, stim: 500, isiMin: 2200, isiMax: 2800, title: 'آلبوم بزرگ' },
    { n: 2, trials: 20, stim: 450, isiMin: 2000, isiMax: 2600, title: 'دو قدم تندتر' },
    { n: 2, trials: 22, stim: 450, isiMin: 1800, isiMax: 2400, title: 'آلبوم قهرمان‌ها' },
    { n: 3, trials: 18, stim: 450, isiMin: 2000, isiMax: 2600, title: 'سه قدم عقب‌تر' },
    { n: 3, trials: 20, stim: 450, isiMin: 1800, isiMax: 2400, title: 'سه قدم تندتر' },
    { n: 3, trials: 22, stim: 400, isiMin: 1600, isiMax: 2200, title: 'آلبوم اسطوره‌ها' },
    { n: 4, trials: 20, stim: 450, isiMin: 1800, isiMax: 2400, title: 'چهار قدم عقب‌تر', heroMinAge: HERO_MIN_AGE },
    { n: 4, trials: 22, stim: 400, isiMin: 1600, isiMax: 2200, title: 'آلبوم بی‌همتا', heroMinAge: HERO_MIN_AGE }
  ];

  var SOFT_LEVEL = { n: 1, trials: 16, stim: 500, isiMin: 2400, isiMax: 3000, title: 'پله آرام' };

  var CHILD_MAX_AGE = 7;

  var LEVELS_BASE = LEVELS;

  function levelsForAge(age) {
    var filtered = false;
    var base = LEVELS_BASE.filter(function (lv) {
      if (!lv.heroMinAge) return true;
      if (age !== null && age !== undefined && age < lv.heroMinAge) { filtered = true; return false; }
      return true;
    });
    if (!filtered) base = LEVELS_BASE;
    if (age !== null && age !== undefined && age <= CHILD_MAX_AGE) {
      return base.slice(0, 2).concat([SOFT_LEVEL], base.slice(2));
    }
    return base;
  }

  function reportLevelIndex(ladder, index) {
    if (ladder[index] === SOFT_LEVEL) {
      return 2;
    }
    var softPos = ladder.indexOf(SOFT_LEVEL);
    if (softPos !== -1 && index > softPos) {
      return index;
    }
    return index + 1;
  }

  var LEVEL_COUNT = LEVELS.length;
  var PROGRESS_KEY = 'fa-level';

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
          pos = seq[i - n];
          placed++;
          prevWasTarget = true;
        } else {
          var banned = {};
          if (prev >= 0) banned[prev] = true;
          banned[seq[i - n]] = true;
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

  var session = { best: null, blocks: [], lastPassed: false };
  var block = null;
  var trial = null;
  var pulseTimer = null;
  var cells = [];
  var interruptedTrial = null;

  function clearTimers(list) {
    while (list.length) clearTimeout(list.pop());
  }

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

  function renderDots() {
    var rows = [byId('nback-dots'), byId('nback-end-dots')];
    var done = Number(storeGet(PROGRESS_KEY) || 0);
    for (var r = 0; r < rows.length; r++) {
      if (!rows[r]) continue;
      rows[r].innerHTML = '';
      for (var i = 0; i < LEVEL_COUNT; i++) {
        var dot = document.createElement('span');
        dot.className = 'map-dot';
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
      sr.textContent = 'مرحله ' +
        faNum(Math.min(done, LEVEL_COUNT - 1) + 1) +
        ' از ' + faNum(LEVEL_COUNT);
    }
  }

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
      isiMin: lvl.isiMin,
      isiMax: lvl.isiMax
    };
    byId('status-level').textContent =
      'مرحله ' + faNum(index + 1) + ' از ' + faNum(LEVEL_COUNT) +
      ' — ' + lvl.title + ' (' + LEVEL_NAME[lvl.n] + ')';
    byId('panel-intro').hidden = true;
    byId('panel-between').hidden = true;
    byId('panel-summary').hidden = true;
    byId('panel-game').hidden = false;
    interruptedTrial = null;
    runTrial(0);
  }

  function trialIsi() {
    return block.isiMin + Math.random() * (block.isiMax - block.isiMin);
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        if (block && trial && interruptedTrial === null) {
          interruptedTrial = { index: block.index };
          clearTimers(trial.timers);
          setLit(trial.pos, false);
          trial = null;
        }
        return;
      }
      if (block && interruptedTrial !== null && trial === null) {
        var resume = interruptedTrial.index;
        interruptedTrial = null;
        runTrial(resume);
      }
    });
  }

  function runTrial(i) {
    block.index = i;
    updateTrialChip();

    var pos = block.seq[i];
    var isTarget = i >= block.n && pos === block.seq[i - block.n];

    trial = {
      pos: pos,
      isTarget: isTarget,
      allowed: i >= block.n,
      given: false,
      timers: []
    };

    byId('respond-btn').classList.toggle('dim', !trial.allowed);
    setLit(pos, true);

    trial.timers.push(setTimeout(function () {
      setLit(pos, false);
    }, block.stimMs));

    trial.timers.push(setTimeout(function () {
      endTrial();
    }, block.stimMs + trialIsi()));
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

  function onResponse() {
    if (!trial || !trial.allowed || trial.given) return;
    trial.given = true;

    if (trial.isTarget) {
      var btn = byId('respond-btn');
      if (pulseTimer !== null) clearTimeout(pulseTimer);
      btn.classList.remove('pulse');
      void btn.offsetWidth;
      btn.classList.add('pulse');
      pulseTimer = setTimeout(function () {
        btn.classList.remove('pulse');
        pulseTimer = null;
      }, 560);
    }
    var rb = byId('respond-btn');
    if (document.activeElement !== rb && typeof rb.focus === 'function') rb.focus();
  }

  function blockLine(record) {
    return 'در مرحله ' + faNum(record.level + 1) + ' (' + LEVEL_NAME[record.n] + '): ' +
      faNum(record.correct) + ' از ' + faNum(record.scored) + ' مورد را درست یافتی.';
  }

  function finishBlock() {
    var acc = block.scored > 0 ? block.correct / block.scored : 0;
    var record = {
      level: block.level,
      n: block.n,
      scored: block.scored,
      correct: block.correct,
      hits: block.hits,
      misses: block.misses,
      falseAlarms: block.falseAlarms,
      acc: acc,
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
      byId('between-title').textContent = 'این مرحله تمام شد؛ خیلی خوب پیش رفتی.';
      byId('between-text').textContent = blockLine(record) +
        ' مرحله بعد: ' + nextLvl.title + ' (' + LEVEL_NAME[nextLvl.n] + ').';
      byId('next-btn').dataset.action = String(block.level + 1);
      byId('panel-between').hidden = false;
      return;
    }

    if (record.passed && block.level + 1 === LEVEL_COUNT) {
      showSummary();
      return;
    }

    byId('between-title').textContent = 'این بخش هم تمام شد؛ آفرین به حافظه‌ات.';
    byId('between-text').textContent = blockLine(record) +
      ' باز هم در همین مرحله تمرین می‌کنیم.';
    byId('next-btn').dataset.action = String(block.level);
    byId('panel-between').hidden = false;
  }

  function showSummary() {
    var lastBlock = session.blocks.length ?
      session.blocks[session.blocks.length - 1] : null;
    if (lastBlock) {
      window.ArcadeBridge && window.ArcadeBridge.report(SpatialNbackCore.buildPayload({
        levelIndex: reportLevelIndex(LEVELS, lastBlock.level),
        n: lastBlock.n,
        scored: lastBlock.scored,
        correct: lastBlock.correct,
        hits: lastBlock.hits,
        misses: lastBlock.misses,
        falseAlarms: lastBlock.falseAlarms,
        acc: lastBlock.acc,
        passed: session.lastPassed,
        ageYears: CHILD_AGE
      }));
    }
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
      bestLine.textContent = 'بالاترین بار این نشست: ' + LEVEL_NAME[session.best] + '.';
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
      window.ArcadeBridge && window.ArcadeBridge.begin();
      var done = Number(storeGet(PROGRESS_KEY) || 0);
      startLevel(Math.min(done, LEVEL_COUNT - 1));
    });

    byId('next-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      startLevel(Number(byId('next-btn').dataset.action));
    });

    byId('respond-btn').addEventListener('click', onResponse);

    byId('finish-btn').addEventListener('click', function () {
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

  function buildPayload(input) {
    var data = input || {};
    return {
      schema_version: 1,
      game_slug: 'spatial-nback-fa',
      level_index: data.levelIndex,
      end_state: 'completed',
      score_raw: data.correct,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : data.ageYears,
      metrics: {
        nb_n_level: data.n,
        nb_scored: data.scored,
        nb_correct: data.correct,
        nb_hits: data.hits,
        nb_misses: data.misses,
        nb_false_alarms: data.falseAlarms,
        nb_accuracy: data.acc,
        passed: data.passed ? 1 : 0
      }
    };
  }

  var SpatialNbackCore = {
    LEVELS: LEVELS,
    SOFT_LEVEL: SOFT_LEVEL,
    levelsForAge: levelsForAge,
    reportLevelIndex: reportLevelIndex,
    buildPayload: buildPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SpatialNbackCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var AGE_KEY = 'spatial-nback-fa-age';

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
      var q = new URLSearchParams(window.location.search).get('age');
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

  LEVELS = levelsForAge(CHILD_AGE);
  LEVEL_COUNT = LEVELS.length;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

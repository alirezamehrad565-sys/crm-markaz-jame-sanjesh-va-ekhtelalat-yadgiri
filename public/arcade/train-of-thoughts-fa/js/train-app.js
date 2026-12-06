(function () {
  'use strict';

  /* لایهٔ نمایش «قطار افکار» — SVG و DOM خالص، بدون وابستگی
     منطق بازی از TrainCore (پورت وفادار Train of Thoughts) می‌آید؛ اینجا فقط صحنه،
     زنجیرهٔ تولید قطار و جابه‌جایی نشانگرهاست. ریتم خودپایه: پس از هر دور، دیدن خلاصهٔ
     دور و زدن «دور بعد» با کودک است — هیچ شمارندهٔ فشار، هیچ تایمر شمارش معکوس و
     هیچ نمرهٔ درصدی روی چهرهٔ کودک نیست. متن‌ها آرام و کوتاه‌اند و «دور بعد» فارغ از
     نتیجه دیده می‌شود. */

  var C = window.TrainCore;

  function byId(id) {
    return document.getElementById(id);
  }

  var NS_SVG = 'http://www.w3.org/2000/svg';

  var NS = 'train-of-thoughts-fa-';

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

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(NS_SVG, tag);
    for (var key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key)) {
        el.setAttribute(key, attrs[key]);
      }
    }
    return el;
  }

  var state = {
    phase: 'intro',
    session: null,
    round: null,
    tickTimer: null,
    spawnTimer: null,
    pulseTimers: [],
    trainEls: {}
  };

  function clearTimers() {
    if (state.tickTimer !== null) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
    if (state.spawnTimer !== null) {
      clearTimeout(state.spawnTimer);
      state.spawnTimer = null;
    }
    while (state.pulseTimers.length > 0) {
      clearTimeout(state.pulseTimers.pop());
    }
  }

  function setPhase(phase) {
    state.phase = phase;
    byId('tr-root').setAttribute('data-phase', phase);
  }

  function showPanel(name) {
    byId('panel-intro').hidden = name !== 'intro';
    byId('panel-game').hidden = name !== 'game';
    byId('panel-summary').hidden = name !== 'summary';
  }

  /* ---------- ساخت صحنهٔ SVG ---------- */

  function railExit(g) {
    if (g.dir === 1) {
      return { x: g.x, y: g.y + g.len };
    }
    if (g.dir === 2) {
      return { x: g.x, y: g.y - g.len };
    }
    return { x: g.x + g.len, y: g.y };
  }

  function buildScene() {
    var L = C.LAYOUT;
    var board = byId('tr-board');
    board.setAttribute('viewBox', '0 0 ' + L.width + ' ' + L.height);
    board.innerHTML = '';
    state.trainEls = {};

    board.appendChild(svgEl('rect', {
      x: 24, y: 24, width: L.width - 48, height: L.height - 48, rx: 16,
      'class': 'tr-frame'
    }));

    /* بستر و خط ریل — از هندسهٔ ثابت هسته */
    var i;
    var g;
    var exit;
    for (i = 0; i < L.rails.length; i++) {
      g = L.rails[i];
      exit = railExit(g);
      board.appendChild(svgEl('line', {
        x1: g.x, y1: g.y, x2: exit.x, y2: exit.y, 'class': 'tr-bed'
      }));
    }
    for (i = 0; i < L.rails.length; i++) {
      g = L.rails[i];
      exit = railExit(g);
      board.appendChild(svgEl('line', {
        x1: g.x, y1: g.y, x2: exit.x, y2: exit.y, 'class': 'tr-line'
      }));
    }

    /* انبار تولد قطارها */
    board.appendChild(svgEl('rect', {
      x: L.depot.x - 17, y: L.depot.y - 17, width: 34, height: 34, rx: 9,
      'class': 'tr-depot'
    }));
    board.appendChild(svgEl('rect', {
      x: L.depot.x - 7, y: L.depot.y - 25, width: 14, height: 9, rx: 3,
      'class': 'tr-depot-gate'
    }));

    /* ایستگاه‌ها — تنها kindهای قابل‌تحویل؛ هر کدام هم‌رنگ قطار خودش */
    var st;
    for (i = 0; i < L.stations.length; i++) {
      st = L.stations[i];
      if (!st.drawn) {
        continue;
      }
      var sg = svgEl('g', { 'class': 'tr-station tr-st-k' + st.kind });
      sg.appendChild(svgEl('rect', {
        x: st.x + 12, y: st.y - 24, width: 64, height: 48, rx: 10,
        'class': 'tr-station-box'
      }));
      sg.appendChild(svgEl('rect', {
        x: st.x + 12, y: st.y - 24, width: 64, height: 14, rx: 7,
        'class': 'tr-station-roof'
      }));
      var label = svgEl('text', {
        x: st.x + 44, y: st.y + 9, 'text-anchor': 'middle',
        'font-size': 22, 'class': 'tr-station-num'
      });
      label.textContent = faNum(st.kind);
      sg.appendChild(label);
      board.appendChild(sg);
    }

    /* کلیدها — گرهٔ لمس بزرگ، پیکان چرخان بر اساس state، کم‌رنگ هنگام قفل */
    var sw;
    for (i = 0; i < L.switches.length; i++) {
      sw = L.switches[i];
      var wg = svgEl('g', {
        'class': 'tr-switch-g',
        'data-index': i,
        'data-state': String(state.round.switches[i].state),
        transform: 'translate(' + sw.x + ' ' + sw.y + ')',
        role: 'button',
        'aria-label': 'کلید راه‌آهن شمارهٔ ' + faNum(i + 1)
      });
      wg.appendChild(svgEl('circle', { r: 56, 'class': 'tr-sw-hit' }));
      wg.appendChild(svgEl('circle', { r: 16, 'class': 'tr-sw-base' }));
      wg.appendChild(svgEl('polygon', { points: '13,0 -8,9 -8,-9', 'class': 'tr-arrow' }));
      board.appendChild(wg);
    }

    board.appendChild(svgEl('g', { id: 'tr-train-layer' }));
  }

  /* ---------- قطارها ---------- */

  function addTrainEl(train) {
    var layer = byId('tr-train-layer');
    var g = svgEl('g', { 'class': 'tr-train tk-' + train.kind });
    var rect = svgEl('rect', { x: -6, y: -11, width: 12, height: 22, rx: 5 });
    g.appendChild(rect);
    layer.appendChild(g);
    state.trainEls[train.id] = g;
    placeTrain(train, g);
  }

  function placeTrain(train, g) {
    var pos = C.trainPosition(train);
    g.setAttribute('transform', 'translate(' + pos.x + ' ' + pos.y + ')');
    var rect = g.firstChild;
    if (pos.dir === 0) {
      rect.setAttribute('x', -11);
      rect.setAttribute('y', -6);
      rect.setAttribute('width', 22);
      rect.setAttribute('height', 12);
    } else {
      rect.setAttribute('x', -6);
      rect.setAttribute('y', -11);
      rect.setAttribute('width', 12);
      rect.setAttribute('height', 22);
    }
  }

  function pulseAt(x, y, good) {
    var board = byId('tr-board');
    var ring = svgEl('circle', {
      cx: x, cy: y, r: 26,
      'class': 'tr-pulse ' + (good ? 'is-good' : 'is-bad')
    });
    board.appendChild(ring);
    var timer = setTimeout(function () {
      if (ring.parentNode) {
        ring.parentNode.removeChild(ring);
      }
      state.pulseTimers = state.pulseTimers.filter(function (t) {
        return t !== timer;
      });
    }, 950);
    state.pulseTimers.push(timer);
  }

  function renderFrame() {
    var round = state.round;
    if (!round) {
      return;
    }
    var i;
    var train;
    for (i = 0; i < round.trains.length; i++) {
      train = round.trains[i];
      var el = state.trainEls[train.id];
      if (!el) {
        continue;
      }
      if (train.state === 'done') {
        if (!el.dataset.done) {
          el.dataset.done = '1';
          var legs = train.legs;
          var end = legs[legs.length - 1];
          pulseAt(end.x1, end.y1, train.correct === true);
          if (el.parentNode) {
            el.parentNode.removeChild(el);
          }
        }
        continue;
      }
      placeTrain(train, el);
    }
    syncSwitches();
    byId('status-score').textContent = 'امتیاز ' + faNum(C.sessionTotals(state.session).score);
    byId('early-finish-btn').hidden =
      !(state.session.rounds.length > 0 || round.resolved > 0);
    if (C.isRoundOver(round)) {
      finishRound();
    }
  }

  function syncSwitches() {
    var groups = byId('tr-board').querySelectorAll('.tr-switch-g');
    for (var i = 0; i < groups.length; i++) {
      var sw = state.round.switches[i];
      groups[i].setAttribute('data-state', String(sw.state));
      if (sw.locked) {
        groups[i].classList.add('is-locked');
      } else {
        groups[i].classList.remove('is-locked');
      }
    }
  }

  /* ---------- زنجیرهٔ تولید و تیک ---------- */

  function spawnNext() {
    var round = state.round;
    if (!round || round.spawned >= round.trainsTotal) {
      return;
    }
    var kind = round.kindQueue.shift();
    var train = C.spawnTrain(round, kind);
    addTrainEl(train);
    if (round.spawned < round.trainsTotal) {
      state.spawnTimer = setTimeout(spawnNext, round.spawnIntervalMs);
    }
  }

  function startTick() {
    state.tickTimer = setInterval(function () {
      if (!state.round) {
        return;
      }
      C.tick(state.round);
      renderFrame();
    }, C.CLINICAL_CONFIG.TICK_MS);
  }

  function roundOverMessage(round) {
    if (round.wrong === 0) {
      return 'همهٔ قطارهای این دور به ایستگاه خودشان رسیدند؛ آفرین.';
    }
    return 'در این دور ' + faNum(round.correct) + ' قطار درست رسید و ' +
      faNum(round.wrong) + ' قطار به ایستگاه دیگری رفت؛ اشکالی ندارد.';
  }

  function finishRound() {
    clearTimers();
    setPhase('round-end');
    byId('status-memo').textContent = roundOverMessage(state.round);
    byId('next-btn').hidden = false;
    byId('next-btn').textContent = 'دور بعد';
    byId('early-finish-btn').hidden = false;
  }

  function startRound(round) {
    clearTimers();
    state.round = round;
    setPhase('play');
    buildScene();
    showPanel('game');
    byId('next-btn').hidden = true;
    byId('early-finish-btn').hidden = true;
    byId('status-round').textContent =
      'دور ' + faNum(round.index) + ' از ' + faNum(C.CLINICAL_CONFIG.SESSION_ROUNDS);
    byId('status-score').textContent = 'امتیاز ' + faNum(C.sessionTotals(state.session).score);
    byId('status-memo').textContent = 'روی کلیدهای راه‌آهن بزن تا مسیر قطار عوض شود.';

    spawnNext();
    startTick();
  }

  /* ---------- گذار دورها و خلاصهٔ نشست ---------- */

  function advance() {
    if (state.phase !== 'round-end') {
      return;
    }
    var next = C.advanceRound(state.session);
    if (next) {
      startRound(next);
    } else {
      showSummary();
    }
  }

  function playedRounds() {
    var extra = state.session.currentRound !== null && state.session.currentRound.resolved > 0 ? 1 : 0;
    return state.session.rounds.length + extra;
  }

  function showSummary() {
    clearTimers();
    setPhase('summary');
    showPanel('summary');

    var totals = C.sessionTotals(state.session);
    var report = C.buildPayload({
      correct: totals.correct,
      wrong: totals.wrong,
      score: totals.score,
      levelIndex: Math.max(1, playedRounds()),
      ageYears: CHILD_AGE
    });
    window.ArcadeBridge && window.ArcadeBridge.report(report);

    var best = Number(storeGet('best-score') || 0);
    if (totals.score > best) {
      storeSet('best-score', String(totals.score));
      byId('summary-best').textContent = 'رکورد این دستگاه تازه شد.';
    } else {
      byId('summary-best').textContent = best > 0 ? 'رکورد این دستگاه: ' + faNum(best) + '.' : '';
    }

    var box = byId('summary-lines');
    box.innerHTML = '';
    var lines = [
      'در ' + faNum(Math.max(1, playedRounds())) + ' دور، ' + faNum(totals.correct) + ' قطار درست به ایستگاه رسید.',
      'امتیاز این دست: ' + faNum(totals.score) + '.'
    ];
    lines.forEach(function (line) {
      var p = document.createElement('p');
      p.textContent = line;
      box.appendChild(p);
    });
    byId('summary-msg').textContent = 'تمام شد؛ کاری که کردی خوب بود.';
  }

  function backToIntro() {
    clearTimers();
    state.session = null;
    state.round = null;
    setPhase('intro');
    showPanel('intro');
    renderBest();
  }

  function renderBest() {
    var best = Number(storeGet('best-score') || 0);
    var el = byId('intro-best');
    if (best > 0) {
      el.textContent = 'رکورد این دستگاه: ' + faNum(best) + '.';
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  /* ---------- سن کودک — همان الگوی pinball-app ---------- */

  var AGE_KEY = 'train-of-thoughts-fa-age';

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

  /* ---------- راه‌اندازی ---------- */

  function init() {
    renderBest();

    byId('start-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      state.session = C.createSession({ seed: C.newSeed() });
      startRound(C.beginRound(state.session));
    });

    byId('next-btn').addEventListener('click', advance);

    byId('again-btn').addEventListener('click', backToIntro);

    byId('early-finish-btn').addEventListener('click', function () {
      var allowed = state.session && (state.session.rounds.length > 0 ||
        (state.round && state.round.resolved > 0));
      if (allowed) {
        showSummary();
      }
    });

    byId('tr-board').addEventListener('pointerdown', function (event) {
      if (state.phase !== 'play' || !state.round) {
        return;
      }
      var target = event.target.closest('.tr-switch-g');
      if (!target) {
        return;
      }
      C.toggleSwitch(state.round, Number(target.getAttribute('data-index')));
      syncSwitches();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

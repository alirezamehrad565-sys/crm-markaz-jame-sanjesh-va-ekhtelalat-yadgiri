(function () {
  'use strict';

  /* لایهٔ نمایش «قطار افکار: مسیرگردان» — SVG و DOM خالص، بدون وابستگی
     جریان بازی عین منبع است: منو (دشواری و طرح قطار) → جریان پیوستهٔ ۵۰ قطار →
     پایان طبیعی و ثبت نتیجه از پل استاندارد. هیچ شمارندهٔ فشار و هیچ تایمر شمارش
     معکوس نیست؛ کلیدها همیشه در دست کودک‌اند (جز وقتی قطار روی کلید است — عین منبع).
     صدا عین منبع با سنتز WebAudio (بوق قطار در آغاز، صد سکه برای رسیدن درست،
     بوق خطا) — صفر بایت از سرور؛ کلید قطع صدا روی نوار وضعیت. */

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

  /* ---------- صدا — سنتز WebAudio عین حال‌وهوای منبع، بدون فایل ---------- */

  var audioCtx = null;

  function soundEnabled() {
    return state.soundOn;
  }

  function ensureAudio() {
    if (!soundEnabled() || audioCtx) {
      return;
    }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      try {
        audioCtx = new Ctx();
      } catch (e) {
        audioCtx = null;
      }
    }
  }

  function tone(freq, at, dur, type, gain) {
    if (!audioCtx) {
      return;
    }
    try {
      var osc = audioCtx.createOscillator();
      var vol = audioCtx.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      vol.gain.setValueAtTime(0.0001, audioCtx.currentTime + at);
      vol.gain.exponentialRampToValueAtTime(gain || 0.14, audioCtx.currentTime + at + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur);
      osc.connect(vol);
      vol.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + at);
      osc.stop(audioCtx.currentTime + at + dur + 0.05);
    } catch (e) {
      /* صدا هرگز بازی را نمی‌شکند */
    }
  }

  function soundHorn() {
    /* عین trainHorn آغاز بازی در منبع */
    tone(196, 0, 0.42, 'sawtooth', 0.1);
    tone(147, 0.16, 0.5, 'sawtooth', 0.1);
  }

  function soundCoin() {
    /* عین scoreSound رسیدن درست */
    tone(988, 0, 0.09, 'square', 0.12);
    tone(1319, 0.09, 0.22, 'square', 0.12);
  }

  function soundBuzzer() {
    /* عین buzzerSound رسیدن نادرست */
    tone(110, 0, 0.34, 'square', 0.12);
  }

  var state = {
    phase: 'intro',
    session: null,
    tickTimer: null,
    pulseTimers: [],
    trainEls: {},
    difficulty: 1,
    character: 1,
    soundOn: true
  };

  function clearTimers() {
    if (state.tickTimer !== null) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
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

    /* ایستگاه‌ها — هر هفت ایستگاه عین منبع؛ هر کدام هم‌رنگ قطار خودش */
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
        'data-state': String(state.session.switches[i].state),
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
    var g = svgEl('g', { 'class': 'tr-train ch-' + state.character + ' tk-' + train.kind });
    g.appendChild(svgEl('rect', { x: -6, y: -11, width: 12, height: 22, rx: 5, 'class': 'tr-body' }));
    g.appendChild(svgEl('rect', { x: -6, y: -2, width: 12, height: 4, rx: 2, 'class': 'tr-band' }));
    layer.appendChild(g);
    state.trainEls[train.id] = g;
    placeTrain(train, g);
  }

  function placeTrain(train, g) {
    var pos = C.trainPosition(train);
    g.setAttribute('transform', 'translate(' + pos.x + ' ' + pos.y + ')');
    var body = g.firstChild;
    var band = body.nextSibling;
    if (pos.dir === 0) {
      body.setAttribute('x', -11);
      body.setAttribute('y', -6);
      body.setAttribute('width', 22);
      body.setAttribute('height', 12);
      band.setAttribute('x', -11);
      band.setAttribute('y', -2);
      band.setAttribute('width', 22);
      band.setAttribute('height', 4);
    } else {
      body.setAttribute('x', -6);
      body.setAttribute('y', -11);
      body.setAttribute('width', 12);
      body.setAttribute('height', 22);
      band.setAttribute('x', -6);
      band.setAttribute('y', -2);
      band.setAttribute('width', 12);
      band.setAttribute('height', 4);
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
    var session = state.session;
    if (!session) {
      return;
    }
    var i;
    var train;
    /* قطارهای تازه‌زادهٔ جریان — نشانگرشان همین‌جا ساخته می‌شود */
    for (i = 0; i < session.trains.length; i++) {
      if (!state.trainEls[session.trains[i].id]) {
        addTrainEl(session.trains[i]);
      }
    }
    for (i = 0; i < session.trains.length; i++) {
      train = session.trains[i];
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
          if (train.correct === true) {
            soundCoin();
          } else {
            soundBuzzer();
          }
          if (el.parentNode) {
            el.parentNode.removeChild(el);
          }
        }
        continue;
      }
      placeTrain(train, el);
    }
    syncSwitches();
    byId('status-score').textContent = 'امتیاز ' + faNum(C.sessionTotals(session).score);
    byId('early-finish-btn').hidden = session.resolved === 0;
    if (C.isSessionOver(session)) {
      finishGame();
    }
  }

  function syncSwitches() {
    var groups = byId('tr-board').querySelectorAll('.tr-switch-g');
    for (var i = 0; i < groups.length; i++) {
      var sw = state.session.switches[i];
      groups[i].setAttribute('data-state', String(sw.state));
      if (sw.locked) {
        groups[i].classList.add('is-locked');
      } else {
        groups[i].classList.remove('is-locked');
      }
    }
  }

  /* ---------- تیک بازی — جریان پیوستهٔ عین منبع ---------- */

  function startTick() {
    state.tickTimer = setInterval(function () {
      if (!state.session) {
        return;
      }
      C.tick(state.session);
      renderFrame();
    }, state.session.tickMs);
  }

  function startGame() {
    clearTimers();
    ensureAudio();
    soundHorn();
    state.session = C.createSession({
      seed: C.newSeed(),
      difficulty: state.difficulty
    });
    setPhase('play');
    buildScene();
    showPanel('game');
    byId('early-finish-btn').hidden = true;
    byId('status-score').textContent = 'امتیاز ' + faNum(0);
    byId('status-memo').textContent =
      'روی کلیدهای راه‌آهن بزن تا مسیر قطار عوض شود و هر قطار به ایستگاه هم‌رنگ خودش برسد.';
    startTick();
  }

  /* ---------- پایان طبیعی و خلاصهٔ نشست ---------- */

  function showSummary() {
    clearTimers();
    setPhase('summary');
    showPanel('summary');

    var totals = C.sessionTotals(state.session);
    var report = C.buildPayload({
      correct: totals.correct,
      wrong: totals.wrong,
      score: totals.score,
      levelIndex: state.session.difficulty,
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
      state.session.done
        ? 'هر ' + faNum(totals.trains) + ' قطارِ جریان امروز به مقصد رسید.'
        : faNum(totals.trains) + ' قطار تا این‌جا به مقصد رسید.',
      faNum(totals.correct) + ' قطار درست به ایستگاه خودش رسید و ' +
        faNum(totals.wrong) + ' قطار به ایستگاه دیگری رفت؛ اشکالی ندارد.',
      'امتیاز این دست: ' + faNum(totals.score) + '.'
    ];
    lines.forEach(function (line) {
      var p = document.createElement('p');
      p.textContent = line;
      box.appendChild(p);
    });
    byId('summary-msg').textContent = state.session.done
      ? 'تمام شد؛ کاری که کردی خوب بود.'
      : 'این دست نیمه‌کاره بسته شد؛ هر وقت خواستی دوباره شروع کن.';
  }

  function finishGame() {
    clearTimers();
    setPhase('summary');
    showSummary();
  }

  function backToIntro() {
    clearTimers();
    state.session = null;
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

  /* ---------- منو: دشواری و طرح قطار — عین منوهای منبع ---------- */

  var DIFF_LABELS = { 1: 'آسان', 2: 'متوسط', 3: 'سخت' };
  var CHAR_LABELS = { 1: 'قطار زغالی', 2: 'قطار مسافری' };

  function refreshMenu() {
    var diffBox = byId('tr-diff-group');
    var i;
    for (i = 0; i < diffBox.children.length; i++) {
      var btn = diffBox.children[i];
      var value = Number(btn.getAttribute('data-value'));
      if (value === state.difficulty) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
      }
    }
    var charBox = byId('tr-char-group');
    for (i = 0; i < charBox.children.length; i++) {
      var cbtn = charBox.children[i];
      var cvalue = Number(cbtn.getAttribute('data-value'));
      if (cvalue === state.character) {
        cbtn.classList.add('is-active');
        cbtn.setAttribute('aria-pressed', 'true');
      } else {
        cbtn.classList.remove('is-active');
        cbtn.setAttribute('aria-pressed', 'false');
      }
    }
  }

  function renderMenu() {
    var diffBox = byId('tr-diff-group');
    diffBox.innerHTML = '';
    [1, 2, 3].forEach(function (d) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tr-menu-btn';
      btn.setAttribute('data-value', String(d));
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = DIFF_LABELS[d];
      btn.addEventListener('click', function () {
        state.difficulty = d;
        refreshMenu();
      });
      diffBox.appendChild(btn);
    });
    var charBox = byId('tr-char-group');
    charBox.innerHTML = '';
    [1, 2].forEach(function (ch) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tr-menu-btn';
      btn.setAttribute('data-value', String(ch));
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = CHAR_LABELS[ch];
      btn.addEventListener('click', function () {
        state.character = ch;
        storeSet('character', String(ch));
        refreshMenu();
      });
      charBox.appendChild(btn);
    });
    var storedChar = Number(storeGet('character') || 1);
    if (storedChar === 1 || storedChar === 2) {
      state.character = storedChar;
    }
    refreshMenu();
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
    renderMenu();

    byId('start-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      startGame();
    });

    byId('again-btn').addEventListener('click', backToIntro);

    byId('sound-btn').addEventListener('click', function () {
      state.soundOn = !state.soundOn;
      byId('sound-btn').textContent = state.soundOn ? 'صدا: روشن' : 'صدا: خاموش';
      byId('sound-btn').setAttribute('aria-pressed', state.soundOn ? 'true' : 'false');
    });

    byId('early-finish-btn').addEventListener('click', function () {
      if (state.session && state.session.resolved > 0) {
        showSummary();
      }
    });

    byId('tr-board').addEventListener('pointerdown', function (event) {
      if (state.phase !== 'play' || !state.session) {
        return;
      }
      var target = event.target.closest('.tr-switch-g');
      if (!target) {
        return;
      }
      C.toggleSwitch(state.session, Number(target.getAttribute('data-index')));
      syncSwitches();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

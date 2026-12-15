(function () {
  'use strict';

  /* لایه نمایش «قطار افکار: مسیرگردان» — موج ۱.۲۷.۱۶۷ — ریمک پوسته (دستور کارفرما):
     پوسته عکاسی موج ۱۵۵ کامل کنار گذاشته شد و پوسته تخت برداری خودِ مرکز نشست؛
     هیچ تصویری از سرور خوانده نمی‌شود و همه نقشه با SVG درون‌خطی ساخته می‌شود.
     جریان بازی عین منبع است: منو (دشواری و طرح قطار) → جریان پیوسته ۵۰ قطار →
     پایان طبیعی و ثبت نتیجه از پل استاندارد. هسته خالص (js/train-core.js) شامل
     نمودار ریل/کلید، زمان‌بندی و buildPayload یک بایت تغییر نکرده است.
     «روون‌تر شدن مکانیک‌ها» فقط همین‌جاست:
       - نشانه‌گیری لمس به نزدیک‌ترین کلید (هدف لمس بزرگ‌تر از هر اسپرایت پیشین،
         بدون خطای کلیدهای مجاور چون همیشه نزدیک‌ترین گره برنده است)؛
       - حرکت نرم قطار: جابه‌جایی با گذار خطی هم‌مدت تیک و چرخش پیچ با گذار کوتاه؛
       - بازخورد فوری: پاپ ملایم گره کلید پس از لمس، صدای تیک ظریف، برافروختن
         بام و حلقه ایستگاه هنگام رسیدن درست؛
       - گذارهای آرام بین پرده‌ها و مکث محترمانه تیک هنگام پنهان‌شدن برگه
         (بدون هیچ ریست ناگهانی و بدون تغییر هیچ قاعده‌ای).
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

  function soundClick() {
    /* تیک ظریف ثبت لمس موفق کلید — بازخورد فوری، آرام و کوتاه */
    tone(740, 0, 0.05, 'triangle', 0.05);
  }

  var state = {
    phase: 'intro',
    session: null,
    tickTimer: null,
    rafId: null,
    lastTickAt: 0,
    startedAtMs: 0,
    pulseTimers: [],
    trainEls: {},
    difficulty: 1,
    character: 1,
    soundOn: true
  };

  /* موج بازخورد خانم زمان‌زایی — «تایم کلی بازی باید کوتاه تر باشه… تایم بازی نباید بی‌نهایت باشد»:
     نشست حداکثر پنج دقیقه — با رسین به سقف، خلاصهٔ همان امتیاز تاکنون نشان داده می‌شود. */
  var MAX_SESSION_MS = 300000;

  function clearTimers() {
    stopTick();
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

  /* ---------- پرده حالت عمودی و قفل افقی ----------

     پرده چرخش فقط در حالت عمودی و تا بی‌اعتبارشدن این نشست دیده می‌شود؛
     پس‌زمینه‌اش به لمس عبوری است (pointer-events: none) و فقط دکمه
     «ادامه در حالت عمودی» رویداد می‌گیرد — بازی زیر پرده هم قابل بازی است
     و اثبات‌های رؤیت‌پذیری DOM بازی زیر هیچ شرایطی نمی‌شکنند.
     بی‌اعتبارکردن در storage نشست (sessionStorage) نگه داشته می‌شود. */

  var ROTATE_DISMISS_KEY = 'rotate-overlay-dismissed';

  function readRotateDismissed() {
    try {
      return window.sessionStorage.getItem(NS + ROTATE_DISMISS_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function dismissRotateOverlay() {
    try {
      window.sessionStorage.setItem(NS + ROTATE_DISMISS_KEY, '1');
    } catch (e) {
      /* نگه‌داری وضعیت بی‌اعتباری اختیاری است؛ پرده در همین نشست پنهان می‌ماند */
      state.rotateDismissed = true;
    }
    var overlay = byId('tr-rotate-overlay');
    if (overlay) {
      overlay.hidden = true;
    }
  }

  function isPortraitNow() {
    try {
      if (window.matchMedia) {
        return window.matchMedia('(orientation: portrait)').matches;
      }
    } catch (e) {
      /* افتادن به سنجه ابعاد پنجره */
    }
    return window.innerHeight > window.innerWidth;
  }

  function refreshRotateOverlay() {
    var overlay = byId('tr-rotate-overlay');
    if (!overlay) {
      return;
    }
    var dismissed = readRotateDismissed() || state.rotateDismissed === true;
    overlay.hidden = !(isPortraitNow() && !dismissed);
  }

  function watchOrientation() {
    refreshRotateOverlay();
    var dismiss = byId('tr-rotate-dismiss');
    if (dismiss) {
      dismiss.addEventListener('click', dismissRotateOverlay);
    }
    window.addEventListener('resize', refreshRotateOverlay);
    window.addEventListener('orientationchange', refreshRotateOverlay);
    try {
      var mq = window.matchMedia('(orientation: portrait)');
      if (mq && typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', refreshRotateOverlay);
      } else if (mq && typeof mq.addListener === 'function') {
        mq.addListener(refreshRotateOverlay);
      }
    } catch (e) {
      /* شنودگر رسانه اختیاری است */
    }
  }

  /* قفل افقی روی لمس «شروع» — فقط با ژست کاربر، گذری و بی‌خطر:
     تمام‌صفحه و سپس قفل چرخش landscape؛ هر دو وعده با catch بسته می‌شوند
     تا هیچ خطای مدیریت‌نشده‌ای حتی در مرورگرهای بدون پشتیبانی رخ ندهد. */
  function requestLandscapeLock() {
    try {
      var el = document.documentElement;
      if (typeof el.requestFullscreen !== 'function') {
        return;
      }
      var full = el.requestFullscreen({ navigationUI: 'hide' });
      if (full && typeof full.then === 'function') {
        full.then(function () {
          try {
            var so = window.screen && window.screen.orientation;
            if (so && typeof so.lock === 'function') {
              var locked = so.lock('landscape');
              if (locked && typeof locked.catch === 'function') {
                locked.catch(function () {
                  /* قفل چرخش پشتیبانی نمی‌شود؛ بازی در همان جهت ادامه می‌یابد */
                });
              }
            }
          } catch (e2) {
            /* قفل چرخش اختیاری است */
          }
        }).catch(function () {
          /* تمام‌صفحه رد شد؛ بازی در همان حالت ادامه می‌یابد */
        });
      }
    } catch (e) {
      /* تمام‌صفحه اختیاری است */
    }
  }

  /* ---------- ساخت صحنه SVG — هنر برداری خودِ بازی ---------- */

  function railExit(g) {
    if (g.dir === 1) {
      return { x: g.x, y: g.y + g.len };
    }
    if (g.dir === 2) {
      return { x: g.x, y: g.y - g.len };
    }
    return { x: g.x + g.len, y: g.y };
  }

  function appendRail(board, g) {
    var exit = railExit(g);
    var path = 'M ' + g.x + ' ' + g.y + ' L ' + exit.x + ' ' + exit.y;
    board.appendChild(svgEl('path', { d: path, 'class': 'tr-rail-bed' }));
    board.appendChild(svgEl('path', { d: path, 'class': 'tr-rail-ties' }));
    board.appendChild(svgEl('path', { d: path, 'class': 'tr-rail-line' }));
  }

  function appendStation(board, st) {
    var sg = svgEl('g', { 'class': 'tr-station tr-st-k' + st.kind });
    /* سکو و حلقه رنگی kind — دیدن رنگ مقصد از دور */
    sg.appendChild(svgEl('rect', {
      x: st.x - 58, y: st.y - 2, width: 116, height: 14, rx: 7,
      'class': 'tr-platform'
    }));
    sg.appendChild(svgEl('ellipse', {
      cx: st.x, cy: st.y + 5, rx: 44, ry: 10,
      'class': 'tr-ring'
    }));
    /* خانه خطی با بام هم‌رنگ kind */
    sg.appendChild(svgEl('rect', {
      x: st.x - 44, y: st.y - 44, width: 88, height: 44, rx: 9,
      'class': 'tr-house'
    }));
    sg.appendChild(svgEl('rect', {
      x: st.x - 52, y: st.y - 62, width: 104, height: 24, rx: 11,
      'class': 'tr-roof'
    }));
    sg.appendChild(svgEl('rect', {
      x: st.x - 9, y: st.y - 22, width: 18, height: 22, rx: 3,
      'class': 'tr-door'
    }));
    sg.appendChild(svgEl('rect', {
      x: st.x - 32, y: st.y - 34, width: 14, height: 12, rx: 3,
      'class': 'tr-window'
    }));
    sg.appendChild(svgEl('rect', {
      x: st.x + 18, y: st.y - 34, width: 14, height: 12, rx: 3,
      'class': 'tr-window'
    }));
    /* نشان شماره ایستگاه — دایره هم‌رنگ بام با رقم سفید و هاله جوهر؛
       روی بام سوار است تا با گره کرم کلیدهای راه‌آهن اشتباه نشود */
    sg.appendChild(svgEl('circle', {
      cx: st.x, cy: st.y - 50, r: 15,
      'class': 'tr-badge'
    }));
    var label = svgEl('text', {
      x: st.x, y: st.y - 44,
      'class': 'tr-num'
    });
    label.textContent = faNum(st.kind);
    sg.appendChild(label);
    board.appendChild(sg);
  }

  function appendSwitch(board, sw, index, switchState) {
    var wg = svgEl('g', {
      'class': 'tr-switch-g',
      'data-index': index,
      'data-state': String(switchState),
      transform: 'translate(' + sw.x + ' ' + sw.y + ')',
      role: 'button',
      tabindex: '0',
      'aria-label': 'کلید راه‌آهن شماره ' + faNum(index + 1)
    });
    /* حلقه کانون صفحه‌کلید — فقط روی focus-visible پیدا می‌شود */
    wg.appendChild(svgEl('circle', { r: 34, 'class': 'tr-focus' }));
    /* دایره لمس نامرئی بزرگ؛ نگاشت نهایی لمس به نزدیک‌ترین کلید انجام می‌شود */
    wg.appendChild(svgEl('circle', { r: 66, 'class': 'tr-sw-hit' }));
    wg.appendChild(svgEl('circle', { r: 26, 'class': 'tr-node' }));
    wg.appendChild(svgEl('polygon', { points: '19.5,0 -12,13.5 -12,-13.5', 'class': 'tr-arrow' }));
    wg.appendChild(svgEl('circle', { r: 4, 'class': 'tr-node-hub' }));
    board.appendChild(wg);
  }

  function appendDepot(board) {
    var d = C.LAYOUT.depot;
    /* تپه انبار پس از لایه قطار ترسیم می‌شود تا قطارها از زیر طاق بیرون بیایند */
    board.appendChild(svgEl('path', {
      d: 'M ' + (d.x - 56) + ' ' + (d.y + 12) +
        ' L ' + (d.x - 56) + ' ' + (d.y - 20) +
        ' Q ' + (d.x - 56) + ' ' + (d.y - 56) + ' ' + d.x + ' ' + (d.y - 56) +
        ' Q ' + (d.x + 56) + ' ' + (d.y - 56) + ' ' + (d.x + 56) + ' ' + (d.y - 20) +
        ' L ' + (d.x + 56) + ' ' + (d.y + 12) + ' Z',
      'class': 'tr-depot-mound'
    }));
    board.appendChild(svgEl('path', {
      d: 'M ' + (d.x - 22) + ' ' + (d.y + 12) +
        ' L ' + (d.x - 22) + ' ' + (d.y - 14) +
        ' Q ' + (d.x - 22) + ' ' + (d.y - 34) + ' ' + d.x + ' ' + (d.y - 34) +
        ' Q ' + (d.x + 22) + ' ' + (d.y - 34) + ' ' + (d.x + 22) + ' ' + (d.y - 14) +
        ' L ' + (d.x + 22) + ' ' + (d.y + 12) + ' Z',
      'class': 'tr-depot-arch'
    }));
    /* پرچم کوچک انبار */
    board.appendChild(svgEl('line', {
      x1: d.x, y1: d.y - 56, x2: d.x, y2: d.y - 70,
      'class': 'tr-depot-pole'
    }));
    board.appendChild(svgEl('polygon', {
      points: d.x + ',' + (d.y - 70) + ' ' + (d.x + 18) + ',' + (d.y - 65) + ' ' + d.x + ',' + (d.y - 60),
      'class': 'tr-depot-flag'
    }));
  }

  function buildScene() {
    var L = C.LAYOUT;
    var board = byId('tr-board');
    board.setAttribute('viewBox', '0 0 ' + L.width + ' ' + L.height);
    board.innerHTML = '';
    state.trainEls = {};

    /* بستر کرم نقشه از CSS می‌آید؛ این‌جا نوار خاک پای نقشه و خط افق */
    board.appendChild(svgEl('rect', {
      x: 0, y: 470, width: L.width, height: L.height - 470,
      'class': 'tr-ground-band'
    }));
    board.appendChild(svgEl('line', {
      x1: 0, y1: 470, x2: L.width, y2: 470,
      'class': 'tr-ground-line'
    }));

    var i;
    for (i = 0; i < L.rails.length; i++) {
      appendRail(board, L.rails[i]);
    }

    for (i = 0; i < L.stations.length; i++) {
      if (!L.stations[i].drawn) {
        continue;
      }
      appendStation(board, L.stations[i]);
    }

    for (i = 0; i < L.switches.length; i++) {
      appendSwitch(board, L.switches[i], i, state.session.switches[i].state);
    }

    board.appendChild(svgEl('g', { id: 'tr-train-layer' }));

    appendDepot(board);

    /* مدت گذار حرکت قطار = مدت تیک نشست؛ حرکت پیوسته و بی‌شکست می‌شود */
    board.style.setProperty('--tr-tick', state.session.tickMs + 'ms');
  }

  /* ---------- قطارها — بدنه برداری هم‌رنگ مقصد ---------- */

  function appendWheel(g, cx, cy) {
    g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 4.5, 'class': 'tr-wheel' }));
    g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 1.6, 'class': 'tr-wheel-hub' }));
  }

  /* دو طرح قطارِ منو — هر دو هم‌رنگ kind می‌شوند (kind همان ایستگاه هم‌شماره است).
     بدنه رو به راست ترسیم می‌شود و چرخش جهت‌ها با گرداندن همین بدنه انجام می‌گیرد:
     پایین ۹۰ درجه، بالا ۲۷۰ درجه؛ بدون هیچ جابه‌جایی تصویر و بدون لرزش اسپرایت. */
  function buildTrainShape(g, ch) {
    if (ch === 2) {
      /* قطار مسافری — دمِ گردِ امروزی */
      g.appendChild(svgEl('path', {
        d: 'M -21 -9 L 6 -9 Q 25 -9 25 0 Q 25 9 6 9 L -21 9 Q -25 9 -25 5 L -25 -5 Q -25 -9 -21 -9 Z',
        'class': 'tr-body'
      }));
      g.appendChild(svgEl('rect', { x: -14, y: -5, width: 16, height: 6, rx: 2, 'class': 'tr-cabin' }));
      appendWheel(g, -14, 11);
      appendWheel(g, 10, 11);
      return;
    }
    /* قطار زغالی — بخاری و کابین کلاسیک */
    g.appendChild(svgEl('rect', { x: -22, y: -10, width: 30, height: 18, rx: 6, 'class': 'tr-body' }));
    g.appendChild(svgEl('rect', { x: 8, y: -13, width: 15, height: 21, rx: 4, 'class': 'tr-body' }));
    g.appendChild(svgEl('rect', { x: -17, y: -17, width: 9, height: 9, rx: 2, 'class': 'tr-stack' }));
    g.appendChild(svgEl('rect', { x: 11, y: -9, width: 9, height: 7, rx: 2, 'class': 'tr-cabin' }));
    appendWheel(g, -13, 11);
    appendWheel(g, 0, 11);
    appendWheel(g, 15, 11);
  }

  function addTrainEl(train) {
    var layer = byId('tr-train-layer');
    var g = svgEl('g', { 'class': 'tr-train ch-' + state.character + ' tk-' + train.kind });
    var rot = svgEl('g', { 'class': 'tr-train-rot' });
    buildTrainShape(rot, state.character);
    g.appendChild(rot);
    layer.appendChild(g);
    state.trainEls[train.id] = g;
    /* نخستین جای‌گذاری بدون گذار تا قطار از انبار نپرد؛ گذار از قاب بعدی فعال می‌شود */
    g.style.transition = 'none';
    placeTrain(train, g);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        g.style.transition = '';
      });
    });
  }

  function placeTrain(train, g, frac) {
    var pos = C.trainPosition(train, typeof frac === 'number' ? frac : 0);
    g.style.transform = 'translate(' + pos.x + 'px, ' + pos.y + 'px)';
    var rot = pos.dir === 1 ? 90 : (pos.dir === 2 ? -90 : 0);
    var inner = g.firstChild;
    var next = 'rotate(' + rot + 'deg)';
    if (inner.style.transform !== next) {
      inner.style.transform = next;
    }
  }

  function pulseAt(x, y, good) {
    var board = byId('tr-board');
    var ring = svgEl('circle', {
      cx: x, cy: y, r: 34,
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

  function flashStation(train) {
    if (train.correct !== true) {
      return;
    }
    var st = byId('tr-board').querySelector('.tr-st-k' + train.kind);
    if (!st) {
      return;
    }
    st.classList.add('is-hit');
    var timer = setTimeout(function () {
      st.classList.remove('is-hit');
      state.pulseTimers = state.pulseTimers.filter(function (t) {
        return t !== timer;
      });
    }, 700);
    state.pulseTimers.push(timer);
  }

  function renderFrame() {
    var session = state.session;
    if (!session) {
      return;
    }
    if (state.startedAtMs > 0 && performance.now() - state.startedAtMs >= MAX_SESSION_MS) {
      session.done = true;
      finishGame();
      return;
    }
    var i;
    var train;
    /* قطارهای تازه‌زاده جریان — نشانگرشان همین‌جا ساخته می‌شود */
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
          flashStation(train);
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
      placeTrain(train, el, smoothFrac(session));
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

  /* ---------- لمس کلیدها — نگاشت به نزدیک‌ترین گره ----------
     هدف لمس هر کلید دایره ۸۰ واحدی پیرامون آن است (در تخته ۳۶۰px حدود ۴۶px
     قطر — بالاتر از آستانه دست کودک)؛ هم‌پوشانی دایره کلیدهای مجاور مشکلی
     نمی‌سازد چون همیشه نزدیک‌ترین گره به نقطه لمس برنده است. */

  var SWITCH_REACH = 80;

  function nearestSwitchIndex(px, py) {
    var L = C.LAYOUT;
    var best = -1;
    var bestD = SWITCH_REACH * SWITCH_REACH;
    for (var i = 0; i < L.switches.length; i++) {
      var dx = L.switches[i].x - px;
      var dy = L.switches[i].y - py;
      var d = dx * dx + dy * dy;
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function tapFeedback(index) {
    var g = byId('tr-board').querySelector('.tr-switch-g[data-index="' + index + '"]');
    if (!g) {
      return;
    }
    g.classList.add('is-tapped');
    var timer = setTimeout(function () {
      g.classList.remove('is-tapped');
      state.pulseTimers = state.pulseTimers.filter(function (t) {
        return t !== timer;
      });
    }, 240);
    state.pulseTimers.push(timer);
  }

  function tapSwitchAt(event) {
    var board = byId('tr-board');
    var rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    var L = C.LAYOUT;
    var px = (event.clientX - rect.left) * (L.width / rect.width);
    var py = (event.clientY - rect.top) * (L.height / rect.height);
    var index = nearestSwitchIndex(px, py);
    if (index < 0) {
      return;
    }
    if (C.toggleSwitch(state.session, index)) {
      syncSwitches();
      soundClick();
      tapFeedback(index);
    }
  }

  /* ---------- تیک بازی — جریان پیوسته عین منبع ---------- */

  /* موج بازخورد خانم زمان‌زایی — «قطار روون حرکت نمیکند»: رندر بین‌تیکی با rAF؛
     موقعیت قطار در بازهٔ دو تیک به‌طور پیوسته درون‌یابی می‌شود (هر فریم، نه هر تیک). */
  function smoothFrac(session) {
    if (!state.lastTickAt || !session || !session.tickMs || session.tickMs <= 0) { return 0; }
    return Math.max(0, Math.min(1, (performance.now() - state.lastTickAt) / session.tickMs));
  }

  function scheduleSmooth() {
    if (state.rafId !== null) { return; }
    state.rafId = requestAnimationFrame(function () {
      state.rafId = null;
      var session = state.session;
      if (!session || state.phase !== 'play') { return; }
      var frac = smoothFrac(session);
      for (var i = 0; i < session.trains.length; i++) {
        var train = session.trains[i];
        var el = state.trainEls[train.id];
        if (el && train.state === 'run') { placeTrain(train, el, frac); }
      }
      scheduleSmooth();
    });
  }

  function stopTick() {
    if (state.tickTimer !== null) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function startTick() {
    stopTick();
    state.lastTickAt = performance.now();
    state.startedAtMs = state.startedAtMs || performance.now();
    scheduleSmooth();
    state.tickTimer = setInterval(function () {
      if (!state.session) {
        return;
      }
      C.tick(state.session);
      state.lastTickAt = performance.now();
      renderFrame();
    }, state.session.tickMs);
  }

  /* مکث محترمانه هنگام پنهان‌شدن برگه — تقویم تیکِ هسته بر شمار تیک است،
     پس ادامه بازی دقیقاً از همان‌جا بی‌پرش پی گرفته می‌شود (بدون ریست). */
  function watchVisibility() {
    document.addEventListener('visibilitychange', function () {
      if (!state.session || state.phase !== 'play' || C.isSessionOver(state.session)) {
        return;
      }
      if (document.hidden) {
        stopTick();
      } else {
        startTick();
      }
    });
  }

  function startGame() {
    clearTimers();
    ensureAudio();
    soundHorn();
    state.session = C.createSession({
      seed: C.newSeed(),
      difficulty: state.difficulty
    });
    state.startedAtMs = 0; /* در startTick مهر می‌خورد */
    setPhase('play');
    buildScene();
    showPanel('game');
    byId('early-finish-btn').hidden = true;
    byId('status-score').textContent = 'امتیاز ' + faNum(0);
    byId('status-memo').textContent =
      'روی کلیدهای راه‌آهن بزن تا مسیر قطار عوض شود و هر قطار به ایستگاه هم‌رنگ خودش برسد.';
    startTick();
  }

  /* ---------- پایان طبیعی و خلاصه نشست ---------- */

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

  var DIFF_LABELS = { 1: 'آسان', 2: 'متوسط', 3: 'سخت', 4: 'خیلی سخت', 5: 'قهرمان' };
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
    [1, 2, 3, 4, 5].forEach(function (d) {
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

  /* موج ۱.۲۸.۱۸ — آغاز سنی: دشواریِ پیش‌گزینشِ منو از سن پروفایل می‌آید (۱ تا ۳)؛
     انتخاب آزاد کودک روی همهٔ پنج دشواری باز می‌ماند */
  state.difficulty = C.startDifficultyOf(CHILD_AGE);

  /* ---------- راه‌اندازی ---------- */

  function init() {
    renderBest();
    renderMenu();
    watchOrientation();
    watchVisibility();

    byId('start-btn').addEventListener('click', function () {
      requestLandscapeLock();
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
      tapSwitchAt(event);
    });

    /* صفحه‌کلید — کلیدهای راه‌آهن با Enter یا Space هم گردانده می‌شوند */
    byId('tr-board').addEventListener('keydown', function (event) {
      if (state.phase !== 'play' || !state.session) {
        return;
      }
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') {
        return;
      }
      var target = event.target.closest('.tr-switch-g');
      if (!target) {
        return;
      }
      event.preventDefault();
      var index = Number(target.getAttribute('data-index'));
      if (C.toggleSwitch(state.session, index)) {
        syncSwitches();
        soundClick();
        tapFeedback(index);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

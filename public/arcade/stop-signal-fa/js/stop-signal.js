/*
 * بازی «ترمز» (stop-signal-fa) — آزمون بازداری پاسخ برای کودکان
 *
 * مبنا (پورت ساختاری، نه کپی عیناً):
 *   @jspsych-contrib/plugin-stop-signal  نسخهٔ 0.1.0  — لایسنس MIT
 *   https://github.com/jspsych/jspsych-contrib/tree/main/packages/plugin-stop-signal
 *   سازندگان: Becca Bogstad و Josh de Leeuw — سورس مبنا: src/index.ts
 *   متن لایسنس: LICENSE.txt کنار همین پرونده؛ شرح پورت: docs/provenance/stop-signal-fa-source.md
 *
 * پارادایم علمی: Stop-Signal Task (Logan & Cowan, 1994).
 * پله‌بندی SSD: استاندارد ۱بالا/۱پایین — موفقیت ایست ‎+۵۰‎ms، شکست ‎−۵۰‎ms، بازهٔ ۵۰ تا ۵۰۰ms.
 * برآورد SSRT: روش یکپارچه‌سازی ساده — median(RT گوی درست) − mean(SSD).
 */
(function () {
  'use strict';

  /* ---------- ثابت‌های آزمون ---------- */
  var PRACTICE_TRIALS = 8;      // تمرین بدون ناگو
  var BLOCK_COUNT = 3;          // بلوک‌های اصلی
  var TRIALS_PER_BLOCK = 24;    // آزمون در هر بلوک
  var STOPS_PER_BLOCK = 6;      // ناگو در هر بلوک = ۲۵٪
  var STOP_MIN_GAP = 3;         // دست‌کم ۳ آزمون گو بین دو ناگو
  var SSD_START_MS = 250;
  var SSD_STEP_MS = 50;
  var SSD_MIN_MS = 50;
  var SSD_MAX_MS = 500;
  var RESPONSE_WINDOW_MS = 1000; // معادل trial_duration در پلاگین مبنا
  var ITI_MIN_MS = 400;
  var ITI_MAX_MS = 900;
  var POST_RESPONSE_MS = 250;   // سکوت کوتاه پس از لمس (انحراف آگاهانه از مبنا)

  var STORAGE_PREFIX = 'stop-signal-fa-';

  /* ---------- عناصر صفحه ---------- */
  var road = document.getElementById('road');
  var carWrap = document.getElementById('carWrap');
  var stopSignalEl = document.getElementById('stopSignal');
  var statusLine = document.getElementById('statusLine');
  var panel = document.getElementById('panel');
  var panelBody = document.getElementById('panelBody');
  var panelAction = document.getElementById('panelAction');
  var btnLeft = document.getElementById('btnLeft');
  var btnRight = document.getElementById('btnRight');

  if (!road || !carWrap || !stopSignalEl || !statusLine || !panel || !panelBody || !panelAction || !btnLeft || !btnRight) {
    return;
  }

  /* ---------- ابزار ---------- */
  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function faNum(value) {
    return String(value).replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; });
  }

  function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function mean(values) {
    if (!values.length) { return null; }
    var sum = 0;
    for (var i = 0; i < values.length; i += 1) { sum += values[i]; }
    return sum / values.length;
  }

  function median(values) {
    if (!values.length) { return null; }
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) { return sorted[mid]; }
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  /* ---------- زمان‌سنج‌های قابل پاک‌سازی (معادل clearAllTimeouts مبنا) ---------- */
  var timers = [];

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function clearLater() {
    for (var i = 0; i < timers.length; i += 1) { window.clearTimeout(timers[i]); }
    timers = [];
  }

  /* ---------- وضعیت نشست ---------- */
  var session = null;

  function newSession() {
    return {
      phase: 'practice',  // practice | block | break | end
      isPractice: true,
      blockIndex: 0,      // ۰ = تمرین
      trialIndex: 0,
      plan: [],           // true = آزمون ناگو
      ssd: SSD_START_MS,
      active: false,
      isStop: false,
      direction: null,    // left | right
      stimTime: null,
      dirRun: 0,
      lastDir: null,
      goRts: [],          // RT پاسخ‌های درست گو در بلوک‌های اصلی (تمرین جدا)
      wrongGo: 0,         // شمارش بی‌صدای جهت غلط
      noResponseGo: 0,
      ssdUsed: [],        // SSD اثرگذار در هر آزمون ناگو
      stopSuccess: 0,
      stopFail: 0
    };
  }

  /* ---------- ذخیرهٔ محلی با پیشوند اختصاصی ---------- */
  function loadStore(key) {
    try {
      var raw = window.localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function saveStore(key, value) {
    try {
      window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      /* در حالت ناشناس یا پر بودن سهمیه: بی‌صدا */
    }
  }

  function saveResult(medianGo, meanSsd, ssrt) {
    var record = {
      medianGoRt: medianGo === null ? null : Math.round(medianGo),
      meanSsd: meanSsd === null ? null : Math.round(meanSsd),
      ssrt: ssrt
    };
    saveStore('last', record);
    var best = loadStore('best');
    if (record.ssrt !== null && (best === null || typeof best.ssrt !== 'number' || record.ssrt < best.ssrt)) {
      saveStore('best', record); // «بهترین» فقط خودِ همین دستگاه
    }
  }

  /* ---------- نمایش ---------- */
  function setCarDirection(direction) {
    carWrap.classList.toggle('car--left', direction === 'left');
    carWrap.classList.toggle('car--right', direction === 'right');
  }

  function showCar(visible) { carWrap.hidden = !visible; }

  function showStopSignal(visible) { stopSignalEl.hidden = !visible; }

  function pulse() {
    road.classList.remove('road--pulse');
    void road.offsetWidth; // وادارکردن به شروع تازهٔ انیمیشن
    road.classList.add('road--pulse');
  }

  function setStatus(text) { statusLine.textContent = text; }

  /* ---------- پنل خنثی (شروع / استراحت / پایان) ---------- */
  var panelActionHandler = null;

  function showPanel(lines, actionLabel, handler) {
    panel.hidden = false;
    while (panelBody.firstChild) { panelBody.removeChild(panelBody.firstChild); }
    var items = Array.isArray(lines) ? lines : [lines];
    for (var i = 0; i < items.length; i += 1) {
      var p = document.createElement('p');
      p.textContent = items[i];
      if (i === 0) { p.className = 'panel-lead'; }
      panelBody.appendChild(p);
    }
    panelAction.textContent = actionLabel;
    panelActionHandler = handler;
  }

  function hidePanel() {
    panel.hidden = true;
    panelActionHandler = null;
  }

  /* ---------- برنامهٔ آزمون‌ها ---------- */
  function buildBlockPlan(trialCount, stopCount, minGap) {
    var positions = [];
    var guard = 0;
    while (positions.length < stopCount && guard < 500) {
      guard += 1;
      var candidate = randomInt(0, trialCount - 1);
      var ok = true;
      for (var i = 0; i < positions.length; i += 1) {
        if (Math.abs(positions[i] - candidate) < minGap) { ok = false; break; }
      }
      if (ok) { positions.push(candidate); }
    }
    if (positions.length < stopCount) {
      /* جایگزین قطعی: پخش یکنواخت ناگوها */
      positions = [];
      for (var j = 0; j < stopCount; j += 1) {
        positions.push(Math.floor(((j + 0.5) / stopCount) * trialCount));
      }
    }
    var flags = [];
    for (var t = 0; t < trialCount; t += 1) { flags.push(positions.indexOf(t) !== -1); }
    return flags;
  }

  function pickDirection() {
    /* حداکثر دو تکرار پیوسته از یک جهت، برای جلوگیری از رخوت */
    var direction = Math.random() < 0.5 ? 'left' : 'right';
    if (direction === session.lastDir && session.dirRun >= 2) {
      direction = direction === 'left' ? 'right' : 'left';
    }
    session.dirRun = direction === session.lastDir ? session.dirRun + 1 : 1;
    session.lastDir = direction;
    return direction;
  }

  /* ---------- جریان نشست ---------- */
  function startSession() {
    session = newSession();
    runPractice();
  }

  function runPractice() {
    session.phase = 'practice';
    session.isPractice = true;
    session.blockIndex = 0;
    session.trialIndex = 0;
    session.plan = buildBlockPlan(PRACTICE_TRIALS, 0, STOP_MIN_GAP);
    setStatus('تمرین');
    hidePanel();
    later(nextTrial, 600);
  }

  function startBlock(index) {
    session.phase = 'block';
    session.isPractice = false;
    session.blockIndex = index;
    session.trialIndex = 0;
    session.plan = buildBlockPlan(TRIALS_PER_BLOCK, STOPS_PER_BLOCK, STOP_MIN_GAP);
    setStatus('بخش ' + faNum(index) + ' از ' + faNum(BLOCK_COUNT));
    hidePanel();
    later(nextTrial, 600);
  }

  function nextTrial() {
    if (session.trialIndex >= session.plan.length) {
      finishSection();
      return;
    }
    var isStop = session.plan[session.trialIndex];
    later(function () { runTrial(isStop); }, randomInt(ITI_MIN_MS, ITI_MAX_MS));
  }

  function runTrial(isStop) {
    session.active = true;
    session.isStop = isStop;
    session.direction = pickDirection();
    setCarDirection(session.direction);
    showCar(true);
    /* زمان صفرِ آزمون = لحظهٔ نمایش محرک (الگوی startTime پلاگین مبنا) */
    session.stimTime = performance.now();

    if (isStop) {
      later(function () {
        if (!session.active) { return; }
        showStopSignal(true); /* نشان ایست پس از SSD، معادل قاب دوم پلاگین مبنا */
      }, session.ssd);
    }

    later(endTrialByWindow, RESPONSE_WINDOW_MS);
  }

  function adjustSsd(success) {
    /* پله‌بندی ۱بالا/۱پایین: موفقیت ‎+۵۰‎، شکست ‎−۵۰‎، محدود به ۵۰ تا ۵۰۰ */
    session.ssd = success
      ? Math.min(session.ssd + SSD_STEP_MS, SSD_MAX_MS)
      : Math.max(session.ssd - SSD_STEP_MS, SSD_MIN_MS);
  }

  function endTrialAfterResponse(choice) {
    session.active = false;
    clearLater();

    if (session.isStop) {
      /* هر لمس در آزمون ناگو = شکست ایست؛ بی‌صدا */
      session.stopFail += 1;
      session.ssdUsed.push(session.ssd);
      adjustSsd(false);
    } else if (choice === session.direction) {
      if (!session.isPractice) { session.goRts.push(Math.round(performance.now() - session.stimTime)); }
      pulse(); /* بازخورد نرم موفقیت */
    } else {
      session.wrongGo += 1; /* جهت غلط: بدون هیچ پیام و بازخورد */
    }

    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, POST_RESPONSE_MS);
  }

  function endTrialByWindow() {
    if (!session.active) { return; }
    session.active = false;
    clearLater();

    if (session.isStop) {
      /* بدون لمس تا پایان پنجره = موفقیت ایست */
      session.stopSuccess += 1;
      session.ssdUsed.push(session.ssd);
      adjustSsd(true);
      pulse(); /* پالس نرم موفقیت */
    } else {
      session.noResponseGo += 1; /* بی‌پاسخی در گو: بی‌صدا */
    }

    showCar(false);
    showStopSignal(false);
    session.trialIndex += 1;
    later(nextTrial, randomInt(ITI_MIN_MS, ITI_MAX_MS));
  }

  /* ---------- پایان بخش‌ها ---------- */
  function finishSection() {
    showCar(false);
    showStopSignal(false);
    setStatus('');

    if (session.phase === 'practice') {
      showPanel([
        'تمرین تمام شد. حالا بازی اصلی شروع می‌شود: گاهی کمی بعد از ماشین، دایرهٔ آبی «س» روشن می‌شود؛ آن لحظه دستت را نگه دار و هیچ دکمه‌ای را لمس نکن.',
        'هر وقت آماده بودی، «ادامه» را لمس کن.'
      ], 'ادامه', function () { startBlock(1); });
      return;
    }

    if (session.blockIndex < BLOCK_COUNT) {
      showPanel([
        'بخش ' + faNum(session.blockIndex) + ' از ' + faNum(BLOCK_COUNT) + ' تمام شد. کمی استراحت کن.',
        'هر وقت آماده بودی، «ادامه» را لمس کن.'
      ], 'ادامه', function () { startBlock(session.blockIndex + 1); });
      return;
    }

    finishSession();
  }

  function finishSession() {
    session.phase = 'end';

    /* روش یکپارچه‌سازی سادهٔ SSRT: median(RT گوی درست) − mean(SSD)
       (در لبهٔ لگاریتمی می‌تواند کوچک‌تر از صفر شود؛ برای نمایش، کف صفر) */
    var medianGo = median(session.goRts);
    var meanSsd = mean(session.ssdUsed);
    var ssrt = (medianGo !== null && meanSsd !== null)
      ? Math.max(0, Math.round(medianGo - meanSsd))
      : null;

    saveResult(medianGo, meanSsd, ssrt);
    var best = loadStore('best');

    var lines = ['توانستی در بعضی لحظه‌ها توقف کنی.'];
    if (medianGo !== null) {
      lines.push('سرعت لمس تو (میانه): ' + faNum(Math.round(medianGo)) + ' میلی‌ثانیه');
    }
    if (meanSsd !== null) {
      lines.push('نقطهٔ ایست شخصی تو: ' + faNum(Math.round(meanSsd)) + ' میلی‌ثانیه');
    }
    if (ssrt !== null) {
      lines.push('برآورد زمان توقف تو: ' + faNum(ssrt) + ' میلی‌ثانیه');
    }
    if (best !== null && typeof best.ssrt === 'number') {
      lines.push('بهترین برآورد توقف تو در این دستگاه: ' + faNum(Math.round(best.ssrt)) + ' میلی‌ثانیه');
    }
    lines.push('هر وقت دوست داشتی، دوباره بازی کن.');

    showPanel(lines, 'دوباره', startSession);
  }

  /* ---------- رویدادها ---------- */
  function bindChoice(button, choice) {
    button.addEventListener('pointerdown', function (event) {
      event.preventDefault(); /* بدون تأخیر کلیک و بدون زوم دوتایی */
      if (!session || !session.active) { return; }
      endTrialAfterResponse(choice);
    });
  }

  bindChoice(btnLeft, 'left');
  bindChoice(btnRight, 'right');

  panelAction.addEventListener('click', function () {
    if (typeof panelActionHandler === 'function') { panelActionHandler(); }
  });

  /* منوی لمس طولانی روی تبلت بی‌اثر شود */
  document.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  /* ---------- شروع ---------- */
  showCar(false);
  showStopSignal(false);
  setStatus('');
  showPanel([
    'ماشین به یکی از دو طرف نگاه می‌کند. سریع دکمهٔ همان طرف را لمس کن: اگر به چپ نگاه می‌کند «چپ»، اگر به راست نگاه می‌کند «راست».',
    'گاهی کمی بعد از ماشین، دایرهٔ آبی «س» روشن می‌شود. در آن لحظه دستت را نگه دار و هیچ دکمه‌ای را لمس نکن.',
    'اول با ' + faNum(PRACTICE_TRIALS) + ' تمرین گرم می‌شویم؛ بعد ' + faNum(BLOCK_COUNT) + ' بخش بازی.'
  ], 'شروع', startSession);
}());

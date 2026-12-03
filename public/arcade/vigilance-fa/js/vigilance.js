/*
  نگهبان توجه (vigilance-fa) — سطح صفر خط تولید «کپی-اول»
  پورت مفهومی پارادایم SART (Sustained Attention to Response Task؛ Robertson et al., 1997).
  معادل کاربردی ماژول‌های SUSA (توجه پایدار) و VIG2 (هوشیاری پایدار) دستهٔ توجه RehaCom.
  کد اصلی برای این مرکز نوشته شده است؛ هیچ کدی از مخزن یا پکیج بیرونی منتقل نشده.
  قواعد لحن کودک: بی‌صدا، بدون تایمر مرئی، بدون پیام شکست، بدون ایموجی، اعداد فارسی.
*/
(function () {
  'use strict';

  var CFG = {
    STIM_MS: 250,        // مدت دیدن هر رقم (استاندارد SART)
    ISI_WARM: 1150,      // فاصلهٔ خالی در گرمایش → SOA = ۱۴۰۰
    ISI_MAIN: 900,       // فاصلهٔ خالی در دورهای اصلی → SOA = ۱۱۵۰
    WARM_N: 20,          // آزمون‌های دور گرمایش
    MAIN_N: 40,          // آزمون‌های هر دور اصلی
    MAIN_BLOCKS: 2,      // تعداد دورهای اصلی
    NO_GO: 3,            // رقم بازدارنده (ستارهٔ خواب‌آلود)
    READY_MS: 700,       // سکوت کوتاه پیش از آزمون نخست هر دور
    PULSE_MS: 240,       // طول پالس بازخورد ضربهٔ درست
    LS_KEY: 'vigilance-fa-last-summary'
  };

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return FA[+d]; });
  }

  function $(id) { return document.getElementById(id); }

  var el = {
    intro: $('vg-intro'),
    start: $('vg-start'),
    last: $('vg-last'),
    game: $('vg-game'),
    round: $('vg-round'),
    stage: $('vg-stage'),
    card: $('vg-card'),
    brk: $('vg-break'),
    brkTitle: $('vg-break-title'),
    brkText: $('vg-break-text'),
    resume: $('vg-resume'),
    end: $('vg-end'),
    endPct: $('vg-end-pct'),
    endMean: $('vg-end-mean'),
    endVar: $('vg-end-var'),
    again: $('vg-again')
  };

  var phase = 'intro';            // intro | play | break | end
  var blocks = [];                // توالی ارقام سه دور
  var blockIdx = 0;               // ۰ گرمایش، ۱ و ۲ دورهای اصلی
  var idx = 0;                    // آزمون جاری در دور
  var trial = null;               // { digit, responded, stimOnset }
  var timers = [];
  var stats = freshStats();

  function freshStats() {
    return {
      warm: { hit: 0, commission: 0, omission: 0 },
      main: { hit: 0, commission: 0, omission: 0 },
      rts: []                    // فقط دورهای اصلی
    };
  }

  /* ── ساخت توالی ارقام ───────────────────────────────────────
     فراوانی متعادل نزدیک به طراحی استاندارد SART: در دور گرمایش هر رقم دو بار
     و دو رقم پاسخ سه بار؛ در هر دور اصلی رقم ۳ دقیقاً ۴ بار از ۴۰ و چهار رقم
     پاسخ پنج بار (نسبت هدف ۹۰٪ نزدیک به ۸۹٪ استاندارد). قیدها: بدون تکرار
     پشت‌سرهم (تا ضربهٔ دوم کودک بی‌اثر نشود) و رقم ۳ در آزمون نخست نیست. */
  function shuffleInPlace(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
  }

  function okOrder(a) {
    if (!a.length || a[0] === CFG.NO_GO) return false;
    for (var i = 1; i < a.length; i++) {
      if (a[i] === a[i - 1]) return false;
    }
    return true;
  }

  function expandCounts(counts) {
    var out = [];
    for (var d = 1; d <= 9; d++) {
      for (var k = 0; k < counts[d]; k++) out.push(d);
    }
    return out;
  }

  /* جایگشت تصادفی بُرخورده؛ پس از ۳۰۰ تلاش، چیدمان حریصانهٔ تضمین‌شده */
  function greedyArrange(counts) {
    var remaining = {};
    var total = 0;
    for (var d = 1; d <= 9; d++) { remaining[d] = counts[d]; total += counts[d]; }
    var out = [];
    var last = 0;
    for (var i = 0; i < total; i++) {
      var best = 0;
      var bestD = 0;
      for (var c = 1; c <= 9; c++) {
        if (remaining[c] > 0 && c !== last && !(out.length === 0 && c === CFG.NO_GO)) {
          if (remaining[c] > best || (remaining[c] === best && Math.random() < 0.5)) {
            best = remaining[c];
            bestD = c;
          }
        }
      }
      if (!bestD) {
        for (var f = 1; f <= 9; f++) {
          if (remaining[f] > 0 && f !== last) { bestD = f; break; }
        }
        if (!bestD) bestD = last;
      }
      out.push(bestD);
      remaining[bestD] -= 1;
      last = bestD;
    }
    return out;
  }

  function buildSequence(n) {
    var counts = {};
    for (var d = 1; d <= 9; d++) counts[d] = 2;
    var extras = n - 18;
    if (extras > 0) {
      var nogoExtras = (n === CFG.MAIN_N) ? 2 : 0;
      if (nogoExtras > extras) nogoExtras = 0;
      counts[CFG.NO_GO] += nogoExtras;
      var goList = [1, 2, 4, 5, 6, 7, 8, 9];
      var goExtras = extras - nogoExtras;
      for (var k = 0; k < goExtras; k++) {
        counts[goList[k % goList.length]] += 1;
      }
    }
    var seq = null;
    for (var attempt = 0; attempt < 300; attempt++) {
      var cand = expandCounts(counts);
      shuffleInPlace(cand);
      if (okOrder(cand)) { seq = cand; break; }
    }
    return seq || greedyArrange(counts);
  }

  /* ── پنل‌ها ─────────────────────────────────────────────────── */
  function showPanel(name) {
    el.intro.hidden = name !== 'intro';
    el.game.hidden = name !== 'game';
    el.brk.hidden = name !== 'break';
    el.end.hidden = name !== 'end';
  }

  function roundLabel(b) {
    if (b === 0) return 'دور گرمایش';
    if (b === 1) return 'دور اول';
    return 'دور دوم';
  }

  /* ── جریان آزمون ───────────────────────────────────────────── */
  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
  }

  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }

  function isiFor(b) {
    return b === 0 ? CFG.STIM_MS + CFG.ISI_WARM : CFG.STIM_MS + CFG.ISI_MAIN;
  }

  function startSession() {
    clearTimers();
    stats = freshStats();
    blocks = [buildSequence(CFG.WARM_N)];
    for (var b = 0; b < CFG.MAIN_BLOCKS; b++) blocks.push(buildSequence(CFG.MAIN_N));
    blockIdx = 0;
    idx = 0;
    beginBlock();
  }

  /* beginBlock پس از پنل استراحت هم صدا می‌شود؛ idx را دست نمی‌زند تا
     ادامهٔ پس از مکث از همان آزمون رخ دهد و بلوک از صفر تکرار نشود. */
  function beginBlock() {
    showPanel('game');
    el.round.textContent = roundLabel(blockIdx);
    phase = 'play';
    later(runTrial, CFG.READY_MS);
  }

  function runTrial() {
    var digit = blocks[blockIdx][idx];
    trial = { digit: digit, responded: false, stimOnset: performance.now() };
    el.card.textContent = faNum(digit);
    el.card.dataset.d = String(digit);
    el.card.classList.remove('is-blank');
    later(hideCard, CFG.STIM_MS);
    later(finishTrial, isiFor(blockIdx));
  }

  function hideCard() {
    el.card.classList.add('is-blank');
  }

  function finishTrial() {
    if (!trial) return;
    if (trial.digit !== CFG.NO_GO && !trial.responded) countOmission();
    trial = null;
    idx += 1;
    if (idx >= blocks[blockIdx].length) finishBlock();
    else runTrial();
  }

  function finishBlock() {
    clearTimers();
    trial = null;
    hideCard();
    if (blockIdx >= blocks.length - 1) {
      showEnd();
    } else {
      blockIdx += 1;
      idx = 0;
      phase = 'break';
      if (blockIdx === 1) {
        el.brkTitle.textContent = 'گرمایش تمام شد.';
        el.brkText.textContent = 'دور اول با ریتم اصلی شروع می‌شود؛ هر وقت آماده بودی ادامه بده.';
      } else {
        el.brkTitle.textContent = 'یک دور تمام شد.';
        el.brkText.textContent = 'یک نفس تازه کن؛ بعد دور دوم.';
      }
      showPanel('break');
    }
  }

  /* ── پاسخ‌ها ─────────────────────────────────────────────────
     پنجرهٔ پاسخ هر آزمون کل SOA است (نمایش رقم + فاصلهٔ خالی).
     ضربهٔ درست: پالس نرم بصری. خطاها بی‌صدا شمرده می‌شوند؛ هیچ پیامی نیست. */
  function bucket() {
    return blockIdx === 0 ? stats.warm : stats.main;
  }

  function countOmission() {
    bucket().omission += 1;
  }

  function countCommission() {
    bucket().commission += 1;
  }

  function countHit(rt) {
    var b = bucket();
    b.hit += 1;
    if (blockIdx > 0) stats.rts.push(rt);
  }

  function pulse() {
    el.card.classList.add('is-pulse');
    setTimeout(function () { el.card.classList.remove('is-pulse'); }, CFG.PULSE_MS);
  }

  function onTap(ev) {
    ev.preventDefault();
    if (phase !== 'play' || !trial || trial.responded) return;
    trial.responded = true;
    if (trial.digit === CFG.NO_GO) {
      countCommission();            // بی‌صدا
      return;
    }
    countHit(performance.now() - trial.stimOnset);
    pulse();
  }

  /* ── مکث هنگام پنهان شدن برگه (روباه/تبلت) ────────────────── */
  function onVisibilityChange() {
    if (!document.hidden || phase !== 'play') return;
    clearTimers();
    if (trial) {
      idx += 1;                     // آزمون نیمه‌کاره شمرده نمی‌شود
      trial = null;
    }                               // در سکوت آمادگی، فقط زمان‌سنج پاک می‌شود
    hideCard();
    if (idx >= blocks[blockIdx].length) {
      finishBlock();
    } else {
      phase = 'break';
      el.brkTitle.textContent = 'کمی استراحت.';
      el.brkText.textContent = 'هر وقت آماده بودی ادامه بده.';
      showPanel('break');
    }
  }

  /* ── خلاصهٔ پایانی (فقط دورهای اصلی) ───────────────────────── */
  function mean(a) {
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i];
    return s / a.length;
  }

  function variance(a, m) {
    var s = 0;
    for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
    return s / a.length;
  }

  function showEnd() {
    phase = 'end';
    var m = stats.main;
    var go = m.hit + m.omission;
    var pct = go > 0 ? Math.round((m.hit / go) * 100) : 0;
    var meanRt = 0;
    var varRt = 0;
    if (stats.rts.length > 0) {
      meanRt = mean(stats.rts);
      varRt = variance(stats.rts, meanRt);
    }
    el.endPct.textContent = faNum(pct) + '٪';
    el.endMean.textContent = faNum(Math.round(meanRt));
    el.endVar.textContent = faNum(Math.round(varRt));
    saveSummary({ pct: pct, meanRt: Math.round(meanRt), varRt: Math.round(varRt), when: Date.now() });
    showPanel('end');
  }

  /* ── localStorage فقط با پیشوند vigilance-fa- ─────────────── */
  function saveSummary(s) {
    try { localStorage.setItem(CFG.LS_KEY, JSON.stringify(s)); } catch (e) { /* حالت خصوصی */ }
  }

  function loadSummary() {
    try {
      var raw = localStorage.getItem(CFG.LS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function showLastOnIntro() {
    var s = loadSummary();
    if (s && typeof s.pct === 'number') {
      el.last.textContent = 'نگهبانی پیشین: ' + faNum(s.pct) + '٪';
      el.last.hidden = false;
    }
  }

  /* ── راه‌اندازی ────────────────────────────────────────────── */
  function wire() {
    var touchOpts = { passive: false };
    if (window.PointerEvent) {
      el.stage.addEventListener('pointerdown', onTap, touchOpts);
    } else {
      el.stage.addEventListener('touchstart', onTap, touchOpts);
      el.stage.addEventListener('mousedown', onTap);
    }
    el.stage.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    document.addEventListener('visibilitychange', onVisibilityChange);
    el.start.addEventListener('click', function () { startSession(); });
    el.resume.addEventListener('click', function () { beginBlock(); });
    el.again.addEventListener('click', function () { startSession(); });
  }

  wire();
  showLastOnIntro();
  showPanel('intro');
})();

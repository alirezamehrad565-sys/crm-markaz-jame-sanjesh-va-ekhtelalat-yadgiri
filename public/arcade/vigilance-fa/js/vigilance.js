(function () {
  'use strict';

  var LEVELS = [
    { title: 'نگهبان مبتدی', ratio: 0.25, soa: 2600, stim: 1600, mainBlocks: 2, minAge: 4 },
    { title: 'کشیک نیمه‌شب', ratio: 0.22, soa: 2400, stim: 1500, mainBlocks: 2, minAge: 4 },
    { title: 'پوست‌کنی ستاره', ratio: 0.20, soa: 2200, stim: 1400, mainBlocks: 2, minAge: 4 },
    { title: 'شب بلند', ratio: 0.17, soa: 1900, stim: 1200, mainBlocks: 3, minAge: 7 },
    { title: 'سکوت ناوبری', ratio: 0.14, soa: 1600, stim: 1050, mainBlocks: 3, minAge: 7 },
    { title: 'نگهبان قهرمان', ratio: 0.12, soa: 1300, stim: 900, mainBlocks: 3, minAge: 7 },
    { title: 'دوربین جنگل', ratio: 0.11, soa: 1150, stim: 850, mainBlocks: 3, minAge: 8 },
    { title: 'پاس شبانه', ratio: 0.10, soa: 1000, stim: 800, mainBlocks: 3, minAge: 9 },
    { title: 'نگهبان اسطوره', ratio: 0.08, soa: 900, stim: 750, mainBlocks: 3, minAge: 10 },
    { title: 'پاس کربنی', ratio: 0.07, soa: 850, stim: 720, mainBlocks: 3, minAge: 11 },
    { title: 'چشمِ عقاب', ratio: 0.06, soa: 800, stim: 700, mainBlocks: 3, minAge: 12 }
  ];

  var CFG = {
    WARM_N: 20,
    MAIN_N: 40,
    NO_GO: 3,
    READY_MS: 700,
    PULSE_MS: 240,
    
    HIT_FLASH_MS: 150,
    ERR_FLASH_MS: 300,
    LEVEL_KEY: 'vigilance-fa-level',
    SESSION_KEY: 'vigilance-fa-last-session',
    AGE_KEY: 'vigilance-fa-age'
  };

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return FA[+d]; });
  }

  function $(id) { return document.getElementById(id); }

  function readStoredAge() {
    try {
      var raw = localStorage.getItem(CFG.AGE_KEY);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (e) {
      return null;
    }
  }

  function storeAge(age) {
    try { localStorage.setItem(CFG.AGE_KEY, String(age)); } catch (e) { return; }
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

  function buildPayload(input) {
    var data = input || {};
    var mains = data.mains || [];
    var hits = 0;
    var commissions = 0;
    var omissions = 0;
    var nogo = 0;
    for (var i = 0; i < mains.length; i++) {
      hits += mains[i].hit;
      commissions += mains[i].commission;
      omissions += mains[i].omission;
      nogo += mains[i].nogo;
    }
    var rounds = [];
    for (var j = 0; j < mains.length && j < 6; j++) {
      rounds.push({
        h: mains[j].hit || 0,
        c: mains[j].commission || 0,
        o: mains[j].omission || 0,
        n: mains[j].nogo || 0,
        g: mains[j].go || 0
      });
    }
    return {
      schema_version: 1,
      game_slug: 'vigilance-fa',
      level_index: data.levelIndex,
      end_state: 'completed',
      score_raw: data.stars,
      age_years: data.ageYears,
      metrics: {
        vg_hits: hits,
        vg_commissions: commissions,
        vg_omissions: omissions,
        vg_nogo: nogo,
        vg_inhib_rate: data.inhibRate,
        vg_omission_rate: data.omissionRate,
        vg_rounds: rounds,
        stars: data.stars,
        passed: data.passed
      }
    };
  }

  var VigilanceCore = { buildPayload: buildPayload, entryLevelNum: entryLevelNum };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VigilanceCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }

  function capLevelNum(age) {
    if (age === null || age === undefined) { return LEVELS.length; }
    var cap = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge <= age) { cap = i + 1; }
    }
    return Math.max(1, cap);
  }

  function ageCap() { return capLevelNum(CHILD_AGE); }

  function entryLevelNum(age) {
    if (age === null || age === undefined) { return 1; }
    var entry = 0;
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].minAge >= age - 2) { entry = i + 1; break; }
    }
    if (entry === 0) { entry = LEVELS.length; }
    return Math.min(Math.max(1, entry), capLevelNum(age));
  }

  function playLevelNum() {
    return Math.max(Math.min(progress.unlocked, ageCap()), entryLevelNum(CHILD_AGE));
  }

  var el = {
    intro: $('vg-intro'),
    kicker: $('vg-kicker'),
    map: $('vg-map'),
    mapSr: $('vg-map-sr'),
    start: $('vg-start'),
    game: $('vg-game'),
    round: $('vg-round'),
    stage: $('vg-stage'),
    card: $('vg-card'),
    brk: $('vg-break'),
    brkTitle: $('vg-break-title'),
    brkText: $('vg-break-text'),
    resume: $('vg-resume'),
    end: $('vg-end'),
    endStars: $('vg-end-stars'),
    endMsg: $('vg-end-msg'),
    endErrors: $('vg-end-errors'),
    endUnlock: $('vg-end-unlock'),
    again: $('vg-again')
  };

  function readProgress() {
    try {
      var raw = localStorage.getItem(CFG.LEVEL_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') return null;
      var unlocked = Number(data.unlocked);
      if (!isFinite(unlocked) || unlocked < 1 || unlocked > LEVELS.length) return null;
      var stars = {};
      if (data.stars && typeof data.stars === 'object') {
        for (var key in data.stars) {
          var lv = Number(key);
          var st = Number(data.stars[key]);
          if (lv >= 1 && lv <= LEVELS.length && st >= 0 && st <= 3) stars[lv] = Math.floor(st);
        }
      }
      return { unlocked: Math.floor(unlocked), stars: stars };
    } catch (e) {
      return null;
    }
  }

  function writeProgress(p) {
    try { localStorage.setItem(CFG.LEVEL_KEY, JSON.stringify(p)); } catch (e) { return; }
  }

  var progress = readProgress() || { unlocked: 1, stars: {} };

  function nogoCountForMain(level) {
    var n = Math.round(CFG.MAIN_N * level.ratio);
    if (n < 2) n = 2;
    if (n > CFG.MAIN_N - 2) n = CFG.MAIN_N - 2;
    return n;
  }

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

  function buildSequence(n, nogoCount) {
    var counts = {};
    for (var d = 1; d <= 9; d++) counts[d] = 2;
    var extras = n - 18;
    var goList = [1, 2, 4, 5, 6, 7, 8, 9];
    if (extras > 0) {
      var nogoExtras = nogoCount - counts[CFG.NO_GO];
      if (nogoExtras < 0) nogoExtras = 0;
      if (nogoExtras > extras) nogoExtras = extras;
      counts[CFG.NO_GO] += nogoExtras;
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

  function buildBlockList(level) {
    var blocks = [buildSequence(CFG.WARM_N, 2)];
    var nogoMain = nogoCountForMain(level);
    for (var b = 0; b < level.mainBlocks; b++) {
      blocks.push(buildSequence(CFG.MAIN_N, nogoMain));
    }
    return blocks;
  }

  var phase = 'intro';
  var levelIndex = 0;
  var blocks = [];
  var blockIdx = 0;
  var idx = 0;
  var trial = null;
  var timers = [];
  var stats = freshStats();

  function freshStats() {
    return {
      warm: { hit: 0, commission: 0, omission: 0 },
      mains: [],
      unlockedBefore: progress.unlocked
    };
  }

  function showPanel(name) {
    el.intro.hidden = name !== 'intro';
    el.game.hidden = name !== 'game';
    el.brk.hidden = name !== 'break';
    el.end.hidden = name !== 'end';
  }

  function buildMapRow() {
    while (el.map.firstChild) { el.map.removeChild(el.map.firstChild); }
    var playLevel = playLevelNum();
    for (var i = 1; i <= LEVELS.length; i++) {
      if (i > 1) {
        var trail = document.createElement('span');
        trail.className = 'play-map__trail';
        el.map.appendChild(trail);
      }
      var node = document.createElement('span');
      node.className = 'play-map__node';
      var glyph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      glyph.setAttribute('viewBox', '0 0 24 24');
      glyph.setAttribute('focusable', 'false');
      glyph.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 2.4l2.94 6.32 6.66.62-5.04 4.44 1.5 6.52L12 16.86l-6.06 3.44 1.5-6.52-5.04-4.44 6.66-.62z');
      glyph.appendChild(path);
      if (progress.stars[i] > 0) {
        node.classList.add('play-map__node--done');
      } else if (i === playLevel) {
        node.classList.add('play-map__node--cur');
      } else {
        node.classList.add('play-map__node--lock');
      }
      node.appendChild(glyph);
      el.map.appendChild(node);
    }
    el.mapSr.textContent = 'مسیر مراحل: مرحله ' + faNum(playLevel) + ' از ' + faNum(LEVELS.length) + ' امروز';
  }

  function refreshIntro() {
    var playLevel = playLevelNum();
    el.kicker.textContent = 'مرحله امروز: ' + LEVELS[playLevel - 1].title;
    buildMapRow();
    showPanel('intro');
  }

  function roundLabel(b) {
    if (b === 0) return 'دور گرمایش';
    var level = LEVELS[levelIndex];
    return 'دور ' + faNum(b) + ' از ' + faNum(level.mainBlocks);
  }

  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
  }

  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }

  function stimFor() {
    return LEVELS[levelIndex].stim;
  }

  function isiFor() {
    return LEVELS[levelIndex].soa;
  }

  function startSession() {
    clearTimers();
    levelIndex = playLevelNum() - 1;
    stats = freshStats();
    stats.unlockedBefore = progress.unlocked;
    blocks = buildBlockList(LEVELS[levelIndex]);
    blockIdx = 0;
    idx = 0;
    beginBlock();
  }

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
    later(hideCard, stimFor());
    later(finishTrial, isiFor());
  }

  function hideCard() {
    el.card.classList.add('is-blank');
  }

  function finishTrial() {
    if (!trial) return;
    if (trial.digit === CFG.NO_GO) {
      if (!trial.responded) { flashStage('good'); }
    } else if (!trial.responded) {
      bucketFor(blockIdx).omission += 1;
    }
    trial = null;
    idx += 1;
    if (idx >= blocks[blockIdx].length) finishBlock();
    else runTrial();
  }

  function bucketFor(b) {
    if (b === 0) return stats.warm;
    while (stats.mains.length < b) {
      stats.mains.push({ hit: 0, commission: 0, omission: 0, nogo: nogoCountForMain(LEVELS[levelIndex]) });
    }
    return stats.mains[b - 1];
  }

  function finishBlock() {
    clearTimers();
    trial = null;
    hideCard();
    if (blockIdx >= blocks.length - 1) {
      showEnd();
      return;
    }
    blockIdx += 1;
    idx = 0;
    phase = 'break';
    if (blockIdx === 1) {
      el.brkTitle.textContent = 'گرمایش تمام شد؛ آماده‌ای؟';
      el.brkText.textContent = 'دور اول با ریتم اصلی شروع می‌شود؛ هر وقت آماده بودی ادامه بده.';
    } else {
      el.brkTitle.textContent = 'یک دور تمام شد؛ نگهبانی‌ات عالی بود.';
      el.brkText.textContent = 'یک نفس تازه کن؛ بعد دور بعدی.';
    }
    showPanel('break');
  }

  function pulse() {
    el.card.classList.add('is-pulse');
    setTimeout(function () { el.card.classList.remove('is-pulse'); }, CFG.PULSE_MS);
  }

  
  function flashStage(kind) {
    var cls = kind === 'good' ? 'vg-stage--good' : 'vg-stage--bad';
    var ms = kind === 'good' ? CFG.HIT_FLASH_MS : CFG.ERR_FLASH_MS;
    el.stage.classList.remove('vg-stage--good', 'vg-stage--bad');
    void el.stage.offsetWidth;
    el.stage.classList.add(cls);
    setTimeout(function () { el.stage.classList.remove(cls); }, ms);
  }

  function onTap(ev) {
    ev.preventDefault();
    if (phase !== 'play' || !trial || trial.responded) return;
    trial.responded = true;
    var bucket = bucketFor(blockIdx);
    if (trial.digit === CFG.NO_GO) {
      bucket.commission += 1;
      flashStage('bad');
      return;
    }
    bucket.hit += 1;
    flashStage('good');
    pulse();
  }

  function onVisibilityChange() {
    if (!document.hidden || phase !== 'play') return;
    clearTimers();
    if (trial) {
      idx += 1;
      trial = null;
    }
    hideCard();
    if (idx >= blocks[blockIdx].length) {
      finishBlock();
      return;
    }
    phase = 'break';
    el.brkTitle.textContent = 'کمی استراحت؛ هر وقت خواستی ادامه بده.';
    el.brkText.textContent = 'هر وقت آماده بودی ادامه بده.';
    showPanel('break');
  }

  function roundPercent(bucket) {
    var nogo = bucket.nogo;
    var go = bucket.hit + bucket.omission;
    var inhib = nogo > 0 ? (nogo - bucket.commission) / nogo : 0;
    var omission = go > 0 ? bucket.omission / go : 0;
    return { inhib: inhib, omission: omission };
  }

  function saveSessionRecord(level, roundStats, pass) {
    var total = { hit: 0, commission: 0, omission: 0, nogo: 0, go: 0 };
    for (var i = 0; i < roundStats.length; i++) {
      total.hit += roundStats[i].hit;
      total.commission += roundStats[i].commission;
      total.omission += roundStats[i].omission;
      total.nogo += roundStats[i].nogo;
      total.go += roundStats[i].hit + roundStats[i].omission;
    }
    try {
      localStorage.setItem(CFG.SESSION_KEY, JSON.stringify({
        level: levelIndex + 1,
        title: level.title,
        hit: total.hit,
        commission: total.commission,
        omission: total.omission,
        nogo: total.nogo,
        go: total.go,
        pass: pass,
        when: Date.now()
      }));
    } catch (e) {
      return;
    }
  }

  function showEnd() {
    phase = 'end';
    var level = LEVELS[levelIndex];
    var inhibAll = 0;
    var omissionAll = 0;
    var eachHigh = stats.mains.length > 0;
    for (var i = 0; i < stats.mains.length; i++) {
      var r = roundPercent(stats.mains[i]);
      inhibAll += r.inhib;
      if (r.omission > omissionAll) omissionAll = r.omission;
      if (r.inhib < 0.90) eachHigh = false;
    }
    inhibAll = stats.mains.length > 0 ? inhibAll / stats.mains.length : 0;

    var pass = inhibAll >= 0.75 && omissionAll <= 0.10;
    var stars = 0;
    if (pass && eachHigh) {
      stars = 3;
    } else if (pass && inhibAll >= 0.85) {
      stars = 2;
    } else if (pass) {
      stars = 1;
    }

    if (pass) {
      progress.stars[levelIndex + 1] = Math.max(progress.stars[levelIndex + 1] || 0, stars);
      if (levelIndex + 1 === progress.unlocked && progress.unlocked < LEVELS.length) {
        progress.unlocked += 1;
      }
      writeProgress(progress);
    }
    saveSessionRecord(level, stats.mains, pass);

    
    var commissionAll = 0;
    for (var c = 0; c < stats.mains.length; c++) { commissionAll += stats.mains[c].commission; }
    if (el.endErrors) {
      el.endErrors.textContent = 'ضربه روی سه: ' + faNum(commissionAll) + ' بار';
      el.endErrors.hidden = false;
    }

    if (stars === 3) {
      el.endMsg.textContent = 'تمام شد؛ نگهبانی امروز در بهترین حالت بود.';
    } else if (stars === 2) {
      el.endMsg.textContent = 'تمام شد؛ نگهبانی خوبی بود.';
    } else if (stars === 1) {
      el.endMsg.textContent = 'تمام شد؛ ستاره‌ها امن بودند.';
    } else {
      el.endMsg.textContent = 'تمرین تمام شد؛ هر وقت خواستی دوباره نگهبانی کن.';
    }
    el.endUnlock.hidden = !(pass && progress.unlocked > stats.unlockedBefore && progress.unlocked <= ageCap());
    var starEls = el.endStars.querySelectorAll('.vg-star');
    for (var s = 0; s < starEls.length; s++) {
      starEls[s].classList.toggle('is-filled', s < stars);
    }
    window.ArcadeBridge && window.ArcadeBridge.report(VigilanceCore.buildPayload({
      mains: stats.mains,
      inhibRate: inhibAll,
      omissionRate: omissionAll,
      stars: stars,
      passed: pass ? 1 : 0,
      levelIndex: levelIndex + 1,
      ageYears: CHILD_AGE
    }));
    showPanel('end');
  }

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
    el.start.addEventListener('click', function () { window.ArcadeBridge && window.ArcadeBridge.begin(); startSession(); });
    el.resume.addEventListener('click', function () { beginBlock(); });
    el.again.addEventListener('click', function () { window.ArcadeBridge && window.ArcadeBridge.begin(); refreshIntro(); });
  }

  wire();
  refreshIntro();
})();

(function () {
  'use strict';

  function faNum(value) {
    var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
    return String(value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  var NS = 'memory-match-fa-';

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

  function circ(cx, cy, r, fill, extra) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '"' + (extra || '') + '/>';
  }

  function ell(cx, cy, rx, ry, fill, extra) {
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>';
  }

  function pathShape(d, fill) {
    return '<path d="' + d + '" fill="' + fill + '"/>';
  }

  function strokeShape(d, color, w) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }

  var HAIR_CAP = 'M31 74 Q31 44 60 44 Q89 44 89 74 Q80 58 60 58 Q40 58 31 74 Z';
  var HAIR_FRONT_LONG = 'M34 72 Q34 46 60 46 Q86 46 86 72 Q76 58 60 58 Q44 58 34 72 Z';
  var LONG_BACK = 'M26 66 Q26 30 60 30 Q94 30 94 66 L96 116 Q96 122 89 122 Q83 122 83 114 L83 74 Q60 56 37 74 L37 114 Q37 122 31 122 Q24 122 24 116 Z';
  var HIJAB_BASE = 'M60 28 Q27 28 27 72 L27 116 Q27 128 40 128 L80 128 Q93 128 93 116 L93 72 Q93 28 60 28 Z';
  var HIJAB_BAND = 'M34 70 Q60 52 86 70 L86 60 Q60 44 34 60 Z';
  var BEARD = 'M36 78 Q34 118 60 118 Q86 118 84 78 Q84 100 60 100 Q36 100 36 78 Z';
  var HAT_CROWN = 'M28 56 Q28 30 60 30 Q92 30 92 56 Z';
  var BEANIE_TOP = 'M28 58 Q28 30 60 30 Q92 30 92 58 Z';

  function curls(hair) {
    return circ(43, 54, 11, hair) + circ(55, 46, 12, hair) + circ(67, 47, 11, hair) +
      circ(79, 56, 10, hair) + circ(33, 66, 8.5, hair) + circ(87, 66, 8.5, hair);
  }

  var FACES = [
    { bg: '#E4F1FA', skin: '#F6D7B8', shade: '#D9A878', hair: '#6B4A2F', style: 'short', blush: true },
    { bg: '#E7F3E7', skin: '#F3CFA6', shade: '#D6A271', hair: '#2E2A28', hairDark: '#4A423E', style: 'long', earrings: true, openMouth: true },
    { bg: '#F0EAF8', skin: '#E8B98A', shade: '#C9925E', hair: '#3A3230', style: 'fringe', hat: '#5E93A6', hatDark: '#4A7B8C' },
    { bg: '#FBE9E7', skin: '#F6D7B8', shade: '#D9A878', hair: '#7A5230', style: 'bun', glasses: true },
    { bg: '#F7E9CC', skin: '#E3B280', shade: '#C08A55', hair: '#4A3A2C', style: 'short', beard: true },
    { bg: '#FDF3D8', skin: '#FBE3C5', shade: '#E0B894', hair: '#B4632A', hairDark: '#8A4A1C', style: 'pigtails', freckles: true },
    { bg: '#E7F3EE', skin: '#C68B59', shade: '#A96E40', hair: '#26221F', style: 'curly', openMouth: true },
    { bg: '#FDECEF', skin: '#F3CFA6', shade: '#D6A271', hijab: '#C97B8E', hijabDark: '#B2687B', hair: '#B2687B', style: 'hijab', blush: true },
    { bg: '#E8EEF2', skin: '#F1D2AC', shade: '#D3A877', hair: '#B9B3AC', hairDark: '#7A736C', style: 'tufts', glasses: true, mustache: true, mustacheColor: '#B9B3AC' },
    { bg: '#F7E9CC', skin: '#FBE3C5', shade: '#E0B894', hair: '#8B7BB5', hairDark: '#6A5A90', style: 'long', earrings: true },
    { bg: '#E7F3E7', skin: '#F6D7B8', shade: '#D9A878', hair: '#5A4632', style: 'fringe', hat: '#E09A54', hatDark: '#C4823F', beanie: true, freckles: true },
    { bg: '#EFE9DC', skin: '#D9A066', shade: '#B9834B', hair: '#2E2A28', hairDark: '#4A423E', style: 'short', mustache: true, mustacheColor: '#2E2A28' }
  ];

  var NAMES = ['پویا', 'شیرین', 'سامان', 'مهتاب', 'کاوه', 'گلنار', 'بهرام', 'پرستو', 'جمشید', 'شیدا', 'بردیا', 'هومن'];
  var JOBS = ['نقاش', 'معلم', 'خلبان', 'پزشک', 'نانوا', 'گل‌فروش', 'نجار', 'خیاط', 'باغبان', 'کتاب‌دار', 'آشپز', 'ماهیگیر'];

  function faceSVG(f) {
    var parts = [];
    parts.push('<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false">');
    parts.push('<rect x="3" y="3" width="114" height="144" rx="20" fill="' + f.bg + '"/>');
    if (f.style === 'long') parts.push(pathShape(LONG_BACK, f.hair));
    if (f.style === 'hijab') parts.push(pathShape(HIJAB_BASE, f.hijab));
    if (f.style !== 'long' && f.style !== 'hijab') {
      parts.push(circ(30, 82, 6.5, f.skin) + circ(90, 82, 6.5, f.skin));
    }
    if (f.style === 'pigtails') parts.push(circ(24, 68, 12, f.hair) + circ(96, 68, 12, f.hair));
    if (f.style === 'hijab') parts.push(ell(60, 82, 26, 29, f.skin));
    else parts.push(ell(60, 80, 30, 33, f.skin));
    if (f.style === 'short') parts.push(pathShape(HAIR_CAP, f.hair));
    if (f.style === 'bun') parts.push(pathShape(HAIR_CAP, f.hair) + circ(60, 36, 11, f.hair));
    if (f.style === 'long') parts.push(pathShape(HAIR_FRONT_LONG, f.hair));
    if (f.style === 'curly') parts.push(curls(f.hair));
    if (f.style === 'tufts') parts.push(ell(33, 68, 7, 12, f.hair) + ell(87, 68, 7, 12, f.hair));
    if (f.style === 'fringe') parts.push(ell(38, 66, 8, 6.5, f.hair) + ell(82, 66, 8, 6.5, f.hair));
    if (f.style === 'pigtails') parts.push(pathShape(HAIR_CAP, f.hair));
    if (f.style === 'hijab') parts.push(pathShape(HIJAB_BAND, f.hijabDark));
    if (f.hat) {
      if (f.beanie) {
        parts.push(pathShape(BEANIE_TOP, f.hat));
        parts.push('<rect x="24" y="54" width="72" height="10" rx="5" fill="' + f.hatDark + '"/>');
        parts.push(circ(60, 26, 6.5, f.hatDark));
      } else {
        parts.push(pathShape(HAT_CROWN, f.hat));
        parts.push('<rect x="22" y="55" width="76" height="9" rx="4.5" fill="' + f.hatDark + '"/>');
      }
    }
    parts.push(strokeShape('M44 68 Q50 64.5 56 68', f.hairDark || '#3A3230', 2.6));
    parts.push(strokeShape('M64 68 Q70 64.5 76 68', f.hairDark || '#3A3230', 2.6));
    parts.push(circ(50, 77, 3.4, '#3A3230') + circ(70, 77, 3.4, '#3A3230'));
    parts.push(strokeShape('M60 79 Q56.5 85 60 86.5', f.shade, 2.4));
    if (f.beard) parts.push(pathShape(BEARD, f.hair));
    if (f.mustache) parts.push(pathShape('M50 91 Q60 84.5 70 91 Q60 94.5 50 91 Z', f.mustacheColor || f.hair));
    if (f.openMouth) parts.push(pathShape('M52 93 Q60 103 68 93 Z', '#8C4A3C'));
    else parts.push(strokeShape('M52 ' + (f.mustache ? 96 : 94) + ' Q60 ' + (f.mustache ? 102 : 100) + ' 68 ' + (f.mustache ? 96 : 94), '#8C4A3C', 3));
    if (f.glasses) {
      parts.push(
        '<circle cx="50" cy="77" r="9" fill="rgba(255,255,255,0.35)" stroke="#47566B" stroke-width="2.5"/>' +
        '<circle cx="70" cy="77" r="9" fill="rgba(255,255,255,0.35)" stroke="#47566B" stroke-width="2.5"/>' +
        strokeShape('M59 77 L61 77', '#47566B', 2.5) +
        strokeShape('M41 77 L31 80', '#47566B', 2.5) +
        strokeShape('M79 77 L89 80', '#47566B', 2.5)
      );
    }
    if (f.blush) parts.push(ell(40, 88, 4.5, 3, '#F2A9A0', ' opacity="0.55"') + ell(80, 88, 4.5, 3, '#F2A9A0', ' opacity="0.55"'));
    if (f.freckles) {
      parts.push(
        circ(44, 70, 1.5, '#B97A50') + circ(48, 72.5, 1.5, '#B97A50') + circ(41.5, 73, 1.4, '#B97A50') +
        circ(76, 70, 1.5, '#B97A50') + circ(72, 72.5, 1.5, '#B97A50') + circ(78.5, 73, 1.4, '#B97A50')
      );
    }
    if (f.earrings) parts.push(circ(33, 90, 2.6, '#D89428') + circ(87, 90, 2.6, '#D89428'));
    parts.push('</svg>');
    return parts.join('');
  }

  function cardBackSVG() {
    return '<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false">' +
      '<rect x="3" y="3" width="114" height="144" rx="20" fill="#EFE7D8"/>' +
      circ(26, 30, 9, '#E3D7C2') + circ(94, 30, 9, '#E3D7C2') +
      circ(26, 120, 9, '#E3D7C2') + circ(94, 120, 9, '#E3D7C2') +
      '<circle cx="60" cy="75" r="34" fill="#F7F1E4" stroke="#D8CCB4" stroke-width="3"/>' +
      '<text x="60" y="93" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="46" fill="#A99B7E">؟</text>' +
      '</svg>';
  }

  function labelCardHTML(faceIndex, withJob) {
    var jobLine = withJob
      ? '<span class="label-job">' + JOBS[faceIndex] + '</span>'
      : '';
    return '<span class="label-face">' +
      '<span class="label-name">' + NAMES[faceIndex] + '</span>' +
      jobLine +
      '</span>';
  }

  var PHASE_FA = { 1: 'فقط چهره', 2: 'چهره و نام', 3: 'چهره، نام و شغل' };

  var LEVELS = [
    { phase: 1, pairs: 6, cols: 4, title: 'چهره‌های اول' },
    { phase: 1, pairs: 8, cols: 4, title: 'چهره‌های بیشتر' },
    { phase: 2, pairs: 6, cols: 4, title: 'چهره و نام' },
    { phase: 2, pairs: 8, cols: 4, title: 'نام‌های بیشتر' },
    { phase: 3, pairs: 6, cols: 4, title: 'چهره، نام و شغل' },
    { phase: 3, pairs: 8, cols: 4, title: 'شغل‌ها و نام‌ها' }
  ];

  var LEVEL_COUNT = LEVELS.length;
  var PROGRESS_KEY = 'level';

  var BOARD_HINT = {
    1: 'دو کارتِ هم‌چهره جفت‌اند؛ جای چهره‌ها را به یاد بسپار.',
    2: 'هر چهره با کارتِ نام خودش جفت است؛ نام‌ها را از یادت پیدا کن.',
    3: 'هر چهره با کارتِ نام و شغل خودش جفت است؛ هر سه را به یاد بسپار.'
  };

  var LEARN_TITLE = { 2: 'یاد بگیر: چهره و نام', 3: 'یاد بگیر: چهره، نام و شغل' };

  var state = {
    level: 0,
    picked: [],
    turn: 0,
    firstCard: null,
    firstPair: null,
    pairsLeft: 0,
    flips: 0,
    timers: []
  };

  function clearTimers() {
    while (state.timers.length) clearTimeout(state.timers.pop());
  }

  function shuffle(items) {
    var tmp, c, p = items.length;
    if (p) while (--p) {
      c = Math.floor(Math.random() * (p + 1));
      tmp = items[c];
      items[c] = items[p];
      items[p] = tmp;
    }
    return items;
  }

  function renderDots() {
    var rows = [byId('mm-dots'), byId('mm-end-dots')];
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
      sr.textContent = 'مرحلهٔ ' +
        faNum(Math.min(done, LEVEL_COUNT - 1) + 1) +
        ' از ' + faNum(LEVEL_COUNT);
    }
  }

  function progressDone() {
    return Number(storeGet(PROGRESS_KEY) || 0);
  }

  function makeCard(pairId, kind, innerHTML, ariaLabel) {
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.dataset.pair = String(pairId);
    card.dataset.kind = kind;
    card.setAttribute('aria-label', ariaLabel);
    card.innerHTML =
      '<span class="card-inner">' +
      '<span class="card-face card-hidden">' + cardBackSVG() + '</span>' +
      '<span class="card-face card-shown">' + innerHTML + '</span>' +
      '</span>';
    card.addEventListener('click', function () { onCardTap(card); });
    return card;
  }

  function buildBoard(level) {
    var board = byId('board');
    board.innerHTML = '';
    board.setAttribute('data-cols', String(level.cols));
    board.setAttribute('data-cards', String(level.pairs * 2));

    var deck = [];
    if (level.phase === 1) {
      state.picked.forEach(function (faceIndex) {
        var faceHTML = faceSVG(FACES[faceIndex]);
        deck.push(makeCard(faceIndex, 'face', faceHTML, 'کارت چهره'));
        deck.push(makeCard(faceIndex, 'face', faceHTML, 'کارت چهره'));
      });
    } else {
      state.picked.forEach(function (faceIndex) {
        deck.push(makeCard(faceIndex, 'face', faceSVG(FACES[faceIndex]), 'کارت چهره'));
        deck.push(makeCard(faceIndex, 'label', labelCardHTML(faceIndex, level.phase === 3), 'کارت نام'));
      });
    }

    shuffle(deck).forEach(function (card) {
      board.appendChild(card);
    });
  }

  function shownAria(kind) {
    return kind === 'label' ? 'نام پیدا شد' : 'چهره پیدا شد';
  }

  function onCardTap(card) {
    if (state.turn === 2) return;
    if (card.classList.contains('matched') || card === state.firstCard) return;

    card.classList.add('flipped');
    card.setAttribute('aria-label', shownAria(card.dataset.kind));

    if (state.turn === 0) {
      state.turn = 1;
      state.firstCard = card;
      state.firstPair = card.dataset.pair;
      return;
    }

    state.turn = 2;
    var first = state.firstCard;

    if (state.firstPair === card.dataset.pair) {
      state.pairsLeft--;
      first.classList.add('matched');
      card.classList.add('matched');
      first.setAttribute('aria-label', 'جفت پیدا شد');
      card.setAttribute('aria-label', 'جفت پیدا شد');
    } else {
      state.timers.push(setTimeout(function () {
        first.classList.remove('flipped');
        card.classList.remove('flipped');
        first.setAttribute('aria-label', 'کارت پوشیده');
        card.setAttribute('aria-label', 'کارت پوشیده');
      }, 750));
    }

    state.flips++;
    renderFlips();

    state.timers.push(setTimeout(function () {
      state.turn = 0;
      state.firstCard = null;
      state.firstPair = null;
      if (state.pairsLeft === 0) endGame();
    }, 900));
  }

  function renderFlips() {
    byId('flips-value').textContent = faNum(state.flips);
  }

  function bestKey(levelIndex) {
    return 'best-flips-' + levelIndex;
  }

  function showBest(levelIndex) {
    var chip = byId('best-chip');
    var raw = storeGet(bestKey(levelIndex));
    if (raw === null) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    chip.textContent = 'بهترینِ تو در این دستگاه: ' + faNum(raw) + ' برگشت';
  }

  function updateChips() {
    var level = LEVELS[state.level];
    byId('level-chip').hidden = false;
    byId('flips-chip').hidden = false;
    byId('level-chip').textContent =
      'مرحلهٔ ' + faNum(state.level + 1) + ' از ' + faNum(LEVEL_COUNT) +
      ' — ' + level.title + ' (' + PHASE_FA[level.phase] + ')';
  }

  function renderLearn(level) {
    byId('learn-title').textContent = LEARN_TITLE[level.phase];
    var grid = byId('learn-grid');
    grid.innerHTML = '';
    state.picked.forEach(function (faceIndex) {
      var item = document.createElement('div');
      item.className = 'learn-pair';
      item.innerHTML =
        '<span class="learn-face">' + faceSVG(FACES[faceIndex]) + '</span>' +
        '<span class="learn-name">' + NAMES[faceIndex] + '</span>' +
        (level.phase === 3 ? '<span class="learn-job">' + JOBS[faceIndex] + '</span>' : '');
      grid.appendChild(item);
    });
  }

  function startBoard() {
    var level = LEVELS[state.level];
    buildBoard(level);
    byId('board-hint').textContent = BOARD_HINT[level.phase];
    byId('panel-open').hidden = true;
    byId('panel-learn').hidden = true;
    byId('panel-end').hidden = true;
    byId('panel-board').hidden = false;
  }

  function startLevel(levelIndex) {
    clearTimers();
    var level = LEVELS[levelIndex];
    state.level = levelIndex;
    state.picked = shuffle(FACES.map(function (f, i) { return i; })).slice(0, level.pairs);
    state.turn = 0;
    state.firstCard = null;
    state.firstPair = null;
    state.pairsLeft = level.pairs;
    state.flips = 0;
    state.timers = [];
    renderFlips();
    updateChips();
    showBest(levelIndex);
    byId('panel-open').hidden = true;
    byId('panel-end').hidden = true;
    byId('panel-board').hidden = true;
    if (level.phase === 1) {
      startBoard();
    } else {
      renderLearn(level);
      byId('panel-learn').hidden = false;
    }
  }

  function endGame() {
    var key = bestKey(state.level);
    var raw = storeGet(key);
    var previous = raw === null ? null : Number(raw);
    var isNewBest = previous === null || state.flips < previous;
    if (isNewBest) storeSet(key, state.flips);

    var done = progressDone();
    if (state.level + 1 > done) {
      storeSet(PROGRESS_KEY, String(state.level + 1));
    }
    renderDots();

    var currentBest = storeGet(key);
    var text = 'تعداد برگشت: ' + faNum(state.flips) +
      ' — بهترینِ تو در این دستگاه: ' + faNum(currentBest) + ' برگشت';
    byId('end-stats').textContent = text;

    var isLast = state.level + 1 >= LEVEL_COUNT;
    byId('next-btn').hidden = isLast;
    byId('end-title').textContent = isLast ? 'هر ' + faNum(LEVEL_COUNT) + ' مرحله کامل شد!' : 'همهٔ جفت‌ها پیدا شد!';
    if (isLast) {
      var lastLevel = LEVELS[state.level];
      window.ArcadeBridge && window.ArcadeBridge.report(MemoryMatchCore.buildPayload({
        flips: state.flips,
        pairs: lastLevel.pairs,
        phase: lastLevel.phase,
        levelIndex: state.level + 1,
        ageYears: CHILD_AGE
      }));
    }
    byId('panel-board').hidden = true;
    byId('panel-end').hidden = false;
  }

  function openGame() {
    renderDots();
    byId('panel-end').hidden = true;
    byId('panel-board').hidden = true;
    byId('panel-learn').hidden = true;
    byId('panel-open').hidden = false;
  }

  function init() {
    byId('start-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      startLevel(Math.min(progressDone(), LEVEL_COUNT - 1));
    });
    byId('learn-start-btn').addEventListener('click', startBoard);
    byId('next-btn').addEventListener('click', function () {
      startLevel(state.level + 1);
    });
    byId('again-btn').addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      startLevel(state.level);
    });
    byId('map-btn').addEventListener('click', openGame);
    renderDots();
  }

  function buildPayload(input) {
    var data = input || {};
    return {
      schema_version: 1,
      game_slug: 'memory-match-fa',
      level_index: data.levelIndex,
      end_state: 'completed',
      score_raw: data.pairs,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : data.ageYears,
      metrics: {
        mm_flips: data.flips,
        mm_pairs: data.pairs,
        mm_phase: data.phase,
        passed: 1
      }
    };
  }

  var MemoryMatchCore = {
    LEVELS: LEVELS,
    buildPayload: buildPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MemoryMatchCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var AGE_KEY = 'memory-match-fa-age';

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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

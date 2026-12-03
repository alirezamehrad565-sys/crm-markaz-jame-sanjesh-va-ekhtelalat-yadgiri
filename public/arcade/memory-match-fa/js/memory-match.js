/*
 * جفت‌یاب چهره‌ها — public/arcade/memory-match-fa
 * خط تولید «کپی-اول» بازی‌های درمانی مرکز جامع سنجش (سطح صفر)
 * معادل بالینی: ماژول GESI — Physiognomic Memory (RehaCom، دستهٔ حافظه)
 *
 * مبنای مکانیک (کپی-اول): JitenRajpurohit/Memory-Matching-Game — لایسنس MIT
 *   فایل gameScript.js از سر شاخهٔ main (راستی‌آزمایی لایسنس: LICENSE ریشهٔ مخزن،
 *   Copyright (c) 2025 Vector Static). پورت‌شده به DOM خالص:
 *   ماشین وضعیت برگشت (turn 0/1/2)، جلوگیری از لمس پیاپی، مقایسهٔ دو کارتِ
 *   برگشته، برگرداندن کارت‌های ناهمسان پس از تأخیر، علامت‌گذاری جفت‌های
 *   همسان، شمارندهٔ برگشت (moves در مبنا) و بُر زدن فیسر–یتس (عیناً از مبنا).
 * تفاوت‌ها: بدون jQuery، بدون تایمر مرئی، بدون ایموجی (چهره‌های SVG محلی)،
 *   اعداد فارسی با faNum، بهترینِ دستگاه با کلید پیشونددار memory-match-fa-*،
 *   پیام پایان خنثی مثبت، سه سطح ۶/۸/۱۰ جفت.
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
      /* حافظهٔ محلی همیشه در دسترس نیست؛ بازی بدون آن هم کامل می‌ماند */
    }
  }

  function byId(id) {
    return document.getElementById(id);
  }

  /* ---------- سازندهٔ چهره‌های وکتور (همهٔ تصاویر همین‌جا تولید می‌شوند) ---------- */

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

  /*
   * دوازده چهرهٔ ساده و متمایز؛ تشخیص هر چهره از دیگری با دو یا بیش از دو
   * نشانه (رنگ پوست، مدل و رنگ مو، عینک، کلاه، ریش، سبیل، گیس‌بافت، روسری،
   * کک‌ومک، گوشواره) انجام می‌شود. رنگ‌ها نرم و بدون لبهٔ تند.
   */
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

  function faceSVG(f) {
    var parts = [];
    parts.push('<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false">');
    parts.push('<rect x="3" y="3" width="114" height="144" rx="20" fill="' + f.bg + '"/>');

    /* لایه‌های پشت صورت */
    if (f.style === 'long') parts.push(pathShape(LONG_BACK, f.hair));
    if (f.style === 'hijab') parts.push(pathShape(HIJAB_BASE, f.hijab));

    /* گوش‌ها فقط برای مدل‌هایی که گوش دیده می‌شود */
    if (f.style !== 'long' && f.style !== 'hijab') {
      parts.push(circ(30, 82, 6.5, f.skin) + circ(90, 82, 6.5, f.skin));
    }

    /* گیس‌بافت‌های دو طرف، پشت صورت */
    if (f.style === 'pigtails') parts.push(circ(24, 68, 12, f.hair) + circ(96, 68, 12, f.hair));

    /* صورت */
    if (f.style === 'hijab') parts.push(ell(60, 82, 26, 29, f.skin));
    else parts.push(ell(60, 80, 30, 33, f.skin));

    /* مدل مو یا روسری */
    if (f.style === 'short') parts.push(pathShape(HAIR_CAP, f.hair));
    if (f.style === 'bun') parts.push(pathShape(HAIR_CAP, f.hair) + circ(60, 36, 11, f.hair));
    if (f.style === 'long') parts.push(pathShape(HAIR_FRONT_LONG, f.hair));
    if (f.style === 'curly') parts.push(curls(f.hair));
    if (f.style === 'tufts') parts.push(ell(33, 68, 7, 12, f.hair) + ell(87, 68, 7, 12, f.hair));
    if (f.style === 'fringe') parts.push(ell(38, 66, 8, 6.5, f.hair) + ell(82, 66, 8, 6.5, f.hair));
    if (f.style === 'pigtails') parts.push(pathShape(HAIR_CAP, f.hair));
    if (f.style === 'hijab') parts.push(pathShape(HIJAB_BAND, f.hijabDark));

    /* کلاه (کلاه‌کاپ یا کلاه بافت با پم‌پم) */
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

    /* اجزای چهرهٔ همهٔ کارت‌ها */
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

  /* ---------- پیکربندی سطوح ---------- */

  var LEVELS = [
    { pairs: 6, cols: 4 },
    { pairs: 8, cols: 4 },
    { pairs: 10, cols: 5 }
  ];

  /* ---------- وضعیت بازی (پورت ماشین وضعیت gameScript.js) ---------- */

  var state = {
    level: 0,
    turn: 0,          /* ۰: بی‌کار، ۱: یک کارت برگشته، ۲: دو کارت در جریان */
    firstCard: null,
    firstFace: null,
    pairsLeft: 0,
    flips: 0,
    timers: []
  };

  function clearTimers() {
    while (state.timers.length) clearTimeout(state.timers.pop());
  }

  /* بُر زدن فیسر–یتس — پورت عیناً از gameScript.js */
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

  function buildBoard(level) {
    var board = byId('board');
    board.innerHTML = '';
    board.setAttribute('data-cols', String(level.cols));

    var picked = shuffle(FACES.map(function (f, i) { return i; })).slice(0, level.pairs);
    var deck = shuffle(picked.concat(picked));

    deck.forEach(function (faceIndex) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.face = String(faceIndex);
      card.setAttribute('aria-label', 'کارت پوشیده');
      card.innerHTML =
        '<span class="card-inner">' +
        '<span class="card-face card-hidden">' + cardBackSVG() + '</span>' +
        '<span class="card-face card-shown">' + faceSVG(FACES[faceIndex]) + '</span>' +
        '</span>';
      card.addEventListener('click', function () { onCardTap(card); });
      board.appendChild(card);
    });
  }

  /* پورت change(x) از gameScript.js با تأخیرهای کودک‌پسند (۷۵۰/۹۰۰ میلی‌ثانیه) */
  function onCardTap(card) {
    if (state.turn === 2) return;
    if (card.classList.contains('matched') || card === state.firstCard) return;

    card.classList.add('flipped');
    card.setAttribute('aria-label', 'چهرهٔ پیدای کارت');

    if (state.turn === 0) {
      state.turn = 1;
      state.firstCard = card;
      state.firstFace = card.dataset.face;
      return;
    }

    /* برگشت دوم: مقایسه */
    state.turn = 2;
    var first = state.firstCard;

    if (state.firstFace === card.dataset.face) {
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

    state.timers.push(setTimeout(function () {
      state.turn = 0;
      state.firstCard = null;
      state.firstFace = null;
      state.flips++;
      renderFlips();
      if (state.pairsLeft === 0) endGame();
    }, 900));
  }

  function renderFlips() {
    byId('flips-value').textContent = faNum(state.flips);
  }

  function bestKey(levelIndex) {
    return 'best-flips-' + LEVELS[levelIndex].pairs;
  }

  function showBest(levelIndex) {
    var chip = byId('best-chip');
    var raw = storeGet(bestKey(levelIndex));
    if (raw === null) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    chip.textContent = 'بهترین این دستگاه: ' + faNum(raw) + ' برگشت';
  }

  function startLevel(levelIndex) {
    clearTimers();
    var level = LEVELS[levelIndex];
    state.level = levelIndex;
    state.turn = 0;
    state.firstCard = null;
    state.firstFace = null;
    state.pairsLeft = level.pairs;
    state.flips = 0;
    state.timers = [];
    renderFlips();
    showBest(levelIndex);
    buildBoard(level);
    byId('panel-level').hidden = true;
    byId('panel-end').hidden = true;
    byId('panel-board').hidden = false;
  }

  function endGame() {
    var key = bestKey(state.level);
    var raw = storeGet(key);
    var previous = raw === null ? null : Number(raw);
    var isNewBest = previous === null || state.flips < previous;
    if (isNewBest) storeSet(key, state.flips);

    var currentBest = storeGet(key);
    var text = 'تعداد برگشت: ' + faNum(state.flips) +
      ' — بهترین این دستگاه: ' + faNum(currentBest) + ' برگشت';
    if (isNewBest && previous !== null) text += ' — رکورد تازه';
    byId('end-stats').textContent = text;

    byId('panel-board').hidden = true;
    byId('panel-end').hidden = false;
  }

  /* ---------- راه‌اندازی ---------- */

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('.level-btn'), function (btn) {
      btn.addEventListener('click', function () {
        startLevel(Number(btn.dataset.level));
      });
    });
    byId('again-btn').addEventListener('click', function () {
      startLevel(state.level);
    });
    byId('pick-btn').addEventListener('click', function () {
      byId('panel-board').hidden = true;
      byId('panel-end').hidden = true;
      byId('panel-level').hidden = false;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* تنگرام — مرکز جامع سنجش (arcade/tangram-fa)
 * پورت مفهومی مکانیک کشیدن/چرخش/قفل از @jspsych-contrib/plugin-tangram-game
 * (jspsych/jspsych-contrib، Josh de Leeuw — لایسنس MIT). هیچ کدی عیناً منتقل نشده.
 * هندسهٔ قطعه‌چینی: تولیدشده با scripts/tangram-solver.py مخزن
 * (پوشش دقیق بدون هم‌پوشانی) — مختصات عیناً از scripts/tangram-levels.json.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- اعداد فارسی ---------- */
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(v) {
    return String(v).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[+d];
    });
  }

  /* ---------- دادهٔ هندسی (عیناً از scripts/tangram-levels.json) ---------- */
  var SHAPES = {
    square: {
      fa: 'خانه',
      silhouette: [
        [0.0, 0.0], [4.0, 0.0], [4.0, 4.0], [0.0, 4.0]
      ],
      placements: [
        { piece: 'large', rot: 0, mirror: false, poly: [[0.0, 0.0], [4.0, 0.0], [2.0, 2.0]] },
        { piece: 'large', rot: 90, mirror: false, poly: [[4.0, 0.0], [4.0, 4.0], [2.0, 2.0]] },
        { piece: 'medium', rot: 270, mirror: false, poly: [[0.0, 4.0], [0.0, 2.0], [2.0, 4.0]] },
        { piece: 'square', rot: 315, mirror: false, poly: [[0.0, 2.0], [1.0, 1.0], [2.0, 2.0], [1.0, 3.0]] },
        { piece: 'para', rot: 180, mirror: false, poly: [[4.0, 4.0], [2.0, 4.0], [1.0, 3.0], [3.0, 3.0]] },
        { piece: 'small', rot: 180, mirror: false, poly: [[3.0, 3.0], [1.0, 3.0], [2.0, 2.0]] },
        { piece: 'small', rot: 270, mirror: false, poly: [[0.0, 2.0], [0.0, 0.0], [1.0, 1.0]] }
      ]
    },
    triangle: {
      fa: 'کلاه',
      silhouette: [
        [0.0, 0.0], [8.0, 0.0], [4.0, 4.0]
      ],
      placements: [
        { piece: 'large', rot: 0, mirror: false, poly: [[0.0, 0.0], [4.0, 0.0], [2.0, 2.0]] },
        { piece: 'large', rot: 0, mirror: false, poly: [[4.0, 0.0], [8.0, 0.0], [6.0, 2.0]] },
        { piece: 'medium', rot: 0, mirror: false, poly: [[4.0, 2.0], [6.0, 2.0], [4.0, 4.0]] },
        { piece: 'square', rot: 315, mirror: false, poly: [[2.0, 2.0], [3.0, 1.0], [4.0, 2.0], [3.0, 3.0]] },
        { piece: 'para', rot: 180, mirror: false, poly: [[6.0, 2.0], [4.0, 2.0], [3.0, 1.0], [5.0, 1.0]] },
        { piece: 'small', rot: 90, mirror: false, poly: [[4.0, 2.0], [4.0, 4.0], [3.0, 3.0]] },
        { piece: 'small', rot: 180, mirror: false, poly: [[5.0, 1.0], [3.0, 1.0], [4.0, 0.0]] }
      ]
    }
  };

  /* طرح سطوح: با راهنمای داخلی، سپس بدون راهنما */
  var LEVELS = [
    { shape: 'square', guide: true },
    { shape: 'triangle', guide: true },
    { shape: 'square', guide: false },
    { shape: 'triangle', guide: false }
  ];

  /* ---------- قطعه‌های استاندارد تنگرام (کانونی، واحد = ضلع‌کوچک مثلث کوچک) ---------- */
  var SQRT2 = Math.SQRT2;
  var CANON = {
    large: [[0, 0], [4, 0], [2, 2]],
    medium: [[0, 0], [2, 0], [0, 2]],
    small: [[0, 0], [2, 0], [1, 1]],
    square: [[0, 0], [SQRT2, 0], [SQRT2, SQRT2], [0, SQRT2]],
    para: [[0, 0], [2, 0], [3, 1], [1, 1]]
  };
  /* تقارن دورانی: مربع ۹۰ درجه، متوازی‌الاضلاع ۱۸۰ درجه، مثلث‌ها ۳۶۰ درجه */
  var SYM = { large: 360, medium: 360, small: 360, square: 90, para: 180 };
  var PIECE_FA = {
    large: 'مثلث بزرگ', medium: 'مثلث میانی', small: 'مثلث کوچک',
    square: 'مربع', para: 'متوازی‌الاضلاع'
  };

  /* رنگ‌های نرم متمایز (به ترتیب جای‌گذاری‌های هر شکل) */
  var PALETTE = [
    '#E0AF6B', '#D68F4C', '#C0705F', '#A693C9',
    '#86A0C2', '#93B48B', '#7BA3A6'
  ];

  /* ---------- ثابت‌های چیدمان (مقیاس یکسان برای همهٔ مختصات JSON) ---------- */
  var SCALE = 48;
  var VBW = 480;
  var BOARD_TOP = 18;
  var BOARD_BOTTOM = 14;
  var TRAY_PADX = 22;
  var TRAY_PIECE_GAP = 18;
  var TRAY_ROW_GAP = 14;
  var SNAP_PX = 28;
  var SNAP_DEG = 12;
  var ROT_STEP = 45;
  var LS_KEY = 'tangram-fa-level';

  /* ---------- هندسه ---------- */
  function centroid(pts) {
    var x = 0, y = 0, i;
    for (i = 0; i < pts.length; i++) { x += pts[i][0]; y += pts[i][1]; }
    return [x / pts.length, y / pts.length];
  }

  var CANON_C = {};
  (function () {
    var k;
    for (k in CANON) { if (Object.prototype.hasOwnProperty.call(CANON, k)) CANON_C[k] = centroid(CANON[k]); }
  }());

  /* قطعهٔ کانونی → برگشت (برای متوازی‌الاضلاع) → چرخش حول مرکز → مقیاس → انتقال به (cx, cy) */
  function piecePoints(type, mirrored, angleDeg, cx, cy) {
    var c = CANON_C[type];
    var rad = angleDeg * Math.PI / 180;
    var cos = Math.cos(rad), sin = Math.sin(rad);
    var base = CANON[type], out = [], i, x, y;
    for (i = 0; i < base.length; i++) {
      x = base[i][0] - c[0];
      y = base[i][1] - c[1];
      if (mirrored) { x = -x; }
      out.push([
        cx + (x * cos - y * sin) * SCALE,
        cy + (x * sin + y * cos) * SCALE
      ]);
    }
    return out;
  }

  function bboxOf(pts) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, i;
    for (i = 0; i < pts.length; i++) {
      if (pts[i][0] < minX) minX = pts[i][0];
      if (pts[i][0] > maxX) maxX = pts[i][0];
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }

  function polyAttr(pts) {
    var out = [], i;
    for (i = 0; i < pts.length; i++) {
      out.push(pts[i][0].toFixed(2) + ',' + pts[i][1].toFixed(2));
    }
    return out.join(' ');
  }

  function angleDiff(cur, target, sym) {
    var d = ((cur - target) % sym + sym) % sym;
    return Math.min(d, sym - d);
  }

  function epsEq(a, b) {
    return Math.abs(a - b) < 1e-6;
  }

  /* آیا پاره‌خط ab درست روی پاره‌خط cd (یا بخشی از آن) است؟ */
  function segOnSeg(a, b, c, d) {
    var vx = d[0] - c[0], vy = d[1] - c[1];
    var len2 = vx * vx + vy * vy;
    if (len2 === 0) return epsEq(a[0], c[0]) && epsEq(a[1], c[1]) && epsEq(b[0], c[0]) && epsEq(b[1], c[1]);
    var tol = 1e-6 * Math.sqrt(len2);
    var crossA = Math.abs(vx * (a[1] - c[1]) - vy * (a[0] - c[0]));
    var crossB = Math.abs(vx * (b[1] - c[1]) - vy * (b[0] - c[0]));
    if (crossA > tol || crossB > tol) return false;
    var dotA = (a[0] - c[0]) * vx + (a[1] - c[1]) * vy;
    var dotB = (b[0] - c[0]) * vx + (b[1] - c[1]) * vy;
    return dotA >= -1e-6 * len2 && dotA <= len2 * (1 + 1e-6) &&
           dotB >= -1e-6 * len2 && dotB <= len2 * (1 + 1e-6);
  }

  /* یال مرزی سیلوئت؟ (برای ترسیم فقط مرزهای داخلی به‌صورت خط‌چین) */
  function isBoundaryEdge(a, b, silEdges) {
    for (var i = 0; i < silEdges.length; i++) {
      if (segOnSeg(a, b, silEdges[i][0], silEdges[i][1])) return true;
    }
    return false;
  }

  /* ---------- SVG ---------- */
  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    var k;
    for (k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, attrs[k]); }
    return el;
  }

  function svgLine(x1, y1, x2, y2, cls) {
    return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: cls });
  }

  /* ---------- وضعیت بازی ---------- */
  var svg = document.getElementById('board');
  var levelLabel = document.getElementById('level-label');
  var progressEl = document.getElementById('progress');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var btnRotate = document.getElementById('btn-rotate');
  var btnFlip = document.getElementById('btn-flip');
  var btnReset = document.getElementById('btn-reset');

  var game = {
    levelIndex: 0,
    pieces: [],
    lockedCount: 0,
    selectedId: -1,
    drag: null,
    viewBoxH: 0
  };

  function selectedPiece() {
    return game.selectedId >= 0 ? game.pieces[game.selectedId] : null;
  }

  function renderPiece(p) {
    p.el.setAttribute('points', polyAttr(piecePoints(p.type, p.cur.mirror, p.cur.angle, p.cur.x, p.cur.y)));
  }

  function toSvg(e) {
    var rect = svg.getBoundingClientRect();
    if (!rect.width) return [e.clientX, e.clientY];
    var k = VBW / rect.width;
    return [(e.clientX - rect.left) * k, (e.clientY - rect.top) * k];
  }

  function clampX(v) { return Math.min(Math.max(v, 34), VBW - 34); }
  function clampY(v) { return Math.min(Math.max(v, 34), game.viewBoxH - 34); }

  /* ---------- انتخاب و دکمه‌ها ---------- */
  function select(id) {
    var prev = selectedPiece();
    if (prev) prev.el.classList.remove('selected');
    game.selectedId = id;
    var p = selectedPiece();
    if (p) p.el.classList.add('selected');
    updateButtons();
  }

  function updateButtons() {
    var p = selectedPiece();
    btnRotate.disabled = !p || p.locked;
    btnFlip.disabled = !p || p.locked || p.type !== 'para';
  }

  function updateProgress() {
    progressEl.textContent = 'قطعه‌های جاافتاده: ' + faNum(game.lockedCount) +
      ' از ' + faNum(game.pieces.length);
  }

  /* ---------- قفل نرم ---------- */
  function checkSnap(p) {
    if (p.locked || game.drag) return false;
    var rect = svg.getBoundingClientRect();
    if (!rect.width) return false;
    var k = rect.width / VBW; /* واحد SVG → پیکسل نمایش */
    var distPx = Math.sqrt(
      Math.pow(p.cur.x - p.target.x, 2) + Math.pow(p.cur.y - p.target.y, 2)
    ) * k;
    if (distPx > SNAP_PX) return false;
    if (p.cur.mirror !== p.target.mirror) return false;
    if (angleDiff(p.cur.angle, p.target.angle, SYM[p.type]) > SNAP_DEG) return false;
    lockPiece(p);
    return true;
  }

  function lockPiece(p) {
    p.locked = true;
    p.cur.x = p.target.x;
    p.cur.y = p.target.y;
    p.cur.angle = p.target.angle;
    p.cur.mirror = p.target.mirror;
    renderPiece(p);
    p.el.classList.add('locked');
    p.el.classList.add('pulse');
    setTimeout(function () { p.el.classList.remove('pulse'); }, 800);
    if (game.selectedId === p.id) select(-1);
    game.lockedCount++;
    updateProgress();
    updateButtons();
    if (game.lockedCount === game.pieces.length) {
      var doneLevel = game.levelIndex;
      setTimeout(function () {
        if (game.levelIndex === doneLevel) showLevelDone();
      }, 800);
    }
  }

  /* ---------- کشیدن با Pointer Events ---------- */
  function onPieceDown(e, p) {
    if (p.locked || game.drag) return;
    e.preventDefault();
    select(p.id);
    var pt = toSvg(e);
    game.drag = { piece: p, pointerId: e.pointerId, dx: p.cur.x - pt[0], dy: p.cur.y - pt[1] };
    try { p.el.setPointerCapture(e.pointerId); } catch (err) { /* بی‌اهمیت */ }
    svg.appendChild(p.el); /* قطعهٔ در حال کشیدن روی بقیه */
  }

  function onPieceMove(e) {
    var d = game.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    e.preventDefault();
    var pt = toSvg(e);
    d.piece.cur.x = clampX(pt[0] + d.dx);
    d.piece.cur.y = clampY(pt[1] + d.dy);
    renderPiece(d.piece);
  }

  function onPieceUp(e) {
    var d = game.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    game.drag = null;
    try { d.piece.el.releasePointerCapture(e.pointerId); } catch (err) { /* بی‌اهمیت */ }
    checkSnap(d.piece);
  }

  function bindPiece(p) {
    p.el.addEventListener('pointerdown', function (e) { onPieceDown(e, p); });
    p.el.addEventListener('pointermove', function (e) { onPieceMove(e); });
    p.el.addEventListener('pointerup', function (e) { onPieceUp(e); });
    p.el.addEventListener('pointercancel', function (e) { onPieceUp(e); });
  }

  /* ---------- چیدمان سینی (بسته‌بندی سطری ساده) ---------- */
  function packTray(items) {
    var avail = VBW - TRAY_PADX * 2;
    var rows = [], row = null, i, it;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (!row || row.w + it.w + TRAY_PIECE_GAP > avail) {
        row = { w: 0, h: 0, items: [] };
        rows.push(row);
      }
      row.items.push(it);
      row.w += it.w + (row.items.length > 1 ? TRAY_PIECE_GAP : 0);
      if (it.h > row.h) row.h = it.h;
    }
    return rows;
  }

  /* ---------- ساخت سطح ---------- */
  function loadLevel(idx) {
    var lvl = LEVELS[idx];
    var shape = SHAPES[lvl.shape];
    var i, j;

    game.levelIndex = idx;
    game.pieces = [];
    game.lockedCount = 0;
    game.selectedId = -1;
    game.drag = null;
    overlay.hidden = true;

    /* تبدیل مختصات JSON → نمایش (ضریب مقیاس یکسان + مرکزچینی) */
    var sb = bboxOf(shape.silhouette);
    var boardX = (VBW - (sb.maxX - sb.minX) * SCALE) / 2 - sb.minX * SCALE;
    var boardY = BOARD_TOP - sb.minY * SCALE;
    function mapPt(p) { return [boardX + p[0] * SCALE, boardY + p[1] * SCALE]; }

    /* جای‌گاه سینی هر قطعه بر اساس جهت اولیه (rot/mirror همان سطح) */
    var trayItems = [];
    for (i = 0; i < shape.placements.length; i++) {
      var pl = shape.placements[i];
      var pts0 = piecePoints(pl.piece, pl.mirror, pl.rot, 0, 0);
      var bb = bboxOf(pts0);
      trayItems.push({
        i: i,
        w: bb.maxX - bb.minX,
        h: bb.maxY - bb.minY,
        offX: (bb.minX + bb.maxX) / 2,
        offY: (bb.minY + bb.maxY) / 2
      });
    }
    var byWidth = trayItems.slice().sort(function (a, b) { return b.w - a.w; });
    var rows = packTray(byWidth);
    var dividerY = (sb.maxY - sb.minY) * SCALE + BOARD_TOP + BOARD_BOTTOM + 14;
    var trayTop = dividerY + 30;
    var slots = [];
    var y = trayTop, r, x, acc;
    for (r = 0; r < rows.length; r++) {
      x = (VBW - rows[r].w) / 2;
      acc = 0;
      for (j = 0; j < rows[r].items.length; j++) {
        var it = rows[r].items[j];
        slots[it.i] = {
          x: x + acc + it.w / 2 - it.offX,
          y: y + rows[r].h / 2 - it.offY
        };
        acc += it.w + TRAY_PIECE_GAP;
      }
      y += rows[r].h + TRAY_ROW_GAP;
    }
    game.viewBoxH = Math.round(y - TRAY_ROW_GAP + 18);
    svg.setAttribute('viewBox', '0 0 ' + VBW + ' ' + game.viewBoxH);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    /* پاک‌سازی و ترسیم */
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    svg.appendChild(svgEl('rect', {
      x: 0, y: dividerY, width: VBW, height: game.viewBoxH - dividerY,
      class: 'tray-bg', 'aria-hidden': 'true'
    }));
    svg.appendChild(svgLine(12, dividerY, VBW - 12, dividerY, 'tray-line'));
    var trayLabel = svgEl('text', {
      x: VBW - TRAY_PADX, y: dividerY + 21, 'text-anchor': 'end', class: 'tray-label'
    });
    trayLabel.textContent = 'سینی قطعه‌ها';
    svg.appendChild(trayLabel);

    /* سیلوئت بیرونی */
    var silPts = [], silEdges = [];
    for (i = 0; i < shape.silhouette.length; i++) {
      silPts.push(mapPt(shape.silhouette[i]));
    }
    for (i = 0; i < silPts.length; i++) {
      silEdges.push([silPts[i], silPts[(i + 1) % silPts.length]]);
    }
    svg.appendChild(svgEl('polygon', { points: polyAttr(silPts), class: 'silhouette' }));

    /* راهنمای داخلی: فقط مرز میان قطعه‌ها (خط‌چین کم‌رنگ) */
    if (lvl.guide) {
      for (i = 0; i < shape.placements.length; i++) {
        var gp = shape.placements[i].poly;
        for (j = 0; j < gp.length; j++) {
          var a = mapPt(gp[j]);
          var b = mapPt(gp[(j + 1) % gp.length]);
          if (!isBoundaryEdge(a, b, silEdges)) {
            svg.appendChild(svgLine(a[0], a[1], b[0], b[1], 'guide-line'));
          }
        }
      }
    }

    /* قطعه‌ها */
    for (i = 0; i < shape.placements.length; i++) {
      pl = shape.placements[i];
      var tc = centroid(pl.poly);
      var p = {
        id: i,
        type: pl.piece,
        target: {
          x: boardX + tc[0] * SCALE,
          y: boardY + tc[1] * SCALE,
          angle: pl.rot,
          mirror: pl.mirror
        },
        cur: { x: slots[i].x, y: slots[i].y, angle: pl.rot, mirror: pl.mirror },
        locked: false,
        el: svgEl('polygon', {
          class: 'piece',
          fill: PALETTE[i % PALETTE.length],
          'aria-label': PIECE_FA[pl.piece]
        })
      };
      renderPiece(p);
      bindPiece(p);
      svg.appendChild(p.el);
      game.pieces.push(p);
    }

    levelLabel.textContent = 'سطح ' + faNum(idx + 1) + ' از ' + faNum(LEVELS.length) +
      ' — ' + shape.fa + (lvl.guide ? ' (با خط راهنما)' : ' (بدون خط راهنما)');
    updateProgress();
    updateButtons();
  }

  /* ---------- پایان سطح / خلاصهٔ نهایی (خنثی) ---------- */
  function showLevelDone() {
    var last = game.levelIndex === LEVELS.length - 1;
    if (!last) {
      overlayTitle.textContent = 'شکل کامل شد';
      overlayText.textContent = 'همهٔ قطعه‌ها در جای خود نشستند.';
      overlayBtn.textContent = 'سطح بعد';
      overlayBtn.onclick = function () {
        saveLevel(game.levelIndex + 1);
        loadLevel(game.levelIndex + 1);
      };
    } else {
      overlayTitle.textContent = 'همهٔ سطوح کامل شد';
      overlayText.textContent = 'هر ' + faNum(LEVELS.length) + ' شکل کامل شد. اگر دوست داری، از اول شروع کن.';
      overlayBtn.textContent = 'دوباره';
      overlayBtn.onclick = function () {
        saveLevel(0);
        loadLevel(0);
      };
    }
    overlay.hidden = false;
  }

  /* ---------- localStorage (فقط با پیشوند tangram-fa-) ---------- */
  function saveLevel(i) {
    try { window.localStorage.setItem(LS_KEY, String(i)); } catch (err) { /* بی‌اهمیت */ }
  }
  function readLevel() {
    try {
      var v = parseInt(window.localStorage.getItem(LS_KEY) || '0', 10);
      if (v >= 0 && v < LEVELS.length) return v;
    } catch (err) { /* بی‌اهمیت */ }
    return 0;
  }

  /* ---------- راه‌اندازی ---------- */
  if (svg && btnRotate && btnFlip && btnReset && overlayBtn) {
    btnRotate.addEventListener('click', function () {
      var p = selectedPiece();
      if (!p || p.locked) return;
      p.cur.angle = (p.cur.angle + ROT_STEP) % 360;
      renderPiece(p);
      checkSnap(p);
    });

    btnFlip.addEventListener('click', function () {
      var p = selectedPiece();
      if (!p || p.locked || p.type !== 'para') return;
      p.cur.mirror = !p.cur.mirror;
      renderPiece(p);
      checkSnap(p);
    });

    btnReset.addEventListener('click', function () {
      loadLevel(game.levelIndex);
    });

    loadLevel(readLevel());
  }
}());

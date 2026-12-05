(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(v) {
    return String(v).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[+d];
    });
  }

  var SILHOUETTE = [
    [0.0, 0.0], [4.0, 0.0], [4.0, 4.0], [0.0, 4.0]
  ];

  var SHAPES = {
    square4: {
      fa: 'خانه',
      silhouette: SILHOUETTE,
      placements: [
        { piece: 'large', rot: 0, mirror: false, poly: [[0.0, 0.0], [4.0, 0.0], [2.0, 2.0]] },
        { piece: 'large', rot: 90, mirror: false, poly: [[4.0, 0.0], [4.0, 4.0], [2.0, 2.0]] },
        { piece: 'large', rot: 180, mirror: false, poly: [[4.0, 4.0], [0.0, 4.0], [2.0, 2.0]] },
        { piece: 'large', rot: 270, mirror: false, poly: [[0.0, 4.0], [0.0, 0.0], [2.0, 2.0]] }
      ]
    },
    square8: {
      fa: 'خانه',
      silhouette: SILHOUETTE,
      placements: [
        { piece: 'large', rot: 0, mirror: false, poly: [[0.0, 0.0], [4.0, 0.0], [2.0, 2.0]] },
        { piece: 'large', rot: 90, mirror: false, poly: [[4.0, 0.0], [4.0, 4.0], [2.0, 2.0]] },
        { piece: 'medium', rot: 270, mirror: false, poly: [[0.0, 4.0], [0.0, 2.0], [2.0, 4.0]] },
        { piece: 'para', rot: 180, mirror: false, poly: [[4.0, 4.0], [2.0, 4.0], [1.0, 3.0], [3.0, 3.0]] },
        { piece: 'small', rot: 180, mirror: false, poly: [[3.0, 3.0], [1.0, 3.0], [2.0, 2.0]] },
        { piece: 'small', rot: 270, mirror: false, poly: [[0.0, 2.0], [0.0, 0.0], [1.0, 1.0]] },
        { piece: 'small', rot: 270, mirror: false, poly: [[1.0, 1.0], [2.0, 2.0], [1.0, 3.0]] },
        { piece: 'small', rot: 90, mirror: false, poly: [[1.0, 1.0], [0.0, 2.0], [1.0, 3.0]] }
      ]
    },
    square12: {
      fa: 'خانه',
      silhouette: SILHOUETTE,
      placements: [
        { piece: 'medium', rot: 90, mirror: false, poly: [[0.0, 0.0], [2.0, 0.0], [2.0, 2.0]] },
        { piece: 'medium', rot: 270, mirror: false, poly: [[0.0, 0.0], [0.0, 2.0], [2.0, 2.0]] },
        { piece: 'small', rot: 0, mirror: false, poly: [[2.0, 0.0], [4.0, 0.0], [3.0, 1.0]] },
        { piece: 'small', rot: 90, mirror: false, poly: [[4.0, 0.0], [4.0, 2.0], [3.0, 1.0]] },
        { piece: 'small', rot: 180, mirror: false, poly: [[4.0, 2.0], [2.0, 2.0], [3.0, 1.0]] },
        { piece: 'small', rot: 270, mirror: false, poly: [[2.0, 2.0], [2.0, 0.0], [3.0, 1.0]] },
        { piece: 'small', rot: 0, mirror: false, poly: [[0.0, 2.0], [2.0, 2.0], [1.0, 3.0]] },
        { piece: 'small', rot: 90, mirror: false, poly: [[2.0, 2.0], [2.0, 4.0], [1.0, 3.0]] },
        { piece: 'small', rot: 180, mirror: false, poly: [[2.0, 4.0], [0.0, 4.0], [1.0, 3.0]] },
        { piece: 'small', rot: 270, mirror: false, poly: [[0.0, 4.0], [0.0, 2.0], [1.0, 3.0]] },
        { piece: 'medium', rot: 90, mirror: false, poly: [[2.0, 2.0], [4.0, 2.0], [4.0, 4.0]] },
        { piece: 'medium', rot: 270, mirror: false, poly: [[2.0, 2.0], [2.0, 4.0], [4.0, 4.0]] }
      ]
    }
  };

  var LEVELS = [
    { shape: 'square4', guide: true, rotate: false },
    { shape: 'square4', guide: false, rotate: false },
    { shape: 'square8', guide: true, rotate: true },
    { shape: 'square8', guide: false, rotate: true },
    { shape: 'square12', guide: true, rotate: true },
    { shape: 'square12', guide: false, rotate: true }
  ];

  var SQRT2 = Math.SQRT2;
  var CANON = {
    large: [[0, 0], [4, 0], [2, 2]],
    medium: [[0, 0], [2, 0], [0, 2]],
    small: [[0, 0], [2, 0], [1, 1]],
    square: [[0, 0], [SQRT2, 0], [SQRT2, SQRT2], [0, SQRT2]],
    para: [[0, 0], [2, 0], [3, 1], [1, 1]]
  };
  var SYM = { large: 360, medium: 360, small: 360, square: 90, para: 180 };
  var PIECE_FA = {
    large: 'مثلث بزرگ', medium: 'مثلث میانی', small: 'مثلث کوچک',
    square: 'مربع', para: 'متوازی‌الاضلاع'
  };

  var PALETTE = [
    '#E0AF6B', '#D68F4C', '#C0705F', '#A693C9',
    '#86A0C2', '#93B48B', '#7BA3A6', '#C9A0B8',
    '#B5A26E', '#8FB0A0', '#C28484', '#9BB2C9'
  ];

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

  function isBoundaryEdge(a, b, silEdges) {
    for (var i = 0; i < silEdges.length; i++) {
      if (segOnSeg(a, b, silEdges[i][0], silEdges[i][1])) return true;
    }
    return false;
  }

  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    var k;
    for (k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, attrs[k]); }
    return el;
  }

  function htmlEl(name, className) {
    var el = document.createElement(name);
    if (className) el.className = className;
    return el;
  }

  function svgLine(x1, y1, x2, y2, cls) {
    return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: cls });
  }

  function buildPayload(input) {
    var data = input || {};
    var levelsDone = data.levelsDone;
    return {
      schema_version: 1,
      game_slug: 'tangram-fa',
      level_index: levelsDone,
      end_state: 'completed',
      score_raw: levelsDone,
      age_years: data.ageYears === null || data.ageYears === undefined ? null : data.ageYears,
      metrics: {
        tg_levels_done: levelsDone,
        tg_pieces_total: data.piecesTotal,
        tg_pieces_placed: data.piecesPlaced,
        passed: 1
      }
    };
  }

  var TangramCore = {
    LEVELS: LEVELS,
    SHAPES: SHAPES,
    buildPayload: buildPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TangramCore;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  var AGE_KEY = 'tangram-fa-age';

  function readStoredAge() {
    try {
      var raw = window.localStorage.getItem(AGE_KEY);
      var value = raw === null ? NaN : parseInt(raw, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (err) {
      return null;
    }
  }

  function storeAge(age) {
    try {
      window.localStorage.setItem(AGE_KEY, String(age));
    } catch (err) {
      return;
    }
  }

  function readAgeFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search).get('age');
      var value = q === null ? NaN : parseInt(q, 10);
      return value >= 3 && value <= 15 ? value : null;
    } catch (err) {
      return null;
    }
  }

  var CHILD_AGE = readAgeFromUrl();
  if (CHILD_AGE !== null) {
    storeAge(CHILD_AGE);
  } else {
    CHILD_AGE = readStoredAge();
  }

  var svg = document.getElementById('board');
  var levelLabel = document.getElementById('level-label');
  var progressEl = document.getElementById('progress');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var mapLevel = document.getElementById('tangram-map-level');
  var btnRotate = document.getElementById('btn-rotate');
  var btnFlip = document.getElementById('btn-flip');
  var btnReset = document.getElementById('btn-reset');
  var openScreen = document.getElementById('tangram-open');
  var startBtn = document.getElementById('tangram-start');
  var mapOpen = document.getElementById('tangram-map-open');
  var finishScreen = document.getElementById('tangram-finish');
  var mapFinish = document.getElementById('tangram-map-finish');
  var againBtn = document.getElementById('tangram-finish-again');

  var game = {
    levelIndex: 0,
    rotateOn: false,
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

  function makeStar(filled) {
    var svgNode = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
    var path = svgEl('path', {
      d: 'M12 2.2l2.9 6.1 6.7.7-5 4.5 1.4 6.6-6-3.4-6 3.4 1.4-6.6-5-4.5 6.7-.7z',
      fill: filled ? '#E4AA46' : 'none',
      stroke: '#153E50',
      'stroke-width': '1.6',
      'stroke-linejoin': 'round'
    });
    svgNode.appendChild(path);
    return svgNode;
  }

  var pendingAction = null;

  function renderMap(container, doneCount, curIndex) {
    while (container.firstChild) container.removeChild(container.firstChild);
    var row = htmlEl('div', 'play-map__row');
    row.setAttribute('aria-hidden', 'true');
    var cap = htmlEl('p', 'play-map__cap');
    cap.textContent = 'مسیر مراحل امروز';
    for (var i = 0; i < LEVELS.length; i++) {
      if (i > 0) {
        var trail = htmlEl('span', 'play-map__trail');
        row.appendChild(trail);
      }
      var node = htmlEl('span');
      if (i === curIndex) {
        node.className = 'play-map__node play-map__node--cur';
        node.appendChild(makeStar(false));
      } else if (i < doneCount) {
        node.className = 'play-map__node play-map__node--done';
        node.appendChild(makeStar(true));
      } else {
        node.className = 'play-map__node play-map__node--lock';
        var dot = htmlEl('span', 'play-map__glyph-dot');
        node.appendChild(dot);
      }
      row.appendChild(node);
    }
    var sr = htmlEl('p', 'play-sr');
    sr.textContent = 'مرحلهٔ ' + faNum(Math.min(doneCount + 1, LEVELS.length)) + ' از ' + faNum(LEVELS.length);
    container.appendChild(cap);
    container.appendChild(row);
    container.appendChild(sr);
  }

  function readProgress() {
    try {
      var v = parseInt(window.localStorage.getItem(LS_KEY) || '0', 10);
      if (v >= 0 && v <= LEVELS.length) return v;
    } catch (err) {
      return 0;
    }
    return 0;
  }

  function saveProgress(value) {
    try {
      window.localStorage.setItem(LS_KEY, String(value));
    } catch (err) {
      return;
    }
  }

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
    btnRotate.disabled = !game.rotateOn || !p || p.locked;
    btnFlip.disabled = !game.rotateOn || !p || p.locked || p.type !== 'para';
  }

  function updateProgress() {
    progressEl.textContent = 'قطعه‌های جاافتاده: ' + faNum(game.lockedCount) +
      ' از ' + faNum(game.pieces.length);
  }

  function checkSnap(p) {
    if (p.locked || game.drag) return false;
    var rect = svg.getBoundingClientRect();
    if (!rect.width) return false;
    var k = rect.width / VBW;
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

  function onPieceDown(e, p) {
    if (p.locked || game.drag) return;
    e.preventDefault();
    select(p.id);
    var pt = toSvg(e);
    game.drag = { piece: p, pointerId: e.pointerId, dx: p.cur.x - pt[0], dy: p.cur.y - pt[1] };
    try { p.el.setPointerCapture(e.pointerId); } catch (err) { return; }
    svg.appendChild(p.el);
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
    try { d.piece.el.releasePointerCapture(e.pointerId); } catch (err) { return; }
    checkSnap(d.piece);
  }

  function bindPiece(p) {
    p.el.addEventListener('pointerdown', function (e) { onPieceDown(e, p); });
    p.el.addEventListener('pointermove', function (e) { onPieceMove(e); });
    p.el.addEventListener('pointerup', function (e) { onPieceUp(e); });
    p.el.addEventListener('pointercancel', function (e) { onPieceUp(e); });
  }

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

  function loadLevel(idx) {
    var lvl = LEVELS[idx];
    var shape = SHAPES[lvl.shape];
    var i, j;

    game.levelIndex = idx;
    game.rotateOn = lvl.rotate;
    game.pieces = [];
    game.lockedCount = 0;
    game.selectedId = -1;
    game.drag = null;
    overlay.hidden = true;

    var sb = bboxOf(shape.silhouette);
    var boardX = (VBW - (sb.maxX - sb.minX) * SCALE) / 2 - sb.minX * SCALE;
    var boardY = BOARD_TOP - sb.minY * SCALE;
    function mapPt(p) { return [boardX + p[0] * SCALE, boardY + p[1] * SCALE]; }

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

    var silPts = [], silEdges = [];
    for (i = 0; i < shape.silhouette.length; i++) {
      silPts.push(mapPt(shape.silhouette[i]));
    }
    for (i = 0; i < silPts.length; i++) {
      silEdges.push([silPts[i], silPts[(i + 1) % silPts.length]]);
    }
    svg.appendChild(svgEl('polygon', { points: polyAttr(silPts), class: 'silhouette' }));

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

    levelLabel.textContent = 'مرحلهٔ ' + faNum(idx + 1) + ' از ' + faNum(LEVELS.length) +
      ' — ' + shape.fa + ' با ' + faNum(shape.placements.length) + ' قطعه' +
      (lvl.guide ? ' (با خط راهنما)' : ' (بدون خط راهنما)') +
      (lvl.rotate ? ' — چرخش روشن' : ' — چرخش خاموش');
    updateProgress();
    updateButtons();
  }

  function showLevelDone() {
    var doneCount = readProgress();
    if (game.levelIndex + 1 > doneCount) {
      saveProgress(game.levelIndex + 1);
      doneCount = game.levelIndex + 1;
    }
    var last = game.levelIndex === LEVELS.length - 1;
    renderMap(mapLevel, doneCount, last ? -1 : game.levelIndex + 1);
    if (!last) {
      overlayTitle.textContent = 'شکل کامل شد';
      overlayText.textContent = 'همهٔ قطعه‌ها در جای خود نشستند.';
      overlayBtn.textContent = 'ادامه';
      pendingAction = function () {
        loadLevel(game.levelIndex + 1);
      };
    } else {
      overlayTitle.textContent = 'شکل کامل شد';
      overlayText.textContent = 'این هم آخرین مرحله؛ همهٔ ' + faNum(LEVELS.length) + ' مرحله کامل شد.';
      overlayBtn.textContent = 'پایان';
      pendingAction = showFinish;
    }
    overlay.hidden = false;
  }

  function showFinish() {
    window.ArcadeBridge && window.ArcadeBridge.report(TangramCore.buildPayload({
      levelsDone: game.levelIndex + 1,
      piecesTotal: game.pieces.length,
      piecesPlaced: game.lockedCount,
      ageYears: CHILD_AGE
    }));
    overlay.hidden = true;
    renderMap(mapFinish, LEVELS.length, -1);
    finishScreen.hidden = false;
  }

  function beginRun(startLevel) {
    openScreen.hidden = true;
    finishScreen.hidden = true;
    overlay.hidden = true;
    loadLevel(startLevel);
  }

  if (svg && btnRotate && btnFlip && btnReset && overlayBtn && startBtn && againBtn) {
    btnRotate.addEventListener('click', function () {
      var p = selectedPiece();
      if (!p || p.locked || !game.rotateOn) return;
      p.cur.angle = (p.cur.angle + ROT_STEP) % 360;
      renderPiece(p);
      checkSnap(p);
    });

    btnFlip.addEventListener('click', function () {
      var p = selectedPiece();
      if (!p || p.locked || !game.rotateOn || p.type !== 'para') return;
      p.cur.mirror = !p.cur.mirror;
      renderPiece(p);
      checkSnap(p);
    });

    btnReset.addEventListener('click', function () {
      loadLevel(game.levelIndex);
    });

    overlayBtn.addEventListener('click', function () {
      if (pendingAction) {
        var action = pendingAction;
        pendingAction = null;
        action();
      }
    });

    startBtn.addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      beginRun(Math.min(readProgress(), LEVELS.length - 1));
    });

    againBtn.addEventListener('click', function () {
      window.ArcadeBridge && window.ArcadeBridge.begin();
      beginRun(0);
    });

    loadLevel(Math.min(readProgress(), LEVELS.length - 1));
    renderMap(mapOpen, readProgress(), Math.min(readProgress(), LEVELS.length - 1));
  }
}());

/* frog-scene.js — صحنهٔ بوم «پرش قورباغه» (arcade/frog-memory-fa)
   پورت وفادارِ خط‌به‌خط از منبع AGPL-3.0 با اجازهٔ کارفرما (موج ۱.۲۷.۱۶۳):
     · components/scene/pond.ts  — برکهٔ ممفیس، نیلوفرها، نی و سنگ و شکوفه (۲۵۴ خط)
     · components/scene/frog.ts  — قورباغهٔ طلایی رویه‌ای با اندام رَجدار (۲۰۸ خط)
     · components/scene/engine.ts — کلاس FrogPondScene و حلقهٔ rAF (۲۹۸ خط)
     · hooks/useFrogEngine.ts — تابع jumpDuration (مدت پرش از فاصلهٔ دو نیلوفر)
   منبع: https://github.com/loethen/freefocusgames @ 4b413da (AGPL-3.0)
   سند مبدأ: docs/provenance/frog-memory-fa-source.md
   همهٔ ثابت‌ها، منحنی‌ها و ترتیب ترسیم عین منبع است؛ نام‌ها همان نام‌های منبع‌اند. */
(function () {
  "use strict";

  /* ───────────────────────── pond.ts ───────────────────────── */

  // Memphis-style pond in a fresh, light palette: pale water, soft slate outlines and pale offset shadows.
  var INK = "#3c4656";
  var SHADOW = "rgba(60, 70, 86, 0.16)";
  var COLORS = {
    waterTop: "#e4f5f3",
    waterBottom: "#c9e8ec",
    pad: "#a6d78f",
    padEdge: "#86c07a",
    cue: "#fbe3a1",
    wrong: "#f6b0a0",
    reed: "#bfe0ab",
    cattail: "#d9b48a",
    stone: "#ebe4d4",
    lilac: "#cfc3ec",
    pink: "#f7c6d4",
    yellow: "#fbe3a1",
    blue: "#a9d2ef",
    white: "#ffffff"
  };

  // Round things lying flat on the water are seen from above at an angle, so they are squashed vertically.
  var PAD_TILT = 0.72;

  // Small deterministic generator so the static background looks the same on every redraw.
  function seeded(seed) {
    var a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Blends two hex colours; t = 0 gives a, t = 1 gives b.
  function mix(a, b, t) {
    var na = parseInt(a.slice(1), 16);
    var nb = parseInt(b.slice(1), 16);
    var ch = function (shift) {
      return Math.round(((na >> shift) & 255) * (1 - t) + ((nb >> shift) & 255) * t);
    };
    return "rgb(" + ch(16) + ", " + ch(8) + ", " + ch(0) + ")";
  }

  function inked(ctx, fill, lineWidth) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth === undefined ? 2.5 : lineWidth;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  // ── Static background ──

  function drawReeds(ctx, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip, 1);
    var blades = [
      { dx: -0.2, h: 1.0, lean: -0.35 },
      { dx: 0.05, h: 1.35, lean: 0.1 },
      { dx: 0.3, h: 0.85, lean: 0.4 }
    ];
    // Cattail stem behind the blades.
    ctx.beginPath();
    ctx.moveTo(0.12 * s, 0);
    ctx.quadraticCurveTo(0.16 * s, -0.8 * s, 0.24 * s, -1.5 * s);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0.23 * s, -1.38 * s, 0.07 * s, 0.2 * s, 0.1, 0, Math.PI * 2);
    inked(ctx, COLORS.cattail, 2);
    for (var i = 0; i < blades.length; i++) {
      var b = blades[i];
      var bx = b.dx * s;
      var tipX = bx + b.lean * s;
      var tipY = -b.h * s;
      ctx.beginPath();
      ctx.moveTo(bx - 0.07 * s, 0);
      ctx.quadraticCurveTo(bx - 0.06 * s + b.lean * s * 0.3, tipY * 0.55, tipX, tipY);
      ctx.quadraticCurveTo(bx + 0.08 * s + b.lean * s * 0.3, tipY * 0.5, bx + 0.08 * s, 0);
      ctx.closePath();
      inked(ctx, COLORS.reed, 2);
    }
    ctx.restore();
  }

  function drawStone(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 4, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = SHADOW;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
    inked(ctx, color, 2);
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.2, r * 0.25, r * 0.12, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fill();
  }

  function drawBlossom(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.scale(1, PAD_TILT);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(s * 0.5, 0, s * 0.5, s * 0.22, 0, 0, Math.PI * 2);
      ctx.restore();
      inked(ctx, COLORS.pink, 1.8);
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.24, s * 0.24 * PAD_TILT, 0, 0, Math.PI * 2);
    inked(ctx, COLORS.yellow, 1.8);
    ctx.restore();
  }

  // Draws the water and the shore details into the cached background layer.
  function drawPond(ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, COLORS.waterTop);
    g.addColorStop(1, COLORS.waterBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    var rand = seeded(7);
    var unit = Math.min(w, h);

    // Soft light streaks on the water surface.
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    for (var i = 0; i < 16; i++) {
      var x = rand() * w;
      var y = rand() * h;
      var len = unit * (0.04 + rand() * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.25, y - 3, x + len * 0.5, y);
      ctx.quadraticCurveTo(x + len * 0.75, y + 3, x + len, y);
      ctx.stroke();
    }

    // A sprinkle of pastel Memphis dots and rings, kept faint so they never compete with the pads.
    var confetti = [COLORS.lilac, COLORS.yellow, COLORS.pink, COLORS.blue];
    for (var j = 0; j < 10; j++) {
      var cx = rand() * w;
      var cy = rand() * h;
      var r = unit * (0.006 + rand() * 0.008);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * PAD_TILT, 0, 0, Math.PI * 2);
      if (j % 2 === 0) {
        ctx.fillStyle = confetti[j % confetti.length];
        ctx.fill();
      } else {
        ctx.lineWidth = 2;
        ctx.strokeStyle = confetti[j % confetti.length];
        ctx.stroke();
      }
    }

    // Shore details live in the corners, away from every pad position.
    var s = unit * 0.11;
    drawStone(ctx, -s * 0.1, h * 0.58, s * 0.55, COLORS.stone);
    drawStone(ctx, s * 0.3, h * 0.64, s * 0.32, COLORS.lilac);
    drawStone(ctx, w + s * 0.05, h * 0.3, s * 0.5, COLORS.stone);
    drawReeds(ctx, s * 0.35, h + s * 0.1, s, 1);
    drawReeds(ctx, w - s * 0.3, h + s * 0.1, s * 0.8, -1);
    drawBlossom(ctx, w - s * 0.55, h * 0.06, s * 0.28);
    drawBlossom(ctx, s * 0.45, h * 0.05, s * 0.22);
  }

  // ── Lily pads ──

  function padPath(ctx, x, y, r, notch) {
    var gap = 0.32;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * PAD_TILT, 0, notch + gap, notch - gap + Math.PI * 2);
    ctx.lineTo(x, y);
    ctx.closePath();
  }

  function drawPadShadow(ctx, x, y, r) {
    ctx.beginPath();
    ctx.ellipse(x + r * 0.08, y + r * 0.16, r, r * PAD_TILT, 0, 0, Math.PI * 2);
    ctx.fillStyle = SHADOW;
    ctx.fill();
  }

  function drawPad(ctx, x, y, r, look) {
    var ry = r * PAD_TILT;
    if (look.cue > 0) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.22, ry * 1.22, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(251, 227, 161, " + (0.75 * look.cue) + ")";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(232, 184, 74, " + look.cue + ")";
      ctx.stroke();
    }

    var top = look.wrong > 0 ? mix(COLORS.pad, COLORS.wrong, look.wrong) : COLORS.pad;
    var edge = look.wrong > 0 ? mix(COLORS.padEdge, "#e48f7e", look.wrong) : COLORS.padEdge;
    var lw = Math.max(1.8, r * 0.045);

    // A thin darker rim underneath gives the floating pad some thickness.
    padPath(ctx, x, y + r * 0.07, r, look.notch);
    inked(ctx, edge, lw);
    padPath(ctx, x, y, r, look.notch);
    inked(ctx, top, lw);

    // Veins fan out from the centre, skipping the notch.
    ctx.save();
    padPath(ctx, x, y, r, look.notch);
    ctx.clip();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.lineCap = "round";
    for (var i = 1; i < 7; i++) {
      var a = look.notch + (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * ry * 0.78);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - ry * 0.38, r * 0.2, ry * 0.12, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fill();
    ctx.restore();
  }

  // Expanding ring on the water, used for landings and the slow ambient ripples.
  function drawRipple(ctx, x, y, r, alpha) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * PAD_TILT, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 255, 255, " + alpha + ")";
    ctx.stroke();
  }

  /* ───────────────────────── frog.ts ───────────────────────── */

  // The frog, drawn in code after the original sprite sheet: a top-down golden frog with orange
  // legs, black eyes on the sides of the head, dark red toe pads and a white sticker outline.
  var BODY = "#feb109";
  var LIMB = "#ee8a14";
  var TOE = "#a8121c";
  var EYE = "#1f1d1c";
  var STICKER = "#ffffff";
  // A faint line outside the white sticker edge so it still reads on the pale water.
  var STICKER_EDGE = "rgba(60, 70, 86, 0.28)";

  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var lerpP = function (a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  var lerpLimb = function (a, b, t) {
    return {
      joints: a.joints.map(function (p, i) { return lerpP(p, b.joints[i], t); }),
      toes: a.toes.map(function (v, i) { return lerp(v, b.toes[i], t); }),
      widths: a.widths.map(function (v, i) { return lerp(v, b.widths[i], t); })
    };
  };

  // Right-hand limbs in frog units: the frog's centre is (0, 0) and its head points to -y.
  // Sitting follows a real frog's folded hind leg; in the air the legs kick back.
  var LEG_FOLDED = {
    joints: [[0.06, 0.27], [0.36, 0.15], [0.27, 0.43], [0.46, 0.19]],
    toes: [-0.8, -0.25, 0.3],
    widths: [0.24, 0.2, 0.15, 0.09]
  };
  var LEG_KICKED = {
    joints: [[0.08, 0.26], [0.28, 0.48], [0.2, 0.74], [0.22, 0.88]],
    toes: [1.15, 1.57, 2.0],
    widths: [0.13, 0.09, 0.075, 0.065]
  };
  // Short front legs with the elbow bent back and the hand turned out beside the head.
  var ARM_PLANTED = { joints: [[0.12, -0.14], [0.25, -0.06], [0.3, -0.18]], toes: [-1.1, -0.5, 0.1], widths: [0.09, 0.075, 0.06] };
  var ARM_REACHING = { joints: [[0.12, -0.12], [0.24, -0.28], [0.23, -0.45]], toes: [-2.0, -1.57, -1.15], widths: [0.09, 0.075, 0.06] };
  var LEG_TOE = { reach: 0.08, r: 0.036 };
  var ARM_TOE = { reach: 0.06, r: 0.03 };

  function limbParts(limb, toe, side) {
    var m = function (p) { return [p[0] * side, p[1]]; };
    var parts = [];
    var pads = [];
    var end = limb.joints[limb.joints.length - 1];
    for (var k = 0; k < limb.toes.length; k++) {
      var a = limb.toes[k];
      var tip = [end[0] + Math.cos(a) * toe.reach, end[1] + Math.sin(a) * toe.reach];
      parts.push({ kind: "tube", from: m(end), to: m(tip), width: toe.r * 0.9, color: LIMB });
      pads.push({ kind: "circle", at: m(tip), r: toe.r, color: TOE });
    }
    // Each segment is a quad tapering from one joint's width to the next, with a round joint on every bend.
    for (var i = 0; i < limb.joints.length - 1; i++) {
      var ja = limb.joints[i];
      var jb = limb.joints[i + 1];
      var len = Math.hypot(jb[0] - ja[0], jb[1] - ja[1]) || 1;
      var nx = -(jb[1] - ja[1]) / len;
      var ny = (jb[0] - ja[0]) / len;
      var wa = limb.widths[i] / 2;
      var wb = limb.widths[i + 1] / 2;
      parts.push({
        kind: "poly",
        points: [
          m([ja[0] + nx * wa, ja[1] + ny * wa]),
          m([jb[0] + nx * wb, jb[1] + ny * wb]),
          m([jb[0] - nx * wb, jb[1] - ny * wb]),
          m([ja[0] - nx * wa, ja[1] - ny * wa])
        ],
        color: LIMB
      });
    }
    limb.joints.forEach(function (jt, idx) {
      parts.push({ kind: "circle", at: m(jt), r: limb.widths[idx] / 2, color: LIMB });
    });
    // Toe pads go on top so the folded haunch never hides them.
    return parts.concat(pads);
  }

  function tracePart(ctx, part) {
    ctx.beginPath();
    if (part.kind === "tube") {
      ctx.moveTo(part.from[0], part.from[1]);
      ctx.lineTo(part.to[0], part.to[1]);
    } else if (part.kind === "circle") {
      ctx.arc(part.at[0], part.at[1], part.r, 0, Math.PI * 2);
    } else if (part.kind === "poly") {
      for (var i = 0; i < part.points.length; i++) {
        if (i === 0) { ctx.moveTo(part.points[i][0], part.points[i][1]); }
        else { ctx.lineTo(part.points[i][0], part.points[i][1]); }
      }
      ctx.closePath();
    } else {
      // Teardrop body: broad, rounded head end narrowing to the rump.
      ctx.moveTo(0, -0.34);
      ctx.bezierCurveTo(0.2, -0.34, 0.28, -0.2, 0.26, -0.04);
      ctx.bezierCurveTo(0.24, 0.13, 0.1, 0.3, 0, 0.37);
      ctx.bezierCurveTo(-0.1, 0.3, -0.24, 0.13, -0.26, -0.04);
      ctx.bezierCurveTo(-0.28, -0.2, -0.2, -0.34, 0, -0.34);
      ctx.closePath();
    }
  }

  // Draws one pass over every part: outline passes thicken each part by `grow`, the last pass fills.
  function pass(ctx, parts, grow, color) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      tracePart(ctx, part);
      if (part.kind === "tube") {
        ctx.lineWidth = part.width + grow * 2;
        ctx.strokeStyle = color === null ? part.color : color;
        ctx.stroke();
      } else if (color !== null) {
        ctx.lineWidth = grow * 2;
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.fillStyle = part.color;
        ctx.fill();
      }
    }
  }

  // Soft shadow on the pad or water below the frog; it shrinks and fades as the frog rises.
  function drawFrogShadow(ctx, x, y, size, lift) {
    var k = 1 / (1 + lift / (size * 1.6));
    ctx.beginPath();
    ctx.ellipse(x + size * 0.06, y + size * 0.1, size * 0.38 * k, size * 0.32 * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(60, 70, 86, " + (0.2 * k) + ")";
    ctx.fill();
  }

  // Draws the frog centred at (x, y), about `size` pixels across when sitting, facing `pose.heading`.
  function drawFrog(ctx, x, y, size, pose) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.rotate(pose.heading);
    ctx.scale(1 + (1 - pose.squash) * 0.8, pose.squash);

    var leg = lerpLimb(LEG_FOLDED, LEG_KICKED, pose.legs);
    var arm = lerpLimb(ARM_PLANTED, ARM_REACHING, pose.arms);
    var parts = [];
    var sides = [-1, 1];
    for (var s = 0; s < sides.length; s++) {
      parts = parts.concat(limbParts(leg, LEG_TOE, sides[s]));
      parts = parts.concat(limbParts(arm, ARM_TOE, sides[s]));
    }
    // Eyes bulge from the front corners of the head, half outside the body, each with an orange lid over it.
    var body = [{ kind: "body", color: BODY }];
    var eyes = [
      { kind: "circle", at: [-0.21, -0.27], r: 0.075, color: EYE },
      { kind: "circle", at: [0.21, -0.27], r: 0.075, color: EYE }
    ];
    var lids = [
      { kind: "circle", at: [-0.18, -0.235], r: 0.07, color: LIMB },
      { kind: "circle", at: [0.18, -0.235], r: 0.07, color: LIMB }
    ];
    var all = parts.concat(eyes, body);

    // The sticker outline goes round the whole frog first, then the limbs, body, eyes and lids are filled on top.
    var px = 1 / size;
    pass(ctx, all, px * 4, STICKER_EDGE);
    pass(ctx, all, px * 3, STICKER);
    pass(ctx, parts, 0, null);
    pass(ctx, body, 0, null);
    pass(ctx, eyes, 0, null);
    pass(ctx, lids, 0, null);

    // A small glint on the visible part of each eye.
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    for (var side = 0; side < 2; side++) {
      ctx.beginPath();
      ctx.arc(sides[side] * 0.235, -0.3, 0.016, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Heading that points the frog from one screen point to another, clockwise from "up the screen".
  function headingTo(dx, dy) {
    return Math.atan2(dx, -dy);
  }

  /* ─────────────── useFrogEngine.ts: jumpDuration ─────────────── */

  // Jump duration from the distance between two pads (in % units).
  // Short hops (~10 units) → 400ms, long leaps (~80 units) → 1200ms.
  function jumpDuration(from, to) {
    var dist = Math.hypot(to.px - from.px, to.py - from.py);
    var t = Math.max(0, Math.min(1, (dist - 10) / 70));
    return Math.round(400 + t * 800);
  }

  /* ───────────────────────── engine.ts ───────────────────────── */

  // Pad radius in pixels for a play area of the given size.
  function padRadiusFor(w, h) {
    return Math.max(22, Math.min(64, w * 0.095, h * 0.12));
  }

  var CUE_MS = 900;
  var LAND_DIP_MS = 260;

  var clamp01 = function (t) { return Math.max(0, Math.min(1, t)); };
  var easeOut = function (t) { return 1 - (1 - t) * (1 - t); };
  var easeOutBack = function (t) { return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); };

  // Canvas scene for Frog Memory Leap: the pond, its lily pads and one frog that hops between them.
  // The game glue owns the rules; this class only animates what it is told.
  class FrogPondScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.bg = document.createElement("canvas");
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.pads = new Map();
      this.frogPad = null;
      this.hintPad = null;
      this.heading = 0;
      this.hop = null;
      this.popAt = -Infinity;
      this.ripples = [];
      this.nextAmbientRipple = 0;
      this.ambientHops = false;
      this.nextAmbientHop = 0;
      this.raf = 0;
      this.frame = this.frame.bind(this);
      this.raf = requestAnimationFrame(this.frame);
    }

    destroy() {
      cancelAnimationFrame(this.raf);
    }

    resize(w, h) {
      if (w <= 0 || h <= 0) { return; }
      this.w = w;
      this.h = h;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      var targets = [this.canvas, this.bg];
      for (var i = 0; i < targets.length; i++) {
        targets[i].width = Math.round(w * this.dpr);
        targets[i].height = Math.round(h * this.dpr);
      }
      var bctx = this.bg.getContext("2d");
      bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      drawPond(bctx, w, h);
    }

    // Replaces the pads on the pond and clears every mark.
    setPads(pads) {
      this.pads.clear();
      for (var i = 0; i < pads.length; i++) {
        var pos = pads[i];
        this.pads.set(pos.id, {
          pos: pos,
          notch: -Math.PI / 2 + ((pos.id * 2.3) % 1.6) - 0.8,
          phase: pos.id * 1.7,
          cueAt: -Infinity,
          wrongAt: -Infinity,
          landAt: -Infinity
        });
      }
      this.hop = null;
      this.hintPad = null;
    }

    // Puts the frog on a pad without a jump; `pop` makes it reappear with a small bounce.
    placeFrog(padId, pop) {
      this.hop = null;
      this.frogPad = padId;
      if (pop) { this.popAt = performance.now(); }
    }

    // Hops to a pad over `duration` ms; with `cue`, the pad glows as the frog lands.
    hopTo(padId, duration, cue) {
      var now = performance.now();
      // A hop still in flight is finished on the spot, so quick taps never fall behind.
      if (this.hop) {
        this.frogPad = this.hop.to;
        this.heading = this.hop.toHeading;
      }
      if (this.frogPad === null || this.frogPad === padId) {
        this.frogPad = padId;
        return;
      }
      var a = this.center(this.frogPad, now);
      var b = this.center(padId, now);
      var toHeading = headingTo(b.x - a.x, b.y - a.y);
      // Turn the short way round.
      var turn = Math.atan2(Math.sin(toHeading - this.heading), Math.cos(toHeading - this.heading));
      this.hop = {
        from: this.frogPad,
        to: padId,
        start: now,
        duration: duration,
        cue: cue === true,
        landed: false,
        fromHeading: this.heading,
        toHeading: this.heading + turn
      };
    }

    cue(padId) {
      var pad = this.pads.get(padId);
      if (pad) { pad.cueAt = performance.now(); }
    }

    markWrong(padId) {
      var pad = this.pads.get(padId);
      if (pad) { pad.wrongAt = performance.now(); }
    }

    // Keeps a pad gently glowing until the pads change, to show where the frog should have gone.
    showHint(padId) {
      this.hintPad = padId;
    }

    // On the start screen the frog hops about by itself.
    setAmbientHops(on) {
      this.ambientHops = on;
      this.nextAmbientHop = performance.now() + 1200;
    }

    radius() {
      return padRadiusFor(this.w, this.h);
    }

    center(padId, now) {
      var pad = this.pads.get(padId);
      if (!pad) { return { x: this.w / 2, y: this.h / 2 }; }
      var bob = Math.sin(now / 1500 + pad.phase) * 1.2;
      var dip = now - pad.landAt < LAND_DIP_MS ? Math.sin(((now - pad.landAt) / LAND_DIP_MS) * Math.PI) * 3 : 0;
      return { x: (pad.pos.px / 100) * this.w, y: (pad.pos.py / 100) * this.h + bob + dip };
    }

    land(hop, now) {
      hop.landed = true;
      var pad = this.pads.get(hop.to);
      if (!pad) { return; }
      pad.landAt = now;
      if (hop.cue) { pad.cueAt = now; }
      var c = this.center(hop.to, now);
      var r = this.radius();
      this.ripples.push({ x: c.x, y: c.y + r * 0.05, r: r * 0.95, start: now, life: 700, grow: r * 0.55, alpha: 0.9 });
    }

    updateAmbient(now) {
      if (now > this.nextAmbientRipple) {
        var r = this.radius();
        this.ripples.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: r * 0.2,
          start: now,
          life: 2600,
          grow: r * 0.7,
          alpha: 0.45
        });
        this.nextAmbientRipple = now + 1800 + Math.random() * 1600;
      }
      if (this.ambientHops && !this.hop && this.frogPad !== null && now > this.nextAmbientHop && this.pads.size > 1) {
        var others = [];
        this.pads.forEach(function (p, id) { if (id !== null) { others.push(id); } });
        var fromPad = this.frogPad;
        others = others.filter(function (id) { return id !== fromPad; });
        var to = others[Math.floor(Math.random() * others.length)];
        this.hopTo(to, jumpDuration(this.pads.get(fromPad).pos, this.pads.get(to).pos));
        this.nextAmbientHop = now + 2600 + Math.random() * 1800;
      }
    }

    // Works out where the frog is and how it is posed: crouch and turn, flight arc, then landing squash.
    // The legs blend continuously between folded and kicked out, so the motion stays smooth.
    frogState(now) {
      var r = this.radius();
      var pose = {
        heading: this.heading,
        squash: 1 + Math.sin(now / 280) * 0.012,
        legs: 0,
        arms: 0
      };
      var scale = 1;
      var pop = (now - this.popAt) / 280;
      if (pop < 1) { scale = 0.5 + 0.5 * easeOutBack(clamp01(pop)); }

      var hop = this.hop;
      if (!hop) {
        var c = this.frogPad === null ? { x: this.w / 2, y: this.h / 2 } : this.center(this.frogPad, now);
        return { x: c.x, ground: c.y, lift: 0, pose: pose, scale: scale };
      }

      var a = this.center(hop.from, now);
      var b = this.center(hop.to, now);
      var crouch = Math.min(hop.duration * 0.22, 180);
      var landing = Math.min(hop.duration * 0.22, 170);
      var air = hop.duration - crouch - landing;
      var t = now - hop.start;

      if (t < crouch) {
        var k = easeOut(t / crouch);
        pose.squash = 1 - 0.16 * k;
        pose.heading = lerp(hop.fromHeading, hop.toHeading, k);
        return { x: a.x, ground: a.y, lift: 0, pose: pose, scale: scale };
      }

      if (t < crouch + air) {
        var kAir = (t - crouch) / air;
        var along = kAir * 0.75 + kAir * kAir * (3 - 2 * kAir) * 0.25;
        var dist = Math.hypot(b.x - a.x, b.y - a.y);
        var height = Math.min(dist * 0.32 + r * 0.35, r * 2.4);
        // Legs snap out on take-off, stay stretched, then gather in before touchdown.
        pose.legs = kAir < 0.18 ? easeOut(kAir / 0.18) : kAir < 0.6 ? 1 : lerp(1, 0.3, easeOut((kAir - 0.6) / 0.4));
        pose.arms = clamp01((kAir - 0.1) / 0.5);
        pose.squash = kAir < 0.5 ? lerp(1.12, 1, kAir / 0.5) : lerp(1, 1.03, (kAir - 0.5) / 0.5);
        pose.heading = hop.toHeading;
        return {
          x: lerp(a.x, b.x, along),
          ground: lerp(a.y, b.y, along),
          lift: 4 * height * kAir * (1 - kAir),
          pose: pose,
          // Seen from above, height reads as the frog growing towards the viewer.
          scale: scale * (1 + 0.2 * Math.sin(Math.PI * kAir))
        };
      }

      if (!hop.landed) { this.land(hop, now); }
      var kLand = clamp01((t - crouch - air) / landing);
      pose.squash = kLand < 0.35 ? lerp(1.03, 0.84, kLand / 0.35) : lerp(0.84, 1, easeOutBack((kLand - 0.35) / 0.65));
      pose.legs = lerp(0.3, 0, easeOut(clamp01(kLand / 0.6)));
      pose.arms = lerp(1, 0, clamp01(kLand / 0.5));
      pose.heading = hop.toHeading;
      if (kLand >= 1) {
        this.frogPad = hop.to;
        this.heading = hop.toHeading;
        this.hop = null;
      }
      return { x: b.x, ground: b.y, lift: 0, pose: pose, scale: scale };
    }

    frame(now) {
      this.raf = requestAnimationFrame(this.frame);
      if (!this.w) { return; }
      var ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.bg, 0, 0);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.updateAmbient(now);
      var frog = this.frogState(now);
      var r = this.radius();

      // Ripples sit on the water, under the pads.
      this.ripples = this.ripples.filter(function (rp) { return now - rp.start < rp.life; });
      for (var i = 0; i < this.ripples.length; i++) {
        var rp = this.ripples[i];
        var k = (now - rp.start) / rp.life;
        drawRipple(ctx, rp.x, rp.y, rp.r + rp.grow * easeOut(k), rp.alpha * (1 - k));
      }

      var self = this;
      this.pads.forEach(function (pad, id) {
        var c = self.center(id, now);
        var wrongK = now - pad.wrongAt;
        var shake = wrongK < 420 ? Math.sin(wrongK / 28) * 4 * (1 - wrongK / 420) : 0;
        drawPadShadow(ctx, c.x + shake, c.y, r);
        drawPad(ctx, c.x + shake, c.y, r, {
          notch: pad.notch,
          cue: id === self.hintPad ? 0.65 + 0.35 * Math.sin(now / 220) : clamp01(1 - (now - pad.cueAt) / CUE_MS),
          wrong: Number.isFinite(pad.wrongAt) ? clamp01(wrongK / 150) : 0
        });
      });

      var size = r * 1.05 * frog.scale;
      drawFrogShadow(ctx, frog.x, frog.ground, size, frog.lift);
      drawFrog(ctx, frog.x, frog.ground - frog.lift, size, frog.pose);
    }
  }

  window.FrogSceneLib = {
    FrogPondScene: FrogPondScene,
    padRadiusFor: padRadiusFor,
    jumpDuration: jumpDuration,
    headingTo: headingTo,
    PAD_TILT: PAD_TILT,
    INK: INK,
    COLORS: COLORS,
    drawPond: drawPond,
    drawFrog: drawFrog
  };
})();

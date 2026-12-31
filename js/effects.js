/* Анимированные заклинания, частицы, снаряды и экранные эффекты. */
(function () {
  'use strict';

  var particles = [];
  var projectiles = [];
  var floaters = [];
  var rings = [];
  var shakeAmount = 0;
  var flashAlpha = 0;
  var flashColor = '#ffffff';
  var TAU = Math.PI * 2;

  function random(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Every named spell has its own silhouette. Colors and owner variants still
  // make repeated spells from different characters feel different.
  var SPELL_STYLES = {
    expelliarmus: 'disarm', stupefy: 'stun', patronum: 'patronus',
    leviosa: 'feather', expelliarmus_max: 'disarm_max',
    obliviate: 'spiral', protego: 'shield', petrificus: 'ice',
    flagrate: 'fire_spiral', lashcorpus: 'whip', ferula: 'rod',
    stupefy_max: 'storm', sectum: 'blade', incendio: 'fire',
    crucio: 'thorn', bombarda: 'bomb', sectum_max: 'greatsword',
    fire: 'fireball', protego_max: 'shield_max', phoenix: 'phoenix',
    evanesco: 'mist', fidelio: 'fidelio', muffliato: 'sound',
    transfiguration: 'rune', piertotum: 'armor',
    transfiguration_max: 'rune_max', avada: 'death', avada_max: 'death_max',
    inferi: 'inferi', lashcorpus_max: 'whip_max',
  };

  function styleFor(spell) {
    if (!spell) return 'orb';
    return spell.fx || SPELL_STYLES[spell.id] ||
      (spell.type === 'shield' ? 'shield' : spell.type === 'dash' ? 'feather' : 'orb');
  }

  function reset() {
    particles.length = 0;
    projectiles.length = 0;
    floaters.length = 0;
    rings.length = 0;
    shakeAmount = 0;
    flashAlpha = 0;
  }

  // Small canvas helpers keep the renderer compatible with the simple mocks
  // used by the game tests while using smooth paths in a real browser.
  function alphaOf(ctx, alpha) {
    var old = typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1;
    ctx.globalAlpha = old * (alpha == null ? 1 : alpha);
  }

  function circle(ctx, x, y, r, color, alpha) {
    if (r <= 0) return;
    ctx.save();
    alphaOf(ctx, alpha);
    ctx.fillStyle = color;
    if (ctx.beginPath && ctx.arc && ctx.fill) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
      ctx.fill();
    } else {
      ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.max(1, r * 2), Math.max(1, r * 2));
    }
    ctx.restore();
  }

  function strokeCircle(ctx, x, y, r, color, width, alpha) {
    ctx.save();
    alphaOf(ctx, alpha);
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    if (ctx.beginPath && ctx.arc && ctx.stroke) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
      ctx.stroke();
    } else {
      for (var i = 0; i < 20; i++) {
        var a = TAU * i / 20;
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 2);
      }
    }
    ctx.restore();
  }

  function line(ctx, points, color, width, alpha) {
    if (!points || points.length < 2) return;
    ctx.save();
    alphaOf(ctx, alpha);
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    if (ctx.beginPath && ctx.moveTo && ctx.lineTo && ctx.stroke) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      for (var j = 0; j < points.length; j++) {
        ctx.fillRect(Math.round(points[j][0]), Math.round(points[j][1]), width || 1, width || 1);
      }
    }
    ctx.restore();
  }

  function poly(ctx, points, fill, stroke, width, alpha) {
    if (!points || points.length < 3) return;
    ctx.save();
    alphaOf(ctx, alpha);
    if (ctx.beginPath && ctx.moveTo && ctx.lineTo && ctx.fill) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width || 1;
        ctx.stroke();
      }
    } else if (fill) {
      var minX = points[0][0], maxX = points[0][0];
      var minY = points[0][1], maxY = points[0][1];
      for (var j = 1; j < points.length; j++) {
        minX = Math.min(minX, points[j][0]); maxX = Math.max(maxX, points[j][0]);
        minY = Math.min(minY, points[j][1]); maxY = Math.max(maxY, points[j][1]);
      }
      ctx.fillStyle = fill;
      ctx.fillRect(Math.round(minX), Math.round(minY), Math.max(1, maxX - minX), Math.max(1, maxY - minY));
    }
    ctx.restore();
  }

  function starPoints(x, y, outer, inner, count, rotation) {
    var points = [];
    for (var i = 0; i < count * 2; i++) {
      var a = rotation + i * Math.PI / count;
      var r = i % 2 ? inner : outer;
      points.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    return points;
  }

  function drawStar(ctx, x, y, outer, inner, count, color, rotation, stroke) {
    poly(ctx, starPoints(x, y, outer, inner, count, rotation || 0), color, stroke || '#ffffff', 0.7);
  }

  function drawTail(ctx, p) {
    var r = p.radius || 5;
    for (var i = 1; i <= 6; i++) {
      var sway = Math.sin((p.age || 0) * 0.22 + i) * 2;
      circle(ctx, -i * 5, sway, Math.max(1, r * (1 - i / 8)), p.color, 0.28 * (1 - i / 7));
    }
  }

  function drawDisarm(ctx, p) {
    var r = p.radius;
    if (p.style === 'disarm_max') {
      strokeCircle(ctx, 0, 0, r * 2.1, p.color, 1.5, 0.7);
      for (var m = 0; m < 3; m++) {
        var ma = p.age * 0.08 + m * TAU / 3;
        ctx.save();
        if (ctx.rotate) ctx.rotate(ma);
        poly(ctx, [[-r * 1.8, 0], [0, -r * 0.45], [r * 1.8, 0], [0, r * 0.45]],
          m === 1 ? '#fff0c0' : p.color, '#ffffff', 0.8);
        ctx.restore();
      }
      circle(ctx, 0, 0, r * 0.55, '#ffffff');
      return;
    }
    poly(ctx, [[-r * 2.2, 0], [-r * 0.4, -r * 0.72], [r * 2.2, 0], [-r * 0.4, r * 0.72]],
      p.color, '#fff4e0', 1);
    line(ctx, [[-r * 1.5, 0], [r * 1.7, 0]], '#ffffff', 1.2);
    circle(ctx, r * 0.4, 0, r * 0.45, '#ffffff');
    for (var i = 0; i < 3; i++) {
      var a = p.age * 0.13 + i * TAU / 3;
      poly(ctx, [[Math.cos(a) * r * 2 - 2, Math.sin(a) * r * 2 - 2],
        [Math.cos(a) * r * 2 + 3, Math.sin(a) * r * 2],
        [Math.cos(a) * r * 2 - 2, Math.sin(a) * r * 2 + 3]], p.color);
    }
  }

  function drawStun(ctx, p) {
    var r = p.radius;
    drawStar(ctx, 0, 0, r * 1.65, r * 0.65, 8, p.color, p.age * 0.11, '#fff7b0');
    circle(ctx, 0, 0, r * 0.55, '#ffffff');
    for (var i = 0; i < 3; i++) {
      var a = p.age * 0.16 + i * TAU / 3;
      drawStar(ctx, Math.cos(a) * r * 2.2, Math.sin(a) * r * 1.4,
        3.5, 1.4, 4, '#fff3a0', a, null);
    }
    line(ctx, [[-r * 2.4, -r], [-r, -r * 0.2], [-r * 1.5, r * 0.5], [0, 0],
      [r, -r * 0.5], [r * 2.2, r * 0.2]], '#fff7b0', 1.2);
  }

  function drawPatronus(ctx, p) {
    var r = p.radius;
    circle(ctx, 0, 0, r * 1.8, p.color, 0.18);
    poly(ctx, [[-r * 0.3, -2], [-r * 2.2, -r], [-r * 1.3, 0], [-r * 2.2, r], [-r * 0.3, r * 0.5]],
      '#e8f4ff', p.color, 0.8);
    poly(ctx, [[r * 0.3, -2], [r * 2.2, -r], [r * 1.3, 0], [r * 2.2, r], [r * 0.3, r * 0.5]],
      '#e8f4ff', p.color, 0.8);
    circle(ctx, r * 0.45, 0, r * 0.7, '#f8fbff', 0.8);
    line(ctx, [[r * 0.7, -r * 0.5], [r * 1.1, -r * 1.2], [r * 1.5, -r * 0.9]], '#ffffff', 1);
    line(ctx, [[r * 0.9, -r * 0.4], [r * 1.5, -r * 0.5], [r * 1.8, -r * 1.1]], '#ffffff', 1);
  }

  function drawFire(ctx, p) {
    var r = p.radius;
    if (p.style === 'fire_spiral') {
      for (var s = 0; s < 3; s++) {
        strokeCircle(ctx, 0, 0, r * (0.8 + s * 0.55), s % 2 ? '#ffd24a' : p.color,
          1.2, 0.75 - s * 0.15);
      }
      var spiral = [];
      for (var q = 0; q < 20; q++) {
        var sa = q * 0.5 + p.age * 0.16;
        var sr = r * 0.2 + q * r * 0.09;
        spiral.push([Math.cos(sa) * sr, Math.sin(sa) * sr]);
      }
      line(ctx, spiral, '#fff0a0', 1.4);
    }
    var flicker = Math.sin(p.age * 0.7) * 2;
    for (var i = 0; i < 4; i++) {
      var x = -i * 6 - r;
      poly(ctx, [[x - 5, -r * 0.5], [x + 4, -r * 0.9 + flicker],
        [x + 9, 0], [x + 3, r * 0.9 - flicker], [x - 5, r * 0.5]],
        i % 2 ? '#ffd24a' : p.color, null, 0, 0.75 - i * 0.12);
    }
    circle(ctx, 0, 0, r * 1.25, p.color, 0.35);
    circle(ctx, 0, 0, r * 0.8, '#ffd24a');
    circle(ctx, r * 0.25, -r * 0.2, r * 0.35, '#ffffff');
  }

  function drawIce(ctx, p) {
    var r = p.radius;
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = p.age * 0.035 + i * TAU / 6;
      pts.push([Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5]);
    }
    poly(ctx, pts, p.color, '#e8fbff', 1);
    for (var j = 0; j < 3; j++) {
      var b = j * TAU / 3;
      line(ctx, [[0, 0], [Math.cos(b) * r * 1.4, Math.sin(b) * r * 1.4]], '#ffffff', 0.8, 0.8);
    }
    circle(ctx, 0, 0, r * 0.45, '#ffffff');
    for (var k = 0; k < 3; k++) {
      var c = p.age * 0.12 + k * TAU / 3;
      poly(ctx, [[Math.cos(c) * r * 2.2, Math.sin(c) * r * 2.2 - 2],
        [Math.cos(c) * r * 2.2 + 3, Math.sin(c) * r * 2.2],
        [Math.cos(c) * r * 2.2, Math.sin(c) * r * 2.2 + 3]], '#d8f4ff');
    }
  }

  function drawSpiral(ctx, p) {
    var r = p.radius;
    for (var i = 0; i < 3; i++) {
      strokeCircle(ctx, 0, 0, r * (0.7 + i * 0.55), p.color, 1, 0.75 - i * 0.16);
    }
    var pts = [];
    for (var j = 0; j < 22; j++) {
      var a = j * 0.42 + p.age * 0.12;
      var rr = r * 0.2 + j * r * 0.075;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    line(ctx, pts, '#e8f8ff', 1.2);
    circle(ctx, 0, 0, r * 0.42, '#ffffff');
  }

  function drawWhip(ctx, p) {
    var r = p.radius;
    var pts = [];
    for (var i = 0; i < 9; i++) {
      pts.push([-r * 3 + i * r * 0.65, Math.sin(i * 0.9 + p.age * 0.2) * r * 0.55]);
    }
    line(ctx, pts, p.color, p.style === 'whip_max' ? 4 : 3);
    line(ctx, pts, '#e8d0ff', 1);
    if (p.style === 'whip_max') {
      var second = pts.map(function (point) { return [point[0], point[1] + 5]; });
      line(ctx, second, p.color, 2, 0.75);
      strokeCircle(ctx, 0, 0, r * 2.2, p.color, 1, 0.55);
    }
    for (var j = 0; j < 5; j++) {
      circle(ctx, -r * 2.5 + j * r * 0.8, Math.sin(j + p.age * 0.2) * r * 0.5, 2.2, '#e8d0ff');
    }
    line(ctx, [[r * 2, 0], [r * 3, -r], [r * 3.5, 0], [r * 3, r]], p.color, 1.5);
  }

  function drawRod(ctx, p) {
    var r = p.radius;
    ctx.save();
    if (ctx.rotate) ctx.rotate(p.age * 0.16);
    poly(ctx, [[-r * 2.2, -2], [r * 2.2, -2], [r * 2.2, 2], [-r * 2.2, 2]],
      '#8a5a32', '#2a1810', 1);
    line(ctx, [[-r * 1.8, -0.5], [r * 1.8, -0.5]], '#d09050', 0.8);
    circle(ctx, -r * 2.2, 0, 2.5, '#d8c8a0');
    circle(ctx, r * 2.2, 0, 2.5, '#d8c8a0');
    ctx.restore();
  }

  function drawStorm(ctx, p) {
    var r = p.radius;
    drawStar(ctx, 0, 0, r * 1.3, r * 0.5, 8, p.color, p.age * 0.15, '#ffffff');
    for (var i = 0; i < 3; i++) {
      var a = p.age * 0.12 + i * TAU / 3;
      var x = Math.cos(a) * r * 1.8, y = Math.sin(a) * r * 1.8;
      line(ctx, [[x - 8, y - 8], [x - 2, y - 2], [x - 6, y + 2], [x + 5, y + 8]],
        '#fff7a0', 1.5);
    }
    circle(ctx, 0, 0, r * 0.5, '#ffffff');
  }

  function drawBlade(ctx, p, big) {
    var r = p.radius * (big ? 1.55 : 1);
    poly(ctx, [[-r * 1.4, -2], [r * 2.4, 0], [-r * 1.4, 2]], '#d8ffe0', p.color, 1);
    poly(ctx, [[-r * 1.4, -r * 0.65], [-r * 0.7, -r * 0.65], [-r * 0.7, r * 0.65], [-r * 1.4, r * 0.65]],
      '#b8c0c8', '#26301f', 1);
    line(ctx, [[-r * 2.1, 0], [-r * 1.2, 0]], '#6b4a2f', 3);
    line(ctx, [[-r * 0.9, -r], [-r * 0.9, r]], p.color, 2);
    circle(ctx, r * 1.5, 0, 2, '#ffffff');
  }

  function drawThorn(ctx, p) {
    var r = p.radius;
    drawStar(ctx, 0, 0, r * 1.8, r * 0.55, 10, p.color, p.age * 0.09, '#d8ffb0');
    circle(ctx, 0, 0, r * 0.85, '#183d22');
    strokeCircle(ctx, 0, 0, r * 0.85, p.color, 1);
    circle(ctx, -r * 0.25, -r * 0.15, 2, '#d8ffb0');
    circle(ctx, r * 0.25, -r * 0.15, 2, '#d8ffb0');
  }

  function drawBomb(ctx, p) {
    var r = p.radius;
    circle(ctx, 0, 0, r * 1.2, '#16251c');
    strokeCircle(ctx, 0, 0, r * 1.2, p.color, 1);
    circle(ctx, -r * 0.3, -r * 0.35, r * 0.35, '#70c080', 0.65);
    strokeCircle(ctx, 0, 0, r * 1.65 + Math.sin(p.age * 0.2) * 2, p.color, 1, 0.75);
    line(ctx, [[r * 0.5, -r], [r * 1.2, -r * 1.8], [r * 1.8, -r * 1.4]], '#b8a070', 1.5);
    drawStar(ctx, r * 1.8, -r * 1.4, 4, 1.5, 4, '#fff0a0', p.age * 0.2, null);
  }

  function drawPhoenix(ctx, p) {
    var r = p.radius;
    var flap = Math.sin(p.age * 0.35) * r * 0.5;
    poly(ctx, [[-r * 0.5, 0], [-r * 2.2, -r - flap], [-r * 1.3, 0], [-r * 2, r + flap]],
      '#ff8020', '#ffe070', 1);
    poly(ctx, [[r * 0.5, 0], [r * 2.2, -r - flap], [r * 1.3, 0], [r * 2, r + flap]],
      '#ff8020', '#ffe070', 1);
    circle(ctx, 0, 0, r * 0.9, '#ffd24a');
    circle(ctx, r * 0.6, -r * 0.25, r * 0.35, '#fff4b0');
    for (var i = 0; i < 3; i++) {
      line(ctx, [[-r * 0.5, r * 0.5], [-r * (1.5 + i * 0.4), r * (1.2 + i * 0.35)]],
        i % 2 ? '#ffd24a' : '#ff6020', 1.5);
    }
  }

  function drawMist(ctx, p) {
    var r = p.radius;
    for (var i = 0; i < 6; i++) {
      var a = p.age * 0.08 + i * TAU / 6;
      var rr = r * (0.8 + (i % 3) * 0.45);
      circle(ctx, Math.cos(a) * rr, Math.sin(a) * rr, r * (0.35 + (i % 2) * 0.2),
        i % 2 ? '#e8f8ff' : p.color, 0.25 + (i % 3) * 0.12);
    }
    circle(ctx, 0, 0, r * 0.5, '#ffffff', 0.65);
  }

  function drawRune(ctx, p, big) {
    var r = p.radius * (big ? 1.5 : 1);
    ctx.save();
    if (ctx.rotate) ctx.rotate(p.age * 0.045);
    poly(ctx, [[0, -r * 1.5], [r * 1.5, 0], [0, r * 1.5], [-r * 1.5, 0]],
      p.color, '#f0e0ff', 1.2);
    poly(ctx, [[0, -r], [r, 0], [0, r], [-r, 0]], '#241536', p.color, 1);
    line(ctx, [[-r * 0.6, 0], [0, -r * 0.6], [r * 0.6, 0], [0, r * 0.6], [-r * 0.6, 0]],
      '#ffffff', 1);
    ctx.restore();
    for (var i = 0; i < 4; i++) {
      var a = p.age * 0.1 + i * TAU / 4;
      circle(ctx, Math.cos(a) * r * 2, Math.sin(a) * r * 2, 2, '#f0c0ff');
    }
  }

  function drawArmor(ctx, p) {
    var r = p.radius;
    ctx.save();
    if (ctx.rotate) ctx.rotate(Math.sin(p.age * 0.08) * 0.25);
    poly(ctx, [[-r, -r], [r, -r], [r * 1.2, r * 0.4], [0, r * 1.3], [-r * 1.2, r * 0.4]],
      '#b8c0d0', '#f0f0ff', 1);
    poly(ctx, [[-r * 0.65, -r * 0.7], [r * 0.65, -r * 0.7], [r * 0.5, r * 0.1], [-r * 0.5, r * 0.1]],
      '#4a4a60', p.color, 1);
    line(ctx, [[-r * 1.5, 0], [-r * 0.8, 0]], '#e0e0f0', 3);
    line(ctx, [[r * 0.8, 0], [r * 1.5, 0]], '#e0e0f0', 3);
    circle(ctx, 0, -r * 0.25, 2, p.color);
    ctx.restore();
  }

  function drawSound(ctx, p) {
    var r = p.radius;
    for (var i = 0; i < 3; i++) {
      strokeCircle(ctx, 0, 0, r * (0.8 + i * 0.65) + Math.sin(p.age * 0.15 + i) * 2,
        p.color, 1.2, 0.8 - i * 0.18);
    }
    circle(ctx, -r * 0.5, r * 0.5, 3, '#e8f4ff');
    line(ctx, [[-r * 0.5 + 3, r * 0.5], [-r * 0.5 + 3, -r], [r * 0.8, -r * 0.6]], '#e8f4ff', 1.5);
    circle(ctx, r * 0.8, -r * 0.6, 2, '#e8f4ff');
  }

  function drawDeath(ctx, p, big) {
    var r = p.radius * (big ? 1.5 : 1);
    strokeCircle(ctx, 0, 0, r * 1.65, p.color, 2, 0.8);
    circle(ctx, 0, 0, r, '#10251a');
    strokeCircle(ctx, 0, 0, r, p.color, 1);
    circle(ctx, -r * 0.35, -r * 0.2, r * 0.22, '#b0ff80');
    circle(ctx, r * 0.35, -r * 0.2, r * 0.22, '#b0ff80');
    line(ctx, [[-r * 0.45, r * 0.35], [0, r * 0.55], [r * 0.45, r * 0.35]], '#b0ff80', 1.5);
    for (var i = 0; i < 4; i++) {
      var a = p.age * 0.07 + i * TAU / 4;
      line(ctx, [[Math.cos(a) * r, Math.sin(a) * r],
        [Math.cos(a + 0.25) * r * 1.8, Math.sin(a + 0.25) * r * 1.8]], p.color, 1.5, 0.65);
    }
  }

  function drawInferi(ctx, p) {
    var r = p.radius;
    for (var i = -1; i <= 1; i++) {
      var x = i * r * 1.15;
      var y = Math.sin(p.age * 0.12 + i) * r * 0.35;
      circle(ctx, x, y, r * 0.55, '#183d22', 0.55);
      strokeCircle(ctx, x, y, r * 0.55, p.color, 1, 0.8);
      line(ctx, [[x - r * 0.35, y + r * 0.2], [x - r * 0.7, y - r * 0.5],
        [x - r * 0.9, y - r * 0.9]], p.color, 1.2);
      line(ctx, [[x + r * 0.35, y + r * 0.2], [x + r * 0.7, y - r * 0.5],
        [x + r * 0.9, y - r * 0.9]], p.color, 1.2);
      circle(ctx, x - r * 0.2, y - r * 0.1, 1.5, '#b0ff80');
      circle(ctx, x + r * 0.2, y - r * 0.1, 1.5, '#b0ff80');
    }
    strokeCircle(ctx, 0, 0, r * 1.8, p.color, 1, 0.45);
  }

  function drawFeather(ctx, p) {
    var r = p.radius;
    poly(ctx, [[-r * 1.8, 0], [-r * 0.4, -r * 0.65], [r * 1.8, 0], [-r * 0.4, r * 0.65]],
      p.color, '#f0e0ff', 1);
    line(ctx, [[-r * 1.5, 0], [r * 1.5, 0]], '#ffffff', 0.8);
    for (var i = 0; i < 3; i++) {
      line(ctx, [[-r * 0.5 + i * r * 0.5, 0], [-r * 0.2 + i * r * 0.5, -r * 0.45]], '#ffffff', 0.6);
    }
  }

  function drawShieldShape(ctx, p) {
    var r = p.radius;
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6 + Math.PI / 6;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    poly(ctx, pts, p.color, '#ffffff', 1.2, 0.25);
    poly(ctx, pts, null, p.color, 1.5, 0.9);
    if (p.style === 'shield_max' || p.style === 'fidelio') {
      strokeCircle(ctx, 0, 0, r * 1.35, p.color, 1, 0.65);
      for (var j = 0; j < 6; j++) {
        var a = j * TAU / 6 + p.age * 0.04;
        circle(ctx, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, 2, '#ffffff');
      }
    }
    if (p.style === 'fidelio') {
      drawStar(ctx, 0, 0, r * 0.75, r * 0.25, 6, '#fff4b0', p.age * 0.06, null);
    } else {
      circle(ctx, 0, 0, r * 0.25, '#ffffff', 0.8);
    }
  }

  function drawSpellShape(ctx, p, withTail) {
    var style = p.style || 'orb';
    if (withTail !== false && style !== 'shield' && style !== 'shield_max' && style !== 'fidelio') drawTail(ctx, p);
    switch (style) {
      case 'disarm': case 'disarm_max': drawDisarm(ctx, p); break;
      case 'stun': drawStun(ctx, p); break;
      case 'patronus': drawPatronus(ctx, p); break;
      case 'fire': case 'fireball': case 'fire_spiral': drawFire(ctx, p); break;
      case 'ice': drawIce(ctx, p); break;
      case 'spiral': drawSpiral(ctx, p); break;
      case 'whip': case 'whip_max': drawWhip(ctx, p); break;
      case 'rod': drawRod(ctx, p); break;
      case 'storm': drawStorm(ctx, p); break;
      case 'blade': drawBlade(ctx, p, false); break;
      case 'greatsword': drawBlade(ctx, p, true); break;
      case 'thorn': drawThorn(ctx, p); break;
      case 'bomb': drawBomb(ctx, p); break;
      case 'phoenix': drawPhoenix(ctx, p); break;
      case 'mist': drawMist(ctx, p); break;
      case 'rune': drawRune(ctx, p, false); break;
      case 'rune_max': drawRune(ctx, p, true); break;
      case 'armor': drawArmor(ctx, p); break;
      case 'sound': drawSound(ctx, p); break;
      case 'death': drawDeath(ctx, p, false); break;
      case 'death_max': drawDeath(ctx, p, true); break;
      case 'inferi': drawInferi(ctx, p); break;
      case 'feather': drawFeather(ctx, p); break;
      case 'shield': case 'shield_max': case 'fidelio': drawShieldShape(ctx, p); break;
      default:
        circle(ctx, 0, 0, p.radius * 1.35, p.color, 0.25);
        circle(ctx, 0, 0, p.radius, p.color);
        circle(ctx, -p.radius * 0.25, -p.radius * 0.25, p.radius * 0.35, '#ffffff');
    }
  }

  function spawnHit(x, y, color, power) {
    power = power || 1;
    var count = Math.min(22, 7 + Math.floor(power * 2));
    for (var i = 0; i < count; i++) {
      var a = random(0, TAU);
      var speed = random(0.7, 2.8) * power;
      particles.push({ x: x, y: y, vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.5, life: random(10, 24), maxLife: 24,
        size: Math.random() < 0.35 ? 3 : 2,
        color: Math.random() < 0.25 ? '#ffffff' : color, gravity: 0.09 });
    }
    rings.push({ x: x, y: y, radius: 5, life: 12, maxLife: 12, color: color });
    shakeAmount = Math.max(shakeAmount, Math.min(5, power));
  }

  function spawnDamage(x, y, amount, color) {
    floaters.push({ x: x + random(-5, 5), y: y - 12, text: String(amount),
      life: 38, maxLife: 38, color: color || '#ffffff' });
  }

  function spawnCast(x, y, color, dir, spell) {
    var style = styleFor(spell);
    rings.push({ x: x, y: y, radius: 3, life: 24, maxLife: 24, color: color,
      kind: 'cast', style: style, dir: dir || 1, age: 0 });
    for (var i = 0; i < 16; i++) {
      var a = random(0, TAU);
      var speed = random(0.5, 2.2);
      particles.push({ x: x, y: y, vx: Math.cos(a) * speed + (dir || 1) * 0.5,
        vy: Math.sin(a) * speed, life: random(12, 26), maxLife: 26,
        size: 2, color: color, gravity: 0.01, kind: trailKind(style) });
    }
  }

  function spawnShield(x, y, color, spell, owner) {
    rings.push({ x: x, y: y, radius: 22, life: 34, maxLife: 34, color: color,
      kind: 'shield', style: styleFor(spell), owner: owner || null, age: 0 });
    for (var i = 0; i < 12; i++) {
      var a = i * TAU / 12;
      particles.push({ x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 28,
        vx: Math.cos(a) * 0.8, vy: Math.sin(a) * 0.8, life: 24, maxLife: 24,
        size: 2, color: color, gravity: 0, kind: 'rune' });
    }
  }

  function spawnSpellImpact(x, y, spell) {
    var style = styleFor(spell);
    var color = spell ? spell.color : '#ffffff';
    rings.push({ x: x, y: y, radius: 5, life: 24, maxLife: 24, color: color,
      kind: 'impact', style: style, age: 0 });
    var count = spell && spell.type === 'super' ? 30 : 16;
    for (var i = 0; i < count; i++) {
      var a = random(0, TAU), speed = random(1, spell && spell.type === 'super' ? 4.5 : 3);
      particles.push({ x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: random(14, 32), maxLife: 32, size: 2, color: color,
        gravity: 0.04, kind: trailKind(style) });
    }
    if (spell && spell.type === 'super') screenFlash(color, 0.25);
  }

  function spawnStun(x, y, color) {
    color = color || '#fff0a0';
    rings.push({ x: x, y: y, radius: 10, life: 32, maxLife: 32,
      color: '#fff0a0', kind: 'impact', style: 'stun', age: 0 });
    for (var i = 0; i < 9; i++) {
      var a = i * TAU / 9;
      particles.push({ x: x + Math.cos(a) * 15, y: y - 35 + Math.sin(a) * 8,
        vx: Math.cos(a) * 0.7, vy: -0.5 + Math.sin(a) * 0.4,
        life: 34, maxLife: 34, size: 2, color: color, gravity: 0.02, kind: 'rune' });
    }
  }

  function spawnRollTrail(owner, airborne) {
    if (!owner) return;
    var dir = owner.rollDir || owner.facing || 1;
    var x = owner.x - dir * 18;
    var y = airborne ? owner.getCenterY() : 238 - owner.y - 7;
    var color = airborne ? ((owner.character && owner.character.accent) || '#d4a017') : '#b8a58a';
    for (var i = 0; i < (airborne ? 3 : 4); i++) {
      particles.push({
        x: x + random(-7, 7),
        y: y + (airborne ? random(-18, 18) : random(-3, 2)),
        vx: -dir * random(0.5, 1.8),
        vy: airborne ? random(-0.5, 0.5) : random(-1.3, -0.35),
        life: airborne ? 15 : 20,
        maxLife: airborne ? 15 : 20,
        size: airborne ? 2 : random(1.5, 3),
        color: color,
        gravity: airborne ? 0 : 0.08,
        kind: 'spark',
      });
    }
  }

  function spawnDashTrail(owner, spell) {
    if (!owner || !spell) return;
    var x = owner.x - owner.facing * 24;
    var y = owner.getCenterY();
    rings.push({ x: x, y: y, radius: 8, life: 16, maxLife: 16, color: spell.color,
      kind: 'dash', style: styleFor(spell), dir: owner.facing, age: 0 });
    for (var i = 0; i < 4; i++) {
      particles.push({ x: x + random(-8, 8), y: y + random(-18, 18),
        vx: -owner.facing * random(0.5, 1.8), vy: random(-0.5, 0.5),
        life: 18, maxLife: 18, size: 2, color: spell.color, gravity: 0,
        kind: trailKind(styleFor(spell)) });
    }
  }

  function trailKind(style) {
    if (style === 'fire' || style === 'fireball' || style === 'fire_spiral') return 'flame';
    if (style === 'ice' || style === 'mist') return 'shard';
    if (style === 'feather' || style === 'patronus' || style === 'phoenix') return 'feather';
    if (style === 'death' || style === 'death_max' || style === 'inferi') return 'smoke';
    if (style === 'rune' || style === 'rune_max' || style === 'shield' || style === 'shield_max' || style === 'fidelio') return 'rune';
    return 'spark';
  }

  function addProjectile(owner, spell) {
    var dir = owner.facing;
    var x = owner.x + dir * 52;
    var y = owner.getWandY ? owner.getWandY() : 238 - owner.y - 118;
    var size = spell.size || 1;
    var style = styleFor(spell);
    projectiles.push({
      x: x, y: y, baseY: y, vx: dir * spell.speed, vy: 0,
      owner: owner, spell: spell, dir: dir, life: 190,
      radius: 5 + size * 2, color: spell.color, tick: 0, age: 0,
      spin: random(0, TAU), style: style,
    });
    spawnCast(x, y, spell.color, dir, spell);
  }

  function removeProjectile(p) {
    var i = projectiles.indexOf(p);
    if (i >= 0) projectiles.splice(i, 1);
  }

  function emitTrail(p) {
    var kind = trailKind(p.style);
    var count = p.style === 'fireball' || p.style === 'death_max' ? 2 : 1;
    for (var i = 0; i < count; i++) {
      particles.push({
        x: p.x - p.dir * random(3, 9), y: p.y + random(-3, 3),
        vx: -p.dir * random(0.2, 1.1), vy: random(-0.7, 0.7),
        life: random(9, 18), maxLife: 18, size: kind === 'flame' ? 3 : 2,
        color: p.color, gravity: kind === 'flame' ? -0.025 : 0.02, kind: kind,
      });
    }
  }

  function update() {
    var i, p;
    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity || 0;
      p.vx *= 0.98;
      if (p.kind === 'feather') p.x += Math.sin(p.life * 0.3) * 0.35;
      p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (i = floaters.length - 1; i >= 0; i--) {
      p = floaters[i];
      p.y -= 0.35;
      p.life--;
      if (p.life <= 0) floaters.splice(i, 1);
    }
    for (i = rings.length - 1; i >= 0; i--) {
      p = rings[i];
      p.age = (p.age || 0) + 1;
      if (p.owner) {
        p.x = p.owner.x;
        p.y = p.owner.getCenterY ? p.owner.getCenterY() : p.y;
      }
      if (p.kind === 'shield') p.radius = 25 + Math.sin(p.age * 0.15) * 2;
      else if (p.kind !== 'dash') p.radius += p.kind === 'impact' ? 2.1 : 1.1;
      p.life--;
      if (p.life <= 0) rings.splice(i, 1);
    }
    for (i = projectiles.length - 1; i >= 0; i--) {
      p = projectiles[i];
      p.age++;
      p.tick++;
      p.spin += 0.08;
      if (p.style === 'whip' || p.style === 'whip_max' || p.style === 'sound') {
        p.y = p.baseY + Math.sin(p.age * 0.18) * 7;
      } else if (p.style === 'mist') {
        p.y = p.baseY + Math.sin(p.age * 0.11) * 4;
      }
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.tick % 2 === 0) emitTrail(p);
      if (p.life <= 0 || p.x < -40 || p.x > 520) projectiles.splice(i, 1);
    }
    shakeAmount *= 0.86;
    if (shakeAmount < 0.15) shakeAmount = 0;
    flashAlpha *= 0.88;
    if (flashAlpha < 0.01) flashAlpha = 0;
  }

  function drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.scale(p.dir || 1, 1);
    drawSpellShape(ctx, p, true);
    ctx.restore();
  }

  function drawCastRing(ctx, r) {
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    strokeCircle(ctx, r.x, r.y, r.radius, r.color, 1, 0.65);
    ctx.translate(r.x, r.y);
    ctx.scale(r.dir || 1, 1);
    drawSpellShape(ctx, { style: r.style, radius: 3 + (1 - alpha) * 3,
      color: r.color, age: r.age || 0 }, false);
    ctx.restore();
    for (var i = 0; i < 6; i++) {
      var a = (r.age || 0) * 0.08 + i * TAU / 6;
      circle(ctx, r.x + Math.cos(a) * r.radius, r.y + Math.sin(a) * r.radius * 0.65,
        1.5, r.color, alpha);
    }
  }

  function drawShieldRing(ctx, r) {
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6 + Math.PI / 6;
      pts.push([r.x + Math.cos(a) * r.radius, r.y + Math.sin(a) * r.radius * 1.25]);
    }
    poly(ctx, pts, null, r.color, 1.5, 0.8);
    for (var j = 0; j < 6; j++) {
      circle(ctx, pts[j][0], pts[j][1], 2, '#ffffff', 0.8);
    }
    ctx.restore();
  }

  function drawImpactRing(ctx, r) {
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawStar(ctx, r.x, r.y, r.radius * 1.3, r.radius * 0.45, 8, r.color,
      (r.age || 0) * 0.1, '#ffffff');
    strokeCircle(ctx, r.x, r.y, r.radius, r.color, 1.5, 0.8);
    ctx.restore();
  }

  function drawDashRing(ctx, r) {
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    line(ctx, [[r.x - r.dir * 18, r.y], [r.x + r.dir * 18, r.y]], r.color, 2, 0.65);
    ctx.translate(r.x, r.y);
    drawFeather(ctx, { radius: 4, color: r.color, age: r.age || 0 });
    ctx.restore();
  }

  function drawRing(ctx, r) {
    if (r.kind === 'cast') { drawCastRing(ctx, r); return; }
    if (r.kind === 'shield') { drawShieldRing(ctx, r); return; }
    if (r.kind === 'impact') { drawImpactRing(ctx, r); return; }
    if (r.kind === 'dash') { drawDashRing(ctx, r); return; }
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = r.color;
    var radius = Math.round(r.radius);
    for (var i = 0; i < 20; i++) {
      var a = TAU * i / 20;
      ctx.fillRect(Math.round(r.x + Math.cos(a) * radius),
        Math.round(r.y + Math.sin(a) * radius * 0.65), 2, 2);
    }
    ctx.restore();
  }

  function drawParticle(ctx, p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'feather') {
      ctx.translate(Math.round(p.x), Math.round(p.y));
      if (ctx.rotate) ctx.rotate(p.life * 0.15);
      drawFeather(ctx, { radius: 3, color: p.color, age: p.life });
    } else if (p.kind === 'shard') {
      poly(ctx, [[p.x, p.y - 3], [p.x + 3, p.y], [p.x, p.y + 3], [p.x - 3, p.y]], p.color, '#ffffff', 0.5);
    } else if (p.kind === 'flame') {
      circle(ctx, p.x, p.y, p.size + 1, p.color, 0.65);
      circle(ctx, p.x, p.y - 1, p.size * 0.5, '#ffe070', 0.8);
    } else if (p.kind === 'smoke') {
      circle(ctx, p.x, p.y, p.size + 2, p.color, 0.25);
    } else if (p.kind === 'rune') {
      poly(ctx, [[p.x, p.y - 3], [p.x + 3, p.y], [p.x, p.y + 3], [p.x - 3, p.y]], null, p.color, 1);
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.restore();
  }

  function draw(ctx) {
    var i, p;
    for (i = 0; i < rings.length; i++) drawRing(ctx, rings[i]);
    for (i = 0; i < projectiles.length; i++) drawProjectile(ctx, projectiles[i]);
    for (i = 0; i < particles.length; i++) drawParticle(ctx, particles[i]);
    for (i = 0; i < floaters.length; i++) {
      p = floaters[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 12);
      if (window.Font) Font.shadow(ctx, p.text, p.x, p.y, 1, p.color, 'center');
      ctx.restore();
    }
  }

  function drawShield(ctx, fighter) {
    if (!fighter) return;
    var x = fighter.x, y = fighter.getCenterY();
    var color = fighter.shieldColor || '#70e0c0';
    var pulse = Math.sin((fighter.shieldTimer || 0) * 0.18) * 2;
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6 + Math.PI / 6;
      pts.push([x + Math.cos(a) * (34 + pulse), y + Math.sin(a) * (47 + pulse)]);
    }
    ctx.save();
    ctx.globalAlpha = 0.22 + (fighter.shieldTimer || 0) / 500;
    poly(ctx, pts, color, null, 0, 0.65);
    ctx.globalAlpha = 0.65;
    poly(ctx, pts, null, color, 1.5, 1);
    for (var j = 0; j < 6; j++) {
      circle(ctx, pts[j][0], pts[j][1], 2, '#ffffff', 0.8);
    }
    ctx.restore();
  }

  function getShake() {
    if (!shakeAmount) return { x: 0, y: 0 };
    return { x: Math.round(random(-shakeAmount, shakeAmount)),
      y: Math.round(random(-shakeAmount, shakeAmount) * 0.5) };
  }

  function screenFlash(color, alpha) {
    flashColor = color || '#ffffff';
    flashAlpha = Math.max(flashAlpha, alpha || 0.5);
  }

  function drawFlash(ctx) {
    if (!flashAlpha) return;
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, 480, 270);
    ctx.restore();
  }

  window.Effects = {
    reset: reset,
    spawnHit: spawnHit,
    spawnDamage: spawnDamage,
    spawnCast: spawnCast,
    spawnShield: spawnShield,
    spawnSpellImpact: spawnSpellImpact,
    spawnStun: spawnStun,
    spawnRollTrail: spawnRollTrail,
    spawnDashTrail: spawnDashTrail,
    addProjectile: addProjectile,
    removeProjectile: removeProjectile,
    getProjectiles: function () { return projectiles; },
    getSpellStyle: styleFor,
    update: update,
    draw: draw,
    drawShield: drawShield,
    getShake: getShake,
    screenFlash: screenFlash,
    drawFlash: drawFlash,
  };
})();

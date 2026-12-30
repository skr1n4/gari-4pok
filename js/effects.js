/* Пиксельные частицы, снаряды и экранные эффекты. */
(function () {
  'use strict';

  var particles = [];
  var projectiles = [];
  var floaters = [];
  var rings = [];
  var shakeAmount = 0;
  var flashAlpha = 0;
  var flashColor = '#ffffff';

  function random(a, b) { return a + Math.random() * (b - a); }

  function reset() {
    particles.length = 0;
    projectiles.length = 0;
    floaters.length = 0;
    rings.length = 0;
    shakeAmount = 0;
    flashAlpha = 0;
  }

  function spawnHit(x, y, color, power) {
    power = power || 1;
    var count = Math.min(22, 7 + Math.floor(power * 2));
    for (var i = 0; i < count; i++) {
      var a = random(0, Math.PI * 2);
      var speed = random(0.7, 2.8) * power;
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.5,
        life: random(10, 24), maxLife: 24,
        size: Math.random() < 0.35 ? 3 : 2,
        color: Math.random() < 0.25 ? '#ffffff' : color,
        gravity: 0.09,
      });
    }
    rings.push({ x: x, y: y, radius: 5, life: 12, maxLife: 12, color: color });
    shakeAmount = Math.max(shakeAmount, Math.min(5, power));
  }

  function spawnDamage(x, y, amount, color) {
    floaters.push({
      x: x + random(-5, 5), y: y - 12, text: String(amount),
      life: 38, maxLife: 38, color: color || '#ffffff',
    });
  }

  function spawnCast(x, y, color, dir) {
    rings.push({ x: x, y: y, radius: 3, life: 18, maxLife: 18, color: color });
    for (var i = 0; i < 12; i++) {
      particles.push({
        x: x, y: y,
        vx: dir * random(0.4, 2.4) + random(-0.5, 0.5),
        vy: random(-1.8, 1.8),
        life: random(10, 22), maxLife: 22,
        size: 2, color: color, gravity: 0.02,
      });
    }
  }

  function spawnShield(x, y, color) {
    rings.push({ x: x, y: y, radius: 18, life: 28, maxLife: 28, color: color });
    rings.push({ x: x, y: y, radius: 10, life: 20, maxLife: 20, color: '#ffffff' });
  }

  function addProjectile(owner, spell) {
    var dir = owner.facing;
    var x = owner.x + dir * 52;
    var y = owner.getWandY ? owner.getWandY() : 238 - owner.y - 118;
    var size = spell.size || 1;
    projectiles.push({
      x: x, y: y, vx: dir * spell.speed, vy: 0,
      owner: owner, spell: spell, dir: dir, life: 190,
      radius: 5 + size * 2, color: spell.color,
      tick: 0,
    });
    spawnCast(x, y, spell.color, dir);
  }

  function removeProjectile(p) {
    var i = projectiles.indexOf(p);
    if (i >= 0) projectiles.splice(i, 1);
  }

  function update() {
    var i, p;
    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.98;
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
      p.radius += 1.1;
      p.life--;
      if (p.life <= 0) rings.splice(i, 1);
    }
    for (i = projectiles.length - 1; i >= 0; i--) {
      p = projectiles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      p.tick++;
      if (p.tick % 3 === 0) {
        particles.push({
          x: p.x - p.dir * 5, y: p.y + random(-2, 2),
          vx: -p.dir * random(0.1, 0.6), vy: random(-0.3, 0.3),
          life: 10, maxLife: 10, size: 2, color: p.color, gravity: 0,
        });
      }
      if (p.life <= 0 || p.x < -40 || p.x > 520) projectiles.splice(i, 1);
    }
    shakeAmount *= 0.86;
    if (shakeAmount < 0.15) shakeAmount = 0;
    flashAlpha *= 0.88;
    if (flashAlpha < 0.01) flashAlpha = 0;
  }

  function drawProjectile(ctx, p) {
    var x = Math.round(p.x);
    var y = Math.round(p.y);
    var r = p.radius;
    ctx.save();
    // Хвост из квадратных пикселей.
    for (var i = 1; i <= 4; i++) {
      ctx.globalAlpha = 0.35 - i * 0.06;
      ctx.fillStyle = p.color;
      ctx.fillRect(x - p.dir * i * 5 - 2, y - 1, 4, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.fillRect(x - r, y - 2, r * 2, 4);
    ctx.fillRect(x - 2, y - r, 4, r * 2);
    ctx.fillRect(x - r + 2, y - r + 2, (r - 2) * 2, (r - 2) * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    if (p.spell.type === 'freeze') {
      ctx.fillStyle = '#d8f4ff';
      ctx.fillRect(x - r - 2, y, 3, 2);
      ctx.fillRect(x + r - 1, y, 3, 2);
    }
    ctx.restore();
  }

  function drawRing(ctx, r) {
    var alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = r.color;
    var radius = Math.round(r.radius);
    // Кольцо рисуется дискретными пикселями, без сглаженных контуров.
    for (var i = 0; i < 20; i++) {
      var a = (Math.PI * 2 * i) / 20;
      var x = Math.round(r.x + Math.cos(a) * radius);
      var y = Math.round(r.y + Math.sin(a) * radius * 0.65);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  function draw(ctx) {
    var i, p;
    for (i = 0; i < projectiles.length; i++) drawProjectile(ctx, projectiles[i]);
    for (i = 0; i < rings.length; i++) drawRing(ctx, rings[i]);
    for (i = 0; i < particles.length; i++) {
      p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (i = 0; i < floaters.length; i++) {
      p = floaters[i];
      ctx.globalAlpha = Math.min(1, p.life / 12);
      if (window.Font) Font.shadow(ctx, p.text, p.x, p.y, 1, p.color, 'center');
    }
    ctx.globalAlpha = 1;
  }

  function getShake() {
    if (!shakeAmount) return { x: 0, y: 0 };
    return {
      x: Math.round(random(-shakeAmount, shakeAmount)),
      y: Math.round(random(-shakeAmount, shakeAmount) * 0.5),
    };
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
    addProjectile: addProjectile,
    removeProjectile: removeProjectile,
    getProjectiles: function () { return projectiles; },
    update: update,
    draw: draw,
    getShake: getShake,
    screenFlash: screenFlash,
    drawFlash: drawFlash,
  };
})();

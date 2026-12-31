/* Боец: движение, нормальные удары, заклинания, блок и состояния. */
(function () {
  'use strict';

  var FLOOR_Y = 238;
  var FRAME_W = 128;
  var FRAME_H = 160;
  var MIN_X = 68;
  var MAX_X = 412;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function Fighter(character, row, x, facing, playerIndex) {
    this.character = character;
    this.row = row;
    this.playerIndex = playerIndex;
    this.roundWins = 0;
    this.resetRound(x, facing);
  }

  Fighter.prototype.resetRound = function (x, facing) {
    this.x = x;
    this.y = 0;                 // высота над полом, не координата экрана
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = GameData.MAX_HP;
    this.mana = 40;
    this.state = 'idle';
    this.stateTimer = 0;
    this.stunTimer = 0;
    this.rollDir = 1;
    this.idleTimer = 0;
    this.walkTimer = 0;
    this.attack = null;
    this.attackKind = null;
    this.attackHit = false;
    this.spell = null;
    this.spellFired = false;
    this.lastSpell = null;
    this.hitstun = 0;
    this.blocking = false;
    this.shieldTimer = 0;
    this.shieldColor = '#70e0c0';
    this.freezeTimer = 0;
    this.flash = 0;
    this.deniedTimer = 0;
    this.cooldowns = {};
    this.combo = 0;
    this.comboTimer = 0;
  };

  Fighter.prototype.canAct = function () {
    return this.hitstun <= 0 && this.freezeTimer <= 0 &&
      (this.state === 'idle' || this.state === 'walk' || this.state === 'block' || this.state === 'crouch');
  };

  Fighter.prototype.startNormal = function (kind) {
    if (!this.canAct()) return false;
    var data = GameData.normals[kind];
    if (!data) return false;
    this.state = 'attack';
    this.stateTimer = 0;
    this.attack = data;
    this.attackKind = kind;
    this.attackHit = false;
    this.blocking = false;
    this.vx = 0;
    return true;
  };

  Fighter.prototype.startSpell = function (spell, game) {
    if (!this.canAct() || !spell) return false;
    var cd = this.cooldowns[spell.id] || 0;
    if (cd > 0 || (spell.cost && this.mana < spell.cost)) {
      this.deniedTimer = 35;
      if (window.Sound) Sound.sfx('deny');
      return false;
    }
    if (spell.cost) this.mana -= spell.cost;
    this.cooldowns[spell.id] = spell.cd || 1;
    this.spell = spell;
    this.lastSpell = spell;
    if (game) {
      game.lastSpell = spell;
      game.lastSpellPlayer = this.playerIndex;
      game.lastSpellTimer = 120;
    }
    this.spellFired = false;
    this.attackHit = false;
    this.stateTimer = 0;
    this.blocking = false;
    this.vx = 0;

    if (spell.type === 'dash') {
      this.state = 'dash';
      this.vx = this.facing * spell.speed;
      this.spellFired = true;
      if (window.Effects) {
        Effects.spawnCast(this.x + this.facing * 35, this.getWandY(), spell.color, this.facing, spell);
      }
      if (window.Sound) Sound.sfx('cast');
    } else {
      this.state = 'cast';
      if (window.Effects) {
        Effects.spawnCast(this.x + this.facing * 35, this.getWandY(), spell.color, this.facing, spell);
      }
      if (window.Sound) Sound.sfx(spell.type === 'super' ? 'super' : 'cast');
      if (spell.type === 'super' && window.Effects) {
        Effects.screenFlash(spell.color, 0.28);
      }
    }
    return true;
  };

  Fighter.prototype.startRoll = function (dir) {
    if (this.y !== 0 || this.hitstun > 0 || this.freezeTimer > 0) return false;
    this.state = 'roll';
    this.stateTimer = 0;
    this.rollDir = dir || this.facing;
    this.vx = this.rollDir * 5.2;
    this.vy = 0;
    this.blocking = false;
    this.attack = null;
    this.spell = null;
    this.attackHit = false;
    return true;
  };

  Fighter.prototype.startAirRoll = function (dir, fromGround) {
    if (this.hitstun > 0 || this.freezeTimer > 0 || this.state === 'roll' || this.state === 'airRoll') return false;
    this.state = 'airRoll';
    this.stateTimer = 0;
    this.rollDir = dir || this.facing;
    if (fromGround || this.y <= 0) {
      this.y = 1;
      this.vy = 6.2;
    } else {
      this.vy = Math.max(this.vy, 4.8);
    }
    this.vx = this.rollDir * 4.2;
    this.blocking = false;
    this.attack = null;
    this.spell = null;
    this.attackHit = false;
    return true;
  };

  Fighter.prototype.fireSpell = function () {
    if (!this.spell || this.spellFired) return;
    this.spellFired = true;
    if (this.spell.type === 'shield') {
      this.shieldTimer = 75;
      this.shieldColor = this.spell.color;
      if (window.Effects) Effects.spawnShield(this.x, FLOOR_Y - this.y - 78, this.spell.color, this.spell, this);
      if (window.Sound) Sound.sfx('shield');
    } else if (window.Effects) {
      Effects.addProjectile(this, this.spell);
      if (window.Sound) Sound.sfx('proj');
    }
  };

  Fighter.prototype.applyPhysics = function () {
    if (this.y > 0 || this.vy !== 0) {
      this.y += this.vy;
      this.vy -= 0.32;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
      }
    }
    this.x += this.vx;
    if (this.state === 'roll') this.vx *= 0.94;
    else if (this.state === 'airRoll') this.vx *= 0.99;
    else if (this.state === 'dash') this.vx *= 0.985;
    else this.vx *= 0.78;
    this.x = clamp(this.x, MIN_X, MAX_X);
  };

  Fighter.prototype.tickTimers = function () {
    var id;
    for (id in this.cooldowns) {
      if (this.cooldowns[id] > 0) this.cooldowns[id]--;
    }
    if (this.shieldTimer > 0) this.shieldTimer--;
    if (this.flash > 0) this.flash--;
    if (this.deniedTimer > 0) this.deniedTimer--;
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }
  };

  Fighter.prototype.update = function (intent, opp, game) {
    intent = intent || Input.blankIntent();
    this.tickTimers();
    this.blocking = false;

    // Заморозка останавливает все действия, но не физику падения.
    if (this.freezeTimer > 0) {
      this.freezeTimer--;
      this.state = 'hit';
      this.vx *= 0.8;
      this.applyPhysics();
      return;
    }

    if (this.hitstun > 0) {
      this.hitstun--;
      this.state = 'hit';
      this.applyPhysics();
      if (this.hitstun === 0 && this.hp > 0) this.state = 'idle';
      return;
    }

    if (this.state === 'stunned') {
      this.stateTimer++;
      this.stunTimer--;
      this.applyPhysics();
      if (this.stunTimer <= 0 && this.y <= 0 && this.hp > 0) {
        this.state = 'idle';
        this.vx = 0;
      }
      return;
    }

    if (this.state === 'roll') {
      this.stateTimer++;
      if (window.Effects && Effects.spawnRollTrail && this.stateTimer % 3 === 0) {
        Effects.spawnRollTrail(this, false);
      }
      this.applyPhysics();
      if (this.stateTimer >= 24) {
        this.state = 'idle';
        this.vx = 0;
      }
      return;
    }

    if (this.state === 'airRoll') {
      this.stateTimer++;
      if (window.Effects && Effects.spawnRollTrail && this.stateTimer % 3 === 0) {
        Effects.spawnRollTrail(this, true);
      }
      if (this.y <= 0 && this.stateTimer > 8) {
        this.state = 'idle';
        this.vx = this.rollDir * 2.0;
      } else if (this.stateTimer >= 48) {
        this.state = 'idle';
        this.vx = 0;
      }
      this.applyPhysics();
      return;
    }

    if (this.state === 'down' || this.state === 'win') {
      this.applyPhysics();
      return;
    }

    // Распознанное комбо может отменить обычный удар. Это важно для
    // последовательностей из четырёх кнопок атак: ранние нажатия уже
    // могли начать анимацию, но финальное комбо всё равно сработает.
    if (this.state === 'attack' && intent.spells && intent.spells.length) {
      this.state = 'idle';
      this.attack = null;
      this.attackKind = null;
      this.attackHit = false;
      this.vx = 0;
    }

    if (this.state === 'attack') {
      this.stateTimer++;
      var a = this.attack;
      if (a && !this.attackHit && this.stateTimer >= a.active[0] && this.stateTimer <= a.active[1]) {
        if (game.checkNormalHit(this, opp, a)) this.attackHit = true;
      }
      if (this.stateTimer >= a.dur) {
        this.state = 'idle';
        this.attack = null;
        this.attackKind = null;
      }
      this.applyPhysics();
      return;
    }

    if (this.state === 'cast') {
      this.stateTimer++;
      if (!this.spellFired && this.stateTimer >= 8) this.fireSpell();
      var castDuration = this.spell && this.spell.type === 'super' ? 34 : 24;
      if (this.stateTimer >= castDuration) {
        this.state = 'idle';
        this.spell = null;
      }
      this.applyPhysics();
      return;
    }

    if (this.state === 'dash') {
      this.stateTimer++;
      if (window.Effects && this.stateTimer % 3 === 0) Effects.spawnDashTrail(this, this.spell);
      if (!this.attackHit && this.stateTimer >= 3 && this.stateTimer <= 17) {
        if (game.checkDashHit(this, opp, this.spell)) this.attackHit = true;
      }
      if (this.stateTimer >= 24) {
        this.state = 'idle';
        this.spell = null;
        this.vx = 0;
      }
      this.applyPhysics();
      return;
    }

    // В нейтральном состоянии можно начинать комбо, кувырок, прыжок или удар.
    if (opp && Math.abs(opp.x - this.x) > 3) this.facing = opp.x > this.x ? 1 : -1;
    var dir = 0;
    if (intent.left && !intent.right) dir = -1;
    else if (intent.right && !intent.left) dir = 1;

    // Roll inputs are edge-triggered by Input, so holding a direction does not
    // continuously restart the animation.  Ground and air rolls are separate.
    if (intent.roll && this.y === 0 && dir && !intent.airRoll) {
      if (this.startRoll(dir)) {
        if (window.Sound) Sound.sfx('select');
        this.applyPhysics();
        return;
      }
    }
    if (intent.airRoll && dir) {
      if (this.startAirRoll(dir, this.y === 0)) {
        if (window.Sound) Sound.sfx('jump');
        this.applyPhysics();
        return;
      }
    }

    if (intent.spells && intent.spells.length) {
      for (var s = 0; s < intent.spells.length; s++) {
        if (this.startSpell(intent.spells[s], game)) {
          this.applyPhysics();
          return;
        }
      }
    }

    if (intent.jump && this.y === 0) {
      this.state = 'idle';
      this.vy = 6.2;
      if (window.Sound) Sound.sfx('jump');
    }

    if (intent.normals && intent.normals.length) {
      for (var n = 0; n < intent.normals.length; n++) {
        if (this.startNormal(intent.normals[n])) {
          this.applyPhysics();
          return;
        }
      }
    }
    // Совместимость со старыми intent.attack / intent.magic.
    if (intent.attack && this.startNormal('jab')) {
      this.applyPhysics();
      return;
    }
    if (intent.magic && this.startNormal('slash')) {
      this.applyPhysics();
      return;
    }

    if (intent.block && this.y === 0 && !intent.jump) {
      this.state = 'block';
      this.blocking = true;
      this.vx = 0;
      this.applyPhysics();
      return;
    }

    if (intent.crouch && this.y === 0 && !intent.jump) {
      this.state = 'crouch';
      this.blocking = false;
      this.vx = 0;
      this.idleTimer++;
      this.applyPhysics();
      return;
    }

    if (dir) {
      this.state = 'walk';
      this.vx = dir * 1.65;
      this.walkTimer++;
    } else {
      this.state = 'idle';
      this.vx *= 0.55;
      this.idleTimer++;
    }
    this.applyPhysics();
  };

  Fighter.prototype.takeHit = function (damage, dir, opts) {
    opts = opts || {};
    if (this.state === 'down') return false;
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 6;
    if (opts.stun && !opts.blocked && this.hp > 0) {
      this.state = 'stunned';
      this.stateTimer = 0;
      this.stunTimer = opts.stunDuration || 90;
      this.hitstun = 0;
      this.freezeTimer = 0;
      this.blocking = false;
      this.attack = null;
      this.spell = null;
      this.attackHit = false;
      this.vx = dir * 3.2;
      this.vy = 4.8;
      this.y = Math.max(this.y, 1);
      if (window.Effects && Effects.spawnStun) {
        Effects.spawnStun(this.x, this.getCenterY(), opts.color || '#fff0a0');
      }
      return true;
    }
    if (opts.freeze && !opts.stun && this.hp > 0) this.freezeTimer = Math.max(this.freezeTimer, 70);
    if (this.hp <= 0) {
      this.state = 'down';
      this.hitstun = 0;
      this.blocking = false;
      this.shieldTimer = 0;
      this.vx = dir * 2.5;
    } else if (!opts.blocked) {
      this.state = 'hit';
      this.hitstun = opts.hitstun || 16;
      this.blocking = false;
      this.vx = dir * (opts.knockback || 2.8);
    } else {
      this.vx = dir * 0.8;
    }
    return true;
  };

  Fighter.prototype.getFrame = function () {
    if (this.state === 'down') return 'down';
    if (this.state === 'win') return 'win';
    if (this.state === 'stunned') {
      if (this.y > 0 || this.stateTimer < 10) return 'hit';
      if (this.stunTimer > 25) return 'down';
      return 'crouch_a';
    }
    if (this.state === 'roll') {
      return ['roll_a', 'roll_b', 'roll_c', 'roll_d'][Math.floor(this.stateTimer / 6) % 4];
    }
    if (this.state === 'airRoll') {
      return ['airRoll_a', 'airRoll_b', 'airRoll_c', 'airRoll_d'][Math.floor(this.stateTimer / 7) % 4];
    }
    if (this.state === 'crouch' && this.y === 0) return this.idleTimer % 36 < 18 ? 'crouch_a' : 'crouch_b';
    if (this.freezeTimer > 0 || this.state === 'hit' || this.hitstun > 0) return 'hit';
    if (this.state === 'attack') {
      return this.attack && this.attack.frame ? this.attack.frame : 'punch';
    }
    if (this.state === 'dash') return 'special';
    if (this.state === 'cast') return this.spell && this.spell.type === 'super' ? 'special' : 'cast';
    if (this.blocking || this.shieldTimer > 0) return 'block';
    if (this.y > 0) return 'jump';
    if (this.state === 'walk') {
      var walkFrame = Math.floor((this.walkTimer % 24) / 6);
      return ['walk_a', 'walk_b', 'walk_c', 'walk_d'][walkFrame];
    }
    return this.idleTimer % 36 < 18 ? 'idle_a' : 'idle_b';
  };

  Fighter.prototype.getWandY = function () {
    return FLOOR_Y - this.y - 118;
  };

  Fighter.prototype.getCenterY = function () {
    return FLOOR_Y - this.y - 78;
  };

  Fighter.prototype.getHurtbox = function () {
    return {
      x: this.x - 27,
      y: FLOOR_Y - this.y - 150,
      w: 54,
      h: 150,
    };
  };

  Fighter.prototype.draw = function (ctx) {
    var floor = FLOOR_Y - this.y;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#000000';
    ctx.fillRect(Math.round(this.x - 24 + this.y * 0.08), FLOOR_Y + 2, 48 - this.y * 0.12, 4);
    ctx.restore();

    Assets.drawFrame(ctx, this.row, this.getFrame(), this.x - FRAME_W / 2,
      floor - FRAME_H, this.facing < 0);

    if (this.shieldTimer > 0 && window.Effects && Effects.drawShield) {
      Effects.drawShield(ctx, this);
    } else if (this.shieldTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(this.stateTimer * 0.3) * 0.12;
      ctx.fillStyle = '#70e0c0';
      var left = Math.round(this.x - 34);
      var top = Math.round(floor - 148);
      ctx.fillRect(left, top, 4, 18);
      ctx.fillRect(left, top, 18, 4);
      ctx.fillRect(left + 60, top, 4, 18);
      ctx.fillRect(left + 46, top, 18, 4);
      ctx.fillRect(left, floor - 12, 4, 12);
      ctx.fillRect(left, floor - 4, 18, 4);
      ctx.fillRect(left + 60, floor - 12, 4, 12);
      ctx.fillRect(left + 46, floor - 4, 18, 4);
      ctx.restore();
    }

    if (this.freezeTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#a0e8ff';
      ctx.fillRect(Math.round(this.x - 28), Math.round(floor - 148), 56, 148);
      ctx.restore();
    }
  };

  Fighter.FLOOR_Y = FLOOR_Y;
  Fighter.MIN_X = MIN_X;
  Fighter.MAX_X = MAX_X;
  window.Fighter = Fighter;
})();

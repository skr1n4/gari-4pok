/* Игровые экраны, раунды, HUD и правила боя. */
(function () {
  'use strict';

  var W = 480;
  var H = 270;
  var RENDER_SCALE = 2; // внутренний canvas 960x540, логика остаётся 480x270
  var FLOOR_Y = 238;
  var SHORT = {
    harry: 'ГАРРИ', hermione: 'ГЕРМИОНА', ron: 'РОН', draco: 'ДРАКО',
    dumbledore: 'ДАМБЛДОР', snape: 'СНЕЙП', mcgonagall: 'МАКГОНАГГАЛ',
    voldemort: 'ВОЛДЕМОРТ',
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function panel(ctx, x, y, w, h, fill, border) {
    ctx.fillStyle = fill || 'rgba(8,6,18,0.88)';
    ctx.fillRect(x, y, w, h);
    if (border) {
      ctx.fillStyle = border;
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y, 1, h);
      ctx.fillRect(x + w - 1, y, 1, h);
    }
  }

  function txt(ctx, text, x, y, scale, color, align) {
    Font.shadow(ctx, text, x, y, scale || 1, color || '#ffffff', align || 'left');
  }

  function drawBar(ctx, x, y, w, h, value, max, color, reverse) {
    ctx.fillStyle = '#080711';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#302638';
    ctx.fillRect(x, y, w, h);
    var ratio = clamp(value / max, 0, 1);
    var fillW = Math.round(w * ratio);
    var fillX = reverse ? x + w - fillW : x;
    ctx.fillStyle = color;
    ctx.fillRect(fillX, y, fillW, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(fillX, y, fillW, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (var i = 10; i < max; i += 10) {
      var tx = x + Math.round((w * i) / max);
      ctx.fillRect(tx, y, 1, h);
    }
  }

  function drawWand(ctx, x, y, color, dir) {
    ctx.fillStyle = color || '#d4a017';
    for (var i = 0; i < 15; i++) {
      ctx.fillRect(x + i * dir, y - i, 2, 2);
    }
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(x + 15 * dir, y - 15, 3, 3);
  }

  function Game(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.characters = GameData.characters;
    this.state = 'title';
    this.mode = 0; // 0 — против компьютера, 1 — два игрока
    this.titleChoice = 0;
    this.p1Index = 0;
    this.p2Index = 1;
    this.p1Confirmed = false;
    this.p2Confirmed = false;
    this.detailIndex = 0;
    this.detailPlayer = 0;
    this.cpuTimer = 0;
    this.fighters = [];
    this.human1 = new Input.HumanController(GameData.playerControls[0]);
    this.human2 = new Input.HumanController(GameData.playerControls[1]);
    this.ai = new AIController();
    this.stageIndex = 0;
    this.round = 1;
    this.roundTime = GameData.ROUND_TIME * 60;
    this.introTimer = 0;
    this.roundOverTimer = 0;
    this.roundWinner = null;
    this.matchWinner = null;
    this.paused = false;
    this.hitstop = 0;
    this.lastSpell = null;
    this.lastSpellPlayer = 0;
    this.lastSpellTimer = 0;
    this.comboDisplay = 0;
    this.comboDisplayTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.titleBlink = 0;
    Effects.reset();
  }

  Game.prototype.comboLabel = function (spell, player) {
    var labels = GameData.playerControls[player === 1 ? 1 : 0].labels;
    var keys = spell.seq.map(function (k) { return labels[k] || k; });
    var last = keys.pop();
    return keys.join(' ') + ' + ' + last;
  };

  Game.prototype.handleGlobal = function () {
    if (Input.edge('KeyM')) {
      Sound.unlock();
      var music = Sound.toggleMusic();
      if (music) Sound.startMusic();
      this.message = music ? 'МУЗЫКА ВКЛЮЧЕНА' : 'МУЗЫКА ВЫКЛЮЧЕНА';
      this.messageTimer = 90;
    }

    var canPause = this.state === 'fight' || this.state === 'intro' || this.state === 'roundOver';
    if (Input.edge('KeyP') && canPause) {
      this.paused = !this.paused;
      Sound.sfx('select');
    }
    if (this.paused) {
      if (Input.edge('Escape') || Input.edge('Enter')) this.paused = false;
      return true;
    }
    if (Input.edge('Escape')) {
      if (canPause) {
        this.paused = true;
        return true;
      } else if (this.state === 'select' || this.state === 'matchOver') {
        this.state = 'title';
        Effects.reset();
      }
    }
    return false;
  };

  Game.prototype.update = function () {
    this.titleBlink++;
    if (this.messageTimer > 0) this.messageTimer--;
    if (this.lastSpellTimer > 0) this.lastSpellTimer--;
    if (this.comboDisplayTimer > 0) this.comboDisplayTimer--;
    if (this.handleGlobal()) return;
    if (!Assets.ready) return;

    if (this.state === 'title') this.updateTitle();
    else if (this.state === 'select') this.updateSelect();
    else if (this.state === 'intro') this.updateIntro();
    else if (this.state === 'fight') this.updateFight();
    else if (this.state === 'roundOver') this.updateRoundOver();
    else if (this.state === 'matchOver') this.updateMatchOver();
  };

  Game.prototype.updateTitle = function () {
    if (Input.edge('KeyW') || Input.edge('ArrowUp') || Input.edge('KeyA') || Input.edge('ArrowLeft')) {
      this.titleChoice = (this.titleChoice + 1) % 2;
      Sound.sfx('move');
    }
    if (Input.edge('KeyS') || Input.edge('ArrowDown') || Input.edge('KeyD') || Input.edge('ArrowRight')) {
      this.titleChoice = (this.titleChoice + 1) % 2;
      Sound.sfx('move');
    }
    if (Input.edge('Enter') || Input.edge('KeyJ') || Input.edge('Space')) {
      this.mode = this.titleChoice;
      this.state = 'select';
      this.p1Confirmed = false;
      this.p2Confirmed = false;
      this.cpuTimer = 0;
      this.detailIndex = this.p1Index;
      this.detailPlayer = 0;
      Sound.unlock();
      Sound.startMusic();
      Sound.sfx('select');
    }
  };

  Game.prototype.moveCursor = function (index, dx, dy) {
    var col = index % 4;
    var row = Math.floor(index / 4);
    col = (col + dx + 4) % 4;
    row = (row + dy + 2) % 2;
    return row * 4 + col;
  };

  Game.prototype.updateSelect = function () {
    var moved = false;
    if (!this.p1Confirmed) {
      if (Input.edge('KeyA')) { this.p1Index = this.moveCursor(this.p1Index, -1, 0); moved = true; }
      if (Input.edge('KeyD')) { this.p1Index = this.moveCursor(this.p1Index, 1, 0); moved = true; }
      if (Input.edge('KeyW')) { this.p1Index = this.moveCursor(this.p1Index, 0, -1); moved = true; }
      if (Input.edge('KeyS')) { this.p1Index = this.moveCursor(this.p1Index, 0, 1); moved = true; }
      if (moved) {
        this.detailIndex = this.p1Index;
        this.detailPlayer = 0;
        Sound.sfx('move');
      }
      if (Input.edge('KeyJ') || Input.edge('Enter')) {
        this.p1Confirmed = true;
        this.detailIndex = this.p1Index;
        this.detailPlayer = 0;
        Sound.sfx('select');
      }
    } else if (Input.edge('KeyJ') || Input.edge('Enter')) {
      this.p1Confirmed = false;
      this.cpuTimer = 0;
      Sound.sfx('move');
    }

    if (this.mode === 1 && !this.p2Confirmed) {
      var moved2 = false;
      if (Input.edge('ArrowLeft')) { this.p2Index = this.moveCursor(this.p2Index, -1, 0); moved2 = true; }
      if (Input.edge('ArrowRight')) { this.p2Index = this.moveCursor(this.p2Index, 1, 0); moved2 = true; }
      if (Input.edge('ArrowUp')) { this.p2Index = this.moveCursor(this.p2Index, 0, -1); moved2 = true; }
      if (Input.edge('ArrowDown')) { this.p2Index = this.moveCursor(this.p2Index, 0, 1); moved2 = true; }
      if (moved2) {
        this.detailIndex = this.p2Index;
        this.detailPlayer = 1;
        Sound.sfx('move');
      }
      if (Input.edge('KeyN')) {
        this.p2Confirmed = true;
        this.detailIndex = this.p2Index;
        this.detailPlayer = 1;
        Sound.sfx('select');
      }
    } else if (this.mode === 1 && Input.edge('KeyN')) {
      this.p2Confirmed = false;
      Sound.sfx('move');
    }

    if (this.mode === 0 && this.p1Confirmed) {
      if (this.cpuTimer <= 0) this.cpuTimer = 45;
      this.cpuTimer--;
      if (this.cpuTimer <= 0) {
        var offset = 1 + Math.floor(Math.random() * (this.characters.length - 1));
        this.p2Index = (this.p1Index + offset) % this.characters.length;
        this.p2Confirmed = true;
        this.startMatch();
        return;
      }
    }

    if (this.mode === 1 && this.p1Confirmed && this.p2Confirmed) this.startMatch();
  };

  Game.prototype.startMatch = function () {
    this.fighters = [
      new Fighter(this.characters[this.p1Index], this.p1Index, 145, 1, 0),
      new Fighter(this.characters[this.p2Index], this.p2Index, 335, -1, 1),
    ];
    this.fighters[0].row = Assets.rowFor(this.fighters[0].character, this.p1Index);
    this.fighters[1].row = Assets.rowFor(this.fighters[1].character, this.p2Index);
    this.round = 1;
    this.matchWinner = null;
    this.stageIndex = Math.floor(Math.random() * GameData.stages.length);
    this.startRound();
  };

  Game.prototype.startRound = function () {
    var xs = [145, 335];
    for (var i = 0; i < this.fighters.length; i++) {
      this.fighters[i].resetRound(xs[i], i === 0 ? 1 : -1);
    }
    this.state = 'intro';
    this.introTimer = 120;
    this.roundTime = GameData.ROUND_TIME * 60;
    this.roundWinner = null;
    this.paused = false;
    this.hitstop = 0;
    this.lastSpell = null;
    this.lastSpellPlayer = 0;
    this.lastSpellTimer = 0;
    this.comboDisplay = 0;
    this.comboDisplayTimer = 0;
    this.human1.buffer.length = 0;
    this.human2.buffer.length = 0;
    Effects.reset();
  };

  Game.prototype.updateIntro = function () {
    var neutral = Input.blankIntent();
    if (this.fighters.length === 2) {
      this.fighters[0].update(neutral, this.fighters[1], this);
      this.fighters[1].update(neutral, this.fighters[0], this);
    }
    Effects.update();
    this.introTimer--;
    if (this.introTimer <= 0) {
      this.state = 'fight';
      this.roundTime = GameData.ROUND_TIME * 60;
      Sound.sfx('round');
    }
  };

  Game.prototype.updateFight = function () {
    // Ввод читаем даже во время hitstop: буфер комбо не должен терять
    // нажатия, пока бойцы заморожены на несколько кадров.
    var i1 = this.human1.poll(this.fighters[0], this.fighters[1], this);
    var i2 = this.mode === 0 ?
      this.ai.poll(this.fighters[1], this.fighters[0], this) :
      this.human2.poll(this.fighters[1], this.fighters[0], this);

    if (this.hitstop > 0) {
      this.hitstop--;
      Effects.update();
      return;
    }
    this.roundTime--;
    if (this.roundTime <= 0) {
      var hp1 = this.fighters[0].hp;
      var hp2 = this.fighters[1].hp;
      this.endRound(hp1 === hp2 ? null : (hp1 > hp2 ? this.fighters[0] : this.fighters[1]));
      return;
    }

    this.fighters[0].update(i1, this.fighters[1], this);
    this.fighters[1].update(i2, this.fighters[0], this);
    this.separateFighters();
    this.updateProjectiles();
    Effects.update();
    this.checkRoundEnd();
  };

  Game.prototype.separateFighters = function () {
    if (this.fighters.length !== 2) return;
    var a = this.fighters[0];
    var b = this.fighters[1];
    var dx = b.x - a.x;
    var minDistance = 38;
    if (Math.abs(dx) < minDistance) {
      var direction = dx === 0 ? (a.facing || 1) : (dx > 0 ? 1 : -1);
      var push = (minDistance - Math.abs(dx)) / 2;
      a.x -= direction * push;
      b.x += direction * push;
      a.x = clamp(a.x, Fighter.MIN_X, Fighter.MAX_X);
      b.x = clamp(b.x, Fighter.MIN_X, Fighter.MAX_X);
    }
  };

  Game.prototype.updateProjectiles = function () {
    var list = Effects.getProjectiles();
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      var target = p.owner === this.fighters[0] ? this.fighters[1] : this.fighters[0];
      if (!target || target.state === 'down') continue;
      var box = target.getHurtbox();
      if (p.x + p.radius >= box.x && p.x - p.radius <= box.x + box.w &&
          p.y >= box.y && p.y <= box.y + box.h) {
        this.applyHit(p.owner, target, p.spell.dmg, p.dir, {
          color: p.color,
          blocked: target.blocking && target.y === 0,
          freeze: p.spell.type === 'freeze',
          stun: p.spell.stun,
          super: p.spell.type === 'super',
          knockback: p.spell.type === 'super' ? 4.5 : 3.2,
          hitstun: p.spell.type === 'super' ? 26 : 18,
        });
        if (window.Effects && Effects.spawnSpellImpact) {
          Effects.spawnSpellImpact(target.x, target.getCenterY(), p.spell);
        }
        Effects.removeProjectile(p);
      }
    }
  };

  Game.prototype.checkNormalHit = function (attacker, defender, attack) {
    if (!attacker || !defender || defender.state === 'down') return false;
    var dx = (defender.x - attacker.x) * attacker.facing;
    if (dx < -12 || dx > attack.reach) return false;
    if (Math.abs(defender.y - attacker.y) > 45) return false;
    this.applyHit(attacker, defender, attack.dmg, attacker.facing, {
      color: '#ffd24a',
      blocked: defender.blocking && defender.y === 0,
      knockback: attack.knockback || 2.4,
      hitstun: attack.hitstun || 14,
    });
    return true;
  };

  Game.prototype.checkDashHit = function (attacker, defender, spell) {
    if (!spell || !defender || defender.state === 'down') return false;
    if (Math.abs(defender.x - attacker.x) > 58) return false;
    if (Math.abs(defender.y - attacker.y) > 45) return false;
    this.applyHit(attacker, defender, spell.dmg, attacker.facing, {
      color: spell.color,
      blocked: defender.blocking && defender.y === 0,
      stun: spell.stun,
      knockback: 4.2,
      hitstun: 22,
    });
    if (window.Effects && Effects.spawnSpellImpact) {
      Effects.spawnSpellImpact(defender.x, defender.getCenterY(), spell);
    }
    return true;
  };

  Game.prototype.applyHit = function (attacker, defender, damage, dir, opts) {
    opts = opts || {};
    if (!defender || defender.state === 'down') return false;

    if (defender.shieldTimer > 0 && !opts.unblockable) {
      defender.shieldTimer = 0;
      Effects.spawnShield(defender.x, defender.getCenterY(), '#70e0c0');
      Effects.spawnHit(defender.x, defender.getCenterY(), '#70e0c0', 1);
      Sound.sfx('block');
      return false;
    }

    var blocked = !!opts.blocked && defender.y === 0;
    var actual = blocked ? Math.max(1, Math.round(damage * 0.2)) : damage;
    defender.takeHit(actual, dir, {
      blocked: blocked,
      color: opts.color,
      freeze: opts.freeze && !blocked,
      stun: opts.stun && !blocked,
      hitstun: opts.hitstun,
      knockback: opts.knockback,
    });
    if (attacker) {
      attacker.mana = Math.min(GameData.MAX_MANA, attacker.mana + (blocked ? 2 : 6));
      if (!blocked) {
        attacker.combo = attacker.comboTimer > 0 ? attacker.combo + 1 : 1;
        attacker.comboTimer = 75;
        if (attacker.combo >= 2) {
          this.comboDisplay = attacker.combo;
          this.comboDisplayTimer = 75;
        }
      }
    }

    var x = defender.x;
    var y = defender.getCenterY();
    Effects.spawnHit(x, y, opts.color || '#ffd24a', blocked ? 1 : (opts.super ? 3 : 2));
    Effects.spawnDamage(x, y, actual, blocked ? '#a0c0ff' : '#ffffff');
    if (blocked) Sound.sfx('block');
    else Sound.sfx(actual >= 12 ? 'hit2' : 'hit');
    this.hitstop = blocked ? 2 : (opts.super ? 9 : 5);
    if (opts.super) Effects.screenFlash(opts.color || '#ffffff', 0.42);
    return true;
  };

  Game.prototype.checkRoundEnd = function () {
    if (this.state !== 'fight' || this.fighters.length !== 2) return;
    var down1 = this.fighters[0].hp <= 0;
    var down2 = this.fighters[1].hp <= 0;
    if (down1 || down2) this.endRound(down1 && down2 ? null : (down1 ? this.fighters[1] : this.fighters[0]));
  };

  Game.prototype.endRound = function (winner) {
    if (this.state !== 'fight') return;
    this.state = 'roundOver';
    this.roundOverTimer = 150;
    this.roundWinner = winner;
    if (winner) {
      winner.roundWins++;
      winner.state = 'win';
      winner.hitstun = 0;
      winner.stunTimer = 0;
      winner.freezeTimer = 0;
      winner.attack = null;
      winner.spell = null;
      winner.vx = 0;
      if (winner.roundWins >= GameData.ROUNDS_TO_WIN) this.matchWinner = winner;
    }
    for (var i = 0; i < this.fighters.length; i++) {
      var fighter = this.fighters[i];
      if (fighter === winner) continue;
      if (fighter.hp <= 0) {
        fighter.state = 'down';
      } else {
        fighter.state = 'idle';
        fighter.hitstun = 0;
        fighter.freezeTimer = 0;
        fighter.vx = 0;
      }
      fighter.attack = null;
      fighter.spell = null;
      fighter.stunTimer = 0;
    }
    Sound.sfx('ko');
    Effects.screenFlash(winner ? '#ffd24a' : '#a0a0c0', 0.35);
  };

  Game.prototype.updateRoundOver = function () {
    var neutral = Input.blankIntent();
    if (this.fighters.length === 2) {
      this.fighters[0].update(neutral, this.fighters[1], this);
      this.fighters[1].update(neutral, this.fighters[0], this);
    }
    Effects.update();
    this.roundOverTimer--;
    if (this.roundOverTimer <= 0) {
      if (this.matchWinner) this.state = 'matchOver';
      else {
        this.round++;
        this.startRound();
      }
    }
  };

  Game.prototype.updateMatchOver = function () {
    Effects.update();
    if (Input.edge('Enter') || Input.edge('KeyJ') || Input.edge('Space')) this.startMatch();
  };

  Game.prototype.draw = function () {
    var ctx = this.ctx;
    if (ctx.setTransform) ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (!Assets.ready) {
      ctx.fillStyle = '#090713';
      ctx.fillRect(0, 0, W, H);
      txt(ctx, 'ЗАГРУЗКА...', W / 2, H / 2, 2, '#d4a017', 'center');
      return;
    }

    if (this.state === 'title') this.drawTitle(ctx);
    else if (this.state === 'select') this.drawSelect(ctx);
    else this.drawWorld(ctx);

    if (this.state === 'roundOver') this.drawRoundOver(ctx);
    if (this.state === 'matchOver') this.drawMatchOver(ctx);
    if (this.paused) this.drawPause(ctx);
    if (this.messageTimer > 0) {
      panel(ctx, 120, 232, 240, 18, 'rgba(8,6,18,0.92)', '#6a5090');
      txt(ctx, this.message, W / 2, 238, 1, '#ffffff', 'center');
    }
  };

  Game.prototype.drawTitle = function (ctx) {
    Assets.drawBG(ctx, 0);
    ctx.fillStyle = 'rgba(5,3,15,0.68)';
    ctx.fillRect(0, 0, W, H);
    drawWand(ctx, 52, 74, '#d4a017', 1);
    drawWand(ctx, 428, 74, '#7aff5a', -1);
    txt(ctx, 'ГАРРИ ПОТТЕР', W / 2, 25, 3, '#ffd24a', 'center');
    txt(ctx, 'МАГИЧЕСКИЙ ФАЙТИНГ', W / 2, 54, 2, '#ffffff', 'center');
    txt(ctx, 'ПАЛОЧКИ. КОМБО. МАГИЯ.', W / 2, 76, 1, '#b9a8e0', 'center');

    Assets.drawPortrait(ctx, 0, 42, 94, 58);
    Assets.drawPortrait(ctx, 7, 380, 94, 58);
    txt(ctx, 'ГАРРИ', 71, 156, 1, '#ffd24a', 'center');
    txt(ctx, 'ВОЛДЕМОРТ', 409, 156, 1, '#7aff5a', 'center');

    panel(ctx, 126, 94, 228, 72, 'rgba(8,6,18,0.88)', '#6a5090');
    var options = ['1 ИГРОК — ПРОТИВ КОМПЬЮТЕРА', '2 ИГРОКА — НА ОДНОЙ КЛАВИАТУРЕ'];
    for (var i = 0; i < options.length; i++) {
      txt(ctx, options[i], W / 2, 108 + i * 24, 1,
        this.titleChoice === i ? '#ffd24a' : '#8f84aa', 'center');
      if (this.titleChoice === i) txt(ctx, '>', 136, 108 + i * 24, 1, '#ffd24a');
    }
    if (Math.floor(this.titleBlink / 30) % 2 === 0) {
      txt(ctx, 'ENTER — НАЧАТЬ', W / 2, 188, 2, '#ffffff', 'center');
    }
    txt(ctx, 'W/S — ВЫБОР РЕЖИМА', W / 2, 216, 1, '#b9a8e0', 'center');
    txt(ctx, 'M — МУЗЫКА   P — ПАУЗА В БОЮ', W / 2, 232, 1, '#8f84aa', 'center');
    txt(ctx, 'ФАНАТСКАЯ ИГРА. ОРИГИНАЛЬНЫЙ ПИКСЕЛЬ-АРТ.', W / 2, 246, 1, '#665b80', 'center');
    txt(ctx, Input.getGamepadStatus(), W / 2, 258, 1, '#8f84aa', 'center');
  };

  Game.prototype.drawSelect = function (ctx) {
    Assets.drawBG(ctx, (this.p1Index + this.p2Index) % GameData.stages.length);
    ctx.fillStyle = 'rgba(5,3,15,0.78)';
    ctx.fillRect(0, 0, W, H);
    txt(ctx, 'ВЫБЕРИТЕ МАГА', W / 2, 8, 2, '#ffd24a', 'center');

    for (var i = 0; i < this.characters.length; i++) {
      var x = 18 + (i % 4) * 114;
      var y = 40 + Math.floor(i / 4) * 70;
      var selected1 = this.p1Index === i;
      var selected2 = this.mode === 1 && this.p2Index === i;
      panel(ctx, x, y, 106, 64, 'rgba(20,14,34,0.94)',
        selected1 && selected2 ? '#ff8a50' : (selected1 ? '#ffd24a' : (selected2 ? '#ff6060' : '#403452')));
      Assets.drawPortrait(ctx, i, x + 4, y + 4, 42);
      txt(ctx, SHORT[this.characters[i].id], x + 50, y + 8, 1,
        selected1 || selected2 ? '#ffffff' : '#b9a8e0');
      txt(ctx, 'П1', x + 50, y + 25, 1, selected1 ? '#ffd24a' : '#665b80');
      txt(ctx, this.mode === 0 ? 'CPU' : 'П2', x + 50, y + 39, 1,
        selected2 ? '#ff6060' : '#665b80');
      if (selected1) txt(ctx, '1', x + 91, y + 4, 1, '#ffd24a');
      if (selected2) txt(ctx, '2', x + 96, y + 4, 1, '#ff6060');
    }

    var character = this.characters[this.detailIndex];
    panel(ctx, 10, 184, 460, 80, 'rgba(8,6,18,0.94)', '#6a5090');
    Assets.drawPortrait(ctx, this.detailIndex, 405, 190, 52);
    txt(ctx, character.name, 16, 190, 1, '#ffd24a');
    txt(ctx, this.mode === 0 && this.p1Confirmed ? 'КОМПЬЮТЕР ВЫБИРАЕТ...' :
      (this.p1Confirmed ? 'П1 ГОТОВ' : 'П1: J — ВЫБРАТЬ'),
    395, 190, 1, this.p1Confirmed ? '#70e0c0' : '#8f84aa', 'right');
    txt(ctx, 'ПАЛОЧКА: ' + character.wandName, 16, 201, 1, '#b9a8e0');
    txt(ctx, 'АТАКИ: J K L I', 395, 201, 1, '#8f84aa', 'right');
    for (var s = 0; s < character.spells.length; s++) {
      var spell = character.spells[s];
      txt(ctx, this.comboLabel(spell, this.detailPlayer) + '  ' + spell.name,
        16, 212 + s * 9, 1, spell.color);
    }
    txt(ctx, 'П1: A/D/W/S + J K L I   П2: СТРЕЛКИ + N B V C', 16, 256, 1, '#b9a8e0');
    if (this.mode === 1) {
      txt(ctx, this.p2Confirmed ? 'П2 ГОТОВ' : 'П2: N — ВЫБРАТЬ', 464, 256, 1,
        this.p2Confirmed ? '#70e0c0' : '#8f84aa', 'right');
    }
  };

  Game.prototype.drawWorld = function (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    var shake = Effects.getShake();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    Assets.drawBG(ctx, this.stageIndex);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, FLOOR_Y + 5, W, H - FLOOR_Y - 5);
    for (var i = 0; i < this.fighters.length; i++) this.fighters[i].draw(ctx);
    Effects.draw(ctx);
    ctx.restore();
    Effects.drawFlash(ctx);
    this.drawHUD(ctx);
    if (this.state === 'intro') this.drawIntro(ctx);
  };

  Game.prototype.drawHUD = function (ctx) {
    if (this.fighters.length !== 2) return;
    var a = this.fighters[0];
    var b = this.fighters[1];
    ctx.fillStyle = 'rgba(5,4,14,0.82)';
    ctx.fillRect(0, 0, W, 49);
    Assets.drawPortrait(ctx, a.playerIndex === 0 ? this.p1Index : this.p2Index, 6, 5, 34);
    Assets.drawPortrait(ctx, b.playerIndex === 0 ? this.p1Index : this.p2Index, 440, 5, 34);
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(5, 4, 36, 1);
    ctx.fillRect(439, 4, 36, 1);
    ctx.fillStyle = '#ff6060';
    ctx.fillRect(5, 39, 36, 1);
    ctx.fillRect(439, 39, 36, 1);

    txt(ctx, SHORT[a.character.id], 44, 6, 1, '#ffd24a');
    txt(ctx, SHORT[b.character.id], 436, 6, 1, '#ff6060', 'right');
    var hpColorA = a.hp > 50 ? '#70e06a' : (a.hp > 25 ? '#ffd24a' : '#ff6060');
    var hpColorB = b.hp > 50 ? '#70e06a' : (b.hp > 25 ? '#ffd24a' : '#ff6060');
    drawBar(ctx, 44, 18, 170, 8, a.hp, GameData.MAX_HP, hpColorA, false);
    drawBar(ctx, 266, 18, 170, 8, b.hp, GameData.MAX_HP, hpColorB, true);
    drawBar(ctx, 44, 31, 170, 4, a.mana, GameData.MAX_MANA, '#8a70ff', false);
    drawBar(ctx, 266, 31, 170, 4, b.mana, GameData.MAX_MANA, '#8a70ff', true);
    txt(ctx, 'МАНА', 44, 38, 1, '#8f84aa');
    txt(ctx, 'МАНА', 436, 38, 1, '#8f84aa', 'right');

    txt(ctx, String(Math.max(0, Math.ceil(this.roundTime / 60))), W / 2, 6, 2, '#ffffff', 'center');
    txt(ctx, 'РАУНД ' + this.round, W / 2, 25, 1, '#b9a8e0', 'center');
    txt(ctx, GameData.stages[this.stageIndex].name, W / 2, 38, 1, '#8f84aa', 'center');
    for (var i = 0; i < GameData.ROUNDS_TO_WIN; i++) {
      ctx.fillStyle = i < a.roundWins ? '#ffd24a' : '#403452';
      ctx.fillRect(218 - i * 8, 45, 5, 3);
      ctx.fillStyle = i < b.roundWins ? '#ff6060' : '#403452';
      ctx.fillRect(257 + i * 8, 45, 5, 3);
    }

    if (this.comboDisplayTimer > 0 && this.comboDisplay >= 2) {
      txt(ctx, 'СЕРИЯ x' + this.comboDisplay, W / 2, 56, 2, '#ffd24a', 'center');
    }
    ctx.fillStyle = 'rgba(5,4,14,0.82)';
    ctx.fillRect(0, 249, W, 21);
    if (this.lastSpell && this.lastSpellTimer > 0) {
      txt(ctx, this.comboLabel(this.lastSpell, this.lastSpellPlayer) + '  ' + this.lastSpell.name,
        6, 255, 1, this.lastSpell.color);
    } else {
      txt(ctx, 'J K L I / N B V C — АТАКИ   S/↓ — ПРИСЕД   SHIFT — БЛОК', 6, 255, 1, '#8f84aa');
    }
    txt(ctx, 'P — ПАУЗА', 474, 255, 1, '#8f84aa', 'right');
  };

  Game.prototype.drawIntro = function (ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, 49, W, 200);
    panel(ctx, 92, 91, 296, 82, 'rgba(8,6,18,0.92)', '#d4a017');
    txt(ctx, GameData.stages[this.stageIndex].name, W / 2, 103, 2, '#ffd24a', 'center');
    txt(ctx, 'РАУНД ' + this.round, W / 2, 129, 2, '#ffffff', 'center');
    txt(ctx, 'ГОТОВЬСЯ...', W / 2, 153, 1, '#b9a8e0', 'center');
  };

  Game.prototype.drawRoundOver = function (ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(0, 49, W, 200);
    panel(ctx, 82, 91, 316, 82, 'rgba(8,6,18,0.94)', '#d4a017');
    var ko = this.fighters.some(function (f) { return f.hp <= 0; });
    txt(ctx, ko ? 'КО!' : 'ВРЕМЯ ВЫШЛО', W / 2, 103, 3, '#ff6060', 'center');
    txt(ctx, this.roundWinner ? 'ПОБЕДИЛ ' + SHORT[this.roundWinner.character.id] : 'НИЧЬЯ',
      W / 2, 137, 2, '#ffd24a', 'center');
    txt(ctx, 'СЧЁТ: ' + this.fighters[0].roundWins + ' : ' + this.fighters[1].roundWins,
      W / 2, 157, 1, '#b9a8e0', 'center');
  };

  Game.prototype.drawMatchOver = function (ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 60, 72, 360, 126, 'rgba(8,6,18,0.95)', '#ffd24a');
    txt(ctx, 'ПОБЕДИЛ', W / 2, 88, 2, '#b9a8e0', 'center');
    if (this.matchWinner) {
      txt(ctx, this.matchWinner.character.name, W / 2, 116, 2, '#ffd24a', 'center');
      Assets.drawPortrait(ctx, this.matchWinner.playerIndex === 0 ? this.p1Index : this.p2Index,
        W / 2 - 29, 140, 58);
    }
    txt(ctx, 'ENTER — РЕВАНШ', W / 2, 207, 1, '#ffffff', 'center');
    txt(ctx, 'ESC — ГЛАВНОЕ МЕНЮ', W / 2, 222, 1, '#8f84aa', 'center');
  };

  Game.prototype.drawPause = function (ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 60, 42, 360, 196, 'rgba(8,6,18,0.96)', '#8a70ff');
    txt(ctx, 'ПАУЗА', W / 2, 54, 3, '#ffd24a', 'center');
    txt(ctx, 'P / ENTER — ПРОДОЛЖИТЬ', W / 2, 82, 1, '#ffffff', 'center');
    txt(ctx, 'П1: A/D/W/S — ПРИСЕД, SHIFT — БЛОК', W / 2, 104, 1, '#b9a8e0', 'center');
    txt(ctx, 'J K L I — ЧЕТЫРЕ РАЗНЫЕ АТАКИ', W / 2, 118, 1, '#ffd24a', 'center');
    txt(ctx, 'П2: СТРЕЛКИ — ПРИСЕД, ПРАВЫЙ SHIFT — БЛОК', W / 2, 138, 1, '#b9a8e0', 'center');
    txt(ctx, 'N B V C — ЧЕТЫРЕ РАЗНЫЕ АТАКИ', W / 2, 152, 1, '#ffd24a', 'center');
    txt(ctx, 'КОМБО МОЖЕТ СОСТОЯТЬ ИЗ 4 НАЖАТИЙ', W / 2, 174, 1, '#ffd24a', 'center');
    txt(ctx, 'ПРИСЕД+НАПРАВЛЕНИЕ — КУВЫРОК НА ЗЕМЛЕ', W / 2, 188, 1, '#8f84aa', 'center');
    txt(ctx, 'ПРЫЖОК+НАПРАВЛЕНИЕ — КУВЫРОК В ВОЗДУХЕ', W / 2, 200, 1, '#8f84aa', 'center');
    txt(ctx, 'M — МУЗЫКА', W / 2, 214, 1, '#8f84aa', 'center');
    txt(ctx, 'ГЕЙМПАД: A/B/X/Y — АТАКИ, LB/LT — БЛОК', W / 2, 225, 1, '#8f84aa', 'center');
  };

  window.Game = Game;
})();

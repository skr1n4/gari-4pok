/* Компьютерный противник: держит дистанцию, блокирует и использует комбо-заклинания. */
(function () {
  'use strict';

  function AIController() {
    this.think = 20;
    this.pending = null;
    this.blockTimer = 0;
    this.moveDir = 0;
  }

  AIController.prototype.chooseSpell = function (f) {
    var available = f.character.spells.filter(function (spell) {
      return (f.cooldowns[spell.id] || 0) <= 0 && (!spell.cost || f.mana >= spell.cost);
    });
    if (!available.length) return null;
    return available[Math.floor(Math.random() * available.length)];
  };

  AIController.prototype.poll = function (f, opp, game) {
    var intent = Input.blankIntent();
    if (!f || !opp || game.state !== 'fight' || f.state === 'down') return intent;

    if (this.blockTimer > 0) {
      this.blockTimer--;
      intent.block = true;
      return intent;
    }

    var dist = Math.abs(opp.x - f.x);
    var toward = opp.x > f.x ? 1 : -1;

    // Реакция на атаку или заклинание соперника — иногда блокируем.
    if ((opp.state === 'attack' || opp.state === 'cast') && dist < 95 && Math.random() < 0.035) {
      this.blockTimer = 22 + Math.floor(Math.random() * 18);
      intent.block = true;
      return intent;
    }

    if (this.pending) {
      var action = this.pending;
      this.pending = null;
      if (action === 'attack') {
        intent.normals.push('jab');
      } else if (action === 'magic') {
        intent.normals.push(Math.random() < 0.5 ? 'slash' : 'wand');
      } else if (action === 'upper') {
        intent.normals.push('upper');
      } else if (action === 'jump') {
        intent.jump = true;
      } else if (action === 'block') {
        this.blockTimer = 24 + Math.floor(Math.random() * 20);
        intent.block = true;
      } else if (action === 'spell') {
        var spell = this.chooseSpell(f);
        if (spell) intent.spells.push(spell);
        else intent.normals.push(dist < 55 ? 'jab' : 'wand');
      }
      this.think = 24 + Math.floor(Math.random() * 30);
      return intent;
    }

    this.think--;
    if (this.think <= 0) {
      var r = Math.random();
      if (dist < 48) {
        if (r < 0.42) this.pending = 'attack';
        else if (r < 0.62) this.pending = 'magic';
        else if (r < 0.78) this.pending = 'spell';
        else if (r < 0.88) this.pending = 'block';
        else this.pending = 'move';
      } else if (dist < 105) {
        if (r < 0.30) this.pending = 'spell';
        else if (r < 0.48) this.pending = 'attack';
        else if (r < 0.62) this.pending = 'magic';
        else if (r < 0.78) this.pending = 'block';
        else if (r < 0.88) this.pending = 'jump';
        else this.pending = 'move';
      } else {
        if (r < 0.46) this.pending = 'spell';
        else if (r < 0.72) this.pending = 'move';
        else if (r < 0.84) this.pending = 'jump';
        else this.pending = 'block';
      }
      this.think = 12 + Math.floor(Math.random() * 18);
    }

    // Движение продолжается между решениями.
    if (dist > 48) this.moveDir = toward;
    else if (dist < 30) this.moveDir = -toward;
    else this.moveDir = 0;
    if (this.moveDir < 0) intent.left = true;
    else if (this.moveDir > 0) intent.right = true;
    return intent;
  };

  window.AIController = AIController;
})();

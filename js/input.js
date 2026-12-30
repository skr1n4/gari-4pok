/* Клавиатура, буфер комбо и поддержка двух геймпадов.
   L/R/D/U — направления, 1/2/3/4 — четыре кнопки атак.
   Геймпад 1 управляет P1, геймпад 2 — P2; клавиатура работает параллельно. */
(function () {
  'use strict';

  var down = {};
  var pressedEdge = {};
  var padDown = [{}, {}];
  var padEdge = [{}, {}];
  var padPrevious = [{}, {}];
  var padAxis = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

  var KEYCODES = [
    'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK', 'KeyL', 'KeyI',
    'KeyN', 'KeyB', 'KeyV', 'KeyC',
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'Comma', 'Period', 'Enter', 'Escape', 'KeyM', 'KeyP', 'Space',
    'ShiftLeft', 'ShiftRight',
  ];

  window.addEventListener('keydown', function (e) {
    if (KEYCODES.indexOf(e.code) >= 0) e.preventDefault();
    if (!down[e.code]) pressedEdge[e.code] = true;
    down[e.code] = true;
    if (window.Sound) Sound.unlock();
  });
  window.addEventListener('keyup', function (e) {
    down[e.code] = false;
  });
  window.addEventListener('blur', function () {
    down = {};
    pressedEdge = {};
    padDown = [{}, {}];
    padEdge = [{}, {}];
    padPrevious = [{}, {}];
    padAxis = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  });

  function isDown(code) {
    return !!down[code] || !!padDown[0][code] || !!padDown[1][code];
  }

  function edge(code) {
    return !!pressedEdge[code] || !!padEdge[0][code] || !!padEdge[1][code];
  }

  function postUpdate() {
    pressedEdge = {};
    padEdge = [{}, {}];
  }

  function blankIntent() {
    return {
      left: false, right: false, jump: false, block: false,
      crouch: false, roll: false, airRoll: false,
      normals: [], spells: [],
      attack: false, magic: false,
    };
  }

  function connectedPads() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    try {
      var all = navigator.getGamepads();
      // Keep the browser's slot indices: a null first slot must not turn the
      // second connected gamepad into P1.
      var result = [];
      for (var i = 0; i < Math.min(all.length, 2); i++) {
        if (all[i] && all[i].connected !== false) result[i] = all[i];
      }
      return result;
    } catch (e) {
      return [];
    }
  }

  function padButton(pad, index) {
    var button = pad.buttons && pad.buttons[index];
    return !!(button && (button.pressed || button.value > 0.5));
  }

  function padAxisValue(pad, index) {
    return pad.axes && typeof pad.axes[index] === 'number' ? pad.axes[index] : 0;
  }

  // Гистерезис не даёт стику дёргать прыжок/присед при дрожании осей.
  function axisDirection(value, previous) {
    var deadzone = 0.45;
    var release = 0.20;
    if (value < -deadzone) return -1;
    if (value > deadzone) return 1;
    if (Math.abs(value) < release) return 0;
    return previous;
  }

  function setKey(target, code, active) {
    if (code && active) target[code] = true;
  }

  function controlMap(slot) {
    if (window.GameData && GameData.playerControls) {
      return GameData.playerControls[slot];
    }
    return slot === 0 ? {
      left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', block: 'ShiftLeft',
      buttons: ['KeyJ', 'KeyK', 'KeyL', 'KeyI'],
    } : {
      left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', block: 'ShiftRight',
      buttons: ['KeyN', 'KeyB', 'KeyV', 'KeyC'],
    };
  }

  /* Виртуальные клавиши геймпада попадают в ту же систему, что и клавиатура. */
  function pollGamepads() {
    var pads = connectedPads();
    for (var slot = 0; slot < 2; slot++) {
      var pad = pads[slot];
      var desired = {};
      if (pad) {
        var map = controlMap(slot);
        padAxis[slot].x = axisDirection(padAxisValue(pad, 0), padAxis[slot].x);
        padAxis[slot].y = axisDirection(padAxisValue(pad, 1), padAxis[slot].y);

        var left = padButton(pad, 14) || padAxis[slot].x < 0;
        var right = padButton(pad, 15) || padAxis[slot].x > 0;
        var up = padButton(pad, 12) || padAxis[slot].y < 0;
        var downButton = padButton(pad, 13) || padAxis[slot].y > 0;
        setKey(desired, map.left, left);
        setKey(desired, map.right, right);
        setKey(desired, map.up, up);
        setKey(desired, map.down, downButton);
        if (map.block) setKey(desired, map.block, padButton(pad, 4) || padButton(pad, 6));

        // Standard mapping: A/B/X/Y — четыре атаки.
        for (var i = 0; i < 4; i++) {
          setKey(desired, map.buttons[i], padButton(pad, i));
        }
        // Start работает и как старт в меню, и как пауза в бою.
        if (padButton(pad, 9)) {
          setKey(desired, 'Enter', true);
          setKey(desired, 'KeyP', true);
        }
        if (padButton(pad, 8)) setKey(desired, 'Escape', true);
      } else {
        padAxis[slot].x = 0;
        padAxis[slot].y = 0;
      }

      var previous = padPrevious[slot] || {};
      var nextEdge = {};
      var codes = {};
      var code;
      for (code in previous) codes[code] = true;
      for (code in desired) codes[code] = true;
      for (code in codes) {
        if (desired[code] && !previous[code]) {
          nextEdge[code] = true;
          if (window.Sound) Sound.unlock();
        }
      }
      padDown[slot] = desired;
      padPrevious[slot] = desired;
      padEdge[slot] = nextEdge;
    }
  }

  function gamepadStatus() {
    var pads = connectedPads();
    var count = 0;
    var onlySlot = -1;
    for (var i = 0; i < pads.length; i++) {
      if (pads[i]) {
        count++;
        onlySlot = i;
      }
    }
    if (!count) return 'ГЕЙМПАДЫ: НЕ ПОДКЛЮЧЕНЫ';
    if (count === 1) return 'ГЕЙМПАД: P' + (onlySlot + 1) + ' ПОДКЛЮЧЕН';
    return 'ГЕЙМПАДЫ: P1 + P2';
  }

  function HumanController(map) {
    this.map = map;
    this.buffer = [];
  }

  HumanController.prototype.pushKey = function (k) {
    this.buffer.push({ k: k, t: performance.now() });
    if (this.buffer.length > 32) this.buffer.shift();
  };

  HumanController.prototype.poll = function (f, opp, game) {
    var m = this.map;
    var intent = blankIntent();
    var edges = [
      [m.left, 'L'], [m.right, 'R'], [m.up, 'U'], [m.down, 'D'],
    ];
    var i;

    if (m.buttons) {
      for (i = 0; i < m.buttons.length; i++) {
        edges.push([m.buttons[i], String(i + 1)]);
      }
    } else {
      edges.push([m.atk, '1'], [m.mag, '2']);
    }

    // Даже во время hitstop последняя кнопка комбо попадает в буфер.
    for (i = 0; i < edges.length; i++) {
      if (edge(edges[i][0])) this.pushKey(edges[i][1]);
    }

    intent.left = isDown(m.left);
    intent.right = isDown(m.right);
    intent.crouch = isDown(m.down);
    intent.block = m.block ? isDown(m.block) : false;
    intent.jump = edge(m.up);
    var jumpHeld = isDown(m.up);
    var directionHeld = intent.left || intent.right;
    var directionPressed = edge(m.left) || edge(m.right);
    var crouchPressed = edge(m.down);
    // A fresh direction press while crouching starts a ground roll.  On the
    // ground, simultaneous jump+direction starts an air roll; if the direction
    // was already held, W remains a normal jump.  Once airborne, either input
    // order can start the aerial roll.
    var airborne = f ? f.y > 0 : true;
    intent.roll = intent.crouch && directionHeld && (crouchPressed || directionPressed);
    intent.airRoll = directionHeld && (
      (intent.jump && (airborne || directionPressed)) ||
      (jumpHeld && directionPressed && airborne)
    );

    if (m.buttons) {
      intent.attack = edge(m.buttons[0]);
      intent.magic = edge(m.buttons[2]);
    } else {
      intent.attack = edge(m.atk);
      intent.magic = edge(m.mag);
    }

    // Во время hitstop бойцы не обновляются, но буфер сохраняем.
    if (game && game.hitstop > 0) return intent;

    if (m.buttons && window.GameData) {
      for (i = 0; i < m.buttons.length; i++) {
        if (edge(m.buttons[i])) intent.normals.push(GameData.attackKinds[i]);
      }
    } else {
      if (intent.attack) intent.normals.push('jab');
      if (intent.magic) intent.normals.push('slash');
    }

    var now = performance.now();
    while (this.buffer.length && now - this.buffer[0].t > 1500) this.buffer.shift();

    // Ищем только заклинания выбранного персонажа. Сначала длинные комбо.
    var spells = f && f.character ? f.character.spells : [];
    var ordered = spells.slice().sort(function (a, b) {
      return b.seq.length - a.seq.length;
    });
    for (i = 0; i < ordered.length; i++) {
      var spell = ordered[i];
      var seq = spell.seq;
      if (this.buffer.length < seq.length) continue;
      var matches = true;
      for (var j = 0; j < seq.length; j++) {
        var entry = this.buffer[this.buffer.length - seq.length + j];
        if (entry.k !== seq[j]) { matches = false; break; }
      }
      if (matches) {
        intent.spells.push(spell);
        this.buffer.length = 0;
        break;
      }
    }
    return intent;
  };

  window.Input = {
    isDown: isDown,
    edge: edge,
    postUpdate: postUpdate,
    blankIntent: blankIntent,
    HumanController: HumanController,
    pollGamepads: pollGamepads,
    getGamepadStatus: gamepadStatus,
  };
})();

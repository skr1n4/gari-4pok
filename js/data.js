/* Данные игры: бойцы, четыре кнопки атак и комбо до четырёх нажатий.
   Токены ввода: L/R/D/U — направления, 1/2/3/4 — четыре кнопки атак. */
(function () {
  'use strict';

  function S(id, name, seq, type, color, dmg, speed, cd, size, cost) {
    var spell = {
      id: id, name: name, seq: seq, type: type, color: color,
      dmg: dmg, speed: speed, cd: cd, size: size,
    };
    if (cost) spell.cost = cost;
    return spell;
  }

  var CHARACTERS = [
    {
      id: 'harry', name: 'ГАРРИ ПОТТЕР', title: 'МАЛЬЧИК, КОТОРЫЙ ВЫЖИЛ',
      wandName: 'БОЛИГОЛОВ + ПЕРО ФЕНИКСА',
      spells: [
        S('expelliarmus', 'ЭКСПЕЛЛИАРМУС', ['L', 'L', '1'], 'proj', '#ff4040', 11, 3.4, 50, 1),
        S('stupefy', 'СТАНЕФАЙ', ['R', 'R', '2'], 'proj', '#ffd24a', 9, 4.4, 40, 1),
        S('patronum', 'ЭКСПЕКТО ПАТРОНУМ', ['D', 'R', '3', '1'], 'super', '#c8e8ff', 30, 5.0, 0, 3, 60),
        S('leviosa', 'ЛЕВИОСА', ['L', 'R', '2', '3'], 'dash', '#a080ff', 14, 8.5, 140, 0),
        S('expelliarmus_max', 'ЭКСПЕЛЛИАРМУС МАКСИМА', ['1', '2', '3', '4'], 'super', '#ff8040', 28, 5.2, 0, 3, 60),
      ],
    },
    {
      id: 'hermione', name: 'ГЕРМИОНА ГРЕЙНДЖЕР', title: 'САМАЯ УМНАЯ ВЕДЬМА',
      wandName: 'ВИНОГРАДНАЯ ЛОЗА',
      spells: [
        S('obliviate', 'ОБЛИВИЭЙТ', ['L', 'L', '1'], 'proj', '#60c8ff', 10, 3.6, 45, 1),
        S('protego', 'ПРОТЕГО', ['R', 'R', '2'], 'shield', '#70e0c0', 0, 0, 260, 0),
        S('petrificus', 'ПЕТРИФИКУС ТОТАЛУС', ['D', 'R', '3', '1'], 'freeze', '#b0e0ff', 8, 4.0, 200, 1),
        S('flagrate', 'ФЛАГРЕЙТ', ['L', 'R', '2', '3'], 'proj', '#ff8020', 12, 4.8, 90, 2),
        S('lashcorpus', 'ЛЕВИКОРПУС', ['1', '2', '3', '4'], 'dash', '#a080ff', 18, 9.0, 0, 0, 60),
      ],
    },
    {
      id: 'ron', name: 'РОН УИЗЛИ', title: 'ВЕРНЫЙ ДРУГ',
      wandName: 'ИВА',
      spells: [
        S('stupefy', 'СТАНЕФАЙ', ['L', 'L', '1'], 'proj', '#ffd24a', 11, 3.4, 50, 1),
        S('expelliarmus', 'ЭКСПЕЛЛИАРМУС', ['R', 'R', '2'], 'proj', '#ff4040', 10, 4.2, 45, 1),
        S('lashcorpus', 'ЛЕВИКОРПУС', ['D', 'R', '3', '1'], 'dash', '#a080ff', 16, 8.5, 150, 0),
        S('ferula', 'ФЕРУЛА', ['L', 'R', '2', '3'], 'proj', '#d09050', 10, 4.0, 80, 1),
        S('stupefy_max', 'СТАНЕФАЙ МАКСИМА', ['1', '2', '3', '4'], 'super', '#ffe070', 28, 5.0, 0, 3, 60),
      ],
    },
    {
      id: 'draco', name: 'ДРАКО МАЛФОЙ', title: 'НАСЛЕДНИК СЛИЗЕРИНА',
      wandName: 'БОЯРЫШНИК',
      spells: [
        S('sectum', 'СЕКТУМСЕМПРА', ['L', 'L', '1'], 'proj', '#80ffa0', 12, 3.2, 55, 1),
        S('incendio', 'ИНСЕНДИО', ['R', 'R', '2'], 'proj', '#ff8020', 10, 4.6, 45, 1),
        S('crucio', 'КРУЦИО', ['D', 'R', '3', '1'], 'super', '#7aff5a', 28, 5.2, 0, 3, 60),
        S('bombarda', 'БОМБАРДА', ['L', 'R', '2', '3'], 'proj', '#30a060', 13, 4.4, 100, 2),
        S('sectum_max', 'СЕКТУМСЕМПРА МАКСИМА', ['1', '2', '3', '4'], 'super', '#c0ffd2', 30, 5.4, 0, 3, 60),
      ],
    },
    {
      id: 'dumbledore', name: 'АЛЬБУС ДАМБЛДОР', title: 'ДИРЕКТОР ХОГВАРТСА',
      wandName: 'БУЗИНА',
      spells: [
        S('fire', 'ИНСЕНДИО МАКСИМА', ['L', 'L', '1'], 'proj', '#ff7020', 11, 3.6, 50, 2),
        S('protego_max', 'ПРОТЕГО МАКСИМА', ['R', 'R', '2'], 'shield', '#c0a0ff', 0, 0, 240, 0),
        S('phoenix', 'ФЕНИКС', ['D', 'R', '3', '1'], 'super', '#ffb040', 30, 4.6, 0, 3, 60),
        S('evanesco', 'ЭВАНЕСЦЕ', ['L', 'R', '2', '3'], 'freeze', '#b0e0ff', 8, 4.0, 180, 1),
        S('fidelio', 'ФИДЕЛИУС', ['1', '2', '3', '4'], 'shield', '#ffe9a0', 0, 0, 0, 0, 60),
      ],
    },
    {
      id: 'snape', name: 'СЕВЕРУС СНЕЙП', title: 'МАСТЕР ЗЕЛИЙ',
      wandName: 'ТИС',
      spells: [
        S('expelliarmus', 'ЭКСПЕЛЛИАРМУС', ['L', 'L', '1'], 'proj', '#ff4040', 10, 3.8, 45, 1),
        S('sectum', 'СЕКТУМСЕМПРА', ['R', 'R', '2'], 'proj', '#80ffa0', 11, 4.2, 50, 1),
        S('muffliato', 'МАФФЛИАТО', ['D', 'R', '3', '1'], 'freeze', '#a0c0ff', 8, 4.0, 210, 1),
        S('bombarda', 'БОМБАРДА', ['L', 'R', '2', '3'], 'proj', '#40c080', 12, 4.2, 95, 2),
        S('lashcorpus_max', 'ЛЕВИКОРПУС МАКСИМА', ['1', '2', '3', '4'], 'dash', '#b080ff', 22, 10.0, 0, 0, 60),
      ],
    },
    {
      id: 'mcgonagall', name: 'МИНЕРВА МАКГОНАГГАЛ', title: 'ГЛАВА ГРИФФОРА',
      wandName: 'РЯБИНА',
      spells: [
        S('transfiguration', 'ТРАНСФИГУРАЦИЯ', ['L', 'L', '1'], 'proj', '#e0a0ff', 10, 3.6, 45, 1),
        S('protego', 'ПРОТЕГО', ['R', 'R', '2'], 'shield', '#70e0c0', 0, 0, 250, 0),
        S('piertotum', 'ПЬЕРТОТУМ ТОТАЛУС', ['D', 'R', '3', '1'], 'super', '#d0d0e0', 30, 4.4, 0, 3, 60),
        S('evanesco', 'ЭВАНЕСЦЕ', ['L', 'R', '2', '3'], 'freeze', '#b0e0ff', 8, 4.0, 180, 1),
        S('transfiguration_max', 'ТРАНСФИГУРАЦИЯ МАКСИМА', ['1', '2', '3', '4'], 'super', '#f0c0ff', 29, 4.8, 0, 3, 60),
      ],
    },
    {
      id: 'voldemort', name: 'ВОЛДЕМОРТ', title: 'ТОЙ, КОГО НЕЛЬЗЯ НАЗЫВАТЬ',
      wandName: 'ТИС',
      spells: [
        S('avada', 'АВАДА КЕДАВРА', ['L', 'L', '1'], 'proj', '#50ff40', 13, 3.8, 55, 2),
        S('crucio', 'КРУЦИО', ['R', 'R', '2'], 'proj', '#7aff5a', 10, 4.4, 45, 1),
        S('inferi', 'ИНФЕРИ', ['D', 'R', '3', '1'], 'super', '#90ff70', 32, 4.8, 0, 3, 60),
        S('sectum', 'СЕКТУМСЕМПРА', ['L', 'R', '2', '3'], 'proj', '#30c060', 13, 4.6, 90, 2),
        S('avada_max', 'АВАДА КЕДАВРА МАКСИМА', ['1', '2', '3', '4'], 'super', '#b0ff80', 34, 5.4, 0, 3, 60),
      ],
    },
  ];

  // Stupefy and the freezing spells knock the target down instead of leaving
  // it standing in a hit animation.  The visual spell style remains unchanged.
  for (var characterIndex = 0; characterIndex < CHARACTERS.length; characterIndex++) {
    var characterSpells = CHARACTERS[characterIndex].spells;
    for (var spellIndex = 0; spellIndex < characterSpells.length; spellIndex++) {
      var spell = characterSpells[spellIndex];
      if (spell.type === 'freeze' || spell.id === 'stupefy' || spell.id === 'stupefy_max') {
        spell.stun = true;
      }
    }
  }

  // Четыре разные нормальные атаки на четырёх кнопках.
  var NORMALS = {
    jab:   { dmg: 4, dur: 15, active: [5, 9],  reach: 58, frame: 'punch',  knockback: 2.4, hitstun: 14 },
    slash: { dmg: 7, dur: 21, active: [8, 13], reach: 72, frame: 'kick',   knockback: 3.8, hitstun: 20 },
    wand:  { dmg: 6, dur: 18, active: [6, 11], reach: 82, frame: 'cast',   knockback: 3.0, hitstun: 17 },
    upper: { dmg: 8, dur: 24, active: [7, 14], reach: 62, frame: 'special', knockback: 4.2, hitstun: 23 },
  };

  var PLAYER_CONTROLS = [
    {
      left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', block: 'ShiftLeft',
      buttons: ['KeyJ', 'KeyK', 'KeyL', 'KeyI'],
      labels: { L: 'A', R: 'D', D: 'S', U: 'W', '1': 'J', '2': 'K', '3': 'L', '4': 'I' },
    },
    {
      left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', block: 'ShiftRight',
      buttons: ['KeyN', 'KeyB', 'KeyV', 'KeyC'],
      labels: { L: '←', R: '→', D: '↓', U: '↑', '1': 'N', '2': 'B', '3': 'V', '4': 'C' },
    },
  ];

  var STAGES = [
    { name: 'БОЛЬШОЙ ЗАЛ', bg: 'assets/bg_hall.png' },
    { name: 'ЗАПРЕЩЁННЫЙ ЛЕС', bg: 'assets/bg_forest.png' },
    { name: 'КВИДДИЧ', bg: 'assets/bg_quidditch.png' },
  ];

  window.GameData = {
    characters: CHARACTERS,
    normals: NORMALS,
    playerControls: PLAYER_CONTROLS,
    attackKinds: ['jab', 'slash', 'wand', 'upper'],
    stages: STAGES,
    ROUND_TIME: 60,
    ROUNDS_TO_WIN: 2,
    MAX_HP: 100,
    MAX_MANA: 100,
  };
})();

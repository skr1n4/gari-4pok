/* Точка входа: фиксированные 60 FPS и масштабирование canvas без сглаживания. */
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  var game = new Game(canvas, ctx);
  // Для отладки в консоли: gariGame.state, gariGame.fighters и т.д.
  window.gariGame = game;

  function resize() {
    var availableW = Math.max(320, window.innerWidth - 24);
    var availableH = Math.max(180, window.innerHeight - 72);
    var scale = Math.min(availableW / 480, availableH / 270);
    scale = Math.max(0.5, scale);
    canvas.style.width = Math.floor(480 * scale) + 'px';
    canvas.style.height = Math.floor(270 * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  Assets.load(function () {
    ctx.imageSmoothingEnabled = false;
  });

  var STEP = 1000 / 60;
  var last = performance.now();
  var accumulator = 0;

  function frame(now) {
    var delta = Math.min(100, now - last);
    last = now;
    accumulator += delta;
    var steps = 0;
    while (accumulator >= STEP && steps < 5) {
      Input.pollGamepads();
      game.update();
      Input.postUpdate();
      accumulator -= STEP;
      steps++;
    }
    if (steps === 5) accumulator = 0;
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

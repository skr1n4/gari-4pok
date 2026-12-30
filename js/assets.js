/* Загрузка и отрисовка процедурных пиксельных ассетов. */
(function () {
  'use strict';

  var FRAMES = ['idle_a', 'idle_b', 'crouch_a', 'crouch_b',
    'walk_a', 'walk_b', 'walk_c', 'walk_d', 'jump',
    'roll_a', 'roll_b', 'roll_c', 'roll_d',
    'airRoll_a', 'airRoll_b', 'airRoll_c', 'airRoll_d',
    'punch', 'kick', 'cast', 'hit', 'block', 'down', 'win', 'special'];
  var ASSET_VERSION = '?v=20261230-6';

  var A = {
    ready: false,
    sheet: null,
    portraits: null,
    bgs: [],
    manifest: null,
    frameW: 256,
    frameH: 320,
    logicalFrameW: 128,
    logicalFrameH: 160,
    portraitSize: 156,
  };

  function fallbackManifest() {
    var chars = (window.GameData && GameData.characters) || [];
    return {
      frames: FRAMES,
      frame_w: 256,
      frame_h: 320,
      portrait_size: 156,
      chars: chars.map(function (c, i) {
        return { id: c.id, row: i, portrait: i };
      }),
    };
  }

  function loadImage(src, cb) {
    var img = new Image();
    img.onload = function () { cb(img); };
    img.onerror = function () {
      console.error('Не удалось загрузить ' + src);
      cb(null);
    };
    img.src = src;
  }

  A.load = function (onDone) {
    var pending = 6; // пять изображений и manifest.json
    var finished = false;
    function done() {
      pending--;
      if (pending === 0 && !finished) {
        finished = true;
        if (!A.manifest) A.manifest = fallbackManifest();
        A.frameW = A.manifest.frame_w || 256;
        A.frameH = A.manifest.frame_h || 320;
        A.portraitSize = A.manifest.portrait_size || 156;
        A.ready = true;
        onDone();
      }
    }

    loadImage('assets/sprites.png' + ASSET_VERSION, function (img) { A.sheet = img; done(); });
    loadImage('assets/portraits.png' + ASSET_VERSION, function (img) { A.portraits = img; done(); });
    loadImage('assets/bg_hall.png' + ASSET_VERSION, function (img) { A.bgs[0] = img; done(); });
    loadImage('assets/bg_forest.png' + ASSET_VERSION, function (img) { A.bgs[1] = img; done(); });
    loadImage('assets/bg_quidditch.png' + ASSET_VERSION, function (img) { A.bgs[2] = img; done(); });

    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'assets/manifest.json' + ASSET_VERSION, true);
      xhr.onload = function () {
        try { A.manifest = JSON.parse(xhr.responseText); } catch (e) { A.manifest = null; }
        done();
      };
      xhr.onerror = function () { A.manifest = null; done(); };
      xhr.send();
    } catch (e) {
      A.manifest = null;
      done();
    }
  };

  A.rowFor = function (character, index) {
    if (A.manifest && A.manifest.chars) {
      for (var i = 0; i < A.manifest.chars.length; i++) {
        if (A.manifest.chars[i].id === character.id) return A.manifest.chars[i].row;
      }
    }
    return typeof index === 'number' ? index : 0;
  };

  /* кадр спрайт-листа: charRow — строка персонажа, frameName — имя кадра */
  A.drawFrame = function (ctx, charRow, frameName, x, y, flip) {
    if (!A.sheet || !A.manifest) return;
    var frames = A.manifest.frames || FRAMES;
    var fi = frames.indexOf(frameName);
    if (fi < 0) fi = 0;
    var sx = fi * A.frameW;
    var sy = charRow * A.frameH;
    var dw = A.logicalFrameW || 128;
    var dh = A.logicalFrameH || 160;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(Math.round(x) + dw, Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(A.sheet, sx, sy, A.frameW, A.frameH, 0, 0, dw, dh);
    } else {
      ctx.drawImage(A.sheet, sx, sy, A.frameW, A.frameH,
        Math.round(x), Math.round(y), dw, dh);
    }
    ctx.restore();
  };

  A.drawPortrait = function (ctx, idx, x, y, size) {
    if (!A.portraits) return;
    size = size || 78;
    var s = A.portraitSize;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(A.portraits, idx * s, 0, s, s, Math.round(x), Math.round(y), size, size);
  };

  A.drawBG = function (ctx, idx) {
    var img = A.bgs[idx];
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 480, 270);
    } else {
      ctx.fillStyle = '#171027';
      ctx.fillRect(0, 0, 480, 270);
    }
  };

  window.Assets = A;
})();

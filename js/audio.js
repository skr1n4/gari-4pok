/* Процедурный звук на WebAudio: все эффекты и музыка синтезируются кодом. */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var musicGain = null;
  var noiseBuf = null;
  var musicOn = true;
  var musicTimer = null;
  var nextNoteTime = 0;
  var step = 0;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      var len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      return false;
    }
  }

  function now() { return ctx.currentTime; }

  function env(g, t0, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  function tone(freq, type, t0, dur, peak, dest, slideTo) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env(g, t0, 0.005, peak, dur);
    o.connect(g);
    g.connect(dest || master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise(t0, dur, peak, filterFreq, dest, q) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 1000;
    f.Q.value = q || 1;
    var g = ctx.createGain();
    env(g, t0, 0.004, peak, dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  var SFX = {
    hit: function (t) {
      noise(t, 0.09, 0.5, 900, null, 0.8);
      tone(140, 'sine', t, 0.12, 0.7, null, 60);
    },
    hit2: function (t) {
      noise(t, 0.12, 0.55, 700, null, 0.8);
      tone(110, 'sine', t, 0.16, 0.8, null, 45);
    },
    block: function (t) {
      tone(700, 'square', t, 0.05, 0.25, null, 500);
      noise(t, 0.05, 0.2, 3000, null, 2);
    },
    cast: function (t) {
      tone(500, 'square', t, 0.1, 0.22, null, 900);
      tone(750, 'square', t + 0.05, 0.1, 0.18, null, 1200);
    },
    proj: function (t) {
      tone(900, 'sawtooth', t, 0.18, 0.2, null, 300);
    },
    jump: function (t) { tone(300, 'square', t, 0.09, 0.18, null, 520); },
    ko: function (t) {
      noise(t, 0.4, 0.6, 300, null, 0.6);
      tone(90, 'sine', t, 0.5, 0.9, null, 30);
    },
    select: function (t) { tone(660, 'square', t, 0.06, 0.2, null, 880); },
    move: function (t) { tone(440, 'square', t, 0.04, 0.14, null, 440); },
    super: function (t) {
      tone(200, 'sawtooth', t, 0.5, 0.35, null, 1200);
      noise(t + 0.1, 0.4, 0.3, 1500, null, 1);
    },
    fatality: function (t) {
      tone(60, 'sawtooth', t, 0.8, 0.5, null, 40);
      noise(t, 0.7, 0.5, 250, null, 0.5);
      tone(800, 'square', t + 0.2, 0.4, 0.2, null, 100);
    },
    freeze: function (t) {
      tone(1200, 'triangle', t, 0.25, 0.25, null, 2400);
      tone(1600, 'triangle', t + 0.08, 0.25, 0.2, null, 3200);
    },
    shield: function (t) { tone(350, 'triangle', t, 0.2, 0.25, null, 700); },
    round: function (t) {
      tone(520, 'square', t, 0.09, 0.25);
      tone(780, 'square', t + 0.1, 0.12, 0.25);
    },
    deny: function (t) { tone(180, 'square', t, 0.08, 0.2, null, 120); },
  };

  function sfx(name) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    var fn = SFX[name];
    if (fn) fn(now());
  }

  /* --- простая чиптюн-петля: бас + арпеджио, Ля минор --- */
  // частоты: ноты в герцах
  var N = {
    A2: 110, C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196, A3: 220,
    B3: 246.9, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440,
    B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880,
  };
  var BASS = [N.A2, N.A2, N.E3, N.A2, N.F3, N.F3, N.C3, N.G3];
  var LEAD = [N.A4, N.C5, N.E5, N.C5, N.F4, N.A4, N.C5, N.A4,
              N.D4, N.F4, N.A4, N.D5, N.E5, N.C5, N.B4, N.G4];
  var STEP_DUR = 60 / 132 / 2; // восьмые при 132 BPM

  function scheduleStep(t, i) {
    var b = BASS[i % BASS.length];
    tone(b, 'triangle', t, STEP_DUR * 0.9, 0.5, musicGain);
    if (i % 2 === 0) {
      var l = LEAD[(i / 2) % LEAD.length];
      tone(l, 'square', t, STEP_DUR * 0.7, 0.16, musicGain);
    }
    if (i % 4 === 2) {
      noise(t, 0.03, 0.06, 6000, musicGain, 2); // хэт
    }
  }

  function musicLoop() {
    if (!ctx) return;
    while (nextNoteTime < ctx.currentTime + 0.18) {
      if (musicOn) scheduleStep(nextNoteTime, step);
      step++;
      nextNoteTime += STEP_DUR;
    }
  }

  function startMusic() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (musicTimer) return;
    nextNoteTime = ctx.currentTime + 0.1;
    step = 0;
    musicTimer = setInterval(musicLoop, 60);
  }

  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function toggleMusic() {
    musicOn = !musicOn;
    return musicOn;
  }

  window.Sound = {
    sfx: sfx,
    startMusic: startMusic,
    stopMusic: stopMusic,
    toggleMusic: toggleMusic,
    unlock: ensure,
    isMusicOn: function () { return musicOn; },
  };
})();

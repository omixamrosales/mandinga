// ─────────────────────────────────────────────────────────────
//  Sonido: todo sintetizado con Web Audio (no hay archivos).
//  La guitarra es una cuerda punteada con el algoritmo Karplus-Strong.
// ─────────────────────────────────────────────────────────────

const SFX = (() => {
  let ctx = null, master = null;
  let muted = false;
  try { muted = localStorage.getItem('mandinga-mute') === '1'; } catch (e) { /* sin storage */ }

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const now = () => ctx.currentTime;
  const ready = () => !muted && ac();

  // Envolvente rápida: ataque corto y caída exponencial
  function env(g, t, peak, dur, attack = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  // Ruido blanco (se genera una vez)
  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    return s;
  }

  // Golpe de ruido filtrado: sirve para clacks de dados, vidrio, etc.
  function burst(t, { dur = 0.03, freq = 3000, q = 4, gain = 0.3, type = 'bandpass' } = {}) {
    const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t, gain, dur, 0.001);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  function tone(t, freq, { dur = 0.12, type = 'square', gain = 0.12, to = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, gain, dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Cuerda de guitarra (Karplus-Strong), cacheada por frecuencia
  const strings = {};
  function pluckBuf(freq, dur) {
    const key = Math.round(freq) + ':' + dur;
    if (strings[key]) return strings[key];
    const sr = ctx.sampleRate, len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    for (let i = 0; i < len; i++) {
      const next = (p + 1) % N;
      const v = 0.5 * (ring[p] + ring[next]) * 0.996;
      d[i] = ring[p];
      ring[p] = v;
      p = next;
    }
    return (strings[key] = buf);
  }

  function pluck(t, freq, { dur = 1.2, gain = 0.35 } = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = pluckBuf(freq, dur);
    f.type = 'lowpass'; f.frequency.value = 3200;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
  }

  // Rasguido: las cuerdas una atrás de otra
  function strum(t, freqs, gap = 0.035, opts = {}) {
    freqs.forEach((f, i) => pluck(t + i * gap, f, opts));
  }

  const semis = (base, n) => base * Math.pow(2, n / 12);

  // ── Música: milonga campera en Mi menor ──
  // Compás de 2/4 en semicorcheas (8 por compás), con el ritmo de milonga 3+3+2:
  // el bajo marca las semicorcheas 0, 3 y 6 y la guitarra rasguea en el medio.
  let musicOn = true;
  try { musicOn = localStorage.getItem('mandinga-music') !== '0'; } catch (e) { /* sin storage */ }
  let musicGain = null, musicTimer = null, mood = 'normal';
  let step16 = 0, nextTime = 0;

  const CH = {
    Em: { bass: [82.41, 123.47], chord: [164.81, 196.0, 246.94, 329.63] },
    Am: { bass: [110.0, 82.41], chord: [164.81, 220.0, 261.63, 329.63] },
    B7: { bass: [61.74, 92.5], chord: [155.56, 220.0, 246.94, 311.13] },
    C:  { bass: [65.41, 98.0], chord: [164.81, 196.0, 261.63, 329.63] },
    F:  { bass: [87.31, 130.81], chord: [174.61, 220.0, 261.63, 349.23] }, // Fa sobre Mi: frigio, del diablo
  };
  const PROG = {
    normal: ['Em', 'Em', 'B7', 'B7', 'Am', 'Em', 'B7', 'Em', 'Em', 'C', 'B7', 'Em', 'Am', 'Em', 'B7', 'Em'],
    boss:   ['Em', 'F', 'Em', 'F', 'Am', 'F', 'B7', 'Em'],
  };
  const BPM = { normal: 92, boss: 80 };

  function scheduleStep(t) {
    const prog = PROG[mood];
    const bar = Math.floor(step16 / 8) % prog.length;
    const s = step16 % 8;
    const ch = CH[prog[bar]];
    const pl = (f, dur, gain) => pluckTo(t, f, dur, gain);
    // Bajo 3+3+2
    if (s === 0) pl(ch.bass[0], 1.0, 0.5);
    if (s === 3) pl(ch.bass[1], 0.8, 0.38);
    if (s === 6) pl(ch.bass[0], 0.8, 0.42);
    // Rasguido corto ("chasquido") en las otras
    if (s === 2 || s === 5 || s === 7) {
      ch.chord.forEach((f, i) => pl(f, 0.35, 0.11 - i * 0.012 + (s === 2 ? 0.02 : 0)));
    }
    // Punteo: una notita de la melodía de vez en cuando, en compases pares
    if (bar % 2 === 1 && (s === 0 || s === 3 || s === 6) && Math.random() < 0.55) {
      const f = ch.chord[1 + rnd(3)] * 2;
      pl(f, 0.9, 0.16);
    }
  }

  function pluckTo(t, freq, dur, gain) {
    const s = ctx.createBufferSource(), gn = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = pluckBuf(freq, dur);
    f.type = 'lowpass'; f.frequency.value = 2400;
    gn.gain.setValueAtTime(gain, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(gn).connect(musicGain);
    s.start(t);
  }

  function musicTick() {
    if (!ctx) return;
    const sixteenth = 60 / BPM[mood] / 4;
    while (nextTime < ctx.currentTime + 0.15) {
      // un poquito de "swing" humano
      scheduleStep(nextTime + (Math.random() - 0.5) * 0.008);
      nextTime += sixteenth;
      step16++;
    }
  }

  function startMusic() {
    if (!musicOn || musicTimer || !ac()) return;
    if (!musicGain) {
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.32;
      musicGain.connect(ctx.destination);
    }
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 1.5);
    nextTime = ctx.currentTime + 0.1;
    step16 = 0;
    musicTimer = setInterval(musicTick, 30);
  }

  function stopMusic() {
    if (!musicTimer) return;
    clearInterval(musicTimer);
    musicTimer = null;
    if (musicGain) {
      musicGain.gain.cancelScheduledValues(ctx.currentTime);
      musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
      musicGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    }
  }

  return {
    get musicOn() { return musicOn; },
    startMusic,
    toggleMusic() {
      musicOn = !musicOn;
      try { localStorage.setItem('mandinga-music', musicOn ? '1' : '0'); } catch (e) { /* sin storage */ }
      musicOn ? startMusic() : stopMusic();
      return musicOn;
    },
    // 'normal' o 'boss': en las apariciones la milonga se pone lenta y oscura
    setMood(m) {
      if (m === mood || !PROG[m]) return;
      mood = m;
      step16 = Math.ceil(step16 / 8) * 8; // cambia al principio de un compás
    },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('mandinga-mute', muted ? '1' : '0'); } catch (e) { /* sin storage */ }
      return muted;
    },
    unlock() { if (!muted) ac(); },

    // Dados sacudiéndose en el cubilete
    rattle(n = 5, dur = 0.38) {
      if (!ready()) return;
      const t0 = now();
      const hits = 6 + n * 3;
      for (let i = 0; i < hits; i++) {
        const t = t0 + Math.random() * dur;
        burst(t, { dur: 0.018 + Math.random() * 0.02, freq: 2200 + Math.random() * 2600, q: 6, gain: 0.12 + Math.random() * 0.12 });
      }
    },
    // Un dado que cae en la mesa de madera
    land(i = 0) {
      if (!ready()) return;
      const t = now();
      burst(t, { dur: 0.05, freq: 900 + Math.random() * 400, q: 2, gain: 0.35 });
      tone(t, 170 + Math.random() * 40 + i * 6, { dur: 0.07, type: 'triangle', gain: 0.18, to: 90 });
      // rebotito
      burst(t + 0.07, { dur: 0.03, freq: 1400, q: 3, gain: 0.12 });
    },
    select() { if (ready()) tone(now(), 660, { dur: 0.06, type: 'triangle', gain: 0.12, to: 880 }); },
    deselect() { if (ready()) tone(now(), 520, { dur: 0.06, type: 'triangle', gain: 0.1, to: 380 }); },
    // Fichas: cada una más aguda (como en Balatro)
    chip(step = 0) {
      if (!ready()) return;
      const t = now();
      tone(t, semis(392, Math.min(step, 24)), { dur: 0.09, type: 'square', gain: 0.07 });
      burst(t, { dur: 0.02, freq: 5000, q: 8, gain: 0.08 });
    },
    mult(step = 0) {
      if (!ready()) return;
      const t = now();
      tone(t, semis(220, Math.min(step, 24)), { dur: 0.14, type: 'sawtooth', gain: 0.08, to: semis(330, Math.min(step, 24)) });
    },
    xmult() {
      if (!ready()) return;
      const t = now();
      tone(t, 180, { dur: 0.25, type: 'sawtooth', gain: 0.1, to: 720 });
      burst(t, { dur: 0.12, freq: 1200, q: 1, gain: 0.15 });
    },
    amuleto() { if (ready()) pluck(now(), semis(330, Math.floor(Math.random() * 5) * 2), { dur: 0.6, gain: 0.3 }); },
    total() {
      if (!ready()) return;
      const t = now();
      tone(t, 784, { dur: 0.08, type: 'square', gain: 0.08 });
      tone(t + 0.07, 1175, { dur: 0.2, type: 'square', gain: 0.08 });
    },
    tick(step = 0) { if (ready()) tone(now(), 900 + step * 40, { dur: 0.025, type: 'square', gain: 0.035 }); },
    servida() {
      if (!ready()) return;
      const t = now();
      [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.06, f, { dur: 0.18, type: 'square', gain: 0.07 }));
    },
    glass() {
      if (!ready()) return;
      const t = now();
      for (let i = 0; i < 8; i++) burst(t + i * 0.025, { dur: 0.06, freq: 4000 + Math.random() * 4000, q: 12, gain: 0.18 });
    },
    coin() {
      if (!ready()) return;
      const t = now();
      tone(t, 988, { dur: 0.07, type: 'square', gain: 0.07 });
      tone(t + 0.06, 1319, { dur: 0.25, type: 'square', gain: 0.07 });
    },
    // Glu-glu de un trago
    glug() {
      if (!ready()) return;
      const t = now();
      for (let i = 0; i < 4; i++) tone(t + i * 0.11, 160 + Math.random() * 60, { dur: 0.09, type: 'sine', gain: 0.3, to: 320 + Math.random() * 80 });
    },
    boss() {
      if (!ready()) return;
      const t = now();
      tone(t, 55, { dur: 1.4, type: 'sawtooth', gain: 0.09, to: 49 });
      strum(t + 0.05, [82.4, 116.5, 164.8], 0.09, { dur: 1.6, gain: 0.3 }); // tritono: el acorde del diablo
    },
    // Ganaste la mano: rasguido criollo en Mi mayor
    win() {
      if (!ready()) return;
      const t = now();
      const E = [82.4, 123.5, 164.8, 207.7, 246.9, 329.6];
      strum(t, E, 0.03, { dur: 1.6, gain: 0.28 });
      strum(t + 0.35, E.slice(2), 0.025, { dur: 1.4, gain: 0.22 });
      strum(t + 0.6, [110, 164.8, 220, 277.2, 329.6], 0.03, { dur: 1.8, gain: 0.25 });
    },
    // Perdiste: Mi menor que se apaga
    lose() {
      if (!ready()) return;
      const t = now();
      [329.6, 246.9, 196, 164.8, 123.5, 82.4].forEach((f, i) => pluck(t + i * 0.16, f, { dur: 1.6, gain: 0.3 }));
    },
    click() { if (ready()) burst(now(), { dur: 0.02, freq: 2500, q: 3, gain: 0.12 }); },
  };
})();

// Every sound is made in code. Each entry is [label, function(kit, startTime)] and returns its length in seconds.
const SOUNDS = (() => {
  const kit = (ctx, out) => {
    const env = (g, t, d, v, a = .02, r = .08) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r)); g.gain.linearRampToValueAtTime(0, t + d) };
    const line = (p, t, d, v) => { v = [].concat(v); p.setValueAtTime(v[0], t); v.forEach((x, i) => i && p.linearRampToValueAtTime(x, t + d * i / (v.length - 1))) };
    let nb;
    const src = () => { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1 } const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; return s };
    const K = {
      tone(t, d, f, v = .2, type = 'sine', a, r, to = out) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; line(o.frequency, t, d, f); env(g, t, d, v, a, r); o.connect(g).connect(to); o.start(t); o.stop(t + d + .05) },
      bell(t, f, v = .25, d = 1.2) { [[1, 1], [2.76, .45], [5.4, .2]].forEach(([m, k]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + d / m ** .5); o.connect(g).connect(out); o.start(t); o.stop(t + d) }) },
      noise(t, d, f, v = .3, q = 1, type = 'bandpass', a = .005, r) { const s = src(), b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = type; b.Q.value = q; line(b.frequency, t, d, f); env(g, t, d, v, a, r ?? d * .8); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .05) },
      filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(out); return b },
      // A voice: buzzing throat, then moving mouth resonances
      voice(t, d, pitch, forms, v = .5, a = .05, r = .15, rough = 0) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; line(o.frequency, t, d, pitch); env(g, t, d, v, a, r); o.connect(g);
        if (rough) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rough; lg.gain.value = pitch[0] * .12; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d) }
        forms.forEach(([f, q, k]) => { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.Q.value = q; line(b.frequency, t, d, f); bg.gain.value = k; g.connect(b).connect(bg).connect(out) });
        o.start(t); o.stop(t + d + .05);
      }
    };
    return K;
  };
  const list = {
    steam: ['Train whistle', (k, t) => { const w = (t, d) => { [311, 370, 466, 554].forEach(f => k.tone(t, d, [f * .94, f, f, f, f * .95], .11, 'triangle', .07, .16)); k.noise(t, d, 1800, .05, .7, 'bandpass', .05, .15) }; w(t, .45); w(t + .6, 1.25); let x = t + 2.1; for (let i = 0; i < 12; i++) { k.noise(x, .15, [900, 350], i % 4 ? .35 : .55, .8); x += .3 - i * .012 } return x - t }],
    fast: ['Fast train horn', (k, t) => { [370, 466].forEach(f => k.tone(t, .6, f, .16, 'sawtooth', .03, .1, k.filt('lowpass', 1500))); [311, 392].forEach(f => k.tone(t + .65, .9, f, .16, 'sawtooth', .03, .2, k.filt('lowpass', 1500))); k.noise(t + 1.3, 2, [300, 1700, 250], .5, .7, 'bandpass', .8, 1); return 3.4 }],
    tram: ['Tram bell', (k, t) => { [0, .28, .85, 1.13, 1.7, 1.98].forEach(x => k.bell(t + x, 1180, .3)); return 3.2 }],
    car: ['Beep beep, vroom', (k, t) => { const b = (t, d) => [415, 523].forEach(f => k.tone(t, d, f, .15, 'square', .01, .03, k.filt('lowpass', 1800))); b(t, .16); b(t + .26, .32); const lp = k.filt('lowpass', 700); k.tone(t + .85, 1.9, [55, 130, 95, 190, 210], .4, 'sawtooth', .08, .5, lp); k.tone(t + .85, 1.9, [83, 196, 142, 285, 315], .22, 'square', .08, .5, lp); k.noise(t + .85, 1.9, [200, 700], .15, .7, 'bandpass', .1, .5); return 2.9 }],
    fire: ['Fire siren', (k, t) => { const lp = k.filt('lowpass', 2600); k.tone(t, 3.6, [560, 1180, 560, 1180, 560, 1180, 520], .2, 'sawtooth', .1, .3, lp); k.tone(t, 3.6, [563, 1186, 563, 1186, 563, 1186, 523], .12, 'square', .1, .3, lp); return 3.7 }],
    digger: ['Digger beeps', (k, t) => { const lp = k.filt('lowpass', 260); k.tone(t, 3.6, [48, 58, 50, 62, 48], .55, 'sawtooth', .2, .4, lp); for (let i = 0; i < 4; i++) k.tone(t + .3 + i * .75, .38, 1050, .13, 'square', .005, .02, k.filt('lowpass', 2500)); k.noise(t + 2.9, .8, [500, 180], .6, .6, 'lowpass', .02, .6); return 3.8 }],
    cow: ['Moo', (k, t) => { const m = (t, d) => k.voice(t, d, [105, 135, 150, 142, 98], [[[250, 420, 560, 480, 260], 5, 1.9], [[700, 850, 950, 850, 700], 7, .8], [[2200, 2300], 9, .12]], .75, .18, .35); m(t, 1.7); m(t + 2.1, 1.9); return 4.1 }],
    duck: ['Quack quack', (k, t) => { [[0, .2, 1], [.3, .19, .97], [.58, .18, .94], [.85, .17, .9], [1.5, .22, 1.02], [1.82, .2, .97]].forEach(([x, d, p]) => k.voice(t + x, d, [250 * p, 285 * p, 215 * p], [[[900, 1250, 950], 5, 1.5], [[2100, 2500, 2100], 7, 1.1], [[3300, 3300], 9, .5]], .75, .015, .06, 62)); return 2.1 }],
    cat: ['Meow', (k, t) => { const m = (t, d, p) => k.voice(t, d, [480 * p, 680 * p, 720 * p, 600 * p, 430 * p], [[[500, 1100, 1300, 900, 500], 4, 1.4], [[2300, 2500, 2100, 1500, 1000], 6, .7], [[3700, 3900, 3500], 9, .25]], .5, .09, .25); m(t, .75, 1); m(t + 1.05, 1, .93); return 2.2 }],
    ice: ['Ice cream chimes', (k, t) => { [[0, 784], [.2, 988], [.4, 1175], [.8, 988], [1, 1175], [1.2, 1568], [1.7, 1319], [1.9, 1175], [2.1, 988], [2.4, 1175], [2.6, 880], [2.8, 784]].forEach(([x, f]) => { k.bell(t + x, f, .22, .9); k.tone(t + x, .16, f / 2, .06, 'triangle', .005, .1) }); return 3.8 }],
    popcorn: ['Popping', (k, t) => { let x = 0, n = 0; while (x < 3.4) { const f = 420 + Math.random() * 500; k.tone(t + x, .06, [f * 1.9, f], .4, 'sine', .002, .05); k.noise(t + x, .035, 2600, .5, .8); x += x < 1 ? .1 + Math.random() * .28 : x < 2.4 ? .04 + Math.random() * .11 : .15 + Math.random() * .3; n++ } return 3.6 }],
    apple: ['Crunch crunch', (k, t) => { const c = (t, v) => { k.noise(t, .09, [3800, 1800], v, .6); for (let i = 0; i < 9; i++) k.noise(t + .03 + i * .022 + Math.random() * .012, .024, 1300 + Math.random() * 3000, v * (1 - i * .08), 2); k.tone(t, .07, [190, 80], v * .5) }; c(t, 1); [.65, .98, 1.31, 1.64].forEach((x, i) => c(t + x, .5 - i * .07)); k.voice(t + 2.05, .8, [210, 270, 240, 180], [[[320, 360], 5, 1.8], [[1000, 1000], 8, .25]], .5, .1, .25); return 3 }],
    bells: ['Happy bells', (k, t) => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => k.bell(t + i * .17, f, .28, 1.3)); return 2.2 }],
    laugh: ['Ta-da', (k, t) => { [[0, .14], [.18, 1.1]].forEach(([x, d]) => [392, 494, 587, 784].forEach(f => k.tone(t + x, d, f, .11, 'sawtooth', .02, d * .5, k.filt('lowpass', 2400)))); k.noise(t + .18, 1, 6500, .14, .6, 'bandpass', .005); return 1.5 }]
  };
  return { list, kit };
})();

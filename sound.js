/* Zvuk: příroda, oheň, kroky a klidná hudba. Vše se počítá ve Web Audio, žádné nahrávky se nestahují.
   createSound() vrací { start, volumes, update, step, wake, sleep }; update se volá několikrát za sekundu. */
window.createSound = make => {
'use strict';
const { sin, cos, max, min, random, floor, exp, PI } = Math;
const rr = (a, b) => a + (b - a) * random(), pick = L => L[floor(random() * L.length)], hz = m => 440 * 2 ** ((m - 69) / 12);
let ac = null, N = null, next = {}, chord = 0, vol = { sound: .7, music: .5 }, asleep = false, note = 74;

const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (type, f, q, to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
const pan = (v, to) => { if (!ac.createStereoPanner) return to; const p = ac.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
const ease = (param, v, t, k = .6) => param.setTargetAtTime(v, t, k);

/** Šum ve smyčce; konec se prolíná se začátkem, takže není slyšet spoj. */
function noise(sec, brown) {
  const sr = ac.sampleRate, n = floor(sec * sr), x = floor(sr * .5), raw = new Float32Array(n + x), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < n + x; i++) { const w = random() * 2 - 1; l = (l + .02 * w) / 1.02; raw[i] = brown ? l * 3.5 : w; }
  for (let i = 0; i < n; i++) d[i] = i < x ? raw[i] * Math.sqrt(i / x) + raw[n + i] * Math.sqrt(1 - i / x) : raw[i]; return b;
}
function loop(buffer, to) { const s = ac.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(0, rr(0, buffer.duration * .9)); }

function build() {
  const out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
  const master = gain(0, out), sound = gain(vol.sound, master), music = gain(vol.music, master);
  // dozvuk z vygenerované odezvy prostoru
  const sr = ac.sampleRate, ir = ac.createBuffer(2, floor(sr * 3), sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; l += ((random() * 2 - 1) - l) * (.55 * exp(-t * 1.1) + .05); d[i] = l * exp(-t * 2.1) * min(1, t * 60); } }
  const verb = to => { const c = ac.createConvolver(); c.buffer = ir; c.connect(gain(1, to)); return c; };
  // venku → filtr, který zvuky uvnitř domu ztlumí a zahalí
  const muffle = filter('lowpass', 16000, .3, sound), air = gain(1, muffle), white = noise(7), brown = noise(9, true);
  N = { master, sound, music, muffle, air, white, wind: gain(0), leaves: gain(0), crickets: gain(0, air), fire: gain(0, sound), steps: gain(1, sound), birdVerb: null, padBus: null, musicVerb: null };
  N.windF = filter('bandpass', 380, .5, N.wind); N.wind.connect(air); loop(brown, N.windF);
  N.leafF = filter('bandpass', 3600, .45, N.leaves); N.leaves.connect(air); loop(white, N.leafF);
  loop(brown, filter('lowpass', 240, .4, N.fire));
  N.birdVerb = verb(gain(.5, air)); N.birds = gain(1, air); N.birds.connect(N.birdVerb);
  // cvrčci: smyčka se třemi hlasy
  const cb = ac.createBuffer(2, sr * 6, sr); for (const [f, per, ph, L, R] of [[4150, .75, 0, .9, .3], [4480, 1, .3, .25, .8], [3890, .6, .1, .5, .45]]) for (let c = 0; c < 2; c++) { const d = cb.getChannelData(c), a = c ? R : L; for (let i = 0; i < d.length; i++) { const t = i / sr, u = (t + ph) % per; if (u < .16) { const p = (u % .04) / .04; d[i] += sin(2 * PI * f * t) * sin(PI * p) ** 2 * a * .3; } } } loop(cb, N.crickets);
  N.musicVerb = verb(gain(.9, music)); N.padBus = filter('lowpass', 900, .3, gain(.75, music)); N.padBus.connect(N.musicVerb); N.keys = gain(.8, music); N.keys.connect(N.musicVerb);
  next = { bird: 2, owl: 14, pad: .6, key: 7, pop: 0 };
}

/* ── Ptáci ── */
function chirp(t, f0, f1, d, v, to, mid) { const o = ac.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f0, t); if (mid) { o.frequency.exponentialRampToValueAtTime(mid, t + d * .45); } o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + min(.02, d * .3)); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); o.start(t); o.stop(t + d + .02); }
function bird(t) {
  const far = rr(.25, 1), v = .085 * far, to = pan(rr(-.85, .85), N.birds), k = floor(random() * 5);
  if (k === 0) { const f = rr(3300, 3900); for (let i = 0, n = 3 + floor(random() * 4); i < n; i++) { chirp(t + i * .42, f * 1.22, f * 1.18, .11, v, to); chirp(t + i * .42 + .17, f * .95, f * .92, .15, v * .9, to); } } // sýkora
  else if (k === 1) { let q = t; for (let i = 0; i < 9; i++) { const f = rr(2300, 4300); chirp(q, f, f * rr(.75, 1.3), rr(.07, .17), v * .8, to, f * rr(.9, 1.35)); q += rr(.11, .22); } } // pěnice
  else if (k === 2) { const f = rr(2900, 3500); for (let i = 0; i < 13; i++) chirp(t + i * .075, f * (1.25 - i * .02), f * (1 - i * .015), .06, v * (.4 + i * .05), to); } // pěnkava
  else if (k === 3) { let q = t; for (let i = 0; i < 4; i++) { const f = rr(1500, 2300); chirp(q, f, f * rr(.85, 1.2), rr(.2, .38), v * 1.1, to, f * rr(1, 1.18)); q += rr(.3, .5); } } // kos
  else for (let i = 0; i < 2; i++) { chirp(t + i * 1.5, 690, 670, .22, v * .9, to); chirp(t + i * 1.5 + .36, 560, 545, .34, v * .9, to); } // kukačka
}
function owl(t) { const to = pan(rr(-.7, .7), N.birds), f = rr(330, 380); for (const [d, l] of [[0, .45], [.9, .16], [1.15, .16], [1.4, .75]]) chirp(t + d, f * .96, f * .93, l, .1, to, f); }

/* ── Hudba: pomalé akordy a řídké tóny, nikdy se přesně neopakuje ── */
const CHORDS = [[38, 57, 62, 66, 69], [35, 54, 62, 66, 69], [43, 55, 59, 66, 71], [45, 57, 62, 64, 71], [40, 55, 59, 66, 69], [43, 59, 62, 66, 69]], SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81];
function pad(t, notes, len, night) { notes.forEach((m, i) => { const g = gain(0, pan((i - 2) * .22, N.padBus)), v = i ? .045 : .085; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 4.5); g.gain.setValueAtTime(v, t + len - 1); g.gain.linearRampToValueAtTime(0, t + len + 5); for (const c of [-5, 4]) { const o = ac.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = hz(m - (night && i > 2 ? 12 : 0)); o.detune.value = c + rr(-1, 1); o.connect(g); o.start(t); o.stop(t + len + 5.1); } }); }
function key(t, m, v) { const to = pan(rr(-.35, .35), N.keys); for (const [h, a, d] of [[1, 1, 3.6], [2, .22, 1.8], [3, .07, .9]]) { const o = ac.createOscillator(), g = gain(0, to); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .025); g.gain.exponentialRampToValueAtTime(.0002, t + d); o.connect(g); o.start(t); o.stop(t + d + .05); } }

function burst(t, d, type, f, q, v, to) { const s = ac.createBufferSource(), g = gain(0); s.buffer = N.white; s.connect(filter(type, f, q, g)); g.connect(to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.exponentialRampToValueAtTime(.0003, t + d); s.start(t, rr(0, 6), d + .05); }

return {
  get context() { return ac; },
  /** Musí se zavolat z klepnutí nebo stisku klávesy, jinak prohlížeč zvuk nepovolí. */
  start() {
    if (ac) return this.wake(); const C = window.AudioContext || window.webkitAudioContext; if (!make && !C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} // iPhone: nepřerušit puštěnou hudbu, respektovat tichý režim
    try { ac = make ? make() : new C({ latencyHint: 'playback' }); build(); this.volumes(vol.sound, vol.music); N.master.gain.setValueAtTime(0, ac.currentTime); N.master.gain.linearRampToValueAtTime(.85, ac.currentTime + 3); this.wake(); } catch (e) { console.warn('Zvuk není dostupný', e); ac = N = null; }
  },
  volumes(sound, music) { vol = { sound, music }; if (!N) return; ease(N.sound.gain, sound ** 1.5 * 1.5, ac.currentTime, .1); ease(N.music.gain, music ** 1.5 * 1.3, ac.currentTime, .1); sound + music > 0 ? this.wake() : this.sleep(true); },
  wake() { if (!ac || !ac.resume || document.hidden || vol.sound + vol.music <= 0) return; asleep = false; if (ac.state !== 'running') ac.resume()?.catch?.(() => {}); },
  sleep() { asleep = true; ac?.suspend?.()?.catch?.(() => {}); },
  /** s: { time, inside, high, fire 0–1 } */
  update(s, t = ac?.currentTime) {
    if (!N || asleep) return; const night = s.time === 'vecer', gust = .5 + .28 * sin(t * .23) + .16 * sin(t * .61 + 1) + .1 * sin(t * 1.37 + 2), L = t + 1.2;
    ease(N.muffle.frequency, s.inside ? 750 : 16000, t); ease(N.air.gain, s.inside ? .45 : 1, t);
    ease(N.wind.gain, (.12 + gust * .3) * (1 + s.high * .8), t, .8); ease(N.windF.frequency, 260 + gust * 320, t, .8); ease(N.leaves.gain, max(0, gust - .15) ** 2 * .06 * (night ? .7 : 1), t, .5); ease(N.crickets.gain, night ? .05 : s.time === 'zapad' ? .008 : 0, t, 1.5); ease(N.fire.gain, s.fire * .36, t, .4);
    if (vol.sound > 0) {
      if (!night) for (; next.bird < L; next.bird += s.time === 'rano' ? rr(1.6, 6) : rr(4, 12)) if (next.bird >= t - .1) bird(max(t, next.bird) + .05);
      if (night) { next.bird = t + 2; for (; next.owl < L; next.owl += rr(22, 50)) if (next.owl >= t - .1) owl(max(t, next.owl) + .05); } else next.owl = max(next.owl, t + 8);
      if (s.fire > .03) for (next.pop = max(next.pop, t); next.pop < L; next.pop += random() ** 2 * .7 + .02) burst(next.pop + .02, rr(.008, .04), 'bandpass', rr(900, 4200), 1.2, rr(.1, .7), N.fire);
    }
    if (vol.music > 0) {
      if (next.pad < t - 1) { next.pad = t + .2; next.key = t + 5; }
      if (next.pad < L) { const len = rr(11, 15); pad(max(t, next.pad), CHORDS[chord], len, night); chord = random() < .75 ? (chord + 1) % CHORDS.length : floor(random() * CHORDS.length); next.pad += len; }
      for (; next.key < L; next.key += random() < .2 ? rr(6, 12) : pick([.9, 1.8, 1.8, 2.7, 3.6])) { const i = SCALE.indexOf(note), j = max(0, min(SCALE.length - 1, i + pick([-2, -1, -1, 1, 1, 2]))); note = SCALE[j]; key(max(t, next.key) + rr(0, .05), note - (night ? 12 : 0), rr(.05, .1)); }
    } else next.pad = next.key = t;
  },
  /** Krok po trávě, štěrku nebo dřevě. */
  step(kind) {
    if (!N || asleep || vol.sound <= 0) return; const t = ac.currentTime + .01, v = rr(.75, 1.1);
    if (kind === 'drevo') { burst(t, .09, 'lowpass', rr(170, 240), 1.5, .5 * v, N.steps); burst(t + .01, .04, 'bandpass', rr(700, 1000), 1, .06 * v, N.steps); }
    else if (kind === 'sterk') for (let i = 0; i < 4; i++) burst(t + i * rr(.012, .03), rr(.04, .08), 'bandpass', rr(1500, 3400), .9, .075 * v, N.steps);
    else { burst(t, .2, 'bandpass', rr(2200, 3200), .5, .055 * v, N.steps); burst(t + .05, .16, 'bandpass', rr(4200, 5600), .6, .03 * v, N.steps); }
  },
};
};

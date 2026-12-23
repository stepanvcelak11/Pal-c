/* Můj paměťový svět
   Obsah: 1 data · 2 načtení Three.js · 3 textury a materiály · 4 terén · 5 a 6 domy (houses.js)
          7 příroda · 8 obloha a denní doba · 9 nástěnky · 10 pohyb a kolize
          11 průlet · 12 panely a menu · 13 vstup · 14 smyčka */
(async () => {
'use strict';
const $ = id => document.getElementById(id);
const { sin, cos, tan, abs, min, max, hypot, floor, PI, atan2, exp, round, sqrt } = Math;

/* ───────────── 1. DATA ───────────── */
const KEY = 'mujPametovySvet.v1';
const COLORS = ['#f7e3a1', '#f5c9a6', '#efb9b4', '#c9d8ae', '#b5d3de', '#d3c4e3'];
const COLOR_NAMES = ['žlutá', 'broskvová', 'růžová', 'zelená', 'modrá', 'fialová'];
const HOUSES = { geo: 'Geodézie a prostor', obyvak: 'Klidná pracovna', knihovna: 'Knihovna' };
const BOARDS = { // výchozí názvy; umístění je v houses.js
  g1: ['geo', 'Základy oboru'], g2: ['geo', 'Výpočty'], g3: ['geo', 'Malá tabule'], g4: ['geo', 'Terasa do údolí'],
  o1: ['obyvak', 'Plány a výlety'], o2: ['obyvak', 'Nad pracovním stolem'], o3: ['obyvak', 'U krbu'], o4: ['obyvak', 'Veranda'],
  k1: ['knihovna', 'Konec chodby'], k2: ['knihovna', 'Mezi regály'], k3: ['knihovna', 'Stůl s kartami'], k4: ['knihovna', 'Čtenářský kout'],
  // místa bez nástěnky: lístečky se vznášejí ve vzduchu
  gp1: ['geo', 'Stůl s přístrojem'], gp2: ['geo', 'Lavice pod oknem'], gp3: ['geo', 'Kamna'], gp4: ['geo', 'Lavička na terase'], gp5: ['geo', 'Věšák s batohem'], gp6: ['geo', 'Mapovna ve věži'], gp7: ['geo', 'Dalekohled'], gp8: ['geo', 'Vrchol věže'], gp9: ['geo', 'Houpací křeslo'],
  op1: ['obyvak', 'Křeslo u krbu'], op2: ['obyvak', 'Krb'], op3: ['obyvak', 'Pohovka'], op4: ['obyvak', 'Pracovní stůl'], op5: ['obyvak', 'Jídelní stůl'], op6: ['obyvak', 'Knihovnička'], op7: ['obyvak', 'Postel'], op8: ['obyvak', 'Noční stolek'], op9: ['obyvak', 'Komoda'], op10: ['obyvak', 'Křeslo v podkroví'], op11: ['obyvak', 'Balkon'], op12: ['obyvak', 'Stojací lampa'],
  kp1: ['knihovna', 'Okenní lavice'], kp2: ['knihovna', 'Křeslo vlevo u okna'], kp3: ['knihovna', 'Křeslo vpravo u okna'], kp4: ['knihovna', 'Glóbus'], kp5: ['knihovna', 'Regál u vchodu'], kp6: ['knihovna', 'Křeslo na galerii'], kp7: ['knihovna', 'Regál na galerii'],
  vp1: ['venku', 'Lavička na vyhlídce'], vp2: ['venku', 'Ohniště'], vp3: ['venku', 'Rozcestník'], vp4: ['venku', 'Zahradní houpačka'], vp5: ['venku', 'Lavička pod dubem'], vp6: ['venku', 'Studna'],
};
const regionName = k => data.houses[k] || 'Krajina';
const known = (d, id) => Object.hasOwn(d.boards, id);
const TIMES = { rano: 'Ráno', zapad: 'Západ slunce', vecer: 'Večer' };
const SPEEDS = [0.5, 0.75, 1, 1.5, 2, 3];
const PAUSES = [0, 2, 3, 5, 8, 15, 30]; // 0 = čekat na uživatele
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function defaults() {
  const n = (title, text, c) => ({ id: uid(), title, text, color: COLORS[c] });
  const d = { version: 1, houses: { ...HOUSES }, boards: {}, route: ['g1', 'g4', 'o1', 'o3', 'k2', 'k3'],
    settings: { time: 'zapad', speed: 1, pause: 3, sens: 1, quality: 'auto', sound: .7, music: .5, marks: true, guide: false }, off: [] };
  for (const id in BOARDS) d.boards[id] = { name: BOARDS[id][1], notes: [] };
  d.boards.g1.notes.push(n('Úhlové míry', 'Plný kruh = 400 gon = 360°\n1 gon = 0,9°', 0), n('Směrník', 'tan σ = Δy / Δx\n(pozor na kvadrant)', 4));
  d.boards.g4.notes.push(n('Nivelace', 'Převýšení h = z − p\n(čtení vzad − čtení vpřed)', 3));
  d.boards.o1.notes.push(n('Víkendový výlet', 'Rozhledna, termoska, mapa.\nVyrazit před osmou.', 1), n('Kniha na zimu', 'Číst každý večer aspoň deset stran.', 5));
  d.boards.o3.notes.push(n('Nápad u krbu', 'Vyzkoušet nový recept na chleba.', 2));
  d.boards.k2.notes.push(n('serendipity', 'šťastná náhoda, nečekaný objev', 4), n('der Ausblick', 'výhled, vyhlídka', 0));
  d.boards.op1.notes.push(n('Večerní rituál', 'Čaj, deka a dvacet stran.', 1));
  d.boards.k3.notes.push(n('Paměťový palác', 'Každé místo nese jednu myšlenku. Projdi místa v pořadí a vybavíš si je.', 3));
  return d;
}
// Data ze zálohy i z localStorage vždy projdou kontrolou, takže poškozený soubor aplikaci nerozbije.
function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !raw.boards || typeof raw.boards !== 'object') return null;
  const d = defaults(), s = (v, max, alt) => typeof v === 'string' && v.trim() ? v.slice(0, max) : alt;
  const clean = L => (Array.isArray(L) ? L : []).filter(x => x && typeof x === 'object').map(x => ({ id: uid(), title: s(x.title, 80, ''), text: s(x.text, 600, ''), color: COLORS.includes(x.color) ? x.color : COLORS[0] }));
  for (const h in HOUSES) d.houses[h] = s(raw.houses?.[h], 40, HOUSES[h]);
  for (const id in BOARDS) {
    const b = raw.boards[id] || {};
    d.boards[id] = { name: s(b.name, 40, BOARDS[id][1]), notes: clean(b.notes) };
  }
  // vlastní místa, která si uživatel založil kdekoliv ve světě
  const num = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && abs(v) < 400);
  for (const [id, b] of Object.entries(raw.boards).slice(0, 600)) {
    if (!/^c_[a-z0-9]+$/.test(id) || !b || !num(b.at, 3) || !num(b.from, 3)) continue;
    d.boards[id] = { name: s(b.name, 40, 'Moje místo'), notes: clean(b.notes), region: Object.hasOwn(HOUSES, b.region) ? b.region : 'venku', at: b.at, from: b.from };
  }
  if (Array.isArray(raw.off)) d.off = raw.off.filter(id => Object.hasOwn(BOARDS, id));
  d.route = [...new Set(Array.isArray(raw.route) ? raw.route : [])].filter(id => known(d, id));
  const r = raw.settings || {}, q = d.settings;
  if (Object.hasOwn(TIMES, r.time)) q.time = r.time;
  if (SPEEDS.includes(r.speed)) q.speed = r.speed;
  if (PAUSES.includes(r.pause)) q.pause = r.pause;
  for (const k of ['sound', 'music']) if (typeof r[k] === 'number' && r[k] >= 0 && r[k] <= 1) q[k] = r[k];
  if (r.sens >= 0.4 && r.sens <= 2) q.sens = +r.sens;
  if (['auto', 'low', 'high'].includes(r.quality)) q.quality = r.quality;
  q.marks = r.marks !== false; q.guide = r.guide === true;
  return d;
}
let data;
try { data = sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { /* poškozená nebo nedostupná data */ }
data ||= defaults();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { toast('Změny se nedaří uložit. Udělej si zálohu přes Menu › Exportovat zálohu.'); }
}

/* ───────────── 2. THREE.JS Z CDN ───────────── */
let isTouch = matchMedia('(pointer: coarse)').matches;
$('help').textContent = isTouch
  ? 'Vlevo dole joystick na chůzi, tažením kdekoliv jinde se rozhlížíš. Na nástěnku stačí klepnout.'
  : 'Chůze WASD nebo šipkami, s klávesou Shift rychleji. Myší se rozhlížíš, kliknutím otevřeš nástěnku, Esc uvolní myš.';
let THREE;
for (const u of ['https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', 'https://unpkg.com/three@0.170.0/build/three.module.min.js']) {
  try { THREE = await import(u); break; } catch { /* zkusí se další CDN */ }
}
const fail = msg => { $('help').textContent = msg; $('enter').textContent = 'Zkusit znovu'; $('enter').disabled = false; $('enter').onclick = () => location.reload(); };
if (!THREE) return fail('Nepodařilo se stáhnout 3D knihovnu. První spuštění potřebuje internet, další už ne.');

const low = data.settings.quality === 'low' || (data.settings.quality === 'auto' && isTouch);
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' }); }
catch { return fail('Tento prohlížeč nebo zařízení nepodporuje WebGL, bez kterého se 3D svět nezobrazí.'); }
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // svět je statický: stíny se počítají jen při změně denní doby
let pixelRatio = Math.min(window.devicePixelRatio, low ? 1.5 : 2);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, 0.003);
const camera = new THREE.PerspectiveCamera(68, 1, .12, 1400);
camera.rotation.order = 'YXZ';

/* ───────────── 3. TEXTURY A MATERIÁLY ───────────── */
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texture(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = min(low ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
function speckle(x, w, h, n, lo, hi, a, s) { for (let i = 0; i < n; i++) { x.fillStyle = gray(floor(rr(lo, hi)), a); const r = rr(.5, s); x.fillRect(rnd() * w, rnd() * h, r, r); } }
function grainLines(x, w, y0, h, n) { // léta dřeva, navazují přes okraj textury
  for (let i = 0; i < n; i++) {
    const y = y0 + rnd() * h, a = rr(.5, 3), p = rnd() * 6.28, k = 1 + floor(rnd() * 2);
    x.strokeStyle = rnd() < .75 ? `rgba(70,40,20,${rr(.05, .24)})` : `rgba(255,245,225,${rr(.05, .2)})`;
    x.lineWidth = rr(.6, 2.2); x.beginPath();
    for (let u = 0; u <= w; u += 16) x.lineTo(u, y + sin(u / w * 6.283 * k + p) * a);
    x.stroke();
  }
}
const TEX = {
  // Textury jsou světlé; konkrétní odstín dodává barva jednotlivých dílů.
  planks: texture(canvas(512, 512, (x, w, h) => {
    const n = 6, ph = h / n;
    for (let i = 0; i < n; i++) {
      const v = floor(rr(196, 238)); x.fillStyle = `rgb(${v},${v - 8},${v - 18})`; x.fillRect(0, i * ph, w, ph);
      x.save(); x.beginPath(); x.rect(0, i * ph, w, ph); x.clip(); grainLines(x, w, i * ph, ph, 26);
      const j = rnd() * w; x.fillStyle = 'rgba(30,18,10,.55)'; x.fillRect(j, i * ph, 2, ph);
      x.restore(); x.fillStyle = 'rgba(30,18,10,.6)'; x.fillRect(0, i * ph, w, 2.5); x.fillStyle = 'rgba(255,250,240,.25)'; x.fillRect(0, i * ph + 2.5, w, 1.5);
    }
  })),
  grain: texture(canvas(512, 256, (x, w, h) => { x.fillStyle = '#dcd2c4'; x.fillRect(0, 0, w, h); grainLines(x, w, 0, h, 110); })),
  plaster: texture(canvas(256, 256, (x, w, h) => {
    x.fillStyle = '#ebe9e4'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const X = rnd() * w, Y = rnd() * h, r = rr(15, 50), g = x.createRadialGradient(X, Y, 0, X, Y, r), v = rnd() < .5 ? 215 : 252; g.addColorStop(0, gray(v, .16)); g.addColorStop(1, gray(v, 0)); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); }
    speckle(x, w, h, 2600, 190, 255, .3, 1.6);
  })),
  stone: texture(canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#8d857b'; x.fillRect(0, 0, w, h);
    const rows = 7, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const cuts = [0]; while (cuts.at(-1) < w - 60) cuts.push(cuts.at(-1) + rr(58, 125)); cuts[cuts.length - 1] = w;
      const off = rnd() * w;
      for (let i = 1; i < cuts.length; i++) for (const sh of [0, -w]) {
        const v = 165 + ((i * 47 + r * 31) % 60), a = cuts[i - 1] + off + sh + 3, b = cuts[i] + off + sh - 3;
        x.fillStyle = `rgb(${v + 4},${v},${v - 10})`; x.beginPath(); x.roundRect ? x.roundRect(a, r * rh + 3, b - a, rh - 6, 10) : x.rect(a, r * rh + 3, b - a, rh - 6); x.fill();
        x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(a + 6, r * rh + 4, b - a - 12, 4); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(a + 6, (r + 1) * rh - 9, b - a - 12, 4);
      }
    }
    speckle(x, w, h, 9000, 90, 240, .16, 2.4);
  })),
  shingle: texture(canvas(512, 512, (x, w, h) => {
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let i = 0; i < 12; i++) {
      const cw = w / 12, v = floor(rr(165, 235)), X = i * cw + (r % 2) * cw / 2;
      for (const sh of [0, -w]) { x.fillStyle = `rgb(${v},${v - 4},${v - 8})`; x.fillRect(X + sh, r * rh, cw, rh); x.fillStyle = 'rgba(20,14,12,.5)'; x.fillRect(X + sh, r * rh, 2, rh); }
      if (i === 11) { const g = x.createLinearGradient(0, r * rh, 0, r * rh + 16); g.addColorStop(0, 'rgba(15,10,8,.7)'); g.addColorStop(1, 'rgba(15,10,8,0)'); x.fillStyle = g; x.fillRect(0, r * rh, w, 16); }
    }
    speckle(x, w, h, 5000, 60, 240, .12, 2);
  })),
  fabric: texture(canvas(128, 128, (x, w, h) => {
    x.fillStyle = '#dedad4'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) { x.fillStyle = gray(0, .09); x.fillRect(i, 0, 2, h); x.fillRect(0, i, w, 2); }
    speckle(x, w, h, 900, 120, 255, .2, 2);
  })),
  ground: texture(canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const X = rnd() * w, Y = rnd() * h, v = floor(rr(110, 255)); x.strokeStyle = gray(v, .38); x.lineWidth = rr(.6, 1.8); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + rr(-6, 6), Y - rr(3, 12)); x.stroke(); }
  })),
  gravel: texture(canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#a48f76'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6500; i++) { const v = rr(.62, 1.22), r = rr(1.2, 5); x.fillStyle = `rgb(${178 * v | 0},${160 * v | 0},${136 * v | 0})`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, r, r * rr(.6, 1), rnd() * 3, 0, 7); x.fill(); }
    speckle(x, w, h, 5000, 60, 230, .25, 1.8);
  })),
  leaves: texture(canvas(256, 256, (x, w) => {
    for (let i = 0; i < 230; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 100, v = lerp(130, 250, i / 230) * rr(.85, 1.02);
      x.save(); x.translate(w / 2 + cos(a) * d, w / 2 + sin(a) * d); x.rotate(rnd() * 6.28);
      x.fillStyle = `rgb(${v | 0},${v | 0},${v * .9 | 0})`; x.beginPath(); x.ellipse(0, 0, rr(9, 15), rr(4.5, 7.5), 0, 0, 7); x.fill(); x.restore();
    }
  }), false),
};
/** Normálová mapa spočítaná ze světlosti textury; dává povrchům reliéf. */
function relief(tex, k) {
  const c = tex.image, w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] + src[i * 4 + 1] + src[i * 4 + 2]) / 765;
  const t = new THREE.CanvasTexture(canvas(w, h, x => { const im = x.createImageData(w, h), d = im.data; for (let j = 0; j < h; j++) { const a = ((j + h - 1) % h) * w, b = ((j + 1) % h) * w; for (let i = 0; i < w; i++) { const l = (i + w - 1) % w, r = (i + 1) % w, dx = (L[j * w + l] - L[j * w + r]) * k, dy = (L[b + i] - L[a + i]) * k, n = 1 / sqrt(dx * dx + dy * dy + 1), o = (j * w + i) * 4; d[o] = (dx * n * .5 + .5) * 255; d[o + 1] = (dy * n * .5 + .5) * 255; d[o + 2] = (n * .5 + .5) * 255; d[o + 3] = 255; } } x.putImageData(im, 0, 0); }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tex.anisotropy; return t;
}
const NRM = { planks: relief(TEX.planks, 2.2), grain: relief(TEX.grain, 1.5), plaster: relief(TEX.plaster, 1.6), stone: relief(TEX.stone, 3), shingle: relief(TEX.shingle, 3), fabric: relief(TEX.fabric, 2.2), gravel: relief(TEX.gravel, 2.6), ground: relief(TEX.ground, 1.5) };
const corkCanvas = canvas(512, 512, (x, w, h) => {
  x.fillStyle = '#b98a58'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = rr(.62, 1.22), r = rr(.8, 3.6); x.fillStyle = `rgba(${190 * v | 0},${140 * v | 0},${88 * v | 0},.55)`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, r, r * rr(.5, 1), rnd() * 3, 0, 7); x.fill(); }
});

// Společné uniformy: mlha se na obzoru barví podle směru ke slunci stejně jako obloha, takže kopce plynule splývají s nebem.
const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-1, .2, 0) }, uWarm: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3() }, uMist: { value: .6 }, uLamp: { value: new THREE.Vector3() } };
const HORIZON = `uniform vec3 uSun,uWarm,uCool;
vec3 horizon(vec3 d){float s=dot(normalize(d.xz+1e-4),normalize(uSun.xz))*.5+.5;return mix(uCool,uWarm,s*s*s);}`;
const FOG = `float fogF=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  float wy=cameraPosition.y+vFogDir.y;
  fogF=max(fogF,uMist*smoothstep(2.,-17.,wy)*(1.-exp(-vFogDepth*.008)));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,horizon(vFogDir),fogF);`;
const SC = THREE.ShaderChunk;
SC.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogDir;\n#endif';
SC.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogDir=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
SC.fog_pars_fragment = `#ifdef USE_FOG\nuniform float fogDensity,uMist;varying float vFogDepth;varying vec3 vFogDir;\n${HORIZON}\n#endif`;
SC.fog_fragment = `#ifdef USE_FOG\n${FOG}\n#endif`;
function hook(mat, name = 'base', edit) {
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); edit?.(s); };
  mat.customProgramCacheKey = () => name;
  return mat;
}
const lam = (o, name, edit) => hook(new THREE.MeshLambertMaterial(o), name, edit);
// Materiál domů: v místnostech tlumí denní světlo, ztmavuje kouty a přidává odraz lamp (levná náhrada globálního osvětlení).
const roomShade = s => {
  s.vertexShader = 'attribute vec3 aR0,aR1;varying vec3 vL,vNL,vR0,vR1;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vNL=normal;vR0=aR0;vR1=aR1;');
  s.fragmentShader = 'varying vec3 vL,vNL,vR0,vR1;uniform vec3 uLamp;\n' + s.fragmentShader.replace('#include <aomap_fragment>', `{
    vec3 w=1.-abs(normalize(vNL));vec3 e=w*(exp(-max(vL-vR0,0.)*2.6)+exp(-max(vR1-vL,0.)*2.6));e=min(e,1.);
    float ao=(1.-.5*e.x)*(1.-.55*e.y)*(1.-.5*e.z);float ins=step(vR1.x,500.);
    reflectedLight.indirectDiffuse*=ao*mix(1.,.72,ins);reflectedLight.indirectDiffuse+=ins*uLamp*diffuseColor.rgb*ao;reflectedLight.directDiffuse*=mix(1.,ao,.4);}`);
};
const std = (k, rough, n = 1, o = {}) => hook(new THREE.MeshStandardMaterial({ map: TEX[k] || null, normalMap: NRM[k] || null, normalScale: new THREE.Vector2(n, n), roughness: rough, metalness: 0, vertexColors: true, ...o }), 'room', roomShade);
const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;
const SK = { uTop: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uDisc: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() }, uStars: { value: 0 }, uGlow: { value: 1 } };
const SKYF = `uniform vec3 uTop,uMid,uDisc,uCloud;uniform float uGlow;
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(horizon(d),uMid,smoothstep(0.,.24,y));c=mix(c,uTop,smoothstep(.14,.8,y));
  float s=max(dot(d,normalize(uSun)),0.);return c+uDisc*uGlow*(pow(s,7.)*.16+pow(s,60.)*.2);}`;
const M = {
  planks: std('planks', .74), floor: std('planks', .42, .7), grain: std('grain', .58, .8), plaster: std('plaster', .95, .8), stone: std('stone', .88, 1.3), shingle: std('shingle', .85, 1.4), fabric: std('fabric', 1, .9),
  flat: std('', .6), metal: std('', .3),
  glow: hook(new THREE.MeshBasicMaterial({ vertexColors: true })),
  // Sklo odráží stejnou oblohu, jakou je vidět nad krajinou
  glass: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...U, ...SK },
    vertexShader: 'varying vec3 vN,vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vN,vV;${HORIZON}${SKYF}void main(){vec3 v=normalize(vV),n=normalize(vN);float c=abs(dot(v,n));vec3 r=reflect(v,n);r.y=abs(r.y);gl_FragColor=vec4(sky(r),.05+.6*pow(1.-c,3.));}` }),
};

/* ───────────── 4. TERÉN ───────────── */
const hash = (x, z) => { const s = sin(x * 127.1 + z * 311.7) * 43758.5453; return s - floor(s); };
function noise(x, z) {
  const i = floor(x), j = floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}
const fbm = (x, z) => (noise(x, z) + noise(x * 2.1 + 9, z * 2.1) * .5 + noise(x * 4.3, z * 4.3 + 5) * .25) / 1.75;
// Domy: poloha, natočení a výška zarovnané plošiny. Údolí s jezerem leží na západě (−x).
const B = {
  geo: { x: -8, z: -50, rot: .12, h: 10, r0: 14, r1: 40 },
  obyvak: { x: 41, z: 5, rot: -.1, h: 5.6, r0: 12, r1: 28 },
  knihovna: { x: -3, z: 50, rot: -.08, h: 6.6, r0: 17, r1: 38 },
};
const WATER = -15.5, WORLD_R = 98;
function rawHeight(x, z) {
  let h = 4 + fbm(x * .022, z * .022) * 2.4;
  h = lerp(h, -19 + fbm(x * .03 + 4, z * .03) * 4, smooth(24, 122, -x - 12 * sin(z * .017)));
  const r = hypot(x, z);
  h += smooth(105, 430, r) * (44 + 62 * fbm(x * .0075 + 3, z * .0075)) + smooth(300, 800, r) * 60 * (1 + noise(x * .004, z * .004));
  for (const k in B) { const b = B[k]; h = lerp(b.h, h, smooth(b.r0, b.r1, hypot(x - b.x, z - b.z))); }
  return h;
}
// Mřížka hustá uprostřed a řídká v dálce
const axis = (() => { const a = [0]; let s = 2; while (a.at(-1) < 900) { if (a.at(-1) >= 104) s *= 1.1; a.push(a.at(-1) + s); } return [...a.slice(1).reverse().map(v => -v), ...a]; })();
const N = axis.length, H = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = rawHeight(axis[i], axis[j]);
const cell = v => { let a = 0, b = N - 2; while (a < b) { const m = (a + b + 1) >> 1; axis[m] <= v ? a = m : b = m - 1; } return a; };
/** Výška přesně podle trojúhelníků sítě, takže nic neplave ani se nepropadá. */
function terrainY(x, z) {
  const i = cell(x), j = cell(z), u = (x - axis[i]) / (axis[i + 1] - axis[i]), v = (z - axis[j]) / (axis[j + 1] - axis[j]);
  const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const toWorld = (b, x, z) => ({ x: b.x + x * cos(b.rot) + z * sin(b.rot), z: b.z - x * sin(b.rot) + z * cos(b.rot) });
const toLocal = (b, X, Z) => { const dx = X - b.x, dz = Z - b.z; return { x: dx * cos(b.rot) - dz * sin(b.rot), z: dx * sin(b.rot) + dz * cos(b.rot) }; };

// Cesty: od rozcestí ke schodům každého domu a na vyhlídku
const DOOR = { geo: [2.2, 8.6], obyvak: [-8.4, 1.3], knihovna: [-1, -6.2] };
const CROSS = { x: 3, z: 1 };
const door = k => toWorld(B[k], ...DOOR[k]);
const curve2 = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal');
const at2 = (x, z) => ({ x, z });
const PATHS = {
  geo: curve2([CROSS, at2(-3, -13), at2(1, -26), door('geo'), toWorld(B.geo, 2.2, 6)]),
  obyvak: curve2([CROSS, at2(13, 5), at2(23, 3), door('obyvak'), toWorld(B.obyvak, -6, 1.3)]),
  knihovna: curve2([CROSS, at2(6, 14), at2(-2, 27), door('knihovna'), toWorld(B.knihovna, -1, -3.5)]),
  vyhlidka: curve2([CROSS, at2(-9, 3), at2(-21, -2), at2(-31, 1)]),
};
const pathPts = Object.values(PATHS).flatMap(c => c.getSpacedPoints(60));
const pathDist = (x, z) => { let d = 1e9; for (const p of pathPts) d = min(d, hypot(p.x - x, p.z - z)); return d; };

const maskSize = low ? 1024 : 2048, MASK_W = 200;
const maskTex = new THREE.CanvasTexture(canvas(maskSize, maskSize, (x, w) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, w);
  const k = w / MASK_W, t = p => [(p.x + MASK_W / 2) * k, (p.z + MASK_W / 2) * k];
  x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = 'rgba(255,255,255,.22)';
  for (let q = 0; q < 8; q++) {
    for (const c of Object.values(PATHS)) { x.lineWidth = (3.5 - q * .28) * k; x.beginPath(); for (const p of c.getSpacedPoints(80)) x.lineTo(...t(p)); x.stroke(); }
    x.beginPath(); x.arc(...t(CROSS), (3.8 - q * .25) * k, 0, 7); x.fill();
    x.beginPath(); x.arc(...t(at2(-32, 1)), (3.4 - q * .25) * k, 0, 7); x.fill();
  }
}));
maskTex.flipY = false;

const terrain = (() => {
  const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), idx = [];
  const cA = new THREE.Color('#7c8a45'), cB = new THREE.Color('#a49a52'), cC = new THREE.Color('#56703c'), cS = new THREE.Color('#8d8264'), c = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = axis[i], z = axis[j], y = H[k];
    pos.set([x, y, z], k * 3);
    const n = noise(x * .05, z * .05) * .5 + noise(x * .19, z * .19) * .3;
    c.copy(cA).lerp(n > 0 ? cB : cC, min(1, abs(n) * 1.5)).lerp(cC, smooth(120, 320, hypot(x, z)) * .7).lerp(cS, smooth(WATER + 2.2, WATER + .2, y));
    col.set([c.r, c.g, c.b], k * 3);
    if (i < N - 1 && j < N - 1) idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lam({ vertexColors: true }, 'terrain', s => {
    Object.assign(s.uniforms, { tG: { value: TEX.ground }, tP: { value: TEX.gravel }, tM: { value: maskTex }, tNG: { value: NRM.ground }, tNP: { value: NRM.gravel } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = 'varying vec3 vW;uniform sampler2D tG,tP,tM,tNG,tNP;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float g1=texture2D(tG,vW.xz*.37).r, g2=texture2D(tG,vW.xz*.061+.3).r, g3=texture2D(tG,vW.zx*.013).r;
      vec3 gravel=texture2D(tP,vW.xz*.42).rgb;
      float mk=texture2D(tM,vW.xz/${MASK_W}.+.5).r;
      mk=smoothstep(.3,.72,mk+(g2-.55)*.5+(g1-.55)*.35);
      diffuseColor.rgb*=.35+g1*.75+(g2-.5)*.7+(g3-.5)*.5;
      diffuseColor.rgb=mix(diffuseColor.rgb,gravel*(.62+g2*.5),mk);`).replace('#include <normal_fragment_maps>', `vec3 nA=texture2D(tNG,vW.xz*.37).xyz*2.-1.,nB=texture2D(tNP,vW.xz*.42).xyz*2.-1.;vec2 nn=mix(nA.xy*.55,nB.xy*.95,mk)*exp(-length(vViewPosition)*.03);
      normal=normalize(normal+(viewMatrix*vec4(nn.x,0.,-nn.y,0.)).xyz);`);
  }));
  m.receiveShadow = true; scene.add(m); return m;
})();

/* ───────────── 5 a 6. DOMY, NÁBYTEK A MÍSTA (houses.js) ───────────── */
const colliders = [], lamps = [], places = [], flames = [], chimneys = []; // colliders: stromy a kameny {x, z, r}
const { houses } = window.buildHouses({ THREE, M, TEX, lam, hook, U, NOISE, texture, canvas, rnd, rr, lerp, smooth, clamp, scene, B, DOOR, CROSS, terrainY, toWorld, lamps, places, flames, colliders, chimneys, low });
seed = 3483571959; // krajina má vlastní řadu náhody, takže úpravy domů neposunou stromy ani poznámky venku
const footprint = (x, z, m) => Object.values(houses).some(h => { if (abs(x - h.x) > h.R || abs(z - h.z) > h.R) return false; const p = toLocal(h, x, z); return h.floors.some(f => f.y < 1 && (f.disc ? hypot(p.x - f.cx, p.z - f.cz) < f.r1 + m : p.x > f.x0 - m && p.x < f.x1 + m && p.z > f.z0 - m && p.z < f.z1 + m)); });

/* ───────────── 7. PŘÍRODA ───────────── */
const houseDist = (x, z) => min(...Object.values(B).map(b => hypot(x - b.x, z - b.z) - b.r0));
const sway = (amt, base) => s => {
  s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float ph=instanceMatrix[3][0]*.35+instanceMatrix[3][2]*.27; float sw=max(0.,position.y-${base});
    transformed.x+=(sin(uTime*1.2+ph+position.z)+.4*sin(uTime*2.9+ph*2.+position.y*2.))*${amt}*sw; transformed.z+=cos(uTime*.9+ph)*${amt}*.6*sw;`);
  // listy a tráva mají normály „od koruny“, zadní strana se nesmí převracet
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', SC.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
};
const leafMat = lam({ map: TEX.leaves, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide }, 'leaf', sway('.012', '1.'));
// Jehličí: větvičky s průhlednou texturou
TEX.branch = texture(canvas(256, 256, (x, w) => { for (let i = 0; i < 1500; i++) { const t = rnd(), y = w - 6 - t * (w - 16), half = (1 - t) * 104 + 12, side = rnd() < .5 ? -1 : 1, u = rnd(), v = lerp(95, 235, rnd()), X = w / 2 + side * u * half, Y = y - u * half * .42; x.strokeStyle = `rgb(${v * .92 | 0},${v | 0},${v * .86 | 0})`; x.lineWidth = rr(1.6, 3.2); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + side * rr(4, 15), Y - rr(8, 22)); x.stroke(); } x.strokeStyle = '#6b5138'; x.lineWidth = 6; x.beginPath(); x.moveTo(w / 2, w); x.lineTo(w / 2, 22); x.stroke(); }), false);
const firMat = lam({ map: TEX.branch, vertexColors: true, alphaTest: .38, side: THREE.DoubleSide }, 'fir', sway('.007', '1.'));
function fir(layers, n) {
  const P = [], Q = [], T = [], C = [], v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let l = 0; l < layers; l++) { const t = l / (layers - 1), y = lerp(.95, 6.3, t), len = lerp(2.15, .5, Math.pow(t, .85)), m = max(4, round(n * (1 - t * .5)));
    for (let i = 0; i < m; i++) { const a = (i + l * .43 + rr(-.12, .12)) / m * 2 * PI, L = len * rr(.85, 1.1), W = L * .62, dr = lerp(.5, -.35, t) + rr(-.08, .08), roll = rr(-.35, .35);
      for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const o = w * L; v.set((u - .5) * W * 1.4, -sin(dr) * o * (.6 + .6 * w) + (u - .5) * roll * W, cos(dr) * o).applyAxisAngle(up, a); P.push(v.x, y + v.y, v.z); Q.push(sin(a) * .8, .62, cos(a) * .8); T.push(u, w * .98 + .01); const c = lerp(.38, 1.12, w) * lerp(.72, 1.1, t); C.push(c, c, c); } } }
  for (let i = 0; i < 3; i++) for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const a = i * PI / 3, k = (u - .5) * .7; P.push(cos(a) * k, 6.0 + w * 1.25, sin(a) * k); Q.push(cos(a) * .3, .9, sin(a) * .3); T.push(u, w); C.push(1.1, 1.1, 1.1); }
  return geoFrom(P, Q, T, C);
}
const coneMat = lam({ map: TEX.ground, vertexColors: true, side: THREE.DoubleSide }, 'cone', sway('.006', '1.'));
const barkMat = lam({ map: TEX.grain, vertexColors: true });
function geoFrom(P, Nn, UV, C) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', Nn, 3], ['uv', UV, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
function crown(lumps, n, size) { // koruna z kartiček listí
  const P = [], Q = [], T = [], C = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), d = new THREE.Vector3();
  const top = max(...lumps.map(l => l[1] + l[3])), bot = min(...lumps.map(l => l[1] - l[3]));
  for (const [lx, ly, lz, r] of lumps) for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, s = Math.sqrt(1 - y * y), k = r * (i % 4 ? rr(.74, .98) : .45); d.set(cos(a) * s, y, sin(a) * s);
    const cx = lx + d.x * k, cy = ly + d.y * k * .85, cz = lz + d.z * k; q.setFromEuler(e.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3));
    const sh = lerp(.42, 1.08, clamp((cy - bot) / (top - bot), 0, 1)) * (i % 4 ? 1 : .65) * rr(.88, 1.1);
    for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((u - .5) * size, (w - .5) * size, 0).applyQuaternion(q); P.push(cx + v.x, cy + v.y, cz + v.z); Q.push(d.x, d.y * .8 + .35, d.z); T.push(u, w); C.push(sh, sh, sh); }
  }
  return geoFrom(P, Q, T, C);
}
function trunk(h, r) { const g = new THREE.CylinderGeometry(r * .5, r * 1.15, h + .6, 7, 3).toNonIndexed(); g.translate(0, h / 2 - .3, 0); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(.55), 3)); return g; }
function conifer(layers, seg) {
  const P = [], Q = [], T = [], C = [];
  for (let l = 0; l < layers; l++) {
    const y0 = 1.1 + l * 5.6 / layers, r = 1.9 * (1 - l / layers) + .28, h = 9 / layers + .9, jag = Array.from({ length: seg }, (_, i) => (i % 2 ? .78 : 1.08) * rr(.92, 1.08));
    for (let i = 0; i < seg; i++) { const pt = k => { const a = (k + l * .37) / seg * 6.283, j = jag[k % seg]; return [cos(a) * r * j, y0 - (j - .9) * .7, sin(a) * r * j, a]; }, a = pt(i), b = pt(i + 1);
      for (const [p, t, c] of [[[0, y0 + h, 0, (a[3] + b[3]) / 2], 1, .62], [b, 0, 1], [a, 0, 1]]) { P.push(p[0], p[1], p[2]); Q.push(cos(p[3]), .55, sin(p[3])); T.push(p[3] * .8, t * .9); C.push(c * (.75 + l / layers * .35), c * (.75 + l / layers * .35), c * (.75 + l / layers * .35)); } }
  }
  return geoFrom(P, Q, T, C);
}
function plantAll(geo, mat, spots, tint, cast = true) {
  if (!spots.length) return; const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((p, i) => { o.position.set(p.x, p.y ?? terrainY(p.x, p.z) + (p.dy || 0), p.z); o.rotation.set(p.rx || 0, p.ry, p.rz || 0); o.scale.set(p.s * (p.sx || 1), p.s * (p.sy || 1), p.s * (p.sz || 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, tint(p)); });
  m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
}
const greens = ['#6f8740', '#87913f', '#5c7a3c', '#a08a3c', '#7b8f4c'].map(c => new THREE.Color(c)), pines = ['#4d6a44', '#43604a', '#5a7348'].map(c => new THREE.Color(c));
{
  const spots = { a: [{ x: 13.2, z: -15.6, ry: 1, s: 1.75, sy: 1 }], b: [], c: [], bush: [], rock: [] }; colliders.push({ x: 13.2, z: -15.6, r: .6 }); // velký dub nad lavičkou
  const free = (x, z, gap, pad) => pathDist(x, z) > gap && houseDist(x, z) > pad && !footprint(x, z, 1.6) && places.every(p => hypot(p.v.x - x, p.v.z - z) > 3.2 && hypot(p.pos.x - x, p.pos.z - z) > 3.4) && houses.venku.garden.every(p => hypot(p.x - x, p.z - z) > 1.2);
  // Louka mezi domy a výhled k jezeru zůstávají volné
  const allow = (x, z) => { const r = hypot(x - 8, z); if (r < 27) return .07; if (x < -14 && abs(z) < 75) return x < -60 ? .3 : .1; return .8; };
  for (let i = 0; i < 2600 && spots.a.length + spots.b.length + spots.c.length < 125; i++) {
    const a = rnd() * 6.28, r = 12 + Math.sqrt(rnd()) * 98, x = cos(a) * r, z = sin(a) * r, pine = noise(x * .03 + 8, z * .03) > .05;
    if (rnd() > allow(x, z) || !free(x, z, 4.5, 1) || terrainY(x, z) < WATER + 1.5) continue;
    if (colliders.some(c => hypot(c.x - x, c.z - z) < 4.6)) continue;
    const s = pine ? rr(.85, 1.6) : rr(.8, 1.25); spots[pine ? 'c' : rnd() < .55 ? 'a' : 'b'].push({ x, z, ry: rnd() * 6.28, s, sy: rr(.9, 1.15) }); colliders.push({ x, z, r: .32 * s });
  }
  for (let i = 0; i < 900 && spots.bush.length < 85; i++) { const x = rr(-85, 90), z = rr(-90, 90); if (rnd() < allow(x, z) + .22 && free(x, z, 2.6, -2.5) && terrainY(x, z) > WATER + 1) spots.bush.push({ x, z, ry: rnd() * 6.28, s: rr(.55, 1.15) }); }
  for (let i = 0; i < 500 && spots.rock.length < 95; i++) { const x = rr(-95, 90), z = rr(-90, 90), s = rnd() < .8 ? rr(.15, .5) : rr(.6, 1.1); if (!free(x, z, 1.9 + s, -2)) continue; spots.rock.push({ x, z, ry: rnd() * 6.28, rx: rr(-.3, .3), s, sx: rr(.9, 1.5), sy: rr(.5, .85), dy: s * .1 }); if (s > .4) colliders.push({ x, z, r: s * 1.05 }); }
  const gr = p => greens[floor(hash(p.x, p.z) * greens.length)], pn = p => pines[floor(hash(p.x, p.z) * 3)], n = low ? 56 : 105;
  plantAll(crown([[0, 4.6, 0, 1.9], [1.2, 3.7, .5, 1.3], [-1.1, 3.9, -.5, 1.4], [.1, 3.6, -1.2, 1.2]], n, low ? 1.35 : 1.05), leafMat, spots.a, gr); plantAll(trunk(4.2, .24), barkMat, spots.a, () => new THREE.Color('#8b735c'));
  plantAll(crown([[0, 5.6, 0, 1.3], [.3, 4.2, .2, 1.45], [-.3, 3.1, -.1, 1.15]], n, low ? 1.15 : .9), leafMat, spots.b, gr); plantAll(trunk(4.6, .16), barkMat, spots.b, () => new THREE.Color('#c9beb0'));
  plantAll(fir(low ? 9 : 13, low ? 8 : 10), firMat, spots.c, pn); plantAll(trunk(2.4, .22), barkMat, spots.c, () => new THREE.Color('#7a6350'));
  plantAll(crown([[0, .55, 0, .75], [.55, .4, .2, .5], [-.45, .4, -.3, .55]], low ? 34 : 60, .5), leafMat, spots.bush, gr);
  // záhony u domů, břečťan na kamenné věži a rotundě
  const gd = houses.venku.garden.map(p => ({ ...p, ry: rnd() * 6, s: rr(.3, .5) })); plantAll(crown([[0, .4, 0, .8]], 16, .55), leafMat, gd, gr);
  const petal = []; for (const p of gd) for (let i = 0; i < 6; i++) petal.push({ x: p.x + rr(-.36, .36), z: p.z + rr(-.36, .36), y: terrainY(p.x, p.z) + rr(.28, .5), ry: rnd() * 6, s: rr(.7, 1.5) }); const pg = new THREE.IcosahedronGeometry(.045, 1); pg.scale(1, .7, 1); const pc = ['#e8786a', '#f0c25a', '#f2ead8', '#c97fae', '#8f9fdc'].map(c => new THREE.Color(c)); plantAll(pg, lam({}, 'petal'), petal, p => pc[floor(hash(p.x, p.z) * 5)], false);
  const ivy = (b, x, z, a, H, w) => { const L = []; for (let i = 0; i < 26; i++) { const u = rr(-w, w), y = Math.pow(rnd(), 1.25) * H * (1 - abs(u) / w * .5), p = toWorld(b, x + cos(a) * u, z - sin(a) * u); L.push({ x: p.x, z: p.z, y: b.h - .1 + y, ry: a + b.rot, s: rr(.28, .55), sz: .3 }); } return L; };
  plantAll(crown([[0, .1, 0, .9]], low ? 14 : 24, .6), leafMat, [...ivy(B.geo, 8.7, 2.36, 0, 4.4, 1), ...ivy(B.geo, 9.56, -1.3, PI / 2, 5, 1.1), ...ivy(B.knihovna, 10.16, 1.4, PI / 2, 5.2, 1.5), ...ivy(B.knihovna, -6.6, 5.1, .29, 4.6, 1.3)], gr);
  const rock = new THREE.IcosahedronGeometry(1, 2), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 1 + noise(x * 1.7 + y * 2 + 5, z * 1.7 - y) * .28; rp.setXYZ(i, x * k, y * k, z * k); } rock.computeVertexNormals();
  plantAll(rock, lam({ map: TEX.plaster, flatShading: true }), spots.rock, p => new THREE.Color('#9b9384').multiplyScalar(.75 + hash(p.x, p.z) * .4));
  // Vzdálené lesy na svazích: velmi jednoduchá geometrie, bez stínů
  const far = []; for (let i = 0; i < 9000 && far.length < (low ? 900 : 1700); i++) { const a = rnd() * 6.28, r = rr(108, 420), x = cos(a) * r, z = sin(a) * r, y = terrainY(x, z); if (y > WATER + 3 && noise(x * .017, z * .017 + 7) > rr(-.15, .35)) far.push({ x, z, y: y - .5, ry: rnd() * 6, s: rr(1.2, 2.1) }); }
  plantAll(conifer(3, 6), coneMat, far, pn, false);
}
/* Tráva se obnovuje kolem kamery: hustá všude, kde zrovna jsi, a přitom levná. */
{
  const R = 256, half = new Uint16Array(R * R * 4), hf = THREE.DataUtils.toHalfFloat, col = terrain.geometry.attributes.color;
  for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const x = ((i + .5) / R - .5) * MASK_W, z = ((j + .5) / R - .5) * MASK_W, a = cell(x), b = cell(z), k = (b * N + a), o = (j * R + i) * 4; half[o] = hf(col.getX(k)); half[o + 1] = hf(col.getY(k)); half[o + 2] = hf(col.getZ(k)); half[o + 3] = hf(terrainY(x, z)); }
  const gt = new THREE.DataTexture(half, R, R, THREE.RGBAFormat, THREE.HalfFloatType); gt.minFilter = gt.magFilter = THREE.LinearFilter; gt.needsUpdate = true;
  // zelený kanál masky = půdorysy domů, kde tráva neroste
  { const c = maskTex.image, x = c.getContext('2d'), k = maskSize / MASK_W; x.globalCompositeOperation = 'lighter'; x.fillStyle = '#0f0'; for (const h of Object.values(houses)) { x.save(); x.setTransform(k * cos(h.rot), -k * sin(h.rot), k * sin(h.rot), k * cos(h.rot), (h.x + MASK_W / 2) * k, (h.z + MASK_W / 2) * k); for (const f of h.floors) if (f.y < 1) { if (f.disc) { x.beginPath(); x.arc(f.cx, f.cz, f.r1 + .35, 0, 7); x.fill(); } else x.fillRect(f.x0 - .35, f.z0 - .35, f.x1 - f.x0 + .7, f.z1 - f.z0 + .7); } if (h.key === 'venku') { x.beginPath(); x.arc(-16, 10, 1.1, 0, 7); x.fill(); x.beginPath(); x.arc(-14, 41, .85, 0, 7); x.fill(); } x.restore(); } maskTex.needsUpdate = true; }
  const patch = (geo, count, L, name, dens, tint) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geo.attributes[k]); const o = new Float32Array(count * 3); for (let i = 0; i < count * 3; i++) o[i] = rnd(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = count;
    const m = new THREE.Mesh(g, lam({ vertexColors: true, side: THREE.DoubleSide }, name, s => {
      Object.assign(s.uniforms, { tH: { value: gt }, tM: { value: maskTex } });
      s.vertexShader = 'attribute vec3 aO;uniform sampler2D tH,tM;uniform float uTime;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 rel=mod(aO.xy*${L.toFixed(1)}-cameraPosition.xz+${(L / 2).toFixed(1)},${L.toFixed(1)})-${(L / 2).toFixed(1)};vec2 wp=rel+cameraPosition.xz;vec2 uvm=wp/${MASK_W}.+.5;
        vec4 T=textureLod(tH,uvm,0.);vec2 mk=textureLod(tM,uvm,0.).rg;float patchy=sin(wp.x*.31+sin(wp.y*.23)*2.)*sin(wp.y*.27+wp.x*.11)*.5+.5;
        float s=(.62+aO.z*.75)*(1.-smoothstep(.68,1.,length(rel)/${(L / 2).toFixed(1)}))*step(mk.r,.16+aO.z*.14)*step(mk.g,.4)*${dens}*step(${(WATER + .4).toFixed(1)},T.a);
        float ca=cos(aO.z*40.),sa=sin(aO.z*40.);vec3 q=position*s;q.xz=vec2(q.x*ca-q.z*sa,q.x*sa+q.z*ca);
        float w1=sin(uTime*1.3+wp.x*.35+wp.y*.2)+.5*sin(uTime*2.7+wp.x*.9);q.x+=w1*q.y*q.y*.28;q.z+=w1*q.y*q.y*.12;
        vec3 transformed=q+vec3(wp.x,T.a-.02,wp.y);${tint}`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', SC.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    })); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  };
  const P = [], Q = [], C = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, r = rr(.03, .2), x = cos(a) * r, z = sin(a) * r, h = rr(.2, .46), lx = rr(-.16, .16), lz = rr(-.16, .16), w = .011, X = -sin(a) * w, Z = cos(a) * w, mx = x + lx * .4, mz = z + lz * .4, my = h * .58; const A = [x - X, 0, z - Z, .5], D = [x + X, 0, z + Z, .5], E = [mx - X * .8, my, mz - Z * .8, .95], G = [mx + X * .8, my, mz + Z * .8, .95], Tt = [x + lx, h, z + lz, 1.45]; for (const v of [A, D, E, E, D, G, E, G, Tt]) { P.push(v[0], v[1], v[2]); Q.push(0, 1, 0); C.push(v[3], v[3], v[3]); } }
  patch(geoFrom(P, Q, new Array(P.length / 3 * 2).fill(0), C), low ? 11000 : 34000, low ? 34 : 46, 'grass', '(.55+patchy*.75)', 'vColor.rgb*=T.rgb*(1.04+hh(aO.yz)*.45)*mix(vec3(1.),vec3(1.16,1.05,.8),patchy);');
  const P2 = [], Q2 = [], C2 = []; for (const v of [[-.006, 0, 0], [.006, 0, 0], [0, .42, 0]]) { P2.push(...v); Q2.push(0, 1, 0); C2.push(.2, .32, .1); } for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI, b = a + .75; for (const v of [[0, .415, 0], [cos(a) * .055, .44, sin(a) * .055], [cos(b) * .055, .44, sin(b) * .055]]) { P2.push(...v); Q2.push(0, 1, 0); C2.push(2, 2, 2); } }
  patch(geoFrom(P2, Q2, new Array(P2.length / 3 * 2).fill(0), C2), low ? 700 : 2200, low ? 34 : 46, 'flower', 'step(.62,patchy)', 'if(vColor.g>1.){float t=hh(aO.xz);vColor.rgb=t<.4?vec3(.9,.86,.74):t<.65?vec3(.92,.6,.12):t<.85?vec3(.62,.3,.55):vec3(.35,.42,.8);}');
}
/** Dřevěná cedulka s textem (název domu). */
function sign(w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = round(512 * h / w); const t = texture(c, false), wood = lam({ map: TEX.grain, color: '#8a6242' });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, .045), [wood, wood, wood, wood, ...Array(2).fill(lam({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .3 }))]); mesh.castShadow = true;
  mesh.userData.set = txt => { const x = c.getContext('2d'); x.fillStyle = '#7d5a3d'; x.fillRect(0, 0, c.width, c.height); x.save(); x.globalAlpha = .5; x.drawImage(TEX.grain.image, 0, 0, c.width, c.height); x.restore(); let f = c.height * .46; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `${f}px Palatino, Georgia, serif`; f -= 2; } while (x.measureText(txt).width > c.width - 44 && f > 14); x.fillStyle = 'rgba(30,18,10,.55)'; x.fillText(txt, 257, c.height / 2 + 2); x.fillStyle = '#f8ead0'; x.fillText(txt, 256, c.height / 2); t.needsUpdate = true; };
  return mesh;
}
const signs = { geo: [], obyvak: [], knihovna: [] };
function post(x, z, h, y = terrainY(x, z)) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.055, .065, h + .4, 8), lam({ map: TEX.grain, color: '#6d4a31' })); m.position.set(x, y + h / 2 - .2, z); m.castShadow = true; scene.add(m); colliders.push({ x, z, r: .1 }); return y; }
{ // rozcestník + cedule u domů
  const X = CROSS.x + 2.9, Z = CROSS.z - 2.6, y = post(X, Z, 2.5);
  ['geo', 'obyvak', 'knihovna'].forEach((k, i) => { const d = door(k), a = atan2(d.x - X, d.z - Z), s = sign(1.25, .24); s.position.set(X + sin(a) * .45, y + 2.25 - i * .3, Z + cos(a) * .45); s.rotation.y = a - PI / 2; signs[k].push(s); scene.add(s); });
  for (const [k, lx, lz, ry] of [['geo', 4.6, 9, 0], ['obyvak', -9, 3.4, -PI / 2], ['knihovna', 2.2, -6.4, PI]]) { const b = B[k], p = toWorld(b, lx, lz), y0 = post(p.x, p.z, 1.5), s = sign(1.6, .34); s.position.set(p.x + sin(ry + b.rot) * .09, y0 + 1.3, p.z + cos(ry + b.rot) * .09); s.rotation.y = ry + b.rot; signs[k].push(s); scene.add(s); }
}
// Lucerničky podél cest (svítí večer)
const lanternMat = hook(new THREE.MeshBasicMaterial({ color: '#ffd9a0' }));
{
  const spots = []; for (const k of ['geo', 'obyvak', 'knihovna']) { const c = PATHS[k]; for (const t of [.14, .36, .58, .8]) { const p = c.getPointAt(t), d = c.getTangentAt(t), s = round(t * 50) % 2 ? 1 : -1; spots.push({ x: p.x - d.z * 1.75 * s, z: p.z + d.x * 1.75 * s, ry: 0, s: 1 }); } }
  const p1 = new THREE.CylinderGeometry(.03, .035, 1.1, 6); p1.translate(0, .4, 0); plantAll(p1, lam({ color: '#3a3029' }), spots);
  const p2 = new THREE.CylinderGeometry(.075, .06, .17, 8); p2.translate(0, 1.03, 0); plantAll(p2, lanternMat, spots, null, false);
  const p3 = new THREE.ConeGeometry(.12, .09, 8); p3.translate(0, 1.16, 0); plantAll(p3, lam({ color: '#3a3029' }), spots); spots.forEach(p => colliders.push({ x: p.x, z: p.z, r: .08 }));
}

/* ───────────── 8. OBLOHA, VODA A DENNÍ DOBA ───────────── */
// Barvy oblohy jsou přímo výsledné sRGB hodnoty, proto se neposílají přes tone mapping.
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { ...U, ...SK },
  vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vD;uniform float uStars,uTime;${HORIZON}${NOISE}${SKYF}
  void main(){vec3 d=normalize(vD);vec3 c=sky(d);float s=dot(d,normalize(uSun));
    if(uStars>0.&&d.y>0.){vec2 q=d.xz/(d.y+.35)*62.;vec2 i=floor(q);float r=hs(i);vec2 o=vec2(hs(i+7.),hs(i+13.))*.6+.2;c+=step(.93,r)*uStars*smoothstep(.13,.02,length(fract(q)-o))*smoothstep(.02,.3,d.y)*(.45+.55*hs(i+3.))*(.8+.2*sin(uTime*2.+r*400.));}
    c+=uDisc*smoothstep(.99945,.99975,s)*uGlow;
    if(d.y>.01){vec2 p=d.xz/(d.y+.12)*1.15+vec2(uTime*.004,0.);float n=ns(p*vec2(.8,1.7))*.5+ns(p*2.3+4.)*.27+ns(p*4.9)*.15+ns(p*10.)*.08;
      float a=smoothstep(.5,.8,n)*smoothstep(.01,.13,d.y)*.72;vec3 cc=mix(uCloud,uMid,.35)+uDisc*uGlow*pow(max(s,0.),5.)*.3;c=mix(c,cc,a);}
    c+=(hs(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}` }));
skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; scene.add(skyMesh);
const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 1100), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { ...U, ...SK, fogDensity: { value: .003 } },
  vertexShader: 'varying vec3 vFogDir;varying float vFogDepth;varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;vFogDir=w.xyz-cameraPosition;vec4 m=viewMatrix*w;vFogDepth=-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader: `varying vec3 vFogDir;varying float vFogDepth;varying vec2 vP;uniform float uTime,fogDensity,uMist;${HORIZON}${NOISE}${SKYF}
  void main(){vec3 v=normalize(vFogDir);float t=uTime*.35;vec2 p=vP*.55;vec2 n=vec2(ns(p+t)-ns(p*1.9-t),ns(p.yx*1.1-t)-ns(p*2.1+t))*.09/(1.+vFogDepth*.012);
    vec3 N=normalize(vec3(n.x,1.,n.y));vec3 r=reflect(v,N);r.y=abs(r.y);float f=.14+.86*pow(1.-max(dot(-v,N),0.),4.);
    vec3 c=mix(uTop*.35+vec3(.02,.05,.05),sky(r),f);c+=uDisc*uGlow*pow(max(dot(r,normalize(uSun)),0.),260.)*.8;gl_FragColor=vec4(c,1.);${FOG.replace('fogF=max(fogF,', 'fogF=max(fogF,.55*')}}` }));
water.rotation.x = -PI / 2; water.position.set(-380, WATER, 0); scene.add(water);

const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x808080, 1);
sun.castShadow = true; sun.shadow.mapSize.setScalar(min(low ? 2048 : 4096, renderer.capabilities.maxTextureSize)); sun.shadow.radius = low ? 1.5 : 2.5; sun.shadow.normalBias = .07; sun.shadow.bias = -.0004;
Object.assign(sun.shadow.camera, { left: -84, right: 84, near: 10, far: 420 }); scene.add(sun, sun.target, hemi); sun.target.position.set(4, 5, 0);
const SKIES = {
  rano: { sky: ['#5f8fc4', '#a9c8dc', '#f7dfba', '#cfdfe4', '#ffefcc', '#fffaf0'], sun: [.8, .42, .42], light: ['#ffe3b8', 3.1], hemi: ['#d5e4f8', '#a59c80', 2.1], glow: .7, fog: .0027, mist: .85, lamp: .12, stars: 0, exp: 1.35 },
  zapad: { sky: ['#33507f', '#a094a6', '#ffbd7d', '#c6a3a4', '#ffcf8c', '#f0b9a0'], sun: [-.93, .235, -.3], light: ['#ffbd80', 3.6], hemi: ['#cfcbe0', '#b0917a', 2.1], glow: 1, fog: .0029, mist: .6, lamp: .5, stars: 0, exp: 1.45 },
  vecer: { sky: ['#0d1630', '#29365c', '#a9707a', '#3a4668', '#ffb27a', '#3b456a'], sun: [-.95, -.07, -.2], moon: [.45, .62, .5], light: ['#8ea6dc', .75], hemi: ['#6f82b8', '#5a5060', 1.1], glow: .35, fog: .0031, mist: .5, lamp: 1, stars: 1, exp: 1.6 },
};
let lampLevel = .5;
/* Lampy: skutečných světel je jen pár a vždy patří těm nejbližším, takže domy můžou mít lamp kolik chtějí. */
const halo = texture(canvas(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.18, 'rgba(255,255,255,.34)'); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }), false);
for (const l of lamps) { l.on = !data.off.includes(l.id); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: l.color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); sp.position.copy(l.pos); sp.scale.setScalar(l.fire ? 2.6 : 1.25); scene.add(sp); l.halo = sp; }
const pool = Array.from({ length: low ? 4 : 6 }, () => { const p = new THREE.PointLight(0xffffff, 0, 10, 1.7); scene.add(p); return { p, l: null }; });
function lampState() { for (const l of lamps) { l.on = !data.off.includes(l.id); l.halo.visible = l.on; l.halo.material.opacity = (.1 + lampLevel * .5) * (l.fire ? .9 : 1); if (l.mesh) l.mesh.material.color.set(l.on ? '#ffe0ae' : '#b9a88c').multiplyScalar(l.on ? .8 + lampLevel * .75 : .55); } for (const f of flames) f.m.visible = !data.off.includes(f.id); }
function lampPool(dt, now) {
  if (frame % 12 === 0) { const near = lamps.filter(l => l.on).map(l => [l, hypot(l.pos.x - me.x, (l.pos.y - me.y) * 1.6, l.pos.z - me.z)]).sort((a, b) => a[1] - b[1]).slice(0, pool.length).map(a => a[0]); for (const s of pool) if (s.l && !near.includes(s.l)) s.out = true; for (const l of near) { const has = pool.find(s => s.l === l); if (has) { has.out = false; continue; } const f = pool.find(s => !s.l); if (f) { f.l = l; f.out = false; f.p.position.copy(l.pos); f.p.color.copy(l.color); f.p.distance = l.dist; f.p.intensity = 0; } } }
  const fl = .82 + .12 * sin(now * .011) + .09 * sin(now * .027 + 1); for (const s of pool) { if (!s.l) continue; const t = s.out ? 0 : s.l.power * (s.l.fire ? (.4 + lampLevel * .6) * fl : lampLevel); s.p.intensity += (t - s.p.intensity) * (1 - exp(-7 * dt)); if (s.out && s.p.intensity < .05) { s.p.intensity = 0; s.l = null; } }
}
/* Drobný život: prach ve světle, světlušky, ptáci a kouř z komínů */
const mote = (n, L, H, size, color, blink) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = rnd(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uTime: U.uTime, uC: { value: new THREE.Color(color) } }, vertexShader: `uniform float uTime;varying float vA;void main(){vec3 L=vec3(${L}.,${H}.,${L}.);vec3 p=position*L+vec3(sin(uTime*.21+position.z*40.),sin(uTime*.17+position.x*50.),cos(uTime*.19+position.y*30.))*.5;vec3 r=mod(p-cameraPosition+L*.5,L)-L*.5;vA=(1.-smoothstep(.3,.5,length(r/L)))*${blink ? 'pow(.5+.5*sin(uTime*1.4+position.x*90.),4.)' : '(.3+.7*position.y)'};vec4 m=viewMatrix*vec4(r+cameraPosition,1.);gl_PointSize=min(${size}./-m.z,14.);gl_Position=projectionMatrix*m;}`, fragmentShader: 'uniform vec3 uC;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uC*vA*smoothstep(.5,.05,d),1.);}' })); m.frustumCulled = false; scene.add(m); return m; };
const motes = { dust: mote(150, 7, 4, 9, '#5a4630'), fly: mote(130, 30, 5, 60, '#d9e06a', true) };
const birds = (() => { const P = [], A = []; for (let i = 0; i < 11; i++) { const q = [rr(-9, 9), rr(-2, 2), rr(-9, 9)]; for (const s of [-1, 1]) for (const [x, z, w] of [[0, -.18, 0], [0, .2, 0], [.85 * s, .16, 1]]) { P.push(x + q[0], q[1], z + q[2]); A.push(w, i); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 2)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, transparent: true, uniforms: { uTime: U.uTime }, vertexShader: 'attribute vec2 aW;uniform float uTime;void main(){vec3 p=position;p.y+=aW.x*sin(uTime*(5.+fract(aW.y*.37)*2.)+aW.y*2.)*.45;p.y+=sin(uTime*.4+aW.y)*.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.16,.15,.2,.8);}' })); m.frustumCulled = false; scene.add(m); return m; })();
const smoke = chimneys.flatMap(([h, x, y, z, id]) => { const p = toWorld(h, x, z); return Array.from({ length: 9 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, depthWrite: false, fog: false, transparent: true, color: '#cfc6c2' })); scene.add(m); return { m, x: p.x, y: h.y + y, z: p.z, t: i / 9, id }; }); });
function life(dt, now) {
  const t = now / 1000; birds.position.set(-40 + cos(t * .045) * 62, 38 + sin(t * .1) * 4, sin(t * .045) * 70); birds.rotation.y = -t * .045 + PI;
  for (const s of smoke) { s.t = (s.t + dt * .085) % 1; const k = s.t; s.m.visible = !data.off.includes(s.id); s.m.position.set(s.x + k * k * 2.6 + sin(t + k * 9) * .12, s.y + k * 4.2, s.z + k * .7); s.m.scale.setScalar(.45 + k * 2.1); s.m.material.opacity = smooth(0, .12, k) * (1 - k) * .3; }
  for (const f of flames) f.m.rotation.y = me.rotY(f.m) - f.rot;
}
function setTime(k) {
  const s = SKIES[k], rgb = (u, c) => { const q = new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace); u.value.set(q.r, q.g, q.b); };
  rgb(SK.uTop, s.sky[0]); rgb(SK.uMid, s.sky[1]); rgb(U.uWarm, s.sky[2]); rgb(U.uCool, s.sky[3]); rgb(SK.uDisc, s.sky[4]); rgb(SK.uCloud, s.sky[5]);
  U.uSun.value.set(...s.sun).normalize(); U.uMist.value = s.mist; SK.uStars.value = s.stars; SK.uGlow.value = s.glow;
  const d = new THREE.Vector3(...(s.moon || s.sun)).normalize(); sun.position.copy(sun.target.position).addScaledVector(d, 200); sun.color.set(s.light[0]); sun.intensity = s.light[1];
  const v = 84 * d.y + 22; sun.shadow.camera.top = v; sun.shadow.camera.bottom = -v; sun.shadow.camera.updateProjectionMatrix();
  hemi.color.set(s.hemi[0]); hemi.groundColor.set(s.hemi[1]); hemi.intensity = s.hemi[2];
  scene.fog.density = water.material.uniforms.fogDensity.value = s.fog; renderer.toneMappingExposure = s.exp;
  lampLevel = s.lamp; U.uLamp.value.set(.34, .2, .105).multiplyScalar(s.lamp * .85);
  M.glow.color.setScalar(.75 + s.lamp * .8); lampState(); motes.dust.visible = false; motes.fly.visible = k === 'vecer'; birds.visible = k !== 'vecer'; lanternMat.color.set('#ffd9a0').multiplyScalar(.35 + s.lamp * 1.1);
  renderer.shadowMap.needsUpdate = true;
}

/* ───────────── 9. NÁSTĚNKY ───────────── */
const boards = {}, boardMeshes = [];
for (const h of Object.values(houses)) {
  h.finish(); for (const b of h.boards) {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z); g.rotation.order = 'YXZ'; g.rotation.y = b.ry; if (b.kind === 'table') g.rotation.x = -PI / 2 + .2; h.group.add(g);
    const pw = low ? 768 : 1024; b.canvas = document.createElement('canvas'); b.canvas.width = pw; b.canvas.height = round(pw * b.h / b.w); b.tex = texture(b.canvas, false);
    const mat = lam({ map: b.tex, emissive: 0xffffff, emissiveMap: b.tex, emissiveIntensity: .26 }), wood = hook(new THREE.MeshStandardMaterial({ map: TEX.grain, normalMap: NRM.grain, roughness: .6, color: b.kind === 'slate' ? '#6d4a31' : '#94683f' })), face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat); face.position.z = .045; face.receiveShadow = true; g.add(face);
    const bar = (w, hh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, .075), wood); m.position.set(x, y, .0375); m.castShadow = m.receiveShadow = true; g.add(m); };
    const f = .055; bar(b.w + f * 2, f, 0, b.h / 2 + f / 2); bar(b.w + f * 2, f, 0, -b.h / 2 - f / 2); bar(f, b.h, -b.w / 2 - f / 2, 0); bar(f, b.h, b.w / 2 + f / 2, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, .03), wood); back.position.z = .02; back.castShadow = true; g.add(back);
    if (b.kind === 'slate') { const m = new THREE.Mesh(new THREE.BoxGeometry(b.w * .7, .025, .09), wood); m.position.set(0, -b.h / 2 - f, .07); g.add(m); }
    face.userData.board = b; b.face = face; b.mat = mat; boards[b.id] = b; boardMeshes.push(face);
    const p = toWorld(h, b.x, b.z); b.pos = new THREE.Vector3(p.x, h.y + b.y, p.z);
    const a = b.ry + h.rot; b.n = { x: sin(a), z: cos(a) }; b.f = h.y + b.lv; b.region = h.key; // n = směr od nástěnky do místnosti
  }
}
/* Místa ve vzduchu: u nábytku i kdekoliv, kde si je uživatel založí. Prázdné místo je jen tečka, s poznámkami se vznášejí lístečky. */
const hits = [], dotTex = texture(canvas(96, 96, (x, w) => { const g = x.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, '#fff'); g.addColorStop(.2, 'rgba(255,248,230,.95)'); g.addColorStop(.3, 'rgba(255,225,170,.35)'); g.addColorStop(1, 'rgba(255,215,150,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,240,210,.8)'; x.lineWidth = 3; x.beginPath(); x.arc(48, 48, 27, 0, 7); x.stroke(); }), false);
function addSpot(p) {
  const b = Object.assign(p, { air: true, kind: 'air', w: 1.15, h: .9, f: p.v.y, vd: 2.4 }); b.canvas = document.createElement('canvas'); b.canvas.width = low ? 512 : 768; b.canvas.height = round(b.canvas.width * b.h / b.w); b.tex = texture(b.canvas, false);
  b.mat = new THREE.MeshBasicMaterial({ map: b.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }); b.face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), b.mat); b.face.position.copy(b.pos); b.face.renderOrder = 4; b.face.userData.board = b; scene.add(b.face);
  b.dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, fog: false, toneMapped: false })); b.dot.position.copy(b.pos); b.dot.scale.setScalar(.2); b.dot.renderOrder = 4; scene.add(b.dot);
  if (b.hit) { b.hit.userData.board = b; hits.push(b.hit); } boardMeshes.push(b.face); boards[b.id] = b; return b;
}
function dropSpot(id) { const b = boards[id]; if (!b) return; scene.remove(b.face, b.dot); b.tex.dispose(); b.mat.dispose(); b.dot.material.dispose(); b.face.geometry.dispose(); boardMeshes.splice(boardMeshes.indexOf(b.face), 1); delete boards[id]; }
const customSpot = id => { const d = data.boards[id]; return addSpot({ id, region: d.region, custom: true, pos: new THREE.Vector3(...d.at), v: new THREE.Vector3(d.from[0], d.from[2], d.from[1]) }); };
for (const p of places) addSpot(p);
for (const id in data.boards) if (id.startsWith('c_')) customSpot(id);
function floatSpots(now) { for (const b of Object.values(boards)) { if (!b.air) continue; const n = data.boards[b.id]?.notes.length, d = hypot(b.pos.x - camera.position.x, b.pos.y - camera.position.y, b.pos.z - camera.position.z), y = b.pos.y + sin(now * .0011 + b.pos.x * 3) * .025; b.face.visible = !!n && d < 26 && !me.zoomed; b.dot.visible = !n && data.settings.marks && d < 9 && !me.zoomed; if (n) { b.face.position.y = y + .12; b.face.rotation.y = atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z); b.mat.opacity = (1 - smooth(18, 26, d)) * smooth(.35, .8, d); } else { b.dot.position.y = y - .1; b.dot.material.opacity = (1 - smooth(4.5, 9, d)) * smooth(.4, .9, d) * (b === aimed ? 1 : .72); b.dot.scale.setScalar(b === aimed ? .3 : .19); } } }
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', SERIF = 'Palatino, "Palatino Linotype", Georgia, serif';
function wrap(x, text, w) { // zalomí text do řádků, dlouhá slova rozdělí
  const out = [];
  for (const par of text.split('\n')) { let line = ''; for (let word of par.split(' ')) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width <= w) { line = t; continue; } if (line) out.push(line); while (x.measureText(word).width > w && word.length > 1) { let n = word.length - 1; while (n > 1 && x.measureText(word.slice(0, n)).width > w) n--; out.push(word.slice(0, n)); word = word.slice(n); } line = word; } out.push(line); }
  return out;
}
function drawBoard(b) {
  const x = b.canvas.getContext('2d'), W = b.canvas.width, HH = b.canvas.height, k = W / 1024 * (1.9 / b.w), d = data.boards[b.id], notes = d.notes; let s = 42;
  const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (b.kind === 'air') { x.clearRect(0, 0, W, HH); if (!notes.length) { b.tex.needsUpdate = true; return; } }
  else if (b.kind === 'cork') { const p = 440 * k; for (let i = 0; i < W; i += p) for (let j = 0; j < HH; j += p) x.drawImage(corkCanvas, i, j, p + 1, p + 1); }
  else if (b.kind === 'slate') { x.fillStyle = '#2f3834'; x.fillRect(0, 0, W, HH); x.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 40; i++) x.fillRect(R() * W, R() * HH, R() * 300 * k, R() * 18 * k); }
  else { x.fillStyle = '#b08a60'; x.fillRect(0, 0, W, HH); x.globalAlpha = .55; x.drawImage(TEX.grain.image, 0, 0, W, HH); x.globalAlpha = 1; }
  // název
  const hh = 74 * k; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 40 * k; do { x.font = `${f}px ${SERIF}`; f -= 1; } while (x.measureText(d.name).width > W - 120 * k && f > 10);
  const tw = x.measureText(d.name).width;
  if (b.kind === 'air') { x.fillStyle = 'rgba(38,33,32,.72)'; x.beginPath(); x.roundRect ? x.roundRect(W / 2 - tw / 2 - 26 * k, 8 * k, tw + 52 * k, 60 * k, 30 * k) : x.rect(W / 2 - tw / 2 - 26 * k, 8 * k, tw + 52 * k, 60 * k); x.fill(); x.fillStyle = '#f6eee2'; x.fillText(d.name, W / 2, 39 * k); }
  else if (b.kind === 'slate') { x.fillStyle = '#ece6d8'; x.fillText(d.name, W / 2, hh * .62); }
  else { x.fillStyle = 'rgba(40,22,10,.3)'; x.fillRect(W / 2 - tw / 2 - 22 * k, 15 * k, tw + 48 * k, 58 * k); x.fillStyle = '#f7f0e0'; x.fillRect(W / 2 - tw / 2 - 24 * k, 11 * k, tw + 48 * k, 58 * k); x.fillStyle = '#4a3726'; x.fillText(d.name, W / 2, 41 * k); }
  const area = { x: 26 * k, y: hh + 12 * k, w: W - 52 * k, h: HH - hh - 32 * k };
  if (!notes.length) { x.fillStyle = b.kind === 'slate' ? 'rgba(240,235,220,.6)' : 'rgba(60,36,18,.65)'; x.font = `${30 * k}px ${SERIF}`; x.fillText('Zatím prázdná', W / 2, area.y + area.h / 2); b.tex.needsUpdate = true; return; }
  const MAX = b.air ? 6 : 12, show = notes.slice(0, notes.length > MAX ? MAX - 1 : MAX), n = notes.length > MAX ? MAX : show.length;
  let cols = 1, best = 0; for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), q = min(area.w / c / 1.25, area.h / rows); if (q > best) { best = q; cols = c; } }
  const rows = Math.ceil(n / cols), cw = area.w / cols, ch = area.h / rows, w = min(cw - 22 * k, 470 * k), h = min(ch - 20 * k, w * .95);
  const slot = i => { const r = floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols; return [area.x + (area.w - inRow * cw) / 2 + (i % cols + .5) * cw, area.y + (r + .5) * ch]; };
  show.forEach((note, i) => {
    const [cx, cy] = slot(i); x.save(); x.translate(cx, cy); x.rotate((R() - .5) * .055);
    x.save(); x.shadowColor = 'rgba(30,15,5,.45)'; x.shadowBlur = 12 * k; x.shadowOffsetY = 5 * k; x.fillStyle = note.color; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
    const g = x.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(90,60,30,.08)'); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h);
    const pad = w * .075, tw = w - pad * 2, room = h - pad * 1.6 - 16 * k; let fs = 46 * k, A, T; const lineA = 1.12, lineT = 1.28;
    for (;; fs *= .93) { x.font = `600 ${fs}px ${SERIF}`; A = note.title ? wrap(x, note.title, tw) : []; x.font = `${fs * .78}px ${FONT}`; T = note.text ? wrap(x, note.text, tw) : []; if (A.length * fs * lineA + T.length * fs * .78 * lineT + (A.length && T.length ? fs * .3 : 0) <= room || fs < 13 * k) break; }
    x.textAlign = 'left'; x.textBaseline = 'top'; x.fillStyle = '#35291d'; x.beginPath(); x.rect(-w / 2, -h / 2, w, h - pad * .4); x.clip();
    let y = -h / 2 + pad + 14 * k; x.font = `600 ${fs}px ${SERIF}`; for (const l of A) { x.fillText(l, -w / 2 + pad, y); y += fs * lineA; } if (A.length) y += fs * .3; x.font = `${fs * .78}px ${FONT}`; for (const l of T) { x.fillText(l, -w / 2 + pad, y); y += fs * .78 * lineT; } x.restore();
    // připínáček
    const px = cx, py = cy - h / 2 + 9 * k, r = 10 * k, pc = ['#c4483a', '#3f6f8c', '#d49a35', '#56793f'][i % 4]; x.fillStyle = 'rgba(30,15,5,.4)'; x.beginPath(); x.arc(px + 4 * k, py + 6 * k, r, 0, 7); x.fill(); x.fillStyle = pc; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(px - 3 * k, py - 3 * k, r * .32, 0, 7); x.fill();
  });
  if (notes.length > MAX) { const [cx, cy] = slot(n - 1); x.fillStyle = b.kind === 'slate' || b.air ? '#ece6d8' : '#3f2a18'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${38 * k}px ${SERIF}`; x.fillText(`+ ${notes.length - MAX + 1} další`, cx, cy); }
  b.tex.needsUpdate = true;
}

/* ───────────── 10. POHYB A KOLIZE ───────────── */
const EYE = 1.65, RADIUS = .27;
const me = { x: 0, z: 0, y: 0, f: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, seat: null, zoom: 0, zoomed: false, rotY: o => { const v = o.getWorldPosition(new THREE.Vector3()); return atan2(camera.position.x - v.x, camera.position.z - v.z); } }; // f = výška chodidel
const inFloor = (f, p, m = .1) => f.disc ? (d => d >= f.r0 - m && d <= f.r1 + m)(hypot(p.x - f.cx, p.z - f.cz)) : p.x >= f.x0 - m && p.x <= f.x1 + m && p.z >= f.z0 - m && p.z <= f.z1 + m;
const floorY = (f, p) => f.y2 === undefined || f.y2 === f.y ? f.y : lerp(f.y, f.y2, clamp((p.x - f.x0) / (f.x1 - f.x0), 0, 1));
/** Nejvyšší podlaha, na kterou se dá z výšky f vystoupit (patra i schody). */
function groundY(x, z, f = terrainY(x, z) + .6) {
  let g = terrainY(x, z);
  for (const h of Object.values(houses)) { if (!h.floors.length || abs(x - h.x) > h.R || abs(z - h.z) > h.R) continue; const p = toLocal(h, x, z); for (const q of h.floors) if (inFloor(q, p, q.y2 !== q.y ? 0 : .1)) { const y = h.y + floorY(q, p); if (y <= f + .56) g = max(g, y); } }
  return g;
}
const hitsBody = (o, h, f) => h.y + o.y0 < f + 1.5 && h.y + o.y1 > f + .32;
/** Vytlačí kruh o poloměru r ze všech překážek ve výšce těla. */
function resolve(p, r = RADIUS, f = me.f) {
  for (let it = 0; it < 3; it++) {
    if (f < terrainY(p.x, p.z) + 2) for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), m = r + c.r; if (d < m) { const k = d > 1e-5 ? m / d : 0; p.x = c.x + (k ? dx * k : m); p.z = c.z + dz * k; } }
    for (const h of Object.values(houses)) {
      if (abs(p.x - h.x) > h.R || abs(p.z - h.z) > h.R) continue; const q = toLocal(h, p.x, p.z); let hit = false;
      for (const b of h.boxes) {
        if (q.x < b.x0 - r || q.x > b.x1 + r || q.z < b.z0 - r || q.z > b.z1 + r || !hitsBody(b, h, f)) continue;
        const cx = clamp(q.x, b.x0, b.x1), cz = clamp(q.z, b.z0, b.z1), dx = q.x - cx, dz = q.z - cz, d = hypot(dx, dz); if (d >= r) continue; hit = true;
        if (d > 1e-5) { q.x = cx + dx / d * r; q.z = cz + dz / d * r; }
        else { const e = [q.x - b.x0, b.x1 - q.x, q.z - b.z0, b.z1 - q.z], m = min(...e), i = e.indexOf(m); if (i === 0) q.x = b.x0 - r; else if (i === 1) q.x = b.x1 + r; else if (i === 2) q.z = b.z0 - r; else q.z = b.z1 + r; }
      }
      for (const c of h.circs) { const dx = q.x - c.x, dz = q.z - c.z, d = hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-5 && hitsBody(c, h, f)) { q.x = c.x + dx * m / d; q.z = c.z + dz * m / d; hit = true; } }
      if (hit) { const w = toWorld(h, q.x, q.z); p.x = w.x; p.z = w.z; }
    }
  }
  const R = hypot(p.x, p.z); if (R > WORLD_R) { p.x *= WORLD_R / R; p.z *= WORLD_R / R; }
  return p;
}
/** Je úsečka mezi body volná ve výšce chodidel f? tallOnly = jen překážky, přes které není vidět. */
function clear(ax, az, bx, bz, grow, tallOnly, f = me.f) {
  const dx = bx - ax, dz = bz - az, LL = dx * dx + dz * dz || 1, dist = (x, z) => { const t = clamp(((x - ax) * dx + (z - az) * dz) / LL, 0, 1); return hypot(ax + dx * t - x, az + dz * t - z); };
  for (const h of Object.values(houses)) {
    if (h.R < 1e3 && dist(h.x, h.z) > h.R) continue; const a = toLocal(h, ax, az), b = toLocal(h, bx, bz);
    for (const o of h.boxes) {
      if ((tallOnly && !o.tall) || !hitsBody(o, h, f)) continue; let t0 = 0, t1 = 1, ok = true;
      for (const [p, q, l, u] of [[a.x, b.x, o.x0 - grow, o.x1 + grow], [a.z, b.z, o.z0 - grow, o.z1 + grow]]) { const d = q - p; if (abs(d) < 1e-9) { if (p < l || p > u) { ok = false; break; } continue; } const m = (l - p) / d, n = (u - p) / d; t0 = max(t0, min(m, n)); t1 = min(t1, max(m, n)); if (t0 > t1) { ok = false; break; } }
      if (ok) return false;
    }
    for (const c of h.circs) { if ((tallOnly && !c.tall) || !hitsBody(c, h, f)) continue; const w = toWorld(h, c.x, c.z); if (dist(w.x, w.z) < c.r + grow) return false; }
  }
  if (!tallOnly && f < terrainY(ax, az) + 2) for (const c of colliders) if (dist(c.x, c.z) < c.r + grow) return false;
  return true;
}
/** Zakrývá výhled mezi dvěma body strop nebo podlaha? */
function slabBetween(a, b) { for (const h of Object.values(houses)) { const p = toLocal(h, a.x, a.z), q = toLocal(h, b.x, b.z); for (const f of h.floors) { if (f.y2 !== undefined && f.y2 !== f.y) continue; const t = (h.y + f.y - .08 - a.y) / (b.y - a.y); if (t > 0 && t < 1 && inFloor(f, { x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t) }, 0)) return true; } } return false; }
const angDiff = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
const yawTo = (dx, dz) => atan2(-dx, -dz);
function place(x, z, yaw, pitch = 0, f) { const g = groundY(x, z, f); Object.assign(me, { x, z, yaw, pitch, vx: 0, vz: 0, f: g, y: g + EYE, seat: null }); syncUI(); }
/* Sezení, ležení a dalekohled */
function sit(b) { const s = b.seat; if (!s) return; if (tour.on) stopTour(); const back = me.seat ? me.seat.back : { x: me.x, z: me.z, f: me.f }; me.seat = { ...s, b, back, t: 0 }; me.vx = me.vz = 0; me.tyaw = s.yaw; me.tpitch = s.pitch; keys.clear(); syncUI(); }
function stand() { const s = me.seat; if (!s) return; me.seat = null; me.x = s.back.x; me.z = s.back.z; me.f = s.back.f; resolve(me); keys.clear(); syncUI(); }
function toggle(b) { const i = data.off.indexOf(b.id); i < 0 ? data.off.push(b.id) : data.off.splice(i, 1); save(); lampState(); }
const actText = b => b.act === 'fire' ? (data.off.includes(b.id) ? 'Zapálit oheň' : 'Uhasit oheň') : data.off.includes(b.id) ? 'Rozsvítit' : 'Zhasnout';
function teleport(fn) { $('fade').classList.add('on'); setTimeout(() => { fn(); $('fade').classList.remove('on'); }, 300); }
function goHouse(k) { stopTour(); teleport(() => { const p = door(k), b = B[k]; place(p.x, p.z, yawTo(b.x - p.x, b.z - p.z)); resolve(me); }); }
function goSpot(id) { stopTour(); teleport(() => { const b = boards[id], p = viewSpot(b); place(p.x, p.z, yawTo(b.pos.x - p.x, b.pos.z - p.z), 0, p.f); }); }

const keys = new Set(), joy = { x: 0, y: 0 };
function walk(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')) - joy.y, s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')) + joy.x;
  const l = hypot(f, s); if (me.seat) { if (l > .35) stand(); return; } if (l > 1) { f /= l; s /= l; }
  const v = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.5 : 3.6, tx = (-sin(me.yaw) * f + cos(me.yaw) * s) * v, tz = (-cos(me.yaw) * f - sin(me.yaw) * s) * v, k = 1 - exp(-9 * dt);
  me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
  if (abs(me.vx) + abs(me.vz) > .003) { const p = resolve({ x: me.x + me.vx * dt, z: me.z + me.vz * dt }); if (terrainY(p.x, p.z) > WATER + .25) { guide.walk += hypot(p.x - me.x, p.z - me.z); me.x = p.x; me.z = p.z; } else me.vx = me.vz = 0; }
  me.f = groundY(me.x, me.z, me.f);
}
function look(dx, dy) { const k = .0023 * data.settings.sens * (me.zoomed ? .3 : 1); guide.look += abs(dx) * k; me.tyaw = me.tpitch = null; if (tour.on) { tour.oy = clamp(tour.oy - dx * k, -1.6, 1.6); tour.op = clamp(tour.op - dy * k, -1, 1); return; } me.yaw -= dx * k; me.pitch = clamp(me.pitch - dy * k, -1.45, 1.45); }

/* ───────────── 11. PRŮLET PO BODECH ───────────── */
// Navigační graf: uzly v domech, dveře a body na cestách. Díky němu trasa vede dveřmi, ne skrz zdi.
const nav = {}, link = (a, b) => { const d = hypot(nav[a].x - nav[b].x, nav[a].z - nav[b].z); nav[a].to[b] = d; nav[b].to[a] = d; };
const addNode = (id, p) => { nav[id] = { x: p.x, z: p.z, f: p.f, to: {} }; };
addNode('cross', CROSS);
CROSS.f = terrainY(CROSS.x, CROSS.z); nav.cross.f = CROSS.f;
for (const k in B) {
  const h = houses[k]; for (const n in h.nodes) { const q = h.nodes[n], p = toWorld(h, q[0], q[1]); addNode(`${k}.${n}`, { ...p, f: n === 'out' ? terrainY(p.x, p.z) : h.y + q[2] }); } for (const [a, b] of h.links) link(`${k}.${a}`, `${k}.${b}`);
  let prev = 'cross'; const c = PATHS[k], n = 60, end = nav[`${k}.out`];
  for (let i = 8; i < n; i += 8) { const p = c.getPointAt(i / n); if (hypot(p.x - end.x, p.z - end.z) < 4) break; const id = `${k}.p${i}`; addNode(id, { x: p.x, z: p.z, f: terrainY(p.x, p.z) }); link(prev, id); prev = id; }
  link(prev, `${k}.out`);
}
addNode('vyhlidka', { x: -29, z: .5, f: terrainY(-29, .5) }); addNode('v1', { x: -15, z: 1.2, f: terrainY(-15, 1.2) }); link('cross', 'v1'); link('v1', 'vyhlidka');
/** Místo, odkud je celá nástěnka v záběru (podle poměru stran displeje). */
function viewSpot(b) {
  if (b.air) return { x: b.v.x, z: b.v.z, f: b.f };
  const v = tan(camera.fov * PI / 360), hz = v * camera.aspect, d = b.kind === 'table' ? 1.02 : clamp(max(b.w * .57 / hz, b.h * .88 / v), 1.5, b.vd);
  return { x: b.pos.x + b.n.x * d, z: b.pos.z + b.n.z * d, f: b.f };
}
/** Nejbližší uzly dostupné přímo; když žádný není, zkusí obejít překážku přes bod v okolí. */
function access(p) {
  const low1 = q => q.f < terrainY(q.x, q.z) + 1.5, out = [], near = Object.keys(nav).filter(n => low1(p) ? low1(nav[n]) : abs(nav[n].f - p.f) < .7).map(n => [n, hypot(nav[n].x - p.x, nav[n].z - p.z)]).sort((a, b) => a[1] - b[1]).slice(0, 14);
  for (const grow of [.24, .1]) { for (const [n, d] of near) if (clear(p.x, p.z, nav[n].x, nav[n].z, grow, false, p.f)) out.push({ n, d, via: [] }); if (out.length) return out; 
    for (const R of [.6, 1.1, 1.8, 2.6]) for (let i = 0; i < 16; i++) { const v = { x: p.x + sin(i * PI / 8) * R, z: p.z + cos(i * PI / 8) * R, f: p.f }; if (!clear(p.x, p.z, v.x, v.z, grow, false, p.f)) continue; for (const [n, d] of near) if (d < 9 && clear(v.x, v.z, nav[n].x, nav[n].z, grow, false, p.f)) { out.push({ n, d: R + hypot(nav[n].x - v.x, nav[n].z - v.z), via: [v] }); break; } } if (out.length) return out; }
  return out;
}
function route(from, b) { // Dijkstra od cíle ke všem uzlům, pak nejlepší nástup z aktuálního místa
  const spot = viewSpot(b); from = { x: from.x, z: from.z, f: from.f ?? groundY(from.x, from.z) };
  if (abs(from.f - spot.f) < .6 && hypot(from.x - spot.x, from.z - spot.z) < 7 && clear(from.x, from.z, spot.x, spot.z, .16, false, spot.f)) return [from, spot];
  const ends = access(spot), dist = {}, next = {}, end = {}, open = new Set(); for (const e of ends.slice(0, 6)) if (e.d < (dist[e.n] ?? 1e9)) { dist[e.n] = e.d; end[e.n] = e.via; open.add(e.n); }
  while (open.size) { let u = null; for (const o of open) if (u === null || dist[o] < dist[u]) u = o; open.delete(u); for (const v in nav[u].to) { const d = dist[u] + nav[u].to[v]; if (d < (dist[v] ?? 1e9)) { dist[v] = d; next[v] = u; open.add(v); } } }
  let best = null, bd = 1e9; for (const s of access(from)) { const d = s.d + (dist[s.n] ?? 1e9); if (d < bd) { bd = d; best = s; } } if (!best) return null;
  const pts = [from, ...best.via]; let n = best.n; for (; next[n]; n = next[n]) pts.push(nav[n]); pts.push(nav[n], ...[...(end[n] || [])].reverse(), spot); return pts;
}
/** Vyřadí body těsně u sebe a dlouhé úseky zahustí, aby se křivka mezi body nevybočila do překážky. */
function smoothPoints(raw) {
  const pts = [raw[0]], far = (a, b) => hypot(a.x - b.x, a.z - b.z), end = raw.at(-1);
  const push = p => { const a = pts.at(-1), L = far(a, p); if (L > 1.7) for (const d of L > 6 ? [1.2, L - 1.2] : [.6, L - .6]) pts.push({ x: lerp(a.x, p.x, d / L), z: lerp(a.z, p.z, d / L) }); pts.push(p); };
  for (const p of raw.slice(1, -1)) if (far(p, pts.at(-1)) > .5) push(p);
  if (pts.length > 1 && far(end, pts.at(-1)) < .5) pts.pop();
  push(end); return pts;
}
const tour = { on: false, i: 0, phase: 'move', playing: true, s: 0, v: 0, len: 0, curve: null, wait: 0, oy: 0, op: 0, by: 0, bp: 0 };
const tourBoard = () => boards[data.route[tour.i]];
function startTour(i = 0) {
  if (!data.route.length) { openMenu(); toast('Trasa je prázdná. Přidej do ní aspoň jednu nástěnku.'); return; }
  stand(); closePanels(); document.exitPointerLock?.(); Object.assign(tour, { on: true, playing: true, oy: 0, op: 0, by: me.yaw, bp: me.pitch, v: 0 }); keys.clear(); goStop(i); syncUI();
}
function stopTour() { if (!tour.on) return; tour.on = false; me.vx = me.vz = 0; resolve(me); syncUI(); }
function goStop(i) {
  tour.i = clamp(i, 0, data.route.length - 1); tour.playing = true; tour.phase = 'move'; tour.s = 0; tour.v = 0; tour.by = me.yaw; tour.bp = me.pitch; tour.oy = tour.op = 0;
  const b = tourBoard(), raw = route({ x: me.x, z: me.z, f: me.f }, b);
  if (!raw) { teleport(() => { const p = viewSpot(b); place(p.x, p.z, yawTo(b.pos.x - p.x, b.pos.z - p.z), 0, p.f); tour.by = me.yaw; }); tour.curve = null; tour.len = 0; syncUI(); return; }
  const pts = smoothPoints(raw), e = pts.at(-1);
  tour.curve = curve2(pts); tour.curve.arcLengthDivisions = pts.length * 40; tour.len = hypot(e.x - me.x, e.z - me.z) < .06 && pts.length === 2 ? 0 : tour.curve.getLength(); syncUI();
}
function tourToggle() {
  if (tour.phase === 'stop') { if (tour.i >= data.route.length - 1) { if (!tour.playing || !data.settings.pause || tour.end) return goStop(0); } else if (!tour.playing || !data.settings.pause || tour.end) return goStop(tour.i + 1); }
  tour.playing = !tour.playing; syncUI();
}
function tourStep(dt) {
  const b = tourBoard(); if (!b) return stopTour();
  if (tour.phase === 'move') {
    const left = tour.len - tour.s, vmax = 3.6 * data.settings.speed, acc = 1.5 * max(1, data.settings.speed);
    const target = tour.playing ? min(vmax, Math.sqrt(2 * acc * .55 * max(left, 0)) + .03) : 0; // brzdná dráha = plynulé zastavení
    tour.v = target > tour.v ? min(target, tour.v + acc * dt) : max(target, tour.v - acc * 2.2 * dt); tour.s = min(tour.len, tour.s + tour.v * dt);
    let dir = null;
    if (tour.curve && tour.len > 0) {
      const p = tour.curve.getPointAt(tour.s / tour.len); me.x = p.x; me.z = p.z; me.f = groundY(p.x, p.z, me.f); const a = tour.curve.getPointAt(min(1, (tour.s + 2.6) / tour.len)); dir = [a.x - p.x, a.z - p.z];
    }
    const toB = [b.pos.x - me.x, b.pos.z - me.z], w = smooth(5.5, 1.2, tour.len - tour.s), yb = yawTo(...toB), yd = dir && hypot(...dir) > .3 ? yawTo(...dir) : yb;
    if (tour.playing || tour.v > .02) { const ty = yd + angDiff(yd, yb) * w, k = 1 - exp(-(2.1 + data.settings.speed * .7) * dt); tour.by += angDiff(tour.by, ty) * k; tour.bp += (lerp(-.03, atan2(b.pos.y - me.y, hypot(...toB)), w) - tour.bp) * k; }
    const fade = exp(-dt * 1.1 * (tour.v > .3 ? 1 : 0)); tour.oy *= fade; tour.op *= fade;
    if (tour.len - tour.s < .02 && tour.playing) { tour.phase = 'stop'; tour.wait = data.settings.pause; tour.end = false; syncUI(); }
  } else {
    const k = 1 - exp(-3.2 * dt); tour.by += angDiff(tour.by, yawTo(b.pos.x - me.x, b.pos.z - me.z)) * k; tour.bp += (atan2(b.pos.y - me.y, hypot(b.pos.x - me.x, b.pos.z - me.z)) - tour.bp) * k;
    if (tour.playing && data.settings.pause && !panelOpen() && !tour.end) { tour.wait -= dt; if (tour.wait <= 0) { if (tour.i < data.route.length - 1) goStop(tour.i + 1); else { tour.end = true; syncUI(); } } }
  }
  me.yaw = tour.by + tour.oy; me.pitch = clamp(tour.bp + tour.op, -1.45, 1.45);
}

/* ───────────── 12. PANELY A MENU ───────────── */
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svgBtn = (d, label, fn, off) => { const b = el('button', { className: 'ico', type: 'button', disabled: !!off, onclick: fn }); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = `<svg viewBox="0 0 24 24"><path class="ln" d="${d}"/></svg>`; return b; };
let toastT; function toast(msg, action, fn) { const t = $('toast'); t.replaceChildren(el('span', { textContent: msg })); if (action) t.append(el('button', { textContent: action, onclick: () => { t.hidden = true; fn(); } })); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, action ? 7000 : 4000); }
function ask(msg, ok) { return new Promise(res => { const d = $('ask'); d.querySelector('p').textContent = msg; const [y, n] = d.querySelectorAll('button'); y.textContent = ok; const done = v => { d.onclose = null; d.close(); res(v); }; y.onclick = () => done(true); n.onclick = () => done(false); d.onclose = () => res(false); d.showModal(); }); }
let cur = null, editing = null, color = COLORS[0], relock = false;
const panelOpen = () => !$('panel').hidden || !$('menu').hidden;
function openBoard(b) {
  if (!$('menu').hidden) $('menu').hidden = true; if (cur) saveDraft();
  relock = document.pointerLockElement === renderer.domElement; document.exitPointerLock?.(); keys.clear(); joyReset();
  if (cur && cur !== b) tidy(cur.id); cur = b; editing = null; $('pForm').hidden = true; $('pAdd').hidden = false; $('panel').hidden = false; $('panel').querySelector('.body').scrollTop = 0; renderPanel(); syncUI();
}
function openMenu() { if (cur) { saveDraft(); tidy(cur.id); cur = null; $('panel').hidden = true; } relock = false; document.exitPointerLock?.(); keys.clear(); joyReset(); $('menu').hidden = false; guide.menu = true; renderMenu(); syncUI(); }
function closePanels(user) { document.activeElement?.blur?.(); if (cur) { saveDraft(); tidy(cur.id); } cur = null; $('panel').hidden = $('menu').hidden = true; syncUI(); if (user && relock && !tour.on) lock(); relock = false; }
/** Vlastní místo bez lístečků nemá smysl, po zavření panelu zmizí. */
function tidy(id) { if (!id.startsWith('c_') || data.boards[id]?.notes.length) return; if (data.route.includes(id)) routeRemove(id); delete data.boards[id]; dropSpot(id); save(); }
/** Založí místo ve vzduchu tam, kam se uživatel dívá. */
function rememberHere() {
  if (!started) return; if (tour.on) stopTour(); if (aimed) { openBoard(aimed); openForm(); return; }
  ray.setFromCamera(v2.set(0, 0), camera); const old = ray.far; ray.far = 4; const solids = Object.values(houses).flatMap(h => h.solidMeshes || []), hit = ray.intersectObjects([...solids, terrain], false)[0]; ray.far = old;
  const d = hit ? max(.7, min(hit.distance - .3, 2.2)) : 2.2, p = ray.ray.at(d, new THREE.Vector3()), fl = me.seat ? me.seat.back.f : me.f; p.y = clamp(p.y, fl + .75, fl + 2.1);
  const from = me.seat ? me.seat.back : { x: me.x, z: me.z, f: me.f }, h = Object.values(houses).find(h => h.key !== 'venku' && hypot(h.x - p.x, h.z - p.z) < h.R && h.floors.some(f => inFloor(f, toLocal(h, p.x, p.z)))), id = 'c_' + uid(), q = v => round(v * 100) / 100;
  if (Object.keys(data.boards).filter(k => k.startsWith('c_')).length >= 500) return toast('Vlastních míst už je 500, víc jich svět neunese.');
  const cnt = Object.keys(data.boards).filter(k => k.startsWith('c_')).length + 1; data.boards[id] = { name: `Moje místo ${cnt}`, notes: [], region: h ? h.key : 'venku', at: [p.x, p.y, p.z].map(q), from: [from.x, from.z, from.f].map(q) }; const b = customSpot(id); openBoard(b); openForm();
}
function changed(...ids) { save(); for (const id of ids) drawBoard(boards[id]); }
function renderPanel() {
  const d = data.boards[cur.id]; $('pHouse').textContent = regionName(cur.region); const A = $('pActs'), b = cur; A.replaceChildren(); if (b.seat) A.append(el('button', { className: 'btn', textContent: b.verb, onclick: () => { closePanels(true); sit(b); } })); if (b.act) A.append(el('button', { className: 'btn', textContent: actText(b), onclick: e => { toggle(b); e.target.textContent = actText(b); } })); A.hidden = !A.children.length; $('pName').value = d.name;
  const i = data.route.indexOf(cur.id), R = $('pRoute'); R.replaceChildren();
  if (i < 0) R.append(el('button', { className: 'btn', textContent: 'Přidat do trasy průletu', onclick: () => { data.route.push(cur.id); save(); renderPanel(); syncUI(); } }));
  else { const s = el('select', { onchange: () => { routeMove(cur.id, +s.value); renderPanel(); } }, ...data.route.map((_, n) => el('option', { value: n, textContent: `${n + 1}. zastávka`, selected: n === i }))); s.setAttribute('aria-label', 'Pořadí v trase průletu'); R.append(s, el('button', { className: 'btn', textContent: 'Odebrat z trasy', onclick: () => { routeRemove(cur.id); renderPanel(); } })); }
  const L = $('pNotes'); L.replaceChildren(); if (!d.notes.length) L.append(el('p', { className: 'empty', textContent: 'Zatím tu nic není. Přidej první lísteček.' }));
  for (const n of d.notes) { const c = el('div', { className: 'note' }); c.style.background = n.color; if (n.title) c.append(el('b', { textContent: n.title })); if (n.text) c.append(el('p', { textContent: n.text })); c.append(el('div', {}, el('button', { textContent: 'Upravit', onclick: () => openForm(n) }), el('button', { textContent: 'Smazat', onclick: () => removeNote(n) }))); L.append(c); }
}
function routeMove(id, to) { const r = data.route, stop = tour.on && r[tour.i]; r.splice(r.indexOf(id), 1); r.splice(to, 0, id); if (stop) tour.i = r.indexOf(stop); save(); syncUI(); }
function routeRemove(id) { const i = data.route.indexOf(id), active = tour.on && i === tour.i; data.route.splice(i, 1); save(); if (tour.on) { if (!data.route.length) stopTour(); else if (active) goStop(min(i, data.route.length - 1)); else if (i < tour.i) tour.i--; } syncUI(); }
function removeNote(n) { const b = cur, whole = data.boards[b.id], L = whole.notes, i = L.indexOf(n); if (editing === n) hideForm(); L.splice(i, 1); changed(b.id); renderPanel(); toast('Lísteček je smazaný.', 'Vrátit zpět', () => { if (!data.boards[b.id]) { data.boards[b.id] = whole; customSpot(b.id); } const now = data.boards[b.id].notes; now.splice(min(i, now.length), 0, n); changed(b.id); if (cur?.id === b.id) renderPanel(); }); }
function openForm(n) { if (!$('pForm').hidden) saveDraft(); editing = n || null; $('fTitle').value = n?.title || ''; $('fText').value = n?.text || ''; setColor(n?.color || COLORS[data.boards[cur.id].notes.length % COLORS.length]); $('pForm').hidden = false; $('pAdd').hidden = true; $('panel').querySelector('.body').scrollTop = 0; $('fTitle').focus(); }
function hideForm() { $('pForm').hidden = true; $('pAdd').hidden = false; editing = null; }
function setColor(c) { color = c; [...$('fColors').children].forEach((b, i) => b.setAttribute('aria-checked', COLORS[i] === c)); }
/** Uloží rozepsaný lísteček; volá se i při zavření panelu, aby se text neztratil. */
function saveDraft() {
  if ($('pForm').hidden || !cur) return false; const title = $('fTitle').value.trim(), text = $('fText').value.trim(), n = editing; hideForm(); if (!title && !text) return false;
  if (n) Object.assign(n, { title, text, color }); else data.boards[cur.id].notes.push({ id: uid(), title, text, color }); changed(cur.id); guide.noted = true; return true;
}
COLORS.forEach((c, i) => { const b = el('button', { type: 'button', onclick: () => setColor(c) }); b.style.backgroundColor = c; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', COLOR_NAMES[i]); $('fColors').append(b); });
$('pAdd').onclick = () => openForm(); $('fCancel').onclick = hideForm; $('pClose').onclick = $('mClose').onclick = () => closePanels(true);
$('pForm').onsubmit = e => { e.preventDefault(); if (!$('fTitle').value.trim() && !$('fText').value.trim()) { $('fTitle').focus(); toast('Napiš nadpis nebo text lístečku.'); return; } saveDraft(); renderPanel(); };
$('pName').onchange = () => { data.boards[cur.id].name = $('pName').value.trim() || BOARDS[cur.id]?.[1] || 'Moje místo'; $('pName').value = data.boards[cur.id].name; changed(cur.id); syncUI(); };
$('pName').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

const pauseText = p => p ? `Pauza ${p} s` : 'Čekat na mě', opts = (s, list, txt, v) => s.replaceChildren(...list.map(o => el('option', { value: o, textContent: txt(o), selected: o === v })));
const speedText = v => `${String(v).replace('.', ',')}×`;
for (const id of ['tSpeed', 'mSpeed']) $(id).onchange = e => { data.settings.speed = +e.target.value; save(); syncUI(); };
for (const id of ['tPause', 'mPause']) $(id).onchange = e => { data.settings.pause = +e.target.value; tour.wait = data.settings.pause; save(); syncUI(); };
function renderMenu() {
  $('mTime').replaceChildren(...Object.keys(TIMES).map(k => { const b = el('button', { textContent: TIMES[k], onclick: () => { if (data.settings.time === k) return; data.settings.time = k; save(); renderMenu(); teleport(() => setTime(k)); } }); b.setAttribute('aria-pressed', data.settings.time === k); return b; }));
  $('mTeleport').replaceChildren(...Object.keys(HOUSES).map(k => el('button', { className: 'btn', textContent: data.houses[k], onclick: () => { closePanels(); goHouse(k); } })), el('button', { className: 'btn', textContent: 'Rozcestí', onclick: () => { closePanels(); stopTour(); teleport(spawn); } }));
  const r = data.route; $('mRoute').replaceChildren(...r.map((id, i) => el('li', {}, el('span', { textContent: i + 1 }), el('div', {}, data.boards[id].name, el('small', { textContent: regionName(boards[id].region) })),
    svgBtn('M6 15l6-6 6 6', 'Posunout výš', () => { routeMove(id, i - 1); renderMenu(); }, i === 0), svgBtn('M6 9l6 6 6-6', 'Posunout níž', () => { routeMove(id, i + 1); renderMenu(); }, i === r.length - 1), svgBtn('M7 7l10 10M17 7L7 17', 'Odebrat z trasy', () => { routeRemove(id); renderMenu(); }))));
  const rest = Object.keys(data.boards).filter(id => !r.includes(id)), noted = Object.keys(data.boards).filter(id => data.boards[id].notes.length);
  $('mPlaces').replaceChildren(...noted.map(id => el('button', { className: 'btn', onclick: () => { closePanels(); goSpot(id); } }, data.boards[id].name, el('small', { textContent: `${regionName(boards[id].region)} · lístečků: ${data.boards[id].notes.length}` })))); $('mMarks').checked = data.settings.marks; $('mAdd').hidden = !rest.length;
  $('mAdd').replaceChildren(el('option', { value: '', textContent: 'Přidat nástěnku do trasy…' }), ...[...Object.keys(HOUSES), 'venku'].map(h => { const g = el('optgroup', { label: regionName(h) }, ...rest.filter(id => boards[id].region === h).map(id => el('option', { value: id, textContent: data.boards[id].name }))); return g; }).filter(g => g.children.length)); $('mStart').disabled = !r.length;
  $('mNames').replaceChildren(...Object.keys(HOUSES).map(k => { const i = el('input', { value: data.houses[k], maxLength: 40, onchange: () => { data.houses[k] = i.value.trim() || HOUSES[k]; save(); names(); renderMenu(); } }); i.setAttribute('aria-label', `Název domu (${HOUSES[k]})`); return i; }));
  $('mSens').value = data.settings.sens; $('mSound').value = data.settings.sound; $('mMusic').value = data.settings.music; $('mQuality').value = data.settings.quality; $('mFull').hidden = !document.documentElement.requestFullscreen;
}
$('mAdd').onchange = e => { if (e.target.value) { data.route.push(e.target.value); save(); renderMenu(); syncUI(); } };
for (const [id, k] of [['mSound', 'sound'], ['mMusic', 'music']]) $(id).oninput = e => { data.settings[k] = +e.target.value; sound.volumes(data.settings.sound, data.settings.music); save(); };
$('mSens').oninput = e => { data.settings.sens = +e.target.value; save(); };
$('mQuality').onchange = e => { data.settings.quality = e.target.value; save(); toast('Nová kvalita se projeví po novém načtení.', 'Načíst teď', () => location.reload()); };
$('mFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Celou obrazovku tu prohlížeč nepovolil.'));
$('mMarks').onchange = e => { data.settings.marks = e.target.checked; save(); };
$('mStart').onclick = () => startTour(); $('btnTour').onclick = () => startTour(); $('btnMenu').onclick = openMenu;
let installEvt; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('mInstall').hidden = false; }); $('mInstall').onclick = () => { installEvt?.prompt(); $('mInstall').hidden = true; };
$('mExport').onclick = async () => {
  const name = `pametovy-svet-${new Date().toISOString().slice(0, 10)}.json`, file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
  if (isTouch && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Záloha paměťového světa' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a', { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Záloha je uložená mezi staženými soubory.');
};
$('mImport').onclick = () => $('mFile').click();
$('mFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; let d = null; try { d = sanitize(JSON.parse(await f.text())); } catch { /* není JSON */ }
  if (!d) return toast('Tenhle soubor není záloha paměťového světa.'); const n = Object.values(d.boards).reduce((s, b) => s + b.notes.length, 0);
  if (!await ask(`Nahradit všechna data v tomto zařízení zálohou? Počet lístečků v záloze: ${n}.`, 'Nahradit zálohou')) return;
  stopTour(); stand(); d.settings.guide = true; data = d; save(); sound.volumes(data.settings.sound, data.settings.music); setTime(data.settings.time); names(); for (const id of Object.keys(boards)) if (id.startsWith('c_')) dropSpot(id); for (const id in data.boards) if (id.startsWith('c_')) customSpot(id); lampState(); Object.values(boards).forEach(drawBoard); renderMenu(); syncUI(); toast('Záloha je načtená.');
};
function names() { for (const k in signs) for (const s of signs[k]) s.userData.set(data.houses[k]); lastPlace = null; }
$('tPlay').onclick = tourToggle; $('tPrev').onclick = () => goStop(tour.i - 1); $('tNext').onclick = () => goStop(tour.i + 1); $('tExit').onclick = stopTour;
let started = false;
/** Tlačítka vpravo dole podle toho, na co se uživatel dívá nebo na čem sedí. */
function acts() {
  const k = (t, key) => isTouch ? t : `${t}  (${key})`, L = []; if (me.seat) L.push([me.seat.zoom ? k('Odejít od dalekohledu', 'E') : k('Vstát', 'E'), stand]);
  else if (aimed) { const b = aimed; if (b.seat) L.push([k(b.verb, 'E'), () => sit(b)]); if (b.act) L.push([b.seat ? actText(b) : k(actText(b), 'E'), () => { toggle(b); acts(); }]); L.push([k(b.air ? 'Poznámky' : 'Otevřít nástěnku', b.seat || b.act ? 'klik' : 'E'), () => openBoard(b)]); }
  if (!aimed || me.seat) L.push([k('Zapamatovat tady', 'N'), rememberHere]); const sig = L.map(l => l[0]).join('|') + (aimed?.id || ''); if (acts.sig === sig) return; acts.sig = sig;
  $('acts').replaceChildren(...L.map(([t, fn], i) => el('button', { className: 'btn glass' + (i ? '' : ' first'), textContent: t, onclick: fn })));
}
/* ───── Průvodce prvním spuštěním ───── */
const guide = { on: false, i: 0, look: 0, walk: 0, noted: false, menu: false };
const STEPS = [
  ['Rozhlédni se', () => isTouch ? 'Táhni prstem kdekoliv po obrazovce mimo joystick.' : 'Klikni do krajiny a hýbej myší. Klávesou Esc myš zase uvolníš.', () => guide.look > .9],
  ['Projdi se', () => isTouch ? 'Kolečkem vlevo dole jdeš. Vydej se po cestě k jednomu z domů.' : 'Choď klávesami WASD nebo šipkami, se Shiftem rychleji.', () => guide.walk > 4],
  ['Něco si tu nech', () => `Zastav se kdekoliv a ${isTouch ? 'klepni na' : 'stiskni N nebo'} „Zapamatovat tady“. Lísteček zůstane viset ve vzduchu přesně na tom místě.`, () => guide.noted],
  ['Používej nábytek', () => `Svítící tečky označují místa v domech: křesla, stoly, krb, postel. ${isTouch ? 'Klepni na ně' : 'Klikni na ně'} a můžeš si sednout nebo tam nechat poznámku.`, () => !!me.seat],
  ['Opakuj si trasou', () => 'V Menu se rychle přeneseš k domům a seřadíš místa do trasy. Tlačítko Průlet tě po nich provede v pořadí.', () => guide.menu || tour.on],
];
function showGuide() { const s = STEPS[guide.i]; $('gNum').textContent = `${guide.i + 1} z ${STEPS.length}`; $('gTitle').textContent = s[0]; $('gText').textContent = s[1](); $('gNext').textContent = guide.i === STEPS.length - 1 ? 'Hotovo' : 'Další'; if (!isTouch) $('gNext').textContent += '  (Enter)'; }
function startGuide() { Object.assign(guide, { on: true, i: 0, look: 0, walk: 0, noted: false, menu: false }); showGuide(); syncUI(); }
function endGuide() { guide.on = false; data.settings.guide = true; save(); syncUI(); }
function nextStep() { if (++guide.i >= STEPS.length) return endGuide(); if (guide.i === 1) guide.walk = 0; guide.menu = false; showGuide(); }
$('gNext').onclick = nextStep; $('gSkip').onclick = endGuide; $('hClose').onclick = () => $('howto').close(); for (const id of ['mHelp', 'introHelp']) $(id).onclick = () => { $('howto').showModal(); $('howto').scrollTop = 0; };
$('hTour').onclick = () => { $('howto').close(); if (!started) enter(); closePanels(); startGuide(); };
function syncUI() {
  const p = panelOpen(), t = tour.on; $('top').hidden = !started || !$('menu').hidden || !$('panel').hidden; $('btnTour').hidden = t; $('tour').hidden = !t || p; $('joy').hidden = !started || !isTouch || t || p; $('crosshair').hidden = !started || t || p; $('acts').hidden = !started || t || p; $('guide').hidden = !guide.on || p || !started; if (p || t) $('aim').hidden = true; acts();
  opts($('tSpeed'), SPEEDS, speedText, data.settings.speed); opts($('mSpeed'), SPEEDS, speedText, data.settings.speed); opts($('tPause'), PAUSES, pauseText, data.settings.pause); opts($('mPause'), PAUSES, pauseText, data.settings.pause);
  if (!t) return; const n = data.route.length, last = tour.i === n - 1, stop = tour.phase === 'stop', b = tourBoard(); if (!b) return; $('tourName').textContent = data.boards[b.id].name; $('tPrev').disabled = tour.i === 0; $('tNext').disabled = last;
  $('tourState').textContent = `${tour.i + 1} z ${n}` + (stop && last && (tour.end || !data.settings.pause) ? ', konec trasy' : stop && !data.settings.pause ? ', pokračuj, až budeš chtít' : !tour.playing ? ', pozastaveno' : '');
  const running = tour.playing && !(stop && (!data.settings.pause || tour.end)); $('tPlayIcon').setAttribute('d', running ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M7 4v16l13-8z'); $('tPlay').setAttribute('aria-label', running ? 'Pozastavit' : 'Přehrát');
}

/* ───────────── 13. VSTUP: MYŠ, KLÁVESNICE, DOTYK ───────────── */
const cv = renderer.domElement, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); ray.far = 11;
function boardAt(nx, ny) {
  ray.setFromCamera(v2.set(nx, ny), camera); const c = camera.position, seen = p => clear(c.x, c.z, p.x, p.z, 0, true, me.f) && !slabBetween(c, p);
  for (const h of ray.intersectObjects(boardMeshes.filter(m => m.visible), false)) { const b = h.object.userData.board, n = b.n || { x: 0, z: 0 }; if (b.air && data.boards[b.id].notes.length === 0) continue; if (seen({ x: h.point.x + n.x * .06, y: h.point.y, z: h.point.z + n.z * .06 })) return b; }
  for (const h of ray.intersectObjects(hits, false)) { const b = h.object.userData.board; if (h.distance > 5 || b === me.seat?.b) continue; const k = h.point.clone().lerp(c, min(.9, .1 / h.distance)); if (seen(k)) return b; }
  return null;
}
function lock() { try { const r = cv.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* zůstává rozhlížení tažením */ } }
const isLocked = () => document.pointerLockElement === cv, ptr = new Map(); let joyId = null;
function joyReset() { joyId = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; }
function joyMove(e) { const r = $('joy').getBoundingClientRect(), R = r.width / 2 - 14; let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; const l = hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } const dead = l < 7; joy.x = dead ? 0 : x / R; joy.y = dead ? 0 : y / R; $('joy').firstElementChild.style.transform = `translate(${x}px,${y}px)`; }
$('joy').addEventListener('pointerdown', e => { e.preventDefault(); joyId = e.pointerId; $('joy').setPointerCapture(joyId); joyMove(e); });
$('joy').addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('joy').addEventListener(t, e => { if (e.pointerId === joyId) joyReset(); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !isTouch) { isTouch = true; syncUI(); } }, true);
cv.addEventListener('pointerdown', e => { if (isLocked()) { if (aimed) openBoard(aimed); return; } if (e.button) return; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }); document.activeElement?.blur?.(); });
cv.addEventListener('pointermove', e => { if (isLocked()) return; const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.moved += abs(dx) + abs(dy); p.x = e.clientX; p.y = e.clientY; const k = e.pointerType === 'touch' ? 2 : 1.6; look(dx * k, dy * k); });
cv.addEventListener('pointerup', e => {
  const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (!p || p.moved > 9 || performance.now() - p.t > 500) return;
  const b = me.zoomed ? null : boardAt(e.clientX / viewW * 2 - 1, 1 - e.clientY / viewH * 2); if (b) { if (b !== cur) openBoard(b); } else if (panelOpen()) closePanels(); else if (e.pointerType === 'mouse' && !tour.on) lock();
});
cv.addEventListener('pointercancel', e => ptr.delete(e.pointerId));
document.addEventListener('mousemove', e => { if (isLocked() && abs(e.movementX) < 400 && abs(e.movementY) < 400) look(e.movementX, e.movementY); });
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ''), MOVE = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
addEventListener('keydown', e => {
  if (!started || $('ask').open) return; if (e.code === 'Escape' && panelOpen()) { closePanels(); return; } if (guide.on && e.code === 'Enter' && !typing() && !panelOpen()) return nextStep(); if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) return $('menu').hidden ? openMenu() : closePanels();
  if (panelOpen()) return;
  if (e.code === 'Space') { if (tour.on) { e.preventDefault(); if (!e.repeat) tourToggle(); } return; }
  if (MOVE.test(e.code)) { e.preventDefault(); if (tour.on) stopTour(); keys.add(e.code); } else if (e.code.startsWith('Shift')) keys.add(e.code); else if (e.repeat || tour.on) return; else if (e.code === 'KeyN') { e.preventDefault(); rememberHere(); } else if (e.code === 'KeyE') { if (me.seat) stand(); else if (aimed?.seat) sit(aimed); else if (aimed?.act) { toggle(aimed); acts(); } else if (aimed) openBoard(aimed); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' && tour.on && !panelOpen() && !typing()) e.preventDefault(); }); // tlačítko s fokusem by mezerník stisklo podruhé
addEventListener('blur', () => { keys.clear(); joyReset(); });
document.addEventListener('contextmenu', e => { if (!typing()) e.preventDefault(); }); for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false }); // žádný zoom na iOS

/* ───────────── 14. SPUŠTĚNÍ A SMYČKA ───────────── */
// iOS v režimu „na ploše“ hlásí výšku okna kratší o stavový řádek, takže by dole zůstal prázdný pruh. Výšku proto bereme z displeje.
let viewW = innerWidth, viewH = innerHeight, baseFov = 68;
function measure() {
  viewW = document.documentElement.clientWidth || innerWidth; viewH = innerHeight;
  if (navigator.standalone) { const a = min(screen.width, screen.height), b = max(screen.width, screen.height), full = innerWidth > innerHeight ? a : b, wide = innerWidth > innerHeight ? b : a; if (abs(wide - innerWidth) < 2 && full > viewH && full - viewH < 110) viewH = full; }
  document.documentElement.style.setProperty('--app-h', viewH + 'px');
}
function resize() { measure(); camera.aspect = viewW / viewH; baseFov = clamp(2 * Math.atan(tan(.43) / camera.aspect) * 180 / PI, 66, 92); camera.fov = baseFov; camera.updateProjectionMatrix(); renderer.setPixelRatio(pixelRatio); renderer.setSize(viewW, viewH, false); }
addEventListener('orientationchange', () => setTimeout(resize, 350)); addEventListener('pageshow', () => resize());
addEventListener('resize', resize);
function spawn() { place(CROSS.x + 4.2, CROSS.z + 1.6, yawTo(-24, -13), .02); }
let aimed = null, lastPlace = null, frame = 0, slow = 0, last = 0, acc = 0, cnt = 0;
function hud() {
  if (tour.on || panelOpen() || me.zoomed) aimed = null; else aimed = boardAt(0, 0);
  for (const b of Object.values(boards)) if (!b.air) b.mat.emissiveIntensity = b === aimed ? .42 : .26;
  $('crosshair').classList.toggle('on', !!aimed); $('aim').hidden = !aimed || (aimed.air && !!data.boards[aimed.id].notes.length); acts(); if (guide.on && !panelOpen() && STEPS[guide.i][2]()) { guide.t ||= setTimeout(() => { guide.t = 0; if (guide.on) nextStep(); }, 900); } if (aimed) $('aim').textContent = data.boards[aimed.id].name;
  let k = ''; for (const h of Object.values(houses)) { const p = toLocal(h, me.x, me.z); if (h.key !== 'venku' && h.floors.some(f => inFloor(f, p, 0))) k = h.key; } motes.dust.visible = !!k;
  if (k !== lastPlace) { lastPlace = k; $('place').hidden = !k || !started; $('place').textContent = k ? data.houses[k] : ''; }
}
/* Zvuk (sound.js): co je v okolí slyšet */
const sound = window.createSound(); let walked = 0;
/** Je hráč pod střechou mezi zdmi? Terasy, balkon a vrchol věže se počítají jako venku. */
function indoors() {
  const f = h => me.f - h.y, g = houses.geo, o = houses.obyvak, k = houses.knihovna; let p = toLocal(g, me.x, me.z); if ((p.x > -4 && p.x < 5.1 && abs(p.z) < 3.5) || (p.x > 5 && p.x < 9.4 && abs(p.z) < 2.2 && f(g) < 5.5)) return true;
  p = toLocal(o, me.x, me.z); if (abs(p.x) < 4.25 && p.z > -5 && p.z < 3.75) return true; p = toLocal(k, me.x, me.z); return (p.x > -4.2 && p.x < 10 && abs(p.z) < 2.7) || hypot(p.x + 8.1, p.z) < 5;
}
function hear() {
  const inside = indoors(); let fire = 0; for (const l of lamps) if (l.fire && l.on) fire = max(fire, 1 - hypot(l.pos.x - me.x, (l.pos.y - me.y) * 1.8, l.pos.z - me.z) / 7.5);
  sound.update({ time: data.settings.time, inside, high: clamp((me.f - 6) / 12, 0, 1), fire: fire * fire });
  if (guide.walk < walked) walked = guide.walk; if (guide.walk - walked > 1.05) { walked = guide.walk; if (!me.seat && !tour.on) sound.step(inside || footprint(me.x, me.z, 0) ? 'drevo' : pathDist(me.x, me.z) < 1.1 ? 'sterk' : 'trava'); }
}
document.addEventListener('visibilitychange', () => document.hidden ? sound.sleep() : sound.wake());
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (started && sound.context?.state !== 'running') sound.wake(); }, { passive: true }); // iOS po přerušení zvuk pustí až po dotyku
function tick(now) {
  requestAnimationFrame(tick); const real = (now - last) / 1000 || 0, dt = min(real, .05); last = now; U.uTime.value = now / 1000 % 3600;
  if (tour.on) tourStep(dt); else if (started && !panelOpen()) walk(dt); else me.vx = me.vz = 0;
  let ex = me.x, ez = me.z, ey = me.f + EYE, roll = 0; const S = me.seat;
  if (S) { const k = 1 - exp(-3.6 * dt), r = S.rock ? sin(now * .0017) * S.rock : 0; S.t += dt; me.x += (S.x - me.x) * k; me.z += (S.z - me.z) * k; ex = me.x - sin(S.yaw) * r * 3; ez = me.z - cos(S.yaw) * r * 3; ey = S.y - abs(r) * .3; roll = r * .5; if (me.tyaw != null) { me.yaw += angDiff(me.yaw, me.tyaw) * k; me.pitch += (me.tpitch - me.pitch) * k; if (S.t > 2) me.tyaw = null; } }
  me.y += (ey - me.y) * (1 - exp(-(S ? 4 : 10) * dt)); camera.position.set(ex, me.y, ez); camera.rotation.set(me.pitch + roll, me.yaw, 0);
  const wantFov = S?.zoom && S.t > .5 ? S.zoom : baseFov; me.zoomed = !!S?.zoom; if (abs(camera.fov - wantFov) > .05) { camera.fov += (wantFov - camera.fov) * (1 - exp(-4 * dt)); camera.updateProjectionMatrix(); }
  lampPool(dt, now); life(dt, now); floatSpots(now); skyMesh.position.copy(camera.position);
  if (frame++ % 6 === 0) { camera.updateMatrixWorld(); hud(); if (started) hear(); }
  renderer.render(scene, camera);
  // Když zařízení nestíhá, sníží se rozlišení vykreslování
  if (real < .5) { acc += real; if (++cnt === 60) { slow = acc / 60 > 1 / 34 ? slow + 1 : 0; if (slow >= 2 && pixelRatio > .8) { pixelRatio = max(.75, pixelRatio - .25); slow = 0; resize(); } acc = cnt = 0; } }
}
cv.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; });
Object.values(boards).forEach(drawBoard); names(); setTime(data.settings.time); resize(); spawn(); save();
$('enter').disabled = false; $('enter').textContent = 'Vstoupit';
const enter = () => { if (started) return; started = true; sound.volumes(data.settings.sound, data.settings.music); sound.start(); $('intro').classList.add('off'); setTimeout(() => { $('intro').hidden = true; }, 700); $('enter').blur(); syncUI(); if (!data.settings.guide) startGuide(); };
$('enter').onclick = () => { enter(); if (!isTouch && !guide.on) lock(); };
requestAnimationFrame(tick);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.pametovySvet = { sound, indoors, terrainY, resolve, sit, stand, viewSpot, groundY, rememberHere, me, boards, nav, tour, houses, place, goStop, startTour, route, clear, curve2, smoothPoints, renderer, setTime, get data() { return data; } }; // pro ladění v konzoli
})();

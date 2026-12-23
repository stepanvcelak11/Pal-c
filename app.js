/* Můj paměťový svět
   Obsah: 1 data · 2 načtení Three.js · 3 textury a materiály · 4 terén · 5 stavebnice domů
          6 domy · 7 příroda · 8 obloha a denní doba · 9 nástěnky · 10 pohyb a kolize
          11 průlet · 12 panely a menu · 13 vstup · 14 smyčka */
(async () => {
'use strict';
const $ = id => document.getElementById(id);

/* ───────────── 1. DATA ───────────── */
const KEY = 'mujPametovySvet.v1';
const COLORS = ['#f7e3a1', '#f5c9a6', '#efb9b4', '#c9d8ae', '#b5d3de', '#d3c4e3'];
const COLOR_NAMES = ['žlutá', 'broskvová', 'růžová', 'zelená', 'modrá', 'fialová'];
const HOUSES = { geo: 'Geodézie a prostor', obyvak: 'Klidná pracovna', knihovna: 'Knihovna' };
const BOARDS = { // výchozí názvy; umístění je v části 6
  g1: ['geo', 'Základy oboru'], g2: ['geo', 'Výpočty'], g3: ['geo', 'Malá tabule'], g4: ['geo', 'Terasa do údolí'],
  o1: ['obyvak', 'Plány a výlety'], o2: ['obyvak', 'Nad pracovním stolem'], o3: ['obyvak', 'U krbu'], o4: ['obyvak', 'Veranda'],
  k1: ['knihovna', 'Konec chodby'], k2: ['knihovna', 'Mezi regály'], k3: ['knihovna', 'Stůl s kartami'], k4: ['knihovna', 'Čtenářský kout'],
};
const TIMES = { rano: 'Ráno', zapad: 'Západ slunce', vecer: 'Večer' };
const SPEEDS = [0.5, 0.75, 1, 1.5, 2, 3];
const PAUSES = [0, 2, 3, 5, 8, 15, 30]; // 0 = čekat na uživatele
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function defaults() {
  const n = (title, text, c) => ({ id: uid(), title, text, color: COLORS[c] });
  const d = { version: 1, houses: { ...HOUSES }, boards: {}, route: ['g1', 'g4', 'o1', 'o3', 'k2', 'k3'],
    settings: { time: 'zapad', speed: 1, pause: 3, sens: 1, quality: 'auto' } };
  for (const id in BOARDS) d.boards[id] = { name: BOARDS[id][1], notes: [] };
  d.boards.g1.notes.push(n('Úhlové míry', 'Plný kruh = 400 gon = 360°\n1 gon = 0,9°', 0), n('Směrník', 'tan σ = Δy / Δx\n(pozor na kvadrant)', 4));
  d.boards.g4.notes.push(n('Nivelace', 'Převýšení h = z − p\n(čtení vzad − čtení vpřed)', 3));
  d.boards.o1.notes.push(n('Víkendový výlet', 'Rozhledna, termoska, mapa.\nVyrazit před osmou.', 1), n('Kniha na zimu', 'Číst každý večer aspoň deset stran.', 5));
  d.boards.o3.notes.push(n('Nápad u krbu', 'Vyzkoušet nový recept na chleba.', 2));
  d.boards.k2.notes.push(n('serendipity', 'šťastná náhoda, nečekaný objev', 4), n('der Ausblick', 'výhled, vyhlídka', 0));
  d.boards.k3.notes.push(n('Paměťový palác', 'Každé místo nese jednu myšlenku. Projdi místa v pořadí a vybavíš si je.', 3));
  return d;
}
// Data ze zálohy i z localStorage vždy projdou kontrolou, takže poškozený soubor aplikaci nerozbije.
function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !raw.boards || typeof raw.boards !== 'object') return null;
  const d = defaults(), s = (v, max, alt) => typeof v === 'string' && v.trim() ? v.slice(0, max) : alt;
  for (const h in HOUSES) d.houses[h] = s(raw.houses?.[h], 40, HOUSES[h]);
  for (const id in BOARDS) {
    const b = raw.boards[id] || {};
    d.boards[id] = { name: s(b.name, 40, BOARDS[id][1]), notes: (Array.isArray(b.notes) ? b.notes : []).filter(x => x && typeof x === 'object').map(x => ({
      id: uid(), title: s(x.title, 80, ''), text: s(x.text, 600, ''), color: COLORS.includes(x.color) ? x.color : COLORS[0] })) };
  }
  d.route = [...new Set(Array.isArray(raw.route) ? raw.route : [])].filter(id => Object.hasOwn(BOARDS, id));
  const r = raw.settings || {}, q = d.settings;
  if (Object.hasOwn(TIMES, r.time)) q.time = r.time;
  if (SPEEDS.includes(r.speed)) q.speed = r.speed;
  if (PAUSES.includes(r.pause)) q.pause = r.pause;
  if (r.sens >= 0.4 && r.sens <= 2) q.sens = +r.sens;
  if (['auto', 'low', 'high'].includes(r.quality)) q.quality = r.quality;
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
const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 1600);
camera.rotation.order = 'YXZ';

/* ───────────── 3. TEXTURY A MATERIÁLY ───────────── */
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const { sin, cos, tan, abs, min, max, hypot, floor, PI, atan2, exp, round } = Math;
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
const corkCanvas = canvas(512, 512, (x, w, h) => {
  x.fillStyle = '#b98a58'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = rr(.62, 1.22), r = rr(.8, 3.6); x.fillStyle = `rgba(${190 * v | 0},${140 * v | 0},${88 * v | 0},.55)`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, r, r * rr(.5, 1), rnd() * 3, 0, 7); x.fill(); }
});

// Společné uniformy: mlha se na obzoru barví podle směru ke slunci stejně jako obloha, takže kopce plynule splývají s nebem.
const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-1, .2, 0) }, uWarm: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3() }, uMist: { value: .6 } };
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
const M = {
  planks: lam({ map: TEX.planks, vertexColors: true }), grain: lam({ map: TEX.grain, vertexColors: true }),
  plaster: lam({ map: TEX.plaster, vertexColors: true }), stone: lam({ map: TEX.stone, vertexColors: true }),
  shingle: lam({ map: TEX.shingle, vertexColors: true }), fabric: lam({ map: TEX.fabric, vertexColors: true }),
  flat: lam({ vertexColors: true }),
  glass: hook(new THREE.MeshBasicMaterial({ color: 0xbfd4dd, transparent: true, opacity: .1, depthWrite: false })),
  glow: hook(new THREE.MeshBasicMaterial({ vertexColors: true })), // stínidla lamp, jas řídí denní doba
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
    Object.assign(s.uniforms, { tG: { value: TEX.ground }, tP: { value: TEX.gravel }, tM: { value: maskTex } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = 'varying vec3 vW;uniform sampler2D tG,tP,tM;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float g1=texture2D(tG,vW.xz*.37).r, g2=texture2D(tG,vW.xz*.061+.3).r, g3=texture2D(tG,vW.zx*.013).r;
      vec3 gravel=texture2D(tP,vW.xz*.42).rgb;
      float mk=texture2D(tM,vW.xz/${MASK_W}.+.5).r;
      mk=smoothstep(.3,.72,mk+(g2-.55)*.5+(g1-.55)*.35);
      diffuseColor.rgb*=.35+g1*.75+(g2-.5)*.7+(g3-.5)*.5;
      diffuseColor.rgb=mix(diffuseColor.rgb,gravel*(.62+g2*.5),mk);`);
  }));
  m.receiveShadow = true; scene.add(m); return m;
})();

/* ───────────── 5. STAVEBNICE DOMŮ ───────────── */
const colliders = [];            // stromy a kameny: {x, z, r}
class House {
  constructor(key) {
    Object.assign(this, B[key]); this.key = key; this.y = this.h + .3; // podlaha 30 cm nad terénem
    this.parts = {}; this.boxes = []; this.floors = []; this.nodes = {}; this.links = []; this.boards = [];
    this.group = new THREE.Group(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.rot; scene.add(this.group);
    this.m = new THREE.Matrix4();
  }
  /** Díly uvnitř fn se kreslí v soustavě posunuté na (x,y,z) a natočené o ry. */
  at(x, y, z, ry, fn) { const old = this.m; this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(); this.m = old; }
  add(mat, color, g) {
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(this.m);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (this.parts[mat] ||= []).push(g);
  }
  /** Kvádr; y je spodní hrana. UV v metrech, u hranolů běží léta dřeva podél delší strany. */
  box(mat, color, x, y, z, w, h, d, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    const s = mat === 'fabric' ? 3 : mat === 'stone' || mat === 'shingle' ? .62 : mat === 'plaster' ? .5 : 1, ou = mat === 'grain' ? rnd() : 0, ov = mat === 'grain' ? rnd() : 0;
    for (let i = 0; i < 24; i++) {
      const [a, b] = dims[i >> 2]; let u = uv.getX(i) * a, v = uv.getY(i) * b;
      if (o.swap || (mat === 'grain' && b > a)) [u, v] = [v, u];
      uv.setXY(i, u * s + ou, v * s + ov);
    }
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y + h / 2, z); this.add(mat, color, g);
  }
  cyl(mat, color, x, y, z, r1, r2, h, o = {}) { const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || 12, 1, !!o.open); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); g.translate(x, y + h / 2, z); this.add(mat, color, g); }
  ball(mat, color, x, y, z, r, sy = 1) { const g = new THREE.SphereGeometry(r, 12, 8); g.scale(1, sy, 1); g.translate(x, y, z); this.add(mat, color, g); }
  /** Překážka (obdélník půdorysu); tall = zakrývá výhled na nástěnku. */
  solid(x0, x1, z0, z1, tall = false) {
    const p = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(this.m)), X = p.map(v => v.x), Z = p.map(v => v.z);
    this.boxes.push({ x0: min(...X), x1: max(...X), z0: min(...Z), z1: max(...Z), tall });
  }
  floor(x0, x1, z0, z1, y = 0) { this.floors.push({ x0, x1, z0, z1, y }); }
  /** Zeď podél osy x nebo z s otvory [{a,b,y0,y1,glass}]; out = strana venku (+1/−1). */
  wall(dir, at, from, to, h, out, outer, inner, holes = [], y = 0) {
    const t = .24, X = dir === 'x';
    if (X) { from -= t / 2; to += t / 2; } else { from += t / 2; to -= t / 2; }
    const bx = (mat, c, a, b, y0, y1, off, th, o) => { if (b - a < .005 || y1 - y0 < .005) return; X ? this.box(mat, c, (a + b) / 2, y0, at + off, b - a, y1 - y0, th, o) : this.box(mat, c, at + off, y0, (a + b) / 2, th, y1 - y0, b - a, o); };
    const piece = (a, b, y0, y1) => { bx(...outer, a, b, y0, y1, out * t / 4, t / 2); bx(...inner, a, b, y0, y1, -out * t / 4, t / 2); };
    const col = (a, b) => { if (b - a > .01) X ? this.solid(a, b, at - t / 2, at + t / 2, true) : this.solid(at - t / 2, at + t / 2, a, b, true); };
    let p = from, cs = from; const trim = '#8a6242';
    for (const o of [...holes].sort((m, n) => m.a - n.a)) {
      piece(p, o.a, y, y + h); piece(o.a, o.b, y, o.y0); piece(o.a, o.b, o.y1, y + h);
      const f = t + .07, c = o.trim || trim;
      bx('grain', c, o.a - .05, o.a + .04, max(o.y0 - .05, 0), o.y1 + .05, 0, f); bx('grain', c, o.b - .04, o.b + .05, max(o.y0 - .05, 0), o.y1 + .05, 0, f);
      bx('grain', c, o.a - .05, o.b + .05, o.y1 - .04, o.y1 + .06, 0, f + .02);
      if (o.y0 > .02) bx('grain', c, o.a - .1, o.b + .1, o.y0 - .06, o.y0 + .03, 0, f + .12);
      if (o.y0 < .1 && !o.glass) { col(cs, o.a); cs = o.b; }
      if (o.glass) {
        const n = max(1, round((o.b - o.a) / .95));
        for (let i = 1; i < n; i++) { const u = lerp(o.a, o.b, i / n); bx('grain', c, u - .025, u + .025, o.y0, o.y1, 0, .07); }
        if (o.y1 - o.y0 > 1.7) bx('grain', c, o.a, o.b, lerp(o.y0, o.y1, .7) - .025, lerp(o.y0, o.y1, .7) + .025, 0, .07);
        bx('glass', '#fff', o.a, o.b, o.y0, o.y1, 0, .012);
      }
      p = o.b;
    }
    piece(p, to, y, y + h); col(cs, to);
  }
  /** Sedlová střecha s hřebenem podél x, nebo (turn) podél z; včetně štítů. */
  gable(x0, x1, z0, z1, ye, yr, over, color, inner, gables, turn = false) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lx = (turn ? z1 - z0 : x1 - x0), lz = (turn ? x1 - x0 : z1 - z0);
    this.at(cx, 0, cz, turn ? PI / 2 : 0, () => {
      const a = atan2(yr - ye, lz / 2), L = (lz / 2 + over) / cos(a);
      for (const s of [1, -1]) for (const [mat, c, th, off, sw] of [['shingle', color, .1, .13, 0], ['planks', inner, .06, .05, 0]]) {
        const dy = -sin(a) * L / 2 + cos(a) * off, dz = s * (cos(a) * L / 2 + sin(a) * off);
        this.box(mat, c, 0, yr + dy - th / 2, dz, lx + over * 1.6, th, L, { rx: s * a, swap: sw });
      }
      this.box('grain', '#6d4a31', 0, yr - .1, 0, lx + over * 1.6, .16, .14);
      for (const gx of gables) { // štíty na zadaných x (relativně ke středu)
        const s = new THREE.Shape([new THREE.Vector2(-lz / 2 - .12, ye - .02), new THREE.Vector2(lz / 2 + .12, ye - .02), new THREE.Vector2(0, yr + .04)]);
        const g = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(gx.at - .11, 0, 0); this.add(gx.mat, gx.color, g);
      }
      for (let i = 0, n = round(lx / 1.8); i <= n; i++) this.box('grain', '#7a5437', lerp(-lx / 2 + .25, lx / 2 - .25, i / n), ye - .1, 0, .13, .18, lz);
    });
  }
  /** Měkké ztmavení v koutech podlahy místo drahého výpočtu okluze. */
  contact(x0, x1, z0, z1, y = .012) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), House.ao); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); this.group.add(m);
  }
  rail(x0, z0, x1, z1) {
    const L = hypot(x1 - x0, z1 - z0), n = max(1, round(L / 1.6)), X = abs(x1 - x0) > abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i <= n; i++) this.box('grain', '#8a6242', lerp(x0, x1, i / n), 0, lerp(z0, z1, i / n), .09, .98, .09);
    this.box('grain', '#9a7050', cx, .98, cz, X ? L + .14 : .14, .05, X ? .14 : L + .14);
    for (const y of [.32, .64]) this.box('grain', '#8a6242', cx, y, cz, X ? L : .035, .05, X ? .035 : L);
    this.solid(min(x0, x1) - .06, max(x0, x1) + .06, min(z0, z1) - .06, max(z0, z1) + .06);
  }
  deck(x0, x1, z0, z1, color = '#a77f58') { // terasa na sloupcích
    this.box('planks', color, (x0 + x1) / 2, -.1, (z0 + z1) / 2, x1 - x0, .1, z1 - z0); this.floor(x0, x1, z0, z1);
    this.box('grain', '#5f4531', (x0 + x1) / 2, -.34, (z0 + z1) / 2, x1 - x0 - .1, .24, z1 - z0 - .1);
    for (const x of [x0 + .2, x1 - .2]) for (const z of [z0 + .2, z1 - .2]) this.box('stone', '#a39a8c', x, -2.6, z, .34, 2.3, .34);
  }
  base(x0, x1, z0, z1, floorMat, floorColor) {
    this.box('stone', '#a89e90', (x0 + x1) / 2, -1.6, (z0 + z1) / 2, x1 - x0 + .36, 1.56, z1 - z0 + .36);
    this.box(floorMat, floorColor, (x0 + x1) / 2, -.1, (z0 + z1) / 2, x1 - x0 + .2, .1, z1 - z0 + .2); this.floor(x0, x1, z0, z1); this.contact(x0, x1, z0, z1);
  }
  step(x, z, w, d) { this.box('stone', '#b3a999', x, -.6, z, w, .45, d); this.floor(x - w / 2, x + w / 2, z - d / 2, z + d / 2, -.15); }
  board(id, x, y, z, ry, w, h, link, o = {}) { this.boards.push({ id, house: this, x, y, z, ry, w, h, link, kind: 'cork', vd: 2.6, ...o }); }
  node(id, x, z, ...to) { this.nodes[id] = [x, z]; for (const t of to) this.links.push([id, t]); }
  lamp(x, y, z, color, power, dist) { const l = new THREE.PointLight(color, 0, dist, 1.7); l.position.set(x, y, z); l.userData.power = power; this.group.add(l); lamps.push(l); return l; }
  finish() {
    for (const mat in this.parts) {
      const list = this.parts[mat], n = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
      for (const [k, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new Float32Array(n * sz); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, sz)); }
      const me = new THREE.Mesh(out, M[mat]); me.castShadow = mat !== 'glass' && mat !== 'glow'; me.receiveShadow = mat !== 'glass'; if (mat === 'glass') me.renderOrder = 2; this.group.add(me); list.forEach(g => g.dispose());
    }
    this.parts = {};
  }
}
const lamps = [];
House.ao = hook(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: texture(canvas(256, 256, (x, w) => {
  const im = x.createImageData(w, w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const d = min(i, j, w - 1 - i, w - 1 - j) / w; im.data[(j * w + i) * 4 + 3] = 150 * exp(-d * 17); } x.putImageData(im, 0, 0);
}), false) }));

// Nábytek (stojí v počátku, čelem k +z)
const F = {
  table(h, w, d, c = '#96683f', H = .74) { h.box('grain', c, 0, H - .05, 0, w, .05, d); for (const x of [-1, 1]) for (const z of [-1, 1]) h.box('grain', c, x * (w / 2 - .07), 0, z * (d / 2 - .07), .07, H - .05, .07); h.box('grain', c, 0, H - .14, 0, w - .16, .09, d - .16); h.solid(-w / 2, w / 2, -d / 2, d / 2); },
  chair(h, c = '#8a5f3c', s = '#7d8a78') { for (const x of [-.2, .2]) { h.box('grain', c, x, 0, .2, .045, .44, .045); h.box('grain', c, x, 0, -.2, .045, .92, .045); } h.box('grain', c, 0, .42, 0, .46, .04, .46); h.box('fabric', s, 0, .46, 0, .42, .05, .42); h.box('grain', c, 0, .62, -.2, .4, .1, .03); h.box('grain', c, 0, .8, -.2, .4, .1, .03); h.solid(-.24, .24, -.24, .24); },
  sofa(h, w, c) { h.box('fabric', c, 0, .14, 0, w, .26, .9); h.box('fabric', c, 0, .4, -.36, w, .46, .2, { rx: -.12 }); for (const s of [-1, 1]) { h.box('fabric', c, s * (w / 2 - .1), .14, 0, .2, .5, .92); for (const z of [-.36, .36]) h.box('grain', '#5d4029', s * (w / 2 - .12), 0, z, .06, .14, .06); }
    const n = max(1, round((w - .4) / .75)), cw = (w - .42) / n; for (let i = 0; i < n; i++) h.box('fabric', c, -w / 2 + .21 + cw * (i + .5), .4, .06, cw - .02, .14, .74); h.solid(-w / 2, w / 2, -.5, .46); },
  pillow(h, c, x, y, z, ry, rx = -.35) { h.box('fabric', c, x, y, z, .44, .42, .14, { rx, ry }); },
  shelf(h, w, H, rows, fill = .85) {
    const c = '#8d6240', d = .32; h.box('grain', '#6f4c31', 0, 0, -d / 2 + .015, w, H, .03);
    for (const s of [-1, 1]) h.box('grain', c, s * (w / 2 - .02), 0, 0, .04, H, d);
    for (let r = 0; r <= rows; r++) h.box('grain', c, 0, r === rows ? H - .04 : .06 + r * (H - .1) / rows, 0, w - .06, .035, d - .01);
    const pal = ['#7b3f34', '#3f5a5e', '#a98a55', '#5d6b48', '#c9b99a', '#4a4159', '#8f5b3c', '#2f4152', '#b56d4d', '#d8cdb8'], sh = (H - .1) / rows;
    for (let r = 0; r < rows; r++) for (let x = -w / 2 + .06; x < w / 2 - .12;) {
      const bw = rr(.025, .06), bh = min(sh - .08, rr(.19, .29));
      if (rnd() > fill) { x += rr(.1, .35); continue; }
      h.box('flat', pal[floor(rnd() * pal.length)], x + bw / 2, .095 + r * sh, .01 + rr(-.02, .02), bw - .003, bh, .2); x += bw;
    }
    h.solid(-w / 2, w / 2, -d / 2, d / 2, H > 1.5);
  },
  rug(h, w, d, c, c2) { h.box('fabric', c, 0, 0, 0, w, .018, d); h.box('fabric', c2, 0, .001, 0, w - .24, .02, d - .24); h.box('fabric', c, 0, .002, 0, w - .4, .022, d - .4); },
  floorLamp(h) { h.cyl('flat', '#40352c', 0, 0, 0, .15, .17, .03, { seg: 16 }); h.cyl('flat', '#40352c', 0, .03, 0, .014, .014, 1.45); h.cyl('glow', '#ffdca6', 0, 1.42, 0, .14, .23, .3, { seg: 18 }); h.solid(-.14, .14, -.14, .14); },
  pendant(h, y, top) { h.cyl('flat', '#3a3029', 0, y + .24, 0, .008, .008, top - y - .24, { seg: 6 }); h.cyl('flat', '#4d5a50', 0, y + .06, 0, .05, .24, .2, { seg: 18 }); h.ball('glow', '#ffe2b0', 0, y + .06, 0, .085); },
  plant(h, s = 1) { h.cyl('flat', '#a9694a', 0, 0, 0, .17 * s, .12 * s, .28 * s, { seg: 14 }); for (let i = 0; i < 16; i++) { const g = new THREE.ConeGeometry(.045 * s, rr(.4, .8) * s, 4); g.scale(1, 1, .3); g.translate(0, .3 * s, 0); g.rotateX(rr(.1, .85)); g.rotateY(i * 2.4); g.translate(0, .24 * s, 0); h.add('flat', ['#50703f', '#64854a', '#41603a'][i % 3], g); } },
  books(h, n) { let y = 0; for (let i = 0; i < n; i++) { const t = rr(.025, .045); h.box('flat', ['#7b3f34', '#3f5a5e', '#c9b99a', '#5d6b48'][i % 4], 0, y, 0, rr(.2, .26), t, rr(.15, .18), { ry: rr(-.4, .4) }); y += t; } },
  mug(h, c = '#d8cdb8') { h.cyl('flat', c, 0, 0, 0, .04, .035, .09); },
};

/* ───────────── 6. DOMY ───────────── */
const houses = {};
// Dům 1: dřevěný pavilon na kopci, terasa ve tvaru L s výhledem do údolí
{
  const h = houses.geo = new House('geo'), out = ['planks', '#a9784e'], inn = ['planks', '#d3b18a'], W = 2.7;
  h.base(-4, 5, -3.5, 3.5, 'planks', '#b58a5f');
  h.wall('x', -3.5, -4, 5, W, -1, out, inn);
  h.wall('x', 3.5, -4, 5, W, 1, out, inn, [{ a: 1.5, b: 2.9, y0: 0, y1: 2.15 }, { a: -3.1, b: .6, y0: .85, y1: 2.2, glass: 1 }]);
  h.wall('z', 5, -3.5, 3.5, W, 1, out, inn, [{ a: 1.3, b: 2.7, y0: .95, y1: 2.1, glass: 1 }]);
  h.wall('z', -4, -3.5, 3.5, W, -1, out, inn, [{ a: -.3, b: 2.3, y0: 0, y1: 2.25 }]);
  h.gable(-7.4, 5, -3.5, 3.5, W, 4.5, .75, '#6e6258', '#c79f75', [{ at: -2.8, mat: 'planks', color: '#a9784e' }, { at: 6.2, mat: 'planks', color: '#a9784e' }]);
  for (const x of [-4, 5]) for (const z of [-3.5, 3.5]) h.box('grain', '#7a5437', x, 0, z, .3, W, .3);
  // terasa
  h.deck(-9.2, -4.1, -4.4, 6.6); h.deck(-4.1, 5.2, 3.6, 6.6);
  for (const z of [-3.4, 3.4]) { h.box('grain', '#7a5437', -7.3, 0, z, .18, W, .18); h.solid(-7.4, -7.2, z - .1, z + .1, true); }
  h.box('grain', '#7a5437', -7.3, W - .14, 0, .16, .18, 7);
  h.rail(-9.1, -4.3, -9.1, 6.5); h.rail(-9.1, -4.3, -4.2, -4.3); h.rail(-9.1, 6.5, 1.1, 6.5); h.rail(3.3, 6.5, 5.1, 6.5); h.rail(5.1, 3.7, 5.1, 6.5);
  h.step(2.2, 6.95, 2.4, .8);
  // stůl s malým modelem totální stanice
  h.at(4.25, 0, -2.3, -PI / 2, () => {
    F.table(h, 1.7, .95);
    h.at(-.35, .74, 0, .5, () => {
      for (let i = 0; i < 3; i++) h.at(0, 0, 0, i * 2.094, () => h.box('grain', '#c99a55', 0, -.02, .1, .022, .34, .016, { rx: -.5 }));
      h.cyl('flat', '#3c3f42', 0, .29, 0, .055, .055, .015); h.cyl('flat', '#5a5f63', 0, .305, 0, .04, .045, .02);
      for (const s of [-1, 1]) h.box('flat', '#d9b13b', s * .042, .325, 0, .018, .13, .05);
      h.box('flat', '#e8e3d6', 0, .325, 0, .066, .03, .055); h.cyl('flat', '#2e3134', 0, .345, 0, .024, .024, .11, { rx: PI / 2 }); h.box('flat', '#43484c', 0, .455, 0, .1, .012, .014);
    });
    h.at(.3, .74, .1, .2, () => { h.box('flat', '#ece3cf', 0, 0, 0, .5, .004, .36); h.box('flat', '#9db08a', 0, .001, 0, .42, .005, .28); h.box('flat', '#7fa3b0', .06, .002, 0, .05, .005, .27, { ry: .4 }); });
    h.at(.65, .74, -.28, 0, () => F.mug(h, '#6f8a8c'));
  });
  // lavice pod oknem, koberec, police
  h.box('grain', '#96683f', -1.25, .4, 3.1, 3.4, .06, .44); for (const x of [-2.7, -1.25, .2]) h.box('grain', '#7a5437', x, 0, 3.1, .07, .4, .38); h.solid(-2.95, .45, 2.85, 3.35);
  h.box('fabric', '#8a9a84', -2.1, .46, 3.1, 1.1, .06, .4); h.at(-2.5, 0, 0, 0, () => F.pillow(h, '#c08a5a', 0, .52, 3.2, .1, .25));
  h.at(.4, 0, .4, 0, () => F.rug(h, 2.6, 1.8, '#a9765a', '#d9c8a6'));
  h.at(.4, 0, 0, 0, () => F.pendant(h, 2.05, 4.4));
  // terénní detaily: výtyčka, nivelační lať, kolíky v bedýnce a dřevěná palice
  const pole = (x, z, rz, rx, H, w, a, b, n) => { const g = 1 / n; for (let i = 0; i < n; i++) { const m = new THREE.BoxGeometry(w, H * g, w * .8); m.translate(0, H * g * (i + .5), 0); m.rotateX(rx); m.rotateZ(rz); m.translate(x, 0, z); h.add('flat', i % 2 ? a : b, m); } };
  pole(-4.62, -3.15, -.16, 0, 2.2, .035, '#c4483a', '#efe8da', 8); pole(-4.6, -2.95, -.13, .03, 2.5, .07, '#e9dcc0', '#d8a860', 10);
  pole(-3.4, -3.05, .13, -.03, 2, .032, '#efe8da', '#c4483a', 8);
  h.at(-4.75, 0, 3.05, .15, () => {
    h.box('grain', '#a77f58', 0, 0, 0, .62, .03, .36); for (const s of [-1, 1]) { h.box('grain', '#b98f63', 0, .03, s * .17, .62, .2, .02); h.box('grain', '#b98f63', s * .3, .03, 0, .02, .2, .34); }
    for (let i = 0; i < 11; i++) h.box('grain', '#d9b98a', -.24 + (i % 6) * .095, .03, -.08 + floor(i / 6) * .15, .035, rr(.3, .4), .035, { rx: rr(-.1, .1), rz: rr(-.1, .1) });
    h.solid(-.36, .36, -.22, .22);
  });
  h.at(-5.45, 0, 2.95, .7, () => { h.cyl('grain', '#b98352', 0, .02, 0, .075, .075, .2, { rz: PI / 2, seg: 14 }); h.cyl('grain', '#d9b98a', 0, -.02, .24, .016, .018, .46, { rx: PI / 2 }); });
  // posezení na terase
  h.at(-8.1, 0, 3.6, PI / 2 + PI, () => { h.box('grain', '#9a7050', 0, .4, 0, 1.8, .06, .5); h.box('grain', '#9a7050', 0, .62, -.27, 1.8, .22, .05, { rx: -.15 }); for (const x of [-.75, .75]) { h.box('grain', '#7a5437', x, 0, 0, .08, .4, .46); h.box('grain', '#7a5437', x, .4, -.26, .07, .42, .05, { rx: -.15 }); } h.solid(-.9, .9, -.32, .28); });
  h.at(-8.6, 0, -3.8, 0, () => F.plant(h, 1.2)); h.solid(-8.8, -8.4, -4, -3.6);
  h.lamp(.4, 2.0, 0, '#ffbe78', 11, 11); h.lamp(-5.8, 2.3, -.6, '#ffb56b', 6, 9);
  h.ball('glow', '#ffe2b0', -4.25, 2.38, 0, .07); h.box('flat', '#3a3029', -4.18, 2.45, 0, .12, .04, .1);
  h.board('g1', -2, 1.55, -3.38, 0, 1.9, 1.25, 'hub2'); h.board('g2', 1.6, 1.55, -3.38, 0, 1.9, 1.25, 'hub');
  h.board('g3', 4.88, 1.55, .3, -PI / 2, 1.15, .85, 'hub', { kind: 'slate' }); h.board('g4', -4.12, 1.52, -1.75, -PI / 2, 1.75, 1.15, 'wOut');
  h.node('out', ...DOOR.geo); h.node('step', 2.2, 5.3, 'out'); h.node('in', 2.2, 2.4, 'step'); h.node('hub', 1.3, .4, 'in'); h.node('hub2', -1.6, .7, 'hub');
  h.node('wIn', -3, 1, 'hub2'); h.node('wOut', -5.6, .8, 'wIn'); h.node('sw', -6.2, 5, 'wOut', 'step');
}
// Dům 2: omítnutý domek s verandou, krbem a pracovním stolem
{
  const h = houses.obyvak = new House('obyvak'), W = 2.5, out = ['plaster', '#efe3cf'], inn = ['plaster', '#e6cfb0'];
  h.base(-4.25, 4.25, -3.75, 3.75, 'planks', '#94623c');
  h.wall('x', -3.75, -4.25, 4.25, W, -1, out, inn, [{ a: 1.2, b: 2.6, y0: .9, y1: 2.05, glass: 1 }]);
  h.wall('x', 3.75, -4.25, 4.25, W, 1, out, inn, [{ a: -2.2, b: -.6, y0: .9, y1: 2.05, glass: 1 }]);
  h.wall('z', -4.25, -3.75, 3.75, W, -1, out, inn, [{ a: .7, b: 1.9, y0: 0, y1: 2.1 }, { a: -2.9, b: -.7, y0: .75, y1: 2.05, glass: 1 }]);
  h.wall('z', 4.25, -3.75, 3.75, W, 1, out, inn);
  h.gable(-4.25, 4.25, -3.75, 3.75, W, 5.1, .55, '#8a4d38', '#a97a50', [{ at: -3.75, mat: 'planks', color: '#8a5f3f' }, { at: 3.75, mat: 'planks', color: '#8a5f3f' }], true);
  for (const x of [-4.25, 4.25]) for (const z of [-3.75, 3.75]) h.box('grain', '#6d4a31', x, 0, z, .28, W, .28);
  // veranda
  h.deck(-7, -4.36, -.6, 3.9, '#94714f');
  h.box('shingle', '#8a4d38', -5.75, 2.26, 1.65, 3.1, .08, 5, { rz: .1 }); h.box('planks', '#a97a50', -5.75, 2.2, 1.65, 3.05, .05, 4.9, { rz: .1 });
  for (const z of [-.45, 3.75]) { h.box('grain', '#6d4a31', -6.85, 0, z, .15, 2.15, .15); h.solid(-6.93, -6.77, z - .08, z + .08, true); }
  h.box('grain', '#6d4a31', -6.85, 2.02, 1.65, .13, .15, 4.4);
  h.step(-7.35, 1.3, .8, 1.8); h.at(-4.75, 0, -.2, 0, () => F.plant(h, 1.1)); h.solid(-4.95, -4.55, -.4, 0);
  // krb s komínem
  h.box('stone', '#b7a894', 3.72, 0, 0, .86, 1.25, 2); h.box('stone', '#b7a894', 3.86, 1.25, 0, .58, 3.1, 1.3); h.box('stone', '#a08f7c', 4.0, 4.2, 0, .7, 1.7, .9); h.box('stone', '#8a7c6c', 4, 5.9, 0, .84, .12, 1.04);
  h.box('flat', '#17110e', 3.27, .18, 0, .06, .72, 1); h.box('stone', '#8d7f70', 3.05, 0, 0, .6, .1, 1.7); h.box('grain', '#6d4a31', 3.62, 1.25, 0, 1, .09, 2.2); h.solid(2.75, 4.25, -1.05, 1.05, true);
  for (let i = 0; i < 4; i++) h.cyl('grain', '#5a3d28', 3.12, .1 + (i > 2 ? .09 : 0), -.02, .05, .05, .55, { rx: PI / 2 + (i - 1) * .12, seg: 8 });
  h.at(3.45, 1.34, -.75, 0, () => F.books(h, 3)); h.at(3.4, 1.34, .7, 0, () => { h.cyl('flat', '#77897c', 0, 0, 0, .05, .08, .24); });
  h.fire = new THREE.Group(); h.fire.position.set(3.1, .2, 0); h.group.add(h.fire);
  for (const [c, r, H, z] of [['#ff8a2b', .14, .42, 0], ['#ffb648', .1, .34, .1], ['#ff7a20', .1, .32, -.13], ['#ffe08a', .06, .22, .02]]) { const g = new THREE.ConeGeometry(r, H, 9); g.translate(0, H / 2, 0); const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, fog: false })); f.position.set(c === '#ffe08a' ? -.06 : 0, 0, z); h.fire.add(f); }
  // sedačka u okna čelem ke krbu, křeslo, lampa
  h.at(-3.55, 0, -1.8, PI / 2, () => { F.sofa(h, 2.2, '#7f8f7c'); F.pillow(h, '#d0935c', -.72, .54, -.12, .1); F.pillow(h, '#e4d3b0', .7, .54, -.12, -.15); });
  h.at(3.3, 0, -2.75, -PI / 4, () => { F.sofa(h, .98, '#b0714d'); });
  h.at(-3.75, 0, -3.3, 0, () => F.floorLamp(h)); h.at(3.95, 0, -3.45, 0, () => { h.cyl('flat', '#40352c', 0, 0, 0, .012, .012, 1.5); h.cyl('glow', '#ffdca6', 0, 1.45, 0, .1, .17, .22, { seg: 16 }); });
  h.at(-1.9, 0, -1.75, 0, () => { h.cyl('grain', '#96683f', 0, .38, 0, .42, .42, .05, { seg: 24 }); for (let i = 0; i < 3; i++) h.box('grain', '#7a5437', cos(i * 2.1) * .28, 0, sin(i * 2.1) * .28, .05, .38, .05); h.solid(-.38, .38, -.38, .38); h.at(-.1, .43, .1, .3, () => F.books(h, 2)); h.at(.2, .43, -.1, 0, () => F.mug(h)); });
  h.at(.2, 0, 0, 0, () => F.rug(h, 3.2, 2.3, '#96503f', '#dcc39a'));
  // pracovní stůl a police
  h.at(2.35, 0, 3.3, PI, () => { F.table(h, 1.7, .66); h.at(.6, .74, -.1, 0, () => { h.cyl('flat', '#40352c', 0, 0, 0, .07, .08, .02); h.cyl('flat', '#40352c', 0, 0, 0, .01, .01, .34); h.cyl('glow', '#ffdca6', 0, .3, 0, .06, .12, .14, { seg: 14 }); }); h.at(-.5, .74, -.08, .4, () => F.books(h, 4)); h.box('flat', '#efe6d2', 0, .742, .08, .22, .012, .3); });
  h.at(-3.3, 0, 3.42, PI, () => F.shelf(h, 1.3, 1.95, 5, .8)); h.box('grain', '#8d6240', 1.9 - 3.3, .5, 3.45, 1.2, .05, .3); h.box('grain', '#6d4a31', -1.4, 0, 3.45, 1.1, .5, .26); h.solid(-2, -.8, 3.28, 3.63); h.at(-1.4, .55, 3.45, 0, () => F.plant(h, .7));
  h.lamp(-2.6, 1.9, -2.2, '#ffb870', 10, 10); h.fireLight = h.lamp(2.5, .7, 0, '#ff8a3c', 7, 7); h.lamp(-5.6, 1.95, 1.2, '#ffb870', 4, 7);
  h.ball('glow', '#ffe2b0', -5.6, 2.08, 1.2, .07);
  h.board('o1', -1.2, 1.5, -3.63, 0, 1.9, 1.2, 'hub'); h.board('o2', 2.35, 1.58, 3.63, PI, 1.6, 1, 'hub'); h.board('o3', 4.13, 1.5, 1.95, -PI / 2, 1.1, .82, 'hub', { kind: 'slate' }); h.board('o4', -4.37, 1.42, 2.92, -PI / 2, 1.35, .95, 'porch', { vd: 2.15 });
  h.node('out', ...DOOR.obyvak); h.node('porch', -5.8, 1.3, 'out'); h.node('in', -3, 1.3, 'porch'); h.node('hub', -.3, .9, 'in');
}
// Dům 3: světlá knihovna, dlouhá chodba s vysokými okny a prosklený čtenářský pavilon
{
  const h = houses.knihovna = new House('knihovna'), out = ['plaster', '#e9e4d8'], inn = ['plaster', '#f0ebe0'], stone = ['stone', '#c9bfae'], W = 3.7, P = 4.3, tr = '#a9825a';
  const win = (a, b, y0 = .5, y1 = 3.2) => ({ a, b, y0, y1, glass: 1, trim: tr });
  h.base(-4, 10, -2.7, 2.7, 'planks', '#c9a477'); h.base(-11, -4, -4.6, 4.6, 'planks', '#c9a477');
  h.wall('x', -2.7, -4, 10, W, -1, out, inn, [{ a: -1.9, b: -.1, y0: 0, y1: 2.5, trim: tr }, win(1.1, 2.7), win(3.9, 5.5), win(6.7, 8.3)]);
  h.wall('x', 2.7, -4, 10, W, 1, out, inn, [win(-.4, 1.2), win(6.8, 8.4)]);
  h.wall('z', 10, -2.7, 2.7, W, 1, stone, inn);
  h.wall('z', -4, -4.6, 4.6, P, 1, out, inn, [{ a: -1.5, b: 1.5, y0: 0, y1: 2.7, trim: tr }]);
  h.wall('x', -4.6, -11, -4, P, -1, out, inn, [win(-9.9, -8.2, .5, 3.7), win(-7, -5.2, .5, 3.7)]);
  h.wall('x', 4.6, -11, -4, P, 1, out, inn, [win(-10.6, -9.4, .5, 3.7)]);
  h.wall('z', -11, -4.6, 4.6, P, -1, stone, inn, [win(-4, -1.6, .35, 3.7), win(-1.2, 1.2, .35, 3.7), win(1.6, 4, .35, 3.7)]);
  for (const [x0, x1, z0, z1, y] of [[-4, 10, -2.7, 2.7, W], [-11, -4, -4.6, 4.6, P]]) {
    const cx = (x0 + x1) / 2, ex = y === W ? .4 : 0, w = x1 - x0 + 1.4 - ex * 2, d = z1 - z0 + 1.5;
    h.box('planks', '#d9b98f', cx + ex, y, (z0 + z1) / 2, w, .08, d); h.box('grain', '#8d6a49', cx + ex, y + .08, (z0 + z1) / 2, w + .1, .2, d + .1); h.box('flat', '#6f7466', cx + ex, y + .28, (z0 + z1) / 2, w - .3, .05, d - .3);
    for (let x = x0 + .8; x < x1 - .3; x += 1.55) h.box('grain', '#b48a60', x, y - .16, (z0 + z1) / 2, .1, .16, z1 - z0);
  }
  for (const [x, z, y] of [[10, -2.7, W], [10, 2.7, W], [-11, -4.6, P], [-11, 4.6, P], [-4, -4.6, P], [-4, 4.6, P]]) h.box('stone', '#c9bfae', x, 0, z, .4, y, .4);
  h.step(-1, -3.2, 2.6, .8); h.box('grain', '#8d6a49', -1, 2.75, -3.35, 2.6, .1, 1.1);
  // regály
  for (const x of [-2.9, -1.3]) h.at(x, 0, 2.4, PI, () => F.shelf(h, 1.5, 2.6, 7));
  h.at(9.3, 0, 2.4, PI, () => F.shelf(h, 1.1, 2.6, 7)); h.at(-3.0, 0, -2.4, 0, () => F.shelf(h, 1.5, 2.6, 7)); h.at(9.2, 0, -2.4, 0, () => F.shelf(h, 1.2, 2.6, 7)); h.at(3.3, 0, -2.4, 0, () => F.shelf(h, .9, 2.6, 7)); h.at(6.1, 0, -2.4, 0, () => F.shelf(h, .9, 2.6, 7));
  h.at(3, 0, 0, 0, () => F.rug(h, 9.5, 1.3, '#6f7f74', '#d9cba8'));
  for (const x of [1.9, 7.5]) h.at(x, 0, -2.3, 0, () => { h.box('grain', '#a9825a', 0, .4, 0, 1.5, .06, .42); for (const s of [-.65, .65]) h.box('grain', '#8d6a49', s, 0, 0, .06, .4, .38); h.box('fabric', '#a9b39d', 0, .46, 0, 1.4, .06, .38); h.solid(-.75, .75, -.25, .25); });
  // čtenářský kout u oken do údolí
  h.at(-9.2, 0, 1.2, 0, () => F.rug(h, 2.9, 3.6, '#7a6a80', '#ddd0b8'));
  for (const [z, ry] of [[2.6, -PI / 2 + PI - .5 - PI], [-.3, -PI / 2 + .3]]) h.at(-9.7, 0, z, ry + 0, () => { F.sofa(h, .98, '#8d7f94'); F.pillow(h, '#e0c08a', 0, .54, -.12, 0); });
  h.at(-9.9, 0, 1.15, 0, () => { h.cyl('grain', '#a9825a', 0, .46, 0, .33, .33, .04, { seg: 22 }); h.cyl('grain', '#8d6a49', 0, 0, 0, .04, .05, .46); h.cyl('grain', '#8d6a49', 0, 0, 0, .2, .22, .03, { seg: 18 }); h.solid(-.3, .3, -.3, .3); h.at(0, .5, 0, 0, () => F.books(h, 3)); });
  h.at(-10.5, 0, 4.1, 0, () => F.plant(h, 1.7)); h.solid(-10.8, -10.2, 3.8, 4.4); h.at(-10.55, 0, -4.1, 0, () => F.plant(h, 1.5)); h.solid(-10.8, -10.3, -4.4, -3.8);
  h.at(-10.5, 0, -1.4, 0, () => F.floorLamp(h));
  h.at(-4.45, 0, 3.2, -PI / 2, () => F.shelf(h, 2, 2.6, 7)); h.at(-4.45, 0, -3.2, -PI / 2, () => F.shelf(h, 2, 2.6, 7));
  for (const x of [.5, 5]) h.at(x, 0, 0, 0, () => F.pendant(h, 2.6, 3.6)); h.at(-7.3, 0, .6, 0, () => F.pendant(h, 2.75, 4.2));
  // stůl s připnutými kartami
  h.at(-7.4, 0, -2.9, 0, () => { for (const x of [-.75, .75]) { h.box('grain', '#8d6a49', x, 0, -.35, .08, .84, .08); h.box('grain', '#8d6a49', x, 0, .35, .08, .7, .08); } h.box('grain', '#a9825a', 0, .5, -.35, 1.5, .1, .04); h.solid(-.9, .9, -.6, .6); });
  h.lamp(2.6, 2.7, 0, '#ffd09a', 13, 13); h.lamp(-7.3, 2.6, .4, '#ffcb90', 14, 12);
  h.board('k1', 9.88, 1.65, 0, -PI / 2, 2, 1.3, 'h3'); h.board('k2', 4.1, 1.6, 2.58, PI, 2.1, 1.35, 'h2'); h.board('k3', -7.4, .86, -2.9, 0, 1.75, 1.05, 'pav', { kind: 'table' }); h.board('k4', -7.2, 1.6, 4.48, PI, 1.9, 1.25, 'pav');
  h.node('out', ...DOOR.knihovna); h.node('dv', -1, -3.6, 'out'); h.node('dn', -1, -1.7, 'dv'); h.node('h1', -1, -.1, 'dn'); h.node('h2', 3.2, 0, 'h1'); h.node('h3', 6.6, 0, 'h2'); h.node('arch', -4, 0, 'h1'); h.node('pav', -6.4, .4, 'arch');
}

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
  const spots = { a: [], b: [], c: [], bush: [], rock: [] };
  const free = (x, z, gap, pad) => pathDist(x, z) > gap && houseDist(x, z) > pad;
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
  const gr = p => greens[floor(hash(p.x, p.z) * greens.length)], pn = p => pines[floor(hash(p.x, p.z) * 3)], n = low ? 34 : 60;
  plantAll(crown([[0, 4.6, 0, 1.9], [1.2, 3.7, .5, 1.3], [-1.1, 3.9, -.5, 1.4], [.1, 3.6, -1.2, 1.2]], n, low ? 1.6 : 1.3), leafMat, spots.a, gr); plantAll(trunk(4.2, .24), barkMat, spots.a, () => new THREE.Color('#8b735c'));
  plantAll(crown([[0, 5.6, 0, 1.3], [.3, 4.2, .2, 1.45], [-.3, 3.1, -.1, 1.15]], n, low ? 1.4 : 1.1), leafMat, spots.b, gr); plantAll(trunk(4.6, .16), barkMat, spots.b, () => new THREE.Color('#c9beb0'));
  plantAll(conifer(low ? 6 : 8, 14), coneMat, spots.c, pn); plantAll(trunk(2.4, .22), barkMat, spots.c, () => new THREE.Color('#7a6350'));
  plantAll(crown([[0, .55, 0, .75], [.55, .4, .2, .5], [-.45, .4, -.3, .55]], low ? 18 : 30, .7), leafMat, spots.bush, gr);
  const rock = new THREE.IcosahedronGeometry(1, 2), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 1 + noise(x * 1.7 + y * 2 + 5, z * 1.7 - y) * .28; rp.setXYZ(i, x * k, y * k, z * k); } rock.computeVertexNormals();
  plantAll(rock, lam({ map: TEX.plaster, flatShading: true }), spots.rock, p => new THREE.Color('#9b9384').multiplyScalar(.75 + hash(p.x, p.z) * .4));
  // Vzdálené lesy na svazích: velmi jednoduchá geometrie, bez stínů
  const far = []; for (let i = 0; i < 9000 && far.length < (low ? 900 : 1700); i++) { const a = rnd() * 6.28, r = rr(108, 420), x = cos(a) * r, z = sin(a) * r, y = terrainY(x, z); if (y > WATER + 3 && noise(x * .017, z * .017 + 7) > rr(-.15, .35)) far.push({ x, z, y: y - .5, ry: rnd() * 6, s: rr(1.2, 2.1) }); }
  plantAll(conifer(3, 6), coneMat, far, pn, false);
  // Tráva a luční květy
  const P = [], Q = [], T = [], C = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = rr(.02, .16), x = cos(a) * r, z = sin(a) * r, h = rr(.16, .4), lx = rr(-.13, .13), lz = rr(-.13, .13), w = .014; for (const [px, py, pz, c] of [[x - w * cos(a), 0, z + w * sin(a), .6], [x + w * cos(a), 0, z - w * sin(a), .6], [x + lx, h, z + lz, 1.25]]) { P.push(px, py, pz); Q.push(0, 1, 0); T.push(0, 0); C.push(c, c, c); } }
  const grass = [], flowers = [], GN = low ? 6500 : 19000;
  for (let i = 0; i < GN * 3 && grass.length < GN; i++) { const a = rnd() * 6.28, r = Math.pow(rnd(), .7) * 82, x = cos(a) * r + 4, z = sin(a) * r, d = pathDist(x, z); if (d < 1.55 || rnd() > smooth(-.75, .35, noise(x * .11, z * .11)) + (d < 3 ? .5 : 0)) continue; if (houseDist(x, z) < 0 && Object.values(houses).some(b => { const p = toLocal(b, x, z); return b.floors.some(f => p.x > f.x0 - .3 && p.x < f.x1 + .3 && p.z > f.z0 - .3 && p.z < f.z1 + .3); })) continue;
    const p = { x, z, ry: rnd() * 6.28, s: rr(.7, 1.5) }; grass.push(p); if (rnd() < .05 && noise(x * .08 + 3, z * .08) > 0) flowers.push({ ...p, s: rr(.8, 1.2) }); }
  const gc = ['#87944a', '#a59c55', '#6d8443'].map(c => new THREE.Color(c)), fc = ['#f3ead2', '#e9c45a', '#c98fb0', '#8fa0d6'].map(c => new THREE.Color(c));
  plantAll(geoFrom(P, Q, T, C), lam({ vertexColors: true, side: THREE.DoubleSide }, 'grass', sway('.16', '.02')), grass, p => gc[floor(hash(p.x, p.z) * 3)], false);
  const fg = new THREE.IcosahedronGeometry(.032, 0); fg.scale(1, .6, 1); fg.translate(0, .34, 0); plantAll(fg, lam({}, 'flower', sway('.16', '.02')), flowers, p => fc[floor(noise(p.x * .1, p.z * .1) * 2 + 2) % 4], false);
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
  for (const [k, lx, lz, ry] of [['geo', 4.6, 9, 0], ['obyvak', -8.6, 3.9, -PI / 2], ['knihovna', 1.4, -5.6, PI]]) { const b = B[k], p = toWorld(b, lx, lz), y0 = post(p.x, p.z, 1.5), s = sign(1.6, .34); s.position.set(p.x + sin(ry + b.rot) * .09, y0 + 1.3, p.z + cos(ry + b.rot) * .09); s.rotation.y = ry + b.rot; signs[k].push(s); scene.add(s); }
  // lavička na vyhlídce
  const g = new THREE.Group(), w = lam({ map: TEX.grain, color: '#a77f58' }), bx = (a, b, c, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), w); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); };
  bx(1.9, .06, .46, 0, .45, 0); bx(1.9, .2, .05, 0, .78, -.27, -.15); bx(.09, .9, .09, -.75, 0, 0); bx(.09, .9, .09, .75, 0, 0); bx(.07, .55, .05, -.75, .65, -.26, -.15); bx(.07, .55, .05, .75, .65, -.26, -.15);
  g.position.set(-32.6, terrainY(-32.6, 1), 1); g.rotation.y = -PI / 2; scene.add(g); for (const z of [.3, 1, 1.7]) colliders.push({ x: -32.6, z, r: .38 });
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
const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;
const SK = { uTop: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uDisc: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() }, uStars: { value: 0 }, uGlow: { value: 1 } };
const SKYF = `uniform vec3 uTop,uMid,uDisc,uCloud;uniform float uGlow;
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(horizon(d),uMid,smoothstep(0.,.24,y));c=mix(c,uTop,smoothstep(.14,.8,y));
  float s=max(dot(d,normalize(uSun)),0.);return c+uDisc*uGlow*(pow(s,7.)*.16+pow(s,60.)*.2);}`;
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
function setTime(k) {
  const s = SKIES[k], rgb = (u, c) => { const q = new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace); u.value.set(q.r, q.g, q.b); };
  rgb(SK.uTop, s.sky[0]); rgb(SK.uMid, s.sky[1]); rgb(U.uWarm, s.sky[2]); rgb(U.uCool, s.sky[3]); rgb(SK.uDisc, s.sky[4]); rgb(SK.uCloud, s.sky[5]);
  U.uSun.value.set(...s.sun).normalize(); U.uMist.value = s.mist; SK.uStars.value = s.stars; SK.uGlow.value = s.glow;
  const d = new THREE.Vector3(...(s.moon || s.sun)).normalize(); sun.position.copy(sun.target.position).addScaledVector(d, 200); sun.color.set(s.light[0]); sun.intensity = s.light[1];
  const v = 84 * d.y + 22; sun.shadow.camera.top = v; sun.shadow.camera.bottom = -v; sun.shadow.camera.updateProjectionMatrix();
  hemi.color.set(s.hemi[0]); hemi.groundColor.set(s.hemi[1]); hemi.intensity = s.hemi[2];
  scene.fog.density = water.material.uniforms.fogDensity.value = s.fog; renderer.toneMappingExposure = s.exp;
  lampLevel = s.lamp; for (const l of lamps) l.intensity = l.userData.power * s.lamp;
  M.glow.color.setScalar(.75 + s.lamp * .8); lanternMat.color.set('#ffd9a0').multiplyScalar(.35 + s.lamp * 1.1);
  renderer.shadowMap.needsUpdate = true;
}

/* ───────────── 9. NÁSTĚNKY ───────────── */
const boards = {}, boardMeshes = [];
for (const h of Object.values(houses)) {
  for (const b of h.boards) {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z); g.rotation.order = 'YXZ'; g.rotation.y = b.ry; if (b.kind === 'table') g.rotation.x = -PI / 2 + .2; h.group.add(g);
    const pw = low ? 768 : 1024; b.canvas = document.createElement('canvas'); b.canvas.width = pw; b.canvas.height = round(pw * b.h / b.w); b.tex = texture(b.canvas, false);
    const mat = lam({ map: b.tex, emissive: 0xffffff, emissiveMap: b.tex, emissiveIntensity: .26 }), wood = lam({ map: TEX.grain, color: b.kind === 'slate' ? '#6d4a31' : '#94683f' }), face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat); face.position.z = .045; face.receiveShadow = true; g.add(face);
    const bar = (w, hh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, .075), wood); m.position.set(x, y, .0375); m.castShadow = m.receiveShadow = true; g.add(m); };
    const f = .055; bar(b.w + f * 2, f, 0, b.h / 2 + f / 2); bar(b.w + f * 2, f, 0, -b.h / 2 - f / 2); bar(f, b.h, -b.w / 2 - f / 2, 0); bar(f, b.h, b.w / 2 + f / 2, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, .03), wood); back.position.z = .02; back.castShadow = true; g.add(back);
    if (b.kind === 'slate') { const m = new THREE.Mesh(new THREE.BoxGeometry(b.w * .7, .025, .09), wood); m.position.set(0, -b.h / 2 - f, .07); g.add(m); }
    face.userData.board = b; b.face = face; b.mat = mat; boards[b.id] = b; boardMeshes.push(face);
    const p = toWorld(h, b.x, b.z); b.pos = new THREE.Vector3(p.x, h.y + b.y, p.z);
    const a = b.ry + h.rot; b.n = { x: sin(a), z: cos(a) }; // směr od nástěnky do místnosti
  }
}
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
  if (b.kind === 'cork') { const p = 440 * k; for (let i = 0; i < W; i += p) for (let j = 0; j < HH; j += p) x.drawImage(corkCanvas, i, j, p + 1, p + 1); }
  else if (b.kind === 'slate') { x.fillStyle = '#2f3834'; x.fillRect(0, 0, W, HH); x.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 40; i++) x.fillRect(R() * W, R() * HH, R() * 300 * k, R() * 18 * k); }
  else { x.fillStyle = '#b08a60'; x.fillRect(0, 0, W, HH); x.globalAlpha = .55; x.drawImage(TEX.grain.image, 0, 0, W, HH); x.globalAlpha = 1; }
  // název
  const hh = 74 * k; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 40 * k; do { x.font = `${f}px ${SERIF}`; f -= 1; } while (x.measureText(d.name).width > W - 120 * k && f > 10);
  const tw = x.measureText(d.name).width;
  if (b.kind === 'slate') { x.fillStyle = '#ece6d8'; x.fillText(d.name, W / 2, hh * .62); }
  else { x.fillStyle = 'rgba(40,22,10,.3)'; x.fillRect(W / 2 - tw / 2 - 22 * k, 15 * k, tw + 48 * k, 58 * k); x.fillStyle = '#f7f0e0'; x.fillRect(W / 2 - tw / 2 - 24 * k, 11 * k, tw + 48 * k, 58 * k); x.fillStyle = '#4a3726'; x.fillText(d.name, W / 2, 41 * k); }
  const area = { x: 26 * k, y: hh + 12 * k, w: W - 52 * k, h: HH - hh - 32 * k };
  if (!notes.length) { x.fillStyle = b.kind === 'slate' ? 'rgba(240,235,220,.6)' : 'rgba(60,36,18,.65)'; x.font = `${30 * k}px ${SERIF}`; x.fillText('Zatím prázdná', W / 2, area.y + area.h / 2); b.tex.needsUpdate = true; return; }
  const MAX = 12, show = notes.slice(0, notes.length > MAX ? MAX - 1 : MAX), n = notes.length > MAX ? MAX : show.length;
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
  if (notes.length > MAX) { const [cx, cy] = slot(n - 1); x.fillStyle = b.kind === 'slate' ? '#ece6d8' : '#3f2a18'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${38 * k}px ${SERIF}`; x.fillText(`+ ${notes.length - MAX + 1} další`, cx, cy); }
  b.tex.needsUpdate = true;
}

/* ───────────── 10. POHYB A KOLIZE ───────────── */
const EYE = 1.65, RADIUS = .27;
const me = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0 };
function groundY(x, z) {
  let g = terrainY(x, z);
  for (const h of Object.values(houses)) { if (abs(x - h.x) > 14 || abs(z - h.z) > 14) continue; const p = toLocal(h, x, z); for (const f of h.floors) if (p.x >= f.x0 - .1 && p.x <= f.x1 + .1 && p.z >= f.z0 - .1 && p.z <= f.z1 + .1) g = max(g, h.y + f.y); }
  return g;
}
/** Vytlačí kruh o poloměru r ze všech překážek. */
function resolve(p, r = RADIUS) {
  for (let it = 0; it < 3; it++) {
    for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), m = r + c.r; if (d < m) { const k = d > 1e-5 ? m / d : 0; p.x = c.x + (k ? dx * k : m); p.z = c.z + dz * k; } }
    for (const h of Object.values(houses)) {
      if (abs(p.x - h.x) > 16 || abs(p.z - h.z) > 16) continue; const q = toLocal(h, p.x, p.z); let hit = false;
      for (const b of h.boxes) {
        const cx = clamp(q.x, b.x0, b.x1), cz = clamp(q.z, b.z0, b.z1), dx = q.x - cx, dz = q.z - cz, d = hypot(dx, dz); if (d >= r) continue; hit = true;
        if (d > 1e-5) { q.x = cx + dx / d * r; q.z = cz + dz / d * r; }
        else { const e = [q.x - b.x0, b.x1 - q.x, q.z - b.z0, b.z1 - q.z], m = min(...e), i = e.indexOf(m); if (i === 0) q.x = b.x0 - r; else if (i === 1) q.x = b.x1 + r; else if (i === 2) q.z = b.z0 - r; else q.z = b.z1 + r; }
      }
      if (hit) { const w = toWorld(h, q.x, q.z); p.x = w.x; p.z = w.z; }
    }
  }
  const R = hypot(p.x, p.z); if (R > WORLD_R) { p.x *= WORLD_R / R; p.z *= WORLD_R / R; }
  return p;
}
/** Je úsečka mezi body volná? tallOnly = jen překážky, přes které není vidět. */
function clear(ax, az, bx, bz, grow, tallOnly) {
  for (const h of Object.values(houses)) {
    const a = toLocal(h, ax, az), b = toLocal(h, bx, bz);
    for (const o of h.boxes) {
      if (tallOnly && !o.tall) continue; let t0 = 0, t1 = 1, ok = true;
      for (const [p, q, l, u] of [[a.x, b.x, o.x0 - grow, o.x1 + grow], [a.z, b.z, o.z0 - grow, o.z1 + grow]]) { const d = q - p; if (abs(d) < 1e-9) { if (p < l || p > u) { ok = false; break; } continue; } const m = (l - p) / d, n = (u - p) / d; t0 = max(t0, min(m, n)); t1 = min(t1, max(m, n)); if (t0 > t1) { ok = false; break; } }
      if (ok) return false;
    }
  }
  if (!tallOnly) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1; for (const c of colliders) { const t = clamp(((c.x - ax) * dx + (c.z - az) * dz) / L, 0, 1); if (hypot(ax + dx * t - c.x, az + dz * t - c.z) < c.r + grow) return false; } }
  return true;
}
const angDiff = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
const yawTo = (dx, dz) => atan2(-dx, -dz);
function place(x, z, yaw, pitch = 0) { Object.assign(me, { x, z, yaw, pitch, vx: 0, vz: 0, y: groundY(x, z) + EYE }); }
function teleport(fn) { $('fade').classList.add('on'); setTimeout(() => { fn(); $('fade').classList.remove('on'); }, 300); }
function goHouse(k) { stopTour(); teleport(() => { const p = door(k), b = B[k]; place(p.x, p.z, yawTo(b.x - p.x, b.z - p.z)); resolve(me); }); }

const keys = new Set(), joy = { x: 0, y: 0 };
function walk(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')) - joy.y, s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')) + joy.x;
  const l = hypot(f, s); if (l > 1) { f /= l; s /= l; }
  const v = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.5 : 3.6, tx = (-sin(me.yaw) * f + cos(me.yaw) * s) * v, tz = (-cos(me.yaw) * f - sin(me.yaw) * s) * v, k = 1 - exp(-9 * dt);
  me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
  if (abs(me.vx) + abs(me.vz) > .003) { const p = resolve({ x: me.x + me.vx * dt, z: me.z + me.vz * dt }); if (terrainY(p.x, p.z) > WATER + .25) { me.x = p.x; me.z = p.z; } else me.vx = me.vz = 0; }
}
function look(dx, dy) { const k = .0023 * data.settings.sens; if (tour.on) { tour.oy = clamp(tour.oy - dx * k, -1.6, 1.6); tour.op = clamp(tour.op - dy * k, -1, 1); return; } me.yaw -= dx * k; me.pitch = clamp(me.pitch - dy * k, -1.45, 1.45); }

/* ───────────── 11. PRŮLET PO BODECH ───────────── */
// Navigační graf: uzly v domech, dveře a body na cestách. Díky němu trasa vede dveřmi, ne skrz zdi.
const nav = {}, link = (a, b) => { const d = hypot(nav[a].x - nav[b].x, nav[a].z - nav[b].z); nav[a].to[b] = d; nav[b].to[a] = d; };
const addNode = (id, p) => { nav[id] = { x: p.x, z: p.z, to: {} }; };
addNode('cross', CROSS);
for (const k in houses) {
  const h = houses[k]; for (const n in h.nodes) addNode(`${k}.${n}`, toWorld(h, ...h.nodes[n])); for (const [a, b] of h.links) link(`${k}.${a}`, `${k}.${b}`);
  let prev = 'cross'; const c = PATHS[k], n = 60, end = nav[`${k}.out`];
  for (let i = 8; i < n; i += 8) { const p = c.getPointAt(i / n); if (hypot(p.x - end.x, p.z - end.z) < 4) break; const id = `${k}.p${i}`; addNode(id, p); link(prev, id); prev = id; }
  link(prev, `${k}.out`);
}
/** Místo, odkud je celá nástěnka v záběru (podle poměru stran displeje). */
function viewSpot(b) {
  const v = tan(camera.fov * PI / 360), hz = v * camera.aspect, d = b.kind === 'table' ? 1.02 : clamp(max(b.w * .57 / hz, b.h * .88 / v), 1.5, b.vd);
  return { x: b.pos.x + b.n.x * d, z: b.pos.z + b.n.z * d };
}
function route(from, b) { // Dijkstra od nástěnky ke všem uzlům, pak nejlepší přímo dostupný uzel
  const spot = viewSpot(b), start = `${b.house.key}.${b.link}`, dist = { [start]: hypot(nav[start].x - spot.x, nav[start].z - spot.z) }, next = {}, open = new Set([start]);
  while (open.size) { let u = null; for (const o of open) if (u === null || dist[o] < dist[u]) u = o; open.delete(u); for (const v in nav[u].to) { const d = dist[u] + nav[u].to[v]; if (d < (dist[v] ?? 1e9)) { dist[v] = d; next[v] = u; open.add(v); } } }
  if (hypot(from.x - spot.x, from.z - spot.z) < 7 && clear(from.x, from.z, spot.x, spot.z, .16)) return [from, spot];
  for (const grow of [.24, .05]) { let best = null, bd = 1e9; for (const n in nav) { const d = dist[n] + hypot(nav[n].x - from.x, nav[n].z - from.z); if (d < bd && clear(from.x, from.z, nav[n].x, nav[n].z, grow)) { bd = d; best = n; } } if (best) { const pts = [from]; for (let n = best; n; n = next[n]) pts.push(nav[n]); pts.push(spot); return pts; } }
  return null;
}
/** Vyřadí body těsně u sebe a dlouhé úseky zahustí, aby se křivka mezi body nevybočila do překážky. */
function smoothPoints(raw) {
  const pts = [raw[0]], far = (a, b) => hypot(a.x - b.x, a.z - b.z), end = raw.at(-1);
  const push = p => { const a = pts.at(-1), L = far(a, p); if (L > 6) for (const d of [1.5, L - 1.5]) pts.push({ x: lerp(a.x, p.x, d / L), z: lerp(a.z, p.z, d / L) }); pts.push(p); };
  for (const p of raw.slice(1, -1)) if (far(p, pts.at(-1)) > .5) push(p);
  if (pts.length > 1 && far(end, pts.at(-1)) < .5) pts.pop();
  push(end); return pts;
}
const tour = { on: false, i: 0, phase: 'move', playing: true, s: 0, v: 0, len: 0, curve: null, wait: 0, oy: 0, op: 0, by: 0, bp: 0 };
const tourBoard = () => boards[data.route[tour.i]];
function startTour(i = 0) {
  if (!data.route.length) { openMenu(); toast('Trasa je prázdná. Přidej do ní aspoň jednu nástěnku.'); return; }
  closePanels(); document.exitPointerLock?.(); Object.assign(tour, { on: true, playing: true, oy: 0, op: 0, by: me.yaw, bp: me.pitch, v: 0 }); keys.clear(); goStop(i); syncUI();
}
function stopTour() { if (!tour.on) return; tour.on = false; me.vx = me.vz = 0; resolve(me); syncUI(); }
function goStop(i) {
  tour.i = clamp(i, 0, data.route.length - 1); tour.playing = true; tour.phase = 'move'; tour.s = 0; tour.v = 0; tour.by = me.yaw; tour.bp = me.pitch; tour.oy = tour.op = 0;
  const b = tourBoard(), raw = route({ x: me.x, z: me.z }, b);
  if (!raw) { teleport(() => { const p = viewSpot(b); place(p.x, p.z, yawTo(-b.n.x, -b.n.z)); }); tour.curve = null; tour.len = 0; syncUI(); return; }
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
      const p = tour.curve.getPointAt(tour.s / tour.len); me.x = p.x; me.z = p.z; const a = tour.curve.getPointAt(min(1, (tour.s + 2.6) / tour.len)); dir = [a.x - p.x, a.z - p.z];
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
  cur = b; editing = null; $('pForm').hidden = true; $('pAdd').hidden = false; $('panel').hidden = false; $('panel').querySelector('.body').scrollTop = 0; renderPanel(); syncUI();
}
function openMenu() { if (cur) { saveDraft(); cur = null; $('panel').hidden = true; } relock = false; document.exitPointerLock?.(); keys.clear(); joyReset(); $('menu').hidden = false; renderMenu(); syncUI(); }
function closePanels(user) { document.activeElement?.blur?.(); if (cur) saveDraft(); cur = null; $('panel').hidden = $('menu').hidden = true; syncUI(); if (user && relock && !tour.on) lock(); relock = false; }
function changed(...ids) { save(); for (const id of ids) drawBoard(boards[id]); }
function renderPanel() {
  const d = data.boards[cur.id], h = cur.house.key; $('pHouse').textContent = data.houses[h]; $('pName').value = d.name;
  const i = data.route.indexOf(cur.id), R = $('pRoute'); R.replaceChildren();
  if (i < 0) R.append(el('button', { className: 'btn', textContent: 'Přidat do trasy průletu', onclick: () => { data.route.push(cur.id); save(); renderPanel(); syncUI(); } }));
  else { const s = el('select', { onchange: () => { routeMove(cur.id, +s.value); renderPanel(); } }, ...data.route.map((_, n) => el('option', { value: n, textContent: `${n + 1}. zastávka`, selected: n === i }))); s.setAttribute('aria-label', 'Pořadí v trase průletu'); R.append(s, el('button', { className: 'btn', textContent: 'Odebrat z trasy', onclick: () => { routeRemove(cur.id); renderPanel(); } })); }
  const L = $('pNotes'); L.replaceChildren(); if (!d.notes.length) L.append(el('p', { className: 'empty', textContent: 'Na nástěnce zatím nic není. Přidej první lísteček.' }));
  for (const n of d.notes) { const c = el('div', { className: 'note' }); c.style.background = n.color; if (n.title) c.append(el('b', { textContent: n.title })); if (n.text) c.append(el('p', { textContent: n.text })); c.append(el('div', {}, el('button', { textContent: 'Upravit', onclick: () => openForm(n) }), el('button', { textContent: 'Smazat', onclick: () => removeNote(n) }))); L.append(c); }
}
function routeMove(id, to) { const r = data.route, stop = tour.on && r[tour.i]; r.splice(r.indexOf(id), 1); r.splice(to, 0, id); if (stop) tour.i = r.indexOf(stop); save(); syncUI(); }
function routeRemove(id) { const i = data.route.indexOf(id), active = tour.on && i === tour.i; data.route.splice(i, 1); save(); if (tour.on) { if (!data.route.length) stopTour(); else if (active) goStop(min(i, data.route.length - 1)); else if (i < tour.i) tour.i--; } syncUI(); }
function removeNote(n) { const b = cur, L = data.boards[b.id].notes, i = L.indexOf(n); if (editing === n) hideForm(); L.splice(i, 1); changed(b.id); renderPanel(); toast('Lísteček je smazaný.', 'Vrátit zpět', () => { const now = data.boards[b.id].notes; now.splice(min(i, now.length), 0, n); changed(b.id); if (cur === b) renderPanel(); }); }
function openForm(n) { if (!$('pForm').hidden) saveDraft(); editing = n || null; $('fTitle').value = n?.title || ''; $('fText').value = n?.text || ''; setColor(n?.color || COLORS[data.boards[cur.id].notes.length % COLORS.length]); $('pForm').hidden = false; $('pAdd').hidden = true; $('panel').querySelector('.body').scrollTop = 0; $('fTitle').focus(); }
function hideForm() { $('pForm').hidden = true; $('pAdd').hidden = false; editing = null; }
function setColor(c) { color = c; [...$('fColors').children].forEach((b, i) => b.setAttribute('aria-checked', COLORS[i] === c)); }
/** Uloží rozepsaný lísteček; volá se i při zavření panelu, aby se text neztratil. */
function saveDraft() {
  if ($('pForm').hidden || !cur) return false; const title = $('fTitle').value.trim(), text = $('fText').value.trim(), n = editing; hideForm(); if (!title && !text) return false;
  if (n) Object.assign(n, { title, text, color }); else data.boards[cur.id].notes.push({ id: uid(), title, text, color }); changed(cur.id); return true;
}
COLORS.forEach((c, i) => { const b = el('button', { type: 'button', onclick: () => setColor(c) }); b.style.backgroundColor = c; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', COLOR_NAMES[i]); $('fColors').append(b); });
$('pAdd').onclick = () => openForm(); $('fCancel').onclick = hideForm; $('pClose').onclick = $('mClose').onclick = () => closePanels(true);
$('pForm').onsubmit = e => { e.preventDefault(); if (!$('fTitle').value.trim() && !$('fText').value.trim()) { $('fTitle').focus(); toast('Napiš nadpis nebo text lístečku.'); return; } saveDraft(); renderPanel(); };
$('pName').onchange = () => { data.boards[cur.id].name = $('pName').value.trim() || BOARDS[cur.id][1]; $('pName').value = data.boards[cur.id].name; changed(cur.id); syncUI(); };
$('pName').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

const pauseText = p => p ? `Pauza ${p} s` : 'Čekat na mě', opts = (s, list, txt, v) => s.replaceChildren(...list.map(o => el('option', { value: o, textContent: txt(o), selected: o === v })));
const speedText = v => `${String(v).replace('.', ',')}×`;
for (const id of ['tSpeed', 'mSpeed']) $(id).onchange = e => { data.settings.speed = +e.target.value; save(); syncUI(); };
for (const id of ['tPause', 'mPause']) $(id).onchange = e => { data.settings.pause = +e.target.value; tour.wait = data.settings.pause; save(); syncUI(); };
function renderMenu() {
  $('mTime').replaceChildren(...Object.keys(TIMES).map(k => { const b = el('button', { textContent: TIMES[k], onclick: () => { if (data.settings.time === k) return; data.settings.time = k; save(); renderMenu(); teleport(() => setTime(k)); } }); b.setAttribute('aria-pressed', data.settings.time === k); return b; }));
  $('mTeleport').replaceChildren(...Object.keys(HOUSES).map(k => el('button', { className: 'btn', textContent: data.houses[k], onclick: () => { closePanels(); goHouse(k); } })), el('button', { className: 'btn', textContent: 'Rozcestí', onclick: () => { closePanels(); stopTour(); teleport(spawn); } }));
  const r = data.route; $('mRoute').replaceChildren(...r.map((id, i) => el('li', {}, el('span', { textContent: i + 1 }), el('div', {}, data.boards[id].name, el('small', { textContent: data.houses[BOARDS[id][0]] })),
    svgBtn('M6 15l6-6 6 6', 'Posunout výš', () => { routeMove(id, i - 1); renderMenu(); }, i === 0), svgBtn('M6 9l6 6 6-6', 'Posunout níž', () => { routeMove(id, i + 1); renderMenu(); }, i === r.length - 1), svgBtn('M7 7l10 10M17 7L7 17', 'Odebrat z trasy', () => { routeRemove(id); renderMenu(); }))));
  const rest = Object.keys(BOARDS).filter(id => !r.includes(id)); $('mAdd').hidden = !rest.length;
  $('mAdd').replaceChildren(el('option', { value: '', textContent: 'Přidat nástěnku do trasy…' }), ...Object.keys(HOUSES).map(h => { const g = el('optgroup', { label: data.houses[h] }, ...rest.filter(id => BOARDS[id][0] === h).map(id => el('option', { value: id, textContent: data.boards[id].name }))); return g; }).filter(g => g.children.length)); $('mStart').disabled = !r.length;
  $('mNames').replaceChildren(...Object.keys(HOUSES).map(k => { const i = el('input', { value: data.houses[k], maxLength: 40, onchange: () => { data.houses[k] = i.value.trim() || HOUSES[k]; save(); names(); renderMenu(); } }); i.setAttribute('aria-label', `Název domu (${HOUSES[k]})`); return i; }));
  $('mSens').value = data.settings.sens; $('mQuality').value = data.settings.quality; $('mFull').hidden = !document.documentElement.requestFullscreen;
}
$('mAdd').onchange = e => { if (e.target.value) { data.route.push(e.target.value); save(); renderMenu(); syncUI(); } };
$('mSens').oninput = e => { data.settings.sens = +e.target.value; save(); };
$('mQuality').onchange = e => { data.settings.quality = e.target.value; save(); toast('Nová kvalita se projeví po novém načtení.', 'Načíst teď', () => location.reload()); };
$('mFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Celou obrazovku tu prohlížeč nepovolil.'));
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
  stopTour(); data = d; save(); setTime(data.settings.time); names(); Object.values(boards).forEach(drawBoard); renderMenu(); syncUI(); toast('Záloha je načtená.');
};
function names() { for (const k in signs) for (const s of signs[k]) s.userData.set(data.houses[k]); lastPlace = null; }
$('tPlay').onclick = tourToggle; $('tPrev').onclick = () => goStop(tour.i - 1); $('tNext').onclick = () => goStop(tour.i + 1); $('tExit').onclick = stopTour;
let started = false;
function syncUI() {
  const p = panelOpen(), t = tour.on; $('top').hidden = !started || !$('menu').hidden || !$('panel').hidden; $('btnTour').hidden = t; $('tour').hidden = !t || p; $('joy').hidden = !started || !isTouch || t || p; $('crosshair').hidden = !started || t || p; if (p || t) { $('aim').hidden = $('act').hidden = true; }
  opts($('tSpeed'), SPEEDS, speedText, data.settings.speed); opts($('mSpeed'), SPEEDS, speedText, data.settings.speed); opts($('tPause'), PAUSES, pauseText, data.settings.pause); opts($('mPause'), PAUSES, pauseText, data.settings.pause);
  if (!t) return; const n = data.route.length, last = tour.i === n - 1, stop = tour.phase === 'stop', b = tourBoard(); if (!b) return; $('tourName').textContent = data.boards[b.id].name; $('tPrev').disabled = tour.i === 0; $('tNext').disabled = last;
  $('tourState').textContent = `${tour.i + 1} z ${n}` + (stop && last && (tour.end || !data.settings.pause) ? ', konec trasy' : stop && !data.settings.pause ? ', pokračuj, až budeš chtít' : !tour.playing ? ', pozastaveno' : '');
  const running = tour.playing && !(stop && (!data.settings.pause || tour.end)); $('tPlayIcon').setAttribute('d', running ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M7 4v16l13-8z'); $('tPlay').setAttribute('aria-label', running ? 'Pozastavit' : 'Přehrát');
}

/* ───────────── 13. VSTUP: MYŠ, KLÁVESNICE, DOTYK ───────────── */
const cv = renderer.domElement, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); ray.far = 11;
function boardAt(nx, ny) { ray.setFromCamera(v2.set(nx, ny), camera); const h = ray.intersectObjects(boardMeshes, false)[0]; if (!h) return null; const b = h.object.userData.board, p = h.point; return clear(me.x, me.z, p.x + b.n.x * .06, p.z + b.n.z * .06, 0, true) ? b : null; }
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
  const b = boardAt(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (b) { if (b !== cur) openBoard(b); } else if (panelOpen()) closePanels(); else if (e.pointerType === 'mouse' && !tour.on) lock();
});
cv.addEventListener('pointercancel', e => ptr.delete(e.pointerId));
document.addEventListener('mousemove', e => { if (isLocked() && abs(e.movementX) < 400 && abs(e.movementY) < 400) look(e.movementX, e.movementY); });
$('act').onclick = () => { if (aimed) openBoard(aimed); };
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ''), MOVE = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
addEventListener('keydown', e => {
  if (!started || $('ask').open) return; if (e.code === 'Escape' && panelOpen()) { closePanels(); return; } if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) return $('menu').hidden ? openMenu() : closePanels();
  if (panelOpen()) return;
  if (e.code === 'Space') { if (tour.on) { e.preventDefault(); if (!e.repeat) tourToggle(); } return; }
  if (MOVE.test(e.code)) { e.preventDefault(); if (tour.on) stopTour(); keys.add(e.code); } else if (e.code.startsWith('Shift')) keys.add(e.code); else if (e.code === 'KeyE' && aimed && !tour.on) openBoard(aimed);
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' && tour.on && !panelOpen() && !typing()) e.preventDefault(); }); // tlačítko s fokusem by mezerník stisklo podruhé
addEventListener('blur', () => { keys.clear(); joyReset(); });
document.addEventListener('contextmenu', e => { if (!typing()) e.preventDefault(); }); for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false }); // žádný zoom na iOS

/* ───────────── 14. SPUŠTĚNÍ A SMYČKA ───────────── */
function resize() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(tan(.43) / camera.aspect) * 180 / PI, 66, 92); camera.updateProjectionMatrix(); renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false); }
addEventListener('resize', resize);
function spawn() { place(CROSS.x + 4.2, CROSS.z + 1.6, yawTo(-24, -13), .02); }
let aimed = null, lastPlace = null, frame = 0, slow = 0, last = 0, acc = 0, cnt = 0;
function hud() {
  if (tour.on || panelOpen()) aimed = null; else aimed = boardAt(0, 0);
  for (const b of Object.values(boards)) b.mat.emissiveIntensity = b === aimed ? .42 : .26;
  $('crosshair').classList.toggle('on', !!aimed); $('aim').hidden = !aimed || isTouch; $('act').hidden = !aimed || !isTouch; if (aimed) $('aim').textContent = data.boards[aimed.id].name;
  let k = ''; for (const h of Object.values(houses)) { const p = toLocal(h, me.x, me.z); if (h.floors.some(f => p.x > f.x0 && p.x < f.x1 && p.z > f.z0 && p.z < f.z1)) k = h.key; }
  if (k !== lastPlace) { lastPlace = k; $('place').hidden = !k || !started; $('place').textContent = k ? data.houses[k] : ''; }
}
function tick(now) {
  requestAnimationFrame(tick); const real = (now - last) / 1000 || 0, dt = min(real, .05); last = now; U.uTime.value = now / 1000 % 3600;
  if (tour.on) tourStep(dt); else if (started && !panelOpen()) walk(dt); else me.vx = me.vz = 0;
  me.y += (groundY(me.x, me.z) + EYE - me.y) * (1 - exp(-10 * dt)); camera.position.set(me.x, me.y, me.z); camera.rotation.set(me.pitch, me.yaw, 0); skyMesh.position.copy(camera.position);
  const fl = .8 + .13 * sin(now * .011) + .09 * sin(now * .027 + 1), o = houses.obyvak; o.fireLight.intensity = o.fireLight.userData.power * (.35 + lampLevel * .65) * fl; o.fire.children.forEach((f, i) => f.scale.set(1, .85 + .25 * sin(now * .009 + i * 2) + .12 * sin(now * .023 + i), 1));
  if (frame++ % 6 === 0) { camera.updateMatrixWorld(); hud(); }
  renderer.render(scene, camera);
  // Když zařízení nestíhá, sníží se rozlišení vykreslování
  if (real < .5) { acc += real; if (++cnt === 60) { slow = acc / 60 > 1 / 34 ? slow + 1 : 0; if (slow >= 2 && pixelRatio > .8) { pixelRatio = max(.75, pixelRatio - .25); slow = 0; resize(); } acc = cnt = 0; } }
}
cv.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; });
for (const h of Object.values(houses)) h.finish();
Object.values(boards).forEach(drawBoard); names(); setTime(data.settings.time); resize(); spawn(); save();
$('enter').disabled = false; $('enter').textContent = 'Vstoupit';
$('enter').onclick = () => { started = true; $('intro').classList.add('off'); setTimeout(() => { $('intro').hidden = true; }, 700); $('enter').blur(); syncUI(); if (!isTouch) lock(); };
requestAnimationFrame(tick);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.pametovySvet = { me, boards, nav, tour, houses, place, goStop, startTour, route, clear, curve2, smoothPoints, renderer, setTime, get data() { return data; } }; // pro ladění v konzoli
})();

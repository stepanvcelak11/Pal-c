/* Domy, nábytek a místa v krajině. Volá se z app.js, které dodá materiály a pomocné funkce. */
window.buildHouses = ctx => {
'use strict';
const { THREE, M, TEX, lam, hook, U, NOISE, texture, canvas, rnd, rr, lerp, smooth, clamp, scene, B, DOOR, CROSS, terrainY, toWorld, lamps, places, flames, colliders, chimneys, low } = ctx;
const { sin, cos, abs, min, max, hypot, floor, PI, atan2, exp, round, sqrt, sign } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Kvádr se zkosenými hranami; hrany mají plynulé normály, takže působí zaobleně. */
function block(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], P = [], Nn = [], UV = [], I = [], id = (a, s) => a * 8 + (s[0] > 0) + 2 * (s[1] > 0) + 4 * (s[2] > 0);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 8; b++) {
    const s = [b & 1 ? 1 : -1, b & 2 ? 1 : -1, b & 4 ? 1 : -1], p = s.map((q, i) => q * (H[i] - (i === a ? 0 : c)));
    P.push(...p); Nn.push(...[0, 1, 2].map(i => i === a ? s[i] : 0)); UV.push((a === 0 ? p[2] + H[2] : p[0] + H[0]), a === 1 ? p[2] + H[2] : p[1] + H[1]);
  }
  const tri = (a, b, e) => { const g = i => V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), A = g(a), n = g(b).sub(A).cross(g(e).sub(A)); n.dot(A.add(g(b)).add(g(e))) >= 0 ? I.push(a, b, e) : I.push(a, e, b); };
  const quad = (a, b, e, f) => { tri(a, b, e); tri(a, e, f); };
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, S = (x, y, z) => { const s = []; s[a] = x; s[u] = y; s[v] = z; return s; };
    for (const s of [-1, 1]) quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => id(a, S(s, m, n))));
    if (c) for (const s of [-1, 1]) for (const t of [-1, 1]) quad(id(a, S(s, t, -1)), id(a, S(s, t, 1)), id(u, S(s, t, 1)), id(u, S(s, t, -1)));
  }
  if (c) for (let b = 0; b < 8; b++) { const s = [b & 1 ? 1 : -1, b & 2 ? 1 : -1, b & 4 ? 1 : -1]; tri(id(0, s), id(1, s), id(2, s)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
}
const UVS = { fabric: 3, stone: .62, shingle: .62, plaster: .5 };
const OUT = [[-999, -.3, -999], [999, 999, 999]];

class House {
  constructor(key, cfg) {
    Object.assign(this, cfg); this.key = key; this.y = this.h + .3; this.parts = {}; this.boxes = []; this.circs = []; this.floors = []; this.nodes = {}; this.links = []; this.boards = []; this.rm = null;
    this.group = new THREE.Group(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.rot; scene.add(this.group); this.m = new THREE.Matrix4();
  }
  /** Následující díly patří do místnosti [x0,x1,y0,y1,z0,z1] (kvůli stínění koutů a světlu lamp); null = venku. */
  room(r) { this.rm = r && [[r[0], r[2], r[4]], [r[1], r[3], r[5]]]; return this; }
  outside(fn) { const o = this.rm; this.rm = null; fn(); this.rm = o; }
  at(x, y, z, ry, fn) { const old = this.m; this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(); this.m = old; }
  pt(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
  add(mat, color, g) {
    g.applyMatrix4(this.m); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3), r0 = new Float32Array(n * 3), r1 = new Float32Array(n * 3), R = this.rm || OUT;
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; r0.set(R[0], i * 3); r1.set(R[1], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR0', new THREE.BufferAttribute(r0, 3)); g.setAttribute('aR1', new THREE.BufferAttribute(r1, 3)); (this.parts[mat] ||= []).push(g);
  }
  /** Kvádr; y je spodní hrana. */
  box(mat, color, x, y, z, w, h, d, o = {}) {
    const m = min(w, h, d), c = o.c ?? (mat === 'fabric' ? min(.055, m * .32) : mat === 'grain' || mat === 'flat' ? (m > .028 ? min(.012, m * .2) : 0) : 0), g = block(w, h, d, c), uv = g.attributes.uv;
    const s = UVS[mat] || 1, gr = mat === 'grain', ou = gr ? rnd() : 0, ov = gr ? rnd() : 0, dims = [[d, h], [w, d], [w, h]];
    for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 3]; let u = uv.getX(i), v = uv.getY(i); if (o.swap || (gr && b > a)) [u, v] = [v, u]; uv.setXY(i, u * s + ou, v * s + ov); }
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); g.translate(x, y + h / 2, z); this.add(mat, color, g);
  }
  cyl(mat, color, x, y, z, r1, r2, h, o = {}) { const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || 14, 1, !!o.open, o.a0 || 0, o.a1 || PI * 2); if (o.uv) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * o.uv, u.getY(i) * h * (UVS[mat] || 1)); } else if (mat === 'grain') { const u = g.attributes.uv, k = rnd(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * h + k, u.getX(i) * max(r1, r2) * 6.28 + k); } if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); g.translate(x, y + h / 2, z); this.add(mat, color, g); }
  ball(mat, color, x, y, z, r, sy = 1, sx = 1) { const g = new THREE.SphereGeometry(r, 16, 12); g.scale(sx, sy, 1); g.computeVertexNormals(); g.translate(x, y, z); this.add(mat, color, g); }
  lathe(mat, color, x, y, z, pts, seg = 20) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); g.translate(x, y, z); this.add(mat, color, g); }
  solid(x0, x1, z0, z1, tall = false, h = tall ? 2.6 : .95, y = 0) {
    const e = this.m.elements; if (min(abs(e[0]), abs(e[8])) > .06) { // šikmo stojící věc: řada kruhů místo nafouklého obdélníku
      const w = x1 - x0, d = z1 - z0, r = min(w, d) / 2, L = max(w, d) - 2 * r, n = max(1, Math.ceil(L / max(r, .12))); for (let i = 0; i <= n; i++) { const o = -L / 2 + L * i / n, c = this.pt((x0 + x1) / 2 + (w > d ? o : 0), y, (z0 + z1) / 2 + (w > d ? 0 : o)); this.circs.push({ x: c.x, z: c.z, r, y0: c.y, y1: c.y + h, tall }); } return; }
    const p = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => this.pt(x, y, z)), X = p.map(v => v.x), Z = p.map(v => v.z);
    this.boxes.push({ x0: min(...X), x1: max(...X), z0: min(...Z), z1: max(...Z), y0: p[0].y, y1: p[0].y + h, tall });
  }
  ring(cx, cz, r, a0, a1, y0, y1, tall) { const n = round(abs(a1 - a0) * r / .22); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); this.circs.push({ x: cx + sin(a) * r, z: cz + cos(a) * r, r: .13, y0, y1, tall }); } }
  floor(x0, x1, z0, z1, y = 0, y2 = y) { this.floors.push({ x0, x1, z0, z1, y, y2 }); }
  /** Rám, sklo, okenice, truhlík a závěsy jednoho otvoru. */
  frame(dir, at, out, o, y) {
    const t = .24, X = dir === 'x', y0 = o.y0 + y, y1 = o.y1 + y, c = o.trim || '#8a6242', f = t + .07;
    const bx = (mat, c, a, b, y0, y1, off, th, q) => X ? this.box(mat, c, (a + b) / 2, y0, at + off, b - a, y1 - y0, th, q) : this.box(mat, c, at + off, y0, (a + b) / 2, th, y1 - y0, b - a, q);
    const lo = max(y0 - .05, y); bx('grain', c, o.a - .06, o.a + .04, lo, y1 + .05, 0, f); bx('grain', c, o.b - .04, o.b + .06, lo, y1 + .05, 0, f); bx('grain', c, o.a - .09, o.b + .09, y1 - .04, y1 + .08, 0, f + .03);
    if (o.y0 > .02) bx('grain', c, o.a - .12, o.b + .12, y0 - .06, y0 + .03, 0, f + .14);
    if (o.glass) {
      const n = max(1, round((o.b - o.a) / .8)), m = max(1, round((y1 - y0) / .85));
      for (let i = 1; i < n; i++) { const u = lerp(o.a, o.b, i / n); bx('grain', c, u - .02, u + .02, y0, y1, 0, .06); } for (let i = 1; i < m; i++) { const u = lerp(y0, y1, i / m); bx('grain', c, o.a, o.b, u - .016, u + .016, 0, .05); }
      bx('glass', '#fff', o.a, o.b, y0, y1, 0, .012);
    }
    this.outside(() => {
      if (o.shut) for (const [a, b] of [[o.a - .56, o.a - .1], [o.b + .1, o.b + .56]]) { bx('grain', o.shut, a, b, y0, y1, out * (t / 2 + .03), .035); for (const k of [.12, .82]) bx('grain', o.shut, a + .03, b - .03, lerp(y0, y1, k), lerp(y0, y1, k) + .07, out * (t / 2 + .06), .025); }
      if (o.flowers) { bx('grain', '#7a5437', o.a, o.b, y0 - .26, y0 - .06, out * (t / 2 + .15), .2); const n = round((o.b - o.a) / .09); for (let i = 0; i < n; i++) { const u = lerp(o.a + .06, o.b - .06, i / (n - 1)), yy = y0 - .03 + rnd() * .12, w = out * (t / 2 + .15) + rr(-.07, .09); this.ball('flat', ['#5c7d42', '#6f8f4b'][i % 2], X ? u : at + w, yy - .03, X ? at + w : u, .055); this.ball('flat', ['#d0584e', '#e8b04c', '#e9dfcf', '#c86b8c'][floor(rnd() * 4)], X ? u + .02 : at + w * 1.1, yy + .04, X ? at + w * 1.1 : u + .02, .034); } }
    });
    if (o.flowers) { const q = at + out * (t / 2 + .15); X ? this.solid(o.a, o.b, q - .1, q + .1, false, .3, y0 - .26) : this.solid(q - .1, q + .1, o.a, o.b, false, .3, y0 - .26); }
    if (o.cur) for (const s of [0, 1]) { const w = min(.34, (o.b - o.a) * .22), a = s ? o.b - w + .14 : o.a - .14, g = new THREE.PlaneGeometry(w, y1 - lo + .1, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin((p.getX(i) / w + .5) * 21) * .025); g.computeVertexNormals(); const g2 = g.clone(); g2.index.array.reverse(); g2.attributes.normal.array.forEach((v, i, q) => { q[i] = -v; }); for (const q of [g, g2]) { if (!X) q.rotateY(PI / 2); q.translate(X ? a + w / 2 : at - out * .2, (y1 + lo) / 2 + .05, X ? at - out * .2 : a + w / 2); this.add('fabric', o.cur, q); } if (!s) bx('flat', '#4a3a2e', o.a - .25, o.b + .25, y1 + .09, y1 + .115, -out * .2, .025); }
  }
  wall(dir, at, from, to, h, out, outer, inner, holes = [], y = 0, noSolid = false, upper = null) {
    const t = .24, X = dir === 'x'; if (X) { from -= t / 2; to += t / 2; } else { from += t / 2; to -= t / 2; }
    const bx = (mat, c, a, b, y0, y1, off, th) => { if (b - a < .005 || y1 - y0 < .005) return; X ? this.box(mat, c, (a + b) / 2, y0, at + off, b - a, y1 - y0, th) : this.box(mat, c, at + off, y0, (a + b) / 2, th, y1 - y0, b - a); };
    const piece = (a, b, y0, y1) => { const f = () => bx(outer[0], outer[1], a, b, y0, y1, out * t / 4, t / 2); outer[2] ? f() : this.outside(f); bx(...inner, a, b, y0, y1, -out * t / 4, t / 2); };
    let p = from; for (const o of [...holes].sort((m, n) => m.a - n.a)) { piece(p, o.a, y, y + h); piece(o.a, o.b, y, y + o.y0); if (upper) { piece(o.a, o.b, y + o.y1, upper.y0); piece(o.a, o.b, upper.y1, y + h); this.frame(dir, at, out, upper, 0); } else piece(o.a, o.b, y + o.y1, y + h); this.frame(dir, at, out, o, y); p = o.b; } piece(p, to, y, y + h);
    if (!noSolid) this.wallSolid(X, at, from, to, holes, y, h);
  }
  wallSolid(X, at, from, to, holes, y, h) { const t = .24, col = (a, b) => { if (b - a > .01) X ? this.solid(a, b, at - t / 2, at + t / 2, true, h, y) : this.solid(at - t / 2, at + t / 2, a, b, true, h, y); }; let cs = from; for (const o of [...holes].sort((m, n) => m.a - n.a)) if (o.y0 < .1 && !o.glass) { col(cs, o.a); cs = o.b; } col(cs, to); }
  /** Štítová stěna: pětiúhelník s otvory. */
  pent(dir, at, a0, a1, y, ye, yr, out, outer, inner, holes = []) {
    const t = .24, X = dir === 'x', s = new THREE.Shape([[a0, y], [a1, y], [a1, ye], [(a0 + a1) / 2, yr], [a0, ye]].map(p => new THREE.Vector2(...p)));
    for (const o of holes) { const b = y + max(o.y0, .004), e = y + o.y1; s.holes.push(new THREE.Path([[o.a, b], [o.a, e], [o.b, e], [o.b, b]].map(p => new THREE.Vector2(...p)))); }
    for (const [m, off, ext] of [[outer, out > 0 ? 0 : -t / 2, 1], [inner, out > 0 ? -t / 2 : 0, 0]]) { const g = new THREE.ExtrudeGeometry(s, { depth: t / 2, bevelEnabled: false }), u = g.attributes.uv, k = UVS[m[0]] || 1; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k); if (!X) { g.rotateY(-PI / 2); g.translate(at + off + t / 2, 0, 0); } else g.translate(0, 0, at + off); const f = () => this.add(m[0], m[1], g); ext ? this.outside(f) : f(); }
    for (const o of holes) this.frame(dir, at, out, o, y); this.wallSolid(X, at, a0, a1, holes, y, 2.4);
  }
  gable(x0, x1, z0, z1, ye, yr, over, color, inner, o = {}) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, turn = o.turn, lx = turn ? z1 - z0 : x1 - x0, lz = turn ? x1 - x0 : z1 - z0, e0 = o.e0 ?? over, e1 = o.e1 ?? over, len = lx + e0 + e1, mx = (e1 - e0) / 2;
    this.at(cx, 0, cz, turn ? PI / 2 : 0, () => {
      const a = atan2(yr - ye, lz / 2), L = (lz / 2 + over) / cos(a);
      for (const s of [1, -1]) { for (const [mat, c, th, off, sw, ext] of [['shingle', color, .1, .13, 0, 1], ['planks', inner, .06, .05, 0, 0]]) { const f = () => this.box(mat, c, mx, yr - sin(a) * L / 2 + cos(a) * off - th / 2, s * (cos(a) * L / 2 + sin(a) * off), len, th, ext ? L : L - .02, { rx: s * a, swap: sw }); ext ? this.outside(f) : f(); }
        this.outside(() => { const ez = s * (lz / 2 + over + .07), ey = yr - sin(a) * L + .02; this.cyl('metal', '#5b5148', mx, ey - len / 2, ez, .06, .06, len, { rz: PI / 2 }); for (const ex of [-1, 1]) this.box('grain', o.trim || '#6d4a31', mx + ex * len / 2, yr - sin(a) * L / 2 + cos(a) * .08 - .11, s * (cos(a) * L / 2 + sin(a) * .08), .06, .22, L + .03, { rx: s * a }); }); }
      this.outside(() => this.box('shingle', color, mx, yr + .13, 0, len, .1, .3));
      this.box('grain', '#6d4a31', mx, yr - .14, 0, len - .1, .18, .16);
      for (let i = 0, n = round(lx / 1.5); i <= n; i++) { const x = lerp(-lx / 2 + .2, lx / 2 - .2, i / n); if (o.ties) this.box('grain', '#7a5437', x, ye - .1, 0, .13, .18, lz); for (const s of [1, -1]) this.box('grain', '#7a5437', x, yr - sin(a) * L / 2 - .1 - .07, s * cos(a) * L / 2 - s * sin(a) * .1, s > 0 ? .1 : .088, .14, L - .1, { rx: s * a }); }
    });
  }
  /** Strop a podlaha patra s otvorem pro schodiště. */
  slab(x0, x1, z0, z1, y, hole, color, under, rUp, rDown) {
    const H = hole, R = H ? [[x0, x1, z0, H[2]], [x0, x1, H[3], z1], [x0, H[0], H[2], H[3]], [H[1], x1, H[2], H[3]]] : [[x0, x1, z0, z1]];
    for (const [a, b, c, d] of R) if (b - a > .01 && d - c > .01) { this.room(rUp).box('floor', color, (a + b) / 2, y - .04, (c + d) / 2, b - a, .04, d - c); this.room(rDown).box('planks', under, (a + b) / 2, y - .2, (c + d) / 2, b - a, .16, d - c); this.floor(a, b, c, d, y); }
    if (H) { this.room(rUp); for (const z of [H[2], H[3]]) this.box('grain', '#6d4a31', (H[0] + H[1]) / 2, y - .22, z, H[1] - H[0] - .06, .23, .06); for (const x of [H[0], H[1]]) this.box('grain', '#6d4a31', x, y - .225, (H[2] + H[3]) / 2, .06, .23, H[3] - H[2] + .07); }
  }
  /** Schody podél x: xb = dole, xt = nahoře; rail = z souřadnice zábradlí. */
  stairs(xb, xt, z0, z1, y0, y1, color, rail) {
    const n = round((y1 - y0) / .2), dx = (xt - xb) / n, dy = (y1 - y0) / n, cz = (z0 + z1) / 2, w = z1 - z0, a = atan2(y1 - y0, abs(xt - xb)), L = hypot(xt - xb, y1 - y0), sg = sign(xt - xb);
    for (let i = 0; i < n; i++) this.box('grain', color, xb + dx * (i + .5), y0 + dy * (i + 1) - (i === n - 1 ? .058 : .05), cz, abs(dx) + .05, .05, w - .04);
    for (const z of [z0 + .03, z1 - .03]) this.box('grain', '#6d4a31', (xb + xt) / 2, (y0 + y1) / 2 - .19, z, L, .24, .05, { rz: a * sg });
    this.floor(min(xb, xt), max(xb, xt), z0, z1, xb < xt ? y0 : y1, xb < xt ? y1 : y0);
    for (let i = 0; i < 6; i++) { const p = lerp(xb, xt, i / 6), q = lerp(xb, xt, (i + 1) / 6), l = lerp(y0, y1, i / 6), u = lerp(y0, y1, (i + 1) / 6); if (l - y0 > .05) this.solid(min(p, q), max(p, q), z0, z1, l - y0 > 1.7, l - y0 - .1, y0); if (rail != null) this.solid(min(p, q), max(p, q), rail - .03, rail + .03, false, u - l + .9, l); }
    if (rail != null) { this.box('grain', '#9a7050', (xb + xt) / 2, (y0 + y1) / 2 + .9, rail, L, .06, .07, { rz: a * sg }); for (let i = 0; i <= n; i += 2) this.box('grain', '#8a6242', xb + dx * (i + .2), y0 + dy * i, rail, .045, .95, .045); }
  }
  rail(x0, z0, x1, z1, o = {}) {
    const L = hypot(x1 - x0, z1 - z0), n = max(1, round(L / 1.6)), X = abs(x1 - x0) > abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = o.color || '#8a6242';
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), q = this.pt(x, 0, z), P = this.posts ||= []; if (P.some(p => p.distanceTo(q) < .1)) continue; P.push(q); this.box('grain', c, x, 0, z, .085, .98, .085); } X ? this.box('grain', c, cx, .98, cz, L + .14, .05, .13) : this.box('grain', c, cx, .974, cz, .118, .05, L + .118);
    if (o.bars) { const k = round(L / .13); this.box('grain', c, cx, .1, cz, X ? L : .05, .05, X ? .05 : L); for (let i = 1; i < k; i++) this.box('grain', c, lerp(x0, x1, i / k), .12, lerp(z0, z1, i / k), .026, .88, .026, { c: 0 }); }
    else for (const y of [.25, .5, .75]) this.box('grain', c, cx, y, cz, X ? L : .035, .05, X ? .035 : L);
    this.solid(min(x0, x1) - .05, max(x0, x1) + .05, min(z0, z1) - .05, max(z0, z1) + .05);
  }
  deck(x0, x1, z0, z1, color = '#a77f58', y = 0, posts = true) {
    this.box('floor', color, (x0 + x1) / 2, y - .08, (z0 + z1) / 2, x1 - x0, .08, z1 - z0); this.floor(x0, x1, z0, z1, y); this.box('grain', '#5f4531', (x0 + x1) / 2, y - .3, (z0 + z1) / 2, x1 - x0 - .1, .22, z1 - z0 - .1);
    if (posts) for (const x of [x0 + .2, x1 - .2]) for (const z of [z0 + .2, z1 - .2]) this.box('stone', '#a39a8c', x, y - 2.6, z, .34, 2.3, .34);
  }
  base(x0, x1, z0, z1, color) { this.outside(() => this.box('stone', '#a89e90', (x0 + x1) / 2, -1.6, (z0 + z1) / 2, x1 - x0 + .4, 1.56, z1 - z0 + .4)); this.box('floor', color, (x0 + x1) / 2, -.1, (z0 + z1) / 2, x1 - x0 + .2, .1, z1 - z0 + .2); this.floor(x0, x1, z0, z1); }
  step(x, z, w, d) { this.box('stone', '#b3a999', x, -.6, z, w, .45, d); this.floor(x - w / 2, x + w / 2, z - d / 2, z + d / 2, -.15); }
  /** Měkký stín pod nábytkem. */
  blob(w, d, k = 1, y = .024) { (this.blobs ||= []).push({ m: this.m.clone().multiply(new THREE.Matrix4().makeScale(w * 1.45, 1, d * 1.45).setPosition(0, y, 0)), k }); }
  board(id, x, y, z, ry, w, h, o = {}) { const p = this.pt(x, y, z), b = this.pt(0, 0, 0); this.boards.push({ id, house: this, x: p.x, y: p.y, z: p.z, lv: b.y, ry, w, h, kind: 'cork', vd: 2.6, ...o }); }
  node(id, x, z, y, ...to) { this.nodes[id] = [x, z, y]; for (const t of to) this.links.push([id, t]); }
  /** Místo pro poznámky: obal [š, v, h], odkud se na něj dívá a co s ním jde dělat. */
  place(id, x, y, z, size, vx, vz, o = {}) {
    const W = p => { const w = toWorld(this, p.x, p.z); return V(w.x, this.y + p.y, w.z); }, d = V(0, 0, 1).transformDirection(this.m), ang = atan2(d.x, d.z) + this.rot, base = this.pt(0, 0, 0).y + this.y;
    const pl = { id, region: this.key, pos: W(this.pt(o.nx ?? x, o.ny ?? y + size[1] + .42, o.nz ?? z)), v: W(this.pt(vx, 0, vz)), act: o.act, verb: o.verb };
    pl.v.y = this.key === 'venku' ? terrainY(pl.v.x, pl.v.z) : base; if (o.seat) { const s = o.seat, p = W(this.pt(s[0], s[1], s[2])); pl.seat = { x: p.x, y: p.y, z: p.z, yaw: ang + PI + (s[3] || 0), pitch: s[4] || 0, rock: o.rock, zoom: o.zoom }; }
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size)); hit.position.copy(W(this.pt(x, y + size[1] / 2, z))); hit.rotation.y = ang; hit.updateMatrixWorld(); pl.hit = hit; places.push(pl);
  }
  lamp(x, y, z, color, power, dist, id) { const p = this.pt(x, y, z), w = toWorld(this, p.x, p.z), l = { pos: V(w.x, this.y + p.y, w.z), color: new THREE.Color(color), power, dist, id, fire: false, k: 1 }; lamps.push(l); return l; }
  /** Svítící stínidlo, které jde vypnout. */
  shade(g, l) { g.applyMatrix4(this.m); const m = new THREE.Mesh(g, hook(new THREE.MeshBasicMaterial({ color: '#ffe0ae' }))); this.group.add(m); l.mesh = m; }
  flame(x, y, z, w, h, id, power = 7) { const p = this.pt(x, y, z), g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, flameMat); m.position.copy(p); m.renderOrder = 3; this.group.add(m); flames.push({ m, id, rot: this.rot }); const l = this.lamp(x, y + .5, z, '#ff8a3c', power, 8, id); l.fire = true; return l; }
  picture(kind, x, y, z, ry, w, h, frame = '#6d4a31') { this.at(x, y, z, ry, () => { this.box('grain', frame, 0, -h / 2 - .05, .02, w + .1, h + .1, .035); const g = new THREE.PlaneGeometry(w, h); g.translate(0, 0, .042); g.applyMatrix4(this.m); const m = new THREE.Mesh(g, art(kind)); m.receiveShadow = true; this.group.add(m); }); }
  finish() {
    for (const mat in this.parts) {
      const list = this.parts[mat], nV = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
      for (const [k, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aR0', 3], ['aR1', 3]]) { const a = new Float32Array(nV * sz); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, sz)); }
      const I = []; let b = 0; for (const g of list) { const n = g.attributes.position.count; if (g.index) for (const i of g.index.array) I.push(i + b); else for (let i = 0; i < n; i++) I.push(i + b); b += n; } out.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
      const me = new THREE.Mesh(out, M[mat]); me.castShadow = mat !== 'glass' && mat !== 'glow'; me.receiveShadow = mat !== 'glass'; if (mat === 'glass') me.renderOrder = 2; else this.solidMeshes = [...(this.solidMeshes || []), me]; this.group.add(me); list.forEach(g => g.dispose());
    }
    if (this.blobs) { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2); const m = new THREE.InstancedMesh(g, blobMat, this.blobs.length); this.blobs.forEach((b, i) => m.setMatrixAt(i, b.m)); m.renderOrder = 1; this.group.add(m); }
    this.parts = {};
  }
}
const blobMat = hook(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: texture(canvas(128, 128, (x, w) => { const im = x.createImageData(w, w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const u = max(0, abs(i / w - .5) * 2 - .45) / .55, v = max(0, abs(j / w - .5) * 2 - .45) / .55; im.data[(j * w + i) * 4 + 3] = 135 * (1 - smooth(0, 1, hypot(u, v))); } x.putImageData(im, 0, 0); }), false) }));
const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: U,
  vertexShader: 'varying vec2 vU;varying float vS;void main(){vU=uv;vS=modelMatrix[3][0]*3.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vU;varying float vS;uniform float uTime;${NOISE}void main(){float t=uTime*1.7+vS;float n=ns(vec2(vU.x*4.+vS,vU.y*3.-t))*.6+ns(vec2(vU.x*9.,vU.y*6.-t*1.9))*.4;
   float x=(vU.x-.5)*2.+(n-.5)*.9*vU.y;float w=.82*pow(1.-vU.y,.7)*(.75+.25*n);float d=1.-abs(x)/max(w,.01);float a=smoothstep(0.,.55,d)*smoothstep(.95,.35,vU.y+(n-.5)*.7)*smoothstep(0.,.06,vU.y);
   gl_FragColor=vec4(mix(vec3(1.,.28,.05),vec3(1.,.86,.48),smoothstep(.2,1.,d)*(1.-vU.y*.7))*a,1.);}` });

// Obrazy na zdech
const arts = {};
function art(kind) {
  return arts[kind] ||= lam({ map: texture(canvas(384, 288, (x, w, h) => {
    if (kind === 'mapa') { x.fillStyle = '#ece2c8'; x.fillRect(0, 0, w, h); const f = (a, b) => sin(a * .021 + 1) * 1.3 + cos(b * .027 + a * .011) * 1.5 + sin((a + b) * .013) * 1.1; const im = x.getImageData(0, 0, w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = f(i, j) * 2.6, k = (j * w + i) * 4, fr = v - floor(v), th = floor(v) % 5 === 0 ? .2 : .1; if (v < -5) im.data.set([150, 186, 200, 255], k); else if (v > 1) im.data.set([206, 212, 170, 255], k); if (fr < th) im.data.set([164, 112, 70, 255], k); } x.putImageData(im, 0, 0); x.strokeStyle = '#a03a2c'; x.lineWidth = 2; x.beginPath(); [[60, 210], [150, 90], [250, 170], [330, 60]].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); for (const p of [[60, 210], [150, 90], [250, 170], [330, 60]]) { x.beginPath(); x.moveTo(p[0], p[1] - 9); x.lineTo(p[0] + 8, p[1] + 6); x.lineTo(p[0] - 8, p[1] + 6); x.closePath(); x.fillStyle = '#a03a2c'; x.fill(); } x.strokeStyle = 'rgba(60,40,20,.25)'; x.lineWidth = 1; for (let i = 48; i < w; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } }
    else if (kind === 'kvet') { x.fillStyle = '#f0e8d6'; x.fillRect(0, 0, w, h); for (let k = 0; k < 5; k++) { const X = 70 + k * 62; x.strokeStyle = '#5d7550'; x.lineWidth = 4; x.beginPath(); x.moveTo(X, 260); x.quadraticCurveTo(X + rr(-22, 22), 170, X + rr(-12, 12), 90 + k % 2 * 34); x.stroke(); for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#6f8a5c' : '#88a06f'; x.beginPath(); x.ellipse(X + (i % 2 ? 13 : -13), 245 - i * 19, 15, 5, i % 2 ? -.5 : .5, 0, 7); x.fill(); } for (let i = 0; i < 9; i++) { x.fillStyle = ['#c4705c', '#d8a24f', '#8f7fa8'][k % 3]; x.beginPath(); x.ellipse(X + cos(i * .7) * 13, 88 + k % 2 * 34 + sin(i * .7) * 13, 10, 5, i * .7, 0, 7); x.fill(); } } }
    else { const P = kind === 'more' ? ['#f2cfa0', '#e6a583', '#5f8a9c', '#4a7488', '#36596d'] : ['#cfd9de', '#e9d9bd', '#93a690', '#6d876f', '#49634f']; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, P[0]); g.addColorStop(1, P[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fbeecb'; x.beginPath(); x.arc(270, 88, 24, 0, 7); x.fill(); for (let l = 0; l < 3; l++) { x.fillStyle = P[2 + l]; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, 145 + l * 40 + sin(i * .017 * (l + 1) + l * 2) * (24 - l * 5)); x.lineTo(w, h); x.fill(); } }
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 230},200,.05)`; x.fillRect(rnd() * w, rnd() * h, 3, 2); }
  }), false) });
}
/* ───── Nábytek (stojí v počátku, čelem k +z) ───── */
const F = {
  leg(h, x, z, H, c = '#6d4a31') { h.cyl('grain', c, x, 0, z, .032, .02, H, { seg: 10 }); },
  table(h, w, d, c = '#96683f', H = .74) { h.blob(w, d, .7); h.box('grain', c, 0, H - .045, 0, w, .045, d, { c: .014 }); for (const x of [-1, 1]) for (const z of [-1, 1]) h.box('grain', c, x * (w / 2 - .07), 0, z * (d / 2 - .07), .065, H - .045, .065); h.box('grain', c, 0, H - .14, 0, w - .16, .095, d - .16); h.solid(-w / 2, w / 2, -d / 2, d / 2); },
  desk(h, w, d, c = '#8d5f3a') { F.table(h, w, d, c); for (const s of [-1, 1]) { h.box('grain', c, s * (w / 2 - .25), .4, 0, .4, .3, d - .1); for (const y of [.44, .58]) { h.box('grain', '#a87a50', s * (w / 2 - .24), y, d / 2 - .04, .35, .11, .03); h.ball('metal', '#c9a457', s * (w / 2 - .24), y + .055, d / 2 - .013, .014); } } },
  chair(h, c = '#8a5f3c', s = '#7d8a78') { h.blob(.5, .5, .7); for (const x of [-.2, .2]) { h.box('grain', c, x, 0, .19, .042, .44, .042); h.box('grain', c, x, 0, -.2, .042, .96, .042, { rx: -.06 }); h.box('grain', c, x, .2, 0, .025, .035, .36); } h.box('grain', c, 0, .42, 0, .46, .035, .45); h.box('fabric', s, 0, .45, 0, .42, .06, .41); for (const y of [.6, .72, .85]) h.box('grain', c, 0, y, -.21 - y * .03, .38, .07, .022); h.solid(-.24, .24, -.24, .24); },
  pillow(h, c, x, y, z, ry = 0, rx = -.35, s = .44) { const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = v => sign(v) * Math.pow(abs(v), .55); p.setXYZ(i, q(p.getX(i)) * s / 2, q(p.getY(i)) * s * .46, p.getZ(i) * .1); } g.computeVertexNormals(); g.rotateX(rx); g.rotateY(ry); g.translate(x, y + s * .42, z); h.add('fabric', c, g); },
  sofa(h, w, c, c2 = c) {
    h.blob(w, .95); h.box('fabric', c, 0, .13, -.02, w, .24, .88, { c: .05 }); h.box('fabric', c, 0, .3, -.37, w - .1, .6, .2, { rx: -.14, c: .08 });
    for (const s of [-1, 1]) { h.box('fabric', c, s * (w / 2 - .09), .14, .01, .2, .42, .9, { c: .07 }); h.cyl('fabric', c, s * (w / 2 - .09), .54 - .44, .01, .115, .115, .88, { rx: PI / 2, seg: 16 }); for (const z of [-.36, .36]) h.cyl('grain', '#5d4029', s * (w / 2 - .14), 0, z, .03, .018, .14); }
    const n = max(1, round((w - .4) / .75)), cw = (w - .4) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + .2 + cw * (i + .5); h.box('fabric', c2, x, .36, .07, cw - .012, .17, .74, { c: .06 }); h.box('fabric', c2, x, .5, -.24, cw - .03, .42, .17, { rx: -.2, c: .075 }); } h.solid(-w / 2, w / 2, -.5, .46);
  },
  /** Ušák: vysoké opěradlo a „uši“. */
  wing(h, c) { F.sofa(h, .94, c); h.box('fabric', c, 0, .72, -.42, .78, .46, .17, { rx: -.14, c: .08 }); for (const s of [-1, 1]) h.box('fabric', c, s * .39, .56, -.27, .11, .56, .32, { c: .05, rx: -.1 }); },
  bench(h, w, c = '#9a7050') { h.blob(w, .5, .7); for (let i = 0; i < 4; i++) h.box('grain', c, 0, .42, -.18 + i * .12, w, .035, .105); for (let i = 0; i < 3; i++) h.box('grain', c, 0, .58 + i * .13, -.27 - i * .022, w, .1, .03, { rx: -.16 }); for (const x of [-w / 2 + .14, w / 2 - .14]) { h.box('grain', '#6d4a31', x, 0, .16, .07, .42, .07); h.box('grain', '#6d4a31', x, 0, -.25, .07, .98, .06, { rx: -.12 }); h.box('grain', '#6d4a31', x, .355, -.035, .054, .07, .46); h.box('grain', c, x, .62, 0, .075, .035, .46); h.box('grain', '#6d4a31', x, .42, .17, .05, .2, .05); } h.solid(-w / 2, w / 2, -.34, .26); },
  rocker(h) { const c = '#8a5a36'; h.blob(.7, .8, .8); for (const s of [-.27, .27]) { const g = new THREE.TorusGeometry(1.15, .022, 6, 14, .85); g.rotateZ(-PI / 2 - .425); g.rotateY(PI / 2); g.translate(s, 1.17, .02); h.add('grain', c, g); h.box('grain', c, s, .06, .2, .04, .56, .04); h.box('grain', c, s, .05, -.22, .04, 1.05, .04, { rx: -.2 }); h.box('grain', c, s, .6, .03, .06, .03, .5); } h.box('grain', c, 0, .36, 0, .54, .035, .48); for (let i = 0; i < 6; i++) h.box('grain', c, -.2 + i * .08, .42, -.27, .03, .66, .018, { rx: -.2 }); h.box('grain', c, 0, 1.02, -.36, .56, .11, .03, { rx: -.2 }); h.box('fabric', '#a9553f', 0, .39, .02, .48, .07, .44); h.solid(-.33, .33, -.42, .4); },
  shelf(h, w, H, rows, fill = .85, c = '#8d6240') {
    const d = .32; h.blob(w, d, .8); h.box('grain', '#6f4c31', 0, 0, -d / 2 + .018, w - .01, H - .01, .03); for (const s of [-1, 1]) h.box('grain', c, s * (w / 2 - .02), 0, 0, .04, H, d); h.box('grain', c, 0, H, 0, w + .06, .05, d + .05); h.box('grain', c, 0, 0, .01, w - .02, .07, d);
    const pal = ['#8a4a3d', '#48686c', '#b0925c', '#667552', '#cdbd9d', '#564c66', '#9a6646', '#3a4f61', '#bd7a58', '#dbd0bb'], sh = (H - .06) / rows; for (let r = 0; r <= rows; r++) h.box('grain', c, 0, r === rows ? H - .04 : .06 + r * (H - .1) / rows, 0, w - .06, .03, d - .01, { c: 0 });
    for (let r = 0; r < rows; r++) for (let x = -w / 2 + .06; x < w / 2 - .12;) {
      const y = .09 + r * (H - .1) / rows; if (rnd() > fill) { const k = rnd(); if (x < w / 2 - .32) { if (k < .25) h.lathe('flat', ['#a9694a', '#77897c', '#cfc3a8'][r % 3], x + .12, y, 0, [[0, 0], [.05, 0], [.075, .07], [.035, .15], [.045, .18]], 12); else if (k < .5) for (let i = 0; i < 3; i++) h.box('flat', pal[(r * 3 + i) % 10], x + .14, y + i * .036, 0, .23, .034, .17, { ry: rr(-.2, .2), c: 0 }); } x += .3; continue; }
      const n = 3 + floor(rnd() * 5), col = pal[floor(rnd() * 10)]; for (let i = 0; i < n && x < w / 2 - .1; i++) { const bw = rr(.024, .055), bh = min(sh - .08, rr(.2, .29)); const bz = .02 + rr(-.02, .02); h.box('flat', rnd() < .4 ? col : pal[floor(rnd() * 10)], x + bw / 2, y, bz, bw - .003, bh, .2, { c: 0 }); if (bw > .04) h.box('metal', '#c9a457', x + bw / 2, y + bh * .72, bz + .102, bw - .008, .012, .01, { c: 0 }); x += bw; }
    } h.solid(-w / 2, w / 2, -d / 2, d / 2, H > 1.5, H);
  },
  rug(h, w, d, c, c2) { const b = [c, c2, c, c2, c]; b.forEach((k, i) => { const e = [0, .12, .2, .42, .5][i]; if (w > e * 2 && d > e * 2) h.box('fabric', k, 0, 0, 0, w - e * 2, .01 + .003 * i, d - e * 2, { c: .002 }); }); for (let i = 0, n = round(d / .07); i < n; i++) for (const s of [-1, 1]) h.box('fabric', c2, s * (w / 2 + .03), 0, -d / 2 + (i + .5) * d / n, .07, .008, .02, { c: 0 }); },
  roundRug(h, r, c, c2) { [[r, c], [r * .88, c2], [r * .82, c], [r * .5, c2], [r * .45, c]].forEach(([q, k], i) => h.cyl('fabric', k, 0, 0, 0, q, q, .01 + .003 * i, { seg: 40, uv: 6 })); },
  floorLamp(h, id, power = 10) { h.blob(.34, .34, .7); h.cyl('metal', '#40352c', 0, 0, 0, .14, .17, .03, { seg: 20 }); h.cyl('metal', '#40352c', 0, .03, 0, .013, .013, 1.45); const l = h.lamp(0, 1.52, 0, '#ffb870', power, 9, id), g = new THREE.CylinderGeometry(.14, .24, .3, 24, 1, true); g.translate(0, 1.57, 0); h.shade(g, l); h.solid(-.14, .14, -.14, .14, false, 1.6); },
  tableLamp(h, id, power = 6) { h.lathe('flat', '#6f8580', 0, 0, 0, [[0, 0], [.07, 0], [.08, .05], [.03, .13], [.05, .2], [.012, .25], [.012, .32]], 16); const l = h.lamp(0, .42, 0, '#ffbe7a', power, 7, id), g = new THREE.CylinderGeometry(.075, .15, .19, 20, 1, true); g.translate(0, .4, 0); h.shade(g, l); },
  pendant(h, y, top, power, dist = 11) { h.cyl('flat', '#3a3029', 0, y + .24, 0, .007, .007, top - y - .24, { seg: 6 }); h.lathe('metal', '#4d5a50', 0, y, 0, [[.26, .04], [.24, .1], [.13, .2], [.05, .25], [.02, .28]], 26); h.lathe('flat', '#e9dcc0', 0, y, 0, [[.02, .27], [.05, .24], [.125, .19], [.235, .09], [.255, .04]], 26); const l = h.lamp(0, y - .08, 0, '#ffbe78', power, dist), g = new THREE.SphereGeometry(.075, 14, 10); g.translate(0, y + .08, 0); h.shade(g, l); },
  lantern(h, power, dist = 8) { for (const s of [-1, 1]) for (const t of [-1, 1]) h.box('metal', '#332b25', s * .07, 0, t * .07, .014, .24, .014, { c: 0 }); h.box('metal', '#332b25', 0, -.015, 0, .19, .02, .19); h.cyl('metal', '#332b25', 0, .24, 0, .03, .13, .08, { seg: 4 }); const l = h.lamp(0, .1, 0, '#ffb56b', power, dist), g = new THREE.CylinderGeometry(.045, .055, .17, 10); g.translate(0, .1, 0); h.shade(g, l); },
  plant(h, s = 1, kind = 0) {
    if (s >= .8) h.solid(-.15 * s, .15 * s, -.15 * s, .15 * s);
    h.blob(.4 * s, .4 * s, .8); h.lathe('flat', kind ? '#d8cdb8' : '#a9694a', 0, 0, 0, [[0, 0], [.12 * s, 0], [.17 * s, .24 * s], [.185 * s, .25 * s], [.185 * s, .29 * s], [.15 * s, .29 * s], [.14 * s, .25 * s], [0, .25 * s]], 18);
    for (let i = 0; i < 20; i++) { const L = rr(.45, .85) * s, wd = (kind ? .1 : .05) * s, n = 5, P = [], Q = [], T = [], I = [], bend = rr(.4, 1.5); for (let j = 0; j <= n; j++) { const t = j / n, a = bend * t, y = L * sin(max(.2, PI / 2 - a * .6)) * t, z = L * t * t * bend * .55, w = wd * sin(PI * min(.97, t * .9 + .08)); P.push(-w / 2, y, z, w / 2, y, z); Q.push(0, .6, -.8, 0, .6, -.8); T.push(0, t, 1, t); if (j) { const k = j * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1, k, k - 1, k - 2, k + 1, k - 1, k); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.rotateX(rr(0, .3)); g.rotateY(i * 2.4); g.translate(0, .24 * s, 0); h.add('flat', ['#5b7d48', '#6f9152', '#4a6b43'][i % 3], g); }
  },
  books(h, n) { let y = 0; for (let i = 0; i < n; i++) { const t = rr(.025, .045), r = rr(-.4, .4), w = rr(.2, .26); h.box('flat', '#e6dcc6', .004, y + .004, 0, w - .008, t - .008, .15, { ry: r, c: 0 }); for (const q of [0, t - .005]) h.box('flat', ['#8a4a3d', '#48686c', '#c9b99a', '#667552'][i % 4], 0, y + q, 0, w, .005, .165, { ry: r, c: 0 }); y += t; } },
  mug(h, c = '#d8cdb8') { h.lathe('flat', c, 0, 0, 0, [[0, 0], [.032, 0], [.04, .02], [.041, .09], [.036, .09], [.034, .02], [0, .015]], 16); const g = new THREE.TorusGeometry(.026, .006, 6, 10, PI); g.rotateZ(-PI / 2); g.translate(.04, .05, 0); h.add('flat', c, g); },
  bed(h, w, L, c, c2) { const o = '#8a5f3c'; h.blob(w, L); h.box('grain', o, 0, .14, 0, w, .18, L); for (const s of [-1, 1]) for (const z of [-1, 1]) h.box('grain', o, s * (w / 2 - .05), 0, z * (L / 2 - .05), .09, z < 0 ? 1.12 : .5, .09); h.box('grain', o, 0, .35, -L / 2 + .05, w - .1, .66, .045); h.box('grain', o, 0, 1.04, -L / 2 + .05, w + .02, .07, .105); h.box('grain', o, 0, .2, L / 2 - .05, w - .1, .25, .04); h.box('fabric', '#efe7d8', 0, .3, 0, w - .08, .24, L - .14, { c: .06 }); h.box('fabric', c, 0, .47, .28, w + .02, .13, L - .72, { c: .06 }); h.box('fabric', c2, 0, .56, L / 2 - .42, w + .05, .075, .5, { c: .035 }); h.box('fabric', '#f4eee2', 0, .555, -L / 2 + .72, w + .01, .06, .22, { c: .028 }); for (const s of [-1, 1]) F.pillow(h, '#f6f0e4', s * w * .24, .45, -L / 2 + .36, 0, -1.05, .56); F.pillow(h, c2, 0, .5, -L / 2 + .52, .1, -.75, .4); h.solid(-w / 2, w / 2, -L / 2, L / 2); },
  dresser(h, w, H, d, rows, cols, c = '#8a5f3c') { h.blob(w, d); h.box('grain', c, 0, .08, 0, w, H - .11, d); h.box('grain', c, 0, H - .035, 0, w + .05, .035, d + .04); for (const s of [-1, 1]) for (const z of [-1, 1]) h.cyl('grain', '#5d4029', s * (w / 2 - .06), 0, z * (d / 2 - .06), .03, .02, .08); const rh = (H - .16) / rows, cw = (w - .06) / cols; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const x = -w / 2 + .03 + cw * (k + .5), y = .1 + rh * r; h.box('grain', '#a37a52', x, y, d / 2 + .005, cw - .03, rh - .025, .022); for (const s of cw > .5 ? [-1, 1] : [0]) h.ball('metal', '#c9a457', x + s * cw * .27, y + rh / 2, d / 2 + .028, .016); } h.solid(-w / 2, w / 2, -d / 2, d / 2, false, H); },
  stove(h, id) { h.blob(.8, .7); h.box('stone', '#8f8579', 0, 0, 0, 1, .04, .95); for (const s of [-1, 1]) for (const z of [-1, 1]) h.box('metal', '#24211f', s * .2, .04, z * .17, .05, .16, .05); h.box('metal', '#2c2826', 0, .18, 0, .56, .62, .48, { c: .03 }); h.box('metal', '#383330', 0, .8, 0, .64, .04, .56); h.box('flat', '#120d0b', 0, .34, .235, .38, .3, .02); for (const [x, y, w, H] of [[0, .3, .46, .04], [0, .64, .46, .04], [-.2, .301, .04, .378], [.2, .301, .04, .378]]) h.box('metal', '#4a433d', x, y, .25, w, H, w < .1 ? .04 : .03); h.ball('metal', '#c9a457', .24, .48, .275, .02); h.cyl('metal', '#2c2826', 0, .84, -.08, .075, .075, 3.4, { seg: 16 }); h.flame(0, .34, .262, .34, .3, id, 6); h.at(.05, .84, .1, .4, () => { h.lathe('metal', '#5e7d78', 0, 0, 0, [[0, 0], [.1, 0], [.115, .06], [.08, .14], [.02, .16], [.015, .19], [0, .19]], 18); }); h.solid(-.42, .42, -.4, .42, false, 1.1); },
  logs(h, w, H) { for (let y = 0, r = 0; y < H; r++) { const q = .075; for (let x = -w / 2 + q + (r % 2) * q; x < w / 2; x += q * 2.05) { h.cyl('grain', '#6d5138', x, y - .26 + q, 0, q * rr(.85, 1), q * rr(.85, 1), .52, { rx: PI / 2, seg: 8 }); h.cyl('grain', '#d6b484', x, y - .265 + q, 0, q * .7, q * .7, .54, { rx: PI / 2, seg: 8 }); } y += q * 1.8; } h.solid(-w / 2, w / 2, -.28, .28, false, H); },
};

const houses = {};
/* ═════ Dům 1: srub s vyhlídkovou věží ═════ */
{
  const h = houses.geo = new House('geo', B.geo), W = 2.7, L1 = 3.1, L2 = 6.2, out = ['planks', '#a9784e'], inn = ['planks', '#d9b890'], R = [-3.88, 4.88, 0, 4.4, -3.38, 3.38], T0 = [5.12, 9.28, 0, 2.9, -2.08, 2.08], T1 = [5.12, 9.28, L1, L2 - .2, -2.08, 2.08];
  h.R = 17; h.room(R); h.base(-4, 5, -3.5, 3.5, '#bd9468');
  h.wall('x', -3.5, -4, 5, W, -1, out, inn); h.wall('x', 3.5, -4, 5, W, 1, out, inn, [{ a: 1.5, b: 2.9, y0: 0, y1: 2.15 }, { a: -3.1, b: .6, y0: .85, y1: 2.2, glass: 1, cur: '#c9b48c', flowers: 1 }]);
  h.wall('z', 5, -3.5, 3.5, W, 1, out, inn, [{ a: -.25, b: 1.1, y0: 0, y1: 2.15 }]); h.wall('z', -4, -3.5, 3.5, W, -1, out, inn, [{ a: -.3, b: 2.3, y0: 0, y1: 2.25 }]);
  h.gable(-7.4, 5, -3.5, 3.5, W, 4.5, .75, '#75695e', '#cda87c', { e1: .02, ties: 1 });
  for (const x of [-4, 5]) h.pent('z', x, -3.6, 3.6, W, W + .02, 4.44, x < 0 ? -1 : 1, out, inn);
  h.room(null);
  for (const x of [-4.02, 5.02]) for (const z of [-3.52, 3.52]) for (let i = 0; i < 9; i++) h.cyl('grain', i % 2 ? '#8a5f3c' : '#7a5437', x, i * .3 - (i % 2 ? .28 : .28), z, .135, .135, .72, i % 2 ? { rx: PI / 2, seg: 10 } : { rz: PI / 2, seg: 10 });
  h.deck(-9.2, -4.1, -4.4, 6.6); h.deck(-4.1, 5.24, 3.6, 6.6); for (const z of [-3.4, 3.4]) { h.cyl('grain', '#7a5437', -7.3, 0, z, .1, .12, W); h.solid(-7.4, -7.2, z - .1, z + .1, true); for (const s of [-1]) h.box('grain', '#7a5437', -7.3, 2.1, z - sign(z) * .35, .1, .8, .1, { rx: sign(z) * .8 }); } h.box('grain', '#7a5437', -7.3, W - .14, 0, .16, .18, 7.06);
  h.rail(-9.1, -4.3, -9.1, 6.5); h.rail(-9.1, -4.3, -4.2, -4.3); h.rail(-9.1, 6.5, 1.1, 6.5); h.rail(3.3, 6.5, 5.06, 6.5); h.rail(5.06, 3.75, 5.06, 6.5); h.step(2.2, 6.95, 2.4, .8);
  // věž: kamenné přízemí, dřevěná mapovna, otevřená vyhlídka
  const st = ['stone', '#b5aa9a'], sin_ = ['plaster', '#e3d5bd'];
  h.room(T0); h.base(5.2, 9.4, -2.2, 2.2, '#a98660'); h.floor(4.9, 5.3, -2.1, 2.1); h.wall('x', -2.2, 5.1, 9.4, L1 - .2, -1, st, sin_, [{ a: 6.6, b: 7.3, y0: 1.6, y1: 2.3, glass: 1 }]); h.wall('x', 2.2, 5.1, 9.4, L1 - .2, 1, st, sin_, [{ a: 6.7, b: 7.7, y0: .95, y1: 2.1, glass: 1, cur: '#a9826a' }]); h.wall('z', 9.4, -2.2, 2.2, L1 - .2, 1, st, sin_, [{ a: -.5, b: .6, y0: .95, y1: 2.1, glass: 1 }]);
  h.stairs(8.6, 5.75, -2.08, -1.12, 0, L1, '#b98f63', -1.12); h.slab(5.12, 9.28, -2.08, 2.08, L1, [5.75, 8.6, -2.08, -1.12], '#b58a5f', '#c9a477', T1, T0);
  h.outside(() => { for (const z of [-2.3, 2.3]) h.box('grain', '#6d4a31', 7.24, L1 - .24, z, 4.48, .3, .12); h.box('grain', '#6d4a31', 9.54, L1 - .24, 0, .12, .3, 4.72); }); // věnec jen po obvodu, uvnitř je schodiště
  h.room(T1); const big = (a, b) => ({ a, b, y0: .9, y1: 2.2, glass: 1 }); for (const [d, at, f, t, o, ho] of [['x', -2.2, 5.1, 9.4, -1, [big(6, 8.6)]], ['x', 2.2, 5.1, 9.4, 1, []], ['z', 9.4, -2.2, 2.2, 1, [big(-1.2, 1.2)]], ['z', 5.03, -2.2, 2.2, -1, [{ a: -.9, b: .9, y0: 1.75, y1: 2.5, glass: 1 }]]]) h.wall(d, at, f, t, L2 - L1 - .2, o, ['planks', '#94683f'], inn, ho, L1);
  h.outside(() => { for (const x of [5.06, 9.4]) for (const z of [-2.2, 2.2]) { h.box('grain', '#6d4a31', x, L1, z, .28, 2.9, .28); h.box('grain', '#6d4a31', x + (x > 7 ? .3 : -.3), L2 - .95, z + sign(z) * .3, .1, .95, .1, { rx: sign(z) * .5, rz: (x > 7 ? -1 : 1) * .5 }); } });
  h.stairs(5.8, 8.65, 1.12, 2.08, L1, L2, '#b98f63', 1.12); h.slab(4.4, 10, -2.8, 2.8, L2, [5.8, 8.65, 1.12, 2.08], '#a77f58', '#c9a477', null, T1); h.room(null);
  h.at(0, L2, 0, 0, () => {
    h.rail(4.5, -2.7, 9.9, -2.7); h.rail(4.5, 2.7, 9.9, 2.7); h.rail(4.5, -2.7, 4.5, 2.7); h.rail(9.9, -2.7, 9.9, 2.7); h.rail(5.8, 1.08, 8.65, 1.08); h.rail(5.74, 1.08, 5.74, 2.08);
    for (const x of [4.55, 9.85]) for (const z of [-2.65, 2.65]) h.box('grain', '#7a5437', x, 0, z, .16, 2.5, .16);
    h.box('planks', '#c9a477', 7.2, 2.45, 0, 5.9, .06, 5.9); for (const s of [-1, 1]) { h.box('grain', '#6d4a31', 7.2, 2.36, s * 2.7, 6, .14, .14); h.box('grain', '#6d4a31', 7.2 + s * 2.7, 2.366, 0, .128, .128, 5.86); }
    { const g = new THREE.ConeGeometry(4.75, 2.1, 4, 1, true).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14, u.getY(i) * 2.4); g.rotateY(PI / 4); g.translate(7.2, 3.55, 0); g.computeVertexNormals(); h.add('shingle', '#75695e', g); } h.cyl('metal', '#c9a457', 7.2, 4.5, 0, .012, .02, 1, {}); h.box('metal', '#c9a457', 7.4, 5.25, 0, .5, .12, .012, { c: 0 }); h.ball('metal', '#c9a457', 7.2, 4.75, 0, .07);
    h.at(5.6, 0, -1.3, -PI / 2, () => { // dalekohled míří do údolí
      h.blob(.8, .8, .6); for (let i = 0; i < 3; i++) h.at(0, 0, 0, i * 2.094 + .5, () => h.box('grain', '#b98352', 0, -.02, .2, .045, 1.25, .03, { rx: -.3 })); h.cyl('metal', '#4a433d', 0, 1.18, 0, .05, .07, .12); h.cyl('metal', '#c9a457', 0, 1.0, .1, .052, .045, .78, { rx: PI / 2 - .06, seg: 18 }); h.cyl('flat', '#2e2926', 0, 1.33, .5, .062, .062, .14, { rx: PI / 2 - .06, seg: 18 }); h.cyl('flat', '#2e2926', 0, 1.32, -.32, .03, .03, .1, { rx: PI / 2, seg: 12 }); h.solid(-.25, .25, -.25, .25, false, 1.4);
      h.place('gp7', 0, 0, .1, [.6, 1.5, .9], 0, -.95, { seat: [0, 1.62, .75, 0, -.07], zoom: 17, verb: 'Podívat se dalekohledem' }); });
    h.at(7.7, 0, -2.25, 0, () => { F.bench(h, 1.7); h.place('gp8', 0, 0, 0, [1.7, .95, .6], 0, 1.1, { seat: [0, 1.17, .05], verb: 'Sednout si' }); });
    h.at(9.3, 0, -.9, 0, () => F.plant(h, 1)); h.at(9.5, 1.9, 2.3, 0, () => F.lantern(h, 6));
  });
  // mapovna v 1. patře věže
  h.room(T1); h.at(0, L1, 0, 0, () => {
    h.rail(5.75, -1.08, 8.6, -1.08); h.rail(8.65, -2.02, 8.65, -1.08);
    h.at(8.98, 0, .05, -PI / 2, () => { F.table(h, 1.7, .56); h.box('flat', '#ece3cf', 0, .742, 0, .9, .004, .46, { c: 0 }); h.box('flat', '#b9c79c', -.1, .744, .02, .5, .004, .3, { c: 0, ry: .1 }); h.at(.6, .74, 0, 0, () => F.tableLamp(h, null, 5)); h.at(-.62, .74, .05, .4, () => F.books(h, 4)); h.cyl('metal', '#c9a457', .28, .745, .12, .045, .045, .018); h.place('gp6', 0, 0, 0, [1.7, 1.15, .6], 0, 1.75, { seat: [0, 1.18, .62, PI], verb: 'Sednout si k mapám', ny: 1.5 }); });
    h.at(8.32, 0, .05, PI / 2, () => F.chair(h)); h.at(6.9, 0, .2, 0, () => F.rug(h, 1.8, 1.2, '#4f6a6a', '#d9c8a6'));
    h.at(6.9, 0, 0, 0, () => F.pendant(h, 2.0, 2.9, 7, 7));
  });
  h.room(T0); h.at(9.02, 0, 1.55, -PI / 2, () => F.dresser(h, .9, .85, .42, 3, 1)); h.at(9.0, .85, 1.5, 0, () => F.lantern(h, 6)); for (let i = 0; i < 5; i++) h.cyl('flat', ['#e6dcc6', '#d9cba8'][i % 2], 5.35 + (i % 3) * .1, 0, 1.75 + floor(i / 3) * .12, .035, .035, rr(.8, 1.1)); h.at(5.4, 0, 1.8, 0, () => h.cyl('grain', '#8a5f3c', .05, 0, .02, .2, .17, .42, { open: 0 })); h.solid(5.15, 5.7, 1.55, 2.05); h.picture('mapa', 8.45, 1.55, 2.06, PI, .8, .6);
  // hlavní místnost
  h.room(R);
  h.at(4.25, 0, -2.3, -PI / 2, () => {
    F.desk(h, 1.7, .95);
    h.at(-.35, .74, 0, .5, () => { for (let i = 0; i < 3; i++) h.at(0, 0, 0, i * 2.094, () => h.box('grain', '#c99a55', 0, -.02, .1, .022, .34, .016, { rx: -.5 })); h.cyl('metal', '#3c3f42', 0, .29, 0, .055, .055, .015); h.cyl('metal', '#5a5f63', 0, .305, 0, .04, .045, .02); for (const s of [-1, 1]) h.box('flat', '#d9b13b', s * .042, .325, 0, .018, .13, .05); h.box('flat', '#e8e3d6', 0, .325, 0, .066, .03, .055); h.cyl('flat', '#2e3134', 0, .345, 0, .024, .024, .11, { rx: PI / 2 }); h.box('flat', '#43484c', 0, .455, 0, .1, .012, .014); });
    h.at(.3, .742, .1, .2, () => { h.box('flat', '#ece3cf', 0, 0, 0, .5, .004, .36, { c: 0 }); h.box('flat', '#b9c79c', 0, .002, 0, .42, .004, .28, { c: 0 }); h.box('flat', '#8fb0bb', .06, .004, 0, .05, .004, .27, { ry: .4, c: 0 }); }); h.at(.65, .74, -.28, 0, () => F.mug(h, '#6f8a8c')); h.at(-.7, .74, -.3, 0, () => F.tableLamp(h, null, 5)); h.box('grain', '#c9a457', .1, .745, .36, .5, .008, .035, { ry: .1 });
    h.place('gp1', 0, 0, 0, [1.7, 1.2, 1], 0, 1.5, { ny: 1.55 });
  });
  h.at(-3.32, 0, -1.45, PI / 2, () => { F.stove(h, 'gp3'); h.place('gp3', 0, 0, 0, [.8, 1.2, .8], .1, 1.6, { act: 'fire', ny: 1.55, nx: .1, nz: .2 }); }); chimneys.push([h, -3.4, 5.1, -1.45, 'gp3']); h.outside(() => h.cyl('metal', '#2c2826', -3.4, 3.6, -1.45, .1, .1, 1.4)); h.at(-3.4, 0, -.62, PI / 2, () => F.logs(h, .5, .42));
  h.at(-1.25, 0, 3.08, PI, () => { h.blob(3.4, .5); h.box('grain', '#96683f', 0, .4, 0, 3.4, .05, .5); h.box('grain', '#7a5437', 0, 0, .02, 3.3, .4, .42); for (let i = 0; i < 4; i++) { h.box('grain', '#96683f', -1.24 + i * .825, .05, .24, .76, .31, .02); } h.box('fabric', '#8a9a84', 0, .45, .01, 3.3, .08, .46, { c: .03 }); F.pillow(h, '#c08a5a', -1.35, .5, -.08, .2); F.pillow(h, '#d9c8a6', -1.0, .5, -.02, -.2); F.pillow(h, '#5f7d80', 1.35, .5, -.08, -.1); h.solid(-1.7, 1.7, -.3, .27); h.place('gp2', 0, 0, 0, [3.4, .7, .6], .3, 1.35, { seat: [.3, 1.2, .1], verb: 'Sednout si', ny: 1.25 }); });
  h.at(.4, 0, .1, 0, () => F.rug(h, 2.9, 2, '#a9654d', '#dccbaa')); h.at(.4, 0, 0, 0, () => F.pendant(h, 2.05, 4.4, 11)); h.picture('hory', -.2, 1.65, -3.37, 0, .8, .6); h.picture('mapa', 3.55, 1.7, -3.37, 0, 1.2, .9);
  h.at(3.95, 0, 3.36, PI, () => { h.box('grain', '#8a5f3c', 0, 1.6, 0, 1.5, .1, .03); for (let i = 0; i < 5; i++) h.cyl('metal', '#c9a457', -.6 + i * .3, 1.6, .05, .012, .012, .09, { rx: PI / 2 }); h.box('fabric', '#c9a23f', -.42, .72, .1, .46, .9, .12, { c: .05 }); h.box('fabric', '#5f7355', .2, .8, .1, .42, .82, .12, { c: .05 }); h.at(.35, 0, .3, .2, () => { h.box('fabric', '#8d4f3a', 0, 0, 0, .36, .5, .24, { c: .08 }); h.box('fabric', '#6f3d2d', 0, .06, .14, .26, .22, .08, { c: .035 }); h.box('fabric', '#6f3d2d', 0, .42, .02, .34, .12, .26, { c: .05 }); h.solid(-.2, .2, -.15, .2); }); for (const s of [0, .13]) h.box('flat', '#4a3526', -.55 + s, 0, .2, .1, .24, .26, { c: .03 }); h.place('gp5', 0, 0, .15, [1.5, 1.7, .4], .55, 1.4, { ny: 2.0 }); });
  h.room(null);
  const pole = (x, z, rz, rx, H, w, a, b, n) => { for (let i = 0; i < n; i++) { const m = block(w, H / n, w * .8, 0); m.translate(0, H / n * (i + .5), 0); m.rotateX(rx); m.rotateZ(rz); m.translate(x, 0, z); h.add('flat', i % 2 ? a : b, m); } };
  pole(-4.62, -3.15, -.16, 0, 2.2, .035, '#c4483a', '#efe8da', 8); pole(-4.6, -2.95, -.13, .03, 2.5, .07, '#e9dcc0', '#d8a860', 10); h.room(R); pole(-3.45, -3.05, .13, -.03, 2, .032, '#efe8da', '#c4483a', 8); h.room(null);
  h.solid(-4.8, -4.4, -3.3, -2.8); h.at(-4.75, 0, 3.05, .15, () => { h.box('grain', '#a77f58', 0, 0, 0, .62, .03, .36); for (const s of [-1, 1]) { h.box('grain', '#b98f63', 0, .03, s * .17, .62, .2, .02); h.box('grain', '#b98f63', s * .3, .03, 0, .02, .2, .34); } for (let i = 0; i < 11; i++) h.box('grain', '#d9b98a', -.24 + (i % 6) * .095, .03, -.08 + floor(i / 6) * .15, .035, rr(.3, .4), .035, { rx: rr(-.1, .1), rz: rr(-.1, .1) }); h.solid(-.36, .36, -.22, .22); });
  h.at(-5.45, 0, 2.95, .7, () => { h.cyl('grain', '#b98352', 0, .02, 0, .075, .075, .2, { rz: PI / 2 }); h.cyl('grain', '#d9b98a', 0, -.02, .24, .016, .018, .46, { rx: PI / 2 }); });
  h.at(-8.3, 0, 3.6, -PI / 2, () => { F.bench(h, 1.9); h.place('gp4', 0, 0, 0, [1.9, 1, .7], 0, -1.35, { seat: [0, 1.17, .05], verb: 'Sednout si' }); }); h.at(-8.15, 0, -2.5, -PI / 2 + .25, () => { F.rocker(h); h.place('gp9', 0, 0, 0, [.7, 1.1, .85], .95, -.5, { seat: [0, 1.17, 0], rock: .035, verb: 'Houpat se v křesle' }); });
  h.at(-8.65, 0, -3.8, 0, () => F.plant(h, 1.2)); h.solid(-8.85, -8.45, -4, -3.6); h.at(4.6, 0, 4.1, 0, () => F.plant(h, 1.1, 1)); h.at(-1.5, 0, 3.98, 0, () => F.logs(h, 2.6, .7)); h.at(-4.35, 1.95, .0 - .6, 0, () => F.lantern(h, 6)); h.at(1.2, 1.9, 3.75, 0, () => F.lantern(h, 5));
  h.board('g1', -2, 1.55, -3.38, 0, 1.9, 1.25); h.board('g2', 1.6, 1.55, -3.38, 0, 1.9, 1.25); h.board('g3', 4.88, 1.55, 2.3, -PI / 2, 1.15, .85, { kind: 'slate', vd: 2.2 }); h.board('g4', -4.12, 1.52, -1.75, -PI / 2, 1.75, 1.15);
  h.node('out', ...DOOR.geo, 0); h.node('step', 2.2, 5.3, 0, 'out'); h.node('in', 2.2, 2.4, 0, 'step'); h.node('hub', 1.3, .4, 0, 'in'); h.node('hub2', -1.6, .7, 0, 'hub'); h.node('wIn', -3, 1, 0, 'hub2'); h.node('wOut', -5.6, .8, 0, 'wIn'); h.node('sw', -6.2, 5, 0, 'wOut', 'step');
  h.node('td', 4.2, .43, 0, 'hub'); h.node('t0', 6, .43, 0, 'td'); h.node('t1', 8.4, -.1, 0, 't0'); h.node('t2', 8.93, -1.0, 0, 't1'); h.node('t2b', 8.8, -1.6, 0, 't2'); h.node('t3', 5.5, -1.6, L1, 't2b'); h.node('t4', 5.55, 0, L1, 't3'); h.node('t5', 5.5, 1.6, L1, 't4'); h.node('t6', 8.9, 1.6, L2, 't5'); h.node('t7', 9.0, .4, L2, 't6'); h.node('t8', 7.2, -.3, L2, 't7');
}
/* ═════ Dům 2: hrázděná chalupa s ložnicí v podkroví a balkonem ═════ */
{
  const h = houses.obyvak = new House('obyvak', B.obyvak), W = 2.6, L = 2.8, ye = 4.1, yr = 7.1, out = ['plaster', '#f1e6d2'], inn = ['plaster', '#ecd9bd'], up = ['plaster', '#e3e3d6'], tim = '#5f4230', G = [-4.13, 4.13, 0, W, -4.88, 3.63], U1 = [-4.13, 4.13, L, 7, -4.88, 3.63], sh = '#5f7f78';
  h.R = 13; h.room(G); h.base(-4.25, 4.25, -5, 3.75, '#9d6a42');
  h.wall('x', -5, -4.25, 4.25, W, -1, out, inn, [{ a: -1, b: .2, y0: 1.3, y1: 2.3, glass: 1 }]); h.wall('x', 3.75, -4.25, 4.25, W, 1, out, inn, [{ a: -2.2, b: -.6, y0: .9, y1: 2.05, glass: 1, cur: '#b9654e', shut: sh, flowers: 1 }]);
  h.wall('z', -4.25, -5, 3.75, W, -1, out, inn, [{ a: .7, b: 1.9, y0: 0, y1: 2.1 }, { a: -2.9, b: -.9, y0: .75, y1: 2.05, glass: 1, cur: '#b9654e', shut: sh, flowers: 1 }]); h.wall('z', 4.25, -5, 3.75, W, 1, out, inn);
  h.wall('x', -3.75, -2.4, 4.06, W, -1, [...inn, 1], inn);
  // hrázdění
  h.outside(() => {
    const bar = (X, at, s, u0, y0, u1, y1) => { const l = hypot(u1 - u0, y1 - y0), off = y0 === y1 ? .141 : u0 === u1 ? .133 : .125, a = atan2(y1 - y0, u1 - u0), g = block(l, .15, .05, .01); g.rotateZ(a); if (!X) g.rotateY(-PI / 2); g.translate(X ? (u0 + u1) / 2 : at + s * off, (y0 + y1) / 2, X ? at + s * off : (u0 + u1) / 2); h.add('grain', tim, g); };
    for (const [X, at, s, a, b, q] of [[1, -5, -1, -4.25, 4.25, [-4.2, -2.2, -1.2, .4, 2.4, 4.2]], [1, 3.75, 1, -4.25, 4.25, [-4.2, -2.95, 0, 1.4, 2.8, 4.2]], [0, 4.25, 1, -5, 3.75, [-4.95, -3, -1.1, 1.1, 2.4, 3.7]], [0, -4.25, -1, -5, 3.75, [-4.95, -3.7, 3.7]]]) { bar(X, at, s, a, W + .1, b, W + .1); bar(X, at, s, a, .06, b, .06); for (const u of q) bar(X, at, s, u, 0, u, W); }
    bar(1, -5, -1, .4, .1, 2.4, W); bar(1, 3.75, 1, 1.4, .1, 2.8, W); bar(1, 3.75, 1, 4.2, .1, 2.8, W); bar(0, 4.25, 1, -3, .1, -4.95, W); bar(0, 4.25, 1, 2.4, .1, 3.7, W); bar(1, -5, -1, -2.2, .1, -4.2, W);
    for (const s of [-1, 1]) { const at = s > 0 ? 3.75 : -5; bar(1, at, s, -4.25, L + .05, 4.25, L + .05); for (const u of [-3, 3]) bar(1, at, s, u, L, u, ye + .75); bar(1, at, s, -4.2, L + .1, -3, ye + .7); bar(1, at, s, 4.2, L + .1, 3, ye + .7); bar(1, at, s, 0, 5.9, 0, 6.9); bar(1, at, s, -1.7, 5.75, 1.7, 5.75); }
    for (const x of [-4.25, 4.25]) for (const z of [-5, 3.75]) h.box('grain', tim, x, 0, z, .35, ye - .02, .35); for (const x of [-4.25, 4.25]) h.box('grain', tim, x, W - .02, -.62, .28, .24, 8.7); for (const z of [-5, 3.75]) h.box('grain', tim, 0, W - .024, z, 8.6, .24, .27);
  });
  h.stairs(-2.2, 1.8, -4.88, -3.87, 0, L, '#a9774e', null); h.slab(-4.13, 4.13, -4.88, 3.63, L, [-2.2, 1.8, -4.88, -3.87], '#a5764c', '#c79c70', U1, G); h.room(G); for (let z = -3; z < 3.6; z += 1.3) h.box('grain', '#7a5437', 0, W - .16, z, 8.2, .16, .16);
  h.room(U1); for (const x of [-4.25, 4.25]) h.wall('z', x, -5, 3.75, ye - L, sign(x), out, up, [], L);
  h.pent('x', 3.75, -4.13, 4.13, L, ye, yr - .1, 1, out, up, [{ a: -1.95, b: -.9, y0: 0, y1: 2.1 }, { a: 1.2, b: 2.6, y0: 1.15, y1: 2.15, glass: 1, cur: '#8fa79f' }]); h.pent('x', -5, -4.13, 4.13, L, ye, yr - .1, -1, out, up, [{ a: -1.1, b: 1.1, y0: .9, y1: 2.35, glass: 1, cur: '#8fa79f', flowers: 1 }]);
  h.gable(-4.25, 4.25, -5, 3.75, ye, yr, .6, '#a05a42', '#c79c70', { turn: true, trim: tim });
  for (const s of [-1, 1]) h.solid(min(s * 3.36, s * 4.13), max(s * 3.36, s * 4.13), -4.88, 3.63, false, 1.3, L); // pod šikminu se člověk nevejde
  // balkon
  h.room(null); h.floor(-1.95, -.9, 3.5, 4, L); h.box('grain', '#7a5437', -1.42, L - .06, 3.75, 1.05, .065, .3); h.deck(-3, 3, 3.88, 5.3, '#94714f', L, false); for (const x of [-2.85, 2.85]) { h.box('grain', tim, x, -.6, 5.1, .16, L + .4, .16); h.solid(x - .08, x + .08, 5.02, 5.18, true); h.box('grain', tim, x, 1.95, 4.75, .1, .9, .1, { rx: -.7 }); }
  h.at(0, L, 0, 0, () => { h.rail(-2.92, 5.22, 2.92, 5.22, { bars: 1 }); h.rail(-2.92, 3.95, -2.92, 5.22, { bars: 1 }); h.rail(2.92, 3.95, 2.92, 5.22, { bars: 1 }); h.at(1.3, 0, 4.5, .1, () => { F.chair(h, '#8a5f3c', '#b9654e'); h.place('op11', 0, 0, 0, [.6, 1, .6], -1.35, -.05, { seat: [0, 1.2, 0], verb: 'Sednout si na balkon' }); }); h.at(2.1, 0, 4.5, 0, () => { h.cyl('grain', '#96683f', 0, .5, 0, .27, .27, .04, { seg: 22 }); h.cyl('metal', '#40352c', 0, 0, 0, .02, .02, .5); h.cyl('metal', '#40352c', 0, 0, 0, .17, .19, .02); h.at(0, .54, 0, 0, () => F.mug(h, '#b9654e')); h.solid(-.25, .25, -.25, .25); }); h.at(-2.55, 0, 4.85, 0, () => F.plant(h, 1)); h.at(0, 1.9, 3.98, 0, () => F.lantern(h, 5)); });
  // veranda
  h.deck(-7, -4.36, -.6, 3.9, '#94714f'); h.box('shingle', '#a05a42', -5.75, 2.3, 1.65, 3.1, .08, 5, { rz: .1 }); h.box('planks', '#b98a5e', -5.75, 2.24, 1.65, 3.05, .05, 4.9, { rz: .1 }); for (const z of [-.45, 3.75]) { h.box('grain', tim, -6.85, 0, z, .15, 2.2, .15); h.solid(-6.93, -6.77, z - .08, z + .08, true); h.box('grain', tim, -6.85, 1.7, z - sign(z - 1) * .28, .08, .7, .08, { rx: sign(z - 1) * .8 }); } h.box('grain', tim, -6.85, 2.08, 1.65, .13, .15, 4.4);
  h.step(-7.35, 1.3, .8, 1.8); h.at(-4.75, 0, -.2, 0, () => F.plant(h, 1.1, 1)); h.solid(-4.95, -4.55, -.4, 0); h.at(-5.6, 1.93, 1.2, 0, () => F.lantern(h, 5)); h.box('fabric', '#8a6a4a', -4.75, 0, 1.3, .5, .02, .9, { c: 0 });
  h.at(4.75, 0, 1.6, PI / 2, () => { h.at(0, -.3, 0, 0, () => F.logs(h, 2.6, 1.3)); h.box('shingle', '#a05a42', 0, 1.35, .05, 3, .06, 1, { rx: .15 }); for (const x of [-1.4, 1.4]) h.box('grain', tim, x, -.3, .35, .08, 1.65, .08); });
  // krb
  h.room(G); h.box('stone', '#c0b09b', 3.72, 0, 0, .86, 1.25, 2); h.box('stone', '#c0b09b', 3.86, 1.25, 0, .58, W - 1.25, 1.3); h.room(U1).box('stone', '#c0b09b', 3.86, W, 0, .58, 3, 1.1); h.solid(3.55, 4.2, -.58, .58, true, 2.6, L); h.outside(() => { h.box('stone', '#a89885', 4.0, 0, 0, .8, 7.3, 1.05); h.box('stone', '#8a7c6c', 4.0, 7.3, 0, .94, .13, 1.2); h.cyl('flat', '#a9694a', 4, 7.43, 0, .13, .16, .35); }); chimneys.push([h, 4, 7.8, 0, 'op2']); h.room(G);
  h.box('flat', '#120d0b', 3.27, .18, 0, .06, .72, 1); for (let i = 0; i < 9; i++) h.box('stone', '#a08f7c', 3.24, .88 + sin((i + .5) / 9 * PI) * .1, -.56 + i * .14, .1, .2, .13, { rx: (i - 4) * -.06 }); h.box('stone', '#93857a', 3.0, 0, 0, .7, .1, 1.8); h.box('grain', '#6d4a31', 3.6, 1.25, 0, 1.02, .1, 2.25); for (const s of [-1, 1]) h.box('stone', '#a08f7c', 3.2, .95, s * .85, .22, .3, .18); h.solid(2.68, 4.25, -1.05, 1.05, true, 2.5);
  for (let i = 0; i < 5; i++) h.cyl('grain', '#5a3d28', 3.12, -.12 + (i > 2 ? .09 : 0), -.02 + (i > 2 ? .04 : 0), .045, .05, .55, { rx: PI / 2 + (i - 1) * .14, seg: 9 }); h.flame(3.1, .2, 0, .72, .62, 'op2', 8); for (const s of [-1, 1]) h.cyl('metal', '#2c2826', 2.85, .1, s * .5, .012, .012, .5);
  h.at(3.45, 1.35, -.75, 0, () => F.books(h, 3)); h.at(3.4, 1.35, .75, 0, () => { h.lathe('flat', '#77897c', 0, 0, 0, [[0, 0], [.05, 0], [.08, .1], [.03, .2], [.045, .25]], 16); }); h.picture('more', 3.56, 1.95, 0, -PI / 2, .8, .6); for (const z of [-.3, .35]) h.cyl('flat', '#efe6d2', 3.35, 1.35, z, .025, .025, .16);
  h.place('op2', 3.4, 0, 0, [.7, 1.3, 1.9], 1.35, .1, { act: 'fire', nx: 2.55, ny: 1.6 });
  h.at(-3.55, 0, -1.9, PI / 2, () => { F.sofa(h, 2, '#7f907b', '#8c9d87'); F.pillow(h, '#d0935c', -.62, .5, .02, .1); F.pillow(h, '#e4d3b0', .62, .5, .02, -.15); h.box('fabric', '#b9654e', .5, .535, .12, .5, .03, .72, { c: .012 }); h.place('op3', 0, 0, 0, [2, .9, .95], .3, 1.02, { seat: [.1, 1.2, .1], verb: 'Sednout si na pohovku' }); });
  h.at(3.2, 0, -2.75, -PI / 4, () => { F.wing(h, '#b0714d'); F.pillow(h, '#e4d3b0', 0, .5, 0, 0, -.35, .36); h.place('op1', 0, 0, 0, [.95, 1.25, .95], 0, 1.4, { seat: [0, 1.17, .08], verb: 'Sednout si do křesla', ny: 1.6 }); }); h.at(2.35, 0, -3.3, 0, () => { h.cyl('grain', '#96683f', 0, .5, 0, .22, .22, .035, { seg: 20 }); for (let i = 0; i < 3; i++) h.box('grain', '#7a5437', cos(i * 2.1) * .14, 0, sin(i * 2.1) * .14, .035, .5, .035); h.at(0, .535, 0, .4, () => F.books(h, 2)); h.at(.05, .62, .02, 0, () => F.mug(h)); h.solid(-.2, .2, -.2, .2); });
  h.at(-3.8, 0, -3.35, 0, () => { F.floorLamp(h, 'op12'); h.place('op12', 0, 0, 0, [.5, 1.75, .5], 1.15, .55, { act: 'lamp', ny: 2.0 }); });
  h.at(-1.65, 0, -1.8, 0, () => { h.blob(.9, .9); h.cyl('grain', '#96683f', 0, .38, 0, .42, .42, .045, { seg: 28, uv: 1 }); h.cyl('grain', '#7a5437', 0, .15, 0, .3, .3, .025, { seg: 24 }); for (let i = 0; i < 3; i++) h.box('grain', '#7a5437', cos(i * 2.1) * .28, 0, sin(i * 2.1) * .28, .045, .38, .045); h.solid(-.36, .36, -.36, .36); h.at(-.1, .425, .1, .3, () => F.books(h, 2)); h.at(.2, .425, -.1, 0, () => F.mug(h)); });
  h.at(.5, 0, -.3, 0, () => F.rug(h, 3.2, 2.5, '#a0523f', '#e0c9a2')); h.picture('hory', 2.1, 1.55, -3.62, 0, .9, .68);
  h.at(2.35, 0, 3.27, PI, () => { F.desk(h, 1.7, .68); h.at(.6, .74, -.1, 0, () => F.tableLamp(h, null, 6)); h.at(-.62, .74, -.08, .4, () => F.books(h, 4)); h.box('flat', '#f1e9d7', 0, .742, .08, .44, .01, .3, { c: 0 }); h.box('flat', '#c9bda4', 0, .75, .08, .006, .004, .3, { c: 0 }); h.cyl('flat', '#6f8580', .3, .74, -.16, .035, .03, .1); for (let i = 0; i < 4; i++) h.cyl('flat', ['#d9b13b', '#a03a2c', '#48686c', '#2e2926'][i], .29 + i * .008, .77, -.16 + (i % 2) * .012, .004, .004, .15, { rz: (i - 1.5) * .12 }); h.place('op4', 0, 0, .1, [1.7, 1, .8], -1.35, 1.25, { seat: [0, 1.2, .75, PI, -.02], verb: 'Sednout si ke stolu', ny: 1.35, nx: -1.05 }); }); h.at(2.35, 0, 2.62, 0, () => F.chair(h));
  h.at(-1.35, 0, 2.62, 0, () => { h.blob(1.1, 1.1, .8); h.cyl('grain', '#a5764c', 0, .7, 0, .5, .5, .04, { seg: 30, uv: 1 }); h.lathe('grain', '#7a5437', 0, 0, 0, [[.26, 0], [.26, .03], [.06, .1], [.045, .4], [.08, .7]], 16); h.at(0, .74, 0, 0, () => { h.lathe('flat', '#cfc3a8', 0, 0, 0, [[0, .02], [.08, 0], [.17, .07], [.16, .07], [.08, .02], [0, .02]], 20); for (let i = 0; i < 5; i++) h.ball('flat', ['#b5452f', '#c98f3a', '#7d9444'][i % 3], cos(i * 1.26) * .07, .08, sin(i * 1.26) * .07, .042); }); h.solid(-.42, .42, -.42, .42); h.at(-.72, 0, 0, PI / 2, () => F.chair(h, '#8a5f3c', '#b9654e')); h.at(.72, 0, 0, -PI / 2, () => F.chair(h, '#8a5f3c', '#b9654e')); h.place('op5', 0, 0, 0, [1.7, 1, .9], .3, -1.15, { seat: [.72, 1.2, 0, -PI / 2, -.05], verb: 'Sednout si ke stolu', ny: 1.35 }); }); h.at(-1.35, 0, 2.62, 0, () => F.pendant(h, 1.95, 2.5, 6, 7));
  h.at(-3.4, 0, 3.42, PI, () => { F.shelf(h, 1.2, 1.95, 5, .8); h.place('op6', 0, 0, 0, [1.2, 1.95, .4], -.2, 1.25, { ny: 1.35, nz: .55 }); });
  h.at(-3.75, 0, -4.55, 0, () => F.plant(h, 1.2)); h.solid(-4, -3.5, -4.8, -4.4);
  // podkroví
  h.room(U1); h.at(0, L, 0, 0, () => {
    h.rail(-2.2, -3.82, 1.8, -3.82, { bars: 1 }); h.rail(-2.26, -4.8, -2.26, -3.82, { bars: 1 });
    h.at(1.9, 0, 2.52, PI, () => { F.bed(h, 1.7, 2.12, '#8fa79f', '#d8b07c'); h.place('op7', 0, 0, 0, [1.7, .9, 2.1], 1.25, .75, { seat: [0, .98, -.55, 0, .42], verb: 'Lehnout si', ny: 1.45 }); });
    for (const s of [-1, 1]) h.at(1.9 + s * 1.13, 0, 3.35, PI, () => { F.dresser(h, .46, .52, .38, 2, 1); if (s < 0) { h.at(0, .52, 0, 0, () => F.tableLamp(h, 'op8', 7)); h.place('op8', 0, 0, 0, [.5, 1.05, .45], .55, 1.15, { act: 'lamp', ny: 1.35 }); } else h.at(0, .52, 0, .3, () => F.books(h, 3)); });
    h.at(1.9, 0, .7, 0, () => F.rug(h, 2.6, 1.5, '#7d9089', '#e8ddc4')); h.at(-3.72, 0, -.3, PI / 2, () => { F.dresser(h, 1.4, .82, .46, 3, 2); h.at(-.45, .82, 0, .2, () => F.books(h, 2)); h.at(.5, .82, 0, 0, () => F.plant(h, .5, 1)); h.place('op9', 0, 0, 0, [1.4, .85, .5], 0, 1.4, { ny: 1.3, nz: .3 }); });
    h.at(-2.6, 0, -2.6, .6, () => { F.wing(h, '#6f8a86'); h.place('op10', 0, 0, 0, [.95, 1.25, .95], .35, 1.35, { seat: [0, 1.17, .08], verb: 'Sednout si do křesla', ny: 1.6 }); }); h.at(-3.3, 0, -3.2, 0, () => F.floorLamp(h, null, 7)); h.at(3.1, 0, -2.2, -PI / 2, () => { h.blob(1.1, .5); h.box('grain', '#7a5437', 0, 0, 0, 1.05, .42, .5); h.box('grain', '#8a5f3c', 0, .42, 0, 1.1, .1, .54, { c: .04 }); for (const s of [-1, 1]) h.box('metal', '#4a433d', s * .36, .0, 0, .05, .53, .56); h.box('fabric', '#d8b07c', 0, .52, 0, .8, .12, .4); h.solid(-.55, .55, -.28, .28); }); h.picture('kvet', 0, 1.62, 3.62, PI, .7, .52);
  });
  h.room(null);
  h.board('o1', .1, 1.5, -3.63, 0, 1.9, 1.2); h.board('o2', 2.35, 1.62, 3.63, PI, 1.6, 1); h.board('o3', 4.13, 1.5, 1.95, -PI / 2, 1.1, .82, { kind: 'slate', vd: 2.1 }); h.board('o4', -4.37, 1.42, 2.92, -PI / 2, 1.35, .95, { vd: 2.15 });
  h.node('out', ...DOOR.obyvak, 0); h.node('porch', -5.8, 1.3, 0, 'out'); h.node('in', -3.1, 1.3, 0, 'porch'); h.node('hub', -.3, .7, 0, 'in'); h.node('hub2', 1.3, .6, 0, 'hub'); h.node('mid', -1, -.6, 0, 'hub', 'in'); h.node('ne', .6, -2.3, 0, 'mid', 'hub'); h.node('s0', -2.5, -2.95, 0, 'mid2'); h.node('mid2', -2.56, -.9, 0, 'in', 'mid'); h.node('s1', -3.15, -3.95, 0, 's0'); h.node('s2', -2.6, -4.37, 0, 's1');
  h.node('u0', 2.3, -4.37, L, 's2'); h.node('u1', 2.35, -3.1, L, 'u0'); h.node('u2', .4, -1.2, L, 'u1'); h.node('u3', -1.42, 1.6, L, 'u2'); h.node('u4', -1.42, 3.1, L, 'u3'); h.node('b0', -1.42, 4.5, L, 'u4'); h.node('u5', .3, .8, L, 'u2', 'u3');
}
/* ═════ Dům 3: kamenná knihovna s rotundou, galerií a kupolí ═════ */
{
  const h = houses.knihovna = new House('knihovna', B.knihovna), out = ['plaster', '#efe9dc'], inn = ['plaster', '#f3eee3'], stone = ['stone', '#d0c6b5'], W = 5.6, P = 6.4, L = 3.2, tr = '#b08a62', CX = -8.1, RR = 5, H0 = [-3.88, 9.88, 0, W + 1, -2.58, 2.58], Q = [-60, 60, 0, P + .6, -60, 60], roof = '#6b8b83', deg = PI / 180;
  const win = (a, b, y0 = .5, y1 = 2.8, o) => ({ a, b, y0, y1, glass: 1, trim: tr, ...o }); h.R = 18;
  h.room(H0); h.base(-4, 10, -2.7, 2.7, '#cda97c');
  h.wall('x', -2.7, -3.9, 10, W, -1, out, inn, [{ a: -1.9, b: -.1, y0: 0, y1: 2.6, trim: tr }, win(1.1, 2.7, .5, 4.7), win(3.9, 5.5, .5, 4.7), win(6.7, 8.3, .5, 4.7)]);
  h.wall('x', 2.7, -3.9, 10, W, 1, out, inn, [win(-.4, 1.2), win(6.8, 8.4)]); for (const x of [-2.6, 1.9, 4.6, 7.9]) h.outside(() => h.box('grain', '#7a6a58', x, 4, 2.84, .5, .9, .05));
  h.wall('z', 10, -2.7, 2.7, W, 1, stone, inn); h.pent('z', 10, -2.7, 2.7, W, W + .02, 7.24, 1, stone, inn);
  h.frame('z', -4, 1, { a: -1.4, b: 1.22, y0: 0, y1: 2.75, trim: tr }, 0);
  { // zeď mezi sálem a rotundou s průchodem dole i na galerii
    const bit = (z0, z1, y0, y1, s = 1) => { for (const o of [-1, 1]) h.box(...inn, -4 + o * .06, y0, (z0 + z1) / 2, .12, y1 - y0, z1 - z0); if (s) h.solid(-4.12, -3.88, z0, z1, true, y1 - y0, y0); };
    bit(-3.05, -1.4, 0, P); bit(1.22, 3.05, 0, L - .2); bit(-1.4, 1.22, 2.75, P); bit(1.22, 1.3, L - .2, P); bit(2.2, 3.05, L - .2, P); bit(1.3, 2.2, L + 2.1, P, 0); h.frame('z', -4, 1, { a: 1.3, b: 2.2, y0: 0, y1: 2.1, trim: tr }, L);
  }
  h.gable(-4, 10, -2.7, 2.7, W, 7.3, .7, roof, '#d9b98f', { e0: .1, e1: .5, trim: tr });
  // rotunda; trim() odstraní části kulatých dílů, které by prorazily do sálu
  const trim = g => { const p = g.attributes.position, I = [], q = g.index.array, m = k => (i => (k(q[i]) + k(q[i + 1]) + k(q[i + 2])) / 3); const X = m(i => p.getX(i)), Y = m(i => p.getY(i)), Z = m(i => p.getZ(i)); for (let i = 0; i < q.length; i += 3) { const z = abs(Z(i)); if (X(i) > -3.95 && z < 2.7 && Y(i) < 7.38 - .63 * z) continue; I.push(q[i], q[i + 1], q[i + 2]); } g.setIndex(I); return g; };
  const round3 = (mat, color, y, r1, r2, H, uv, inside) => { const g = new THREE.CylinderGeometry(r1, r2, H, 192, 16, true), u = g.attributes.uv, k = UVS[mat] || 1; for (let i = 0; i < u.count; i++) inside ? u.setXY(i, u.getY(i) * 4, u.getX(i) * uv) : u.setXY(i, u.getX(i) * uv, u.getY(i) * H * k); if (inside) { g.index.array.reverse(); g.attributes.normal.array.forEach((v, i, q) => { q[i] = -v; }); } g.translate(CX, y + H / 2, 0); h.add(mat, color, trim(g)); };
  const under = (color, y, r0, r1, up) => { const g = new THREE.RingGeometry(r0, r1, 192, 2); g.rotateX(up ? -PI / 2 : PI / 2); g.translate(CX, y, 0); h.add('stone', color, trim(g)); };
  { const v = [new THREE.Vector2(-1.5, P - .05), new THREE.Vector2(1.5, P - .05), new THREE.Vector2(0, 7.33)], g = new THREE.ExtrudeGeometry(new THREE.Shape(v), { depth: .24, bevelEnabled: false }); g.rotateY(-PI / 2); g.translate(-3.885, 0, 0); h.add('plaster', '#f3eee3', g); } // štítek nad průchodem ze sálu
  h.room(Q); h.outside(() => h.cyl('stone', '#a89e90', CX, -1.6, 0, RR + .2, RR + .3, 1.55, { seg: 48, uv: 18 })); { const g = new THREE.CircleGeometry(RR, 48); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 10, u.getY(i) * 10); g.rotateX(-PI / 2); g.translate(CX, -.006, 0); h.add('floor', '#cda97c', g); } h.floors.push({ disc: 1, cx: CX, cz: 0, r0: 0, r1: RR, y: 0 });
  for (let i = 0; i < 24; i++) { const g = i * 15; if (g > 53 && g < 127) continue; const a = g * deg, w = 2 * (RR + .06) * sin(7.5 * deg), glassy = g >= 180 && g <= 345; h.at(CX + sin(a) * RR, 0, sin(PI / 2 - a) * RR, a, () => { h.wall('x', 0, -w / 2 + .12, w / 2 - .12, P, 1, glassy ? out : stone, inn, glassy ? [win(-.46, .46, .35, 2.75)] : [], 0, true, [195, 225, 240, 255, 270, 285, 300, 315, 345].includes(g) ? win(-.46, .46, L + .6, L + 2.45) : null); h.outside(() => h.box('stone', '#c9bfae', w / 2, .01, .06, .22, P - .03, .34)); }); }
  h.ring(CX, 0, RR, 52.5 * deg, -232.5 * deg, 0, P, true); h.outside(() => { round3('stone', '#c9bfae', P - .1, RR + .35, RR + .3, .28, 18); under('#c9bfae', P - .1, RR - .06, RR + .3); under('#c9bfae', P + .18, RR, RR + .35, 1); round3('stone', '#c9bfae', L - .12, RR + .27, RR + .27, .16, 18); under('#c9bfae', L - .12, RR, RR + .27); under('#c9bfae', L + .04, RR, RR + .27, 1); });
  h.outside(() => { round3('shingle', roof, P + .15, 1.25, RR + .65, 2.3, 22); round3('planks', '#b98a5e', P + .12, 1.2, RR + .63, 2.28, 26, true); h.cyl('metal', '#b98f4e', CX, P + 2.42, 0, 1.3, 1.3, .1, { seg: 24 }); for (let i = 0; i < 8; i++) h.box('grain', tr, CX + sin(i * PI / 4) * 1.12, P + 2.5, cos(i * PI / 4) * 1.12, .07, .8, .07); h.cyl('glass', '#fff', CX, P + 2.5, 0, 1.08, 1.08, .8, { seg: 16, open: 1 }); h.cyl('shingle', roof, CX, P + 3.3, 0, .03, 1.45, .9, { seg: 24, uv: 5 }); h.cyl('metal', '#c9a457', CX, P + 4.1, 0, .015, .03, .8); h.ball('metal', '#c9a457', CX, P + 4.45, 0, .1); });
  { round3('planks', '#d9b98f', P + .05, 1.2, RR + .1, 2.2, 26, true); for (let i = 0; i < 12; i++) h.at(CX, 0, 0, i * PI / 6, () => { const c = i > 1 && i < 5; h.box('grain', tr, 0, P + (c ? 1.26 : 1), c ? 2.495 : 2.95, .1, .14, c ? 3.35 : 4.4, { rx: .52 }); }); }
  // galerie v rotundě (prstenec) a v chodbě
  { const s = new THREE.Shape(); for (let i = 0; i < 128; i++) { const a = i / 128 * 2 * PI, x = min(cos(a) * (RR - .1), -4 - CX), z = sin(a) * (RR - .1); i ? s.lineTo(x, z) : s.moveTo(x, z); } s.closePath(); const hole = new THREE.Path(); hole.absarc(0, 0, 3.4, 0, PI * 2, true); s.holes.push(hole); const g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: false, curveSegments: 48 }); g.rotateX(-PI / 2); g.translate(CX, L - .166, 0); h.add('floor', '#c49c6c', g); h.floors.push({ disc: 1, cx: CX, cz: 0, r0: 3.36, r1: RR, y: L }); h.ring(CX, 0, 3.42, 0, 2 * PI, L, L + .95, false);
    for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * PI; h.box('grain', i % 8 ? '#c49c6c' : tr, CX + sin(a) * 3.42, L, cos(a) * 3.42, i % 8 ? .024 : .07, .96, i % 8 ? .024 : .07, { ry: a, c: 0 }); } const t = new THREE.TorusGeometry(3.42, .04, 8, 96); t.rotateX(PI / 2); t.translate(CX, L + .97, 0); h.add('grain', tr, t); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + .13; if (abs(sin(a) * 3.42 - 3.3) < .5) continue; h.cyl('grain', tr, CX + sin(a) * 3.55, 0, cos(a) * 3.55, .06, .075, L - .15); h.circs.push({ x: CX + sin(a) * 3.55, z: cos(a) * 3.55, r: .08, y0: 0, y1: 2, tall: false }); } }
  h.room(H0); h.slab(-4, 9.88, 1.3, 2.58, L, null, '#c49c6c', '#d9b98f', H0, H0); h.slab(9.2, 9.88, .2, 1.3, L, null, '#c49c6c', '#d9b98f', H0, H0); h.stairs(5.5, 9.2, .2, 1.22, 0, L, '#b98f63', .2);
  h.at(0, L, 0, 0, () => { h.rail(-3.85, 1.33, 9.15, 1.33, { bars: 1, color: tr }); h.rail(9.2, .23, 9.86, .23, { bars: 1, color: tr }); }); for (const x of [-3.4, .0, 3, 5.2]) { h.cyl('grain', tr, x, 0, 1.4, .06, .075, L - .2); h.solid(x - .07, x + .07, 1.33, 1.47); }
  // vstup se sloupy
  h.room(null); h.box('stone', '#c9bfae', -1, -.6, -3.7, 3.7, .6, 1.8); h.floor(-2.85, .85, -4.6, -2.8); h.step(-1, -5, 2.8, .8); for (const x of [-2.45, .45]) { h.lathe('plaster', '#f3eee3', x, 0, -4.2, [[.24, 0], [.24, .1], [.18, .16], [.165, 1.4], [.145, 2.75], [.22, 2.86], [.22, 2.95]], 22); h.solid(x - .2, x + .2, -4.4, -4, true); } h.box('stone', '#d0c6b5', -1, 2.95, -3.75, 3.6, .28, 1.75); { const s = new THREE.Shape([new THREE.Vector2(-1.95, 0), new THREE.Vector2(1.95, 0), new THREE.Vector2(0, .95)]), g = new THREE.ExtrudeGeometry(s, { depth: 1.75, bevelEnabled: false }); g.translate(-1, 3.23, -4.62); h.add('plaster', '#efe9dc', g); for (const q of [-1, 1]) h.box('shingle', roof, -1 + q * .98, 3.68, -3.75, 2.25, .09, 1.95, { rz: -q * .453 }); } h.at(-1, 2.35, -3.6, 0, () => F.lantern(h, 6));
  for (const x of [-2.9, .9]) h.at(x, -.3, -5.3, 0, () => { h.lathe('stone', '#c9bfae', 0, 0, 0, [[.2, 0], [.2, .08], [.09, .16], [.12, .3], [.26, .55], [.28, .62], [.2, .62]], 18); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = sqrt(i / 26) * .24; h.ball('flat', ['#5c7d42', '#6f8f4b', '#c86b8c', '#e9dfcf'][i % 4], cos(a) * r, .68 + rr(0, .13), sin(a) * r, .06); } h.solid(-.24, .24, -.24, .24); });
  // vybavení chodby
  h.room(H0); for (const x of [-2.9, -1.35]) h.at(x, 0, 2.4, PI, () => F.shelf(h, 1.45, 2.6, 7, .85, tr)); h.at(-2.1, 0, 2.4, PI, () => h.place('kp5', 0, 0, 0, [3, 2.6, .4], 0, 1.9, { ny: 1.5, nz: .6 })); h.at(2.1, 0, 2.4, PI, () => F.shelf(h, 1.2, 2.6, 7, .85, tr)); for (const x of [-3.05, 3.3, 6.1]) h.at(x, 0, -2.4, 0, () => F.shelf(h, x < 0 ? 1.4 : .95, 2.6, 7, .85, tr)); h.at(9.25, 0, -2.4, 0, () => F.shelf(h, .95, 2.6, 7, .85, tr)); h.at(2.6, 0, -.35, 0, () => F.rug(h, 11, 1.5, '#5f7f78', '#dccfae'));
  for (const x of [1.9, 7.5]) h.at(x, 0, -2.28, 0, () => { h.blob(1.5, .45); h.box('grain', tr, 0, .38, 0, 1.55, .06, .48); h.box('grain', '#8d6a49', 0, 0, -.02, 1.45, .38, .4); h.box('fabric', '#a9b39d', 0, .44, 0, 1.45, .09, .44, { c: .035 }); F.pillow(h, '#d0a268', -.55, .49, -.06, .2, -.3, .38); h.solid(-.77, .77, -.27, .26); if (x < 3) h.place('kp1', 0, 0, 0, [1.55, .8, .5], 0, 1.4, { seat: [0, 1.2, .05], verb: 'Sednout si k oknu', ny: 1.35 }); });
  h.at(0, L, 0, 0, () => { for (const x of [-2.6, -.9, 1.9, 4.6, 6.3, 7.9]) h.at(x, 0, 2.41, PI, () => F.shelf(h, 1.4, 2.0, 6, .88, tr)); h.at(1.9, 0, 2.41, PI, () => h.place('kp7', 0, 0, 0, [1.4, 2, .4], 0, .72, { ny: 1.35, nz: .4 })); });
  for (const x of [.6, 5]) h.at(x, 0, -.6, 0, () => F.pendant(h, 3.3, 6.3, 13, 13)); for (const x of [.3, 4.1]) h.at(x, 0, 2, 0, () => h.lamp(0, 2.7, 0, '#ffd09a', 5, 6)); h.picture('hory', 9.86, 4.6, -.9, -PI / 2, 1.5, 1.1, tr);
  // rotunda: kout s křesly, glóbus, stůl s kartami, lustr
  h.room(Q); h.at(CX, 0, 0, 0, () => { F.roundRug(h, 2.5, '#7a6a80', '#dfd2ba'); });
  for (const [z, ry, id, c] of [[1.35, -PI / 2 - .35, 'kp2', '#8d7f94'], [-1.35, -PI / 2 + .35, 'kp3', '#8d7f94']]) h.at(-10.7, 0, z, ry, () => { F.wing(h, c); F.pillow(h, '#e0c08a', 0, .5, 0, 0, -.35, .36); h.place(id, 0, 0, 0, [.95, 1.25, .95], id === 'kp2' ? -.95 : .95, -.75, { seat: [0, 1.17, .08], verb: 'Sednout si do křesla', ny: 1.6 }); });
  h.at(-11, 0, 0, 0, () => { h.blob(.6, .6, .8); h.cyl('grain', tr, 0, .5, 0, .3, .3, .035, { seg: 24 }); h.lathe('grain', '#8d6a49', 0, 0, 0, [[.2, 0], [.19, .03], [.04, .08], [.03, .3], [.06, .5]], 16); h.solid(-.27, .27, -.27, .27); h.at(.08, .535, 0, 0, () => F.books(h, 3)); h.at(-.14, .535, .1, 0, () => F.tableLamp(h, null, 6)); });
  h.at(-8.5, 0, .55, .3, () => { h.blob(.8, .8); h.ball('flat', '#6f98a5', 0, .92, 0, .36); for (let i = 0; i < 9; i++) { const g = new THREE.SphereGeometry(.366, 8, 6, i * 1.9, rr(.4, .9), rr(.5, 1.6), rr(.3, .7)); g.translate(0, .92, 0); h.add('flat', ['#b9a86c', '#8f9f62', '#c7b482'][i % 3], g); } const t = new THREE.TorusGeometry(.42, .016, 8, 40); t.rotateY(.4); t.translate(0, .92, 0); h.add('metal', '#c9a457', t); const t2 = new THREE.TorusGeometry(.45, .03, 6, 40); t2.rotateX(PI / 2); t2.translate(0, .92, 0); h.add('grain', '#8d5f3a', t2); for (let i = 0; i < 4; i++) h.cyl('grain', '#8d5f3a', cos(i * PI / 2) * .43, 0, sin(i * PI / 2) * .43, .025, .02, .9); h.solid(-.42, .42, -.42, .42, false, 1.3); h.place('kp4', 0, .4, 0, [.95, .95, .95], .9, -1.0, { ny: 1.75 }); });
  h.at(-7.4, 0, -2.75, 0, () => { h.blob(1.8, 1.1); for (const x of [-.75, .75]) { h.box('grain', '#8d6a49', x, 0, -.35, .08, .84, .08); h.box('grain', '#8d6a49', x, 0, .35, .08, .7, .08); } h.box('grain', tr, 0, .5, -.35, 1.5, .1, .04); h.solid(-.9, .9, -.6, .6); });
  for (const g of [45, 135, 150]) h.at(CX + sin(g * deg) * 4.68, 0, cos(g * deg) * 4.68, (g + 180) * deg, () => F.shelf(h, 1.12, 2.7, 7, .88, tr)); h.at(0, L, 0, 0, () => { for (const g of [15, 45, 150, 165, 210, 330]) h.at(CX + sin(g * deg) * 4.68, 0, cos(g * deg) * 4.68, (g + 180) * deg, () => F.shelf(h, 1.12, 2.1, 6, .9, tr));
    h.at(CX - 4.05, 0, 0, PI / 2, () => { F.wing(h, '#a9705a'); h.place('kp6', 0, 0, 0, [.95, 1.25, .95], -.95, .25, { seat: [0, 1.17, .08, 0, -.15], verb: 'Sednout si na galerii', ny: 1.6 }); }); });
  for (const [g, s, k] of [[330, 1.5, 0], [210, 1.4, 1]]) h.at(CX + sin(g * deg) * 4.2, 0, cos(g * deg) * 4.2, 0, () => { F.plant(h, s, k); h.solid(-.28, .28, -.28, .28); });
  h.at(CX, 0, 0, 0, () => { h.cyl('metal', '#4a433d', 0, 5.6, 0, .012, .012, 2.9, { seg: 6 }); const t = new THREE.TorusGeometry(1.15, .035, 8, 48); t.rotateX(PI / 2); t.translate(0, 4.6, 0); h.add('metal', '#8f7443', t); for (let i = 0; i < 3; i++) h.at(0, 0, 0, i * 2.094, () => h.box('metal', '#4a433d', 0, 4.55, .57, .012, 1.55, .012, { rx: -.84, c: 0 })); const l = h.lamp(0, 4.2, 0, '#ffcb90', 20, 14), gs = []; for (let i = 0; i < 10; i++) { const a = i * PI / 5; h.cyl('flat', '#efe6d2', sin(a) * 1.15, 4.62, cos(a) * 1.15, .022, .022, .13); h.ball('glow', '#ffe2b0', sin(a) * 1.15, 4.8, cos(a) * 1.15, .035, 1.7); } });
  h.room(null); const a4 = 15 * deg;
  h.board('k1', 9.88, 1.65, -1.15, -PI / 2, 2, 1.3); h.board('k2', 4.1, 1.6, 2.58, PI, 1.9, 1.25); h.board('k3', -7.4, .86, -2.75, 0, 1.75, 1.05, { kind: 'table' }); h.board('k4', CX + sin(a4) * 4.72, 1.62, cos(a4) * 4.72, a4 + PI, 1.7, 1.15);
  h.node('out', ...DOOR.knihovna, 0); h.node('dv', -1, -4, 0, 'out'); h.node('dn', -1, -1.7, 0, 'dv'); h.node('h1', -1, -.2, 0, 'dn'); h.node('h2', 3.2, -.5, 0, 'h1'); h.node('h3', 6.6, -1, 0, 'h2'); h.node('arch', -4, -.1, 0, 'h1'); h.node('pav', -6.2, -.3, 0, 'arch'); h.node('pavS', -7.2, 1.9, 0, 'pav'); h.node('pavW', -9.3, -.55, 0, 'pav'); h.node('pavN', -7.5, -1.35, 0, 'pav', 'pavW'); h.node('st0', 5, .3, 0, 'h2', 'h3'); h.node('st1', 5.35, .72, 0, 'st0'); h.node('g0', 9.5, .75, L, 'st1'); h.node('g1', 9.45, 1.72, L, 'g0'); h.node('g2', 3, 1.8, L, 'g1'); h.node('g3', -3, 1.78, L, 'g2'); let pr = 'g3'; [68, 45, 20, -5, -30, -52, -70].forEach((g, i) => { h.node('r' + i, CX + sin(g * deg) * 3.98, cos(g * deg) * 3.98, L, pr); pr = 'r' + i; });
}
/* ═════ Místa v krajině ═════ */
{
  const h = houses.venku = new House('venku', { x: 0, z: 0, rot: 0, h: -.3, R: 1e9 }), on = (x, z, ry, fn) => h.at(x, terrainY(x, z), z, ry, fn);
  on(-32.6, 1, -PI / 2, () => { F.bench(h, 1.9); h.place('vp1', 0, 0, 0, [1.9, 1, .7], 0, -1.6, { seat: [0, 1.17, .05], verb: 'Sednout si' }); });
  on(-16, 10, .5, () => { // ohniště
    for (let i = 0; i < 12; i++) h.ball('stone', '#9b9384', cos(i * .524) * .62, .06, sin(i * .524) * .62, .15, .8); for (let i = 0; i < 6; i++) h.at(0, 0, 0, i * 1.05, () => h.cyl('grain', '#5a3d28', 0, -.05, .2, .04, .055, .7, { rx: 1.05, seg: 8 })); h.flame(0, .05, 0, .8, .95, 'vp2', 10); h.solid(-.6, .6, -.6, .6, false, .5);
    for (const a of [.6, 2.5, 4.4]) h.at(sin(a) * 1.9, 0, cos(a) * 1.9, a + PI, () => { h.blob(1.7, .5); h.cyl('grain', '#7d6047', 0, -.6, 0, .21, .23, 1.7, { rz: PI / 2 - .0001, seg: 14 }); h.solid(-.85, .85, -.23, .23, false, .5); if (a < 1) h.place('vp2', 0, 0, 0, [1.7, .5, .5], 0, -1.1, { seat: [0, 1.12, .02, 0, -.14], verb: 'Sednout si k ohni', act: 'fire', ny: 1.3 }); }); });
  on(CROSS.x + 2.9, CROSS.z - 2.6, 0, () => h.place('vp3', 0, .9, 0, [1.4, 1.6, 1.4], -1.7, 1.5, { ny: 1.3, nx: -.35, nz: .5 }));
  on(29, 13.5, -2.0, () => { // zahradní houpačka
    const c = '#8a6242'; for (const s of [-1, 1]) for (const t of [-1, 1]) h.box('grain', c, s * 1.15, -.1, t * .5, .09, 2.35, .09, { rx: -t * .3 }); h.box('grain', c, 0, 2.08, 0, 2.6, .11, .11); for (const s of [-1, 1]) for (const z of [-.2, .2]) h.cyl('metal', '#4a433d', s * .72, .5, z, .009, .009, 1.6, { seg: 6 });
    h.at(0, .06, 0, 0, () => { for (let i = 0; i < 4; i++) h.box('grain', '#b98f63', 0, .42, -.18 + i * .12, 1.5, .03, .1); for (let i = 0; i < 3; i++) h.box('grain', '#b98f63', 0, .56 + i * .13, -.26 - i * .02, 1.5, .1, .025, { rx: -.16 }); F.pillow(h, '#b9654e', -.5, .47, -.1, .1); }); h.blob(1.7, .8, .7); h.solid(-1.25, 1.25, -.4, .4); h.place('vp4', 0, 0, 0, [2.4, 1.6, .9], 0, 1.7, { seat: [0, 1.2, .02], rock: .07, verb: 'Houpat se', ny: 1.75 }); });
  on(15, -13, .8, () => { F.bench(h, 1.6); h.place('vp5', 0, 0, 0, [1.6, 1, .7], 0, 1.5, { seat: [0, 1.17, .05], verb: 'Sednout si pod dub' }); });
  on(-14, 41, 0, () => { // studna u knihovny
    h.cyl('stone', '#b3a999', 0, -.3, 0, .72, .78, 1.05, { seg: 24, uv: 5 }); h.cyl('flat', '#1a2226', 0, .752, 0, .56, .56, .006, { seg: 24 }); h.cyl('stone', '#c9bfae', 0, .74, 0, .8, .78, .09, { seg: 24, open: 1, uv: 5 }); for (const s of [-1, 1]) h.box('grain', '#6d4a31', s * .66, .7, 0, .1, 1.4, .1); h.cyl('grain', '#8a6242', 0, .95, 0, .07, .07, 1.3, { rz: PI / 2 }); for (const s of [-1, 1]) h.box('shingle', '#6b8b83', 0, 2.1, s * .37, 1.8, .06, .95, { rx: s * .62 }); h.cyl('grain', '#a77f58', .2, .84, .5, .13, .1, .24); h.solid(-.78, .78, -.78, .78, false, 1); h.place('vp6', 0, 0, 0, [1.7, 1.5, 1.7], .3, -2, { ny: 1.9, nz: -.6 }); });
  // plot a záhon u chalupy
  const b = B.obyvak; const fence = (x0, z0, x1, z1, i0 = 0) => { const n = round(hypot(x1 - x0, z1 - z0) / .19), p = toWorld(b, x0, z0), q = toWorld(b, x1, z1), a = atan2(q.x - p.x, q.z - p.z); for (let i = i0; i <= n; i++) { const X = lerp(p.x, q.x, i / n), Z = lerp(p.z, q.z, i / n); on(X, Z, a, () => { h.box('grain', '#e6dccb', 0, -.1, 0, i % 10 ? .02 : .09, i % 10 ? .85 : 1, i % 10 ? .09 : .09, { c: 0 }); if (i % 10 === 5) for (const y of [.2, .55]) h.box('grain', '#e6dccb', .02, y, 0, .03, .06, 1.95, { c: 0 }); if (i % 3 === 0) h.solid(-.1, .1, -.3, .3); }); } };
  fence(-8.2, 3, -8.2, 8.8); fence(-8.2, 8.8, 4.5, 8.8, 1); fence(-8.2, -.4, -8.2, -3.6);
  h.garden = []; for (let i = 0; i < 90; i++) h.garden.push(toWorld(b, i < 45 ? rr(-7.9, -7.2) : rr(-3.8, 3.8), i < 45 ? (i % 2 ? rr(3.2, 8.4) : rr(-3.4, -.8)) : rr(5.7, 6.6))); const bk = B.knihovna; for (let i = 0; i < 40; i++) h.garden.push(toWorld(bk, i % 2 ? rr(-3.9, -2.9) : rr(1, 9.6), rr(-3.6, -3.1)));
}
return { houses, F };
};

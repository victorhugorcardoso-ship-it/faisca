// Faísca, Capítulo 1: Dalva e os moradores (desenhos originais).
// window.PEOPLE.make(THREE, id) -> Group: pés em y=0, olha para +z.
// userData = {height, anim(t, move 0..1, state), lamp, flash, bones, mouth, meshes, triangles, dispose()}
// state: idle | walk | run | talk | cheer | think | sinal  ("think" e "talk" funcionam parados)
// O núcleo de modelagem (campo de distância com cor por vértice) é o mesmo de creatures.js,
// copiado aqui para este arquivo não depender da ordem de carregamento.
if (typeof window === 'undefined') self.window = self; // também roda como Worker
window.PEOPLE = (() => {
const { sin, cos, abs, min, max, PI, sqrt, exp, floor, pow, ceil, atan2 } = Math, atan2_ = atan2;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- cor (hex sRGB -> linear)
const corCache = {};
function lin(h) {
  if (typeof h !== 'string') return h;
  return corCache[h] || (corCache[h] = [1, 3, 5].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c < .04045 ? c / 12.92 : pow((c + .055) / 1.055, 2.4);
  }));
}
const mc = (a, b, k) => { a = lin(a); b = lin(b); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

// ---------------------------------------------------------------- vetores
const nrm = v => { const l = sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function gira(v, r) { // gira em x, depois y, depois z
  let [x, y, z] = v, c, s, q;
  if (r[0]) { c = cos(r[0]); s = sin(r[0]); q = y * c - z * s; z = y * s + z * c; y = q; }
  if (r[1]) { c = cos(r[1]); s = sin(r[1]); q = x * c + z * s; z = -x * s + z * c; x = q; }
  if (r[2]) { c = cos(r[2]); s = sin(r[2]); q = x * c - y * s; y = x * s + y * c; x = q; }
  return [x, y, z];
}

// ---------------------------------------------------------------- pedaços de malha
// g = {p:posições, n:normais, c:cores, a:[brilho, verniz], i:índices}
const novo = () => ({ p: [], n: [], c: [], a: [], i: [] });
const vert = (g, p, n, c, gl = 0, ve = 0) => { g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]); c = lin(c); g.c.push(c[0], c[1], c[2]); g.a.push(gl, ve); return g.p.length / 3 - 1; };
function junta(gs) {
  const o = novo(); let b = 0;
  for (const g of gs.flat(4)) {
    for (const k of ['p', 'n', 'c', 'a']) for (let i = 0; i < g[k].length; i++) o[k].push(g[k][i]);
    for (const q of g.i) o.i.push(q + b);
    b += g.p.length / 3;
  }
  return o;
}
function mov(g, { t = [0, 0, 0], r = [0, 0, 0], s = 1 }) { // cópia transformada
  if (Array.isArray(g)) g = junta(g);
  const o = novo(), e = typeof s === 'number' ? [s, s, s] : s; o.c = g.c.slice(); o.a = g.a.slice(); o.i = g.i.slice();
  for (let i = 0; i < g.p.length; i += 3) {
    const p = gira([g.p[i] * e[0], g.p[i + 1] * e[1], g.p[i + 2] * e[2]], r);
    o.p.push(p[0] + t[0], p[1] + t[1], p[2] + t[2]);
    const n = gira(nrm([g.n[i] / e[0], g.n[i + 1] / e[1], g.n[i + 2] / e[2]]), r); o.n.push(n[0], n[1], n[2]);
  }
  if (e[0] * e[1] * e[2] < 0) for (let i = 0; i < o.i.length; i += 3) { const q = o.i[i]; o.i[i] = o.i[i + 1]; o.i[i + 1] = q; }
  return o;
}
const espelha = g => mov(g, { s: [-1, 1, 1] });
const dois = g => { if (Array.isArray(g)) g = junta(g); return junta([g, espelha(g)]); };

// superfície paramétrica: us e vs são listas de amostras (ou quantidade)
const amostras = n => typeof n === 'number' ? Array.from({ length: n + 1 }, (_, i) => i / n) : n;
// células com borda fina: usado em vitrais, placas e rachaduras
const celulas = (n, b = .1) => { const o = []; for (let i = 0; i < n; i++) o.push(i / n, (i + b) / n, (i + .5) / n, (i + 1 - b) / n); o.push(1); return o; };
function grade(us, vs, pos, cor, o = {}) {
  us = amostras(us); vs = amostras(vs); const g = novo(), e = 1e-3, lado = o.vira ? -1 : 1, w = us.length;
  for (const v of vs) for (const u of us) {
    const p = pos(u, v), a = pos(min(1, u + e), v), b = pos(max(0, u - e), v), c = pos(u, min(1, v + e)), d = pos(u, max(0, v - e));
    let n = cruz([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]);
    if (abs(n[0]) + abs(n[1]) + abs(n[2]) < 1e-13) n = [0, lado, 0]; n = nrm(n);
    const k = cor(u, v); vert(g, p, [n[0] * lado, n[1] * lado, n[2] * lado], k[0], k[1] || 0, k[2] || 0);
  }
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    if (o.vira) g.i.push(a, c, b, b, c, d); else g.i.push(a, b, c, b, d, c);
  }
  if (o.dupla) { // folha fina visível dos dois lados
    const q = o.dupla, n0 = g.p.length / 3, ni = g.i.length;
    for (let i = 0; i < n0; i++) vert(g, [g.p[i * 3] - g.n[i * 3] * q, g.p[i * 3 + 1] - g.n[i * 3 + 1] * q, g.p[i * 3 + 2] - g.n[i * 3 + 2] * q], [-g.n[i * 3], -g.n[i * 3 + 1], -g.n[i * 3 + 2]], [g.c[i * 3], g.c[i * 3 + 1], g.c[i * 3 + 2]], g.a[i * 2], g.a[i * 2 + 1]);
    for (let i = 0; i < ni; i += 3) g.i.push(g.i[i + 1] + n0, g.i[i] + n0, g.i[i + 2] + n0);
  }
  return g;
}
const bola = (x, y, z, rx, ry, rz, cor, o = {}) => mov(grade(o.lados || 12, o.voltas || 8,
  (u, v) => [-sin(v * PI) * cos(u * 2 * PI), cos(v * PI), sin(v * PI) * sin(u * 2 * PI)],
  (u, v) => [o.base ? mc(cor, o.base, ss(.3, .8, v)) : cor, o.brilho || 0, o.verniz || 0], { vira: true }), { t: [x, y, z], r: o.r, s: [rx, ry, rz] });

// tubo ao longo de pontos [x,y,z,raio]; cor(f) recebe a fração 0..1 do comprimento
function tubo(pts, cor, o = {}) {
  const n = o.n || (pts.length - 1) * 4, L = o.lados || 7, g = novo(), P = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i <= n; i++) {
    const f = i / n * (pts.length - 1), k = min(pts.length - 2, floor(f)), t = f - k, q = j => pts[lim(k + j, 0, pts.length - 1)];
    P.push([0, 1, 2, 3].map(a => o.reto ? mix(q(0)[a], q(1)[a], t) : cr(q(-1)[a], q(0)[a], q(1)[a], q(2)[a], t)));
  }
  let N = null; const cf = typeof cor === 'function' ? cor : () => [cor, o.brilho || 0, o.verniz || 0];
  for (let i = 0; i <= n; i++) {
    const a = P[max(0, i - 1)], b = P[min(n, i + 1)], T = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (!N) N = nrm(cruz(T, abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
    const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = nrm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]);
    const B = cruz(T, N), k = cf(i / n), r = max(.0005, P[i][3]);
    for (let j = 0; j <= L; j++) {
      const w = j / L * 2 * PI, c = cos(w), s = sin(w), v = [N[0] * c + B[0] * s, N[1] * c + B[1] * s, N[2] * c + B[2] * s];
      vert(g, [P[i][0] + v[0] * r, P[i][1] + v[1] * r, P[i][2] + v[2] * r], v, k[0], k[1] || 0, k[2] || 0);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < L; j++) { const a = i * (L + 1) + j, b = a + 1, c = a + L + 1, d = c + 1; g.i.push(a, b, c, b, d, c); }
  return g;
}
// pena / lâmina angular: losango com nervura, aponta para +y, face em +z
function pena(l, w, c1, c2, o = {}) {
  const g = novo(), m = o.meio || .45, b = [0, 0, 0], e = [-w, l * m, 0], d = [w, l * m, 0], t = [0, l, 0], f = [0, l * m, w * .4], k = [0, l * m, -w * .28], cm = mc(c1, c2, .4), gl = o.brilho || 0, ga = o.brilhoBase || 0;
  const tri = (A, B, C, ca, cb, cc, s) => { const n = nrm(cruz([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]])), q = (p, c) => vert(g, p, n, lin(c).map(x => x * s), p === t ? gl : mix(ga, gl, p === b ? 0 : .35), o.verniz || .3), i = q(A, ca); q(B, cb); q(C, cc); g.i.push(i, i + 1, i + 2); };
  for (const [E, D, s] of [[e, f, .92], [f, d, 1.08]]) { tri(b, D, E, c1, cm, cm, s); tri(E, D, t, cm, cm, c2, s); }
  for (const [E, D] of [[d, k], [k, e]]) { tri(b, D, E, c1, cm, cm, .85); tri(E, D, t, cm, cm, c2, .85); }
  return mov(g, o);
}

// ---------------------------------------------------------------- campo de distância (formas que se fundem)
// E = elipsoide, K = cápsula cônica, linha = cadeia de cápsulas, par = dos dois lados
const E = (x, y, z, a, b, c, cor, o = {}) => ({ t: 0, x, y, z, a, b, c, cor: lin(cor), k: .08, ...o, m: o.r ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => gira(v, o.r)) : null });
const K = (x, y, z, X, Y, Z, r, r2, cor, o = {}) => { const bx = X - x, by = Y - y, bz = Z - z; return { t: 1, x, y, z, bx, by, bz, il: 1 / (bx * bx + by * by + bz * bz || 1), r, r2, cor: lin(cor), k: .08, ...o }; };
const linha = (pts, cor, o) => pts.slice(1).map((q, i) => K(pts[i][0], pts[i][1], pts[i][2], q[0], q[1], q[2], pts[i][3], q[3], typeof cor === 'function' ? cor(i / (pts.length - 2 || 1)) : cor, o));
const par = (...L) => L.flat().flatMap(q => [q, q.t ? { ...q, x: -q.x, bx: -q.bx } : { ...q, x: -q.x, m: q.m && q.m.map(v => [-v[0], v[1], v[2]]) }]);
function dist(q, x, y, z) {
  let a = x - q.x, b = y - q.y, c = z - q.z;
  if (q.t) { const h = lim((a * q.bx + b * q.by + c * q.bz) * q.il); a -= q.bx * h; b -= q.by * h; c -= q.bz * h; return sqrt(a * a + b * b + c * c) - (q.r + (q.r2 - q.r) * h); }
  if (q.m) { const m = q.m, u = a * m[0][0] + b * m[0][1] + c * m[0][2], v = a * m[1][0] + b * m[1][1] + c * m[1][2]; c = a * m[2][0] + b * m[2][1] + c * m[2][2]; a = u; b = v; }
  a /= q.a; b /= q.b; c /= q.c; const k0 = sqrt(a * a + b * b + c * c); a /= q.a; b /= q.b; c /= q.c;
  return k0 < 1e-3 ? -min(q.a, q.b, q.c) : k0 * (k0 - 1) / sqrt(a * a + b * b + c * c);
}
function campo(P, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < P.length; i++) { const q = P[i], k = q.k, v = dist(q, x, y, z), h = max(k - abs(d - v), 0) / k; d = min(d, v) - h * h * k * .25; }
  return d;
}
const grad = (P, x, y, z, e) => [campo(P, x + e, y, z) - campo(P, x - e, y, z), campo(P, x, y + e, z) - campo(P, x, y - e, z), campo(P, x, y, z + e) - campo(P, x, y, z - e)];
// Malha do campo, com cor misturada, pintura e sombra de contato assada.
// pintura: {x,y,z,a,b,c,cor,soft,brilho,verniz,par} ou {fn(x,y,z,n)->[cor,peso,brilho]}
let oco = false;
function molda(P, cel, tintas = [], o = {}) {
  if (oco) return novo(); // a malha já veio pronta do Worker
  P = P.flat(3); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const inc = (c, r) => c.forEach((v, i) => { const q = r.length ? r[i] : r; lo[i] = min(lo[i], v - q); hi[i] = max(hi[i], v + q); });
  for (const q of P) if (q.t) { inc([q.x, q.y, q.z], q.r); inc([q.x + q.bx, q.y + q.by, q.z + q.bz], q.r2); } else inc([q.x, q.y, q.z], q.m ? max(q.a, q.b, q.c) : [q.a, q.b, q.c]);
  const fg = P.reduce((m, q) => max(m, q.k), 0) * .6; for (let i = 0; i < 3; i++) { lo[i] -= fg; hi[i] += fg; } // folga para o inchaço da fusão
  const [ox, oy, oz] = lo.map(v => v - cel * 1.7), [nx, ny, nz] = hi.map((v, i) => ceil((v - lo[i]) / cel) + 5), f = new Float32Array(nx * ny * nz), B = 4, sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // blocos longe da superfície são pulados
    const c = campo(P, ox + (i + 1.5) * cel, oy + (j + 1.5) * cel, oz + (k + 1.5) * cel), longe = c > cel * 5.5 || c < -cel * 11;
    for (let n = k; n < min(nz, k + B); n++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) f[a + b * sy + n * sz] = longe ? c : campo(P, ox + a * cel, oy + b * cel, oz + n * cel);
  }
  const g = novo(), id = new Int32Array(f.length).fill(-1), ec = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], of = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], aoH = o.ao || cel * 4, eixos = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const t of tintas) if (t.r) t.m = eixos.map(v => gira(v, t.r));
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) if (f[s + of[q]] < 0) m |= 1 << q;
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of ec) if ((m >> a & 1) !== (m >> b & 1)) { const fa = f[s + of[a]], t = fa / (fa - f[s + of[b]]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    x = ox + (i + x / n) * cel; y = oy + (j + y / n) * cel; z = oz + (k + z / n) * cel;
    const e = cel * .3;
    for (let r = 0; r < 2; r++) { const G = grad(P, x, y, z, e), l2 = G[0] * G[0] + G[1] * G[1] + G[2] * G[2] || 1, d = lim(campo(P, x, y, z) * 2 * e / l2, -cel, cel); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; }
    const N = nrm(grad(P, x, y, z, e));
    let W = 0, c = [0, 0, 0], gl = 0, ve = 0, dm = 1e9; const ds = P.map(q => { const d = dist(q, x, y, z); dm = min(dm, d); return d; });
    P.forEach((q, a) => { if (ds[a] > dm + .6) return; const w = exp(-(ds[a] - dm) / (q.soft || .01 + cel * .22)); W += w; for (let b = 0; b < 3; b++) c[b] += q.cor[b] * w; gl += (q.brilho || 0) * w; ve += (q.verniz || 0) * w; });
    c = c.map(v => v / W); gl /= W; ve /= W;
    for (const t of tintas) {
      let w, tc, tg = t.brilho || 0; const tv = t.verniz;
      if (t.fn) { const r = t.fn(x, y, z, N); if (!r) continue; tc = lin(r[0]); w = r[1]; tg = r[2] || 0; }
      else { let q = [(t.par ? abs(x) : x) - t.x, y - t.y, z - t.z]; if (t.m) q = t.m.map(R => q[0] * R[0] + q[1] * R[1] + q[2] * R[2]); const k0 = sqrt((q[0] / t.a) ** 2 + (q[1] / t.b) ** 2 + (q[2] / t.c) ** 2), so = t.soft || .12; w = 1 - ss(1 - so, 1 + so, k0); tc = lin(t.cor); }
      w *= t.peso || 1; if (w <= 0) continue; c = c.map((v, a) => mix(v, tc[a], w)); gl = mix(gl, tg, w); if (tv != null) ve = mix(ve, tv, w);
    }
    const ao = mix(.5, 1, ss(0, .95, campo(P, x + N[0] * aoH, y + N[1] * aoH, z + N[2] * aoH) / aoH)) * mix(.86, 1.05, N[1] * .5 + .5), qa = mix(ao, 1, lim(gl));
    id[s] = vert(g, [x, y, z], N, [c[0] * qa, c[1] * qa, c[2] * qa], gl, ve);
  }
  const face = (a, b, c, d, v) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (v) g.i.push(a, b, c, a, c, d); else g.i.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = i + j * sy + k * sz, q = f[s] < 0;
    if (q !== f[s + 1] < 0) face(id[s], id[s - sy], id[s - sy - sz], id[s - sz], q);
    if (q !== f[s + sy] < 0) face(id[s], id[s - sz], id[s - sz - 1], id[s - 1], q);
    if (q !== f[s + sz] < 0) face(id[s], id[s - 1], id[s - 1 - sy], id[s - sy], q);
  }
  return g;
}
// lança um raio e devolve o ponto na superfície: rosto e adereços ficam colados no corpo
function toca(P, o, d) { let t = 0; for (let i = 0; i < 80; i++) { const v = campo(P, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < 1e-3) break; t += v * .75; if (t > 12) break; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; }
const frente = (P, x, y, z0 = 3.6) => toca(P, [x, y, z0], [0, 0, -1]);
// adesivo projetado de frente na superfície (boca, bochecha). fn(u,v)->[x,y]
const adesivo = (P, us, vs, fn, cor, sobra = .006) => { P = P.flat(3); return grade(us, vs, (u, v) => { const [x, y] = fn(u, v), q = frente(P, x, y); q[2] += sobra; return q; }, cor, { vira: true }); };
const disco = (cx, cy, rx, ry) => (u, v) => [cx + cos(u * 2 * PI) * rx * v, cy + sin(u * 2 * PI) * ry * v];
// linha de sorriso colada no rosto
const sorriso = (P, cx, cy, l, curva, r, cor) => { P = P.flat(3); const p = []; for (let i = 0; i <= 8; i++) { const k = i / 4 - 1, q = frente(P, cx + k * l, cy + curva * k * k); p.push([q[0], q[1], q[2], r * (1 - .55 * k * k)]); } return tubo(p, cor, { n: 12, lados: 5, verniz: .3 }); };

// olho com anéis exatos: pupila, íris em degradê, contorno e esclera
function olho(x, y, z, r, o = {}) {
  const { iris = '#c9761c', iris2 = '#ffd66b', pup = .38, ir = .78, branco = '#fff6ea', gira: yaw = .2, sobe = 0, sy = 1, brilho = 0 } = o, g = novo(), L = 20, P0 = '#0c0820', AR = '#120c2a';
  const an = [[0, P0], [pup, P0], [pup + .03, iris], [ir * .82, iris2], [ir, iris], [ir + .02, AR], [ir + .13, AR], [ir + .16, branco], [1.6, branco], [2.3, branco]];
  an.forEach(([a, c]) => { for (let j = 0; j <= L; j++) { const w = j / L * 2 * PI, n = [sin(a) * cos(w), sin(a) * sin(w), cos(a)], ehI = c === iris2 || c === iris, k = ehI ? mix(1.25, .6, .5 + .5 * sin(w)) : mix(1, .62, ss(0, 1, sin(w) * sin(a))); vert(g, n.map(v => v * r), n, lin(c).map(v => v * k), ehI ? brilho : 0, 1); } });
  for (let i = 0; i < an.length - 1; i++) for (let j = 0; j < L; j++) { const a = i * (L + 1) + j, c = a + L + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
  const e = mov(g, { r: [-sobe, yaw, 0] }), cx = yaw * .7;
  const pt = (a, b, s) => { const v = nrm([a, b, 1]); return bola(v[0] * r * .955, v[1] * r * .955, v[2] * r * .955, r * s, r * s, r * s * .42, '#ffffff', { lados: 8, voltas: 5, brilho: 1.1, r: [-b * .8, a * .8, 0] }); };
  // brilho no mesmo lado para os dois olhos (o espelhamento é tratado por olhos())
  return { base: mov(e, { t: [x, y, z], s: [1, sy, 1] }), luz: l => mov(junta([pt(cx * l - .34, .46 + sobe * .5, .2), pt(cx * l + .3, -.34 + sobe * .5, .1)]), { t: [x * l, y, z], s: [1, sy, 1] }) };
}
const olhos = (...a) => { const q = olho(...a); return junta([q.base, espelha(q.base), q.luz(1), q.luz(-1)]); };

// ---------------------------------------------------------------- montagem do esqueleto
function Rig(extra) {
  const B = {}, ord = [], R = {
    osso(n, pai, piv, ...gs) { B[n] = { n, pai, piv, gs, esc: 1 }; ord.push(n); return R; },
    par(n, pai, piv, ...gs) { const g = junta(gs), d = typeof pai === 'string'; R.osso(n + 'E', d ? pai : pai[0], piv, g); R.osso(n + 'D', d ? pai : pai[1], [-piv[0], piv[1], piv[2]], espelha(g)); return R; },
    // pálpebras dos dois olhos em duas malhas: giram no eixo que atravessa os olhos.
    // inclina > 0 = olhar meigo; < 0 = olhar bravo
    palpebras(pai, x, y, z, r, cor, o = {}) {
      const casca = c => grade(14, 6, (u, v) => { const a = u * 2 * PI, b = v * PI / 2; return [-sin(b) * cos(a) * r, cos(b) * r, sin(b) * sin(a) * r]; }, (u, v) => [mc(c, '#1a1236', v > .95 ? .8 : 0), 0, .15], { vira: true });
      const sy = o.sy || 1, f = (g, k) => junta([mov(g, { r: [0, 0, k], t: [x, y / sy, z] }), mov(g, { r: [0, 0, -k], t: [-x, y / sy, z] })]);
      R.osso('palpS', pai, [0, y, z], f(casca(cor), -(o.inclina || 0))); R.osso('palpI', pai, [0, y, z], f(mov(casca(o.corBaixo || cor), { s: [1, -1, 1] }), 0));
      for (const n of ['palpS', 'palpI']) { B[n].esc = sy; B[n].fino = 1; }
      return R;
    },
    // aumenta alguns ossos em torno de um ponto (proporção de cabeça, por exemplo)
    escala(ns, c, k) { const f = p => p.map((v, i) => c[i] + (v - c[i]) * k); for (const n of ns) { const b = B[n], y = b.esc, d = [c[0], c[1] / y, c[2]]; b.gs = [mov(junta(b.gs), { s: k, t: d.map(v => v - v * k) })]; b.piv = f(b.piv); } return R; },
    halo(osso, p, cor, tam, op = .5) { (R.halos = R.halos || []).push({ osso, p, cor, tam, op }); return R; },
    B, ord, ...extra
  };
  return R.osso('raiz', null, [0, 0, 0]);
}

// ---------------------------------------------------------------- material único por criatura
// brilho próprio, verniz, contorno de luz e clarão de dano no mesmo shader
function material(T) {
  const u = { uPulso: { value: 1 }, uFlash: { value: 0 }, uRim: { value: new T.Color(.34, .27, .36) }, uPele: { value: new T.Color(.5, .2, .1) }, uCab: { value: new T.Color(.03, .01, .01) } }, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 });
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec2 aux;varying vec2 vAux;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aux;');
    s.fragmentShader = 'varying vec2 vAux;uniform float uPulso,uFlash;uniform vec3 uRim;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.2,vAux.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*(vAux.x*uPulso+.05)+uRim*rim*(diffuseColor.rgb+.12)*(1.-min(vAux.x,1.))+vec3(1.,.82,.66)*uFlash;diffuseColor.rgb*=1.-.7*min(vAux.x,1.);');
    if (window.GRAFICO) GRAFICO.corpo(s, true);
  };
  return m;
}
let texHalo;
function haloTex(T) { if (texHalo) return texHalo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return texHalo = new T.CanvasTexture(c); }

const DEF = {};

// ================================================================ corpo humano paramétrico (autoria em 1,75 de altura)
const onda = (s, v, f = 0) => sin(s.t * v + f + s.sem * 6);
const anel = (y, rx, rz, r, cor, o = {}) => tubo(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * 2 * PI; return [sin(a) * rx + (o.x || 0), y + (o.cai || 0) * cos(a) + (o.onda || 0) * sin(a * 5), cos(a) * rz + (o.z || 0), r]; }), cor, { n: 28, lados: o.lados || 6, verniz: o.verniz || .1, brilho: o.brilho || 0 });
const lado = (P, l) => l > 0 ? P : P.map(q => [-q[0], q[1], q[2]]);
// tecido aberto (saia, casaco, capa): do anel de cima ao de baixo, com pregas; arco < 1 deixa a frente aberta
const pano = (y0, y1, a0, b0, a1, b1, c1, c2, o = {}) => grade(o.nu || 30, [0, .12, .3, .5, .7, .88, .95, 1], (u, v) => { const arco = o.arco || 1, w = arco === 1 ? u * 2 * PI : PI + (u - .5) * 2 * PI * arco, k = pow(v, o.curva || .8), d = 1 + (o.prega == null ? .06 : o.prega) * v * cos(w * (o.n || 9)); return [sin(w) * mix(a0, a1, k) * d, mix(y0, y1, v) + (o.barra || 0) * v * cos(w * (o.n || 9)), cos(w) * mix(b0, b1, k) * d + (o.z || 0) * v]; }, (u, v) => { const f = o.faixa && v > .84; return [f ? o.faixa : o.lista && floor(v * 7) % 2 ? c2 : mc(c1, c2, o.lista ? 0 : v * .8), f ? o.brilho || 0 : 0, .1]; }, { vira: true, dupla: .014 });
// ferramentas que contam o ofício
const gancho = (x, y, z, s, cor = '#c4703a') => tubo([[x, y, z, .016 * s], [x, y + .1 * s, z, .015 * s], [x + .07 * s, y + .17 * s, z, .014 * s], [x + .13 * s, y + .1 * s, z, .012 * s], [x + .1 * s, y + .05 * s, z, .004]], cor, { n: 14, lados: 6, verniz: .8 });
const lampiao = (x, y, z, r, cor = '#ffbe45') => [bola(x, y, z, r * .74, r, r * .74, cor, { brilho: 1.25, base: '#ff8420', lados: 12, voltas: 8, verniz: .8 }), bola(x, y + r * .95, z, r * .72, r * .3, r * .72, '#9a5426', { verniz: .8 }), bola(x, y - r * .95, z, r * .72, r * .24, r * .72, '#9a5426', { verniz: .8 }), [0, 1, 2, 3].map(i => { const a = i * PI / 2 + PI / 4; return tubo([[x + sin(a) * r * .6, y + r * .9, z + cos(a) * r * .6, r * .07], [x + sin(a) * r * .92, y, z + cos(a) * r * .92, r * .07], [x + sin(a) * r * .6, y - r * .9, z + cos(a) * r * .6, r * .07]], '#9a5426', { n: 6, lados: 5, verniz: .8 }); }), tubo([[x - r * .5, y + r * 1.15, z, r * .07], [x, y + r * 1.75, z, r * .08], [x + r * .5, y + r * 1.15, z, r * .07]], '#9a5426', { n: 10, lados: 5, verniz: .8 })];
// cabelo crespo ou cacheado: cachos espalhados sobre um elipsoide
const cachos = (x, y, z, a, b, c, r, n, cor, filtro) => Array.from({ length: n }, (_, i) => { const h = 1 - 2 * (i + .5) / n, q = sqrt(1 - h * h), w = i * 2.39996; return [x + cos(w) * q * a, y + h * b, z + sin(w) * q * c, i]; }).filter(p => !filtro || filtro(p)).map(p => E(p[0], p[1], p[2], r * (1 + .18 * sin(p[3] * 5.1)), r, r, cor, { k: r * .5, verniz: .25 }));

function gente(o) {
  const r = Rig({ height: 1.75 * (o.tam || 1), tam: o.tam || 1, boca: [0, 1.4, .2], cor: o.cor || '#ffbe45', pers: { curva: 0, ritmo: 1, gesto: 1, cima: -.8, sob: 0, ...o.pers }, ...(o.rig || {}) });
  r.pele = o.pele; r.cab = o.cabelo; const { pele, cabelo, L = 1, B = 1, Q = 1, G = 1, camisa, calca, bota } = o, P2 = mc(pele, '#ff5a4a', .22), CS = mc(pele, '#2a0f14', .62);
  const cl = .03;
  r.osso('quadril', 'raiz', [0, .8, 0], molda([E(0, .81, 0, .148 * Q, .11, .118 * Q, calca), par(K(.075 * Q, .77, 0, .095, .66, 0, .088 * G, .08 * G, calca, { k: .06 }))], cl), (o.noQuadril || (() => []))());
  // tronco
  const tr = [E(0, 1.1, -.005, .165 * L, .15, .112 * L, camisa), E(0, .94, .005 + (B - 1) * .07, .142 * B, .14, .112 * B, camisa, { k: .1 }), par(E(.145 * L, 1.195, -.005, .066, .052, .062, camisa, { k: .06 })), o.busto ? par(E(.066, 1.085, .075, .07, .066, .055, camisa, { k: .05 })) : [], (o.maisTronco || [])];
  r.osso('tronco', 'quadril', [0, .86, 0], molda(tr, cl, o.tintaTronco || []), (o.noTronco || (() => []))(tr.flat(3)));
  // cabeça e rosto
  const { nariz = 1, cilio = o.busto ? 1 : .55, labio = 1, queixo = 1, bochecha = 1, olho: ol = {} } = o, ey = 1.492, ex = .073, er = .046 * (o.olhao || 1);
  const cab = [E(0, 1.53, -.012, .172, .18, .178, pele), E(0, 1.425, .03, .128 * bochecha, .115, .128, pele, { k: .07 }), E(0, 1.342, .08, .055 * queixo, .042, .052, pele, { k: .06 }), par(E(.086, 1.425, .095, .052 * bochecha, .046, .046, pele, { k: .05 })), par(E(.172, 1.475, -.01, .024, .046, .03, pele, { k: .02, r: [0, .3, -.1] })), K(0, 1.505, .158, 0, 1.45, .196, .015, .026 * nariz, pele, { k: .045 }), par(E(.02 * nariz, 1.442, .18, .017 * nariz, .015, .019, pele, { k: .034 })), K(0, 1.2, -.012, 0, 1.38, 0, .064 * (o.pescoco || 1), .062, pele, { k: .05 })], cf = cab.flat(3);
  const fios = (o.cabelos || []).flat(3), by = 1.368;
  r.osso('cabeca', 'tronco', [0, 1.3, -.005], molda(cab, .02, [{ x: .098, y: 1.43, z: .14, a: .038, b: .026, c: .06, cor: P2, par: 1, soft: .6, peso: .5 }, { x: 0, y: 1.447, z: .215, a: .024, b: .018, c: .02, cor: P2, soft: .6, peso: .35 }, ...(o.tintaRosto || [])], { ao: .05 }),
    fios.length ? molda(fios, o.celCabelo || .026, o.tintaCabelo || []) : [],
    olhos(ex, ey, .128, er, { sy: 1.2, gira: .22, iris: '#3c1c10', iris2: '#8f5226', pup: .46, ir: .92, branco: '#fff4e8', ...ol }),
    sorriso(cf, 0, by, .048, (o.canto == null ? .016 : o.canto), .0085 * labio, mc(pele, '#8a1f35', .6)), labio > 1.05 ? sorriso(cf, 0, by - .016, .028, .008, .009 * labio, mc(pele, '#d0485a', .42)) : [],
    (o.noRosto || (() => []))(cf));
  r.palpebras('cabeca', ex, ey, .128, er * 1.085, mc(pele, '#3a1420', .12), { sy: 1.2, inclina: o.olhar || 0 });
  // cílio preso na borda da pálpebra: acompanha a piscada
  { const R = er * 1.1, l = dois(tubo([-1.15, -.6, 0, .6, 1.15, 1.5].map((a, i) => [ex + sin(a) * R * (i > 4 ? 1.22 : 1), ey / 1.2 + (i > 4 ? .008 : i > 3 ? .003 : 0), .128 + cos(a) * R, [.002, .0045, .0055, .006, .0065, .001][i] * cilio]), '#1d1020', { n: 15, lados: 5 })); r.B.palpS.gs.push(l); }
  const sy = ey + .082 + (o.sobAlta || 0), sb = [[-.042, -.006, .8], [-.012, .01, 1], [.022, .012, 1], [.048, -.004, .35]].map(([a, b, w]) => { const q = frente(cf, ex + a, sy + b); return [q[0], q[1], q[2] + .002, .0095 * w * (o.sobG || 1)]; });
  r.par('sob', 'cabeca', [ex, sy, .15], tubo(sb, o.sobCor || cabelo, { n: 9, lados: 6 })); r.B.sobE.fino = r.B.sobD.fino = 1;
  r.osso('boca', 'cabeca', [0, by + .004, .17], adesivo(cf, 16, [0, .5, .8, 1], disco(0, by - .012, .036, .028), (u, v) => { const q = sin(u * 2 * PI) * v; return [q > .42 ? '#fff6ea' : q < -.35 ? '#e2606a' : '#4a1626', 0, .4]; }, .007));
  r.B.boca.fino = 1;
  // braços: ombro, cotovelo e punho configuráveis (quem segura algo já nasce com o braço dobrado)
  const bra = (n, l, P) => { const [S, C, W] = P, d = nrm([W[0] - C[0], W[1] - C[1], W[2] - C[2]]), at = k => [W[0] + d[0] * k, W[1] + d[1] * k, W[2] + d[2] * k], M = o.manga === 'curta' ? .55 : 1, m = o.mangaG || 1, esp = g => l > 0 ? junta([g]) : espelha(junta([g]));
    const cm = o.corManga || camisa, meio = [mix(S[0], C[0], M), mix(S[1], C[1], M), mix(S[2], C[2], M)];
    r.osso('braco' + n, 'tronco', lado([S], l)[0], esp([molda([K(...S, ...C, .05 * G, .04 * G, M < 1 ? pele : cm), K(...S, ...meio, .06 * G * m, .05 * G * m, cm, { k: .03 })], .026)]));
    const pul = at(-.01), mao = at(.048), f = at(.088), g = at(.137), lat = nrm(cruz(d, [1, 0, 0])), mg = o.antebraco === 'pele' ? [] : [K(...C, ...pul, .046 * G * m, (o.punho || .04) * m, cm, { k: .02 })];
    r.osso('ante' + n, 'braco' + n, lado([C], l)[0], esp([molda([K(...C, ...W, .041 * G, .03 * G, o.antebraco === 'pele' ? pele : cm), mg, E(...mao, .031, .038, .041, o.luva || pele, { k: .03 }), [-1.5, -.5, .5, 1.5].map(i => K(f[0] + lat[0] * i * .021, f[1] + lat[1] * i * .021, f[2] + lat[2] * i * .021, g[0] + lat[0] * i * .02, g[1] + lat[1] * i * .02 + abs(i) * .005, g[2] + lat[2] * i * .02, .0155, .0125, o.luva || pele, { k: .012 })), K(mao[0] - .012, mao[1] + .012, mao[2] + .026, f[0] - .026, f[1] + .008, f[2] + .052, .0165, .0135, o.luva || pele, { k: .016 })], .0165), (o['naMao' + n] || (() => []))(mao)]), []);
  };
  const S0 = [.183 * L, 1.198, -.005], rep = [S0, [.262 * L + .01, .99, -.012], [.302 * L + .012, .81, .03]];
  bra('E', 1, o.bracoE || rep); bra('D', -1, o.bracoD || rep);
  // pernas
  const pe = o.pe || 1;
  r.par('coxa', 'quadril', [.095, .76, 0], molda([K(.095, .76, 0, .1, .43, .004, .086 * G, .06 * G * (o.larga || 1), calca)], .03));
  r.par('canela', ['coxaE', 'coxaD'], [.1, .43, .004], molda([K(.1, .43, .004, .1, .12, -.008, .058 * G, .042 * G, o.canela || calca), o.barraCalca ? [K(.1, .44, .004, .1, o.barraCalca, .004, .064 * G * (o.larga || 1), .066 * G * (o.larga || 1), calca, { k: .015 })] : [], o.cano ? K(.1, .1, -.008, .1, o.cano, -.004, .056, .062 * G, bota, { k: .02 }) : [], E(.102, .052, .045, .052 * pe, .05, .108 * pe, bota, { k: .04 }), E(.1, .07, -.02, .046, .06, .05, bota, { k: .03 })], .024, [{ fn: (x, y) => [o.sola || CS, ss(.026, .014, y)] }, ...(o.tintaPe || [])]), (o.naBota || (() => []))());
  return r;
}

// ================================================================ corpo adulto (cabeça menor, pernas longas, cintura e mãos definidas)
// Mesmos ossos de gente(); o que muda é a proporção. perna = [altura da coxa, coxa, canela até o chão], usada pela marcha.
function adulta(o) {
  const { pele, cabelo, camisa, calca, bota, L = 1, C = 1, Q = 1, G = 1, busto = 0, nariz = 1, labio = 1, queixo = 1, maxilar = 1, olhao: _ol = 1 } = o, cl = .026, hom = !busto;
  const r = Rig({ height: 1.75 * (o.tam || 1), meio: .02, tam: o.tam || 1, boca: [0, 1.53, .12], cor: o.cor || '#ffbe45', pers: { curva: 0, ritmo: 1, gesto: 1, cima: -.8, sob: 0, cab: 1, perna: [.9, .4, .5], mento: 1, ...o.pers }, ...(o.rig || {}) });
  r.pele = pele; const CORA = mc(pele, '#ff4a3a', .3), SOMB = mc(pele, '#3a1018', .4), LAB = o.batom || mc(pele, '#b8283c', .45);
  // quadril
  r.osso('quadril', 'raiz', [0, .95, 0], molda([E(0, .96, -.004, .128 * Q, .1, .098 * Q, calca), par(E(.058 * Q, .905, -.036, .068 * Q, .076, .07, calca, { k: .06 }), K(.072 * Q, .9, 0, .086, .8, .002, .08 * G, .074 * G, calca, { k: .05 })), o.maisQuadril || []], cl), (o.noQuadril || (() => []))());
  // tronco
  const tr = [E(0, 1.07, 0, .102 * C, .11, .08 * C, camisa), E(0, 1.245, -.008, .128 * L, .135, .092 * (hom ? 1.06 : 1), camisa, { k: .09 }), par(E(.112 * L, 1.362, -.012, .052, .04, .05, camisa, { k: .06 })), E(0, 1.385, -.016, .078 * L, .035, .05, camisa, { k: .05 }), busto ? par(E(.05, 1.248, .062, .05, .05, .045, camisa, { k: .035 })) : [], o.maisTronco || []];
  r.osso('tronco', 'quadril', [0, 1.02, 0], molda(tr, cl, o.tintaTronco || []), (o.noTronco || (() => []))(tr.flat(3)));
  // rosto: malha fina, lábios à parte e olhos amendoados assentados na pele (sem globo saltado)
  const F = { ow: .0225, oh: .0148, ex: .0405, ey: 1.6, ir: .0136, canto: .0032, cima: 1, maca: 1, ...(o.rosto || {}) }, ex = F.ex, ey = F.ey, m = maxilar;
  const cab = [E(0, 1.64, -.016, .095, .11, .114, pele), E(0, 1.596, .012, .076, .066, .087, pele, { k: .06 }), E(0, 1.556, .022, .0545 * m, .058, .074, pele, { k: .06 }), E(0, 1.5, .062, .0185 * queixo * m, .0165, .025, pele, { k: .06 }), par(K(.054 * m, 1.55, -.002, .03 * m, 1.51, .042, .012, .011, pele, { k: .04 })), par(E(.047, 1.571, .058, .022, .014, .024, pele, { k: .045 })), par(E(.094, 1.588, -.01, .01, .027, .018, pele, { k: .012, r: [0, .35, -.12] })),
    K(0, 1.608, .094, 0, 1.574, .114, .006 * nariz, .0085 * nariz, pele, { k: .02 }), E(0, 1.568, .116, .0098 * nariz, .008, .0095, pele, { k: .01 }), par(E(.0095 * nariz, 1.5645, .1045, .0072 * nariz, .0058, .008, pele, { k: .01 })), E(0, 1.533, .081, .024, .016, .016, pele, { k: .03 }), K(0, 1.4, -.014, 0, 1.54, -.012, .048 * (o.pescoco || 1), .042 * (o.pescoco || 1), pele, { k: .04 })], cf = cab.flat(3);
  const zf = (x, y) => frente(cf, x, y)[2], fios = (o.cabelos || []).flat(3);
  // pele: luz macia. A normal do rosto é puxada para a de um ovo liso, para o nariz e as maçãs não mancharem
  const face = molda(cab, .0092, [{ x: .05, y: 1.563, z: .08, a: .026, b: .017, c: .04, cor: CORA, par: 1, soft: .9, peso: .34 }, { x: ex, y: ey + .013, z: .09, a: .03, b: .012, c: .04, cor: SOMB, par: 1, soft: .9, peso: .26 }, { x: 0, y: 1.5595, z: .112, a: .012, b: .0045, c: .02, cor: SOMB, soft: .7, peso: .6 }, { x: .0075, y: 1.5605, z: .108, a: .0042, b: .003, c: .02, cor: '#2a0d10', par: 1, soft: .5, peso: .7 }, { x: 0, y: 1.572, z: .125, a: .006, b: .008, c: .016, cor: mc(pele, '#ffd0a0', .35), soft: .9, peso: .55 }, { x: 0, y: 1.518, z: .1, a: .02, b: .004, c: .03, cor: SOMB, soft: .9, peso: .35 }, ...(o.tintaRosto || [])], { ao: .012 });
  for (let i = 0; i < face.p.length; i += 3) { const x = face.p[i], y = face.p[i + 1], z = face.p[i + 2], kn = 1 - ss(1.7, .8, sqrt((x / .02) ** 2 + ((y - 1.574) / .028) ** 2)) * .9, k = .5 * kn * ss(.0, .05, z) * ss(1.485, 1.505, y), q = nrm([x / .0088, (y - 1.585) / .0125, (z + .012) / .0125]), v = nrm([mix(face.n[i], q[0], k), mix(face.n[i + 1], q[1], k), mix(face.n[i + 2], q[2], k)]); face.n[i] = v[0]; face.n[i + 1] = v[1]; face.n[i + 2] = v[2]; }
  // lábios: arco do cupido em cima, cheio embaixo
  const by = 1.5325, lz = zf(0, by), L3 = labio, LA = mc(LAB, '#2a0810', .22), lab = [K(0, by + .0036, lz - .0006, .0105 * L3, by + .0044, lz - .0022, .0036, .0036, LA, { k: .004, verniz: .3 }), K(.0105 * L3, by + .0044, lz - .0022, .0245 * L3, by + .001 + (o.canto || 0) * .5, zf(.0245, by) - .0022, .0036, .0012, LA, { k: .003, verniz: .3 })];
  const labios = molda([par(...lab), K(-.0095 * L3, by - .0045, lz - .0012, .0095 * L3, by - .0045, lz - .0012, .0046, .0046, LAB, { k: .003, verniz: .3 }), par(K(.0095 * L3, by - .0045, lz - .0012, .0225 * L3, by + (o.canto || 0) * .4, zf(.02, by) - .002, .0042, .001, LAB, { k: .003, verniz: .3 }))], .0034, [], { ao: .004 });
  const risco = tubo([-1, -.66, -.33, 0, .33, .66, 1].map(k => { const x = k * .0252 * L3, y = by - .0002 + (o.canto || 0) * abs(k) ** 1.6 + (abs(k) < .4 ? -.0006 * (1 - abs(k) * 2) : 0); return [x, y, zf(x, y) + (abs(k) < .95 ? .0024 * (1 - k * k) + .0006 : .0002), .00105 * (1 - .5 * abs(k))]; }), mc(LAB, '#1a0408', .78), { n: 14, lados: 4 });
  // olho: contorno amendoado y(u), u de -1 (dentro) a 1 (fora)
  const cimaO = u => F.oh * F.cima * pow(max(0, 1 - pow(abs(u * .96 + .06), 2.3)), .72) + F.canto * u * .8, baixoO = u => -F.oh * .78 * pow(max(0, 1 - pow(abs(u * .98 - .1), 2.6)), .8) + F.canto * u * .8, noOlho = (x, y, s) => [x, y, zf(x, y) + s], O = o.olho || {};
  const us = [-1, -.94, -.82, -.66, -.45, -.22, 0, .22, .45, .66, .82, .94, 1].map(v => v * .5 + .5), corpoO = (s, cor, vs = [0, .16, .5, 1]) => grade(us, vs, (u, v) => { u = u * 2 - 1; return noOlho(ex + u * F.ow, ey + mix(cimaO(u), baixoO(u), v), s); }, cor, { vira: true });
  const branco = corpoO(.0010, (u, v) => [mc('#f4ebe6', '#8d7480', v < .1 ? .75 : v < .3 ? .32 : 0), .1, .25]), ci = [ex - .0004, ey + .0008], I1 = O.iris || '#3c1c10', I2 = O.iris2 || '#8f5226';
  const discoO = (cx, cy, aneis, s, L = 20) => { const g = novo(), P = (x, y) => { const u = lim((x - ex) / F.ow, -1, 1); return noOlho(ex + u * F.ow, ey + min(cimaO(u), max(baixoO(u), y - ey)), s); }; aneis.forEach(([r_, c, e = 0]) => { for (let j = 0; j <= L; j++) { const w = j / L * 2 * PI, q = P(cx + cos(w) * r_, cy + sin(w) * r_), f = e ? mix(1.35, .55, .5 + .5 * sin(w)) : 1; vert(g, q, [0, 0, 1], lin(c).map(v => v * f), e * .22, .6); } }); for (let i = 0; i < aneis.length - 1; i++) for (let j = 0; j < L; j++) { const a = i * (L + 1) + j, c = a + L + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); } return g; };
  const R0 = F.ir, iris = discoO(ci[0], ci[1], [[0, '#0b0610'], [R0 * .42, '#0b0610'], [R0 * .48, I1, 1], [R0 * .8, I2, 1], [R0 * .9, I1, 1], [R0 * .93, '#160a12'], [R0, '#160a12']], .0019), luz = l => [discoO(ci[0] + l * -R0 * .34, ci[1] + R0 * .42, [[0, '#ffffff'], [R0 * .25, '#ffffff']], .0026, 9), discoO(ci[0] + l * R0 * .36, ci[1] - R0 * .4, [[0, '#ffe9d2'], [R0 * .12, '#ffe9d2']], .0026, 7)].map(g => { for (let i = 0; i < g.a.length; i += 2) g.a[i] = .9; return g; });
  const PEST = '#160b12', Cl = o.cilio == null ? (busto ? 1 : .55) : o.cilio, cilioC = tubo([-1, -.7, -.35, 0, .35, .7, .96, 1.16].map((u, i) => { const v = min(u, 1); return noOlho(ex + u * F.ow, ey + cimaO(v) + (i === 7 ? .0036 : .0006), .0022).concat([.0006, .0013, .0018, .0021, .0024, .0025, .0019, .0003][i] * Cl); }), PEST, { n: 18, lados: 5 }), cilioB = tubo([-.5, 0, .5, .98].map((u, i) => noOlho(ex + u * F.ow, ey + baixoO(u) - .0002, .0012).concat([.0002, .0005, .0007, .0009][i])), mc(PEST, pele, .25), { n: 9, lados: 4 });
  const dobra = tubo([-.86, -.4, .1, .6, 1.02].map((u, i) => noOlho(ex + u * F.ow, ey + cimaO(min(u, .92)) + .0052 - .0012 * abs(u), .0002).concat([.0002, .0008, .001, .0009, .0002][i])), mc(pele, '#2a0f14', .62), { n: 12, lados: 4 });
  r.osso('cabeca', 'tronco', [0, 1.43, -.01], face, labios, risco, fios.length ? molda(fios, o.celCabelo || .016, o.tintaCabelo || []) : [], dois([branco, iris, cilioC, cilioB, dobra]), luz(1), luz(-1).map(espelha), (o.noRosto || (() => []))(cf));
  // pálpebra que desce de cima (o piscar é um encolher na vertical)
  const palp = corpoO(.0034, (u, v) => [v > .9 ? PEST : mc(pele, SOMB, .35), 0, .05], [0, .5, .86, .92, 1]); r.osso('palpS', 'cabeca', [0, ey + F.oh * .8, .09], dois(palp)); r.B.palpS.fino = 1; r.pers.plano = 1;
  const sy = ey + .0262 + (o.sobAlta || 0), sb = [[-.023, .0008, .55], [-.012, .0026, .95], [.004, .0044, .95], [.018, .0038, .62], [.03, -.001, .12]].map(([a, b, w]) => { const q = frente(cf, ex + a, sy + b); return [q[0], q[1], q[2] + .0004, .0036 * w * (o.sobG || 1)]; });
  r.par('sob', 'cabeca', [ex, sy, .1], tubo(sb, o.sobCor || cabelo, { n: 12, lados: 5, verniz: .22 })); r.B.sobE.fino = r.B.sobD.fino = 1;
  r.osso('boca', 'cabeca', [0, by, .1], (() => { const g = grade(16, [0, .5, .8, 1], (u, v) => { const x = cos(u * 2 * PI) * .0165 * v, y = by - .004 + sin(u * 2 * PI) * .011 * v; return [x, y, zf(x, by) + .0042]; }, (u, v) => { const q = sin(u * 2 * PI) * v; return [q > .5 ? '#fff6ea' : q < -.35 ? '#c9505c' : '#2c0a14', 0, .3]; }, { vira: true }); return g; })()); r.B.boca.fino = 1;
  // braços
  const bra = (n, l, P) => { const [S, K_, W] = P, d = nrm([W[0] - K_[0], W[1] - K_[1], W[2] - K_[2]]), at = k => [W[0] + d[0] * k, W[1] + d[1] * k, W[2] + d[2] * k], MG = o.manga == null ? 1 : o.manga, cm = o.corManga || camisa, luva = o.luva || pele, dedo = o.dedo || pele, g = o.mangaG || 1;
    const esp = x => l > 0 ? junta([x]) : espelha(junta([x])), meio = [0, 1, 2].map(i => mix(S[i], K_[i], MG));
    r.osso('braco' + n, 'tronco', lado([S], l)[0], esp([molda([K(...S, ...K_, .042 * G, .035 * G, MG < 1 ? pele : cm), E(S[0] - .006, S[1] - .004, S[2], .05 * G, .05 * G, .05 * G, cm, { k: .03 }), MG > 0 ? K(...S, ...meio, .05 * G * g, .043 * G * g, cm, { k: .02 }) : []], .022), (o.noBraco || (() => []))(S, K_)]));
    const mao = at(.042), f = at(.076), h = at(.108), t = at(.132), lat = nrm(cruz(d, [1, 0, 0])), q = (p, i, k, e = 0) => [p[0] + lat[0] * i * k + e, p[1] + lat[1] * i * k, p[2] + lat[2] * i * k], ma = o.antebraco === 'pele' ? pele : cm;
    r.osso('ante' + n, 'braco' + n, lado([K_], l)[0], esp([molda([K(...K_, ...at(-.1), .036 * G, .034 * G, ma), K(...at(-.12), ...W, .034 * G, .0225 * G, ma, { k: .03 }), E(...mao, .0165, .037, .031, luva, { k: .018 }),
      [-1.5, -.5, .5, 1.5].map(i => { const c = abs(i + .5) < .6 ? .004 : 0; return [K(...q(f, i, .0152), ...q(h, i, .0142, -.004), .0092, .0084, luva, { k: .006 }), K(...q(h, i, .0142, -.004), ...q([t[0], t[1] + (i > 1 ? .012 : 0) - c, t[2]], i, .0132, -.012), .0084, .0068, dedo, { k: .006 })]; }),
      K(mao[0] - .004, mao[1] + .014, mao[2] + .02, f[0] - .014, f[1] + .012, f[2] + .04, .0115, .0092, luva, { k: .012 }), K(f[0] - .014, f[1] + .012, f[2] + .04, h[0] - .02, h[1] + .018, h[2] + .042, .009, .0068, dedo, { k: .006 })], .0135), (o['naMao' + n] || (() => []))(mao), (o.noPulso || (() => []))(K_, W)]));
  };
  const S0 = [.152 * L, 1.372, -.012], rep = [S0, [.196 * L + .008, 1.12, -.024], [.222 * L + .012, .885, .022]];
  bra('E', 1, o.bracoE || rep); bra('D', -1, o.bracoD || rep);
  // pernas: coxa, joelho, panturrilha e bota com salto baixo
  const lg = o.larga || 1, cp = o.canela || calca, bt = o.cano || .16, pe = o.pe || 1;
  r.par('coxa', 'quadril', [.076, .9, 0], molda([K(.078, .9, 0, .088, .5, .006, .08 * G, .05 * G * lg, calca), lg > 1.1 ? E(.088, .58, .004, .062 * lg, .1, .062 * lg, calca, { k: .06 }) : []], cl));
  r.par('canela', ['coxaE', 'coxaD'], [.088, .5, .006], molda([K(.088, .5, .006, .09, .12, -.012, .049 * G * lg, .033 * G, cp), E(.089, .37, -.022, .044 * G, .1, .046 * G, cp, { k: .04 }), o.barraCalca ? K(.088, .5, .006, .09, o.barraCalca, .0, .052 * lg, .058 * lg, calca, { k: .015 }) : [],
    K(.09, .1, -.014, .089, bt, -.012, .043, .043 + max(0, bt - .16) * .085, bota, { k: .012 }), E(.09, .095, -.014, .042, .042, .044, bota, { k: .02 })], .023), (o.naBota || (() => []))());
  r.par('pe', ['canelaE', 'canelaD'], [.09, .1, -.014], molda([E(.09, .092, -.014, .04, .042, .042, bota, { k: .03 }), E(.092, .05, .05, .04 * pe, .04, .092 * pe, bota, { k: .035 }), E(.09, .062, -.018, .038, .055, .042, bota, { k: .03 }), E(.092, .034, .1, .036 * pe, .028, .045 * pe, bota, { k: .03 })], .021, [{ fn: (x, y) => [o.sola || SOMB, ss(.024, .013, y)] }, ...(o.tintaPe || [])]), (o.noPe || (() => []))());
  return r;
}
// mecha enrolada: hélice que cai de um ponto a outro. voltas e raio dão o cacho
const mecha = (a, b, c, R, v, g, cor, o = {}) => { const n = o.n || Math.round(v * 6), p = []; for (let i = 0; i <= n; i++) { const f = i / n, w = f * v * 2 * PI + (o.fase || 0), k = R * min(1, f * 5) * (1 - .35 * f), u = 1 - f; p.push([u * u * a[0] + 2 * u * f * b[0] + f * f * c[0] + cos(w) * k, u * u * a[1] + 2 * u * f * b[1] + f * f * c[1], u * u * a[2] + 2 * u * f * b[2] + f * f * c[2] + sin(w) * k, g * (f > .86 ? mix(1, .25, (f - .86) / .14) : mix(.8, 1, min(1, f * 4))) * (i % 2 ? .84 : 1.1)]); } return tubo(p, typeof cor === 'function' ? cor : f => { const k = Math.round(f * n) % 2 ? .62 : 1.12; return [mc(cor, o.ponta || cor, f).map(v => v * k), 0, .3]; }, { n: n, lados: o.lados || 5 }); };

// ================================================================ moradores no corpo adulto
// Cada morador foi desenhado sobre o corpo antigo, de cabeça grande. traje() monta o corpo novo e leva roupa, cabelo e objetos para as medidas dele.
const escada = P => v => { let i = 1; while (i < P.length - 1 && v > P[i][0]) i++; const [a, b] = P[i - 1], [c, d] = P[i]; return b + (d - b) * (v - a) / (c - a); };
const YT = [[0, 0], [.12, .12], [.43, .5], [.81, .955], [.94, 1.085], [1.1, 1.252], [1.198, 1.372], [1.262, 1.436], [1.3, 1.474], [2, 2.12]], YC = [[1, 1.17], [1.15, 1.335], [1.3, 1.478], [1.368, 1.5325], [1.492, 1.6], [1.53, 1.632], [1.71, 1.752], [2, 1.94]];
const XT = [[0, .95], [.45, .92], [.81, .87], [.94, .77], [1.1, .8], [1.198, .83], [1.262, .74], [1.4, .8]], ZT = [[0, .95], [.45, .93], [.81, .86], [.94, .8], [1.1, .84], [1.262, .8], [1.4, .8]];
const mapaT = { y: escada(YT), iy: escada(YT.map(q => [q[1], q[0]])), x: escada(XT), z: escada(ZT), z0: -.004 }, mapaC = { y: escada(YC), iy: escada(YC.map(q => [q[1], q[0]])), x: escada([[1.2, .64], [1.32, .58], [1.42, .553], [2, .553]]), z: escada([[1.2, .72], [1.32, .655], [1.42, .64], [2, .64]]), z0: -.008 };
const leva = (M, p) => [p[0] * M.x(p[1]), M.y(p[1]), M.z0 + p[2] * M.z(p[1])], volta_ = (M, p) => { const y = M.iy(p[1]); return [p[0] / M.x(y), y, (p[2] - M.z0) / M.z(y)]; }, esc_ = (M, y) => [M.x(y), (M.y(y + .02) - M.y(y - .02)) / .04, M.z(y)];
function levaMalha(M, g) { if (Array.isArray(g)) g = junta(g); const o = { ...g, p: [], n: [] }; for (let i = 0; i < g.p.length; i += 3) { const e = esc_(M, g.p[i + 1]), n = nrm([g.n[i] / e[0], g.n[i + 1] / e[1], g.n[i + 2] / e[2]]); o.p.push(...leva(M, [g.p[i], g.p[i + 1], g.p[i + 2]])); o.n.push(...n); } return o; }
const levaForma = (M, L, inf = 1) => L.flat(4).map(q => { const e = esc_(M, q.y), [x, y, z] = leva(M, [q.x, q.y, q.z]), md = (e[0] + e[1] + e[2]) / 3 * inf; if (!q.t) return { ...q, x, y, z, a: q.a * e[0] * inf, b: q.b * (q.m ? md : e[1]) * inf, c: q.c * e[2] * inf, k: q.k * md }; const f = leva(M, [q.x + q.bx, q.y + q.by, q.z + q.bz]), bx = f[0] - x, by = f[1] - y, bz = f[2] - z; return { ...q, x, y, z, bx, by, bz, il: 1 / (bx * bx + by * by + bz * bz || 1), r: q.r * md, r2: q.r2 * md, k: q.k * md }; });
const levaTinta = (M, L) => (L || []).map(t => { if (t.fn) return { ...t, fn: (x, y, z, n) => t.fn(...volta_(M, [x, y, z]), n) }; const e = esc_(M, t.y), [x, y, z] = leva(M, [t.x, t.y, t.z]); return { ...t, x, y, z, a: t.a * e[0], b: t.b * e[1], c: t.c * e[2] }; });
function traje(o) {
  const { pele, cabelo, L = 1, B = 1, Q = 1, nariz = 1, bochecha = 1, queixo = 1, novo: N = {} } = o, X = f => (...a) => [levaMalha(mapaT, junta([f(...a)]))];
  // o rosto antigo ainda serve de molde para óculos e bigode
  const cf = [E(0, 1.53, -.012, .172, .18, .178, pele), E(0, 1.425, .03, .128 * bochecha, .115, .128, pele, { k: .07 }), E(0, 1.342, .08, .055 * queixo, .042, .052, pele, { k: .06 }), par(E(.086, 1.425, .095, .052 * bochecha, .046, .046, pele, { k: .05 })), K(0, 1.505, .158, 0, 1.45, .196, .015, .026 * nariz, pele, { k: .045 })].flat(3), ve = o.idade || 0, RUGA = mc(pele, '#2a0f14', .55);
  // braço dobrado: mesma direção do antigo, comprimento do novo
  const S1 = [.152 * L, 1.372, -.012], anda = (a, b, de, k) => [a[0] + (b[0] - de[0]) * k, a[1] + (b[1] - de[1]) * k, a[2] + (b[2] - de[2]) * k], braco = P => { if (!P) return; const c = anda(S1, P[1], P[0], 1.13), w = anda(c, P[2], P[1], 1.22); return [S1, c, w]; };
  const mao = (n, P) => { const f = o['naMao' + n]; if (!f) return; const [, C, W] = P, d = nrm([W[0] - C[0], W[1] - C[1], W[2] - C[2]]), m = [0, 1, 2].map(i => W[i] + d[i] * .048), k = N.obj || 1; return q => { const g = junta([f(m)]), s = k === 'chao' ? q[1] / m[1] : k; return [mov(g, { s, t: q.map((v, i) => v - m[i] * s) })]; }; };
  const r = adulta({ tam: o.tam, pele, cabelo, camisa: o.camisa, corManga: o.corManga, calca: o.calca, canela: o.canela, bota: o.bota, sola: o.sola, cano: o.cano && mapaT.y(o.cano), L: 1 + (L - 1) * .8, C: pow(B, .85), Q, G: o.G, busto: o.busto, nariz: (1 + (nariz - 1) * .75) * (N.crianca ? .82 : 1), labio: (1 + (o.labio == null ? 0 : o.labio - 1) * .7) * (N.crianca ? .82 : 1), queixo, maxilar: .5 + bochecha * .5, pescoco: N.crianca ? .8 : o.pescoco ? 1 + (o.pescoco - 1) * .5 : 1, larga: o.larga, pe: o.pe, luva: o.luva, dedo: o.luva, manga: o.manga === 'curta' ? .55 : 1, mangaG: o.mangaG, antebraco: o.antebraco, canto: (o.canto == null ? .016 : o.canto) * .2, cor: o.cor, sobCor: o.sobCor, sobG: (o.sobG || 1) * (o.busto ? 1 : 1.25), sobAlta: (o.sobAlta || 0) * .5, cilio: N.cilio, batom: N.batom || (o.busto ? undefined : mc(pele, '#a8323c', .26)), rig: o.rig,
    pers: { ...o.pers, sob: (o.pers && o.pers.sob || 0) * .4, curva: (o.pers && o.pers.curva || 0) }, olho: o.olho, rosto: { ow: .0232 * (o.olhao || 1), oh: .0158 * (o.olhao || 1) * (N.crianca ? 1.14 : 1), ir: .0143 * (o.olhao || 1), ...N.rosto },
    maisTronco: levaForma(mapaT, o.maisTronco || []), tintaTronco: levaTinta(mapaT, o.tintaTronco), tintaPe: levaTinta(mapaT, o.tintaPe),
    cabelos: levaForma(mapaC, o.cabelos || [], 1.02), celCabelo: (o.celCabelo || .026) * .6, tintaCabelo: levaTinta(mapaC, o.tintaCabelo),
    tintaRosto: [...levaTinta(mapaC, o.tintaRosto), ...(ve ? [{ fn: (x, y, z) => { const a = abs(x), t = lim((1.572 - y) / .044), v = abs(a - mix(.019, .036, t ** .8)); return [RUGA, z > .05 && y < 1.572 && y > 1.528 ? ve * .6 * (1 - ss(.0015, .0062, v)) * sin(t * PI) : 0]; } }, { fn: (x, y, z) => [RUGA, z > .05 && y > 1.655 && y < 1.69 && abs(x) < .05 ? ve * .4 * (1 - ss(.001, .0042, abs(((y - 1.655) % .013) - .0065 + x * x * .9))) : 0] }, { x: .04, y: 1.578, z: .09, a: .02, b: .006, c: .04, cor: RUGA, par: 1, soft: .8, peso: ve * .4 }] : [])],
    noRosto: () => levaMalha(mapaC, junta([(o.noRosto || (() => []))(cf)])), noTronco: X(o.noTronco || (() => [])), noQuadril: X(o.noQuadril || (() => [])), naBota: () => { const y = (o.cano ? mapaT.y(o.cano) : .16) + .022, w = .0455 + max(0, y - .18) * .085; return [mov(anel(0, w, w, .0085, mc(o.bota, '#1a0a1a', .3)), { t: [.0893, y, -.012] }), levaMalha(mapaT, junta([(o.naBota || (() => []))()]))]; },
    noPe: () => levaMalha(mapaT, junta([(o.noPe || (() => []))()])),
    bracoE: braco(o.bracoE), bracoD: braco(o.bracoD), naMaoE: mao('E', o.bracoE || [0, [.272, .99, -.012], [.314, .81, .03]]), naMaoD: mao('D', o.bracoD || [0, [.272, .99, -.012], [.314, .81, .03]]) });
  // criança: a cabeça cresce em relação ao corpo
  if (N.crianca) r.escala(['cabeca', 'palpS', 'sobE', 'sobD', 'boca'], [0, 1.44, -.01], N.crianca);
  // pescoço mais curto: a cabeça inteira desce um pouco para dentro da gola
  { const d = N.desce == null ? .018 : N.desce; for (const n of ['cabeca', 'palpS', 'sobE', 'sobD', 'boca']) { const b = r.B[n], y = b.esc || 1; b.gs = [mov(junta(b.gs), { t: [0, -d / y, 0] })]; b.piv = [b.piv[0], b.piv[1] - d, b.piv[2]]; } }
  // o que o morador pendura depois também é levado para as medidas novas
  const osso = r.osso, halo = r.halo; r.osso = (n, p, piv, ...gs) => { osso(n, p, leva(mapaT, piv), levaMalha(mapaT, junta(gs))); return r; }; r.halo = (n, p, ...a) => halo(n, leva(mapaT, p), ...a);
  return r;
}

// ================================================================ DALVA E OS MORADORES
const COBRE = '#c4703a', FIO = '#ffc23a', LUZ = '#ffbe45';
// ---------------- DALVA: acendedora. Jaqueta curta, corpete e botas altas; rolo de fio aceso e vara de gancho nas costas, lampião e martelo no cinto
DEF.dalva = () => {
  const PELE = '#96593f', CAB = '#2c1518', CAB2 = '#7a3a26', COL = '#c93a2c', COL2 = '#8f2028', CRE = '#ffe3b8', CAL = '#25406a', COU = '#6b3a26', COU2 = '#8a5030', BOT = '#4e2c30', ESP = '#46304f', LEN = '#f2a72c', LEN2 = '#ffd35a';
  // cabelo puxado para trás em mechas e solto num rabo alto de cachos
  const puxa = []; for (let i = 0; i < 21; i++) { const a = (i / 20 - .5) * 4.5, X = sin(a) * .1, Z = cos(a) * .102 - .012, y0 = 1.677 - abs(a) * .046 - (abs(a) > 1.35 ? (abs(a) - 1.35) * .03 : 0); puxa.push(linha([[X * .885, y0 - .004, Z * .87, .0125], [X * .985, y0 + .042, Z * .82 - .012, .0165], [X * .62, 1.752 - abs(a) * .012, Z * .3 - .06, .017], [0, 1.735, -.115, .015]], i % 2 ? CAB : '#3d1f1c', { k: .005, verniz: .35 })); }
  const r = adulta({ pele: PELE, cabelo: CAB, camisa: CRE, corManga: COL, calca: CAL, bota: BOT, cano: .4, sola: '#2a1626', busto: 1, manga: 1, mangaG: 1.08, antebraco: 'pele', luva: COU, dedo: PELE, larga: 1.12, labio: 1.05, nariz: 1.05, canto: .0036, rosto: { ow: .0238, oh: .0165, ir: .0148 }, cor: LUZ,
    pers: { cima: -.76, sob: .002, gesto: 1 }, olho: { iris: '#5a2a12', iris2: '#cf8636' }, olhar: .06, sobG: 1.1,
    cabelos: [E(0, 1.65, -.0215, .0995, .1085, .1165, CAB, { k: .012, verniz: .3 }), puxa], celCabelo: .0135, tintaCabelo: [{ fn: (x, y, z, n) => [CAB2, ss(.2, .95, n[1]) * .5] }],
    noRosto: cf => [[1, -1].map(l => [mecha([l * .074, 1.7, .05], [l * .108, 1.68, .068], [l * .1, 1.53, .05], .0065, 4.2, .0072, CAB, { ponta: CAB2, fase: l, n: 30 }), mecha([l * .084, 1.69, .03], [l * .116, 1.65, .04], [l * .106, 1.565, .03], .006, 3, .0062, CAB, { ponta: CAB2, fase: l + 2, n: 21 })]), mecha([.012, 1.73, .062], [.05, 1.735, .112], [.071, 1.625, .082], .0065, 2.6, .0066, CAB, { ponta: CAB2, n: 21 }),
      dois(bola(.106, 1.553, -.002, .0065, .011, .0065, FIO, { brilho: .7, verniz: .8, lados: 7, voltas: 5 })), [[.024, 1.578], [.034, 1.5745], [.044, 1.577], [.029, 1.569], [.039, 1.567], [.049, 1.57], [-.026, 1.577], [-.036, 1.575], [-.045, 1.578], [-.031, 1.568], [-.041, 1.5665], [-.012, 1.576], [.013, 1.5765]].map(([x, y]) => { const q = frente(cf, x, y); return bola(q[0], q[1], q[2] - .0003, .00115, .00115, .0007, mc(PELE, '#3a1410', .34), { lados: 5, voltas: 4 }); })],
    // corpete de couro sobre a blusa creme; a jaqueta fica por cima
    tintaTronco: [{ fn: (x, y) => [ESP, ss(1.155, 1.145, y)] }, { fn: (x, y, z) => ['#c4703a', z > .05 ? ss(.007, .004, abs(x)) * ss(1.15, 1.13, y) : 0] }],
    noTronco: tr => [
      // jaqueta curta aberta, gola alta e ombreira de couro
      pano(1.412, 1.165, .1, .07, .146, .122, COL, COL2, { arco: .82, prega: .018, n: 7, curva: .42, nu: 30 }), pano(1.372, 1.452, .072, .062, .096, .082, COL2, COL, { arco: .72, prega: 0, curva: 1, nu: 22 }),
      mov(grade(18, 7, (u, v) => { const a = u * 2 * PI, b = v * 1.25; return [sin(b) * cos(a) * .068, cos(b) * .062, sin(b) * sin(a) * .07]; }, (u, v) => [v > .8 ? '#c4703a' : mc(COU2, COU, v), 0, .35], { vira: true, dupla: .006 }), { r: [0, 0, -.62], t: [.158, 1.372, -.012] }), bola(.186, 1.424, -.012, .009, .009, .009, COBRE, { verniz: .9, lados: 7, voltas: 5 }),
      // lenço dourado: volta no pescoço e duas pontas ao vento nas costas
      mov(anel(1.44, .062, .058, .021, LEN, { cai: .012, onda: .003, lados: 7 }), { r: [0, PI, 0] }), mov(anel(1.418, .072, .066, .017, LEN2, { cai: .016, onda: .004, lados: 7 }), { r: [0, PI, 0] }), bola(.03, 1.408, .062, .019, .019, .016, LEN),
      pena(.13, .026, LEN, LEN2, { r: [PI - .12, 0, .2], t: [.034, 1.405, .072] }), pena(.095, .022, LEN, LEN2, { r: [PI - .1, 0, -.12], t: [.026, 1.405, .072] }),
      // alça do rolo e fivela
      tubo([[.118, 1.402, -.02, .011], [.07, 1.352, .078, .011], [-.02, 1.235, .112, .011], [-.1, 1.12, .076, .011], [-.12, 1.09, .0, .011], [-.075, 1.12, -.09, .011], [.04, 1.29, -.108, .011], [.11, 1.385, -.055, .011]], COU, { n: 36, lados: 6, verniz: .25 }), bola(-.02, 1.235, .121, .016, .016, .007, FIO, { brilho: .5, verniz: .8, lados: 9, voltas: 6 }), dois([1.13, 1.09, 1.05].map(y => bola(.024, y, .083, .005, .005, .004, COBRE, { verniz: .9, lados: 6, voltas: 4 }))),
      // carretel de cobre com o fio de luz: visto de trás, um sol
      [0, 1, 2].map(i => mov(anel(0, .094 - (i % 2) * .012, .094 - (i % 2) * .012, .0145, FIO, { brilho: .95, lados: 6, verniz: .5 }), { r: [PI / 2, 0, i * .7], t: [0, 1.235, -.13 - i * .018] })), mov(bola(0, 0, 0, .036, .05, .036, COBRE, { verniz: .8, lados: 10 }), { r: [PI / 2, 0, 0], t: [0, 1.235, -.155] }), [0, 1, 2].map(i => mov(tubo([[0, -.104, 0, .0075], [0, .104, 0, .0075]], COBRE, { n: 1, lados: 6, verniz: .8 }), { r: [0, 0, i * PI / 3 + .3], t: [0, 1.235, -.186] })), mov(anel(0, .108, .108, .008, COBRE, { lados: 6, verniz: .8 }), { r: [PI / 2, 0, 0], t: [0, 1.235, -.186] }),
      // vara de acendedora em diagonal, com gancho e pavio aceso
      mov([tubo([[0, -.6, 0, .0105], [0, .56, 0, .0105]], '#8a5a3a', { n: 2, lados: 7 }), [-.6, -.1, .34, .54].map(y => bola(0, y, 0, .016, .02, .016, COBRE, { verniz: .8, lados: 8, voltas: 5 })), gancho(0, .54, 0, 1.1), bola(0, .672, 0, .025, .038, .025, '#ffd268', { brilho: 1.3, lados: 9, voltas: 7 })], { r: [.05, 0, .66], t: [.015, 1.225, -.212] })],
    // faixa na cintura com ponta solta, cinto e bolsinha
    noQuadril: () => [mov(anel(1.005, .112, .09, .017, LEN, { onda: .003 }), { r: [0, PI, 0] }), mov(anel(.985, .118, .095, .015, LEN2, { onda: .003 }), { r: [0, PI, 0] }), mov(pano(0, -.3, .03, .008, .062, .012, LEN, LEN2, { prega: .14, n: 5, curva: 1, faixa: COL, nu: 18 }), { r: [-.1, .55, .05], t: [.09, .985, .075] }), anel(.955, .134, .108, .0145, COU, { verniz: .3, cai: -.012 }), mov(anel(0, .02, .02, .0055, COBRE, { verniz: .9 }), { r: [PI / 2, 0, 0], t: [-.01, .944, .117] }), molda([E(-.118, .9, .055, .034, .042, .03, COU2, { k: .01 }), E(-.121, .922, .058, .036, .022, .032, COU, { k: .01 })], .0165), bola(-.135, .908, .083, .007, .007, .006, COBRE, { verniz: .9, lados: 7, voltas: 5 })],
    // braçadeira de couro com três voltas de fio aceso
    noPulso: (c, w) => { const p = k => [0, 1, 2].map(i => mix(c[i], w[i], k)), d = [w[0] - c[0], w[1] - c[1], w[2] - c[2]], incl = [atan2_(-d[2], -d[1]), 0, atan2_(d[0], -d[1])]; return [tubo([[...p(.42), .035], [...p(.7), .0335], [...p(1.03), .029]], COU, { n: 5, lados: 10, verniz: .3 }), [.45, .98].map(k => mov(anel(0, .035 - k * .004, .035 - k * .004, .0055, COBRE, { verniz: .9 }), { r: incl, t: p(k) })), [.62, .7, .78].map(k => mov(anel(0, .0345, .0345, .004, FIO, { brilho: .85, lados: 5 }), { r: incl, t: p(k) }))]; },
    // bota alta: dobra creme, cadarço de fio e tira
    naBota: () => [anel(.398, .066, .066, .0135, CRE, { x: .089, z: -.012 }), mov(anel(0, .049, .054, .008, COU, { verniz: .3 }), { r: [.12, 0, 0], t: [.091, .125, -.004] }), [.19, .24, .29, .34].map(y => tubo([[.068, y, .043 + (y - .19) * .06, .0032], [.09, y + .014, .049 + (y - .19) * .05, .0032], [.112, y, .043 + (y - .19) * .06, .0032]], FIO, { n: 4, lados: 4, brilho: .4 }))]
  });
  r.par('punho', ['bracoE', 'bracoD'], [.196, 1.12, -.024], mov(anel(0, .046, .046, .0125, CRE), { r: [.05, 0, .17], t: [.2, 1.135, -.023] })); // manga dobrada no cotovelo
  // rabo de cachos amarrado com fio de luz (balança com o passo)
  const tufo = []; for (let i = 0; i < 19; i++) { const a = i * 2.39996, k = sqrt((i + .5) / 19), x = cos(a) * k, z = sin(a) * k, c = 1.42 + .1 * (1 - k) + .035 * sin(i * 4.7) + max(0, z) * .1; tufo.push(mecha([x * .018, 1.752, -.128 + z * .016], [x * .13, 1.835 + .03 * (1 - k), -.19 + z * .1], [x * .105, c, -.2 + z * .06 - .012], .015, 3.2 - k, .0175, CAB, { ponta: CAB2, fase: i * 1.3, n: 20, lados: 5 })); }
  r.osso('coque', 'cabeca', [0, 1.735, -.115], tufo, molda([E(0, 1.77, -.165, .06, .05, .05, CAB, { verniz: .3 }), E(0, 1.68, -.195, .062, .09, .042, CAB, { verniz: .3, k: .06 })], .022), mov(anel(0, .032, .032, .009, FIO, { brilho: 1.1 }), { r: [-.75, 0, 0], t: [0, 1.75, -.126] }), [[.07, 1.6, -.262], [-.05, 1.56, -.262], [.02, 1.66, -.285], [-.095, 1.63, -.21]].map(q => bola(...q, .0225, .014, .0225, COBRE, { verniz: .9, lados: 8, voltas: 4 })));
  r.osso('lampiao', 'quadril', [.145, .95, .0], tubo([[.13, .965, 0, .006], [.156, .95, 0, .006], [.166, .915, 0, .006]], COU, { n: 4, lados: 5 }), lampiao(.17, .832, 0, .048)); r.halo('lampiao', [.17, .832, 0], '#ff9a30', .5, .4);
  r.osso('martelo', 'quadril', [-.135, .955, -.04], tubo([[-.142, .985, -.05, .0095], [-.158, .74, -.06, .0105]], '#9a6840', { n: 2, lados: 7 }), tubo([[-.142, .99, -.108, .019], [-.142, .99, -.098, .025], [-.142, .99, -.056, .0175], [-.142, .99, -.008, .022], [-.142, .99, 0, .003]], '#8d93ad', { n: 8, lados: 8, reto: 1, verniz: .9 }), bola(-.142, .99, -.109, .018, .018, .003, '#aab0c8', { verniz: .9, lados: 8, voltas: 5 }));
  r.halo('tronco', [0, 1.235, -.2], '#ffab2e', .6, .2);
  r.extra = (b, s) => { b.coque.rotation.set(-.06 + s.passada * .16 + onda(s, 1.7) * .025 + sin(s.ph * 2) * .05 * s.mv - s.fes * s.pulo * .2, 0, onda(s, 1.2) * .03 + sin(s.ph) * .1 * s.mv); b.lampiao.rotation.set(sin(s.ph + .6) * .35 * s.mv + onda(s, 1.9) * .04, 0, .06 + abs(sin(s.ph)) * .16 * s.mv + s.fes * .2); b.martelo.rotation.set(sin(s.ph + 3) * .16 * s.mv, 0, -.04 * s.mv); };
  return r;
};
// ---------------- DONA CIDÁLIA: a acendedora de antes. A velha vara virou bengala; turbante e xale
DEF.cidalia = () => {
  const PELE = '#6f3f29', CAB = '#efe9ee', AM = '#f0b02e', XA = '#6b3f9a', XA2 = '#a86fd0', SA = '#2d5f7c';
  const r = traje({ idade: 1, novo: { obj: 'chao' },  tam: .87, pele: PELE, cabelo: CAB, camisa: '#f4e3cf', calca: SA, canela: PELE, bota: '#8a3b44', L: .98, B: 1.2, Q: 1.22, G: 1.08, busto: 1, labio: 1.2, nariz: 1.3, bochecha: 1.06, canto: .024, sobCor: '#d9cfd6', cor: AM,
    pers: { curva: .1, ritmo: .8, gesto: .7, cima: -.55, passo: .8, saia: 1, prende: 'D' }, olhar: .14, olho: { iris: '#3a1c10', iris2: '#8a4f28' },
    cabelos: [par(cachos(.145, 1.53, .02, .035, .07, .05, .026, 9, CAB)), E(0, 1.49, -.07, .168, .08, .125, CAB, { k: .03 }), cachos(0, 1.46, -.12, .12, .06, .05, .03, 16, CAB)], celCabelo: .022,
    tintaRosto: [{ fn: (x, y, z) => [mc(PELE, '#2a0f14', .5), z > .1 ? max(1 - ss(.004, .012, abs(sqrt((abs(x) - .045) ** 2 + (y - 1.41) ** 2) - .052)) * 1, 0) * (abs(x) > .062 && y < 1.44 && y > 1.375 ? .45 : 0) : 0] }],
    noRosto: () => [
      // turbante de nó alto com fita acesa
      molda([E(0, 1.625, -.045, .19, .13, .19, AM, { k: .04 }), E(0, 1.74, -.06, .12, .09, .12, AM, { k: .06 }), par(E(.05, 1.82, .0, .062, .04, .04, AM, { k: .04, r: [0, 0, .5] })), E(0, 1.79, .03, .035, .035, .03, AM, { k: .02 })], .03, [{ fn: (x, y, z) => ['#d9732a', ss(.25, .4, abs((((y * 9 + abs(x) * 5) % 1) + 1) % 1 - .5)) * .8] }]), mov(anel(0, .186, .184, .012, '#ffd268', { brilho: .5 }), { r: [-.16, 0, 0], t: [0, 1.6, -.04] }),
      dois([bola(.18, 1.415, .0, .016, .024, .016, AM, { verniz: .9, brilho: .3, lados: 8 })])],
    noTronco: () => [
      pano(1.275, .92, .1, .09, .26, .2, XA, XA2, { prega: .05, n: 11, barra: .015, faixa: '#ffd9a0', curva: .55 }), anel(1.262, .1, .092, .028, XA2, { cai: -.012 }), bola(0, 1.2, .135, .03, .034, .014, AM, { brilho: .6, verniz: .9 })],
    noQuadril: () => [pano(.92, .2, .175, .15, .27, .25, SA, '#1f4562', { prega: .07, n: 9, faixa: AM, curva: 1 })],
    bracoD: [[.18, 1.198, -.005], [.255, 1.02, .02], [.27, .98, .2]],
    naMaoD: m => [mov([tubo([[0, -.955, 0, .017], [0, .06, 0, .016]], '#8a5a3a', { n: 3, lados: 7 }), bola(0, -.94, 0, .024, .02, .024, '#5a3a48', { lados: 8, voltas: 5 }), bola(0, .06, 0, .024, .026, .024, COBRE, { verniz: .9, lados: 8, voltas: 5 }), gancho(0, .05, 0, 1.1)], { t: [m[0], m[1], m[2] + .01], r: [0, PI / 2, 0] })]
  });
  return r;
};
// ---------------- SEU NONATO: padeiro redondo de bigode farto, gorro mole e farinha até o cotovelo
DEF.nonato = () => {
  const PELE = '#cf9169', CAB = '#8d8287', AV = '#f8ead4', CAM = '#4f7fb0';
  const r = traje({ idade: .6, novo: { desce: .034 },  tam: .95, pele: PELE, cabelo: CAB, camisa: CAM, calca: '#5a4668', bota: '#4a3040', L: 1.14, B: 1.62, Q: 1.3, G: 1.16, pescoco: 1.55, bochecha: 1.16, nariz: 1.45, labio: 1, manga: 'longa', antebraco: 'pele', mangaG: 1.12, canto: .012, cor: '#ffcf8a', sobG: 1.5,
    maisTronco: [E(0, .96, .045, .238, .185, .205, CAM, { k: .1 })],
    pers: { cab: 1.2, cima: -.72, gesto: 1.1, ritmo: .9, sob: .006 }, olhar: .1,
    cabelos: [par(cachos(.158, 1.5, -.03, .015, .06, .06, .026, 8, CAB)), E(0, 1.47, -.075, .168, .062, .118, CAB, { k: .03 }), cachos(0, 1.46, -.14, .12, .05, .03, .032, 14, CAB)],
    noRosto: f => { const p = (x, y) => { const q = frente(f, x, y); return [q[0], q[1], q[2] + .008]; }; return [
      molda([E(0, 1.665, -.03, .175, .05, .178, AV, { k: .03 }), E(.03, 1.735, -.05, .2, .07, .19, AV, { k: .05 }), E(.09, 1.74, -.02, .12, .055, .13, AV, { k: .05 })], .032),
      dois(tubo([[...p(.002, 1.402), .02], [...p(.04, 1.396), .024], [...p(.082, 1.38), .017], [...p(.112, 1.392), .005]], '#a99da2', { n: 12, lados: 7 }))]; },
    noTronco: () => [anel(1.25, .118, .11, .034, CAM, { cai: -.012 }), // avental com bolso, pão e rolo
      grade(14, 10, (u, v) => { const a = (u * 2 - 1) * mix(.62, 1.25, ss(.1, .5, v)), y = mix(1.17, .72, v), h = v < .3 ? mix(.13, .245, ss(0, .3, v)) : .245 + .022 * sin((v - .3) / .7 * PI), w = mix(.14, .262, ss(0, .45, v)); return [sin(a) * w, y, .03 + cos(a) * h]; }, (u, v) => [mc(AV, '#fffaf0', .5 + .5 * sin(u * 20) * sin(v * 17)), 0, 0], { vira: true, dupla: .012 }),
      dois(tubo([[.075, 1.17, .14, .012], [.09, 1.245, .06, .012], [.05, 1.26, -.06, .012]], AV, { lados: 5 })), anel(.93, .252, .24, .014, AV, { z: .025 }), mov(bola(0, 0, 0, .045, .125, .042, '#d98f45', { base: '#a85e2a', lados: 10 }), { r: [.25, 0, -.35], t: [.1, .93, .29] }), mov([0, 1, 2].map(i => bola(0, i * .05 - .03, .042, .03, .008, .012, '#ffd9a0', { lados: 7, voltas: 4 })), { r: [.25, 0, -.35], t: [.1, .95, .292] }), mov(grade(10, 4, (u, v) => { const a = (u * 2 - 1) * .62; return [sin(a) * .25, mix(.9, .78, v), .045 + cos(a) * .25]; }, () => ['#ecd2ae', 0, 0], { vira: true, dupla: .01 }), {})]
  });
  return r;
};
// ---------------- QUITÉRIA: alta e apressada, com a casa inteira amarrada nas costas
DEF.quiteria = () => {
  const PELE = '#e3b08a', CAB = '#7a3420', VE = '#3f8a5c', VE2 = '#2b6448', TR = '#d9708a';
  const r = traje({ novo: {},  tam: 1.05, pele: PELE, cabelo: CAB, camisa: '#f7dca8', calca: VE, canela: PELE, bota: '#5a3558', cano: .2, L: .92, B: .9, Q: .95, G: .88, busto: 1, labio: 1.05, nariz: .9, bochecha: .94, canto: .006, manga: 'curta', antebraco: 'pele', cor: '#ffd58a', sobAlta: .006,
    pers: { cima: -1.0, gesto: 1.35, ritmo: 1.35, sob: .008, saia: 1, inclina: .09 }, olho: { iris: '#3f5a2a', iris2: '#9ab04a' },
    cabelos: [E(0, 1.565, -.035, .186, .165, .183, CAB, { k: .03, verniz: .4 }), K(.09, 1.69, .06, -.13, 1.6, .115, .045, .03, CAB, { k: .04, verniz: .4 }), par(linha([[.165, 1.6, .06, .03], [.182, 1.48, .05, .022], [.175, 1.38, .06, .006]], CAB, { k: .03, verniz: .4 })), E(.02, 1.72, -.13, .09, .08, .085, CAB, { k: .03, verniz: .4 }), linha([[.06, 1.76, -.1, .03], [.14, 1.82, -.12, .015], [.19, 1.8, -.16, .004]], CAB, { k: .03 })],
    tintaCabelo: [{ fn: (x, y, z) => ['#b0562e', ss(.3, .5, abs((((x * 13 + z * 9) % 1) + 1) % 1 - .5)) * .5] }],
    tintaRosto: [{ fn: (x, y, z) => { const q = abs(x); return ['#b5714a', z > .1 && y > 1.42 && y < 1.462 && q > .035 && q < .125 && sin(q * 330) * sin(y * 300) > .45 ? .6 : 0]; } }],
    noRosto: () => [tubo([[-.09, 1.71, -.18, .009], [.14, 1.75, -.09, .009], [.155, 1.753, -.083, .003]], '#ffcf4a', { n: 4, lados: 6, reto: 1 })],
    noTronco: () => [
      grade(10, 6, (u, v) => { const a = (u * 2 - 1) * mix(.7, 1.1, v), y = mix(1.14, .86, v); return [sin(a) * .165, y, cos(a) * mix(.135, .13, v) + (v < .5 ? .012 : 0)]; }, () => [VE, 0, .1], { vira: true, dupla: .012 }), dois(tubo([[.085, 1.13, .125, .014], [.12, 1.23, .03, .014], [.09, 1.2, -.08, .014], [.07, .95, -.11, .014]], VE2, { lados: 6 })),
      // trouxa, tapete enrolado, panela, cadeira e abajur
      molda([E(0, 1.1, -.29, .235, .25, .17, TR, { k: .05 }), E(.03, 1.37, -.27, .06, .055, .05, TR, { k: .06 }), par(K(.02, 1.36, -.27, .12, 1.46, -.25, .035, .014, TR, { k: .04 }))], .04, [{ fn: (x, y, z) => ['#ffd9b8', (sin(x * 38) * sin(y * 38 + z * 20) > .55) ? .85 : 0] }]),
      mov([tubo([[-.36, 0, 0, .062], [.36, 0, 0, .062]], '#4a7fae', { n: 6, lados: 10 }), dois([mov(bola(0, 0, 0, .06, .008, .06, '#ffd58a', { lados: 12, voltas: 5 }), { r: [0, 0, PI / 2], t: [.36, 0, 0] }), anel(0, .001, .001, .001, TR), tubo([[.2, -.06, 0, .008], [.2, 0, .066, .008], [.2, .06, 0, .008], [.2, 0, -.066, .008], [.2, -.06, 0, .008]], '#ffd58a', { n: 16, lados: 5 })])], { t: [0, .84, -.3], r: [0, 0, .06] }),
      mov([bola(0, 0, 0, .085, .085, .022, '#6d7596', { verniz: .9 }), tubo([[0, -.08, 0, .013], [0, -.22, 0, .012]], '#4a3040', { n: 2, lados: 6 })], { r: [0, -.9, .25], t: [-.235, 1.13, -.28] }),
      mov([grade(14, 3, (u, v) => { const a = u * 2 * PI, R = mix(.05, .1, v); return [sin(a) * R, -.13 * v, cos(a) * R]; }, (u, v) => ['#ffcf7a', .8, 0], { vira: true, dupla: .01 }), tubo([[0, -.1, 0, .012], [0, -.24, 0, .012]], COBRE, { n: 2, lados: 6, verniz: .8 })], { r: [.05, 0, -.3], t: [.2, 1.5, -.3] })],
    noQuadril: () => [pano(.9, .36, .15, .13, .25, .225, VE, VE2, { prega: .09, n: 8, faixa: '#f7dca8', curva: .9 }), anel(.89, .154, .134, .02, TR), mov(bola(0, 0, 0, .055, .06, .014, TR), { r: [0, .5, 0], t: [.12, .72, .185] })]
  });
  r.halo('tronco', [.23, 1.42, -.3], '#ffb050', .5, .25);
  return r;
};
// ---------------- BENTO: oito anos, camisa maior que ele, joelho ralado e uma lanterninha no pescoço
DEF.bento = () => {
  const PELE = '#8d5435', CAB = '#241318', AM = '#ffcc3a', AZ = '#2f8fb0';
  const r = traje({ novo: { crianca: 1.42, desce: .1 },  tam: .7, pele: PELE, cabelo: CAB, camisa: AM, calca: '#c2503a', canela: PELE, larga: 1.42, bota: '#2f6f9a', L: .96, B: 1.06, Q: 1, G: .96, labio: 1.2, nariz: 1.1, bochecha: 1.12, queixo: .85, canto: .026, olhao: 1.16, manga: 'curta', antebraco: 'pele', mangaG: 1.35, cor: '#ffe27a', pe: 1.12,
    pers: { cima: -1.0, gesto: 1.4, ritmo: 1.5, sob: .008, cab: 1.4 }, olho: { iris: '#40200f', iris2: '#a8622a' },
    cabelos: [E(0, 1.58, -.035, .18, .15, .178, CAB, { k: .02 }), cachos(0, 1.59, -.025, .17, .145, .163, .032, 74, CAB, p => p[2] < .07 || p[1] > 1.67)], celCabelo: .024,
    tintaTronco: [{ fn: (x, y) => [AZ, ss(.2, .3, abs((((y * 8.5) % 1) + 1) % 1 - .5))] }],
    tintaPe: [],
    noTronco: () => [pano(1.0, .74, .15, .125, .2, .172, AM, AM, { prega: .04, n: 6, faixa: AZ, curva: .7 }), anel(1.255, .078, .076, .017, AZ), tubo([[.07, 1.25, .04, .006], [.04, 1.13, .13, .006], [0, 1.08, .145, .006], [-.04, 1.13, .13, .006], [-.07, 1.25, .04, .006]], '#6a3b28', { n: 14, lados: 5 }), lampiao(0, 1.0, .165, .042)],
    noPe: () => [tubo([[.06, .11, .06, .008], [.1, .125, .085, .008], [.14, .11, .06, .008]], '#ffffff', { lados: 5 })]
  });
  r.osso('curativo', 'coxaE', [.1, .43, 0], mov(bola(0, 0, 0, .034, .016, .012, '#ffe3c4'), { r: [0, 0, .5], t: [.1, .445, .062] }));
  r.B.curativo.fino = 1; r.height = 1.36; r.halo('tronco', [0, 1.0, .18], '#ffb840', .5, .35);
  return r;
};
// ---------------- SEU ANSELMO: carpinteiro alto, careca e de barba branca, tábuas e serrote às costas
DEF.anselmo = () => {
  const PELE = '#52301f', CAB = '#e6e0e4', JE = '#2f5f92', XD = '#c8543a';
  const r = traje({ idade: .9, novo: {},  tam: 1.12, pele: PELE, cabelo: CAB, camisa: '#e9d3ae', calca: JE, bota: '#6d4630', cano: .22, L: 1.2, B: 1.16, Q: 1.08, G: 1.14, pescoco: 1.25, nariz: 1.4, labio: 1.2, queixo: 1.2, canto: .012, antebraco: 'pele', mangaG: 1.12, cor: '#ffcf7a', sobG: 1.5,
    pers: { cima: -.62, gesto: .8, ritmo: .75, sob: 0 }, olhar: .05,
    cabelos: [par(linha([[.158, 1.48, .03, .024], [.145, 1.39, .06, .042], [.09, 1.31, .1, .05]], CAB, { k: .04 })), E(0, 1.29, .1, .075, .062, .058, CAB, { k: .05 }), par(K(.012, 1.402, .188, .062, 1.375, .165, .016, .014, CAB, { k: .02 })), cachos(0, 1.29, .1, .1, .06, .05, .026, 22, CAB, p => p[2] > .08 && p[1] < 1.33), E(0, 1.475, -.08, .17, .05, .112, CAB, { k: .02 })], celCabelo: .022,
    noRosto: () => [tubo([[-.182, 1.53, -.05, .0095], [-.182, 1.527, .1, .0095], [-.182, 1.526, .115, .002]], '#ffb52e', { n: 4, lados: 6, reto: 1 })],
    noTronco: () => [ // peitilho do macacão, alças, lenço
      grade(12, 6, (u, v) => { const a = (u * 2 - 1) * mix(.55, 1.0, v), y = mix(1.15, .86, v); return [sin(a) * mix(.17, .2, v), y, cos(a) * mix(.148, .15, v) + .003]; }, (u, v) => [v < .1 ? '#5f8fbe' : JE, 0, .1], { vira: true, dupla: .014 }), dois([tubo([[.075, 1.14, .145, .02], [.115, 1.24, .05, .02], [.1, 1.22, -.07, .02], [.04, 1.0, -.13, .02], [.03, .88, -.13, .02]], JE, { lados: 7 }), bola(.075, 1.12, .165, .018, .018, .008, COBRE, { verniz: .9, lados: 8, voltas: 5 })]), anel(1.262, .1, .092, .028, XD, { cai: -.012 }), mov(bola(0, 0, 0, .05, .045, .012, '#5f8fbe'), { t: [0, 1.03, .16] }),
      // tábuas atadas e serrote
      [0, 1, 2].map(i => mov(tubo([[0, -.44 - i * .04, 0, .07], [0, .46 + i * .05, 0, .07]], ['#d9a263', '#b97b45', '#e6b87a'][i], { n: 1, lados: 4 }), { s: [1, 1, .32], r: [0, 0, .5 - i * .06], t: [-.03 + i * .05, 1.1, -.16 - i * .045] })), mov(anel(0, .12, .1, .012, '#6a3b28'), { r: [0, 0, .5], t: [0, 1.1, -.2] }), tubo([[.17, 1.23, 0, .015], [.02, 1.08, .165, .015], [-.17, .92, .06, .015], [-.1, .95, -.16, .015], [.1, 1.17, -.17, .015], [.17, 1.23, 0, .015]], '#6a3b28', { n: 26, lados: 6 })],
    noQuadril: () => [anel(.88, .172, .144, .026, '#6a3b28'), molda([E(.17, .8, .05, .05, .065, .055, '#7f4a30')], .024), tubo([[.17, .84, .04, .012], [.175, .95, .03, .012]], '#e6b87a', { n: 2, lados: 6 }), tubo([[.18, .84, .075, .012], [.19, .92, .08, .011], [.19, .935, .08, .018], [.19, .96, .08, .014]], COBRE, { n: 5, lados: 6, verniz: .8 })]
  });
  return r;
};
// ---------------- OFÉLIA: colhedora silenciosa, capa de musgo e cesto de cogumelos acesos
DEF.ofelia = () => {
  const PELE = '#bd7a50', CAB = '#1f1626', MU = '#3f7550', MU2 = '#24483f', VI = '#7d5aa8', CI = '#42e6d8';
  const r = traje({ novo: {},  tam: .93, pele: PELE, cabelo: CAB, camisa: '#d9c2e8', calca: VI, bota: '#8a6a4a', L: .98, B: 1.16, Q: 1.18, G: 1.06, busto: 1, labio: 1.12, nariz: 1.15, bochecha: 1.12, canto: .012, cor: CI, sobAlta: -.002,
    pers: { cima: -.42, gesto: .5, ritmo: .7, sob: .002, passo: .85, inclina: .05 }, olhar: .06, olho: { iris: '#2a1420', iris2: '#7a4a5a' },
    // cabelo liso e longo, franja reta e um cogumelo de presilha
    cabelos: [E(0, 1.57, -.03, .188, .168, .185, CAB, { k: .03, verniz: .6 }), [-1.5, -.5, .5, 1.5].map(i => K(i * .055, 1.69, .085, i * .068, 1.6, .15 - abs(i) * .02, .045, .02, CAB, { k: .03, verniz: .3 })), par(linha([[.165, 1.6, .02, .05], [.182, 1.42, .025, .042], [.17, 1.27, .055, .03], [.15, 1.17, .09, .012]], CAB, { k: .04, verniz: .6 })), E(0, 1.42, -.12, .15, .19, .08, CAB, { k: .06, verniz: .6 })], celCabelo: .024,
    noRosto: () => [mov([tubo([[0, 0, 0, .012], [0, .045, 0, .012]], '#e8d8f0', { n: 2, lados: 6 }), bola(0, .05, 0, .046, .032, .046, CI, { brilho: .8, base: '#a8fff2', lados: 10, voltas: 6 })], { r: [.2, 0, -.7], t: [.155, 1.6, .06] })],
    noTronco: () => [
      pano(1.28, .62, .095, .088, .275, .24, MU, MU2, { prega: .06, n: 9, barra: .02, faixa: '#8fbf6a', curva: .5, arco: .84, z: -.02 }), molda([E(0, 1.245, -.075, .14, .062, .095, MU, { k: .05 }), par(K(.1, 1.255, -.02, .065, 1.215, .1, .036, .024, MU, { k: .04 }))], .03, [{ x: 0, y: 1.29, z: -.04, a: .1, b: .035, c: .08, cor: MU2, soft: .3 }]), bola(0, 1.195, .125, .026, .03, .016, CI, { brilho: .7, verniz: .9 }),
      // cesto trançado
      grade(22, 9, (u, v) => { const a = u * 2 * PI, R = mix(.17, .125, v) + .006 * sin(u * 22 * PI + floor(v * 9 + .01) * PI); return [sin(a) * R * 1.1, mix(1.2, .82, v), -.31 + cos(a) * R * .85]; }, (u, v) => [floor(v * 9 + .01) % 2 ? '#c08a4a' : '#9a6634', 0, .1], { vira: true, dupla: .012 }), mov(anel(1.2, .19, .15, .018, '#d9a55f'), { t: [0, 0, -.31] }), bola(0, 1.13, -.31, .17, .05, .13, '#3a5a40'),
      [[0, 1.2, -.3, .1, CI], [.1, 1.17, -.26, .072, '#9a7bff'], [-.1, 1.18, -.33, .078, '#5fffb0'], [.05, 1.17, -.39, .066, '#5fffb0'], [-.07, 1.16, -.23, .055, '#9a7bff']].map(([x, y, z, s, c]) => [tubo([[x, y - .06, z, s * .28], [x, y + s * .4, z, s * .24]], '#efe0f5', { n: 2, lados: 7 }), bola(x, y + s * .5, z, s, s * .62, s, c, { brilho: .85, base: mc(c, '#ffffff', .4), lados: 12, voltas: 7 })]),
      dois(tubo([[.1, 1.2, -.2, .013], [.13, 1.26, -.03, .013], [.13, 1.1, .115, .013], [.14, .92, .05, .013]], '#9a6634', { lados: 5 }))],
    noQuadril: () => [anel(.885, .172, .146, .018, '#8fbf6a')]
  });
  r.halo('tronco', [0, 1.26, -.31], '#36e0d0', 1.0, .24);
  return r;
};
// ---------------- GASPAR: mensageiro da torre. Uniforme ameixa impecável, bolsa cheia de avisos não lidos
DEF.gaspar = () => {
  const PELE = '#d59f74', CAB = '#1c1826', AM = '#4a2560', AM2 = '#7a3f8a', OU = '#ffb83a';
  const r = traje({ novo: {},  tam: 1.02, pele: PELE, cabelo: CAB, camisa: AM, calca: '#2f2a52', bota: '#1f1a30', cano: .36, L: .96, B: .9, Q: .94, G: .9, labio: .95, nariz: .92, bochecha: .95, canto: -.004, cor: OU, sobAlta: .008, luva: '#fff0d8', punho: .044,
    pers: { cima: -.92, gesto: .8, ritmo: 1.2, sob: .01, aflito: .16, prende: 'E' }, olhar: .1, olho: { iris: '#2a1618', iris2: '#7a4a35' },
    cabelos: [E(0, 1.565, -.04, .184, .165, .178, CAB, { k: .02, verniz: .5 }), par(K(.166, 1.56, .03, .168, 1.48, .035, .026, .01, CAB, { k: .02, verniz: .5 }))],
    noRosto: () => [ // quepe baixo com aba e distintivo aceso
      grade(28, [0, .1, .3, .5, .55, .69, .71, 1], (u, v) => { const a = u * 2 * PI, q = v < .5 ? [.196 * sqrt(min(1, v * 2.05)), .085 - .02 * v] : [mix(.2, .183, (v - .5) * 2), mix(.072, -.03, (v - .5) * 2)]; return [sin(a) * q[0], 1.705 + q[1] + cos(a) * -.018, -.03 + cos(a) * q[0]]; }, (u, v) => [v > .7 ? OU : v > .5 ? AM2 : AM, v > .7 ? .25 : 0, .2], { vira: true, dupla: .01 }),
      grade(14, 4, (u, v) => { const a = (u * 2 - 1) * 1.05, R = mix(.178, .265, v * cos(a * .8)); return [sin(a) * R, 1.672 - .03 * v, -.03 + cos(a) * R]; }, () => ['#241a38', 0, .9], { vira: false, dupla: -.012 }), mov([bola(0, 0, 0, .03, .036, .014, OU, { brilho: 1, verniz: .8 }), [-1, 0, 1].map(i => pena(.05, .013, OU, '#ffe39a', { r: [0, 0, i * -.6], t: [i * .014, .025, 0], brilho: .8 }))], { t: [0, 1.73, .168] })],
    noTronco: () => [
      pano(.98, .5, .146, .122, .215, .2, AM, AM2, { prega: .045, n: 6, faixa: OU, brilho: .2, curva: .9, arco: .9 }), anel(1.262, .083, .08, .028, AM2, { cai: -.01 }), dois([.0, 1, 2, 3].map(i => bola(.045, 1.17 - i * .075, .122 - i * .002 + (i > 1 ? .004 : 0), .013, .013, .008, OU, { verniz: .9, brilho: .25, lados: 8, voltas: 5 }))), dois([mov(bola(0, 0, 0, .062, .018, .05, OU, { verniz: .7 }), { r: [0, 0, -.18], t: [.158, 1.245, -.005] })]),
      tubo([[-.15, 1.24, 0, .014], [-.02, 1.08, .135, .014], [.13, .9, .1, .014], [.17, .86, 0, .014], [.1, .92, -.12, .014], [-.06, 1.13, -.125, .014], [-.15, 1.24, 0, .014]], '#a8653a', { n: 30, lados: 6 })],
    bracoE: [[.178, 1.198, -.005], [.25, 1.0, .0], [.13, .95, .165]],
    naMaoE: m => [mov([-1, 0, 1].map(i => mov(bola(0, 0, 0, .062, .085, .004, i ? '#ffe9c4' : '#fff8ea', { lados: 4, voltas: 4 }), { r: [0, 0, PI / 4 * 0 + i * .28], t: [i * .025, .05, i * .006] })), { r: [-.35, 0, 0], t: [m[0], m[1] + .03, m[2] + .02] }), bola(m[0], m[1] + .065, m[2] + .02, .016, .016, .01, '#d8264f', { verniz: .7, lados: 8, voltas: 5 })]
  });
  r.osso('bolsa', 'quadril', [.18, .86, 0], molda([E(.215, .72, .0, .055, .095, .115, '#a8653a', { k: .03 })], .026, [{ fn: (x, y, z) => ['#7f4526', ss(.735, .75, y) * .85] }]), bola(.268, .73, 0, .012, .02, .02, OU, { verniz: .9, brilho: .3, lados: 8, voltas: 5 }), [0, 1, 2, 3].map(i => mov(tubo([[0, -.06, 0, .042], [0, .06, 0, .042]], ['#fff6e2', '#ffe3b5', '#fffaf0', '#ffd9c0'][i], { n: 1, lados: 4 }), { s: [.16, 1, 1], r: [(i - 1.5) * .16, .2, 0], t: [.205 + (i % 2) * .018, .815, (i - 1.5) * .045] })));
  r.extra = (b, s) => { b.bolsa.rotation.set(sin(s.ph + .5) * .16 * s.mv, 0, .03 + s.b2 * .1 * s.mv); };
  return r;
};
// ---------------- DONA ZILDA: foi embora, voltou para buscar o varal e ficou. Trança no ombro, óculos de achar defeito, lençol no braço
DEF.zilda = () => {
  const PELE = '#a8683f', CAB = '#2e2230', VE = '#c93f63', VE2 = '#8a2348', AV = '#fff1dc', TU = '#2f9fa8', PG = '#f0b45a', AR = '#4a3040';
  const pregador = (x, y, z, r = [0, 0, 0]) => mov([tubo([[-.011, -.034, 0, .008], [-.007, 0, .003, .0095], [-.009, .034, 0, .006]], PG, { n: 4, lados: 5 }), tubo([[.011, -.034, 0, .008], [.007, 0, .003, .0095], [.009, .034, 0, .006]], '#d98f45', { n: 4, lados: 5 }), tubo([[-.017, .004, .004, .004], [.017, .004, .004, .004]], '#8d9ac0', { n: 1, lados: 5, verniz: .9 })], { r, t: [x, y, z] });
  const r = traje({ idade: .4, novo: { obj: 1.08 },  tam: .99, pele: PELE, cabelo: CAB, camisa: VE, calca: '#5a2a48', canela: PELE, bota: '#e8a52e', cano: .27, L: 1.02, B: 1.14, Q: 1.16, G: 1.04, busto: 1, labio: 1.15, nariz: 1.2, bochecha: 1.05, queixo: 1.1, canto: .012, manga: 'curta', mangaG: 1.2, antebraco: 'pele', cor: '#ffd08a', sobAlta: .008, sobG: 1.2,
    pers: { cima: -.78, gesto: 1.2, ritmo: 1.1, sob: .01, saia: 1, prende: 'E', inclina: .03 }, olhar: .06, olho: { iris: '#3a2414', iris2: '#9a6a30' },
    // cabelo puxado para trás, mecha prateada e trança que desce pelo ombro direito dela
    cabelos: [E(0, 1.575, -.035, .186, .162, .184, CAB, { k: .03, verniz: .45 }), par(K(.05, 1.705, .075, .15, 1.6, .075, .04, .03, CAB, { k: .035, verniz: .45 })), E(-.09, 1.47, -.12, .1, .09, .08, CAB, { k: .05, verniz: .4 }), Array.from({ length: 6 }, (_, i) => E(-.165 + (i > 2 ? .006 * i : 0) + (i % 2 ? .012 : -.012), 1.37 - i * .052, -.05 + ss(0, 4, i) * .165, .042 - i * .003, .036, .038 - i * .002, i % 2 ? CAB : '#4a3a4c', { k: .012, verniz: .4 }))], celCabelo: .021,
    tintaCabelo: [{ fn: (x, y, z) => [TU, y > 1.44 && abs(x) < .3 && !(x < -.12 && y < 1.5) ? 1 - ss(.012, .03, abs(y - 1.628 - .39 * (z + .03))) : 0] }, { fn: (x, y, z) => ['#d9d3e2', abs(y - 1.628 - .39 * (z + .03)) > .02 && x > .015 && x < .075 && y > 1.6 && z > -.12 ? .9 * ss(.015, .028, x) * (1 - ss(.058, .075, x)) : 0] }],
    noRosto: f => { const aro = l => { const q = frente(f, l * .073, 1.47), P = Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * PI; return [l * .073 + sin(a) * .054, 1.462 + cos(a) * .044, q[2] + .034 - abs(sin(a)) * .006, .0052]; }); return tubo(P, AR, { n: 24, lados: 5, verniz: .9 }); }; return [
      aro(1), aro(-1), tubo([[-.022, 1.468, .213, .005], [0, 1.476, .222, .005], [.022, 1.468, .213, .005]], AR, { n: 6, lados: 5, verniz: .9 }), dois(tubo([[.126, 1.468, .185, .005], [.168, 1.48, .1, .0048], [.182, 1.485, -.005, .0045]], AR, { n: 8, lados: 5, verniz: .9 })),
      mov([bola(.034, .006, 0, .038, .024, .016, TU), bola(-.03, .006, 0, .034, .022, .016, TU), bola(0, 0, .006, .015, .017, .016, '#1f6f78')], { r: [.1, .75, .25], t: [.128, 1.69, .085] }), pregador(-.13, 1.715, .06, [-.5, -.7, .9]), dois(bola(.182, 1.412, .0, .013, .017, .013, '#ffd06a', { verniz: .9, brilho: .3, lados: 8 })), anel(1.185, .035, .03, .012, TU, { x: -.137, z: .115 })]; },
    noTronco: () => [ // peitilho do avental com pregadores na borda, corda de varal enrolada a tiracolo
      grade(12, 6, (u, v) => { const a = (u * 2 - 1) * mix(.62, 1.05, v), y = mix(1.15, .88, v); return [sin(a) * .17, y, cos(a) * mix(.138, .142, v) + (v < .7 ? .014 : 0)]; }, (u, v) => [v < .12 ? TU : AV, 0, 0], { vira: true, dupla: .012 }), dois(tubo([[.085, 1.14, .125, .012], [.115, 1.235, .04, .012], [.09, 1.21, -.08, .012], [.03, .95, -.12, .012]], AV, { lados: 5 })),
      [-.058, -.012, .036].map((x, i) => pregador(x, 1.13, .158 - abs(x) * .1, [-.1, x * 2, (i - 1) * .16])), anel(1.262, .092, .086, .02, VE2, { cai: -.01 }),
      [0, 1, 2].map(i => tubo([[-.165 - i * .008, 1.235 - i * .008, -.01, .0095], [-.03 + i * .014, 1.07 - i * .018, .172 + i * .004, .0095], [.178, .9 - i * .016, .07, .0095], [.12, .92 - i * .016, -.14, .0095], [-.07 + i * .014, 1.12 - i * .014, -.145, .0095], [-.165 - i * .008, 1.235 - i * .008, -.01, .0095]], i % 2 ? '#fff3d8' : '#e8cfa0', { n: 26, lados: 5 }))],
    noQuadril: () => [pano(.93, .33, .16, .135, .27, .245, VE, VE2, { prega: .075, n: 9, faixa: '#ffd9c0', curva: .85 }), anel(.915, .16, .137, .018, TU),
      grade(14, 8, (u, v) => { const a = (u * 2 - 1) * mix(.95, .82, v), k = pow(v, .85); return [sin(a) * mix(.172, .292, k), mix(.92, .45, v), cos(a) * mix(.15, .266, k) + .012]; }, (u, v) => [v > .9 ? TU : AV, 0, 0], { vira: true, dupla: .01 }), grade(8, 4, (u, v) => { const a = (u * 2 - 1) * .42; return [sin(a) * .262 + .02, mix(.74, .61, v), cos(a) * .238 + .03 + .012 * sin(u * PI)]; }, (u, v) => [v < .2 ? TU : '#ffdcb0', 0, 0], { vira: true, dupla: .01 }), [-.03, .02, .07].map((x, i) => pregador(x, .75 + (i % 2) * .012, .272, [-.25, 0, (i - 1) * .2]))],
    bracoE: [[.186, 1.198, -.005], [.262, 1.02, .015], [.215, .985, .2]],
    naMaoE: m => [ // lençol dobrado no antebraço
      grade(6, [0, .12, .28, .42, .47, .5, .53, .58, .72, .88, 1], (u, v) => { const k = v * 2 - 1, s = Math.sign(k) || 1, q = abs(k), z = mix(.035, .185, u), x = mix(.262, .222, u), h = q < .16 ? 0 : (q - .16) / .84; return [x + s * (q < .16 ? sin(q / .16 * PI / 2) * .062 : .062 + h * .012 + .008 * sin(u * 9 + v * 5) * h), 1.058 - (1 - cos(min(1, q / .16) * PI / 2)) * .045 - h * (s > 0 ? .33 : .27) - (u - .5) * .03, z + .01 * sin(v * 9)]; }, (u, v) => [abs(v - .5) > .44 ? '#ff9a86' : (abs(v - .5) > .38 && abs(v - .5) < .41) ? '#ff9a86' : '#fffaf2', 0, 0], { dupla: .016 })]
  });
  return r;
};

// ================================================================ GENTE DE BEIRA-FUNDA (Capítulo 2)
// ---------------- DONA IRACI: miúda, coque branco, xale verde-garrafa e concha de sopa
DEF.iraci = () => {
  const PELE = '#8a5638', CAB = '#f2ecf0', XA = '#1f6a58', XA2 = '#2f8f74', VE = '#b8708a';
  const r = traje({ idade: 1, novo: {},  tam: .82, pele: PELE, cabelo: CAB, camisa: '#f0dcc8', calca: VE, canela: PELE, bota: '#6a4a7a', L: .94, B: 1.1, Q: 1.14, G: 1, busto: 1, labio: 1.05, nariz: 1.15, bochecha: 1.1, canto: .024, sobCor: '#e0d6dc', cor: '#ffcf8a',
    pers: { curva: .13, ritmo: .75, gesto: .7, cima: -.5, passo: .8, saia: 1, prende: 'D' }, olhar: .16, olho: { iris: '#3a2016', iris2: '#8a5a34' },
    cabelos: [E(0, 1.58, -.035, .186, .15, .18, CAB, { k: .03, verniz: .4 }), par(E(.13, 1.62, .06, .07, .06, .07, CAB, { k: .04 })), E(0, 1.76, -.1, .1, .09, .1, CAB, { k: .02 }), par(E(.165, 1.5, .01, .035, .06, .05, CAB, { k: .03 }))], celCabelo: .023,
    noRosto: () => [mov(anel(0, .1, .1, .014, XA2, {}), { r: [-.3, 0, 0], t: [0, 1.715, -.09] }), dois(bola(.18, 1.41, 0, .014, .018, .014, '#ffd06a', { verniz: .9, lados: 8 }))],
    noTronco: () => [pano(1.28, .8, .1, .092, .275, .23, XA, XA2, { prega: .055, n: 11, barra: .02, faixa: '#c8e0a8', curva: .5 }), anel(1.262, .1, .092, .03, XA2, { cai: -.014 }), bola(0, 1.19, .14, .026, .03, .014, '#ffcf6b', { brilho: .5, verniz: .9 })],
    noQuadril: () => [pano(.92, .22, .172, .148, .262, .24, VE, '#8a4a6a', { prega: .06, n: 9, faixa: '#f0dcc8', curva: 1 }), grade(12, 6, (u, v) => { const a = (u * 2 - 1) * .85, k = pow(v, .9); return [sin(a) * mix(.18, .268, k), mix(.9, .42, v), cos(a) * mix(.157, .247, k) + .01]; }, (u, v) => [v > .88 ? '#e8a04a' : '#fff3e0', 0, 0], { vira: true, dupla: .01 })],
    bracoD: [[.18, 1.198, -.005], [.255, 1.02, .02], [.24, 1.0, .2]],
    naMaoD: m => [mov([tubo([[0, -.1, 0, .012], [0, .3, 0, .011], [0, .36, .03, .012]], '#c8862e', { n: 6, lados: 6, verniz: .8 }), bola(0, .37, .075, .055, .04, .055, '#ffd98a', { verniz: .9, lados: 10, voltas: 6 })], { r: [.35, 0, 0], t: [m[0], m[1] + .01, m[2] + .02] })]
  });
  return r;
};
// ---------------- VALDELICE: alta, vestido vinho, megafone de papelão. Faz todas as vozes
DEF.valdelice = () => {
  const PELE = '#5f3826', CAB = '#1c1220', VI = '#8a2446', VI2 = '#5a1638', OU = '#ffc24a', PP = '#d8a868';
  const r = traje({ novo: {},  tam: 1.09, pele: PELE, cabelo: CAB, camisa: VI, calca: VI2, canela: PELE, bota: OU, L: 1, B: 1.02, Q: 1.1, G: .98, busto: 1, labio: 1.4, nariz: 1.15, bochecha: 1.02, canto: .022, sobAlta: .014, sobG: 1.25, cor: '#ff9ab0', mangaG: 1.3,
    pers: { cima: -.92, ritmo: 1.35, gesto: 1.7, sob: .014, saia: 1, prende: 'D' }, olhar: .04, olho: { iris: '#2c1410', iris2: '#9a5a2a' },
    cabelos: [E(0, 1.6, -.04, .2, .17, .19, CAB, { k: .02 }), cachos(0, 1.68, -.06, .2, .16, .17, .046, 60, CAB, p => p[1] > 1.6 || p[2] < -.02)], celCabelo: .026,
    noRosto: () => [mov(tubo(Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - .5) * 2.7; return [sin(a) * .198, 0, cos(a) * .19, .02]; }), OU, { n: 20, lados: 6, brilho: .15 }), { r: [-.35, 0, 0], t: [0, 1.655, -.03] }), dois([bola(.186, 1.395, .0, .024, .024, .012, OU, { verniz: .9, brilho: .3, lados: 9 }), bola(.186, 1.345, 0, .015, .03, .01, '#ff7a94', { verniz: .8, lados: 7 })])],
    noTronco: () => [pano(1.262, 1.15, .11, .095, .23, .15, VI, '#c83a62', { prega: .12, n: 8, faixa: OU, curva: .6 }), bola(0, 1.17, .145, .03, .036, .014, OU, { verniz: .9, brilho: .35 })],
    noQuadril: () => [pano(.96, .12, .15, .125, .32, .3, VI, VI2, { prega: .1, n: 8, faixa: OU, curva: 1.25 }), anel(.945, .15, .125, .022, OU)],
    bracoD: [[.183, 1.198, -.005], [.31, 1.04, .06], [.27, 1.19, .22]],
    naMaoD: m => [mov(grade(16, [0, .1, .5, .93, 1], (u, v) => { const a = u * 2 * PI, q = mix(.035, .125, v); return [sin(a) * q, cos(a) * q, mix(-.1, .26, v)]; }, (u, v) => [v > .9 ? '#e05a6a' : (floor(u * 8) % 2 ? PP : '#c8965a'), 0, 0], { dupla: .01 }), { r: [-.12, .25, 0], t: [m[0] + .02, m[1] + .07, m[2] + .03] })]
  });
  return r;
};
// ---------------- TUCA: cabelo curto cortado em casa e uma lanterna maior que ela
DEF.tuca = () => {
  const PELE = '#a8683f', CAB = '#2a1830', AZ = '#3a5ac0', LA = '#ff9a4a';
  const r = traje({ novo: { crianca: 1.42, desce: .1 },  tam: .68, pele: PELE, cabelo: CAB, camisa: AZ, calca: '#e0a040', larga: 1.3, bota: '#c8465c', cano: .24, L: .94, B: 1.02, Q: 1, G: .95, labio: 1.1, nariz: .95, bochecha: 1.14, queixo: .85, canto: .02, olhao: 1.18, cor: '#ffd27a', pe: 1.1, manga: 'curta', antebraco: 'pele', mangaG: 1.3,
    pers: { cima: -1.02, gesto: 1.3, ritmo: 1.45, sob: .012, cab: 1.4, prende: 'E' }, olho: { iris: '#3a2010', iris2: '#b8742a' },
    cabelos: [E(0, 1.59, -.03, .19, .165, .185, CAB, { k: .02 }), Array.from({ length: 13 }, (_, i) => { const a = -2.7 + i * .45; return K(sin(a) * .15, 1.62, cos(a) * .14 - .02, sin(a) * .215, 1.47 + (i % 3) * .035 + (abs(a) < 1 ? .1 : 0), cos(a) * .2 - .01, .055, .014, CAB, { k: .03 }); }), K(.02, 1.72, -.02, .07, 1.84, -.05, .05, .01, CAB, { k: .03 }), K(-.05, 1.72, -.02, -.1, 1.81, -.02, .045, .01, CAB, { k: .03 })], celCabelo: .024,
    tintaTronco: [{ fn: (x, y) => ['#f4e8d0', ss(.24, .32, abs((((y * 7) % 1) + 1) % 1 - .5)) * .9] }],
    noTronco: () => [anel(1.255, .08, .078, .02, LA), dois(tubo([[.08, 1.2, .1, .014], [.105, 1.24, .02, .014], [.08, 1.1, -.12, .014], [.05, .92, -.12, .014]], '#e0a040', { lados: 5 }))],
    bracoE: [[.172, 1.198, -.005], [.25, 1.0, .02], [.2, .96, .19]],
    naMaoE: m => [mov(lampiao(0, 0, 0, .125), { t: [m[0] + .01, m[1] - .235, m[2] + .02] })]
  });
  r.height = 1.34; r.halo('anteE', [.21, .73, .25], '#ffb040', .8, .4); return r;
};
// ---------------- SEU ABÍLIO: olheiras, pijama listrado e um travesseiro amarrado nas costas
DEF.abilio = () => {
  const PELE = '#c08a62', CAB = '#5a4450', PI1 = '#8fa8d8';
  const r = traje({ idade: .5, novo: {},  tam: 1.02, pele: PELE, cabelo: CAB, camisa: PI1, calca: PI1, bota: '#c88a9a', L: .98, B: 1.16, Q: 1.04, G: 1.02, larga: 1.25, labio: 1, nariz: 1.35, bochecha: 1, canto: -.002, cor: '#c8d8ff', sobAlta: -.004,
    pers: { cima: -.3, gesto: .75, ritmo: .6, sob: -.004, curva: .07, passo: .85 }, olhar: .24, olho: { iris: '#3a2a20', iris2: '#8a6a4a' },
    cabelos: [E(0, 1.5, -.08, .178, .1, .13, CAB, { k: .02 }), par(K(.17, 1.56, .02, .2, 1.62, .0, .035, .008, CAB, { k: .03 })), par(K(.15, 1.6, -.04, .22, 1.7, -.08, .04, .008, CAB, { k: .03 }))], celCabelo: .024,
    tintaTronco: [{ fn: (x) => ['#eef2ff', ss(.26, .32, abs((((x * 13) % 1) + 1) % 1 - .5))] }], tintaRosto: [{ x: .074, y: 1.437, z: .165, a: .048, b: .017, c: .05, cor: mc(PELE, '#4a2a6a', .55), par: 1, soft: .5, peso: .8 }],
    noRosto: () => [ // touca de dormir caída
      molda([E(0, 1.64, -.035, .185, .11, .18, '#5a6ab8', { k: .03 }), K(0, 1.7, -.03, .17, 1.76, -.08, .11, .055, '#5a6ab8', { k: .06 }), K(.17, 1.76, -.08, .27, 1.62, -.1, .055, .026, '#5a6ab8', { k: .04 })], .028), mov(anel(0, .188, .182, .024, '#eef2ff'), { r: [-.12, 0, 0], t: [0, 1.6, -.03] }), bola(.285, 1.585, -.1, .042, .042, .042, '#ffe9a8', { lados: 9, voltas: 6 })],
    noTronco: () => [anel(1.262, .09, .085, .026, '#eef2ff', { cai: -.01 }), [0, 1, 2].map(i => bola(0, 1.17 - i * .085, .125 + (i > 1 ? .008 : 0), .012, .012, .007, '#5a6ab8', { lados: 7, voltas: 5 })), molda([E(0, 1.13, -.24, .21, .17, .09, '#fff4e4', { k: .03 }), E(.02, 1.36, -.23, .2, .1, .09, '#f0b8c8', { k: .03 })], .036), dois(tubo([[.12, 1.22, .075, .013], [.14, 1.25, -.05, .013], [.13, 1.1, -.33, .013], [.12, .95, -.16, .013]], '#a8653a', { lados: 5 }))]
  });
  return r;
};
// ---------------- COSME: o sineiro do Varal. Pulseiras de sinos embrulhados em pano, gorro de lã e colete de corda
DEF.cosme = () => {
  const PELE = '#7a4a30', CAB = '#1c1622', TE = '#2f8f8a', TE2 = '#1c5a62', CO = '#e8a23e', PA = '#fff0dc';
  const sino = (x, y, z, s, c) => [bola(x, y, z, .026 * s, .03 * s, .026 * s, c, { lados: 7, voltas: 5 }), bola(x, y + .03 * s, z, .012 * s, .012 * s, .012 * s, '#c84a5c', { lados: 6, voltas: 4 })];
  const r = traje({ novo: {}, tam: 1.05, pele: PELE, cabelo: CAB, camisa: PA, calca: '#5a4a7c', bota: '#7a4a34', cano: .2, L: 1, B: .94, Q: .94, G: .95, labio: 1.05, nariz: 1.1, bochecha: 1, canto: .014, cor: '#a8efe0', sobAlta: .01, punho: .04,
    pers: { cima: -.7, gesto: .8, ritmo: .85, sob: .008 }, olho: { iris: '#2a1a14', iris2: '#7a5030' },
    cabelos: [E(0, 1.55, -.05, .182, .14, .172, CAB, { k: .02 }), cachos(0, 1.5, -.06, .172, .08, .15, .028, 22, CAB, p => p[2] < .01)], celCabelo: .024,
    noRosto: () => [molda([E(0, 1.655, -.035, .186, .1, .182, TE, { k: .03 }), E(0, 1.745, -.06, .1, .06, .1, TE, { k: .05 })], .028), mov(anel(0, .19, .184, .028, CO), { r: [-.12, 0, 0], t: [0, 1.61, -.03] }), bola(0, 1.815, -.065, .04, .04, .04, PA, { lados: 9, voltas: 6 })],
    noTronco: () => [pano(1.262, .9, .13, .105, .172, .144, TE, TE2, { prega: .012, n: 5, faixa: CO, curva: .5, arco: .84 }), tubo([[-.15, 1.2, .06, .011], [-.02, 1.05, .165, .011], [.15, .93, .09, .011], [.12, .93, -.12, .011], [-.06, 1.12, -.145, .011], [-.15, 1.2, .06, .011]], '#d9b478', { n: 22, lados: 5 }), sino(.02, 1.0, .175, 1.3, PA), sino(-.06, 1.08, .165, 1, '#f2a7bd'), sino(.09, .945, .15, 1.1, '#a9c6f2')],
    bracoE: [[.182, 1.198, -.005], [.25, 1.01, .01], [.205, .99, .2]],
    naMaoE: m => [anel(0, .036, .036, .014, CO, { x: m[0], z: m[2] - .05, cai: 0 }), sino(m[0] + .02, m[1] - .055, m[2] - .05, 1.2, PA), sino(m[0] - .03, m[1] - .05, m[2] - .02, 1.1, '#ffe0a0'), sino(m[0], m[1] - .06, m[2] + .02, 1.2, '#b7e3cb')]
  });
  return r;
};
// ---------------- NAIR: pescadora de luz velha. Chapéu largo de palha, avental de lona e o puçá de malha fina que ainda pinga claridade
DEF.nair = () => {
  const PELE = '#a86a44', CAB = '#8a8296', AV = '#3f7a86', AV2 = '#24506a', PA = '#d9b478', PA2 = '#a87e4a', FITA = '#e8785a', LUZ = '#ffd98a';
  const r = traje({ novo: {}, tam: .99, pele: PELE, cabelo: CAB, camisa: '#ffe8cc', calca: '#6a5478', bota: '#4a6a70', cano: .24, L: .98, B: .96, Q: 1.04, G: .98, labio: 1.05, nariz: 1.05, bochecha: 1.05, canto: .016, cor: '#ffc890', sobAlta: .004, punho: .042,
    pers: { cima: -.78, gesto: .6, ritmo: .75, sob: .006, prende: 'E' }, olho: { iris: '#33261c', iris2: '#8a6438' },
    cabelos: [E(0, 1.55, -.05, .182, .14, .172, CAB, { k: .02 }), cachos(0, 1.47, -.08, .165, .1, .13, .03, 24, CAB, p => p[2] < -.01)], celCabelo: .024,
    noRosto: () => [grade(24, 4, (u, v) => { const a = u * 2 * PI, R = mix(.17, .36, v), o = .012 * sin(a * 3 + 1) * v; return [sin(a) * R, 1.652 - .045 * v * v + o, -.03 + cos(a) * R * .96]; }, (u, v) => [v > .9 ? PA2 : PA, 0, .1], { vira: false, dupla: -.014 }), bola(0, 1.7, -.035, .178, .115, .172, PA, { lados: 16, voltas: 8 }), mov(anel(0, .181, .176, .02, FITA), { t: [0, 1.672, -.034] }), bola(.17, 1.69, .04, .03, .022, .03, LUZ, { brilho: .7, lados: 8, voltas: 5 })],
    noTronco: () => [pano(1.262, .84, .13, .105, .176, .152, AV, AV2, { prega: .01, n: 5, faixa: LUZ, curva: .5, arco: .84 }), bola(-.09, .98, .15, .03, .035, .02, LUZ, { brilho: .8, lados: 8, voltas: 6 })],
    bracoE: [[.182, 1.198, -.005], [.26, 1.02, .02], [.24, 1.02, .2]],
    naMaoE: m => [tubo([[m[0], .12, m[2] + .02, .013], [m[0], 1.0, m[2], .013], [m[0] + .02, 1.86, m[2] - .02, .012]], '#8a5a3c', { n: 8, lados: 6 }), mov(anel(0, .15, .15, .012, '#c89058'), { r: [PI / 2 - .25, 0, 0], t: [m[0] + .02, 2.02, m[2]] }), mov(grade(14, 4, (u, v) => { const a = u * 2 * PI, R = .148 * Math.sqrt(1 - v * v * .96); return [sin(a) * R, cos(a) * R, -v * .3]; }, (u, v) => [mc('#a8d8d0', LUZ, v), v * .8, .1], { dupla: .006 }), { t: [m[0] + .02, 2.02, m[2]] })]
  });
  r.halo('anteE', [.26, 2.0, .05], '#ffd98a', .7, .4); return r;
};
// ---------------- JUVENAL: lanterninha da arquibancada, colete vermelho e boné de aba curta
DEF.juvenal = () => {
  const PELE = '#8a5030', CAB = '#201420', CO = '#b8344c', OU = '#ffc65a';
  const r = traje({ novo: {},  tam: .98, pele: PELE, cabelo: CAB, camisa: '#fff0dc', calca: '#3a3460', bota: '#2a2038', L: .96, B: .92, Q: .94, G: .92, labio: 1.05, nariz: 1.05, bochecha: 1, canto: .018, cor: OU, sobAlta: .008, punho: .042,
    pers: { cima: -.88, gesto: 1.1, ritmo: 1.15, sob: .01, prende: 'E' }, olho: { iris: '#2a1814', iris2: '#8a5230' },
    cabelos: [E(0, 1.565, -.04, .182, .15, .176, CAB, { k: .02 }), cachos(0, 1.53, -.05, .17, .09, .15, .026, 26, CAB, p => p[2] < .02)], celCabelo: .024,
    noRosto: () => [bola(0, 1.68, -.03, .188, .07, .182, CO, { lados: 14 }), mov(anel(0, .187, .182, .016, OU), { t: [0, 1.655, -.03] }), grade(12, 3, (u, v) => { const a = (u * 2 - 1) * .95, R = mix(.18, .25, v * cos(a * .8)); return [sin(a) * R, 1.65 - .025 * v, -.03 + cos(a) * R]; }, () => ['#3a1428', 0, .7], { vira: false, dupla: -.012 })],
    noTronco: () => [pano(1.262, .88, .13, .105, .168, .142, CO, '#8a2440', { prega: .01, n: 4, faixa: OU, curva: .5, arco: .84 }), dois([1.12, 1.02, .93].map(y => bola(.05, y, .135, .012, .012, .008, OU, { verniz: .9, lados: 7, voltas: 5 }))), mov([bola(.035, 0, 0, .034, .022, .012, OU), bola(-.035, 0, 0, .034, .022, .012, OU)], { t: [0, 1.235, .115] })],
    bracoE: [[.176, 1.198, -.005], [.24, 1.0, .0], [.2, 1.0, .19]],
    naMaoE: m => [tubo([[m[0], m[1] - .02, m[2] - .06, .024], [m[0], m[1] - .02, m[2] + .11, .024], [m[0], m[1] - .02, m[2] + .13, .038], [m[0], m[1] - .02, m[2] + .17, .04]], '#5a5080', { n: 7, lados: 8, verniz: .7, reto: 1 }), bola(m[0], m[1] - .02, m[2] + .172, .034, .034, .012, '#fff0b0', { brilho: 1.4, lados: 9, voltas: 5 })]
  });
  r.halo('anteE', [.2, .98, .38], '#ffd070', .55, .5); return r;
};

// ================================================================ animação de gente
// Passos com contato real: o quadril desce até o pé mais baixo encostar no chão.
// ---------------- marcha: curvas de quadril, joelho e tornozelo (graus) ao longo do ciclo de cada perna; 0 é o pé tocando o chão
// apoio: até onde o pé fica no chão. Depois dele a perna vai pelo ar.
const PASSOS = {
  anda: { apoio: .6, q: [[0, 24], [.12, 19], [.3, 3], [.5, -13], [.6, -5], [.74, 19], [.87, 27]], j: [[0, 5], [.12, 15], [.3, 7], [.42, 7], [.52, 18], [.62, 42], [.72, 56], [.86, 24], [.95, 5]], t: [[0, 2], [.09, -3], [.3, 5], [.46, 9], [.6, -16], [.74, -2], [.88, 4]] },
  trote: { apoio: .37, q: [[0, 29], [.1, 23], [.22, 5], [.36, -15], [.46, -12], [.6, 14], [.76, 39], [.89, 38]], j: [[0, 14], [.12, 35], [.23, 28], [.36, 15], [.5, 62], [.63, 91], [.77, 70], [.91, 24]], t: [[0, 5], [.14, 17], [.26, 4], [.37, -23], [.52, -18], [.72, 0], [.9, 7]] },
  dispara: { apoio: .29, q: [[0, 32], [.08, 26], [.18, 5], [.29, -20], [.4, -18], [.55, 15], [.72, 58], [.87, 52]], j: [[0, 16], [.09, 31], [.18, 27], [.29, 14], [.42, 68], [.56, 110], [.72, 92], [.88, 36]], t: [[0, 1], [.1, 14], [.2, 2], [.3, -28], [.46, -20], [.7, 2], [.9, 5]] }
};
const curva = (P, u) => { u -= floor(u); const n = P.length, em = i => { const k = ((i % n) + n) % n; return [P[k][0] + (i - k) / n, P[k][1]]; }; let i = n - 1; while (i > 0 && P[i][0] > u) i--; const a = em(i - 1), b = em(i), c = em(i + 1), d = em(i + 2), w = c[0] - b[0], t = (u - b[0]) / w, m0 = (c[1] - a[1]) / (c[0] - a[0]) * w, m1 = (d[1] - b[1]) / (d[0] - b[0]) * w, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1; };
const GR_ = PI / 180;
function marcha(b, s, p, D, dt, st, ag, ar, resp, peso) {
  const m = s.mv, vel = D && D.vel != null ? D.vel : null, veloz = vel == null ? 5.2 : vel, seg = (n, q, k) => s[n] = s[n] == null ? q : s[n] + (q - s[n]) * min(1, dt * k);
  const c = seg('trt', vel == null ? (st === 'run' ? 1 : 0) : ss(2.9, 4.6, vel), 7), h = seg('dsp', ss(5, 8, veloz), 5) * c, mis = f => mix(mix(f(PASSOS.anda), f(PASSOS.trote), c), f(PASSOS.dispara), h), saia = p.saia ? .8 : 1;
  // cadência acompanha a velocidade: devagar o passo é curto e calmo, depressa ele cresce antes de acelerar
  const T_ = vel == null ? mix(1.02, .62, c) : mix(lim(1.62 / max(.5, vel), .62, 1.15), mix(.64, .5, h), c), larg = vel == null ? 1 : mix(lim(.62 + vel * .19, .7, 1.12), 1, c); s.ph = (s.ph || 0) + (m > .02 ? dt * 2 * PI / T_ * (p.passo || 1) * mix(.6, 1, m) : 0);
  const u0 = s.ph / (2 * PI), ap = mis(q => q.apoio), incl = mix(mix(.025, .09, c), .165, h) * m, pn = p.perna, S = {}; let baixo = 1e9;
  for (const [n, d] of [['E', 0], ['D', .5]]) {
    const u = u0 + d, l = d ? -1 : 1, parada_ = .05 + ag * 1.3 + ar * .5 + (d ? .1 : 0) * max(0, -peso) + (d ? 0 : .1) * max(0, peso) + (p.curva ? .1 : 0);
    const q = mis(P => curva(P.q, u)) * GR_ * larg * saia * m + parada_ * .5 * (1 - m), k = max(.03, mis(P => curva(P.j, u)) * GR_ * mix(1, larg, .5) * m + parada_ * (1 - m)), tz = mis(P => curva(P.t, u)) * GR_ * m - (q - k) * (1 - m);
    const co = q + incl * .5; b['coxa' + n].rotation.set(-co, 0, l * mix(.02, mix(-.012, -.05, c), m) + l * ar * .12); b['canela' + n].rotation.x = k; b['pe' + n].rotation.x = -tz;
    const f = q - k + tz, y = -pn[1] * cos(q) - .4 * cos(q - k); baixo = min(baixo, y + .13 * sin(f) - .092 * cos(f), y - .05 * sin(f) - .092 * cos(f)); S[n] = q;
  }
  // no ar entre um pé e outro: o corpo sobe num arco, em vez de esticar a perna até o chão
  const meia = (u0 * 2) % 1, ini = ap * 2, voo = ini < 1 ? lim((meia - ini) / (1 - ini)) : 0, arco = 4 * voo * (1 - voo) * mix(.035, .062, h) * c * m, chao = pn[0] + baixo;
  s.baque = c * m * max(0, 1 - meia / .25) ; b.quadril.position.y = b.quadril.p0.y - chao + arco + ar * .3 * (p.curva ? .35 : 1) + resp * .003;
  const osc = sin(s.ph + .45), g = (S.E - S.D) * .5; b.quadril.position.x = peso * .012 * (1 - m) + sin(s.ph + .5) * mix(.018, .008, c) * m;
  // a virada inclina o corpo para dentro da curva
  const gr = b.raiz.parent, yw = gr ? gr.rotation.y : 0, dy = s.yw == null ? 0 : atan2(sin(yw - s.yw), cos(yw - s.yw)); s.yw = yw; const curvaZ = seg('crv', dt > 0 ? lim(dy / dt, -5, 5) : 0, 6) * mix(.012, .035, c) * m;
  b.quadril.rotation.set(incl * .5, -g * mix(.16, .2, c), peso * .025 * (1 - m) - osc * mix(.045, .03, c) * m - curvaZ); s.gQ = g;
  b.tronco.rotation.set((p.curva || 0) + (p.inclina || 0) + incl * .5 + ag * .25 - ar * .08 + resp * .012 + s.pen * .03 + s.fal * .03 * onda(s, 1.7 * p.ritmo) + s.baque * .025, g * mix(.3, .42, c) + s.fal * onda(s, 1.1 * p.ritmo) * .06, -peso * .03 * (1 - m) + osc * mix(.04, .022, c) * m - curvaZ * .5);
  return { c, h, incl, g, u0 };
}
function animar(b, s, t, move, st, r, D) {
  const p = r.pers, dt = s.t == null ? 0 : lim(t - s.t, 0, .1), v = p.ritmo; s.t = t; if (st !== s.st) { s.st = st; s.t0 = t; }
  const e = t - s.t0, seg = (n, q, k = 9) => s[n] = s[n] == null ? q : s[n] + (q - s[n]) * min(1, dt * k), mv = move == null ? (st === 'walk' || st === 'run' ? 1 : 0) : lim(move), parado = st === 'talk' || st === 'think' || st === 'cheer' || st === 'sinal';
  seg('mv', parado ? 0 : mv, 10); seg('cor', st === 'run' ? 1 : 0, 8); seg('fal', st === 'talk' ? 1 : 0); seg('fes', st === 'cheer' ? 1 : 0, 10); seg('pen', st === 'think' ? 1 : 0, 7); seg('sin', st === 'sinal' ? 1 : 0, 13);
  const nova = !!b.peE; if (!nova) s.ph = (s.ph || 0) + dt * mix(8.2, 12.6, s.cor) * (.35 + .65 * s.mv) * (p.passo || 1) * (s.mv > .02 ? 1 : 0); s.b2 = abs(sin(s.ph)); s.passada = s.mv * (1 + s.cor);
  const m = s.mv, c = s.cor, amp = mix(.5, .92, c) * m * (p.saia ? .72 : 1), resp = sin(t * 1.9 * v + s.sem * 6), peso = sin(t * .55 * v + s.sem * 9), olha = floor(t * .37 * v + s.sem * 5), alvo = (abs(sin(olha * 91.3)) % 1 - .5); s.vira = seg('vira', alvo, 4);
  // festa: dois pulinhos por ciclo, com agachada antes
  const cf = (e * 1.5 * (p.curva ? .8 : 1)) % 1, pul = st !== 'cheer' ? 0 : cf < .25 ? -sin(cf / .25 * PI) * .35 : cf < .75 ? 4 * ((cf - .25) / .5) * (1 - (cf - .25) / .5) : -sin((cf - .75) / .25 * PI) * .3; seg('pulo', pul, 34); const ag = max(0, -s.pulo), ar = max(0, s.pulo);
  // pernas
  let M = null; if (nova) { M = marcha(b, s, p, D, dt, st, ag, ar, resp, peso); s.b2 = abs(sin(s.ph)); } else {
  const pn = p.perna || [.76, .33, .43]; let chao = 1e9; for (const [n, l] of [['E', 0], ['D', PI]]) {
    const q = s.ph + l, f = sin(q) * amp + .06 * c * m, k = max(0, cos(q)) * mix(.75, 1.45, c) * m + .05 + ag * 1.3 + ar * .5 + (l ? .1 : 0) * max(0, -peso) * (1 - m) + (l ? 0 : .1) * max(0, peso) * (1 - m) + (p.curva ? .1 : 0), co = f + k * .5 * (m > .3 ? .3 : 1);
    b['coxa' + n].rotation.set(-co, 0, (l ? -1 : 1) * (.02 + ar * .12)); b['canela' + n].rotation.x = k; chao = min(chao, pn[0] - pn[1] * cos(co) - pn[2] * cos(co - k));
  }
  b.quadril.position.y = b.quadril.p0.y - chao + (s.b2 * .05 * c * m) + ar * .3 * (p.curva ? .35 : 1) + resp * .003; b.quadril.position.x = peso * .012 * (1 - m);
  b.quadril.rotation.set(mix(.03, .16, c) * m, sin(s.ph) * -.13 * m, peso * .025 * (1 - m) + sin(s.ph) * .035 * m);
  b.tronco.rotation.set((p.curva || 0) + (p.inclina || 0) + .1 * c * m + ag * .25 - ar * .08 + resp * .012 + s.pen * .03 + s.fal * .03 * onda(s, 1.7 * v), sin(s.ph) * .22 * m + s.fal * onda(s, 1.1 * v) * .06, -peso * .03 * (1 - m)); } const infl = 1 + resp * .008; b.tronco.scale.set(infl, 1, infl);
  b.cabeca.rotation.set(-(p.curva || 0) * .8 - (p.inclina || 0) - .08 * c * m + s.fal * (.05 * sin(t * 5.2 * v) + .03) - s.pen * .16 - s.fes * .16 + resp * .008, s.vira * .5 * (1 - m) * (1 - s.pen) + s.pen * .22 - sin(s.ph) * .08 * m, s.fal * onda(s, 1.4 * v, 2) * .07 + s.pen * .13 + s.vira * .08 * (1 - m) + (p.aflito || 0) * onda(s, 1.3) * .2);
  // correndo, a cabeça fica firme e olha para a frente enquanto o tronco gira
  if (M) { b.cabeca.rotation.x = b.cabeca.rotation.x + .08 * c * m - M.incl * .85 - (s.baque || 0) * .03; b.cabeca.rotation.y += sin(s.ph) * .08 * m - M.g * (mix(.3, .42, M.c) - mix(.16, .2, M.c)); b.cabeca.rotation.z += (s.crv || 0) * mix(.012, .035, M.c) * 1.1 * m; }
  // braços: balanço na marcha, gestos na fala, mão no queixo, braços ao alto
  for (const [n, l] of [['E', 1], ['D', -1]]) {
    const q = s.ph + (l > 0 ? PI : 0), pr = p.prende === n, g = pr ? .16 : 1, bal = M ? cos((M.u0 + (l > 0 ? .5 : 0) - .84) * 2 * PI) : 0, f = M ? (bal * mix(mix(.36, .56, M.c), .74, M.h) - mix(.02, .2, M.c)) * m * g : sin(q) * mix(.5, .95, c) * m * g, dob = M ? mix(mix(.2 + .14 * bal, 1.5 + .16 * bal, M.c), 1.52 + .22 * bal, M.h) - .14 * (1 - M.c) : 0, fa = s.fal * p.gesto * g * lim(.55 + .75 * onda(s, 1.15 * v, l * 1.4)), pe = !pr && (p.prende ? n !== p.prende : n === 'D') ? s.pen : 0, ou = !pr && !pe ? s.pen : 0, fe = s.fes * (pr ? .12 : 1), am = 1 - max(pe, fe);
    // think: ângulos resolvidos para a mão chegar ao queixo (pe) e a outra apoiar o cotovelo (ou)
    b['braco' + n].rotation.set((-f - .02 * resp - fa * .55) * am * (1 - ou) - pe * .99 - ou * .58 - fe * (2.75 + .12 * sin(t * 13 + l)), -l * (fa * .25 * am * (1 - ou) + pe * .62 + ou * .18 + (M ? M.c * m * g * (.2 + .22 * max(0, bal)) : 0)), l * ((.05 + .02 * resp + .06 * m + fa * .12) * am * (1 - ou) * (pr ? .3 : 1) + fe * .3 - pe * .55 - ou * .67));
    b['ante' + n].rotation.set((-(.14 + (M ? dob : mix(.18, 1.25, c)) * m) * g - fa * (1.05 + .3 * sin(t * 4.6 * v + l))) * am * (1 - ou) - pe * (1.77 + .05 * sin(t * 2.2)) - ou * .32 - fe * (.25 + .2 * sin(t * 13 + l)), 0, -l * (fa * .1 * am + pe * .32 + ou * .79));
  }
  if (s.sin > .01) { const q = s.sin; b.bracoD.rotation.x = mix(b.bracoD.rotation.x, -2.55, q); b.bracoD.rotation.z = mix(b.bracoD.rotation.z, -.22, q); b.anteD.rotation.x = mix(b.anteD.rotation.x, -.25, q); b.cabeca.rotation.x -= .16 * q; } // braço ao alto com a luz
  // rosto: piscar irregular, olhar que acompanha a emoção, sobrancelhas e boca
  const bl = floor(t / 2.9 + s.sem), h = abs(sin(bl * 91.7 + s.sem * 13)) % 1, tb = ((t / 2.9 + s.sem) % 1) * 2.9 - .3 - h * 1.5, pz = x => x > 0 && x < .2 ? 1 - abs(x - .1) / .1 : 0, pi = lim(max(pz(tb), h > .72 ? pz(tb - .3) : 0) * 1.5);
  if (p.plano) { const f = max(pi, s.fes * .3); b.palpS.visible = f > .06; b.palpS.scale.y = max(.05, f); } else { b.palpS.rotation.x = mix(p.cima - .2 - s.fes * .05 + s.pen * .08, .16, pi); b.palpI.rotation.x = -mix(-1.2 + s.fes * 1.05 + s.fal * .22, -.12, pi); }
  const enf = s.fal * max(0, onda(s, 2.3 * v)) * .016; for (const [n, l] of [['sobE', 1], ['sobD', -1]]) { b[n].position.y = b[n].p0.y + p.sob + s.fes * .018 + enf + s.pen * (l > 0 ? .02 : -.004) - pi * .004; b[n].rotation.z = l * (-(p.aflito || 0) - s.fes * .1 + s.pen * (l > 0 ? .02 : -.12)); }
  const silaba = abs(sin(t * 10.5) * sin(t * 6.7 + s.sem * 4)) * (sin(t * 1.9 + s.sem) > -.75 ? 1 : 0), a = max(s.fal * lim(silaba * 1.25), s.fes * (.85 + .15 * sin(t * 9)), c * m * .22 * (.5 + .5 * sin(s.ph))); b.boca.visible = a > .08; b.boca.scale.set(mix(.72, 1.35, max(a * .45, s.fes)), max(.05, a * (1 + .35 * s.fes)), 1);
  if (r.extra) r.extra(b, s);
}

// ================================================================ fábrica
const cache = {}, prontos = {}; // prontos: geometria calculada pelos Workers
function esqueleto(id) { const r = DEF[id]();
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'sobE', 'sobD', 'coque'].filter(n => r.B[n]), [0, 1.27, -.005], r.pers.cab || 1.13); // cabeça um pouco maior: rosto legível no celular
  return r; }
function malhas(r) { // junta as peças de cada osso e leva para o pivô dele
  const o = {};
  for (const n of r.ord) {
    const b = r.B[n]; if (!b.gs.length) continue; const g = junta(b.gs), sy = b.esc, [px, py, pz] = b.piv; b.gs = []; if (!g.i.length) continue;
    for (let i = 0; i < g.p.length; i += 3) { g.p[i] -= px; g.p[i + 1] -= py / sy; g.p[i + 2] -= pz; }
    o[n] = { p: new Float32Array(g.p), n: new Float32Array(g.n), c: new Float32Array(g.c), a: new Float32Array(g.a), i: g.p.length / 3 > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i) };
  }
  return o;
}
function preparar(T, id) {
  if (cache[id]) return cache[id]; const veio = prontos[id]; delete prontos[id]; oco = !!veio; let r; try { r = esqueleto(id); } finally { oco = false; }
  const M = veio || malhas(r);
  for (const n of r.ord) {
    const b = r.B[n], g = M[n]; b.gs = []; if (!g) continue; const geo = new T.BufferGeometry();
    for (const [k, a, q] of [['position', g.p, 3], ['normal', g.n, 3], ['color', g.c, 3], ['aux', g.a, 2]]) geo.setAttribute(k, new T.BufferAttribute(a, q));
    geo.setIndex(new T.BufferAttribute(g.i, 1)); geo.computeBoundingSphere(); b.geo = geo; b.tri = g.i.length / 3;
  }
  return cache[id] = r;
}
function make(T, id) {
  if (!DEF[id]) id = 'dalva'; const r = preparar(T, id), grupo = new T.Group(), mat = material(T); if (r.pele) mat.userData.u.uPele.value.set(r.pele).convertSRGBToLinear(); if (r.cab) mat.userData.u.uCab.value.set(r.cab).convertSRGBToLinear(); const b = {}, s = { sem: Math.random(), st: '', t0: 0 }; let tri = 0, malhas = 0;
  for (const n of r.ord) {
    const d = r.B[n], o = d.geo ? new T.Mesh(d.geo, mat) : new T.Group(), pai = d.pai ? r.B[d.pai].piv : [0, 0, 0];
    if (d.geo) { malhas++; tri += d.tri; o.castShadow = !d.fino; o.receiveShadow = !d.fino && n !== 'cabeca'; }
    let alvo = o; if (d.esc !== 1) { alvo = new T.Group(); alvo.scale.y = d.esc; alvo.add(o); }
    alvo.position.set(d.piv[0] - pai[0], d.piv[1] - pai[1], d.piv[2] - pai[2]); (d.pai ? b[d.pai] : grupo).add(alvo); o.name = n; o.p0 = o.position.clone(); b[n] = o;
  }
  b.raiz.scale.setScalar(r.tam);
  const halos = (r.halos || []).map(h => { const m = new T.Sprite(new T.SpriteMaterial({ map: haloTex(T), color: new T.Color(h.cor).convertSRGBToLinear(), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: h.op, fog: false })), p = r.B[h.osso].piv; m.scale.set(h.tam, h.tam, 1); m.position.set(h.p[0] - p[0], h.p[1] - p[1], h.p[2] - p[2]); b[h.osso].add(m); return { m, op: h.op }; });
  const u = mat.userData.u, D = { id, height: r.height, meio: r.meio, mouth: new T.Vector3(...r.boca).multiplyScalar(r.tam), glow: r.cor, lamp: 1, flash: 0, bones: b, meshes: malhas, triangles: tri };
  D.anim = (t, move, state) => { animar(b, s, t, move, state || 'idle', r, D); const l = D.lamp * (1 + .07 * sin(t * 3.1 + s.sem * 6)); u.uPulso.value = l; u.uFlash.value = D.flash; for (const h of halos) h.m.material.opacity = h.op * l; };
  D.dispose = () => { mat.dispose(); halos.forEach(h => h.m.material.dispose()); };
  grupo.userData = D; D.anim(0, 0, 'idle'); s.t = null; return grupo;
}
return { forja: id => malhas(esqueleto(id)), recebe(id, d) { if (!cache[id]) prontos[id] = d; }, make, ids: Object.keys(DEF), preload: (T, id) => { for (const n of id ? [id] : Object.keys(DEF)) if (DEF[n]) preparar(T, n); } };
})();
// como Worker, este arquivo só modela: recebe os nomes e devolve a geometria pronta
if (typeof document === 'undefined') postMessage(0), onmessage = e => { for (const id of e.data) { const d = PEOPLE.forja(id), l = []; for (const n in d) for (const k in d[n]) l.push(d[n][k].buffer); postMessage([id, d], l); } };

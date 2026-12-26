// Faísca, Capítulo 2: criaturas novas (desenhos originais). Carregar logo depois de creatures.js.
// Estende window.CREATURES: make, forja, recebe, preload, ids e stages passam a conhecer
//   grilampo, panelejo, ninamba, tamandua (estágios 1 e 2), lesmalume, tracolha
// Os ids antigos continuam indo, sem mudança, para creatures.js.
// O núcleo de modelagem é uma cópia do de creatures.js (que não o expõe). Por isso este arquivo
// também roda sozinho como Worker, com o mesmo protocolo: new Worker('creatures2.js'),
// postMessage(['grilampo0', 'ninamba0']) e de volta [id, geometria] para CREATURES.recebe.
// Depois de montadas, passe as criaturas por fundir()/inteiro() do game.js: viram uma malha com ossos.
if (typeof window === 'undefined') self.window = self;
window.CREATURES = (base => {
const { sin, cos, abs, min, max, PI, sqrt, exp, floor, pow, ceil, hypot, atan2 } = Math;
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
  const fg = ceil(P.reduce((m, q) => max(m, q.k), 0) * .6 / cel) * cel; for (let i = 0; i < 3; i++) { lo[i] -= fg; hi[i] += fg; } // folga para o inchaço da fusão (múltiplo da célula: não muda as outras malhas)
  const [ox, oy, oz] = lo.map(v => v - cel * 1.7), [nx, ny, nz] = hi.map((v, i) => ceil((v - lo[i]) / cel) + 5), f = new Float32Array(nx * ny * nz), B = 4, sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // blocos longe da superfície são pulados
    const c = campo(P, ox + (i + 1.5) * cel, oy + (j + 1.5) * cel, oz + (k + 1.5) * cel), longe = abs(c) > cel * 5.5;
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
  const { iris = '#c9761c', iris2 = '#ffd66b', pup = .38, ir = .78, branco = '#fff6ea', gira: yaw = .2, sobe = 0, sy = 1, brilho = 0, L = 14 } = o, g = novo(), P0 = '#0c0820', AR = '#120c2a';
  const an = [[0, P0], [pup, P0], [pup + .03, iris], [ir * .82, iris2], [ir, iris], [ir + .02, AR], [ir + .13, AR], [ir + .16, branco], [1.75, branco]];
  an.forEach(([a, c]) => { for (let j = 0; j <= L; j++) { const w = j / L * 2 * PI, n = [sin(a) * cos(w), sin(a) * sin(w), cos(a)], ehI = c === iris2 || c === iris, k = ehI ? mix(1.25, .6, .5 + .5 * sin(w)) : mix(1, .62, ss(0, 1, sin(w) * sin(a))); vert(g, n.map(v => v * r), n, lin(c).map(v => v * k), ehI ? brilho : 0, 1); } });
  for (let i = 0; i < an.length - 1; i++) for (let j = 0; j < L; j++) { const a = i * (L + 1) + j, c = a + L + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
  const e = mov(g, { r: [-sobe, yaw, 0] }), cx = yaw * .7;
  const pt = (a, b, s) => { const v = nrm([a, b, 1]); return bola(v[0] * r * .955, v[1] * r * .955, v[2] * r * .955, r * s, r * s, r * s * .42, '#ffffff', { lados: 6, voltas: 4, brilho: 1.1, r: [-b * .8, a * .8, 0] }); };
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
      const casca = c => grade(12, [0, .3, .55, .75, .93, 1], (u, v) => { const a = u * 2 * PI, b = v * PI / 2; return [-sin(b) * cos(a) * r, cos(b) * r, sin(b) * sin(a) * r]; }, (u, v) => [mc(c, '#1a1236', v > .95 ? .6 : 0), 0, .15], { vira: true });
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
  const u = { uPulso: { value: 1 }, uFlash: { value: 0 }, uRim: { value: new T.Color(.30, .26, .46) } }, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 });
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec2 aux;varying vec2 vAux;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aux;');
    s.fragmentShader = 'varying vec2 vAux;uniform float uPulso,uFlash;uniform vec3 uRim;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.2,vAux.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*(vAux.x*uPulso+.05)+uRim*rim*(diffuseColor.rgb+.12)*(1.-min(vAux.x,1.))+vec3(1.,.82,.66)*uFlash;diffuseColor.rgb*=1.-.7*min(vAux.x,1.);');
    if (window.GRAFICO) GRAFICO.corpo(s, false);
  };
  return m;
}
let texHalo;
function haloTex(T) { if (texHalo) return texHalo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return texHalo = new T.CanvasTexture(c); }

// ---------------------------------------------------------------- sinais de animação (peso, piscada, golpe, dor, festa)
function sinais(s, t, move, st) {
  st = st || 'idle'; const dt = s.t == null ? 0 : lim(t - s.t, 0, .1); s.t = t; s.dt = dt;
  if (st !== s.st) { s.st = st; s.t0 = t; }
  const e = t - s.t0, seg = (n, v, r = 24) => s[n] = s[n] == null ? v : s[n] + (v - s[n]) * min(1, dt * r), mv = move == null ? (st === 'walk' ? 1 : 0) : move;
  seg('mv', st === 'walk' || st === 'idle' ? lim(mv) : 0, 9); s.ph = (s.ph || 0) + dt * s.passo * s.mv;
  // golpe: 0 a .22 s recolhe, .23 a .33 estica, segura e volta com balanço
  const A = st === 'attack' && e < 1;
  seg('ant', A ? ss(0, .18, e) * (1 - ss(.22, .3, e)) : 0, 34); seg('bat', A ? ss(.23, .33, e) * (1 - ss(.46, .85, e)) : 0, 38);
  s.volta = A && e > .5 ? sin((e - .5) * 16) * exp(-(e - .5) * 7) : 0;
  const H = st === 'hurt' && e < .8; seg('dor', H ? 1 - ss(.12, .75, e) : 0, 34); s.treme = H ? sin(e * 46) * exp(-e * 6) : 0;
  seg('vic', st === 'win' ? 1 : 0, 8);
  // festa: agacha, salta, aterrissa
  let y = 0, q = 0; if (st === 'win') { const c = (e * 1.15) % 1; if (c < .2) q = -sin(c / .2 * PI) * .8; else if (c < .68) { const a = (c - .2) / .48; y = 4 * a * (1 - a); q = .55 * (1 - a * 1.3); } else q = -sin((c - .68) / .32 * PI) * exp(-(c - .68) * 5); }
  seg('salto', y, 40); seg('mola', q, 30);
  // piscadas irregulares, às vezes duplas
  const b = floor(t / 2.7 + s.sem), h = abs(sin(b * 91.7 + s.sem * 13)) % 1, tb = ((t / 2.7 + s.sem) % 1) * 2.7 - .3 - h * 1.4, pz = x => x > 0 && x < .2 ? 1 - abs(x - .1) / .1 : 0; s.pisca = lim(max(pz(tb), h > .7 ? pz(tb - .3) : 0) * 1.5);
  s.resp = sin(t * 2.1 + s.sem * 6); s.b2 = abs(sin(s.ph));
  s.sy = 1 + s.resp * .016 * (1 - s.mv) - .17 * s.ant + .1 * s.bat + s.volta * .08 - .16 * s.dor + s.mola * .17 + (s.b2 - .5) * .05 * s.mv;
  return s;
}
function rosto(b, s, o = {}) { // pálpebras e boca
  const { cima = -.85, baixo = -1.25 } = o, f = max(s.pisca, lim(s.dor * 1.3));
  if (b.palpS) { b.palpS.rotation.x = mix(cima + s.bat * .4 + s.ant * .25, .14, f) - s.vic * .12 * (1 - f); b.palpI.rotation.x = -mix(baixo + (s.bat + s.ant) * .3 + s.vic * 1.15, -.1, f); }
  if (b.boca) { const a = max(s.bat * 1.1, s.vic * (.75 + .25 * sin(s.t * 9)), s.dor * .6, o.boca || 0); b.boca.visible = a > .06; b.boca.scale.set(mix(.75, 1, a), max(.05, a), 1); }
}
const onda = (s, v, f = 0) => sin(s.t * v + f + s.sem * 6);
// andar em trote; a pata levanta na ida e carrega na volta
function patas(b, s, L, amp = .62, alt = .05) { for (let i = 0; i < L.length; i++) { const p = s.ph + L[i][1] * PI, o = b[L[i][0]]; o.rotation.x = -sin(p) * amp * s.mv; o.position.y = o.p0.y + max(0, cos(p)) * alt * s.mv; } }

const DEF = {}, { round } = Math;

const GARRA = '#fff0cf', BOCA = '#4a1f3d', LING = '#ff7f8c';
const boca = (P, cx, cy, rx, ry, sobra, fundo = BOCA) => adesivo(P, 12, [0, .5, .8, 1], disco(cx, cy, rx, ry), (u, v) => [sin(u * 2 * PI) < -.15 && v < .85 ? LING : fundo, sin(u * 2 * PI) < -.15 && v < .85 ? .15 : 0, .3], sobra);
const garras = (x, y, z, r, l, n = 3, cor = GARRA, ab = .5) => Array.from({ length: n }, (_, i) => { const a = (i - (n - 1) / 2) * ab; return tubo([[x + sin(a) * r * .5, y + r * .1, z + cos(a) * r * .4, r * .32], [x + sin(a) * (r + l * .5), y + r * .12, z + cos(a) * (r + l * .5), r * .28], [x + sin(a) * (r + l), y - r * .12, z + cos(a) * (r + l), .004]], cor, { n: 4, lados: 5, verniz: .6 }); });
const tique = (s, v, amp) => { const q = floor(s.t * v + s.sem * 3), alvo = (abs(sin(q * 57.3)) % 1 - .5) * amp; return s.tique = mix(s.tique || 0, alvo, min(1, s.dt * 12)); };
// tufo de pelo colado na pele: sai do ponto da superfície visto de c na direção d e deita para onde o fluxo manda
function tufo(P, c, d, l, w, c1, c2, fluxo = [0, -.6, -.5], deita = 1) {
  if (oco) return novo(); P = P.flat(3); d = nrm(d); const p = toca(P, [c[0] + d[0] * 4, c[1] + d[1] * 4, c[2] + d[2] * 4], [-d[0], -d[1], -d[2]]), n = nrm(grad(P, p[0], p[1], p[2], .01));
  const y = nrm([n[0] * .55 + fluxo[0] * deita, n[1] * .55 + fluxo[1] * deita, n[2] * .55 + fluxo[2] * deita]), x = nrm(cruz(y, n)), z = cruz(x, y), g = pena(l, w, c1, c2, { verniz: .02 }), o = novo(), T = (a, b, v) => [0, 1, 2].map(i => x[i] * a[b] + y[i] * a[b + 1] + z[i] * a[b + 2] + v[i]), b0 = p.map((v, i) => v - n[i] * w * .35), nada = [0, 0, 0];
  o.c = g.c; o.a = g.a; o.i = g.i; for (let i = 0; i < g.p.length; i += 3) { o.p.push(...T(g.p, i, b0)); o.n.push(...nrm(T(g.n, i, nada).map((v, k) => v * .5 + n[k]))); } return o;
}


// ================================================================ INIMIGOS DO VARAL
// aviso: o jogo chama userData.avisa(k), 0 a 1, enquanto o golpe forte se prepara
const avisa = (u, s) => { s.av = s.avA = 0; u.avisa = k => { s.avA = lim(k); }; };
const segue = (s, n, alvo, v) => s[n] = (s[n] || 0) + (alvo - (s[n] || 0)) * min(1, s.dt * v);
const duo = n => [n + 'E', n + 'D'];
// ---------------- GRILAMPO: grilo magro que não dorme há dias. Pernas em Z maiores que ele, asas de papel, olheiras enormes
DEF.grilampo0 = () => {
  const LM = '#b4d95a', LM2 = '#6f9a34', CL = '#eaf2b4', COB = '#d07a40', COB2 = '#8a4424', OLH = '#9d7fe0', OLH2 = '#6f52b8', PAPEL = '#fff4d8', FA = '#ffe14d';
  const r = Rig({ height: 1.12, passo: 14, boca: [0, .72, .42], cor: FA, saltita: 1 });
  const corpo = [E(0, .53, .05, .125, .15, .115, LM), linha([[0, .5, 0, .1], [0, .42, -.16, .11], [0, .36, -.34, .085], [0, .34, -.5, .03]], LM, { k: .06 })];
  r.osso('corpo', 'raiz', [0, .42, 0], molda(corpo, .045, [{ fn: (x, y, z) => z < -.04 && [LM2, ss(.12, .3, abs(((z * 11) % 1 + 1) % 1 - .5)) * .8] }, { x: 0, y: .48, z: .17, a: .1, b: .15, c: .1, cor: CL, soft: .4 }]),
    // perninhas do meio, que seguram o corpo
    dois([tubo([[.07, .44, .07, .026], [.2, .4, .16, .022], [.24, .2, .17, .017], [.25, .02, .2, .016], [.26, .015, .27, .006]], f => [mc(LM2, COB, ss(.55, .9, f)), 0, .2], { n: 7, lados: 5 }), bola(.2, .395, .16, .032, .032, .032, COB, { lados: 7, voltas: 5, verniz: .6 })]));
  const cab = [E(0, .83, .12, .2, .175, .155, LM), par(E(.1, .755, .18, .1, .075, .085, CL, { k: .06 }))];
  cab.push(par(E(.118, .752, .215, .092, .036, .06, OLH, { k: .018, r: [0, 0, -.16] })), par(E(.122, .715, .2, .078, .028, .06, OLH2, { k: .012, r: [0, 0, -.2] })));
  r.osso('cabeca', 'corpo', [0, .66, .06], molda(cab, .046, [{ fn: (x, y, z) => [LM2, ss(.93, 1.0, y) * .55] }]), olhos(.105, .845, .19, .098, { gira: .16, iris: '#7a5a12', iris2: '#ffd94a', pup: .36, ir: .74, sy: 1.08 }),
    sorriso(cab, 0, .705, .042, -.018, .011, '#4a3a2a'),
    dois([tubo([[.06, .98, .1, .016], [.13, 1.13, .12, .012], [.24, 1.2, .02, .01], [.33, 1.14, -.1, .008]], f => [mc(LM2, COB, ss(.3, .8, f)), 0, .3], { n: 7, lados: 4 }), bola(.335, 1.135, -.105, .03, .03, .03, FA, { brilho: 1.1, lados: 7, voltas: 5 })]));
  r.palpebras('cabeca', .105, .845, .19, .107, LM2, { sy: 1.08, inclina: .16, corBaixo: OLH });
  r.osso('boca', 'cabeca', [0, .7, .26], boca(cab, 0, .69, .04, .034, .012));
  // mãozinhas nervosas
  r.par('mao', 'corpo', [.1, .57, .1], tubo([[.09, .57, .1, .026], [.2, .47, .2, .021], [.13, .5, .31, .018], [.07, .55, .35, .02]], f => [mc(LM, COB, ss(.6, .95, f)), 0, .2], { n: 7, lados: 5 }), bola(.065, .555, .355, .03, .034, .03, COB, { lados: 7, voltas: 5, verniz: .5 }));
  // perna de trás em Z: coxa gorda para cima, canela para baixo, pé comprido
  r.par('coxa', 'corpo', [.1, .44, -.06], tubo([[.1, .42, -.03, .05], [.15, .53, -.1, .085], [.24, .74, -.24, .05], [.27, .87, -.33, .034]], f => [mc(LM, LM2, ss(.1, .9, f)), 0, .15], { n: 7, lados: 7 }), bola(.27, .87, -.33, .05, .05, .05, COB, { lados: 7, voltas: 5, verniz: .6 }));
  r.par('canela', ['coxaE', 'coxaD'], [.27, .87, -.33], tubo([[.27, .87, -.33, .03], [.3, .48, -.27, .024], [.32, .08, -.2, .024]], f => [mc(LM2, COB2, f * .8), 0, .25], { n: 6, lados: 6 }), [.3, .5, .7].map(f => pena(.075, .016, COB2, COB, { r: [-2.0, 0, 0], t: [.27 + f * .05, .87 - f * .79, -.34 + f * .12] })),
    bola(.32, .07, -.2, .035, .035, .035, COB, { lados: 7, voltas: 5, verniz: .6 }), tubo([[.32, .05, -.22, .03], [.335, .03, -.06, .026], [.35, .02, .1, .008]], COB2, { n: 5, lados: 6 }));
  // asa: lâmina de papel de arroz com nervuras de cobre e fio de faísca na borda
  const eixo = nrm([.34, .56, -.62]), larg = nrm([.86, -.1, .38]);
  r.par('asa', 'corpo', [.04, .6, -.05], grade([0, .06, .3, .46, .5, .54, .72, .94, 1], [0, .12, .27, .3, .45, .6, .63, .78, .92, 1], (u, v) => { const w = .15 * pow(max(0, sin(PI * pow(v, .62))), .75) + .012 * (1 - v), q = u * 2 - 1, l = v * .74, d = .05 * (1 - q * q) + .03 * sin(v * 7); return [.04 + eixo[0] * l + larg[0] * q * w, .6 + eixo[1] * l + larg[1] * q * w + d * .5, -.05 + eixo[2] * l + larg[2] * q * w - d * .4]; },
    (u, v) => { const n = abs(u - .5) < .01 || abs(v - .285) < .02 || abs(v - .615) < .02, b = u < .03 || u > .97; return b ? [FA, .75, .2] : n ? [COB, .1, .2] : [mc(PAPEL, '#e4f0b0', v * .5), .16, .3]; }, { dupla: .008 }));
  // faíscas que saltam quando as asas se esfregam
  r.osso('faisca', 'corpo', [0, .9, -.36], [[0, .95, -.34, .1], [.17, 1.06, -.4, .06], [-.15, 1.09, -.36, .07], [.05, 1.2, -.42, .05]].map(([x, y, z, l], i) => [0, 1, 2].map(k => pena(l * 2, l * .28, FA, '#ffffff', { r: [0, k * PI / 3 + i, k * 2.1 + i], t: [x - sin(-(k * 2.1 + i)) * 0, y, z], brilho: 1.3, brilhoBase: 1.1 }))));
  r.extra = avisa; const RO = {}, ASA = duo('asa'), MAO = duo('mao'), COXA = duo('coxa'), CAN = duo('canela');
  r.pose = (b, s) => { RO.cima = -.62 - s.av * .5; RO.baixo = -1 - s.av * .4; rosto(b, s, RO); segue(s, 'av', s.avA, 14); const calma = (1 - s.av) * (1 - s.dor), q = tique(s, 2.3, .7) * calma;
    // pulinhos de quem tomou café demais: rajadas curtas em horas tortas
    const c = s.t * 1.15 + s.sem * 9, h = abs(sin(floor(c) * 41.3)) % 1, f = c % 1, pu = h > .3 ? max(0, sin(f * PI * (h > .7 ? 4 : 3))) * (f < .75 ? 1 : 0) : 0, salto = max(pu * .07 * (1 - s.mv) * calma, abs(sin(s.ph * .5)) * .22 * s.mv), treme = sin(s.t * 47) * .006 * calma;
    b.corpo.position.set(treme, b.corpo.p0.y + salto - s.ant * .1 - s.av * .06, 0); b.corpo.rotation.set(s.ant * .25 - s.bat * .5 - salto * .8 + s.dor * .3 + s.av * .12, q * .25, s.treme * .25 + s.vic * onda(s, 9) * .12);
    b.cabeca.rotation.set(-s.ant * .2 + s.bat * .45 + s.dor * .3 - s.av * .16 + treme * 4, q, q * .5 + onda(s, 1.7) * .05);
    // esfrega as asas; no silêncio elas param abertas
    const roca = calma * (.35 + .65 * ss(.1, .7, sin(s.t * 1.7 + s.sem * 6))) + s.bat + s.vic * .8, vib = sin(s.t * 38) * roca * .13;
    for (let i = 0, l = 1; i < 2; i++, l = -1) b[ASA[i]].rotation.set(vib * l + s.ant * .35 - s.av * .1, l * (-.12 + vib + s.av * .3 + s.ant * .35), l * (.1 - vib - s.av * .5 - s.bat * .9 - s.mv * .25 - s.vic * .5));
    const fz = max(s.bat * 1.3, s.vic * .7, calma * ss(.96, 1, sin(s.t * 1.7 + s.sem * 6)) * .7) * (.7 + .3 * sin(s.t * 53)); b.faisca.visible = fz > .05; b.faisca.scale.setScalar(max(.05, fz)); b.faisca.rotation.y = floor(s.t * 14) * 1.3;
    for (let i = 0, l = 1; i < 2; i++, l = -1) b[MAO[i]].rotation.set(sin(s.t * 13 + l) * .09 * calma - s.bat * .3 - s.vic * 1.3 + s.dor * -.5, l * (sin(s.t * 13) * .06 * calma - s.vic * .3), 0);
    // o Z abre no salto e fecha na queda; o pé fica no chão nos pulinhos
    const ab = salto * 2.2 + s.bat * .5 + s.salto * .7 - s.ant * .22 - s.av * .12; for (let i = 0; i < 2; i++) { b[COXA[i]].rotation.x = -ab * .55; b[CAN[i]].rotation.x = ab * .95; } };
  return r;
};
// ---------------- PANELEJO: caranguejo que mora numa panela de barro amassada e usa a tampa de chapéu
DEF.panelejo0 = () => {
  const BA = '#bd5a30', BA2 = '#7a3020', VI = '#97294a', VI2 = '#561734', CL = '#ffd9b0', BR = '#ff7a1a', BR2 = '#ffc04a';
  const r = Rig({ height: 1.02, passo: 13, boca: [0, .6, .5], cor: BR });
  const amassa = (a, y) => 1 - .15 * exp(-(((a - 1.0) / .38) ** 2) - ((y - .36) / .12) ** 2) - .12 * exp(-(((a + 2.3) / .45) ** 2) - ((y - .28) / .13) ** 2) + .025 * sin(a * 2 + 1);
  const torno = (pf, n, cor, vira) => grade(n, pf.length - 1, (u, v) => { const k = v * (pf.length - 1), i = min(pf.length - 2, floor(k + 1e-9)), t = k - i, R = mix(pf[i][0], pf[i + 1][0], t), y = mix(pf[i][1], pf[i + 1][1], t), a = u * 2 * PI - PI, q = R * amassa(a, y); return [sin(a) * q, y, cos(a) * q * .95]; }, (u, v) => cor(u, round(v * (pf.length - 1))), { vira });
  const pan = [[.01, .1], [.2, .1], [.34, .16], [.425, .27], [.45, .37], [.42, .47], [.37, .53], [.375, .555], [.415, .575], [.41, .6], [.36, .6], [.335, .56], [.01, .55]];
  const mi = [E(0, .6, .1, .27, .13, .21, VI), par(E(.13, .56, .24, .11, .08, .08, '#c8566c', { k: .06 }))]; // o morador
  r.osso('corpo', 'raiz', [0, .3, 0], torno(pan, 20, (u, j) => j > 10 ? [j > 11 ? BR2 : BR, 1.0, 0] : [mc(j < 3 ? BA2 : j > 6 ? '#d67a46' : BA, '#6a2a1a', j === 6 || j === 7 ? .5 : 0), 0, .28]),
    // pintura simples de barro: uma onda clara em volta
    tubo(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 2 * PI - PI, y = .4 + sin(a * 8) * .028, q = .447 * amassa(a, y); return [sin(a) * q, y, cos(a) * q * .95, .013]; }), CL, { n: 32, lados: 4 }),
    dois(tubo([[.4, .5, -.05, .035], [.52, .49, -.05, .04], [.52, .38, -.05, .04], [.42, .35, -.05, .035]], BA2, { n: 8, lados: 6, verniz: .25 })),
    molda(mi, .06, [{ x: 0, y: .5, z: .1, a: .4, b: .06, c: .4, cor: BR, soft: .5, brilho: .5 }]), sorriso(mi, 0, .585, .05, -.02, .013, '#3a1226'),
    dois(tubo([[.12, .64, .2, .05], [.135, .7, .27, .042], [.14, .75, .31, .04]], VI, { n: 5, lados: 7, verniz: .3 })), olhos(.14, .79, .33, .092, { gira: .12, iris: '#a8401c', iris2: '#ffb54a', pup: .42, ir: .84, brilho: .1 }));
  r.palpebras('corpo', .14, .79, .33, .1, VI, { inclina: -.12 });
  r.osso('boca', 'corpo', [0, .57, .32], boca(mi, 0, .57, .055, .036, .014));
  // tampa: dobradiça atrás, apoiada nos olhos
  const tp = [[.44, 0], [.455, .02], [.43, .045], [.33, .1], [.2, .145], [.07, .165], [.045, .2], [.075, .235], [.06, .27], [.005, .28]], fundo = [[.44, 0], [.3, .035], [.005, .06]];
  r.osso('tampa', 'corpo', [0, .6, -.36], mov([torno(tp, 20, (u, j) => [j < 2 ? BA2 : j === 3 && round(u * 20) % 2 ? CL : j > 5 ? '#d67a46' : BA, 0, .3]), torno(fundo, 16, () => [BA2, .12, 0], true)], { t: [0, .6, 0] }));
  // pernas finas
  const perna = (z, d) => tubo([[.3, .2, z, .04], [.5, .33, z + d * .08, .036], [.6, .2, z + d * .13, .027], [.66, .01, z + d * .18, .01]], f => [mc(VI, VI2, ss(.4, 1, f)), 0, .4], { n: 6, lados: 5 });
  ['pA', 'pB', 'pC'].forEach((n, i) => r.par(n, 'corpo', [.32, .22, .16 - i * .17], perna(.16 - i * .17, 1 - i)));
  // pinças desiguais: a da esquerda do bicho é quase do tamanho da panela
  const pinca = (n, l, x, y, z, t) => { const m = g => mov(g, { s: [l * t, t, t], t: [x * l, y, z] });
    r.osso('braco' + n, 'corpo', [l * .34, .3, .2], tubo([[l * .3, .3, .16, .05], [l * (x + .08), .27, .3, .05], [l * x, y - .05 * t, z - .02, .055]], VI, { n: 6, lados: 7, verniz: .35 }), m([molda([E(0, .1, 0, .16, .17, .115, VI), K(.06, .2, 0, .1, .4, .02, .1, .045, VI, { k: .06 }), K(.1, .4, .02, .02, .49, .03, .045, .02, CL, { k: .04 })], .072, [{ fn: (x, y) => [CL, ss(.33, .43, y)] }, { x: 0, y: 0, z: 0, a: .2, b: .08, c: .2, cor: VI2, soft: .5 }]), [.12, .2].map((h, i) => bola(-.02 - i * .03, h, .108, .022, .022, .014, '#d8688a', { lados: 6, voltas: 4 }))]));
    r.osso('dedo' + n, 'braco' + n, [l * (x - .09 * t), y + .18 * t, z], m(tubo([[-.08, .14, 0, .06], [-.14, .27, .01, .055], [-.12, .4, .03, .036], [-.04, .47, .03, .006]], f => [mc(VI, CL, ss(.5, .8, f)), 0, .4], { n: 8, lados: 7 }))); };
  pinca('E', 1, .46, .2, .44, 1); pinca('D', -1, .48, .24, .38, .62);
  [[.33, .62, .12], [-.35, .62, .02], [.05, .66, -.3]].forEach(([x, y, z], i) => r.osso('vapor' + i, 'corpo', [x, y, z], bola(x, y, z, .07, .06, .07, '#ffb27a', { lados: 7, voltas: 5, brilho: .55 }), bola(x + .05, y + .04, z, .045, .045, .045, '#ffd0a0', { lados: 7, voltas: 5, brilho: .55 })));
  r.extra = avisa; const RO = { baixo: -1.2 }, BR_ = duo('braco'), DE = duo('dedo'), PE = [duo('pA'), duo('pB'), duo('pC')], VA = ['vapor0', 'vapor1', 'vapor2'];
  r.pose = (b, s) => { segue(s, 'av', s.avA, 10); RO.cima = -.6 + s.av * .15; rosto(b, s, RO); const tr = s.av * sin(s.t * 41), lado = sin(s.ph * .5) * s.mv;
    b.corpo.rotation.set(-s.ant * .16 + s.bat * .3 - s.dor * .2, s.mv * .5, lado * .09 + s.treme * .16 + tr * .02 + s.vic * onda(s, 8) * .1); b.corpo.position.set(lado * .06, b.corpo.p0.y + abs(sin(s.ph)) * .03 * s.mv - s.ant * .05 - s.dor * .06, 0);
    // a tampa sobe e desce com a respiração, bate no golpe e treme no aviso
    const ab = .4 + s.resp * .035 + s.ant * .28 - s.bat * .12 + s.volta * .15 + s.vic * (.35 + .3 * sin(s.t * 11)) - s.dor * .24 + abs(sin(s.ph)) * .07 * s.mv + s.av * .1 + tr * .06; b.tampa.rotation.set(-max(.12, ab), 0, tr * .05 + s.treme * .12); b.tampa.position.y = b.tampa.p0.y + s.salto * .16;
    for (let i = 0, l = 1, k = 1; i < 2; i++, l = -1, k = .8) { b[BR_[i]].rotation.set(-s.ant * .5 + s.bat * .75 * k + onda(s, 1.6, l) * .06 - s.vic * (.4 + .2 * sin(s.t * 9 + l)) + s.dor * .3, l * (.05 - s.dor * .5 - s.ant * .2), l * (s.ant * .2 + s.vic * .25)); const cl = max(0, sin(s.t * 2.3 + l * 1.5)) * .22 + s.ant * .55 - s.bat * .22 + s.vic * abs(sin(s.t * 9)) * .5; b[DE[i]].rotation.z = l * (cl - .05); }
    // anda de lado
    for (let i = 0; i < 3; i++) for (let j = 0, l = 1; j < 2; j++, l = -1) { const p = s.ph + (i % 2 ? PI : 0) + (l > 0 ? 0 : PI); b[PE[i][j]].rotation.set(0, 0, sin(p) * .3 * s.mv + l * max(0, cos(p)) * .28 * s.mv + l * (s.vic * .15 * sin(s.t * 9 + i) - s.dor * .1)); }
    for (let i = 0; i < 3; i++) { const f = (s.t * (.42 + s.av * .7 + s.ant) + i * .37 + s.sem) % 1, e = sin(PI * pow(f, .7)) * (.8 + s.av * .7 + s.bat * .5), o = b[VA[i]]; o.position.set(o.p0.x + sin(f * 5 + i * 2) * .05, o.p0.y + f * .42, o.p0.z); o.scale.setScalar(max(.02, e)); } };
  return r;
};
// ================================================================ CHEFES DO CAPÍTULO 2
// olhinho aceso de filhote: calota com pupila, só a frente
const olhinho = (x, y, z, r, cor) => mov(grade(7, [0, .34, .4, 1], (u, v) => { const a = u * 2 * PI, b = v * 1.35; return [sin(b) * cos(a) * r, sin(b) * sin(a) * r, cos(b) * r]; }, (u, v) => v < .36 ? ['#2a1430', 0, 1] : [cor, 1.15, .5], { vira: true }), { t: [x, y, z] });
// ---------------- NINAMBÁ: gambá-mãe que não dorme há quarenta noites, com avental de lençol e doze filhotes nas costas
DEF.ninamba0 = () => {
  const PL = '#8984ab', PL2 = '#5e5985', PL3 = '#b4b0cf', CLA = '#fff0e2', RS = '#ee8fa2', RS2 = '#c9647e', EU = '#51456e', CO = '#c69a5e', CO2 = '#8f6636', OL = '#8d7fb4', PANO = '#f4f1f8', LIS = '#8fb2dc';
  const r = Rig({ height: 3.0, passo: 6, boca: [0, 1.98, 1.15], cor: '#ffe14d', pesado: .4 });
  const corpo = [E(0, .92, -.1, .9, .86, .74, PL), E(0, 1.62, -.12, .7, .64, .58, PL, { k: .3 }), E(0, 2.0, -.32, .5, .42, .42, PL, { k: .25 })];
  const T = [], tu = (P, c, az, el, l, c1 = PL2, c2 = '#a09bc2') => tufo(P, c, [sin(az) * cos(el), sin(el), cos(az) * cos(el)], l, l * .34, c1, c2, [0, -1, -.35]);
  for (let i = 0; i < 30; i++) { const h = i / 29, az = i * 2.399, y = .35 + h * 1.75; if (abs(atan2(sin(az), cos(az))) > .75) T.push(tu(corpo, [0, y, -.12], az, .1, .3 + .08 * sin(i * 7.7))); }
  // avental: um lençol listrado, preso no pelo com dois pregadores
  const av = (u, v) => [(u - .5) * mix(.92, 1.24, v), 1.56 - v * 1.14 - .05 * abs(sin(u * PI * 3)) * v];
  r.osso('corpo', 'raiz', [0, .3, 0], molda(corpo, .145, [{ x: 0, y: 1.0, z: .62, a: .55, b: .8, c: .35, cor: '#c9c5dd', soft: .4 }]), T,
    adesivo(corpo, 15, [0, .05, .2, .35, .5, .65, .8, .92, 1], av, (u, v) => { const l = floor(u * 7.5 + .01) % 2; return [v > .93 || v < .03 ? '#d6c8e8' : u > .55 && u < .82 && v > .55 && v < .85 ? '#f0b48c' : l ? LIS : PANO, .06, .05]; }, .035),
    dois([mov([bola(0, 0, 0, .045, .15, .045, CO, { lados: 6, voltas: 5 }), bola(0, .02, .02, .06, .02, .045, CO2, { lados: 6, voltas: 4 })], { r: [-.2, 0, .15], t: [.44, 1.57, frente(corpo, .44, 1.57)[2] + .05] })]));
  const cab = [E(0, 2.2, .36, .47, .4, .41, PL), K(0, 2.08, .6, 0, 1.99, 1.08, .27, .115, CLA, { k: .16 }), par(E(.24, 2.06, .55, .2, .17, .18, PL, { k: .1 })), par(E(.2, 2.13, .725, .12, .05, .06, OL, { k: .03, r: [0, 0, -.2] }))];
  // rosto claro em coração
  const cor = { fn: (x, y, z) => { if (z < .42) return; const X = x / .33, Y = (y - 2.14) / .29, q = X * X + Y * Y - 1, h = q * q * q - X * X * Y * Y * Y; return [CLA, ss(.12, -.1, h) * (abs(y - 2.12) < .06 && abs(abs(x) - .2) < .1 ? .35 : 1)]; } };
  const bigode = [[.1, .02], [.16, -.05]].map(([a, d]) => tubo([[.09, 1.98, 1.0, .009], [.3, 2.0 + a * .3, 1.04, .008], [.48, 1.98 + d, .96, .002]], EU, { n: 4, lados: 3 }));
  r.osso('cabeca', 'corpo', [0, 2.0, .1], molda(cab, .09, [cor, { x: 0, y: 2.52, z: .74, a: .085, b: .2, c: .3, cor: PL, soft: .35 }]), bola(0, 2.02, 1.18, .085, .07, .06, RS, { lados: 10, voltas: 6, verniz: .7 }), olhos(.2, 2.27, .655, .13, { gira: .2, iris: '#5b4a9a', iris2: '#b9a4f0', pup: .44, ir: .82 }), dois(bigode), sorriso(cab, 0, 1.845, .085, -.03, .016, '#6a4468'),
    [-.5, -.2, .15, .45].map((a, i) => tu(cab, [0, 2.2, .3], a, 1.05 + .2 * (i % 2), .22)), dois([1.25, 1.6, 1.95].map((a, i) => tu(cab, [0, 2.1, .4], a, -.05 - i * .1, .26))));
  r.palpebras('cabeca', .2, 2.27, .655, .141, PL, { inclina: .22, corBaixo: OL });
  r.osso('boca', 'cabeca', [0, 1.85, .9], boca(cab, 0, 1.885, .08, .05, .018));
  r.par('orelha', 'cabeca', [.34, 2.5, .22], molda([E(.42, 2.63, .2, .2, .23, .07, EU), K(.32, 2.45, .24, .4, 2.6, .2, .11, .1, EU, { k: .08 })], .075, [{ x: .43, y: 2.63, z: .28, a: .13, b: .16, c: .06, cor: RS, soft: .4 }]));
  // braços cansados, cruzados no colo
  r.par('braco', 'corpo', [.6, 1.78, .06], molda([K(.6, 1.78, .06, .92, 1.28, .32, .24, .2, PL), K(.92, 1.28, .32, .52, 1.08, .8, .19, .135, PL, { k: .1 })], .125), molda([E(.42, 1.06, .87, .135, .105, .1, RS)], .085), [-1, 0, 1].map(i => tubo([[.36, 1.06 + i * .06, .92, .045], [.24, 1.06 + i * .075, .97, .042], [.17, 1.04 + i * .07, .96, .012]], RS, { n: 4, lados: 5, verniz: .2 })),
    [0, 1, 2].map(i => tufo([K(.6, 1.78, .06, .92, 1.28, .32, .24, .2, PL)], [.7 + i * .08, 1.62 - i * .16, .13 + i * .06], [1, .15, -.2 + i * .2], .24, .07, PL2, PL3, [.2, -.8, -.1])));
  // sentada, de solas para a frente
  r.par('perna', 'corpo', [.5, .36, .2], molda([K(.5, .38, .15, .66, .24, .66, .3, .2, PL), E(.68, .27, .84, .17, .24, .1, RS, { k: .06 })], .12, [{ x: .68, y: .24, z: .93, a: .09, b: .1, c: .05, cor: '#ffc0c8', soft: .4 }]), [-1.5, -.5, .5, 1.5].map(i => bola(.68 + i * .078, .5 - abs(i) * .03, .87, .048, .062, .05, RS, { lados: 6, voltas: 4 })));
  // cauda nua que sobe e se enrola num pedaço de corda do varal
  const X = -1.52, Z = -.18, esp = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 2.6 * 2 * PI - .6; return [X + cos(a) * .125, 1.0 + i / 14 * .95, Z - sin(a) * .125, .085 - i * .0042]; });
  r.osso('cauda', 'raiz', [-.45, .35, -.6], tubo([[-.35, .42, -.6, .2], [-.8, .2, -.75, .17], [-1.25, .3, -.6, .135], [-1.42, .7, -.35, .105], ...esp], f => [mc(RS, RS2, .5 + .5 * sin(f * 90)), 0, .25], { n: 44, lados: 6 }),
    // corda com laço em cima e ponta desfiada embaixo
    tubo([[X - .05, .55, Z + .06, .045], [X + .03, .85, Z, .05], [X, 1.4, Z, .05], [X - .02, 2.02, Z, .05], [X + .04, 2.2, Z, .05], [X + .2, 2.42, Z, .048], [X + .08, 2.66, Z, .046], [X - .14, 2.5, Z, .046], [X - .02, 2.16, Z + .07, .045]], f => [mc(CO, CO2, .5 + .5 * sin(f * 110)), 0, 0], { n: 40, lados: 5 }), bola(X, 2.1, Z + .02, .1, .085, .1, CO, { lados: 7, voltas: 5 }), bola(X - .02, .68, Z + .03, .085, .07, .085, CO, { lados: 7, voltas: 5 }), [-1, 0, 1].map(i => pena(.24, .04, CO2, CO, { r: [PI, 0, i * .4], t: [X - .04, .62, Z + .05] })));
  // filhotes: na ordem em que acordam, primeiro os que o jogador vê melhor. [altura, volta, elevação]
  const LUG = [[0, 0, 0], [1.95, 1.25, .6], [1.95, -1.25, .6], [1.55, 1.5, .25], [1.55, -1.5, .25], [2.0, 2.3, .8], [2.0, -2.3, .8], [1.0, 1.75, .15], [1.1, -1.75, .1], [1.75, PI, .3], [1.25, 2.6, .1], [1.2, -2.6, .1]];
  const TONS = ['#aeaacb', '#79749f', '#9b88b4'], fil = TONS.map(c => {
    const cara = mov(grade(9, 6, (u, v) => [-sin(v * PI) * cos(u * 2 * PI), cos(v * PI), sin(v * PI) * sin(u * 2 * PI)], (u, v) => { const x = -sin(v * PI) * cos(u * 2 * PI), z = sin(v * PI) * sin(u * 2 * PI); return [mc(c, CLA, ss(.25, .6, z - abs(x) * .25)), 0, 0]; }, { vira: true }), { t: [0, .19, .065], s: [.17, .145, .15] });
    return [bola(0, .01, 0, .165, .19, .145, c, { lados: 7, voltas: 5 }), cara, bola(0, .155, .2, .085, .066, .085, CLA, { lados: 6, voltas: 4 }), bola(0, .15, .285, .032, .028, .026, RS, { lados: 5, voltas: 4 }), dois([mov(grade(6, 2, (u, v) => [cos(u * 2 * PI) * v * .07, sin(u * 2 * PI) * v * .078, .02 * (1 - v)], (u, v) => [v < .6 ? RS : EU, 0, 0], { dupla: .02 }), { r: [0, .3, 0], t: [.125, .325, .05] }),
      tubo([[.03, .2, .215, .006], [.066, .178, .218, .013], [.105, .195, .195, .006]], '#5a4a72', { n: 3, lados: 3 }), bola(.12, .02, .13, .04, .035, .035, RS, { lados: 5, voltas: 3 })])]; });
  const F = [], O = [];
  LUG.forEach(([y, az, el], i) => { const cb = !i, P = cb ? cab : corpo, d = nrm([sin(az) * cos(el), sin(el), cos(az) * cos(el)]), c = [0, y, -.12], p = cb ? [0, 2.6, .24] : toca(P, [c[0] + d[0] * 3, c[1] + d[1] * 3, c[2] + d[2] * 3], [-d[0], -d[1], -d[2]]);
    const t = cb ? [0, 2.68, .26] : p.map((v, k) => v + d[k] * .1), m = { r: [-.05, az * .62, -d[0] * .3], t, s: 1.2 + .1 * sin(i * 5) }, n = 'f' + i; F.push(n); O.push('o' + i);
    r.osso(n, cb ? 'cabeca' : 'corpo', t, mov(fil[i % 3], m)); r.osso('o' + i, n, t, mov([olhinho(.068, .2, .196, .05, '#ffe04a'), olhinho(-.068, .2, .196, .05, '#ffe04a')], m)); });
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'orelhaE', 'orelhaD', 'f0', 'o0'], [0, 2.0, .2], 1.15);
  r.extra = (u, s) => { s.fil = 0; s.lz = new Float32Array(12); avisa(u, s); u.filhotes = n => { s.fil = lim(round(n), 0, 12); }; };
  const RO = {}, BR = duo('braco'), PN = duo('perna'), OR = duo('orelha');
  r.pose = (b, s) => { segue(s, 'av', s.avA, 6); const c = (s.t * .11 + s.sem) % 1, boc = ss(.8, .86, c) * (1 - ss(.94, 1, c)) * (1 - s.mv) * (s.st === 'idle' ? 1 : 0), len = s.t * .9 + s.sem * 6; // um bocejo de vez em quando
    RO.cima = -.5 - s.bat * .2 + boc * .5 - s.av * .2; RO.baixo = -1.05 + boc * .5; RO.boca = boc; rosto(b, s, RO);
    b.corpo.rotation.set(sin(len) * .015 - s.ant * .16 + s.bat * .24 - s.dor * .14 + s.av * .08, sin(s.ph) * .06 * s.mv, sin(len * .5) * .02 + sin(s.ph) * .06 * s.mv + s.treme * .08 + s.vic * onda(s, 2.2) * .05);
    b.cabeca.rotation.set(.06 + sin(len + .6) * .03 - boc * .28 - s.ant * .15 + s.bat * .2 + s.dor * .25 + s.av * .12 + s.vic * .1, onda(s, .45) * .1 * (1 - boc), onda(s, .6, 1) * .05 + s.vic * onda(s, 2.2, .6) * .08);
    for (let i = 0, l = 1; i < 2; i++, l = -1) { b[BR[i]].rotation.set(sin(len) * .02 - s.ant * .7 - s.bat * .35 - s.dor * .25 - s.vic * .12, l * (s.ant * .6 - s.bat * .3 + s.av * .25), l * (s.ant * .5 + s.av * .3 - s.vic * .05 + sin(len) * .015)); b[PN[i]].rotation.set(max(0, sin(s.ph + i * PI)) * -.35 * s.mv - s.bat * .15, 0, l * (.02 * sin(s.t * 1.3 + i * 2) + s.dor * .1)); b[OR[i]].rotation.set(-s.dor * .4 - boc * .2, 0, l * (-.05 - s.dor * .4 - boc * .15 + (s.pisca > .6 ? .06 : 0) + onda(s, .8, l) * .04)); }
    b.cauda.rotation.set(onda(s, .7) * .03 - s.ant * .25 + s.bat * .3, onda(s, .5) * .05 + s.ant * -.45 + s.bat * .95, onda(s, .6, 1) * .03 - s.ant * .15 + s.bat * .1);
    for (let i = 0; i < 12; i++) { const a = s.lz[i] += ((i < s.fil ? 1 : 0) - s.lz[i]) * min(1, s.dt * 5), f = b[F[i]], o = b[O[i]], q = sin(s.t * (1.1 + a * 1.4) + i * 1.9), pc = sin(s.t * 1.3 + i * 2.4) > .97 ? .12 : 1;
      f.rotation.set((1 - a) * .28 + q * .035 - s.dor * .2, a * sin(s.t * .8 + i * 2.7) * .3, q * (.03 + .05 * a) + s.treme * .3); f.position.y = f.p0.y + a * .035 + (s.vic + s.bat) * a * abs(sin(s.t * 6 + i)) * .06;
      o.visible = a > .06; o.scale.setScalar(.985 + .03 * a); o.scale.y = o.visible ? mix(.965, 1, a) * 1 : 1; o.position.z = -.03 * (1 - a * pc); } };
  return r;
};
// ================================================================ TAMANDURNA CRESCIDA
const AMEIXA = '#744a8a', AMEIXA2 = '#4c3164', INDIGO = '#444ab0', INDIGO2 = '#2a2e74', VIOLETA = '#9a5cc8', NATA = '#f1dfc0', SOPA = '#ffcf6b';
const ceuC = k => k < .55 ? mc(INDIGO2, INDIGO, k / .55) : mc(INDIGO, VIOLETA, (k - .55) / .45); // o céu em degradê da cauda
const TINTA_NATA = z0 => ({ fn: (x, y, z) => [NATA, ss(z0, z0 + .2, z) * .85] });
// ---------------- NOITANDEIRA: de quatro, pernas altas, passo de desfile e a cauda erguida como bandeira
DEF.tamandua1 = () => {
  const r = Rig({ height: 1.75, passo: 8, boca: [0, 1.1, 1.45], cor: SOPA });
  const corpo = [E(0, .98, -.18, .29, .28, .46, AMEIXA), E(0, 1.03, .24, .265, .3, .27, AMEIXA, { k: .2 }), K(0, 1.12, .34, 0, 1.4, .58, .2, .145, AMEIXA, { k: .16 })];
  const faixa = (y, z) => (z + .02) * .82 - (y - 1) * .55; // duas faixas de guarda
  r.osso('corpo', 'raiz', [0, .95, -.05], molda(corpo, .064, [{ fn: (x, y, z) => [NATA, z < .42 ? ss(.075, .035, abs(faixa(y, z) - .1)) + ss(.075, .035, abs(faixa(y, z) + .13)) : 0] }, { x: 0, y: .74, z: 0, a: .2, b: .08, c: .5, cor: '#8d6796', soft: .5 }]),
    // crina curta e lisa
    [0, 1, 2, 3, 4, 5].map(i => pena(.24, .075, INDIGO, i % 2 ? VIOLETA : '#6a6ed8', { r: [-1.75 - i * .06, 0, 0], t: [0, 1.545 - i * .07, .5 - i * .062] })));
  const cab = [E(0, 1.47, .66, .185, .17, .185, AMEIXA), linha([[0, 1.45, .78, .12], [0, 1.4, .98, .092], [0, 1.3, 1.19, .07], [0, 1.17, 1.34, .055]], AMEIXA, { k: .07 }), par(E(.145, 1.62, .6, .055, .06, .035, AMEIXA2, { k: .025 })), par(E(.09, 1.43, .77, .08, .07, .08, AMEIXA, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, 1.4, .56], molda(cab, .052, [TINTA_NATA(.86), { x: .145, y: 1.62, z: .635, a: .032, b: .036, c: .03, cor: '#d89ab0', par: 1, soft: .4 }]), bola(0, 1.155, 1.39, .046, .04, .036, '#1d1226', { verniz: 1, lados: 8, voltas: 6 }),
    olhos(.114, 1.51, .76, .08, { sy: 1.1, gira: .45, iris: '#a8641c', iris2: SOPA, pup: .48, ir: .9 }), [-1, 0, 1].map(i => pena(.19, .04, INDIGO, VIOLETA, { r: [-.95, 0, i * -.3], t: [i * .035, 1.61, .62] })));
  r.palpebras('cabeca', .114, 1.51, .76, .088, AMEIXA2, { sy: 1.1, inclina: -.2 });
  r.osso('boca', 'cabeca', [0, 1.12, 1.33], tubo([[0, 1.14, 1.33, .014], [0, 1.06, 1.42, .015], [0, 1.02, 1.56, .014], [0, 1.07, 1.7, .012], [0, 1.15, 1.74, .006]], SOPA, { n: 8, lados: 5, verniz: .7, brilho: .45 }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca'], [0, 1.4, .56], 1.14);
  // pernas em dois tempos: a de cima leva, a de baixo dobra
  r.par('fr', 'corpo', [.16, .98, .28], molda([K(.15, .98, .28, .18, .55, .33, .12, .08, AMEIXA)], .062)).par('fr2', ['frE', 'frD'], [.18, .55, .33], molda([K(.18, .55, .33, .19, .12, .28, .076, .072, NATA), E(.19, .07, .33, .085, .065, .115, NATA)], .056, [{ fn: (x, y) => [AMEIXA, ss(.4, .5, y)] }]), garras(.19, .06, .36, .06, .05, 3, NATA));
  r.par('tr', 'corpo', [.17, .95, -.42], molda([K(.16, .95, -.42, .2, .55, -.36, .17, .09, AMEIXA)], .066)).par('tr2', ['trE', 'trD'], [.2, .55, -.36], molda([K(.2, .55, -.36, .2, .12, -.46, .08, .07, AMEIXA2), E(.2, .065, -.41, .085, .062, .12, AMEIXA2)], .056, [{ fn: (x, y, z) => [NATA, ss(.16, .08, y) * .8] }]), garras(.2, .06, -.38, .06, .045, 3, NATA));
  // cauda-bandeira em duas partes, com pregas e pontos de luz
  const eixo = v => [1.08 + 1.18 * ss(-.12, 1.1, v) - .06, -.58 - .5 * sin(v * 2.2) + .16 * v * v], larg = v => .07 + .66 * ss(.02, .62, v);
  const pano = v0 => (u, w) => { const v = v0 ? mix(.44, 1, w) : mix(0, .58, w), q = u * 2 - 1, [y, z] = eixo(v), L = larg(v), pg = cos(q * PI * 4.5) * .055 * ss(.15, .6, v), k = v0 ? ss(.6, 1, w) : 0; return [q * L, y + (.1 * (1 - q * q) + .035 * cos(q * PI * 4.5)) * k - q * q * .1 * v, z + pg - q * q * .12 * ss(.3, 1, v) - (v0 ? 0 : .035 * ss(.3, .58, v))]; };
  const tinta = v0 => (u, w) => { const v = v0 ? mix(.44, 1, w) : mix(0, .58, w), q = u * 2 - 1; return [mc(ceuC(v), '#c9a8ff', (.5 + .5 * cos(q * PI * 4.5)) * .22 * v), .1 * v, .1]; };
  const luz = (v0, l) => l.map(([u, w, t]) => { const p = pano(v0)(u, w); return bola(p[0], p[1], p[2] + .035, t, t, t * .6, w > .5 ? '#ffe9a8' : SOPA, { lados: 7, voltas: 5, brilho: 1.3 }); });
  r.osso('cauda', 'corpo', [0, 1.06, -.56], tubo([[0, 1.0, -.4, .16], [0, 1.08, -.64, .125], [0, 1.3, -.86, .09], [0, 1.6, -1.02, .05]], f => [mc(AMEIXA2, INDIGO2, f), 0, 0], { n: 8, lados: 8 }), grade(20, 4, pano(0), tinta(0), { dupla: .03 }), luz(0, [[.24, .86, .03], [.74, .7, .036]]));
  r.osso('cauda2', 'cauda', [0, eixo(.5)[0], eixo(.5)[1]], grade(20, 5, pano(.5), tinta(.5), { dupla: .03 }), luz(.5, [[.12, .4, .04], [.33, .66, .046], [.52, .3, .036], [.68, .74, .05], [.89, .5, .04]]));
  const RO = {}, FR = duo('fr'), FR2 = duo('fr2'), TR = duo('tr'), TR2 = duo('tr2');
  r.pose = (b, s) => { RO.cima = -.7; RO.boca = s.bat * .9; rosto(b, s, RO); const nota = ss(.55, .95, sin(s.t * .7 + s.sem * 6)) * (1 - s.mv);
    b.corpo.rotation.set(-s.ant * .1 + s.bat * .12 - s.vic * s.salto * .22 + s.dor * .1, 0, s.treme * .14 + sin(s.ph) * .035 * s.mv); b.corpo.position.y = b.corpo.p0.y + abs(sin(s.ph)) * .035 * s.mv - s.ant * .08 - s.dor * .06;
    b.cabeca.rotation.set(-.05 - nota * .1 + s.resp * .02 - s.ant * .22 + s.bat * .2 + s.dor * .45 - s.vic * .18, onda(s, .5) * .16 * (1 - s.mv) + nota * .25, onda(s, .8, 2) * .04);
    for (let i = 0; i < 2; i++) { const p = s.ph + i * PI, up = max(0, cos(p)) * s.mv, q = p + PI * .5, ut = max(0, cos(q)) * s.mv; // desfile: joelho alto na frente
      b[FR[i]].rotation.set(-sin(p) * .4 * s.mv - up * .45 - s.vic * s.salto * .7 - s.bat * .25 * (1 - i) + s.ant * .12, 0, 0); b[FR2[i]].rotation.x = up * 1.0 + s.vic * s.salto * 1.2 + s.bat * .3 * (1 - i) - s.ant * .1;
      b[TR[i]].rotation.set(-sin(q) * .38 * s.mv - ut * .2 + s.vic * s.salto * .3 - s.ant * .15, 0, 0); b[TR2[i]].rotation.x = ut * .7 + s.ant * .25; }
    // a bandeira ondula; no golpe vem por cima como cortina, na dor ela se esconde atrás
    const cai = s.bat * 1.0 + s.dor * .7; b.cauda.rotation.set(onda(s, 1.1) * .05 - s.ant * .35 + cai * 1.0 - s.mv * .12, onda(s, .8) * .09 + sin(s.ph) * .08 * s.mv, onda(s, .9, 1) * .06 + s.vic * onda(s, 6) * .12);
    b.cauda2.rotation.set(onda(s, 1.1, -.9) * .08 - s.ant * .3 + cai * .5 - s.mv * .1, onda(s, .8, -.9) * .1, onda(s, .9, .1) * .07 + s.vic * onda(s, 6, -.8) * .12); };
  return r;
};
// ---------------- ABRASSOMBRA: de pé outra vez, braços imensos com franjas de noite, a cauda de manto e uma janela acesa no peito
DEF.tamandua2 = () => {
  const r = Rig({ height: 2.45, passo: 6.5, boca: [0, 1.7, .8], cor: SOPA, pesado: .6 });
  const corpo = [E(0, .92, 0, .43, .48, .36, AMEIXA), E(0, 1.45, .0, .37, .36, .29, AMEIXA, { k: .26 }), par(E(.3, 1.66, -.02, .15, .13, .15, AMEIXA, { k: .1 }))];
  const jz = frente(corpo.flat(3), 0, 1.36)[2], J = [0, 1.36, jz - .035];
  r.osso('corpo', 'raiz', [0, .5, 0], molda(corpo, .085, [{ x: 0, y: .82, z: .34, a: .3, b: .36, c: .2, cor: '#8a6394', soft: .4 }, { fn: (x, y, z) => z > 0 && [NATA, ss(.07, .05, abs(hypot(x, y - 1.36) - .275)) * .9] }]),
    // janela acesa: vidro quente, moldura e cruzeta
    bola(J[0], J[1], J[2], .165, .165, .06, '#ffc257', { lados: 14, voltas: 8, brilho: .95, base: '#ff9a30' }), tubo(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * PI; return [sin(a) * .17, 1.36 + cos(a) * .17, jz + .012, .024]; }), '#5e3468', { n: 18, lados: 5, verniz: .4 }),
    tubo([[-.16, 1.36, jz + .032, .013], [.16, 1.36, jz + .032, .013]], '#5e3468', { n: 1, lados: 4 }), tubo([[0, 1.2, jz + .032, .013], [0, 1.52, jz + .032, .013]], '#5e3468', { n: 1, lados: 4 }));
  const cab = [E(0, 2.02, .1, .24, .215, .22, AMEIXA), linha([[0, 1.99, .24, .145], [0, 1.94, .44, .108], [0, 1.86, .62, .08], [0, 1.75, .75, .062]], AMEIXA, { k: .08 }), par(E(.185, 2.2, .04, .068, .07, .042, AMEIXA2, { k: .03 })), par(E(.115, 1.97, .24, .1, .085, .09, AMEIXA, { k: .05 })), K(0, 1.7, 0, 0, 1.9, .06, .2, .17, AMEIXA, { k: .08 })];
  r.osso('cabeca', 'corpo', [0, 1.86, .04], molda(cab, .064, [TINTA_NATA(.32), { x: .185, y: 2.2, z: .085, a: .04, b: .042, c: .035, cor: '#d89ab0', par: 1, soft: .4 }]), bola(0, 1.735, .805, .054, .045, .042, '#1d1226', { verniz: 1, lados: 8, voltas: 6 }),
    olhos(.142, 2.06, .222, .086, { sy: 1.05, gira: .42, iris: '#a8641c', iris2: '#ffdc8a', pup: .5, ir: .92 }), [-2, -1, 0, 1, 2].map(i => pena(.3 - abs(i) * .05, .052, INDIGO, VIOLETA, { r: [-.85, 0, i * -.27], t: [i * .045, 2.19 - abs(i) * .015, .07] })));
  r.palpebras('cabeca', .142, 2.06, .222, .095, AMEIXA2, { sy: 1.05, inclina: .1 });
  r.osso('boca', 'cabeca', [0, 1.7, .74], tubo([[0, 1.71, .74, .016], [0, 1.62, .84, .018], [0, 1.58, 1.02, .016], [0, 1.65, 1.18, .013], [0, 1.74, 1.21, .006]], SOPA, { n: 8, lados: 5, verniz: .7, brilho: .45 }));
  // braços: ameixa no alto, creme do cotovelo em diante, garras compridas e rombudas
  r.par('braco', 'corpo', [.34, 1.68, 0], molda([K(.34, 1.68, 0, .93, 1.6, .0, .16, .125, AMEIXA), K(.93, 1.6, .0, 1.47, 1.68, .2, .13, .145, NATA, { k: .08 }), E(1.52, 1.69, .22, .15, .13, .12, NATA)], .086, [{ fn: x => [AMEIXA, ss(1.02, .9, abs(x))] }]), [-1, 0, 1].map(i => tubo([[1.58, 1.7 + i * .075, .26, .046], [1.69, 1.73 + i * .1, .34, .044], [1.75, 1.74 + i * .11, .41, .02]], NATA, { n: 4, lados: 6, verniz: .6 })));
  // franjas de noite: três panos por braço, sempre a prumo e rentes ao chão
  const XF = [.6, .95, 1.29], YF = [1.6, 1.55, 1.6], CF = 1.52;
  XF.forEach((x, k) => r.par('fj' + k, ['bracoE', 'bracoD'], [x, YF[k], .02 + k * .05], grade(8, 5, (u, v) => { const q = u * 2 - 1, w = .2 + .03 * v; return [x + q * w, YF[k] - v * CF * (1 - .045 * (1 + cos(q * PI * 3 + k))), .02 + k * .05 + cos(q * PI * 3 + k * 1.7) * .035 * (.3 + v) - .02 * v]; }, (u, v) => [mc(ceuC(.95 - v * .8), '#c9a8ff', (.5 + .5 * cos((u * 2 - 1) * PI * 3 + k * 1.7)) * .16), .1 * (1 - v), .1], { dupla: .03 }), [[.3, .3 + k * .12], [.72, .62 - k * .1]].map(([u, v], i) => bola(x + (u * 2 - 1) * .2, YF[k] - v * CF, .065 + k * .05, .022, .022, .014, i ? SOPA : '#ffe9a8', { lados: 6, voltas: 4, brilho: 1.3 }))));
  r.par('perna', 'raiz', [.2, .55, 0], molda([K(.19, .55, 0, .23, .16, .04, .2, .14, AMEIXA2), E(.24, .085, .12, .15, .085, .2, AMEIXA2)], .085, [{ fn: (x, y, z) => [NATA, ss(.18, .26, z) * .7] }]), garras(.24, .07, .19, .1, .07, 3, NATA));
  // a cauda dá a volta nos ombros: gola fofa e manto até o chão
  const man = (u, v) => { const a = PI + (u * 2 - 1) * mix(2.05, 2.25, v), R = mix(.36, .74, pow(v, .8)), pg = 1 + .07 * cos(u * PI * 14) * ss(.05, .5, v); return [sin(a) * R * pg * 1.05, 1.74 - v * 1.62 + .03 * cos(u * PI * 14) * v, cos(a) * R * pg * .86 - .05 - .12 * v * v]; };
  r.osso('manto', 'corpo', [0, 1.72, -.05], grade(30, 6, man, (u, v) => [mc(ceuC(1 - v * .92), '#c9a8ff', (.5 + .5 * cos(u * PI * 14)) * .18), .08 * (1 - v), .1], { dupla: .035 }),
    tubo(Array.from({ length: 11 }, (_, i) => { const a = PI + (i / 10 * 2 - 1) * 2.45; return [sin(a) * .37, 1.76 - .05 * cos(a) - (i % 10 ? 0 : .1), cos(a) * .3 - .01, i % 10 ? .115 + .02 * (i % 2) : .05]; }), f => [mc(INDIGO, VIOLETA, .5 + .5 * sin(f * 30)), .06, 0], { n: 22, lados: 7 }),
    [[.14, .55], [.27, .3], [.38, .72], [.5, .42], [.62, .78], [.74, .32], [.87, .6]].map(([u, v], i) => { const p = man(u, v), n = nrm([p[0], 0, p[2]]); return bola(p[0] + n[0] * .03, p[1], p[2] + n[2] * .03, .038, .038, .038, i % 2 ? SOPA : '#ffe9a8', { lados: 7, voltas: 5, brilho: 1.3 }); }));
  r.halo('corpo', [0, 1.36, jz + .14], '#ffb860', 1.0, .3);
  const RO = {}, BR = duo('braco'), FJ = XF.map((_, k) => duo('fj' + k)), PN = [['pernaE', 0], ['pernaD', 1]];
  r.pose = (b, s) => { RO.cima = -.62; RO.baixo = -1.1; RO.boca = s.bat * .85; rosto(b, s, RO); const abre = .5 + .5 * sin(s.t * .55 + s.sem * 6), nota = ss(.85, 1, abre) * (1 - s.mv);
    b.corpo.rotation.set(s.bat * .16 - s.ant * .14 + s.dor * .16 + s.mv * .04, sin(s.ph) * .06 * s.mv, sin(s.ph) * .04 * s.mv + s.treme * .1);
    b.cabeca.rotation.set(.04 + s.resp * .02 - s.ant * .15 + s.bat * .1 + s.dor * .3 + nota * .08 - s.vic * .1, onda(s, .45) * .12 * (1 - s.mv) + nota * .2, onda(s, .7, 2) * .04);
    // ergue: ângulo do braço; fecha: abraço para a frente
    const ergue = -.42 + abre * .26 * (1 - s.mv) + s.ant * .72 - s.bat * .05 + s.vic * .25 - s.dor * .2, fecha = -.12 + s.ant * -.3 + s.bat * 1.05 + s.vic * (1.15 + onda(s, 3) * .08) + s.dor * 1.0;
    for (let i = 0, l = 1; i < 2; i++, l = -1) { const o = b[BR[i]], bal = sin(s.ph + i * PI) * .16 * s.mv; o.rotation.set(0, l * -(fecha + bal), l * (ergue + onda(s, .55 * 1.6, l) * .02));
      for (let k = 0; k < 3; k++) { const f = b[FJ[k][i]], y = YF[k] + sin(ergue) * (XF[k] - .34); f.rotation.set(onda(s, 1.3, k * .8) * .05 + s.mv * .1 - s.bat * .2, 0, l * -ergue + onda(s, 1.1, k + i) * .03); f.scale.y = max(.3, min(1.2, (y - .06) / CF)); } }
    patas(b, s, PN, .4, .07); b.manto.rotation.set(onda(s, .9) * .02 + s.mv * .08 + s.bat * .1 - s.salto * .1, onda(s, .6) * .03, onda(s, .8, 1) * .02); b.manto.scale.y = 1 + s.salto * .02; };
  return r;
};
// ================================================================ REMANSO E BOCA DA SUBIDA
// ---------------- LESMALUME: lesma larga cujas costas são uma tela úmida que repete, borrada, a última cena que ela viu
DEF.lesmalume0 = () => {
  const AG = '#6fcdbd', AG2 = '#2f8f92', LE = '#d6f7e6', MOL = '#1f5f6c', RSA = '#f0a0b0';
  const r = Rig({ height: .72, passo: 5, boca: [0, .27, .82], cor: '#8ff0dc', saltita: 1 });
  const corpo = [E(0, .15, -.06, .36, .14, .62, AG), E(0, .29, -.27, .325, .245, .36, AG, { k: .16 }), K(0, .2, .2, 0, .27, .5, .19, .165, AG, { k: .14 })];
  r.osso('corpo', 'raiz', [0, .1, -.05], molda(corpo, .066, [{ fn: (x, y, z) => [LE, ss(.17, .07, y) * .8] }, { fn: (x, y, z) => { const q = sin(x * 21 + z * 6) * sin(z * 19 - x * 4); return [AG2, ss(.45, .8, q) * ss(.12, .25, y) * .55]; } }]));
  // tela: a cena é pintada nos vértices, com brilho próprio e o escuro da moldura
  const eixo = [0, .62, -.785], ray = [0, -.785, -.62], cen = [0, .45, -.15], LX = .235, LY = .225, C = corpo.flat(3);
  const tela = sobra => (u, v) => { let a = u * 2 - 1, b = v * 2 - 1; const q = sqrt(1 - a * a * b * b * .3); a *= q; b *= q; const p = toca(C, [cen[0] + a * LX - ray[0], cen[1] + eixo[1] * b * LY - ray[1], cen[2] + eixo[2] * b * LY - ray[2]], ray); p[1] += sobra * .785; p[2] += sobra * .62; return p; };
  const bor = (x, l) => ss(l, -l, x), el = (x, y, a, b) => sqrt((x / a) ** 2 + (y / b) ** 2) - 1;
  const cena = f => [grade(15, 14, tela(.014), (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, m = max(abs(x), abs(y)), k = f(x, y); return [mc(mc(k, '#ffffff', .05 * sin(v * 50)), MOL, ss(.86, 1, m)), .62 * ss(1, .8, m), .8]; })];
  const fundo = (y, c1, c2, c3) => y > -.35 ? mc(c2, c1, ss(-.3, .8, y)) : c3;
  // cena 1: alguém acenando no alto do morro, com a lua atrás (pode ser você). cena 2: a casa de janela acesa e a árvore
  const cA = cena((x, y) => { let c = fundo(y, '#3f6f9c', '#ffd79a', '#5a4a6e'); c = mc(c, '#fff3c8', bor(el(x + .38, y - .4, .3, .3), .35)); c = mc(c, '#5a4a6e', bor(y + .42 - .16 * cos(x * 2), .12)); const gente = min(el(x - .2, y - .42, .19, .2), el(x - .2, y + .12, .27, .42), el((x - .5) * .9 + (y - .25) * -.4, (y - .25) * .9 + (x - .5) * .4, .11, .36)); return mc(c, '#3a2a54', bor(gente, .22)); });
  const cB = cena((x, y) => { let c = fundo(y, '#7a5aa0', '#ffb98a', '#3f6a5a'); const casa = max(abs(x + .25) - .36, abs(y + .2) - .32), telha = max(abs(x + .25) * .75 + (y - .12) - .34, .1 - y); c = mc(c, '#4a3a62', bor(min(casa, telha), .07)); c = mc(c, '#ffe28a', bor(max(abs(x + .25) - .11, abs(y + .16) - .13), .05)); c = mc(c, '#5a3a50', bor(max(abs(x - .55) - .05, abs(y + .25) - .3), .06)); return mc(c, '#4f8f70', bor(el(x - .55, y - .2, .28, .3), .25)); });
  r.osso('cenaA', 'corpo', cen, cA).osso('cenaB', 'corpo', cen, cB);
  { const t = tela(.012), an = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 2 * PI, x = cos(a), y = sin(a), m = max(abs(x), abs(y)); const p = t((x / m * .99 + 1) / 2, (y / m * .99 + 1) / 2); an.push([...p, .024]); } r.B.corpo.gs.push(tubo(an, f => [mc(AG2, MOL, .5 + .5 * sin(f * 60)), 0, .7], { n: 30, lados: 4 })); }
  const cab = [E(0, .3, .56, .185, .165, .16, AG), par(E(.09, .25, .62, .1, .085, .09, AG, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, .22, .34], molda(cab, .046, [{ x: 0, y: .17, z: .62, a: .16, b: .09, c: .2, cor: LE, soft: .5 }, { x: .135, y: .255, z: .69, a: .04, b: .028, c: .05, cor: RSA, par: 1, soft: .6, peso: .8 }]), olhos(.082, .335, .655, .06, { gira: .22, iris: '#1c7a80', iris2: '#9af0d8', pup: .5, ir: .92 }), sorriso(cab, 0, .235, .034, -.012, .009, '#1f4a58'));
  r.palpebras('cabeca', .082, .335, .655, .067, AG2, { inclina: .16, corBaixo: AG });
  r.osso('boca', 'cabeca', [0, .23, .7], boca(cab, 0, .23, .034, .028, .01));
  r.par('antena', 'cabeca', [.07, .44, .54], tubo([[.07, .42, .54, .032], [.1, .54, .56, .024], [.16, .63, .6, .02]], f => [mc(AG, AG2, f * .5), 0, .3], { n: 5, lados: 6 }), bola(.165, .655, .605, .052, .052, .052, '#e9fbf2', { base: '#a9d8d0', lados: 9, voltas: 7, verniz: .5 }));
  // saia: seis babados em volta, cada um levanta no seu tempo e a onda anda
  const SA = []; for (let k = 0; k < 6; k++) { const a0 = (k - .5) / 6 * 2 * PI - .05, a1 = (k + .5) / 6 * 2 * PI + .05, am = (a0 + a1) / 2, P = (a, v) => { const R = mix(.86, 1.2 + .035 * cos(a * 18), v); return [sin(a) * .36 * R, mix(.115, .012, pow(v, .7)) + .012 * cos(a * 18) * v, -.06 + cos(a) * .62 * R]; }; SA.push('saia' + k);
    r.osso('saia' + k, 'corpo', P(am, 0), grade(9, 3, (u, v) => P(mix(a0, a1, u), v), (u, v) => [mc(AG2, LE, ss(.2, 1, v)), .06 * v, .3], { vira: true })); }
  // cena(k): 0 mostra quem acena, 1 mostra a casa; sem pedido, ela troca sozinha
  r.extra = (u, s) => { s.cn = -1; avisa(u, s); u.cena = k => { s.cn = k; }; };
  const RO = {}, AN = duo('antena');
  r.pose = (b, s) => { segue(s, 'av', s.avA, 8); RO.cima = -.55 - s.av * .3; RO.baixo = -1.15; rosto(b, s, RO); const ond = sin(s.ph) * s.mv;
    b.corpo.scale.set(1 - ond * .035 + s.ant * .08, 1 - ond * .03 - s.ant * .05, 1 + ond * .07 - s.ant * .14 + s.bat * .14); b.corpo.rotation.set(-s.bat * .1 + s.vic * s.salto * -.12, onda(s, .7) * .05 * (1 - s.mv) + sin(s.ph * .5) * .06 * s.mv, s.treme * .16 + s.vic * onda(s, 5) * .08);
    b.cabeca.rotation.set(s.resp * .05 - s.ant * .35 - s.av * .15 + s.bat * .28 + s.dor * .45 - s.vic * .25, onda(s, .8) * .2 * (1 - s.av), onda(s, .6, 1) * .08); b.cabeca.position.z = b.cabeca.p0.z - s.dor * .07 + s.bat * .05;
    for (let i = 0, l = 1; i < 2; i++, l = -1) { const o = b[AN[i]], e = 1 - s.dor * .55; o.rotation.set(onda(s, 1.3, l) * .14 - s.bat * .5 + s.av * .15, 0, l * (onda(s, 1.0, l * 2) * .1 + s.av * -.2 - s.vic * onda(s, 7, l) * .25)); o.scale.set(1, e, 1); }
    for (let k = 0; k < 6; k++) { const f = s.t * (1.8 + s.mv * 4 + s.vic * 4) - (k < 4 ? k : 6 - k) * 1.05, o = b[SA[k]]; o.position.y = o.p0.y + max(0, sin(f)) * .016; o.scale.set(1 + sin(f) * .035, 1 + sin(f) * .3, 1 + cos(f) * .02); }
    // no aviso a tela pisca de uma cena para a outra
    const q = s.av > .3 || s.bat > .2 ? floor(s.t * 9) % 2 : s.cn >= 0 ? s.cn : floor(s.t / 5.5 + s.sem * 2) % 2; b.cenaA.visible = q < .5; b.cenaB.visible = q >= .5; };
  return r;
};
// ---------------- TRACOLHA: quelônio velho e gentil, entalado de frente no arco. A maçaneta é da porta que ele prometeu segurar
DEF.tracolha0 = () => {
  const PE = '#7f9c6a', PE2 = '#4f6e4c', PC = '#c6cf9c', CS = '#6f8a45', CS2 = '#3d5a35', SU = '#22382c', LI = '#8fb84a', LI2 = '#4f7a32', PL = '#d3c088', PL2 = '#98834e', CRA = '#d9d2c4', LAT = '#d9a441';
  const r = Rig({ height: 4.0, passo: 4, boca: [0, 1.55, 2.45], cor: '#9fd8e8', pesado: .1 });
  // casco: placas em relevo com anéis de idade
  // a boca do casco é baixa; por cima dela a cúpula sobe para trás até encher o arco, e o alto do casco se vê de frente
  const FR = .42, sobeC = v => { const t = 1 - min(1, v / FR); return sqrt(1 - t * t * .985); }, fundoC = v => sqrt(max(0, 1 - pow(max(0, (v - FR) / (1 - FR)), 2.4))), casca = (u, v, h) => { const a = mix(-.16, PI + .16, u), e = sobeC(v), q = fundoC(v); return [cos(a) * 2.12 * (mix(.8, 1, e) * q + h), .5 + sin(a) * 3.42 * (mix(.53, 1, e) * q + h * .7), mix(1.0, -3.3, v) + h * 1.6 * (1 - e) * max(0, sin(a))]; };
  const NU = 7, NV = 5; const caso = (u, v) => { const i = min(NU - 1, floor(u * NU + 1e-6)), j = min(NV - 1, floor(v * NV + 1e-6)), fu = u * NU - i, fv = v * NV - j; return [i, j, fu, fv, fu < .035 || fu > .965 || fv < .035 || fv > .965]; };
  r.osso('corpo', 'raiz', [0, .5, -1.2], grade(celulas(NU, .08), celulas(NV, .08), (u, v) => { const [i, j, fu, fv] = caso(u, v); return casca(u, v, (.05 + .025 * sin(i * 2.3 + j * 4.1)) * pow(max(0, sin(PI * lim(fu)) * sin(PI * lim(fv))), .45)); },
      (u, v) => { const [i, j, fu, fv, sulco] = caso(u, v), alto = sin(mix(-.16, PI + .16, u)); return sulco ? [SU, 0, .1] : [mc(mc(CS2, CS, abs(fu - .5) < .1 && abs(fv - .5) < .1 ? 1 : .25 + .2 * sin(i * 5 + j * 3)), LI, ss(.6, 1, alto) * .35), 0, .3]; }, { vira: true }),
    // beirada grossa, com uma lasca por placa
    tubo(Array.from({ length: 29 }, (_, i) => { const p = casca(i / 28, 0, .0); return [p[0], p[1], p[2] + .02, .12 + (i % 2) * .035]; }), f => [mc(CS2, '#8c9c50', .5 + .5 * sin(f * 88)), 0, .3], { n: 56, lados: 7 }),
    // por dentro é escuro, com dobras de pele em volta do pescoço
    grade(18, 3, (u, v) => { const a = mix(-.16, PI + .16, u); return [cos(a) * 1.72 * v, .5 + sin(a) * 1.84 * v, .8 - .5 * (1 - v)]; }, (u, v) => [mc('#1b2b2a', '#33493a', v), 0, 0], { vira: true }),
    [[.76, .72, .42, .15], [.57, .55, .5, .12]].map(([a, b, z, t], k) => tubo(Array.from({ length: 15 }, (_, i) => { const w = i / 14 * 2 * PI; return [sin(w) * a, 1.3 + cos(w) * b, z + .05 * sin(w * 3), t]; }), k ? PE : PE2, { n: 24, lados: 6 })),
    bola(0, .5, -1.25, 1.95, .34, 1.85, PL2, { lados: 16, voltas: 6 }));
  // cracas, limo e a maçaneta
  const pele = (u, v) => { const p = casca(u, v, .03), a = casca(u + .01, v, 0), b = casca(u - .01, v, 0), c = casca(u, v + .01, 0), d = casca(u, max(0, v - .01), 0); return [p, nrm(cruz([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [a[0] - b[0], a[1] - b[1], a[2] - b[2]]))]; };
  const craca = (u, v, t) => { const [p, n] = pele(u, v), at = (k, R) => [p[0] + n[0] * k * t, p[1] + n[1] * k * t, p[2] + n[2] * k * t, R * t]; return tubo([at(-.2, 1.1), at(.8, .62), at(.78, .4), at(.2, .02)], f => [f > .6 ? '#4a4048' : mc('#a89f98', CRA, f * 1.8), 0, .05], { n: 3, lados: 7, reto: 1 }); };
  r.B.corpo.gs.push([[.28, .06, .15], [.31, .12, .1], [.245, .11, .09], [.7, .05, .13], [.735, .12, .17], [.68, .13, .09], [.12, .08, .12], [.9, .1, .11], [.6, .3, .12], [.42, .24, .1], [.2, .4, .15], [.83, .5, .16]].map(q => craca(...q)),
    [.2, .36, .4, .57, .62, .8, .86, .14].map((u, i) => { const [p] = pele(u, .0), q = casca(u, 0, -.02); return [-1, 0, 1].map(k => tubo([[q[0] + k * .08, q[1] - .02, 1.1, .03], [q[0] + k * .1, q[1] - .14, 1.15, .026], [q[0] + k * .13, q[1] - .3 - .08 * ((i + k + 1) % 3), 1.12, .006]], f => [mc(LI2, LI, f), 0, .15], { n: 3, lados: 4 })); }),
    [.3, .43, .52, .66, .47].map((u, i) => { const [p, n] = pele(u, .1 + i * .09); return [-1, 0, 1].map(k => pena(.24, .06, LI2, LI, { r: [.2 * k, 0, atan2(-n[0], n[1]) + k * .4], t: [p[0] + k * .05 - n[0] * .06, p[1] - n[1] * .06, p[2]] })); }));
  { const [p] = pele(.5, .1), q = [mov(bola(0, 0, 0, .21, .3, .06, '#a8742a', { lados: 12, voltas: 6, verniz: .6 }), {}), tubo([[0, .06, 0, .06], [0, .06, .17, .06]], '#8a5a20', { n: 1, lados: 7, verniz: .6 }), bola(0, .06, .25, .15, .15, .125, LAT, { lados: 12, voltas: 8, verniz: .9 }), bola(0, -.14, .055, .035, .055, .02, '#3a2418', { lados: 6, voltas: 4 })]; r.B.corpo.gs.push(mov(q, { r: [-.42, 0, 0], t: [p[0], p[1] + .06, p[2] + .05] })); }
  // cabeça pequena, pescoço enrugado, pálpebras pesadas e bigode de limo
  const cab = [linha([[0, 1.25, .0, .42], [0, 1.42, .8, .35], [0, 1.68, 1.4, .33]], PE, { k: .15 }), E(0, 1.82, 1.72, .5, .44, .48, PE, { k: .2 }), E(0, 1.62, 2.05, .36, .25, .34, PE, { k: .16 }), par(E(.27, 1.62, 1.88, .22, .18, .24, PC, { k: .12 }))], cf = cab.flat(3);
  const fio = (x, l, c) => { const p = frente(cf, x, 1.6); return tubo([[x, 1.6, p[2] - .02, .06], [x * 1.35, 1.5, p[2] + .07, .055], [x * 1.6 + .02, 1.5 - l * .6, p[2] + .05, .042], [x * 1.55, 1.5 - l, p[2] + .02, .006]], f => [mc(c, LI2, f * .6), 0, .2], { n: 6, lados: 5 }); };
  r.osso('cabeca', 'corpo', [0, 1.3, .2], molda(cab, .115, [{ fn: (x, y, z) => z < 1.35 && [PE2, ss(.1, .4, sin(z * 17)) * .6] }, { x: 0, y: 1.42, z: 2.0, a: .42, b: .16, c: .6, cor: PC, soft: .4 }, { fn: (x, y, z) => y > 1.95 && [PE2, ss(.35, .7, sin(x * 13) * sin(z * 12 + 1)) * .5] }]),
    olhos(.25, 1.93, 2.03, .145, { gira: .24, iris: '#4a6a2a', iris2: '#d8e08a', pup: .44, ir: .84 }), dois([bola(.09, 1.735, 2.375, .025, .03, .02, SU, { lados: 6, voltas: 4 }), [[.14, .27], [.2, .42], [.27, .33]].map(([x, l], i) => fio(x, l, i % 2 ? '#a9cf62' : LI)), tufo(cf, [0, 1.85, 1.75], [.45, .62, .75], .3, .1, LI2, LI, [.9, -.3, .2]), tufo(cf, [0, 1.85, 1.75], [.28, .68, .75], .26, .1, LI2, '#a9cf62', [.8, .1, .3])]),
    sorriso(cf, 0, 1.475, .15, .03, .018, '#33482f'), tubo([[.16, 2.2, 1.6, .1], [.18, 2.31, 1.6, .06], [.18, 2.3, 1.6, .035], [.17, 2.24, 1.6, .005]], CRA, { n: 3, lados: 7, reto: 1 }));
  r.palpebras('cabeca', .25, 1.93, 2.03, .158, PE2, { inclina: .2, corBaixo: PC });
  r.osso('boca', 'cabeca', [0, 1.45, 2.2], boca(cab, 0, 1.45, .13, .055, .02));
  // pata que ficou de fora, com unhas gastas; a outra só aparece quando ele se solta
  r.par('pata', 'corpo', [1.05, 1.0, .3], molda([K(1.0, .98, .2, 1.28, .5, 1.0, .4, .3, PE), E(1.32, .2, 1.28, .44, .2, .5, PE, { k: .14 })], .125, [{ fn: (x, y, z) => [PE2, ss(.4, .8, sin(x * 11 + z * 5) * sin(z * 13 + y * 5)) * .6] }, { fn: (x, y) => [PC, ss(.1, .02, y) * .7] }]), [-1.5, -.5, .5, 1.5].map(i => tubo([[1.32 + i * .2, .15, 1.62 - abs(i) * .07, .1], [1.34 + i * .23, .15, 1.8 - abs(i) * .08, .085], [1.35 + i * .245, .09, 1.93 - abs(i) * .09, .02]], '#e6dcb8', { n: 4, lados: 6, verniz: .5 })));
  r.osso('tras', 'corpo', [0, .5, -2.3], dois(tubo([[1.3, .7, -2.2, .4], [1.85, .4, -2.5, .34], [2.15, .16, -2.8, .22], [2.3, .08, -3.05, .04]], f => [mc(PE, PE2, f), 0, 0], { n: 7, lados: 8 })), tubo([[0, .6, -2.9, .3], [0, .35, -3.5, .17], [.12, .2, -3.95, .02]], PE, { n: 5, lados: 7 }));
  // aba do peito: aberta é um capacho, fechada é uma porta
  const aba = (u, v) => { const q = u * 2 - 1, w = .84 * (1 - .32 * pow(v, 3)); return [q * w, .4 + v * 1.42, .8 + .14 * (1 - q * q) * sin(PI * (.15 + v * .8))]; };
  r.osso('porta', 'corpo', [0, .4, .72], grade([0, .04, .24, .47, .5, .53, .76, .96, 1], [0, .04, .28, .33, .36, .39, .62, .67, .7, .73, .95, 1], aba, (u, v) => [abs(u - .5) < .01 || abs(v - .36) < .012 || abs(v - .7) < .012 ? PL2 : u < .03 || u > .97 || v > .97 ? '#b8a468' : PL, 0, .3], { dupla: .035 }));
  r.extra = (u, s) => { s.cA = s.cK = s.sA = s.sK = 0; avisa(u, s); u.casco = k => { s.cA = lim(k); }; u.solto = k => { s.sA = lim(k); };
    u.arco = { meiaLargura: 2.05, altura: 3.9, z: [-1.6, -.3] }; }; // vão em que ele cabe entalado: o casco passa por dentro entre esses z
  const RO = {};
  r.pose = (b, s) => { segue(s, 'av', s.avA, 6); segue(s, 'cK', s.cA, s.cA > s.cK ? 7 : 3.5); segue(s, 'sK', s.sA, 3); const so = s.sK, c = s.cK * (1 - so), z = b.raiz, sus = sin(s.t * .8 + s.sem * 6), ploc = sin(min(1, so * 1.6) * PI);
    // entalado, o corpo quase não sai do lugar; solto, vem para a frente e fica de lado
    z.position.set(z.position.x * (.3 + so) + so * -.3, z.position.y * so + ploc * .5 * (s.sA > so ? 1 : 0), z.position.z * (.12 + .88 * so) + so * 2.9); z.scale.set(mix(1, z.scale.x, .25 + so * .5) + ploc * .05, mix(1, z.scale.y, .25 + so * .5) - ploc * .06, mix(1, z.scale.z, .25 + so * .5) + ploc * .05); z.rotation.y = so * .95;
    RO.cima = -.36 - s.av * .25 + c * .1; RO.baixo = -1.05; RO.boca = s.av * .5; rosto(b, s, RO);
    b.corpo.rotation.set(-s.ant * .03 + s.bat * .05 + sus * .006, sin(s.ph) * .02 * s.mv, s.treme * .03 + sin(s.ph) * .02 * s.mv + s.vic * onda(s, 2.4) * .02);
    // a cabeça entra e espia por cima da aba
    const ca = b.cabeca, f = 1 - c; ca.position.set(0, ca.p0.y + c * .2 + sus * .03, ca.p0.z - c * 1.28 - s.ant * .4 * f + s.bat * .55 * f - s.dor * .5 * f); ca.rotation.set(f * (.05 + sus * .025 - s.ant * .2 + s.bat * .1 + s.dor * .22 - s.av * .1 + s.vic * -.1), f * (onda(s, .35) * .16 - so * .25) + c * onda(s, .9) * .08, f * (onda(s, .5, 1) * .05 + s.av * .08 + s.vic * onda(s, 2.4) * .06));
    b.porta.rotation.x = mix(1.68, .16, ss(0, 1, c)) + s.bat * .06 + sin(s.t * 38) * .012 * s.dor * c;
    const p = b.pataE; p.position.z = p.p0.z - c * 1.05 + s.bat * .3 * f; p.position.y = p.p0.y; p.rotation.set(f * (-s.ant * .55 + s.bat * .22 - max(0, sin(s.ph)) * .25 * s.mv - s.vic * (.25 + .2 * sin(s.t * 5))), f * -s.bat * .2, f * s.vic * .15);
    const d = b.pataD; d.visible = b.tras.visible = so > .03; const e = max(.05, ss(.03, .5, so)); d.scale.set(e, e, e); d.rotation.x = -max(0, sin(s.ph + PI)) * .25 * s.mv - s.vic * so * (.2 + .2 * sin(s.t * 5 + 2)); b.tras.rotation.y = onda(s, 1.1) * .05; };
  return r;
};
// ================================================================ fábrica
const cache = {}, prontos = {}; // prontos: geometria calculada pelos Workers
function esqueleto(id) { const r = DEF[id]();
  return r; }
function semPonta(g) { // tira os triângulos sem área (polos das bolas): não aparecem e contam no peso
  const p = g.p, o = [], z = (a, b) => abs(p[a * 3] - p[b * 3]) + abs(p[a * 3 + 1] - p[b * 3 + 1]) + abs(p[a * 3 + 2] - p[b * 3 + 2]) < 1e-5;
  for (let i = 0; i < g.i.length; i += 3) { const a = g.i[i], b = g.i[i + 1], c = g.i[i + 2]; if (!z(a, b) && !z(b, c) && !z(a, c)) o.push(a, b, c); } g.i = o; return g;
}
function malhas(r) { // junta as peças de cada osso e leva para o pivô dele
  const o = {};
  for (const n of r.ord) {
    const b = r.B[n]; if (!b.gs.length) continue; const g = semPonta(junta(b.gs)), sy = b.esc, [px, py, pz] = b.piv; b.gs = []; if (!g.i.length) continue;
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
function make(T, id, estagio = 0) {
  const chave = id + (estagio | 0); if (!DEF[chave]) return base.make(T, id, estagio); // bicho antigo: quem faz é creatures.js
  const r = preparar(T, chave), grupo = new T.Group(), mat = material(T), b = {}, s = { passo: r.passo, sem: Math.random(), st: '', t0: 0 }; let tri = 0, malhas = 0;
  for (const n of r.ord) {
    const d = r.B[n], o = d.geo ? new T.Mesh(d.geo, mat) : new T.Group(), pai = d.pai ? r.B[d.pai].piv : [0, 0, 0], sombra = !d.fino && n !== 'boca';
    if (d.geo) { malhas++; tri += d.tri; o.castShadow = o.receiveShadow = sombra; }
    let alvo = o; if (d.esc !== 1) { alvo = new T.Group(); alvo.scale.y = d.esc; alvo.add(o); }
    alvo.position.set(d.piv[0] - pai[0], d.piv[1] - pai[1], d.piv[2] - pai[2]); (d.pai ? b[d.pai] : grupo).add(alvo);
    o.name = n; o.p0 = o.position.clone(); b[n] = o;
  }
  const halos = (r.halos || []).map(h => { const m = new T.Sprite(new T.SpriteMaterial({ map: haloTex(T), color: new T.Color(h.cor).convertSRGBToLinear(), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: h.op, fog: false })), p = r.B[h.osso].piv; m.scale.set(h.tam, h.tam, 1); m.position.set(h.p[0] - p[0], h.p[1] - p[1], h.p[2] - p[2]); b[h.osso].add(m); return { m, op: h.op, tam: h.tam }; });
  const u = mat.userData.u, H = r.height, S = r.tam || 1, peso = r.pesado || 1, k = min(1.6, H * .5 + .25);
  function anim(t, move, state) {
    sinais(s, t, move, state); const z = b.raiz, q = 1 / sqrt(max(.3, s.sy));
    // esticar e achatar preservando volume; avanço curto no golpe, recuo na dor
    z.scale.set(q * S, s.sy * S, q * S); z.position.set(s.treme * .06 * k, (r.fly ? s.salto * .3 - s.ant * .12 : s.salto * .42 * peso) * k + (r.fly || r.saltita ? 0 : s.b2 * .035 * k * s.mv), (-s.ant * .2 + s.bat * .42 + s.volta * .05 - s.dor * .22) * k);
    r.pose(b, s);
    const pulso = 1 + .12 * sin(t * 2.6 + s.sem * 6) + s.ant * .5 + s.bat * .9 + s.vic * .25 - s.dor * .4; u.uPulso.value = pulso; u.uFlash.value = lim(s.dor * 1.8 - 1.1) * .7 + (grupo.userData.flash || 0);
    for (const h of halos) { h.m.material.opacity = h.op * lim(pulso, .3, 1.7); const e = h.tam * (1 + .05 * sin(t * 2.6) + s.bat * .5 + s.ant * .2); h.m.scale.set(e, e, 1); }
  }
  grupo.userData = { id, stage: estagio, height: H, fly: !!r.fly, hover: r.hover || 0, mouth: new T.Vector3(...r.boca).multiplyScalar(S), glow: r.cor, flash: 0, anim, bones: b, meshes: malhas, triangles: tri, dispose() { mat.dispose(); halos.forEach(h => h.m.material.dispose()); } };
  if (r.extra) r.extra(grupo.userData, s, b, T); // controles próprios (filhotes, casco, solto, aviso)
  anim(0, 0, 'idle'); s.t = null; return grupo;
}
const meus = Object.keys(DEF), est = {};
for (const k of meus) { const n = k.slice(0, -1); est[n] = max(est[n] || 0, +k.slice(-1) + 1); }
return { ...base, make, novas: meus, // novas: chaves que se pedem ao Worker de creatures2.js
  forja: id => DEF[id] ? malhas(esqueleto(id)) : base.forja(id), recebe(id, d) { if (!DEF[id]) base.recebe(id, d); else if (!cache[id]) prontos[id] = d; },
  preload(T, id, e = 0) { if (DEF[id + (e | 0)]) preparar(T, id + (e | 0)); else base.preload(T, id, e); },
  ids: [...new Set([...(base.ids || []), ...Object.keys(est)])], stages: { ...base.stages, ...est } };
})(window.CREATURES || {});
if (typeof document === 'undefined') postMessage(0), onmessage = e => { for (const id of e.data) { const d = CREATURES.forja(id), l = []; for (const n in d) for (const k in d[n]) l.push(d[n][k].buffer); postMessage([id, d], l); } };

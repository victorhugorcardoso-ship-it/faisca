// Faísca, Capítulo 1: criaturas (desenhos originais).
// window.CREATURES.make(THREE, id, estagio) -> Group (olha para +z).
//
// Como funciona: cada criatura é descrita uma vez (medidas em unidades do jogo) e vira um
// esqueleto simples de "ossos". Cada osso é UMA malha com cor por vértice, então o custo em
// draw calls é o número de ossos. As partes orgânicas nascem de um campo de distância
// (formas que se fundem suavemente), por isso nada fica solto. A geometria fica em cache
// por id+estágio: a segunda Mariflux não custa nada para criar.
if (typeof window === 'undefined') self.window = self; // também roda como Worker
window.CREATURES = (() => {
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
// concha em espiral
function concha(R, voltas, c1, c2, o = {}) {
  const pts = [], n = ceil(voltas * 9), alto = o.alto == null ? .75 : o.alto;
  for (let i = 0; i <= n; i++) { const f = i / n, a = f * voltas * 2 * PI, r = R * exp(-f * 2.3); pts.push([cos(a) * r * .62, sin(a) * r * .62, f * R * alto, r * (o.gordo || .5) + .002]); }
  pts.unshift([pts[0][0] * .9, pts[0][1] - R * .12, 0, R * .1], [pts[0][0] * 1.02, pts[0][1] - R * .13, 0, R * .62]);
  return mov(tubo(pts, f => { const k = ss(-.35, .5, sin(f * voltas * 24)); return [mc(c1, c2, k), (o.brilho || 0) * (1 - k), .7]; }, { n: n * 2, lados: 9 }), o);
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
function patas(b, s, L, amp = .62, alt = .05) { L.forEach(([n, f]) => { const p = s.ph + f * PI, o = b[n]; o.rotation.x = -sin(p) * amp * s.mv; o.position.y = o.p0.y + max(0, cos(p)) * alt * s.mv; }); }

const DEF = {};

// ================================================================ TATU
const AZ = '#3a8fd6', AZ2 = '#2156a3', AMB = '#e2750f', OURO = '#ffb02e', CREME = '#ffdcb0', LUZ = '#ffc24d', GARRA = '#fff0cf', BOCA = '#4a1f3d', LING = '#ff7f8c';
const boca = (P, cx, cy, rx, ry, sobra, fundo = BOCA) => adesivo(P, 14, [0, .5, .8, 1], disco(cx, cy, rx, ry), (u, v) => [sin(u * 2 * PI) < -.15 && v < .85 ? LING : fundo, sin(u * 2 * PI) < -.15 && v < .85 ? .15 : 0, .3], sobra);
// placa curva que abraça o corpo (eixo z); th = grossura
function placa(cy, cz, rx, ry, rz, z0, z1, ang, th, c1, c2, o = {}) {
  return grade(o.nu || 18, [0, .05, .16, .45, .75, .92, 1], (u, v) => {
    const l = abs(u * 2 - 1), a = (u * 2 - 1) * ang, z = mix(z0, z1, v), s = sqrt(max(.03, 1 - ((z - cz) / rz) ** 2)), borda = pow(ss(0, .1, 1 - l), .6), r = th * pow(max(0, sin(PI * v)), .42) * (1.25 - .45 * v) * borda - .012 * (1 - borda) - .02;
    return [sin(a) * (rx * s + r), cy + cos(a) * (ry * s + r), z + (o.arco || 0) * l * l];
  }, (u, v) => { const l = abs(u * 2 - 1); return [mc(mc(c1, c2, ss(.4, .1, v) * .95), AZ2, max(ss(.94, 1, v), ss(.03, 0, v)) * .5 + ss(.95, 1, l) * .3), 0, .55]; }, { vira: true });
}
const garras = (x, y, z, r, l, n = 3, cor = GARRA, ab = .5) => Array.from({ length: n }, (_, i) => { const a = (i - (n - 1) / 2) * ab; return tubo([[x + sin(a) * r * .5, y + r * .1, z + cos(a) * r * .4, r * .32], [x + sin(a) * (r + l * .5), y + r * .12, z + cos(a) * (r + l * .5), r * .28], [x + sin(a) * (r + l), y - r * .12, z + cos(a) * (r + l), .004]], cor, { n: 5, lados: 6, verniz: .6 }); });
// lanterna: tampa, bojo aceso, costelas douradas e gota embaixo
function lanterna(x, y, z, r, o = {}) {
  const c = o.cor || '#a8561c', g = [bola(x, y, z, r * .8, r, r * .8, '#ffc24a', { brilho: 1.15, base: '#ff7a1a', lados: 14, voltas: 9 })];
  for (let i = 0; i < 6; i++) { const a = i * PI / 3, p = k => [x + sin(a) * r * .86 * sin(k), y + r * 1.06 * cos(k), z + cos(a) * r * .86 * sin(k), r * .085]; g.push(tubo([p(.25), p(.9), p(1.57), p(2.2), p(2.9)], c, { n: 8, lados: 5, verniz: .7 })); }
  g.push(bola(x, y + r * 1.02, z, r * .5, r * .26, r * .5, c, { verniz: .7 }), bola(x, y - r * 1.02, z, r * .34, r * .24, r * .34, c, { verniz: .7 }));
  return g;
}
const listras = (eixo, f) => ({ fn: (x, y, z) => { const q = eixo === 'y' ? y : -z; return [AZ2, ss(.28, .4, abs(((q * f) % 1 + 1) % 1 - .5))]; } });

// ---------------- TATUZOL: filhote rechonchudo, testeira de três pontas e lanterna erguida na cauda
DEF.tatu0 = () => {
  const r = Rig({ height: 1.15, passo: 11, boca: [0, .62, .95], cor: LUZ });
  const corpo = [E(0, .43, -.12, .35, .31, .45, AZ), E(0, .44, .16, .27, .27, .24, AZ)];
  const pl = (a, b, ang, th, c1, c2, rx = .36) => placa(.44, -.12, rx, .33, .49, a, b, ang, th, c1, c2);
  r.osso('corpo', 'raiz', [0, .3, -.1], molda(corpo, .05, [{ x: 0, y: .2, z: 0, a: .3, b: .24, c: .55, cor: CREME, soft: .2 }]),
    pl(-.57, -.34, 1.75, .075, AMB, OURO), pl(-.36, -.19, 1.8, .085, OURO, '#ffd873'), pl(-.21, -.04, 1.8, .09, AMB, OURO), pl(-.06, .11, 1.75, .085, OURO, '#ffd873'), pl(.09, .27, 1.65, .07, AMB, OURO, .35));
  const cab = [E(0, .68, .43, .3, .265, .27, AZ), par(E(.15, .59, .55, .15, .125, .13, AZ)), K(0, .6, .62, 0, .575, .83, .125, .075, CREME, { k: .1 }), par(K(.23, .82, .36, .35, 1.02, .28, .07, .09, AZ2, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, .58, .25], molda(cab, .042, [{ x: 0, y: .52, z: .66, a: .24, b: .12, c: .24, cor: CREME, soft: .25 }, { x: .35, y: 1.0, z: .39, a: .055, b: .11, c: .08, cor: '#ff9fa6', par: 1, soft: .5 }, { x: .235, y: .565, z: .66, a: .07, b: .05, c: .1, cor: '#ff9a9a', par: 1, soft: .5 }]),
    bola(0, .605, .895, .062, .05, .045, '#2b2148', { verniz: 1, lados: 10 }),
    grade(24, [0, .04, .2, .4, .6, .8, .95, 1], (u, v) => { const a = (u * 2 - 1) * 1.4, w = .5 + .5 * cos(a * 4.5), z = mix(-.5, .93 - .2 * (1 - w) * (1 - .3 * abs(a)), v), c = sqrt(max(0, 1 - z * z)), q = v > .97 || v < .02 ? .97 : 1.075; return [sin(a) * .3 * c * q, .68 + cos(a) * .268 * c * q, .43 + z * .27 * q]; }, (u, v) => [mc(AMB, OURO, ss(.55, .9, v)), 0, .55], { vira: true }),
    olhos(.158, .675, .615, .1, { sy: 1.12, gira: .26, pup: .48, ir: .88 }), sorriso(cab, 0, .513, .085, .025, .011, '#5b3350'));
  r.palpebras('cabeca', .158, .675, .615, .108, AZ, { sy: 1.12, inclina: .1 });
  r.osso('boca', 'cabeca', [0, .52, .8], boca(cab, 0, .492, .07, .045, .014));
  const pata = z => [molda([K(.21, .3, z, .23, .1, z + .02, .115, .1, AZ2), E(.23, .065, z + .05, .11, .07, .13, AZ2)], .042), garras(.23, .055, z + .08, .075, .055, 3)];
  r.par('pataF', 'corpo', [.21, .3, .18], pata(.18)).par('pataT', 'corpo', [.22, .3, -.33], pata(-.33));
  r.osso('cauda', 'corpo', [0, .4, -.52], molda(linha([[0, .4, -.46, .13], [0, .45, -.66, .105], [0, .6, -.8, .085]], AZ, { k: .03 }), .038, [listras('z', 7)]));
  r.osso('cauda2', 'cauda', [0, .6, -.8], molda(linha([[0, .6, -.8, .085], [0, .77, -.85, .07], [0, .9, -.8, .055]], AZ, { k: .03 }), .036, [listras('y', 7)]), lanterna(0, 1.04, -.79, .135));
  r.halo('cauda2', [0, 1.04, -.79], '#ff8a20', 1.0, .4);
  r.pose = (b, s) => { rosto(b, s);
    b.cabeca.rotation.set(-s.ant * .3 + s.bat * .25 + s.resp * .03 - s.vic * .15 + s.dor * .3, onda(s, .7) * .12 * (1 - s.mv), onda(s, .9, 2) * .05 + s.treme * .2 + s.vic * onda(s, 7) * .1);
    patas(b, s, [['pataFE', 0], ['pataFD', 1], ['pataTE', 1], ['pataTD', 0]]); for (const n of ['pataFE', 'pataFD']) b[n].rotation.x -= s.bat * .7 + s.salto * .5; for (const n of ['pataTE', 'pataTD']) b[n].rotation.x += s.bat * .5 + s.salto * .4;
    const w = onda(s, 2.6) * .2 + sin(s.ph) * .18 * s.mv + onda(s, 11) * .35 * s.vic; b.cauda.rotation.set(s.ant * .35 - s.bat * .4, w * .6, w * .3); b.cauda2.rotation.set(s.ant * .4 - s.bat * .6 + s.resp * .05, w * .5, w * .5); };
  return r;
};
// ---------------- SOLARGO: de pé, andarilho com aba de placas e a lanterna-poste sobre o ombro
DEF.tatu1 = () => {
  const r = Rig({ height: 2.05, passo: 9, boca: [0, 1.4, .8], cor: LUZ, pesado: .8 });
  const corpo = [E(0, .66, -.02, .36, .36, .33, AZ), E(0, 1.0, 0, .33, .32, .28, AZ, { k: .2 }), par(E(.27, 1.12, .02, .15, .14, .15, AZ, { k: .12 }))];
  const manto = (y0, y1, rx, rz, c1, c2, f) => mov(placa(0, 0, rx, rz, 3, y0, y1, 1.72, .085, c1, c2, { arco: f, nu: 16 }), { r: [-PI / 2, 0, 0] });
  r.osso('corpo', 'raiz', [0, .55, 0], molda(corpo, .058, [{ x: 0, y: .78, z: .3, a: .25, b: .42, c: .24, cor: CREME, soft: .16 }]),
    manto(.42, .66, .45, .43, AMB, OURO, -.1), manto(.6, .83, .43, .4, OURO, '#ffd873', -.09), manto(.77, 1.0, .42, .36, AMB, OURO, -.07), manto(.94, 1.2, .41, .33, OURO, '#ffd873', -.03));
  const cab = [E(0, 1.46, .16, .255, .235, .25, AZ), K(0, 1.4, .3, 0, 1.33, .6, .14, .075, CREME, { k: .12 }), par(E(.13, 1.37, .28, .12, .1, .12, AZ)), K(0, 1.15, .02, 0, 1.4, .1, .2, .2, AZ), par(linha([[.2, 1.5, .02, .06], [.34, 1.44, -.12, .085], [.42, 1.3, -.22, .035]], AZ2, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, 1.25, .04], molda(cab, .046, [{ x: 0, y: 1.28, z: .4, a: .2, b: .1, c: .28, cor: CREME, soft: .25 }, { x: .2, y: 1.34, z: .36, a: .06, b: .04, c: .1, cor: '#ff9a9a', par: 1, soft: .5 }]),
    bola(0, 1.355, .665, .06, .048, .045, '#2b2148', { verniz: 1 }),
    // aba: copa baixa que se abre em raios
    grade(48, [0, .15, .35, .5, .62, .8, .94, 1], (u, v) => { const a = u * 2 * PI, w = .5 + .5 * cos(a * 8), R = v < .5 ? .27 * sqrt(v * 2) : mix(.27, .41 + .075 * w, (v - .5) * 2), h = v < .5 ? .19 * sqrt(max(0, 1 - (v * 2) ** 2)) : -.035 * (v - .5) * 2 - (v > .96 ? .03 : 0), p = gira([sin(a) * R, h, cos(a) * R], [-.16, 0, 0]); return [p[0], p[1] + 1.6, p[2] + .12]; }, (u, v) => { const w = .5 + .5 * cos(u * 16 * PI); return [mc(AMB, OURO, v < .5 ? .15 + .5 * (1 - v * 2) : ss(.3, 1, w) * v), v > .9 ? w * .25 : 0, .55]; }, { vira: true, dupla: .02 }),
    bola(0, 1.8, .09, .055, .08, .055, LUZ, { brilho: 1.1 }), olhos(.133, 1.45, .335, .084, { sy: 1.1, gira: .3, pup: .42, ir: .86 }), sorriso(cab, 0, 1.265, .075, .02, .011, '#5b3350'));
  r.palpebras('cabeca', .133, 1.45, .335, .091, AZ, { sy: 1.1, inclina: -.12 });
  r.osso('boca', 'cabeca', [0, 1.27, .55], boca(cab, 0, 1.25, .062, .036, .014));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca'], [0, 1.22, .06], 1.24);
  r.par('braco', 'corpo', [.33, 1.12, .03], molda([K(.33, 1.12, .03, .47, .88, .1, .12, .115, AZ), K(.47, .88, .1, .45, .66, .24, .12, .14, AZ2), E(.45, .6, .28, .13, .12, .13, AZ2)], .05),
    mov(placa(0, 0, .15, .15, .9, -.13, .12, 1.7, .05, AMB, OURO, { nu: 10 }), { r: [.6, .35, -.7], t: [.38, 1.06, .04] }), garras(.45, .56, .34, .11, .2, 3, GARRA, .42));
  r.par('perna', 'raiz', [.19, .48, 0], molda([K(.19, .48, -.01, .22, .2, .02, .17, .12, AZ2), E(.22, .085, .1, .135, .09, .2, AZ2)], .05), garras(.22, .07, .2, .09, .09, 3));
  r.osso('cauda', 'corpo', [0, .55, -.3], molda(linha([[0, .55, -.26, .17], [0, .5, -.55, .13], [0, .68, -.82, .105]], AZ, { k: .05 }), .05, [listras('z', 6)]));
  r.osso('cauda2', 'cauda', [0, .68, -.82], molda(linha([[0, .68, -.82, .105], [.04, 1.1, -.98, .08], [.12, 1.55, -.88, .062], [.22, 1.86, -.62, .05], [.3, 1.93, -.4, .035]], AZ, { k: .05 }), .046, [listras('y', 6)]));
  r.osso('lanterna', 'cauda2', [.3, 1.93, -.38], tubo([[.3, 1.95, -.38, .018], [.3, 1.88, -.36, .018], [.3, 1.82, -.36, .018]], '#a8561c', { n: 4, lados: 5 }), lanterna(.3, 1.66, -.36, .155));
  r.halo('lanterna', [.3, 1.66, -.36], '#ff8a20', 1.3, .4);
  r.pose = (b, s) => { rosto(b, s, { cima: -.75 });
    b.corpo.rotation.set(-s.ant * .28 + s.bat * .42 - s.dor * .2, sin(s.ph) * .1 * s.mv - s.ant * .3 + s.bat * .25, sin(s.ph) * .05 * s.mv + s.treme * .1);
    b.cabeca.rotation.set(s.ant * .15 - s.bat * .25 + s.resp * .025 + s.dor * .3, onda(s, .6) * .16 * (1 - s.mv), onda(s, .8, 1) * .04 + s.vic * onda(s, 6) * .08);
    for (const [n, l] of [['bracoE', 1], ['bracoD', -1]]) b[n].rotation.set(sin(s.ph + (l > 0 ? 0 : PI)) * .6 * s.mv + s.ant * .9 * (l < 0 ? 1.3 : .4) - s.bat * (l < 0 ? 1.7 : .9) - s.vic * 2.3 + s.resp * .04, 0, l * (s.resp * .03 + s.vic * .35 + .04));
    patas(b, s, [['pernaE', 1], ['pernaD', 0]], .7, .07);
    const w = onda(s, 1.7) * .1; b.cauda.rotation.set(0, w + sin(s.ph) * .1 * s.mv, 0); b.cauda2.rotation.set(s.ant * .25 + s.bat * .3 + s.resp * .03, w, w * .4); b.lanterna.rotation.set(-s.bat * 1.1 + s.ant * .5 + onda(s, 2.2) * .12, 0, onda(s, 1.9) * .14 + sin(s.ph) * .25 * s.mv); };
  return r;
};
// ---------------- SOLARÉU: colosso de quatro patas, cúpula de placas com luz nas juntas e gola de raios
DEF.tatu2 = () => {
  const r = Rig({ height: 2.75, passo: 6.5, boca: [0, 1.25, 2.2], cor: LUZ, pesado: .5 });
  const corpo = [E(0, 1.02, -.25, .86, .66, 1.08, AZ), E(0, 1.08, .55, .6, .58, .55, AZ, { k: .3 })], cintas = [[-1.36, -.98], [-1.02, -.66], [-.7, -.34], [-.38, -.02], [-.06, .3], [.26, .62]];
  r.osso('corpo', 'raiz', [0, .9, -.1], molda(corpo, .11, [{ x: 0, y: .42, z: .1, a: .75, b: .42, c: 1.2, cor: CREME, soft: .2 }]),
    // miolo aceso: a luz vaza pelas frestas entre as cintas
    grade(28, 14, (u, v) => { const a = (u * 2 - 1) * PI, z = mix(-1, 1, v), c = sqrt(max(0, 1 - z * z)); return [sin(a) * .95 * c, 1.05 + cos(a) * (abs(u - .5) < .25 ? .97 : .62) * c, -.38 + z * 1.1]; }, (u, v) => { const q = (1 - ss(1.55, 1.75, abs(u * 2 - 1) * PI)) * ss(.03, .1, v) * (1 - ss(.86, .93, v)); return [mc(AZ2, '#ff8a18', q), q, 0]; }, { vira: true }),
    placa(1.05, -.38, .98, .98, 1.16, -1.5, -1.32, 1.5, .1, AMB, OURO, { nu: 16 }),
    cintas.map(([a, b], i) => placa(1.05, -.38, .98, 1.0, 1.16, a + .035, b - .035, 1.62 + .1 * sin(i * 1.2), .15, i % 2 ? '#f08a1a' : AMB, i % 2 ? '#ffd873' : OURO, { nu: 24, arco: -.12 })),
    // crista de sóis: um raio em cada cinta, maior no meio
    cintas.map(([a, b], i) => { const z = (a + b) / 2, q = sqrt(max(.05, 1 - ((z + .38) / 1.16) ** 2)); return pena(.34 + .2 * sin((i + .7) / 6 * PI), .12, AMB, '#ffe39a', { r: [-.75 - (z + .38) * -.25, 0, 0], t: [0, 1.05 + q * 1.0 + .06, z], brilho: .5, verniz: .6, meio: .4 }); }),
    dois(cintas.map(([a, b], i) => { const z = (a + b) / 2 - .02, q = sqrt(max(.05, 1 - ((z + .38) / 1.16) ** 2)); return bola(sin(.85) * (.98 * q + .13), 1.05 + cos(.85) * (q + .13), z, .085, .085, .085, OURO, { verniz: .8, lados: 8, voltas: 6 }); })));
  const cab = [E(0, 1.34, 1.32, .4, .36, .4, AZ), K(0, 1.2, 1.5, 0, 1.1, 1.92, .27, .17, CREME, { k: .2 }), par(E(.24, 1.17, 1.42, .2, .18, .2, AZ, { k: .12 })), K(0, 1.1, .6, 0, 1.3, 1.2, .42, .34, AZ, { k: .2 }), par(linha([[.3, 1.5, 1.15, .09], [.54, 1.5, 1.0, .12], [.72, 1.34, .9, .045]], AZ2, { k: .08 }))];
  r.osso('cabeca', 'corpo', [0, 1.2, .8], molda(cab, .072, [{ x: 0, y: .95, z: 1.6, a: .36, b: .2, c: .5, cor: CREME, soft: .25 }]), bola(0, 1.17, 2.06, .1, .075, .07, '#2b2148', { verniz: 1 }),
    // testa em escudo e sobrancelhas de placa
    grade(14, [0, .04, .2, .4, .6, .8, .95, 1], (u, v) => { const a = (u * 2 - 1) * mix(1.4, .28, v), z = mix(-.6, .93, v), c = sqrt(max(0, 1 - z * z)), q = v > .97 || v < .02 ? .97 : 1.09; return [sin(a) * .4 * c * q, 1.34 + cos(a) * .37 * c * q, 1.32 + z * .4 * q]; }, (u, v) => [mc(AMB, OURO, ss(.55, 1, v)), 0, .6], { vira: true }),
    olhos(.215, 1.37, 1.6, .132, { gira: .35, pup: .42, ir: .86 }), dois(pena(.3, .075, OURO, AMB, { r: [.2, .3, -1.25], t: [.09, 1.52, 1.7], verniz: .6 })), sorriso(cab, 0, .995, .16, .03, .017, '#5b3350'),
    // gola: sol de dois anéis de raios atrás da cabeça
    Array.from({ length: 13 }, (_, i) => { const a = (i - 6) * .37, l = 1 - abs(i - 6) * .035; return [pena(.62 * l, .17, AMB, OURO, { r: [-.3, 0, -a], t: [sin(a) * .36, 1.2 + cos(a) * .36, .98], brilho: .15, verniz: .6, meio: .42 }), i < 12 ? pena(.86 * l, .12, OURO, '#ffe39a', { r: [-.36, 0, -a - .185], t: [sin(a + .185) * .34, 1.2 + cos(a + .185) * .34, .92], brilho: .7, verniz: .6, meio: .42 }) : []]; }));
  r.palpebras('cabeca', .215, 1.37, 1.6, .142, AZ, { inclina: -.12 });
  r.osso('boca', 'cabeca', [0, 1.0, 1.8], boca(cab, 0, .98, .13, .07, .02));
  const pata = z => [molda([K(.55, .75, z, .62, .25, z + .05, .3, .22, AZ2), E(.62, .13, z + .1, .27, .14, .3, AZ2)], .085), garras(.62, .1, z + .2, .17, .15, 3), mov(placa(0, 0, .3, .28, .9, -.24, .22, 1.5, .06, AMB, OURO, { nu: 10 }), { r: [PI / 2 - .2, .9, 0], t: [.58, .56, z + .02] })];
  r.par('pataF', 'corpo', [.55, .8, .5], pata(.5)).par('pataT', 'corpo', [.55, .8, -.85], pata(-.85));
  r.osso('cauda', 'corpo', [0, .8, -1.25], molda(linha([[0, .8, -1.1, .34], [0, .72, -1.6, .25], [0, .9, -2.0, .19]], AZ, { k: .08 }), .09, [listras('z', 3.6)]));
  r.osso('cauda2', 'cauda', [0, .9, -2.0], molda(linha([[0, .9, -2, .19], [0, 1.35, -2.25, .14], [0, 1.72, -2.2, .1]], AZ, { k: .08 }), .08, [listras('y', 3.6)]), lanterna(0, 2.05, -2.16, .29),
    [0, 1, 2, 3, 4].map(i => { const a = i / 5 * 2 * PI + .3; return pena(.34, .08, AMB, LUZ, { r: [.55, a, 0], t: [sin(a) * .1, 2.32, -2.16 + cos(a) * .1], brilho: .8 }); }));
  r.halo('cauda2', [0, 2.05, -2.16], '#ff8a20', 2.0, .4).halo('corpo', [0, 1.5, -.3], '#ff8a20', 3.4, .16);
  r.pose = (b, s) => { rosto(b, s, { cima: -.62 });
    b.corpo.rotation.set(-s.ant * .1 + s.bat * .14, 0, sin(s.ph) * .045 * s.mv + s.treme * .06);
    b.cabeca.rotation.set(-s.ant * .3 + s.bat * .3 + s.resp * .025 + s.dor * .25 - s.vic * .3, onda(s, .5) * .12 * (1 - s.mv), sin(s.ph) * .04 * s.mv + onda(s, .6, 1) * .03);
    patas(b, s, [['pataFE', 0], ['pataFD', 1], ['pataTE', 1], ['pataTD', 0]], .45, .1); b.pataFE.rotation.x -= s.ant * .7 - s.bat * .2; b.pataFD.rotation.x -= s.vic * s.salto * .6;
    const w = onda(s, 1.3) * .16; b.cauda.rotation.set(s.ant * .1, w, 0); b.cauda2.rotation.set(-s.bat * .5 + s.ant * .3 + s.resp * .03, w * .7, w * .5); };
  return r;
};

// ================================================================ LONTRA
const PE = '#1f7f8c', PE2 = '#0f4557', PELE = '#ffd9bb', CORAL = '#f2512f', CORAL2 = '#ffc9a8', AGUA = '#25dfd6', NARIZ = '#1b2440';
const gota = (p, r, br = 1.05) => bola(p[0], p[1], p[2], r, r * 1.25, r, AGUA, { brilho: br, lados: 8, voltas: 6, verniz: 1 });
const fio = (pts, o = {}) => [tubo(pts, f => [mc('#a8fff0', AGUA, f), .75, 1], { lados: 5, n: (pts.length - 1) * 5 }), gota(pts[pts.length - 1], o.gota || .035)];
// nadadeira em folha com varetas; u atravessa, v vai do pé à ponta
const folha = (l, w, c1, c2, o = {}) => { const n = o.varas || 5; return mov(grade(celulas(n, .16), 7, (u, v) => { const k = u * 2 - 1, W = w * pow(sin(PI * lim(v * .8 + .14)), .7); return [k * W, l * v * (1 - .22 * k * k) + (v > .99 ? l * .05 * cos(k * n * PI) : 0), (o.curva == null ? .15 : o.curva) * l * v * v - k * k * W * .25]; }, (u, v) => { const f = (u * n) % 1, vara = f < .05 || f > .95; return [vara ? c1 : mc(c1, c2, ss(.15, .9, v)), vara ? 0 : ss(.35, 1, v) * (o.brilho == null ? .6 : o.brilho), .5]; }, { dupla: .012 }), o); };
// ---------------- LONTRILHO: baixinha e comprida, presilha de caracol e bigodes de água
DEF.lontra0 = () => {
  const r = Rig({ height: 1.05, passo: 12, boca: [0, .65, .75], cor: AGUA });
  const corpo = [linha([[0, .3, -.5, .15], [0, .33, -.22, .215], [0, .36, .08, .22], [0, .52, .24, .17]], PE, { k: .12 })];
  r.osso('corpo', 'raiz', [0, .28, -.1], molda(corpo, .045, [{ x: 0, y: .22, z: .1, a: .16, b: .16, c: .6, cor: PELE, soft: .25 }, { x: 0, y: .4, z: .42, a: .14, b: .22, c: .15, cor: PELE, soft: .45 }]));
  const cab = [E(0, .77, .34, .31, .25, .26, PE), par(E(.155, .685, .42, .165, .13, .14, PE)), par(E(.075, .665, .555, .105, .08, .085, PELE, { k: .05 })), E(0, .61, .53, .09, .05, .07, PELE, { k: .04 }), par(E(.245, .95, .27, .085, .09, .05, PE2, { k: .03, r: [0, 0, -.5] }))];
  r.osso('cabeca', 'corpo', [0, .58, .24], molda(cab, .04, [{ x: 0, y: .88, z: .56, a: .055, b: .15, c: .16, cor: PELE, soft: .4 }, { x: .25, y: .95, z: .315, a: .045, b: .05, c: .05, cor: '#ff9f98', par: 1, soft: .5 }, { x: .225, y: .665, z: .53, a: .065, b: .042, c: .1, cor: '#ff8f88', par: 1, soft: .5 }]),
    bola(0, .715, .635, .055, .042, .035, NARIZ, { verniz: 1 }), olhos(.148, .795, .515, .1, { sy: 1.12, gira: .28, iris: '#0c6f7c', iris2: '#5fead2', pup: .48, ir: .9 }),
    concha(.125, 2.3, CORAL2, CORAL, { r: [-.5, .5, .25], t: [.16, .995, .4], alto: .8 }), sorriso(cab, 0, .618, .055, .02, .01, '#5b3350'));
  r.palpebras('cabeca', .148, .795, .515, .108, PE, { sy: 1.12, inclina: .12 });
  r.osso('boca', 'cabeca', [0, .615, .6], boca(cab, 0, .6, .058, .042, .012));
  r.par('bigode', 'cabeca', [.15, .67, .56], fio([[.13, .672, .585, .012], [.29, .71, .53, .014], [.42, .65, .4, .012], [.55, .72, .22, .009]]), fio([[.13, .645, .575, .011], [.27, .61, .52, .012], [.37, .52, .4, .009]], { gota: .028 }));
  const pata = z => molda([K(.13, .27, z, .17, .09, z + .03, .1, .07, PE2), E(.18, .045, z + .09, .095, .05, .125, PE2)], .04, [{ fn: (x, y, q) => [AGUA, ss(z + .15, z + .21, q) * .8, .3] }]);
  r.par('pataF', 'corpo', [.13, .3, .14], pata(.14)).par('pataT', 'corpo', [.13, .3, -.36], pata(-.36));
  r.osso('cauda', 'corpo', [0, .3, -.5], molda(linha([[0, .3, -.48, .145], [0, .27, -.72, .1], [0, .33, -.92, .07]], PE, { k: .06 }), .04));
  r.osso('cauda2', 'cauda', [0, .33, -.9], folha(.46, .19, PE2, AGUA, { r: [-.85, 0, 0], t: [0, .3, -.86], varas: 4, curva: .3 }));
  r.halo('cabeca', [0, .66, .5], '#3fe0d6', .9, .12);
  r.pose = (b, s) => { rosto(b, s);
    b.corpo.rotation.set(-s.ant * .25 + s.bat * .1, sin(s.ph) * .1 * s.mv, 0); b.cabeca.rotation.set(s.ant * .2 + s.bat * .1 + s.resp * .03 + s.dor * .3 - s.vic * .2, onda(s, .8) * .14 * (1 - s.mv) - sin(s.ph) * .06 * s.mv, onda(s, 1.1, 2) * .09 + s.treme * .2 + s.vic * onda(s, 7) * .13);
    patas(b, s, [['pataFE', 0], ['pataFD', 1], ['pataTE', 1], ['pataTD', 0]], .7, .05); b.pataFE.rotation.x -= s.bat * .9 + s.salto * .8 + s.ant * .3; b.pataFD.rotation.x -= s.bat * .9 + s.salto * .8;
    const w = onda(s, 2.4) * .28 + sin(s.ph) * .35 * s.mv + onda(s, 10) * .3 * s.vic; b.cauda.rotation.set(s.ant * .25, w * .6, 0); b.cauda2.rotation.set(s.bat * .5 + onda(s, 2.1, 1) * .1, w, 0);
    for (const [n, l] of [['bigodeE', 1], ['bigodeD', -1]]) b[n].rotation.set(onda(s, 2.3, l) * .07 + s.bat * .25, l * (onda(s, 1.8) * .1 - s.bat * .35 - s.mv * .12), l * (onda(s, 2, 1) * .09 + s.vic * .25)); };
  return r;
};
// ---------------- MARULONTRA: ereta como vigia, ombreiras de caracol e um laço de água na cintura
DEF.lontra1 = () => {
  const r = Rig({ height: 1.95, passo: 10, boca: [0, 1.58, .62], cor: AGUA });
  const corpo = [linha([[0, .42, -.12, .25], [0, .7, -.03, .27], [0, 1.02, .02, .25], [0, 1.3, .03, .17]], PE, { k: .15 }), par(E(.18, 1.13, .02, .13, .12, .12, PE, { k: .1 }))];
  r.osso('corpo', 'raiz', [0, .45, -.05], molda(corpo, .052, [{ x: 0, y: .8, z: .26, a: .17, b: .52, c: .2, cor: PELE, soft: .18 }, { fn: (x, y, z) => [PE2, z < -.02 ? ss(.12, .03, abs(x)) * .8 : 0] }]),
    dois([concha(.22, 2.5, CORAL2, CORAL, { r: [-.35, 1.15, .25], t: [.28, 1.2, 0], alto: .85 }), pena(.24, .05, PE2, AGUA, { r: [-.5, 0, -1.0], t: [.3, 1.24, -.1], brilho: .8 })]));
  const cab = [E(0, 1.62, .12, .235, .2, .23, PE), par(E(.12, 1.55, .2, .125, .1, .12, PE)), par(E(.062, 1.53, .345, .088, .066, .085, PELE, { k: .05 })), E(0, 1.485, .32, .075, .04, .07, PELE, { k: .04 }), K(0, 1.25, .03, 0, 1.55, .08, .165, .16, PE, { k: .1 }), par(E(.2, 1.76, .05, .062, .07, .04, PE2, { k: .03, r: [0, 0, -.5] })), [-1, 0, 1].map(i => K(i * .07, 1.78, .06, i * .13, 1.96 - abs(i) * .05, -.24, .065, .012, PE2, { k: .04 }))];
  r.osso('cabeca', 'corpo', [0, 1.32, .04], molda(cab, .042, [{ x: 0, y: 1.7, z: .33, a: .045, b: .14, c: .14, cor: PELE, soft: .4 }, { x: 0, y: 1.33, z: .18, a: .12, b: .2, c: .13, cor: PELE, soft: .25 }, { x: .17, y: 1.535, z: .3, a: .05, b: .032, c: .1, cor: '#ff8f88', par: 1, soft: .5 }]),
    bola(0, 1.575, .425, .048, .036, .03, NARIZ, { verniz: 1 }), olhos(.118, 1.64, .28, .088, { sy: 1.08, gira: .32, iris: '#0c6f7c', iris2: '#5fead2', pup: .42, ir: .88 }), sorriso(cab, 0, 1.488, .05, .016, .01, '#5b3350'));
  r.palpebras('cabeca', .118, 1.64, .28, .095, PE, { sy: 1.08, inclina: -.1 });
  r.osso('boca', 'cabeca', [0, 1.48, .39], boca(cab, 0, 1.472, .05, .034, .012));
  r.par('bigode', 'cabeca', [.12, 1.53, .36], fio([[.1, 1.54, .38, .013], [.27, 1.58, .32, .015], [.42, 1.46, .1, .014], [.46, 1.24, -.18, .012], [.58, 1.12, -.42, .008]], { gota: .04 }), fio([[.1, 1.515, .375, .012], [.24, 1.48, .3, .012], [.34, 1.36, .14, .009]], { gota: .03 }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'bigodeE', 'bigodeD'], [0, 1.3, .04], 1.18);
  r.par('braco', 'corpo', [.25, 1.12, .04], molda([K(.25, 1.12, .04, .37, .88, .12, .1, .08, PE), K(.37, .88, .12, .33, .7, .3, .08, .07, PE), E(.33, .67, .35, .09, .06, .1, PE2)], .042), folha(.26, .09, PE2, AGUA, { r: [-1.9, .5, 0], t: [.38, .86, .12], varas: 3 }));
  r.par('perna', 'raiz', [.17, .4, -.06], molda([K(.17, .4, -.08, .2, .16, .02, .16, .09, PE), E(.21, .06, .13, .115, .06, .2, PE2)], .048, [{ fn: (x, y, z) => [AGUA, ss(.22, .3, z) * .8, .3] }]));
  r.osso('cauda', 'corpo', [0, .4, -.22], molda(linha([[0, .42, -.2, .2], [0, .22, -.55, .14], [0, .17, -.9, .1]], PE, { k: .08 }), .05));
  r.osso('cauda2', 'cauda', [0, .17, -.88], molda(linha([[0, .17, -.88, .1], [0, .27, -1.15, .065]], PE), .042), dois(folha(.62, .19, PE2, AGUA, { r: [-.62, 0, -.55], t: [.02, .25, -1.08], varas: 4, curva: .2 })));
  const L = f => { const a = f * 5.6; return [sin(a) * .45, .72 + sin(a * 2) * .06 + (f - .5) * .16, -.02 + cos(a) * .45]; };
  r.osso('laco', 'corpo', [0, .72, -.02], tubo(Array.from({ length: 21 }, (_, i) => [...L(i / 20), i % 20 ? .017 + .016 * sin(i / 20 * PI) : .004]), f => [mc('#a8fff0', AGUA, f), .8, 1], { lados: 6, n: 44 }), [.12, .45, .8].map(f => gota(L(f), .045)));
  r.halo('corpo', [0, .75, .1], '#3fe0d6', 1.7, .12);
  r.pose = (b, s) => { rosto(b, s, { cima: -.74 }); const l0 = onda(s, 1.3);
    b.corpo.rotation.set(-s.ant * .32 + s.bat * .5 + s.mv * .12, l0 * .05 + s.ant * .5 - s.bat * .45, l0 * .035 + sin(s.ph) * .06 * s.mv + s.treme * .12);
    b.cabeca.rotation.set(s.ant * .2 - s.bat * .4 + s.resp * .03 + s.dor * .3 - s.mv * .1, onda(s, .7) * .2 * (1 - s.mv) - s.ant * .4 + s.bat * .4, -l0 * .05 + s.vic * onda(s, 6) * .1);
    for (const [n, l] of [['bracoE', 1], ['bracoD', -1]]) b[n].rotation.set(sin(s.ph + (l > 0 ? 0 : PI)) * .6 * s.mv + s.ant * .7 - s.bat * (l > 0 ? 1.4 : .7) - s.vic * (1.9 + onda(s, 7, l) * .2) + s.resp * .05, 0, l * (.05 + s.vic * .4 + s.resp * .04));
    patas(b, s, [['pernaE', 1], ['pernaD', 0]], .7, .07); const w = onda(s, 1.6) * .22; b.cauda.rotation.set(0, w * .7 + sin(s.ph) * .2 * s.mv, 0); b.cauda2.rotation.set(onda(s, 1.9) * .08 + s.bat * .4, w, 0);
    b.laco.rotation.y = -s.t * 1.3; b.laco.scale.setScalar(1 + s.resp * .03 + s.bat * .5 - s.ant * .18 + s.vic * .15); b.laco.position.y = b.laco.p0.y + onda(s, 1.7) * .03;
    for (const [n, l] of [['bigodeE', 1], ['bigodeD', -1]]) b[n].rotation.set(onda(s, 1.9, l) * .06 + s.bat * .3, l * (onda(s, 1.5) * .09 - s.bat * .3 - s.mv * .1), l * onda(s, 1.8, 1) * .08); };
  return r;
};
// ---------------- ABISSONTRA: longa e ondulante, náutilo nas costas, juba de fios e pontos de luz
DEF.lontra2 = () => {
  const F1 = '#1a5a92', F2 = '#0d2352', PEITO = '#c4f7e6', r = Rig({ height: 2.65, passo: 7.5, boca: [0, 1.95, 1.75], cor: AGUA, pesado: .6 });
  const pontos = y0 => ({ fn: (x, y, z, n) => { const q = abs(((z * 2.6) % 1 + 1) % 1 - .5), h = abs(y - y0(z)); return [AGUA, abs(n[0]) > .45 ? 1 - ss(.55, 1.1, sqrt((q / .2) ** 2 + (h / .09) ** 2)) : 0, 1]; } }), costas = { fn: (x, y, z, n) => [F2, ss(.5, .9, n[1])] };
  const corpo = [linha([[0, .72, -.75, .36], [0, .85, -.2, .44], [0, 1.02, .35, .44], [0, 1.4, .7, .33]], F1, { k: .25 }), par(E(.27, .95, .42, .24, .3, .28, F1, { k: .18 }))];
  r.osso('corpo', 'raiz', [0, .8, .1], molda(corpo, .085, [{ x: 0, y: .55, z: .2, a: .32, b: .32, c: 1.2, cor: PEITO, soft: .25 }, { x: 0, y: 1.05, z: .98, a: .24, b: .5, c: .3, cor: PEITO, soft: .22 }, costas, pontos(z => .92 + z * .22)]),
    // náutilo: grande espiral de pé sobre as costas
    dois(mov(concha(.68, 2.3, CORAL2, CORAL, { alto: .22, gordo: .42 }), { r: [0, PI / 2, 0], t: [.02, 1.58, -.22] })), dois(gota([.36, 1.58, -.22], .09, 1)));
  const cab = [E(0, 1.98, 1.02, .35, .29, .36, F1), par(E(.18, 1.86, 1.14, .19, .15, .19, F1, { k: .12 })), par(E(.095, 1.82, 1.38, .135, .105, .17, PEITO, { k: .07 })), E(0, 1.74, 1.33, .12, .06, .15, PEITO, { k: .06 }), K(0, 1.4, .7, 0, 1.86, .92, .3, .25, F1, { k: .2 }), par(linha([[.27, 2.12, .9, .07], [.38, 2.28, .72, .08], [.43, 2.36, .5, .02]], F2, { k: .06 }))];
  r.osso('cabeca', 'corpo', [0, 1.5, .76], molda(cab, .066, [{ x: 0, y: 1.42, z: 1.02, a: .22, b: .36, c: .22, cor: PEITO, soft: .25 }, { fn: (x, y, z, n) => [F2, ss(.5, .95, n[1]) * .85 * (1 - ss(1.2, 1.32, z))] }, { x: 0, y: 2.2, z: 1.15, a: .055, b: .2, c: .3, cor: AGUA, soft: .4, brilho: .9 }]),
    bola(0, 1.9, 1.54, .07, .052, .045, '#0e1730', { verniz: 1 }), olhos(.185, 2.0, 1.26, .13, { gira: .38, iris: '#17a3b0', iris2: '#c8fff0', pup: .34, ir: .86, brilho: .3, branco: '#cdeeea' }), sorriso(cab, 0, 1.735, .09, .025, .015, NARIZ));
  r.palpebras('cabeca', .185, 2.0, 1.26, .14, F1, { inclina: -.2 });
  r.osso('boca', 'cabeca', [0, 1.73, 1.45], boca(cab, 0, 1.715, .085, .055, .02, '#2a1738'));
  r.par('bigode', 'cabeca', [.18, 1.84, 1.4], fio([[.16, 1.85, 1.43, .02], [.42, 1.92, 1.3, .024], [.66, 1.7, .94, .022], [.74, 1.34, .57, .018], [.95, 1.2, .2, .012]], { gota: .06 }), fio([[.16, 1.8, 1.42, .018], [.36, 1.74, 1.26, .018], [.52, 1.52, 1.02, .013]], { gota: .045 }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'bigodeE', 'bigodeD'], [0, 1.6, .85], 1.16);
  r.osso('juba', 'cabeca', [0, 2.0, .82], [-2, -1, 0, 1, 2].map(i => fio([[i * .1, 2.2 - abs(i) * .05, .9, .05], [i * .2, 2.6 - abs(i) * .08, .58, .045], [i * .34, 2.5 - abs(i) * .12, .12, .034], [i * .45, 2.72 - abs(i) * .2, -.3 + abs(i) * .12, .018]], { gota: .07 })));
  r.par('pataF', 'corpo', [.36, .9, .48], molda([K(.36, .92, .48, .5, .5, .4, .24, .16, F1), K(.5, .5, .4, .5, .16, .6, .16, .12, F1), E(.51, .085, .74, .19, .085, .28, F2)], .078, [{ fn: (x, y, z) => [AGUA, ss(.88, 1.0, z) * .8, .3] }]), folha(.55, .18, F2, AGUA, { r: [-1.7, .55, 0], t: [.54, .5, .38], varas: 4 }));
  r.osso('tronco', 'corpo', [0, .72, -.7], molda(linha([[0, .74, -.66, .37], [0, .5, -1.2, .3], [0, .34, -1.7, .22]], F1, { k: .2 }), .08, [{ x: 0, y: .3, z: -1.1, a: .2, b: .22, c: .9, cor: PEITO, soft: .3 }, costas, pontos(z => 1.03 + z * .4)]), dois(folha(.75, .26, F2, AGUA, { r: [-1.35, .75, -.55], t: [.24, .48, -1.05], varas: 5, curva: -.1 })));
  r.osso('cauda', 'tronco', [0, .34, -1.68], molda(linha([[0, .34, -1.66, .22], [0, .42, -2.1, .16], [0, .78, -2.42, .1]], F1, { k: .1 }), .07, [costas]));
  r.osso('leque', 'cauda', [0, .76, -2.4], [-1, 0, 1].map(i => folha(i ? .85 : 1.05, .26, F2, AGUA, { r: [-.35, 0, i * -.62], t: [i * .03, .7, -2.4], varas: 4, curva: -.25 })));
  r.halo('corpo', [0, 1.62, -.22], '#3fe0d6', 2.4, .14).halo('leque', [0, 1.3, -2.5], '#3fe0d6', 1.6, .16);
  r.pose = (b, s) => { rosto(b, s, { cima: -.66 }); const w = (f, v = 1.4) => onda(s, v, -f) * (1 + s.mv * .7) + sin(s.ph - f) * .8 * s.mv;
    b.corpo.rotation.set(-s.ant * .2 + s.bat * .22, w(0) * .035, s.treme * .08); b.cabeca.rotation.set(s.ant * .45 - s.bat * .2 + s.resp * .035 + s.dor * .3 - s.vic * .25, w(-.6, .8) * .09 - s.ant * .3 + s.bat * .3, w(1) * .03);
    b.tronco.rotation.set(s.resp * .02, w(.8) * .11, 0); b.cauda.rotation.set(-s.bat * .3 + s.resp * .04, w(1.6) * .2, 0); b.leque.rotation.set(-s.bat * .4 + onda(s, 1.4, 2) * .1 + s.ant * .3, w(2.3) * .25, w(2) * .1);
    patas(b, s, [['pataFE', 0], ['pataFD', 1]], .5, .12); for (const n of ['pataFE', 'pataFD']) b[n].rotation.x -= s.bat * .6 + s.vic * s.salto * .5;
    b.juba.rotation.set(onda(s, 1.5) * .07 + s.bat * .4 - s.ant * .15, onda(s, 1.2, 1) * .08, 0);
    for (const [n, l] of [['bigodeE', 1], ['bigodeD', -1]]) b[n].rotation.set(onda(s, 1.6, l) * .06 + s.bat * .3, l * (onda(s, 1.3) * .08 - s.bat * .25), l * onda(s, 1.5, 1) * .08); };
  return r;
};

// ================================================================ CORUJA
const ROXO = '#5446c4', ROXO2 = '#2a2072', NEVE = '#e9e0ff', RAIO = '#ffd21f', COBRE = '#cf6f33', BICO = '#ffa42e', BICO2 = '#f26a1b';
// para-raios de cobre: hastes retas, nós e uma esfera acesa na ponta
const vareta = (pts, r, o = {}) => [tubo(pts.map((p, i) => [...p, r * (1 - .35 * i / (pts.length - 1))]), COBRE, { reto: 1, n: pts.length - 1, lados: 6, verniz: .9 }), bola(...pts[pts.length - 1], (o.b || .05), (o.b || .05), (o.b || .05), RAIO, { brilho: 1.25, lados: 10 }), pts.slice(1, -1).map(p => bola(...p, r * 1.35, r * 1.35, r * 1.35, '#9a4a24', { verniz: .8, lados: 7, voltas: 5 }))];
// raio pintado: fita em zigue-zague projetada no peito
const zigue = (P, pts, w, cor, br = .8) => { const n = pts.length - 1; return adesivo(P, 2, n * 4, (u, v) => { const f = v * n, i = min(n - 1, floor(f)), k = f - i, a = pts[i], b = pts[i + 1]; return [mix(a[0], b[0], k) + (u - .5) * w * (1 - .55 * v), mix(a[1], b[1], k)]; }, () => [cor, br, .3], .014); };
const pe = (x, y, z, r, l) => [[-.55, 0, .55].map(a => tubo([[x, y + r, z, r], [x + sin(a) * l * .6, y + r * 1.1, z + cos(a) * l * .6, r * .9], [x + sin(a) * l, y + r * .4, z + cos(a) * l, r * .3]], BICO, { n: 5, lados: 6, verniz: .4 })), tubo([[x, y + r, z, r], [x, y + r * .7, z - l * .5, r * .3]], BICO, { n: 3, lados: 6 })];
const dorsoC = (z0, a = .5, b = .9) => ({ fn: (x, y, z, n) => [ROXO2, z < z0 ? ss(a, b, n[1]) * .85 : 0] });
// inclinações de cabeça rápidas, de passarinho curioso
const tique = (s, v, amp) => { const q = floor(s.t * v + s.sem * 3), alvo = (abs(sin(q * 57.3)) % 1 - .5) * amp; return s.tique = mix(s.tique || 0, alvo, min(1, s.dt * 12)); };

// ---------------- CORUJISCO: pompom elétrico de olhos enormes e duas antenas tortas
DEF.coruja0 = () => {
  const r = Rig({ height: 1.2, passo: 13, boca: [0, .55, .45], cor: RAIO, saltita: 1 });
  const corpo = [E(0, .4, 0, .33, .31, .3, ROXO), E(0, .62, .02, .345, .29, .3, ROXO, { k: .15 }), par(E(.13, .64, .17, .17, .17, .16, NEVE, { k: .05 }))];
  r.osso('corpo', 'raiz', [0, .15, 0], molda(corpo, .045, [{ x: 0, y: .32, z: .27, a: .24, b: .2, c: .2, cor: NEVE, soft: .2 }, dorsoC(.1)]),
    // sobrancelhas em V, topete e cauda de penas angulosas
    dois([pena(.33, .075, ROXO2, ROXO, { r: [.15, .35, -.95], t: [.045, .765, .32] }), pena(.26, .07, ROXO, RAIO, { r: [-.1, .3, -1.2], t: [.1, .83, .2], brilho: .5 })]), pena(.24, .07, ROXO, RAIO, { r: [-.45, 0, 0], t: [0, .85, .1], brilho: .5 }),
    [-1, 0, 1].map(i => pena(.32, .08, ROXO2, i ? ROXO : RAIO, { r: [-2.0, i * -.45, 0], t: [i * .06, .3, -.22], brilho: i ? 0 : .5 })),
    olhos(.142, .655, .235, .13, { gira: .2, iris: '#e07a08', iris2: '#ffd93a', pup: .46, ir: .94, brilho: .12 }), pena(.14, .055, BICO, BICO2, { r: [PI - .35, 0, 0], t: [0, .625, .355], verniz: .7 }),
    zigue(corpo, [[.03, .44], [-.05, .36], [.04, .34], [-.03, .2]], .08, RAIO, .5));
  r.palpebras('corpo', .142, .655, .235, .139, ROXO, { inclina: .06, corBaixo: NEVE });
  r.osso('boca', 'corpo', [0, .52, .33], bola(0, .515, .325, .045, .035, .04, BOCA, { lados: 10 }), bola(0, .5, .345, .03, .015, .03, LING, { lados: 8, voltas: 5 }));
  r.par('antena', 'corpo', [.12, .86, .02], vareta([[.11, .83, .02], [.19, .97, 0], [.13, 1.04, 0], [.25, 1.2, -.02]], .02, { b: .058 }));
  r.par('asa', 'corpo', [.29, .52, 0], molda([E(.33, .44, 0, .07, .16, .13, ROXO2, { r: [0, 0, .25] })], .04), [0, 1, 2].map(i => mov(pena(.27 - i * .02, .07, ROXO2, i === 1 ? RAIO : ROXO, { r: [0, PI / 2 - .2, 0], brilho: i === 1 ? .4 : 0 }), { r: [PI + .35 - i * .38, 0, .28], t: [.37, .44, .07 - i * .07] })));
  r.par('pe', 'raiz', [.12, .16, .03], tubo([[.12, .2, .02, .035], [.12, .04, .04, .03]], BICO, { n: 2, lados: 6 }), pe(.12, 0, .05, .03, .14));
  r.halo('antenaE', [.25, 1.2, -.02], '#ffc820', .5, .45).halo('antenaD', [-.25, 1.2, -.02], '#ffc820', .5, .45);
  r.pose = (b, s) => { rosto(b, s, { cima: -.98 }); const q = tique(s, .55, .5), p = max(0, sin(s.ph));
    b.corpo.position.y = b.corpo.p0.y + p * .16 * s.mv; b.corpo.rotation.set(s.mv * .12 - s.ant * .3 + s.bat * .45 - s.dor * .2, q * .5 * (1 - s.mv), q * (1 - s.mv) * .8 + s.treme * .2 + s.vic * onda(s, 7) * .12);
    for (const n of ['peE', 'peD']) { b[n].position.y = b[n].p0.y + p * .15 * s.mv; b[n].rotation.x = s.mv * p * .7 + s.vic * s.salto * .5; }
    for (const [n, l] of [['asaE', 1], ['asaD', -1]]) b[n].rotation.set(0, 0, l * (.05 + s.resp * .04 + s.ant * .3 + s.bat * 1.5 + p * s.mv * .9 + s.vic * (1.2 + onda(s, 22) * .5) + s.dor * .8));
    for (const [n, l] of [['antenaE', 1], ['antenaD', -1]]) b[n].rotation.set(1 - s.sy + s.bat * .5 - s.ant * .3 - s.mv * .15, 0, l * (onda(s, 3.1, l) * .05 - s.dor * .5 + s.treme * .3)); };
  return r;
};
// ---------------- TROVUJA: velocista de pernas longas, capa de penas e antenas varridas pelo vento
DEF.coruja1 = () => {
  const r = Rig({ height: 2.05, passo: 11, boca: [0, 1.45, .55], cor: RAIO });
  const corpo = [E(0, 1.0, -.05, .29, .34, .33, ROXO, { r: [.35, 0, 0] }), E(0, 1.22, .08, .24, .24, .22, ROXO, { k: .15 }), par(E(.16, .8, -.06, .15, .17, .16, NEVE, { k: .08 }))];
  r.osso('corpo', 'raiz', [0, .85, -.03], molda(corpo, .054, [{ x: 0, y: 1.0, z: .27, a: .2, b: .34, c: .2, cor: NEVE, soft: .2 }, dorsoC(.05, .35, .8)]),
    zigue(corpo, [[.05, 1.16], [-.07, 1.03], [.05, 1.0], [-.04, .82]], .1, RAIO, .55),
    // gola em ponta
    [-3, -2, -1, 0, 1, 2, 3].map(i => mov(pena(.27 - abs(i) * .012, .08, NEVE, i % 2 ? RAIO : ROXO, { r: [PI - .55, 0, 0], brilho: i % 2 ? .5 : 0 }), { r: [0, i * .5, 0], t: [sin(i * .5) * .15, 1.31, .07 + cos(i * .5) * .13] })),
    // cauda longa bifurcada
    [-1.5, -.5, .5, 1.5].map(i => pena(abs(i) > 1 ? .62 : .85, .085, ROXO2, abs(i) > 1 ? ROXO : RAIO, { r: [-1.95 - abs(i) * .05, -i * .2, 0], t: [i * .055, .88, -.3], brilho: abs(i) > 1 ? 0 : .6 })));
  const cab = [E(0, 1.52, .16, .25, .215, .225, ROXO), par(E(.095, 1.53, .275, .125, .13, .11, NEVE, { k: .04 })), K(0, 1.25, .08, 0, 1.45, .13, .16, .17, ROXO, { k: .1 })];
  r.osso('cabeca', 'corpo', [0, 1.33, .1], molda(cab, .042, [dorsoC(.22, .4, .85)]), olhos(.108, 1.54, .322, .092, { gira: .24, iris: '#e07a08', iris2: '#ffd93a', pup: .38, ir: .9, brilho: .18 }),
    pena(.17, .055, BICO, BICO2, { r: [PI - .5, 0, 0], t: [0, 1.525, .405], verniz: .7 }), dois([pena(.42, .085, ROXO2, ROXO, { r: [-.35, .55, -1.02], t: [.03, 1.605, .39] }), pena(.36, .065, ROXO, RAIO, { r: [-.7, .4, -.85], t: [.08, 1.67, .27], brilho: .6 })]), pena(.34, .075, ROXO, RAIO, { r: [-1.0, 0, 0], t: [0, 1.7, .2], brilho: .6 }));
  r.palpebras('cabeca', .108, 1.54, .322, .1, ROXO, { inclina: -.26, corBaixo: NEVE });
  r.osso('boca', 'cabeca', [0, 1.45, .38], bola(0, 1.445, .375, .035, .028, .035, BOCA, { lados: 10 }));
  r.par('antena', 'cabeca', [.12, 1.7, .1], vareta([[.11, 1.68, .1], [.18, 1.85, -.02], [.16, 1.84, -.16], [.25, 2.03, -.34]], .022, { b: .06 }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'antenaE', 'antenaD'], [0, 1.33, .1], 1.2);
  // asa dobrada como capa: camadas de penas
  r.par('asa', 'corpo', [.25, 1.24, .02], molda([E(.29, 1.16, -.02, .09, .17, .17, ROXO2, { r: [.2, 0, .2] })], .05), [0, 1, 2, 3, 4].map(i => mov(pena(.5 + i * .09, .1, ROXO2, i % 2 ? RAIO : ROXO, { r: [0, PI / 2 - .15, 0], brilho: i % 2 ? .45 : 0 }), { r: [PI + .5 + i * .08, 0, .16], t: [.335 - i * .008, 1.18 - i * .015, .12 - i * .075] })), [0, 1, 2].map(i => mov(pena(.3, .09, ROXO, NEVE, { r: [0, PI / 2 - .15, 0] }), { r: [PI + .55 + i * .12, 0, .2], t: [.37, 1.24, .09 - i * .08] })));
  r.par('perna', 'raiz', [.15, .82, -.04], molda([K(.15, .82, -.04, .17, .56, .06, .14, .06, ROXO, { k: .05 })], .042, [{ fn: (x, y) => [NEVE, ss(.66, .56, y)] }]), tubo([[.17, .56, .06, .045], [.17, .3, -.07, .033], [.17, .05, .02, .035]], BICO, { n: 6, lados: 7, reto: 1, verniz: .4 }), pena(.18, .04, ROXO, RAIO, { r: [-2.4, 0, 0], t: [.17, .56, .02], brilho: .5 }), pe(.17, 0, .03, .036, .2));
  r.halo('antenaE', [.27, 2.17, -.43], '#ffc820', .6, .45).halo('antenaD', [-.27, 2.17, -.43], '#ffc820', .6, .45);
  r.pose = (b, s) => { rosto(b, s, { cima: -.66 }); const q = tique(s, .5, .7);
    b.corpo.rotation.set(s.mv * .28 - s.ant * .35 + s.bat * .5 - s.dor * .25, 0, s.treme * .14 + sin(s.ph) * .04 * s.mv); b.corpo.position.y = b.corpo.p0.y + s.b2 * .06 * s.mv - s.ant * .14;
    b.cabeca.rotation.set(-s.mv * .25 + s.ant * .3 - s.bat * .35 + s.dor * .3, q * (1 - s.mv), q * .25 * (1 - s.mv) + s.vic * onda(s, 7) * .1);
    patas(b, s, [['pernaE', 0], ['pernaD', 1]], .85, .12); b.pernaE.rotation.x -= s.bat * .9;
    for (const [n, l] of [['asaE', 1], ['asaD', -1]]) b[n].rotation.set(s.mv * .45 + s.ant * .3, 0, l * (s.resp * .025 + s.mv * .12 + s.ant * .3 + s.bat * 1.5 + s.vic * (1.5 + onda(s, 13) * .45) + s.dor * .6));
    for (const [n, l] of [['antenaE', 1], ['antenaD', -1]]) b[n].rotation.set(s.bat * .4 - s.ant * .3 - s.mv * .12 + onda(s, 2.7, l) * .03, 0, l * (onda(s, 2.3, l) * .04 - s.dor * .4)); };
  return r;
};
// ---------------- TEMPESTRUJA: voa com asas em degraus, gola de nuvem e coroa de para-raios
DEF.coruja2 = () => {
  const NUV = '#a294ee', r = Rig({ height: 2.2, tam: .76, passo: 6, fly: true, hover: 1.45, boca: [0, .75, .75], cor: RAIO, pesado: .7 });
  const corpo = [E(0, -.05, -.02, .4, .55, .38, ROXO), E(0, -.5, -.06, .26, .28, .26, ROXO, { k: .2 })];
  r.osso('corpo', 'raiz', [0, 0, 0], molda(corpo, .075, [{ x: 0, y: -.12, z: .3, a: .29, b: .48, c: .24, cor: NEVE, soft: .16 }]), zigue(corpo, [[.08, .22], [-.13, -.02], [.09, -.07], [-.07, -.44]], .18, RAIO, .7),
    // nuvem em volta do pescoço, acesa por dentro
    molda(Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 2 * PI; return E(sin(a) * .36, .42 + (i % 2) * .05, .01 + cos(a) * .34, .2 + (i % 3) * .02, .155, .19, NUV, { k: .1 }); }), .07, [{ fn: (x, y, z, n) => [RAIO, ss(-.3, -.9, n[1]) * .8, .8] }, { fn: (x, y, z, n) => [NEVE, ss(.3, .9, n[1]) * .8] }]),
    dois([molda([K(.17, -.55, .04, .19, -.78, .12, .13, .06, ROXO2)], .05), pe(.19, -.88, .14, .045, .24)]));
  const cab = [E(0, .84, .08, .36, .31, .32, ROXO), par(E(.14, .84, .24, .18, .19, .16, NEVE, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, .52, .02], molda(cab, .058, [dorsoC(.18, .35, .85)]), olhos(.158, .855, .31, .128, { gira: .24, iris: '#e88a08', iris2: '#ffe24a', pup: .34, ir: .9, brilho: .35 }), pena(.24, .08, BICO, BICO2, { r: [PI - .45, 0, 0], t: [0, .84, .44], verniz: .7 }),
    dois([pena(.62, .12, ROXO2, ROXO, { r: [-.25, .5, -.95], t: [.04, .955, .41] }), pena(.5, .09, ROXO, RAIO, { r: [-.45, .3, -.72], t: [.1, 1.05, .26], brilho: .7 })]),
    // coroa: cinco varetas em leque
    [-2, -1, 0, 1, 2].map(i => { const a = i * .42, l = 1 - abs(i) * .1, c = (q, z, d = 0) => [sin(a) * q * l + d, .98 + cos(a) * q * l, z]; return vareta([c(.12, .04), c(.42, -.06), c(.48, -.08, .08 * (i < 0 ? -1 : 1)), c(.8, -.16)], .028, { b: .072 }); }));
  r.palpebras('cabeca', .158, .855, .31, .138, ROXO, { inclina: -.28, corBaixo: NEVE });
  r.osso('boca', 'cabeca', [0, .72, .42], bola(0, .715, .4, .05, .04, .05, BOCA, { lados: 10 }));
  // asa em dois ossos, penas em degraus como um raio
  r.par('asa', 'corpo', [.3, .28, -.06], molda([K(.28, .26, -.06, 1.05, .72, -.12, .15, .1, ROXO2, { k: .05 })], .066), [0, 1, 2, 3, 4].map(i => pena(.72 + i * .08, .16, ROXO, i % 2 ? RAIO : ROXO2, { r: [0, 0, PI + .12 + i * .1], t: [.36 + i * .16, .34 + i * .09, -.09 - (i % 2) * .03], brilho: i % 2 ? .5 : 0 })), [0, 1, 2, 3].map(i => pena(.42, .14, ROXO2, NEVE, { r: [.1, 0, PI + .15 + i * .1], t: [.42 + i * .18, .4 + i * .1, 0] })));
  r.par('ponta', ['asaE', 'asaD'], [1.04, .72, -.12], molda([K(1.04, .72, -.12, 1.62, .66, -.16, .1, .05, ROXO2, { k: .05 })], .055), [0, 1, 2, 3, 4].map(i => pena(.98 + (i % 2) * .16 + i * .05, .16, ROXO, i % 2 ? RAIO : ROXO2, { r: [0, 0, PI + .5 + i * .24], t: [1.08 + i * .13, .71 - i * .01, -.14 - (i % 2) * .03], brilho: i % 2 ? .6 : 0 })), [0, 1, 2].map(i => pena(.45, .13, ROXO2, NEVE, { r: [.1, 0, PI + .5 + i * .28], t: [1.14 + i * .18, .74, -.06] })));
  r.osso('cauda', 'corpo', [0, -.6, -.14], [-2, -1, 0, 1, 2].map(i => mov(pena(1.0 - abs(i) * .12, .14, ROXO2, i % 2 ? RAIO : ROXO, { r: [PI + .35, 0, 0], brilho: i % 2 ? .6 : 0 }), { r: [0, 0, i * .25], t: [i * .07, -.6, -.16 - abs(i % 2) * .03] })));
  r.halo('cabeca', [0, 1.62, -.1], '#ffc820', 1.5, .3).halo('corpo', [0, .25, .05], '#ffc820', 2.2, .16);
  r.pose = (b, s) => { rosto(b, s, { cima: -.6 }); s.voo = (s.voo || 0) + s.dt * (3.4 + s.mv * 2.2 + s.vic * 2.5); const f = sin(s.voo), f2 = sin(s.voo - .9);
    b.corpo.position.y = b.corpo.p0.y - f2 * .07; b.corpo.rotation.set(s.mv * .3 - s.ant * .4 + s.bat * .55 - s.dor * .3, 0, onda(s, .9) * .03 + s.treme * .14);
    b.cabeca.rotation.set(-s.mv * .25 + s.ant * .3 - s.bat * .4 + s.dor * .3, onda(s, .5) * .2 * (1 - s.mv), onda(s, .7, 1) * .06);
    for (const [n, p, l] of [['asaE', 'pontaE', 1], ['asaD', 'pontaD', -1]]) { b[n].rotation.set(0, l * (s.bat * .9 - s.ant * .5), l * (.02 + f * .3 + s.ant * .45 - s.bat * .35)); b[p].rotation.set(0, l * s.bat * .5, l * (f2 * .32 - .05 + s.ant * .3 - s.bat * .3)); }
    b.cauda.rotation.set(-s.mv * .5 + f2 * .1 + s.bat * .5, 0, onda(s, 1.1) * .06); };
  return r;
};

// ================================================================ INIMIGOS
// asa de inseto: leque com contorno em R(u) e células de vitral
function asaLeque(a0, a1, R, cols, lins, cor, o = {}) {
  const q = o.borda || .07;
  return mov(grade(celulas(cols, q), celulas(lins, q), (u, v) => { const a = mix(a0, a1, u), q = R(u) * (.06 + .94 * v); return [sin(a) * q, cos(a) * q, (o.curva || 0) * q * q]; }, (u, v) => { const fu = (u * cols) % 1, fv = (v * lins) % 1; return cor(u, v, fu < .02 || fu > .98 || fv < .02 || fv > .98 || u > .999 || v > .999, floor(u * cols + 1e-6), floor(v * lins + 1e-6)); }, { dupla: .012, vira: true }), o);
}
// ---------------- MARIFLUX: mariposa felpuda, asas recortadas como faísca
DEF.mariflux0 = () => {
  const RO = '#f5589f', RO2 = '#8f2d96', V = '#41267f', CR = '#ffd9ea', AMA = '#ffd84a', r = Rig({ height: 1.75, passo: 10, fly: true, hover: 1.35, boca: [0, .2, .45], cor: AMA });
  const corpo = [E(0, .02, -.02, .235, .21, .21, CR), Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 2 * PI; return E(sin(a) * .17, .08, -.01 + cos(a) * .15, .1, .11, .1, CR, { k: .04 }); }), par(K(.09, -.12, .14, .13, -.28, .24, .032, .024, V, { k: .02 }))];
  r.osso('corpo', 'raiz', [0, 0, 0], molda(corpo, .045, [{ fn: (x, y, z, n) => [RO, ss(-.1, -.7, n[1]) * .7] }]));
  const cab = [E(0, .36, .06, .235, .21, .2, V), par(E(.135, .29, .12, .1, .085, .1, V))];
  r.osso('cabeca', 'corpo', [0, .2, .02], molda(cab, .042, [{ x: .17, y: .27, z: .2, a: .06, b: .04, c: .09, cor: RO, par: 1, soft: .5, brilho: .3 }]), olhos(.12, .375, .18, .1, { sy: 1.15, gira: .32, iris: '#1fb89f', iris2: '#a8ffe6', pup: .46, ir: .96, branco: '#b9a8ff', brilho: .25 }), sorriso(cab, 0, .245, .035, .012, .009, '#1b1030'));
  r.palpebras('cabeca', .12, .375, .18, .108, V, { sy: 1.15, inclina: -.08 });
  r.osso('boca', 'cabeca', [0, .25, .24], boca(cab, 0, .24, .04, .034, .01, '#1b1030'));
  r.par('antena', 'cabeca', [.08, .53, .08], tubo([[.08, .52, .08, .016], [.14, .68, .1, .013], [.26, .78, .1, .01], [.38, .76, .12, .006]], V, { lados: 5 }), [0, 1, 2, 3].map(i => pena(.13 - i * .015, .022, V, AMA, { r: [.3, 0, .35 - i * .28], t: [.13 + i * .055, .665 + i * .035 - (i > 2 ? .02 : 0), .1], brilho: 1 })), bola(.385, .76, .12, .038, .038, .038, AMA, { brilho: 1.25, lados: 8, voltas: 6 }));
  r.osso('abdome', 'corpo', [0, -.1, -.04], molda(linha([[0, -.1, -.05, .15], [0, -.32, -.08, .14], [0, -.52, -.02, .09], [0, -.62, .06, .035]], V, { k: .06 }), .045, [{ fn: (x, y) => [RO, ss(.27, .37, abs(((y * 7) % 1 + 1) % 1 - .5))] }, { x: 0, y: -.63, z: .06, a: .09, b: .11, c: .1, cor: AMA, brilho: 1.2, soft: .3 }]));
  // recortes retos na borda e meia-lua amarela
  const pint = lua => (u, v, l, i, j) => l && v > .05 ? [V, 0, .2] : j === 2 && i > 0 && i < lua ? [AMA, .85, .3] : [mc('#ff9cc8', v > .7 ? RO2 : RO, ss(0, .55, v)), .22 * (1 - v), .3];
  const dente = (u, n) => .74 + .26 * abs(((u * n + .5) % 1) * 2 - 1);
  r.par('asaC', 'corpo', [.1, .1, -.08], asaLeque(.35, 1.85, u => 1.45 * dente(u, 3) * mix(1, .72, u), 6, 4, pint(5), { t: [.08, .08, -.09], curva: .06 }));
  r.par('asaB', 'corpo', [.08, -.02, -.1], asaLeque(1.75, 2.95, u => .98 * dente(u, 2), 4, 4, pint(3), { t: [.06, 0, -.12], curva: .08 }));
  r.halo('corpo', [0, .1, -.2], '#ff5aa5', 2.4, .16);
  r.pose = (b, s) => { rosto(b, s, { cima: -.85 }); s.voo = (s.voo || 0) + s.dt * (9 + s.mv * 5 + s.vic * 6 + s.ant * 10); const f = sin(s.voo), f2 = sin(s.voo - .8);
    b.corpo.position.y = b.corpo.p0.y - f2 * .035 + onda(s, 1.7) * .03; b.corpo.rotation.set(s.mv * .25 - s.ant * .5 + s.bat * .6 - s.dor * .5, 0, onda(s, 1.1) * .06 + s.treme * .25); b.cabeca.rotation.set(-s.mv * .15 + s.ant * .3 - s.bat * .3 + s.dor * .4, onda(s, .9) * .15, onda(s, 1.3, 1) * .08);
    b.abdome.rotation.x = .1 - s.bat * .7 + s.ant * .4 + onda(s, 1.7, 2) * .1 + s.mv * .3;
    for (const [n, m, l] of [['asaCE', 'asaBE', 1], ['asaCD', 'asaBD', -1]]) { b[n].rotation.set(0, l * -(f * .52 - .12 - s.ant * .5 + s.bat * .4), l * -f * .06); b[m].rotation.set(0, l * -(f2 * .42 - .1 - s.ant * .4 + s.bat * .4), 0); }
    for (const [n, l] of [['antenaE', 1], ['antenaD', -1]]) b[n].rotation.set(onda(s, 2.4, l) * .1 + s.bat * .5, 0, l * onda(s, 2, l) * .08); };
  return r;
};
// ---------------- GOTEJO: estalactite que aprendeu a flutuar, sino d'água e fios de gotas
DEF.gotejo0 = () => {
  const PD = '#8577bd', PD2 = '#463a7c', AG = '#2fbfe8', AG2 = '#1455b0', r = Rig({ height: 1.95, passo: 6, fly: true, hover: 1.25, boca: [0, -.05, .45], cor: '#5fe6ff' });
  const sino = [E(0, .02, 0, .43, .33, .4, AG), par(E(.2, -.06, .14, .19, .17, .2, AG, { k: .1 }))];
  r.osso('corpo', 'raiz', [0, 0, 0], molda(sino, .055, [{ fn: (x, y, z, n) => [AG, 1, .28] }, { fn: (x, y, z, n) => [AG2, ss(.1, -.7, n[1]) * .9, .3] }, { x: .3, y: -.1, z: .32, a: .08, b: .05, c: .14, cor: '#ff86c8', par: 1, soft: .5, brilho: .3 }]),
    // coroa de estalagmites: pedra facetada com pontas de cristal
    molda([E(0, .2, -.02, .43, .2, .4, PD), par(E(.3, .16, .12, .14, .1, .16, PD), E(.14, .17, .3, .15, .09, .1, PD))], .06, [{ fn: (x, y, z, n) => [PD2, ss(-.1, -.7, n[1])] }]),
    [[0, 0, 1.05, .22, 0], ...[.5, 1.55, 2.6, 3.7, 4.75, 5.8].map((a, i) => [a, .2, .56 + .14 * sin(i * 2.3), .15, .3]), ...[0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map((a, i) => [a, .33, .26 + .07 * sin(i * 3.7), .105, .62])].map(([a, R, h, w, inc]) => mov(pena(h, w, PD2, '#c9b8ff', { brilho: 0, meio: .3, verniz: .5 }), { r: [inc, a, 0], t: [sin(a) * R, .22, -.02 + cos(a) * R] })),
    [[.9, .16, .5, .3], [4.2, .17, .45, .35], [2.6, .2, .4, .4]].map(([a, R, h, inc]) => mov(pena(h, .06, '#1fb4dc', '#a8f6ff', { brilho: 1, brilhoBase: .6, meio: .55 }), { r: [inc, a, 0], t: [sin(a) * R, .32, cos(a) * R] })),
    olhos(.15, -.01, .335, .105, { sy: 1.2, sobe: -.05, gira: .3, iris: '#22308f', iris2: '#6cb8ff', pup: .5, ir: .98, branco: '#d8fbff' }), sorriso(sino, 0, -.12, .042, .018, .011, '#0d2550'));
  r.palpebras('corpo', .15, -.01, .335, .113, '#2aa6d6', { sy: 1.2, inclina: .1 });
  r.osso('boca', 'corpo', [0, -.13, .38], boca(sino, 0, -.135, .05, .045, .012, '#0d2550'));
  // fios de gotas em sequência
  [[0, .2, 5], [.24, .02, 4], [-.24, .02, 4], [.13, -.2, 5], [-.13, -.2, 5]].forEach(([x, z, n], i) => { const L = Array.from({ length: n }, (_, k) => [x * (1 - k * .06), -.26 - k * .16, z * (1 - k * .06)]); r.osso('fio' + i, 'corpo', [x, -.2, z], tubo([[x, -.12, z, .035], ...L.map((p, k) => [...p, .02 - k * .002])], AG, { lados: 5, brilho: .4 }), L.map((p, k) => bola(...p, .054 - k * .005, .072 - k * .007, .054 - k * .005, k === n - 1 ? '#9ff5ff' : AG, { brilho: k === n - 1 ? 1.2 : .35 + k * .12, verniz: 1, lados: 8, voltas: 6 }))); });
  r.halo('corpo', [0, -.1, 0], '#2fb8f0', 2.1, .2);
  r.pose = (b, s) => { rosto(b, s, { cima: -.9 }); const c = (s.t * (.62 + s.mv * .3) + s.sem) % 1, p = c < .3 ? sin(c / .3 * PI) : -sin((c - .3) / .7 * PI) * .35, q = 1 - p * .07 + s.dor * .1; // pulsa como água-viva
    b.corpo.scale.set(q, 1 + p * .09, q); b.corpo.position.y = b.corpo.p0.y + sin((c - .25) * 2 * PI) * .06; b.corpo.rotation.set(s.mv * .22 - s.ant * .45 + s.bat * .75 - s.dor * .3, onda(s, .5) * .12, onda(s, .8) * .07 + s.treme * .22 + s.vic * onda(s, 5) * .2);
    for (let i = 0; i < 5; i++) b['fio' + i].rotation.set(onda(s, 1.6, i * 1.3) * .13 + s.mv * .35 - s.bat * .9 + s.ant * .5, 0, onda(s, 1.3, i * 2) * .13 + s.vic * onda(s, 6, i) * .3); };
  return r;
};
// ---------------- BRASOURO: besouro de carvão com brasa viva nas rachaduras, cara de poucos amigos
DEF.brasouro0 = () => {
  const CAR = '#503044', CAR2 = '#2a1729', BR = '#ff5a14', BR2 = '#ffa52e', CI = '#c79684', r = Rig({ height: 1.15, passo: 15, boca: [0, .4, .75], cor: BR });
  const corpo = [E(0, .4, -.12, .42, .26, .5, CAR2), E(0, .44, .3, .33, .25, .2, CAR, { k: .06 })];
  r.osso('corpo', 'raiz', [0, .35, -.1], molda(corpo, .06, [{ x: 0, y: .16, z: -.1, a: .38, b: .13, c: .5, cor: BR, soft: .3, brilho: .7 }]),
    bola(0, .52, -.18, .34, .28, .42, BR2, { brilho: 1.1, base: BR, lados: 14 }), // miolo de brasa sob os élitros
    placa(.42, .3, .35, .28, .34, .14, .42, 1.55, .06, CAR, '#a8604e'), dois([bola(.17, .72, .27, .04, .03, .04, BR2, { brilho: .7, lados: 8, voltas: 5 }), bola(.3, .6, .27, .034, .03, .034, BR2, { brilho: .7, lados: 8, voltas: 5 })]));
  // élitro: meia cúpula rachada
  r.par('elitro', 'corpo', [.03, .6, .32], grade(celulas(4, .07), celulas(5, .07), (u, v) => { const a = mix(.02, 1.72, u), z = mix(-1, 1, v), c = sqrt(max(0, 1 - z * z * .985)), j = min(4, floor(v * 5 + 1e-6)), fu = (u * 4) % 1, fv = v * 5 - j, al = pow(max(0, sin(PI * fu) * sin(PI * lim(fv))), .4), q = 1 + (.075 + .05 * sin(j * 3.1 + floor(u * 4 + 1e-6) * 1.7)) * al; return [.012 + sin(a) * .46 * c * q, .42 + cos(a) * .42 * c * q, -.17 + z * .55 * (q * .5 + .5)]; },
    (u, v) => { const j = min(4, floor(v * 5 + 1e-6)), i = floor(u * 4 + 1e-6), fu = (u * 4) % 1, fv = v * 5 - j, l = u > .02 && u < .98 && (fu < .03 || fu > .97) || v > .04 && v < .96 && (fv < .03 || fv > .97); return l ? [mc(BR, BR2, .35), 1.2, 0] : [mc((i * 3 + j) % 3 ? CAR : '#6d3d4c', CAR2, u * .45), 0, .45]; }, { dupla: .03, vira: true }));
  const cab = [E(0, .42, .5, .25, .21, .18, CI), par(E(.13, .37, .56, .11, .085, .095, CI))];
  r.osso('cabeca', 'corpo', [0, .42, .38], molda(cab, .042, [{ x: 0, y: .62, z: .5, a: .28, b: .12, c: .3, cor: CAR, soft: .15 }, { x: .17, y: .34, z: .62, a: .06, b: .04, c: .08, cor: BR, par: 1, soft: .5, brilho: .3 }]), olhos(.115, .435, .61, .088, { gira: .25, iris: '#c8350e', iris2: '#ffb52e', pup: .42, ir: .9, brilho: .2 }), sorriso(cab, 0, .322, .05, -.02, .011, '#3a1a2a'),
    dois([pena(.24, .055, CAR2, CAR, { r: [.25, .35, -1.15], t: [.02, .485, .71] }), tubo([[.08, .58, .5, .018], [.14, .76, .52, .015], [.24, .83, .58, .012], [.31, .8, .63, .01]], CAR2, { lados: 5 }), bola(.315, .8, .635, .045, .05, .045, BR2, { brilho: 1.2, lados: 8, voltas: 6 })]));
  r.palpebras('cabeca', .115, .435, .61, .096, CI, { inclina: -.3 });
  r.osso('boca', 'cabeca', [0, .32, .65], adesivo(cab, 12, [0, .5, .8, 1], disco(0, .305, .055, .035), (u, v) => [v < .6 ? BR : '#3a1a2a', v < .6 ? .7 : 0, .3], .012));
  // tenazes curvas que abrem para os lados
  r.par('tenaz', 'cabeca', [.16, .32, .54], tubo([[.15, .33, .52, .055], [.29, .29, .68, .06], [.28, .27, .86, .045], [.15, .27, .96, .012]], f => [mc(CAR, BR2, ss(.75, 1, f)), ss(.75, 1, f) * .9, .5], { n: 9, lados: 7 }), pena(.09, .03, CAR, BR, { r: [PI / 2, 0, 1.2], t: [.26, .27, .84], brilho: .8 }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'tenazE', 'tenazD'], [0, .4, .36], 1.2);
  const perna = (z, a) => tubo([[.26, .3, z, .06], [.48, .34, z + a * .1, .055], [.58, .16, z + a * .16, .04], [.62, .02, z + a * .2, .02]], f => [mc(CAR, BR, ss(.8, 1, f)), ss(.8, 1, f) * .7, .4], { n: 9, lados: 6 });
  r.par('pA', 'corpo', [.26, .3, .22], perna(.22, 1)).par('pB', 'corpo', [.28, .3, -.08], perna(-.08, 0)).par('pC', 'corpo', [.26, .3, -.36], perna(-.36, -1));
  r.halo('corpo', [0, .6, -.2], '#ff5a14', 1.7, .2);
  r.pose = (b, s) => { rosto(b, s, { cima: -.5 });
    b.corpo.rotation.set(-s.ant * .3 + s.bat * .22 - s.dor * .2, sin(s.ph * .5) * .05 * s.mv, sin(s.ph) * .04 * s.mv + s.treme * .15); b.corpo.position.y = b.corpo.p0.y + s.salto * .12 - s.ant * .05;
    b.cabeca.rotation.set(s.ant * .3 - s.bat * .2 + s.resp * .03 + s.dor * .3, onda(s, .8) * .12 * (1 - s.mv), onda(s, 1.0, 1) * .06);
    const ab = .03 + max(0, s.resp) * .04 + s.ant * .55 + s.bat * .3 + s.vic * (.45 + onda(s, 24) * .12) + s.dor * .15; for (const [n, l] of [['elitroE', 1], ['elitroD', -1]]) b[n].rotation.set(ab * .5, l * -ab * .25, l * -ab * .75);
    for (const [n, l] of [['tenazE', 1], ['tenazD', -1]]) b[n].rotation.y = l * (.05 + s.ant * .5 - s.bat * .4 + max(0, onda(s, 3)) * .06 + s.vic * onda(s, 9) * .15);
    ['pA', 'pB', 'pC'].forEach((n, i) => { for (const [e, l] of [['E', 1], ['D', -1]]) { const p = s.ph + (i % 2 ? PI : 0) + (l > 0 ? 0 : PI); b[n + e].rotation.set(0, l * sin(p) * .4 * s.mv, l * max(0, cos(p)) * .3 * s.mv + (i ? 0 : l * (s.ant * .6 + s.vic * .5))); } }); };
  return r;
};

// ================================================================ CHEFES
// ---------------- ECOANTE: salamandra cega que enxerga pelo som, com leques-orelha e garganta que ressoa
DEF.ecoante0 = () => {
  const PR = '#cdbdf0', LI = '#7a64c4', LI2 = '#3f328a', EC = '#22e0d2', MG = '#ff5cb4', r = Rig({ height: 2.9, tam: .86, passo: 4.6, boca: [0, 1.5, 3.1], cor: EC, pesado: .4 });
  const dorso = { fn: (x, y, z, n) => [LI, ss(.15, .85, n[1]) * .9] }, manchas = { fn: (x, y, z, n) => { const q = sin(x * 5.1 + z * 2.3) * sin(z * 4.7 - x * 2 + y * 3); return [LI2, ss(.5, .7, q) * ss(.1, .5, n[1]) * .75]; } };
  const corpo = [linha([[0, .95, -1.5, .68], [0, 1.1, -.5, .88], [0, 1.2, .55, .84], [0, 1.35, 1.25, .66]], PR, { k: .5 }), par(E(.62, 1.05, .85, .4, .42, .45, PR, { k: .35 }), E(.58, .9, -1.25, .4, .42, .48, PR, { k: .35 }))];
  const crist = (x, y, z, l, a, b, c = EC) => pena(l, l * .2, LI2, c, { r: [a, 0, b], t: [x, y, z], brilho: 1.1, brilhoBase: .2, meio: .55, verniz: .9 });
  r.osso('corpo', 'raiz', [0, 1, -.1], molda(corpo, .15, [dorso, manchas, { x: 0, y: .45, z: 0, a: .7, b: .4, c: 2, cor: '#ffe6ea', soft: .3 }]),
    // cristais que cresceram nas costas de tanto dormir
    crist(0, 1.85, .55, 1.1, -.25, 0), crist(.24, 1.8, .4, .72, -.3, -.5, MG), crist(-.26, 1.8, .45, .8, -.2, .45), crist(.05, 1.8, -.3, .95, -.45, .1, MG), crist(-.25, 1.72, -.45, .62, -.5, .5), crist(.28, 1.7, -.5, .58, -.5, -.5), crist(0, 1.52, -1.2, .7, -.7, 0), crist(.18, 1.46, -1.35, .45, -.7, -.5, MG));
  const cab = [E(0, 1.86, 2.0, .86, .5, .82, PR), E(0, 1.74, 2.55, .74, .3, .5, PR, { k: .3 }), K(0, 1.4, 1.1, 0, 1.75, 1.7, .66, .6, PR, { k: .4 }), par(E(.42, 2.16, 2.12, .22, .16, .24, PR, { k: .2 }))];
  // olhos selados: duas costuras curvas
  const cf = cab.flat(3), costura = dois([sorriso(cab, .4, 2.02, .18, .09, .038, LI2), [-1, 0, 1].map(i => { const p = frente(cf, .4 + i * .1, 2.0 + abs(i) * .035, 5); return bola(p[0], p[1], p[2], .024, .06, .024, LI2, { lados: 6, voltas: 4 }); })]);
  r.osso('cabeca', 'corpo', [0, 1.55, 1.3], molda(cab, .115, [dorso, manchas, { x: 0, y: 1.4, z: 2.2, a: .8, b: .1, c: .9, cor: '#6a2f74', soft: .3 }, { x: .58, y: 1.74, z: 2.5, a: .2, b: .1, c: .3, cor: MG, par: 1, soft: .5, peso: .7, brilho: .25 }]), costura, dois(bola(.13, 1.86, 3.0, .04, .028, .03, LI2, { lados: 7, voltas: 5 })),
    // diapasão de cristal na testa: vibra quando ele escuta
    tubo([[0, 2.2, 2.2, .1], [0, 2.42, 2.22, .085], [0, 2.52, 2.22, .07]], EC, { brilho: .7, verniz: 1, n: 5 }), dois(tubo([[0, 2.52, 2.22, .07], [.16, 2.6, 2.22, .07], [.19, 2.84, 2.2, .062], [.17, 3.15, 2.16, .02]], f => [mc(EC, '#a8fff2', f), .8 + f * .35, 1], { n: 10 })));
  const mand = [E(0, 1.36, 2.12, .76, .2, .78, PR), E(0, 1.34, 2.55, .62, .16, .42, PR, { k: .2 }), K(0, 1.3, 1.2, 0, 1.34, 1.7, .42, .42, PR, { k: .3 })];
  r.osso('mandibula', 'cabeca', [0, 1.45, 1.5], molda(mand, .12, [{ x: 0, y: 1.1, z: 2.1, a: .7, b: .2, c: .9, cor: '#ffe6ea', soft: .3 }, { x: 0, y: 1.6, z: 2.3, a: .7, b: .17, c: .75, cor: '#ff6fa8', soft: .25 }]));
  // bolsa de eco na garganta
  r.osso('papo', 'corpo', [0, 1.1, 1.5], molda([E(0, 1.0, 1.55, .52, .38, .44, EC)], .11, [{ fn: (x, y) => [mc('#1590b0', '#7dfff0', .5 + .5 * sin(y * 40)), 1, .75] }]));
  // leque-orelha com varetas e bordas acesas
  const leq = (a0, a1, R, t, rr) => asaLeque(a0, a1, u => R * (.86 + .14 * abs(cos(u * PI * 5))), 5, 4, (u, v, l) => l ? [LI, 0, .3] : [mc(mc(LI2, MG, ss(.05, .55, v)), EC, ss(.5, .95, v)), ss(.2, 1, v) * .75, .3], { t, r: rr, curva: .22, borda: .09 });
  r.par('leque', 'cabeca', [.62, 1.85, 1.6], leq(.2, 1.5, 1.4, [.6, 1.9, 1.62], [0, .35, 0]), leq(1.45, 2.35, .95, [.62, 1.78, 1.6], [0, .45, 0]));
  const pata = (x, z) => molda([K(x, 1.0, z, x + .42, .62, z + .02, .38, .27, PR), K(x + .42, .62, z, x + .48, .2, z + .15, .27, .19, PR), E(x + .5, .11, z + .3, .32, .12, .32, PR, { k: .1 }), [-.5, 0, .5].map(a => K(x + .5, .1, z + .35, x + .5 + sin(a) * .42, .09, z + .35 + cos(a) * .42, .11, .09, PR, { k: .06 }))], .11, [dorso, { fn: (X, y, Z) => [EC, ss(z + .66, z + .84, Z) * .8, .35] }]);
  r.par('pataF', 'corpo', [.6, 1.0, .95], pata(.6, .95)).par('pataT', 'corpo', [.55, .95, -1.25], pata(.55, -1.25));
  r.osso('cauda', 'corpo', [0, .92, -1.6], molda(linha([[0, .92, -1.5, .66], [0, .7, -2.3, .48], [0, .52, -3.0, .34]], PR, { k: .4 }), .13, [dorso, manchas]));
  r.osso('cauda2', 'cauda', [0, .52, -2.95], molda(linha([[0, .52, -2.95, .34], [0, .5, -3.6, .22], [0, .75, -4.1, .1]], PR, { k: .2 }), .1, [dorso]), folha(1.7, .55, LI, EC, { varas: 6, curva: -.1, r: [-1.1, 0, 0], t: [0, .62, -3.25] }));
  r.halo('papo', [0, 1.0, 1.7], '#2fe0d6', 2.6, .22).halo('cabeca', [0, 2.9, 2.2], '#2fe0d6', 1.8, .3);
  r.pose = (b, s) => { const ab = max(s.bat * .62, s.vic * .25, s.dor * .3, s.ant * .06) + max(0, s.resp) * .035;
    b.mandibula.rotation.x = ab; b.cabeca.rotation.set(-ab * .55 - s.ant * .25 + s.bat * .12 + s.resp * .02 + s.dor * .25, onda(s, .45) * .22 * (1 - s.mv), onda(s, .37, 1) * .07 + s.treme * .08);
    b.corpo.rotation.set(-s.ant * .1 + s.bat * .08, sin(s.ph) * .07 * s.mv, sin(s.ph) * .03 * s.mv + s.treme * .04);
    b.papo.scale.setScalar(1 + s.resp * .07 + s.ant * .45 - s.bat * .15 + s.bat * .06 * sin(s.t * 60));
    for (const [n, l] of [['lequeE', 1], ['lequeD', -1]]) b[n].rotation.set(0, l * (onda(s, .8, l * .7) * .12 - s.ant * .55 + s.bat * .45 + s.dor * .7), l * (onda(s, 1.1, l) * .06 + s.bat * .06 * sin(s.t * 50)));
    patas(b, s, [['pataFE', 0], ['pataFD', 1], ['pataTE', 1], ['pataTD', 0]], .4, .14); b.pataFE.rotation.x -= s.ant * .3; b.pataFD.rotation.x -= s.ant * .3;
    const w = f => onda(s, .9, -f) * (1 + s.mv); b.cauda.rotation.set(0, w(.5) * .13, 0); b.cauda2.rotation.set(-s.bat * .2, w(1.5) * .2, 0); };
  return r;
};
// ---------------- VÉSPER: guardiã de vitral, manto em camadas, máscara serena e roseta de pôr do sol
DEF.vesper0 = () => {
  const AM = '#35123c', AM2 = '#6b2150', PORC = '#ffdcc2', FG = '#ff6a1c', OU = '#ffb52e', CAR = '#d8264f', VI = '#6a2b96', r = Rig({ height: 4.4, tam: .86, passo: 5, fly: true, hover: 2.55, boca: [0, 1.2, .5], cor: OU, pesado: .6 });
  const sol = k => k < .33 ? mc(OU, FG, k * 3) : k < .66 ? mc(FG, CAR, k * 3 - 1) : mc(CAR, VI, k * 3 - 2);
  const torso = [K(0, .05, 0, 0, .62, 0, .22, .27, AM), par(E(.23, .72, 0, .15, .13, .15, AM, { k: .1 })), K(0, .7, 0, 0, 1.0, .02, .13, .1, AM, { k: .08 })];
  const manto = (y0, y1, R0, R1, n) => grade(n * 4, 8, (u, v) => { const a = u * 2 * PI, d = .5 + .5 * cos(a * n), R = mix(R0, R1, pow(v, .7)) * (1 + .1 * v * (d - .5)); return [sin(a) * R, mix(y0, y1, v) - .16 * v * d, cos(a) * R * .85]; }, (u, v) => [mc(mc(AM, AM2, v), v > .86 ? OU : FG, ss(.62, .9, v)), ss(.68, .9, v) * .85, .3], { vira: true, dupla: .015 });
  r.osso('corpo', 'raiz', [0, 0, 0], molda(torso, .06, [{ x: 0, y: .45, z: .3, a: .1, b: .3, c: .2, cor: OU, soft: .3, brilho: .5 }]),
    Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * .52; return mov(pena(.42, .11, AM2, i % 2 ? OU : FG, { r: [.95, 0, 0], brilho: .8, verniz: .4 }), { r: [0, a, 0], t: [sin(a) * .17, .82, cos(a) * .15] }); }), bola(0, .72, .27, .075, .1, .05, OU, { brilho: 1.2 }));
  r.osso('saia', 'corpo', [0, .15, 0], manto(.2, -.5, .2, .56, 9));
  r.osso('saia2', 'saia', [0, -.25, 0], manto(-.2, -1.0, .32, .5, 8), manto(-.6, -1.45, .27, .36, 7), tubo([[0, -.9, 0, .2], [0, -1.6, 0, .13], [0, -2.1, -.1, .012]], f => [mc(AM, OU, ss(.6, 1, f)), ss(.6, 1, f), .4], { n: 8, lados: 9 }));
  // máscara de porcelana num capuz escuro
  const cab = [E(0, 1.32, -.02, .31, .34, .29, AM), par(E(.17, 1.52, -.08, .12, .15, .12, AM, { k: .1 }))], mas = [E(0, 1.33, .13, .215, .235, .17, PORC), K(0, 1.25, .16, 0, 1.08, .2, .13, .05, PORC, { k: .1 })];
  r.osso('cabeca', 'corpo', [0, 1.0, .02], molda(cab, .058), molda(mas, .042, [{ x: .13, y: 1.22, z: .28, a: .055, b: .035, c: .09, cor: '#ff8068', par: 1, soft: .5 }, { x: 0, y: 1.5, z: .28, a: .035, b: .1, c: .1, cor: OU, soft: .3, brilho: .9 }]),
    olhos(.095, 1.335, .238, .067, { sy: 1.25, gira: .28, iris: '#c93d12', iris2: '#ffc24a', pup: .34, ir: .94, brilho: .45 }), dois([tubo([[.03, 1.445, .31, .012], [.1, 1.475, .285, .015], [.19, 1.44, .22, .006]], AM, { lados: 5, n: 6 }),
      tubo([[.1, 1.25, .295, .008], [.1, 1.2, .29, .014], [.098, 1.165, .285, .003]], OU, { lados: 5, n: 4, brilho: 1 })]), sorriso(mas, 0, 1.15, .035, .004, .01, '#a82a48')); // lágrima dourada
  r.palpebras('cabeca', .095, 1.335, .238, .074, PORC, { sy: 1.25, inclina: .16 });
  r.osso('boca', 'cabeca', [0, 1.14, .27], boca(mas, 0, 1.14, .035, .032, .01, '#7a1f3f'));
  // roseta: janela redonda atrás da cabeça
  r.osso('roseta', 'cabeca', [0, 1.45, -.24], grade(celulas(12, .08), [0, .06, .5, .94, 1], (u, v) => { const a = u * 2 * PI, R = mix(.36, .66 + .07 * abs(sin(u * 12 * PI)), v); return [sin(a) * R, 1.45 + cos(a) * R, -.24]; }, (u, v) => { const k = (u * 12) % 1; return k < .02 || k > .98 || v < .03 || v > .97 ? [AM, 0, .5] : [sol((floor(u * 12 + 1e-6) % 3) * .3 + .05), .85, .4]; }, { dupla: .03, vira: true }),
    Array.from({ length: 12 }, (_, i) => { const a = (i + .5) / 12 * 2 * PI, g = i % 2; return pena(g ? .3 : .46, .06, OU, FG, { r: [0, 0, -a], t: [sin(a) * .66, 1.45 + cos(a) * .66, -.255], brilho: .9, brilhoBase: .5 }); }));
  r.escala(['cabeca', 'palpS', 'palpI', 'boca', 'roseta'], [0, 1.0, .02], 1.2);
  r.par('braco', 'corpo', [.26, .74, .02], molda([K(.26, .74, .02, .46, .4, .1, .085, .07, AM), K(.46, .4, .1, .36, .14, .34, .075, .05, AM), E(.34, .1, .39, .055, .05, .075, PORC, { k: .02 })], .045), mov(grade(20, 5, (u, v) => { const a = u * 2 * PI, R = mix(.06, .17, v); return [sin(a) * R, -v * .42, cos(a) * R]; }, (u, v) => [mc(AM2, OU, ss(.7, 1, v)), ss(.7, 1, v) * .85, .3], { vira: true, dupla: .01 }), { r: [-.85, .35, 0], t: [.44, .36, .12] }));
  // asas de vitral em degradê de entardecer
  const vit = (u, v, l, i, j) => l ? [AM, 0, .6] : [mc(sol(lim(v * .95 + (i % 2) * .07)), '#ffd98a', (i + j) % 3 === 0 ? .25 : 0), .55 + .1 * ((i * 7 + j * 3) % 3), .5];
  r.par('asaC', 'corpo', [.16, .6, -.16], asaLeque(.28, 1.72, u => 2.75 * (.8 + .2 * abs(sin(u * PI * 3.5 + .6))) * mix(1, .74, u), 7, 6, vit, { t: [.14, .6, -.18], curva: .035, borda: .06 }));
  r.par('asaB', 'corpo', [.14, .35, -.18], asaLeque(1.68, 2.85, u => 2.15 * (.78 + .22 * abs(sin(u * PI * 2.5 + .4))) * mix(.8, 1, u), 5, 5, vit, { t: [.12, .35, -.22], curva: .05, borda: .06 }));
  r.halo('cabeca', [0, 1.55, -.45], '#ff7a2a', 3.6, .3).halo('corpo', [0, -.4, -.4], '#ff3f5a', 4.6, .14);
  r.pose = (b, s) => { rosto(b, s, { cima: -.45 - s.bat * .4 }); s.voo = (s.voo || 0) + s.dt * (2.3 + s.mv * 1.6 + s.ant * 3 + s.vic * 2); const f = sin(s.voo), f2 = sin(s.voo - .8);
    b.corpo.position.y = b.corpo.p0.y - f2 * .1; b.corpo.rotation.set(s.mv * .2 - s.ant * .22 + s.bat * .3 - s.dor * .25, onda(s, .4) * .06, onda(s, .6) * .025 + s.treme * .1);
    b.cabeca.rotation.set(.04 + s.ant * .15 - s.bat * .2 + s.dor * .35, onda(s, .5) * .1, onda(s, .45, 1) * .09); b.roseta.rotation.z = s.t * .18 + s.bat * .8; b.roseta.scale.setScalar(1 + s.ant * .12 + s.bat * .22 + s.resp * .015);
    for (const [n, m, l] of [['asaCE', 'asaBE', 1], ['asaCD', 'asaBD', -1]]) { b[n].rotation.set(0, l * -(f * .24 - .16 - s.ant * .5 + s.bat * .55), l * -(f * .06 - s.ant * .16)); b[m].rotation.set(0, l * -(f2 * .22 - .14 - s.ant * .35 + s.bat * .5), l * f2 * .04); }
    for (const [n, l] of [['bracoE', 1], ['bracoD', -1]]) b[n].rotation.set(s.resp * .05 + s.ant * .5 - s.bat * 1.1 - s.vic * .7, 0, l * (.05 + s.ant * .8 + s.bat * .35 + s.vic * .7 + s.dor * .3));
    b.saia.rotation.set(-s.mv * .3 + onda(s, 1.1) * .05 - s.bat * .35 + s.ant * .2, 0, onda(s, .9) * .05); b.saia2.rotation.set(-s.mv * .3 + onda(s, 1.1, -.9) * .07 - s.bat * .3 + s.ant * .2, onda(s, .7) * .1, onda(s, .9, -.9) * .07); };
  return r;
};

// ================================================================ TAMANDURNA: guarda de Beira-Funda, de braços sempre meio abertos (Capítulo 2)
const AMEIXA = '#744a8a', AMEIXA2 = '#4c3164', INDIGO = '#444ab0', INDIGO2 = '#2a2e74', NATA = '#f1dfc0', SOPA = '#ffcf6b';
DEF.tamandua0 = () => {
  const r = Rig({ height: 1.15, passo: 10, boca: [0, .74, .62], cor: SOPA });
  const corpo = [E(0, .4, .02, .3, .3, .27, AMEIXA), E(0, .62, -.01, .235, .22, .2, AMEIXA, { k: .16 }), par(E(.18, .7, 0, .1, .09, .1, AMEIXA, { k: .08 }))];
  // faixa de guarda: creme, em diagonal do ombro ao quadril, com um pouco de tricô na borda
  r.osso('corpo', 'raiz', [0, .22, 0], molda(corpo, .042, [{ x: 0, y: .34, z: .24, a: .2, b: .22, c: .16, cor: '#7d5a86', soft: .35 }, { fn: (x, y) => [NATA, ss(.088, .072, abs((y - .53) * .8 - x * .72 + .02))] }, { fn: (x, y) => ['#c9a878', ss(.016, .008, abs(abs((y - .53) * .8 - x * .72 + .02) - .062)) * .7] }]),
    bola(.02, .5, .285, .045, .045, .02, SOPA, { brilho: .5, verniz: .8 }));
  const cab = [E(0, .87, .05, .195, .18, .185, AMEIXA), linha([[0, .84, .17, .125], [0, .8, .33, .095], [0, .745, .47, .072], [0, .69, .575, .058]], AMEIXA, { k: .07 }), par(E(.155, 1.02, .0, .055, .055, .035, AMEIXA2, { k: .02 })), par(E(.095, .83, .16, .085, .075, .08, AMEIXA, { k: .05 }))];
  r.osso('cabeca', 'corpo', [0, .76, .02], molda(cab, .034, [{ fn: (x, y, z) => [NATA, ss(.3, .5, z) * .82] }, { x: .155, y: 1.02, z: .035, a: .032, b: .035, c: .03, cor: '#d89ab0', par: 1, soft: .4 }, { x: .125, y: .8, z: .2, a: .05, b: .034, c: .08, cor: '#d8708a', par: 1, soft: .6, peso: .65 }]),
    bola(0, .69, .625, .045, .034, .03, '#1d1226', { verniz: 1 }), olhos(.108, .905, .162, .076, { sy: 1.12, gira: .42, iris: '#a8641c', iris2: '#ffcf6b', pup: .5, ir: .9 }),
    [-1, 0, 1].map(i => pena(.15, .035, AMEIXA2, INDIGO, { r: [-.75, 0, i * -.4], t: [i * .035, 1.03, .03] })));
  r.palpebras('cabeca', .108, .905, .162, .083, AMEIXA2, { sy: 1.12, inclina: -.14 });
  r.osso('boca', 'cabeca', [0, .655, .57], tubo([[0, .662, .565, .012], [0, .62, .64, .013], [0, .6, .74, .012], [0, .635, .82, .007]], SOPA, { n: 9, lados: 6, verniz: .7, brilho: .45 }));
  // braços abertos: o antebraço é claro e as garras são rombudas
  r.par('braco', 'corpo', [.2, .7, 0], molda([K(.2, .7, 0, .4, .6, .06, .095, .08, AMEIXA), K(.4, .6, .06, .56, .66, .16, .085, .095, NATA, { k: .05 }), E(.585, .68, .185, .09, .085, .08, NATA)], .036, [{ fn: (x, y, z) => [AMEIXA2, ss(.52, .57, abs(x)) * .55] }]), [-1, 0, 1].map(i => tubo([[.605, .7 + i * .045, .235, .027], [.65, .72 + i * .06, .3, .026], [.66, .725 + i * .066, .335, .013]], NATA, { n: 5, lados: 6, verniz: .6 })));
  r.par('perna', 'raiz', [.13, .26, .02], molda([K(.13, .28, .0, .16, .11, .03, .125, .095, AMEIXA2), E(.17, .055, .09, .105, .055, .145, AMEIXA2)], .04, [{ fn: (x, y, z) => [NATA, ss(.15, .2, z) * .6] }]), garras(.17, .045, .13, .07, .045, 3, NATA));
  // cauda em leque, com as cinco luzes que ela bebeu
  const pts = [-.95, -.48, 0, .48, .95].map(a => [sin(a) * .47, .52 + cos(a) * .5, -.5 - .06 * cos(a)]);
  r.osso('cauda', 'corpo', [0, .3, -.24], molda([K(0, .3, -.2, 0, .42, -.42, .11, .13, AMEIXA2), pts.map((p, i) => K(0, .44, -.42, p[0], p[1], p[2], .12, .105, INDIGO, { k: .1 })), pts.map(p => E(p[0] * 1.1, p[1] * 1.03, p[2], .12, .12, .075, INDIGO, { k: .07 }))], .044, [{ fn: (x, y, z) => { const a = atan2(x, y - .44), q = hypot(x, y - .44); return [mc(INDIGO2, '#5a60c8', ss(.2, .6, q)), .55 + .4 * sin(a * 22)]; } }]),
    pts.map((p, i) => bola(p[0] * 1.02, p[1] * .985, p[2] + .085, .052, .052, .03, ['#ffcf6b', '#ffe9a8', '#ffb052', '#ffe9a8', '#ffcf6b'][i], { brilho: 1.3 })));
  r.halo('cauda', [0, .92, -.42], '#ffc060', 1.15, .22);
  r.pose = (b, s) => { rosto(b, s, { cima: -.78, boca: s.bat * .9 }); const abre = .5 + .5 * sin(s.t * .75 + s.sem * 6), nota = ss(.82, .98, abre), q = (abre * .55 - nota * .5) * (1 - s.mv) + s.vic * .9 + s.bat * .7 - s.dor * .5; // abre devagar e fecha quando percebe
    b.corpo.rotation.set(s.bat * .3 - s.ant * .22 + .05 * s.mv, sin(s.ph) * .12 * s.mv, sin(s.ph) * .07 * s.mv + s.treme * .2 + s.vic * onda(s, 7) * .08);
    b.cabeca.rotation.set(s.resp * .03 - s.ant * .2 + s.bat * .15 + s.dor * .3 - s.vic * .18 + nota * .1, onda(s, .6) * .2 * (1 - s.mv) + nota * .35 * (1 - s.mv), onda(s, .9, 2) * .05);
    for (const [n, l] of [['bracoE', 1], ['bracoD', -1]]) b[n].rotation.set(sin(s.ph + (l > 0 ? PI : 0)) * .35 * s.mv - s.bat * .7, l * (.42 - q * .95 - s.mv * .2), l * (q * .42 - .12 + onda(s, 9, l) * .16 * s.vic));
    patas(b, s, [['pernaE', 0], ['pernaD', 1]], .62, .06); for (const n of ['pernaE', 'pernaD']) b[n].rotation.x += s.salto * .4;
    b.cauda.rotation.set(s.ant * .3 - s.bat * .25 + s.resp * .04, onda(s, 1.4) * .16 + sin(s.ph) * .2 * s.mv, onda(s, 1.1, 1) * .1 + s.vic * onda(s, 8) * .2); };
  return r;
};
// ---------------- TIA DINORÁ: a lontra que é tia de todo mundo. Mais larga, com cachecol florido
DEF.dinora0 = () => {
  const r = DEF.lontra0(); r.height = 1.12; r.B.corpo.gs.push(molda([E(0, .33, -.16, .275, .25, .36, PE), E(0, .3, .12, .235, .21, .2, PELE)], .046));
  r.osso('cachecol', 'corpo', [0, .55, .22], tubo(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * 2 * PI; return [sin(a) * .235, .535 + cos(a) * -.045, .24 + cos(a) * .2, .062]; }), '#d8486a', { n: 28, lados: 8 }), Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 2 * PI + .2; return bola(sin(a) * .285, .545 - cos(a) * .045, .24 + cos(a) * .25, .028, .028, .028, i % 2 ? '#ffe08a' : '#8fe0d0', { lados: 7, voltas: 5 }); }), tubo([[.12, .53, .42, .055], [.17, .4, .47, .06], [.15, .27, .46, .066]], '#c03a5c', { n: 7, lados: 7 })); return r;
};

// ================================================================ fábrica
const cache = {}, prontos = {}; // prontos: geometria calculada pelos Workers
function esqueleto(id) { const r = DEF[id]();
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
function make(T, id, estagio = 0) {
  let chave = id + (estagio | 0); if (!DEF[chave]) chave = DEF[id + '0'] ? id + '0' : 'tatu0';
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
  anim(0, 0, 'idle'); s.t = null; return grupo;
}
return { forja: id => malhas(esqueleto(id)), recebe(id, d) { if (!cache[id]) prontos[id] = d; }, make, ids: ['tatu', 'lontra', 'coruja', 'mariflux', 'gotejo', 'brasouro', 'ecoante', 'vesper', 'tamandua', 'dinora'], stages: { tatu: 3, tamandua: 1, lontra: 3, coruja: 3 }, preload: (T, id, e = 0) => { preparar(T, DEF[id + (e | 0)] ? id + (e | 0) : id + '0'); } };
})();
// como Worker, este arquivo só modela: recebe os nomes e devolve a geometria pronta
if (typeof document === 'undefined') postMessage(0), onmessage = e => { for (const id of e.data) { const d = CREATURES.forja(id), l = []; for (const n in d) for (const k in d[n]) l.push(d[n][k].buffer); postMessage([id, d], l); } };

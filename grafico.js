/* Faísca: acabamento da praça. window.GRAFICO
   1. texturas: 14 camadas de 512x512 desenhadas por código (cor que multiplica a do vértice, relevo, rugosidade, cavidade)
   2. veste(material): acrescenta a qualquer MeshStandardMaterial a luz da praça (céu, sombra de contato, lampiões, contorno) e, se pedido, as texturas
   3. mapa da praça: visto do alto, guarda quanto cada ponto está encostado em algo e a luz dos lampiões
   4. imagem final: brilho suave, cor e vinheta em um passe
   5. qualidade: 3 Alta, 2 Média, 1 Leve
   Texturas em camadas pedem WebGL 2 (iOS 15 ou mais novo). Em WebGL 1 tudo abre igual, só que sem relevo e sem o passe final. */
if (typeof window === 'undefined') self.window = self; // também roda como Worker, só para desenhar as texturas
window.GRAFICO = (() => {
'use strict';
const { sin, cos, abs, min, max, PI, hypot, floor, sqrt, round, pow } = Math;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const MAT = { liso: 0, reboco: 1, pedra: 2, bloco: 3, laje: 4, madeira: 5, tabuado: 6, telha: 7, palha: 8, grama: 9, terra: 10, folha: 11, tecido: 12, rocha: 13 }, CAMADAS = 14;
// quantos metros cabem em um ladrilho de cada textura
const METROS = [1.6, 2.4, 1.9, 1.7, 3.2, 1.1, 1.3, 1.5, 1.6, 2.2, 3.2, 1.1, .3, 2.6];

// ================================================================ 1. texturas
const N = 512, NN = N * N, Q = N - 1;
let sem = 1; const R = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
function ruido(kx, ky = kx) { // ruído suave que emenda nas bordas
  const g = new Float32Array(kx * ky), o = new Float32Array(NN); for (let i = 0; i < g.length; i++) g[i] = R();
  const x0 = new Int32Array(N), x1 = new Int32Array(N), fx = new Float32Array(N); for (let i = 0; i < N; i++) { const a = i / N * kx, b = floor(a), f = a - b; x0[i] = b; x1[i] = (b + 1) % kx; fx[i] = f * f * (3 - 2 * f); }
  for (let j = 0; j < N; j++) { const a = j / N * ky, b = floor(a), f0 = a - b, f = f0 * f0 * (3 - 2 * f0), r0 = b * kx, r1 = (b + 1) % ky * kx, l = j * N; for (let i = 0; i < N; i++) { const p = g[r0 + x0[i]], q = g[r1 + x0[i]], u = p + (g[r0 + x1[i]] - p) * fx[i], v = q + (g[r1 + x1[i]] - q) * fx[i]; o[l + i] = u + (v - u) * f; } }
  return o; }
function soma(...l) { const o = new Float32Array(NN); for (const [a, k] of l) for (let i = 0; i < NN; i++) o[i] += a[i] * k; return o; }
const fbm = k => soma([ruido(k), .5], [ruido(k * 2), .27], [ruido(k * 4), .15], [ruido(min(256, k * 8)), .08]);
function borra(a, r) { // média em caixa, com emenda
  const t = new Float32Array(NN), o = new Float32Array(NN), w = 1 / (2 * r + 1);
  for (let j = 0; j < N; j++) { const l = j * N; let s = 0; for (let i = -r; i <= r; i++) s += a[l + (i & Q)]; for (let i = 0; i < N; i++) { t[l + i] = s * w; s += a[l + ((i + r + 1) & Q)] - a[l + ((i - r) & Q)]; } }
  for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[(j & Q) * N + i]; for (let j = 0; j < N; j++) { o[j * N + i] = s * w; s += t[((j + r + 1) & Q) * N + i] - t[((j - r) & Q) * N + i]; } }
  return o; }
// pedras soltas (células): borda (distância à vizinha) e número da pedra
function celulas(kx, ky, solto, w) { const px = [], py = []; for (let i = 0; i < kx * ky; i++) { px.push(.5 + (R() - .5) * solto); py.push(.5 + (R() - .5) * solto); } const e = new Float32Array(NN), id = new Int16Array(NN), d1 = new Float32Array(NN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, u = i / N * kx + (w ? w[s] * w.k : 0), v = j / N * ky + (w ? w[(s + 7919) % NN] * w.k : 0), a = floor(u), b = floor(v); let m1 = 9, m2 = 9, q = 0; for (let y = b - 1; y <= b + 1; y++) for (let x = a - 1; x <= a + 1; x++) { const c = ((x % kx) + kx) % kx + (((y % ky) + ky) % ky) * kx, dx = x + px[c] - u, dy = y + py[c] - v, d = dx * dx + dy * dy; if (d < m1) { m2 = m1; m1 = d; q = c; } else if (d < m2) m2 = d; } d1[s] = sqrt(m1); e[s] = sqrt(m2) - d1[s]; id[s] = q; }
  return { e, id, d1 }; }
// pedras cortadas em fiadas: distância à borda em pixels, com cantos redondos
function fiadas(alturas, larg, w, kw, canto) { const e = new Float32Array(NN), id = new Int16Array(NN), T = alturas.reduce((a, b) => a + b, 0), Y = [0]; for (const a of alturas) Y.push(Y[Y.length - 1] + a / T * N); let n = 0; const F = alturas.map(() => { const c = []; let x = 0; while (x < 1 - larg * .45) { c.push(x * N); x += larg * (.7 + R() * .75); } if (1 - c[c.length - 1] / N < larg * .5 && c.length > 2) c.pop(); const d = R() * N, i0 = n; n += c.length; return { c, d, i0 }; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, x = (i + (w ? (w[s] - .5) * kw : 0) + N) % N, y = (j + (w ? (w[(s + 9973) % NN] - .5) * kw : 0) + N) % N; let l = 0; while (l < alturas.length - 1 && y >= Y[l + 1]) l++; const f = F[l], X = (x + f.d) % N; let k = f.c.length - 1; while (k > 0 && X < f.c[k]) k--; const a = f.c[k], b = k === f.c.length - 1 ? N : f.c[k + 1], dx = min(X - a, b - X), dy = min(y - Y[l], Y[l + 1] - y); e[s] = dx < canto && dy < canto ? canto - hypot(canto - dx, canto - dy) : min(dx, dy); id[s] = f.i0 + k; }
  return { e, id, n }; }
const sorte = (n, s) => { const o = []; sem = s; for (let i = 0; i < n; i++) o.push([R(), R(), R()]); return o; };

function desenha() { // devolve os dois blocos de dados: cor (rgb x2, altura) e relevo (normal xy, rugosidade, cavidade)
  const cor = new Uint8Array(NN * 4 * CAMADAS), rel = new Uint8Array(NN * 4 * CAMADAS);
  const poe = (c, H, forca, raio, f) => { // f(s) -> [r,g,b,rug]; relevo e cavidade saem da altura
    const bl = borra(H, raio), o = c * NN * 4; let soma = 0; const C = new Float32Array(NN * 3), Ru = new Float32Array(NN), q = [1, 1, 1, .8];
    for (let s = 0; s < NN; s++) { f(s, q); C[s * 3] = q[0]; C[s * 3 + 1] = q[1]; C[s * 3 + 2] = q[2]; Ru[s] = q[3]; soma += (q[0] + q[1] + q[2]) / 3; } const nm = 1 / (soma / NN); // média 1: a cor do vértice continua mandando
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, k = o + s * 4, dx = (H[j * N + ((i + 1) & Q)] - H[j * N + ((i - 1) & Q)]) * forca, dy = (H[((j + 1) & Q) * N + i] - H[((j - 1) & Q) * N + i]) * forca, l = 1 / sqrt(dx * dx + dy * dy + 1), cv = lim(1 - max(0, bl[s] - H[s]) * 2.6);
      cor[k] = lim(C[s * 3] * nm * 127.5, 0, 255); cor[k + 1] = lim(C[s * 3 + 1] * nm * 127.5, 0, 255); cor[k + 2] = lim(C[s * 3 + 2] * nm * 127.5, 0, 255); cor[k + 3] = lim(H[s]) * 255; rel[k] = 127.5 - dx * l * 127.5; rel[k + 1] = 127.5 - dy * l * 127.5; rel[k + 2] = lim(Ru[s]) * 255; rel[k + 3] = cv * 255; } };
  const tom = (q, r, g, b, v) => { q[0] = r * v; q[1] = g * v; q[2] = b * v; };
  sem = 5; const f3 = fbm(3), f6 = fbm(6), f12 = fbm(12), f40 = fbm(40), g90 = ruido(90), g200 = ruido(200), g256 = ruido(256);
  { const p = soma([ruido(5, 60), .5], [ruido(60, 7), .3], [f40, .3]), H = soma([p, .5], [f12, .4], [g200, .05]); poe(0, H, 1.6, 6, (s, q) => { tom(q, 1, 1, 1, .93 + .14 * p[s] + .1 * (f6[s] - .5)); q[3] = .72 + .2 * p[s]; }); } // liso pintado
  { // reboco: desempenadeira, manchas e uma ou outra rachadura
    sem = 21; const a = ruido(9, 34), b = ruido(30, 8), c = celulas(3, 3, .9, Object.assign(f12.map(v => v), { k: 1.6 })), mz = fbm(4), H = new Float32Array(NN), ra = new Float32Array(NN); for (let s = 0; s < NN; s++) { ra[s] = (1 - ss(.006, .024, c.e[s])) * ss(.52, .64, mz[s]); H[s] = +.5 + .12 * (a[s] - .5) + .12 * (b[s] - .5) + .42 * (f12[s] - .5) + .1 * (g90[s] - .5) - ra[s] * .3; }
    poe(1, H, 5, 9, (s, q) => { const m = ss(.35, .7, f3[s]), v = .86 + .24 * f6[s] + .05 * (a[s] - .5) + .1 * (H[s] - .5) - ra[s] * .3; tom(q, 1.02 - m * .02, 1 - m * .035, .96 - m * .06, v); q[3] = .86 + .12 * (g90[s] - .5); }); }
  { // pedra de campo: arredondada, cada uma de uma cor, junta funda com musgo
    sem = 33; const w = Object.assign(f12.map(v => v - .5), { k: .5 }), c = celulas(6, 7, .72, w), t = sorte(42, 91), H = new Float32Array(NN); for (let s = 0; s < NN; s++) { const e = c.e[s], p = ss(.03, .2, e); H[s] = p * (.45 + .4 * sqrt(min(1, e * 1.5)) + .16 * (t[c.id[s]][0] - .5)) + .22 * (f40[s] - .5) * p + .1 * f12[s]; }
    poe(2, H, 7, 10, (s, q) => { const k = t[c.id[s]], p = ss(.03, .13, c.e[s]), v = (.78 + .42 * k[0]) * (.86 + .3 * f40[s]) * mix(.5, 1, p), mu = (1 - p) * ss(.45, .6, f6[s]); tom(q, mix(.95, 1.08, k[1]) * (1 - .12 * mu), 1 + .06 * mu, mix(1.06, .9, k[1]) * (1 - .2 * mu), v); q[3] = mix(.95, .68 + .15 * f40[s], p); }); }
  { // bloco cortado: fiadas regulares para bases, chaminés e fonte
    sem = 47; const c = fiadas([1, .8, 1.1, .9, 1, .85], .27, f12, 9, 11), t = sorte(c.n, 17), H = new Float32Array(NN); for (let s = 0; s < NN; s++) { const p = ss(1.5, 9, c.e[s]); H[s] = p * (.72 + .16 * (t[c.id[s]][0] - .5)) + p * .3 * (f40[s] - .5) + .08 * f6[s] - p * .16 * ss(.62, .8, f12[s]); }
    poe(3, H, 7, 9, (s, q) => { const k = t[c.id[s]], p = ss(1, 6, c.e[s]), v = (.84 + .3 * k[0]) * (.84 + .32 * f40[s]) * mix(.52, 1, p); tom(q, mix(.96, 1.07, k[1]), 1, mix(1.05, .92, k[1]), v); q[3] = mix(.95, .66 + .2 * f40[s], p); }); }
  { // laje da praça: grande, gasta no meio, borda lascada
    sem = 59; const c = fiadas([1.05, .85, 1.15, .95], .3, f6, 26, 20), t = sorte(c.n, 29), H = new Float32Array(NN); for (let s = 0; s < NN; s++) { const k = t[c.id[s]], q = c.e[s] + (f40[s] - .5) * 10, p = ss(1, 9, q), lasca = ss(.6, .72, f12[s]) * ss(18, 4, c.e[s]); H[s] = p * (.7 + .2 * (k[0] - .5) + .14 * (k[2] - .5) * ((s & Q) / N - .5)) + p * .16 * (f12[s] - .5) + p * .16 * (f40[s] - .5) - lasca * .28 + (1 - p) * .12 * g90[s]; }
    poe(4, H, 7.5, 9, (s, q) => { const k = t[c.id[s]], p = ss(1, 7, c.e[s] + (f40[s] - .5) * 10), v = (.8 + .36 * k[0]) * (.82 + .28 * f12[s] + .16 * f40[s]) * mix(.5, 1, p), mu = (1 - p) * ss(.4, .55, f3[s]); tom(q, mix(.96, 1.07, k[1]) * (1 - .1 * mu), 1 + .06 * mu, mix(1.06, .91, k[1]) * (1 - .22 * mu), v); q[3] = mix(.96, .5 + .34 * f40[s], p); }); }
  const veio = (kx, ky, s0) => { sem = s0; const w = ruido(4, 2), a = ruido(kx, ky), b = ruido(kx * 3, ky * 2), o = new Float32Array(NN); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, x = (i + floor((w[s] - .5) * 46) + N) & Q, r = j * N + x; o[s] = .5 * a[r] + .3 * b[r] + .2 * abs(sin(a[r] * 16)); } return o; };
  { const v = veio(26, 3, 71), H = soma([v, .8], [g200, .05], [f6, .15]); poe(5, H, 5.5, 5, (s, q) => { const k = .72 + .5 * v[s] + .16 * (f6[s] - .5); tom(q, 1.03, 1, .93, k); q[3] = .84 - .22 * v[s]; }); } // madeira: veio ao longo de v
  { // tábuas lado a lado
    const v = veio(30, 3, 83), n = 6, t = sorte(n, 7), H = new Float32Array(NN), e = new Float32Array(NN); for (let s = 0; s < NN; s++) { const x = (s & Q) / N * n, f = x - floor(x), d = min(f, 1 - f); e[s] = ss(.015, .06, d); H[s] = e[s] * (.62 + .2 * (t[floor(x)][0] - .5)) + .28 * (v[s] - .4) * e[s]; } poe(6, H, 6.5, 7, (s, q) => { const k = t[floor((s & Q) / N * n)], b = (.8 + .34 * k[0]) * (.72 + .5 * v[s]) * mix(.42, 1, e[s]); tom(q, 1.03, mix(.96, 1.02, k[1]), mix(.88, .99, k[1]), b); q[3] = .86 - .2 * v[s]; }); }
  { // telha em escama: 6 fiadas de 6, ponta redonda para baixo (v cresce para cima do telhado)
    const n = 6, t = sorte(n * n, 41), H = new Float32Array(NN), id = new Int16Array(NN), bd = new Float32Array(NN); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, x = i / N * n, y = j / N * n; let alt = 0, q = 0, b = 0; const r0 = floor(y); for (let l = r0 + 1; l >= r0 - 1; l--) { const X = x + (((l % 2) + 2) % 2 ? .5 : 0), c = floor(X), f = X - c - .5, py = y - l, ponta = .46 - sqrt(max(0, .235 - f * f)) * .92, d = py - ponta + (abs(f) > .485 ? -.5 : 0); if (d > 0 && py < 1.5) { const k = t[(((l % n) + n) % n) * n + ((c % n) + n) % n]; alt = .86 - .34 * py + .16 * (k[2] - .5) - .5 * f * f; q = (((l % n) + n) % n) * n + ((c % n) + n) % n; b = min(1, d / .1) * ss(.5, .43, abs(f)); break; } } H[s] = alt * mix(.75, 1, b) + .07 * f40[s]; id[s] = q; bd[s] = b; }
    poe(7, H, 7, 12, (s, q) => { const k = t[id[s]], v = (.74 + .46 * k[0]) * (.86 + .26 * f40[s]) * mix(.72, 1, bd[s]) * (.62 + .5 * H[s]); tom(q, mix(.98, 1.05, k[1]), 1, mix(1.05, .94, k[1]), v); q[3] = .5 + .28 * f12[s] + .1 * k[2]; }); }
  { // palha: feixes compridos em camadas
    sem = 97; const a = ruido(110, 5), b = ruido(230, 9), c = ruido(22, 2), H = new Float32Array(NN); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, y = j / N * 3 + (a[s] - .5) * .5 + (c[s] - .5) * .5, f = y - floor(y); H[s] = .3 * a[s] + .28 * b[s] + .22 * c[s] + .34 * (1 - f) * ss(0, .1, f); } poe(8, H, 7, 9, (s, q) => { const v = .5 + .5 * a[s] + .32 * b[s] + .3 * (H[s] - .5); tom(q, 1.06, .98, mix(.72, .92, c[s]), v); q[3] = .92; }); }
  // pinceladas em ordem: a de cima cobre a de baixo
  const pincel = (n, s0, f) => { sem = s0; const H = new Float32Array(NN), A = new Float32Array(NN), Bz = new Float32Array(NN); for (let i = 0; i < n; i++) f(i / n, (x, y, h, a, b) => { const s = ((floor(y) & Q) * N) + (floor(x) & Q); if (h > H[s] - .06) { H[s] = h; A[s] = a; Bz[s] = b; } }); return { H, A, B: Bz }; };
  { // grama rasteira
    const p = pincel(15000, 111, (k, pt) => { const x = R() * N, y = R() * N, a = R() * 6.283, l = 9 + R() * 17, c = R(), w = 1.1 + R() * 1.2, cx = (R() - .5) * .06, z = .12 + .72 * k * R(); for (let i = 0; i < l; i++) { const q = i / l, X = x + cos(a + i * cx) * i, Y = y + sin(a + i * cx) * i, g = w * (1 - q * .8); for (let o = -g; o <= g; o += .8) pt(X - sin(a) * o, Y + cos(a) * o, z + .22 * q - abs(o) * .03, q, c); } }); const H = p.H;
    poe(9, H, 3.2, 8, (s, q) => { const v = .5 + .42 * p.A[s] + .5 * H[s] + .24 * (f6[s] - .5), c = p.B[s]; tom(q, mix(.82, 1.16, c * .7 + .3 * f3[s]), 1, mix(.92, .72, c), v); q[3] = .8 - .16 * p.A[s]; }); }
  { // terra batida com seixos
    sem = 131; const c = celulas(20, 20, .95), t = sorte(400, 53), H = new Float32Array(NN), P = new Float32Array(NN), so = ruido(200), gr = fbm(24); for (let s = 0; s < NN; s++) { const k = t[c.id[s]], r = (.1 + .26 * k[2]) * (.8 + .5 * f12[s]), p = k[0] > .74 ? ss(r, r * .45, c.d1[s]) : 0; P[s] = p; H[s] = .34 * f6[s] + .28 * gr[s] + .1 * so[s] + p * (.13 + .06 * k[1]); }
    poe(10, H, 5, 7, (s, q) => { const k = t[c.id[s]], p = P[s], v = mix(.76 + .26 * f12[s] + .2 * gr[s], .9 + .34 * k[1], p * .8); tom(q, mix(1.02, 1, p), mix(.985, 1, p), mix(.92, 1.12, p), v); q[3] = mix(.95, .7, p); }); }
  { // folhagem: folhinhas sobrepostas com nervura
    const p = pincel(4200, 151, (k, pt) => { const x = R() * N, y = R() * N, a = R() * 6.283, l = 15 + R() * 15, w = l * .3, c = R(), z = .15 + .68 * k; for (let i = 0; i < l; i += .8) { const q = i / l, g = w * sin(PI * pow(q, .8)); for (let o = -g; o <= g; o += .8) pt(x + cos(a) * i - sin(a) * o, y + sin(a) * i + cos(a) * o, z + .13 * sin(PI * q) - .09 * abs(o) / (g + .1) - (abs(o) < .9 ? .05 : 0), abs(o) < .9 ? 1 : .4 * q, c); } }); const H = p.H;
    poe(11, H, 5, 12, (s, q) => { const c = p.B[s], v = (.42 + .72 * H[s]) * (.86 + .3 * c) * (1 + .12 * p.A[s]); tom(q, mix(.86, 1.12, c), 1, mix(1, .78, c), v); q[3] = .62 + .1 * c; }); }
  { // tecido
    const H = new Float32Array(NN); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, a = abs(sin(i / N * PI * 40)), b = abs(sin(j / N * PI * 40)), t = (floor(i / N * 40) + floor(j / N * 40)) % 2; H[s] = (t ? a * .6 + b * .25 : b * .6 + a * .25) + .2 * f12[s]; } poe(12, H, 1.7, 5, (s, q) => { tom(q, 1, 1, 1, .8 + .24 * H[s] + .1 * f12[s]); q[3] = .93; }); }
  { // rocha: planos quebrados e fendas
    sem = 171; const w = Object.assign(f6.map(v => v - .5), { k: 1.5 }), c = celulas(5, 5, .9, w), t = sorte(25, 77), H = new Float32Array(NN); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = j * N + i, k = t[c.id[s]]; H[s] = .5 + .5 * (k[0] - .5) * ss(0, .16, c.e[s]) + .4 * (f12[s] - .5) + .22 * (f40[s] - .5) - .22 * (1 - ss(0, .05, c.e[s])); } poe(13, H, 6, 12, (s, q) => { const k = t[c.id[s]], v = .72 + .16 * k[1] + .3 * f12[s] + .22 * f40[s]; tom(q, mix(.97, 1.05, f3[s]), 1, mix(1.04, .94, f3[s]), v); q[3] = .78 + .14 * f40[s]; }); }
  return { cor, rel };
}
// ================================================================ 2. luz e texturas dentro dos materiais
let T, ren, arr = null, tex2 = false; const SOL = [.62, .62, .34].map(v => v / hypot(.62, .62, .34));
const PR = { x: -52, z: -8, lado: 84, n: 512 }; // quadrado do mapa da praça
const U = { gCor: { value: null }, gRel: { value: null }, gMapa: { value: null }, gChao: { value: null }, gFolha: { value: null }, gK: { value: null }, gLamp: { value: null }, gCeu: { value: null }, gHor: { value: null }, gSolC: { value: null }, gT: { value: 0 }, gRelK: { value: 1 }, gRe: { value: 1 }, gMini: { value: null }, gVP: { value: null } };
const GL_REFLEXO = `uniform sampler2D gMini;uniform mat4 gVP;uniform float gRe;
vec4 gReflexo(vec3 w,vec3 r){float s=.3,m=0.;for(int i=0;i<10;i++){vec4 q=gVP*vec4(w+r*s,1.);if(q.w<.15)break;vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;vec4 c=texture2D(gMini,u);float z=-log(max(1.-c.a*.996,.004))*25.;if(z<q.w&&q.w-z<s*.55+.35){vec2 b=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12),1.-u);return vec4(c.rgb,b.x*b.y);}s*=1.6;}return vec4(0.);}`;
const GL_COMUM = GL_REFLEXO + `uniform sampler2D gMapa;uniform vec4 gK;uniform vec3 gLamp,gCeu,gHor,gSolC;uniform float gT;varying vec3 vGW;
vec3 gLuzCeu(vec3 d){float s=max(dot(d,vec3(${SOL.map(v => v.toFixed(4))})),0.);return mix(gHor*.42,mix(gHor,gCeu,smoothstep(-.05,.65,d.y)),smoothstep(-.45,.05,d.y))+gSolC*(s*s*s*s*s*s*.22);}
vec4 gNoMapa(vec3 w){vec2 u=(w.xz-vec2(${(PR.x - PR.lado / 2).toFixed(1)},${(PR.z - PR.lado / 2).toFixed(1)}))/${PR.lado.toFixed(1)};vec2 b=smoothstep(0.,.06,u)*smoothstep(0.,.06,1.-u);vec4 m=texture2D(gMapa,u);m.rgb*=b.x*b.y;return m;}`;
const GL_TEX = `uniform highp sampler2DArray gCor,gRel;uniform float gRelK;
vec3 gRelevo(vec3 n,vec2 st,vec2 r,float k){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 a=dFdx(st),b=dFdy(st);vec3 N=normalize(n),S=cross(q1,N)*a.x+cross(N,q0)*b.x,V=cross(q1,N)*a.y+cross(N,q0)*b.y;float d=max(dot(S,S),dot(V,V)),e=d>0.?inversesqrt(d):0.;r=(r*2.-1.)*k*gRelK;return normalize(S*e*r.x+V*e*r.y+N*sqrt(max(.05,1.-dot(r,r))));}`;
/* o.tex: usa o atributo tx (u, v, camada); o.chao: código GLSL próprio do terreno; o.corpo: personagem (grão fino pelo próprio corpo) */
function veste(s, o = {}) {
  for (const k in U) s.uniforms[k] = U[k];
  const tx = tex2 && o.tex, cp = tex2 && o.corpo;
  let v = s.vertexShader, f = s.fragmentShader;
  v = 'varying vec3 vGW;' + (tx ? 'attribute vec3 tx;varying vec3 vTx;' : '') + (cp ? 'varying vec3 vGP,vGN;' : '') + '\n' + v;
  v = v.replace('#include <project_vertex>', '#include <project_vertex>\nvGW=cameraPosition+(mvPosition.xyz)*mat3(viewMatrix);' + (tx ? 'vTx=tx;' : '') + (cp ? 'vGP=position;vGN=normal;' : ''));
  f = GL_COMUM + (tx ? 'varying vec3 vTx;' : '') + (cp ? 'varying vec3 vGP,vGN;' : '') + '\n' + f;
  if (tex2 && (tx || cp || o.chao)) f = f.replace('#include <common>', '#include <common>\n' + 'float gCav=1.,gAsp=-1.,gFu=0.,gPl=0.,gPo=0.;vec3 gR3=vec3(.5);\n').replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>').replace('void main() {', GL_TEX + '\nvoid main() {');
  else f = f.replace('#include <common>', '#include <common>\nfloat gCav=1.,gAsp=-1.,gFu=0.,gPl=0.,gPo=0.;');
  if (tx) { f = f.replace('#include <color_fragment>', `#include <color_fragment>
vec3 gT3=vec3(vTx.xy,floor(vTx.z+.5)-1.);vec4 gR4=vec4(.5,.5,.8,1.),c=vec4(.5);if(gT3.z>13.5){if(gRe>0.){vec3 vv=normalize(vGW-cameraPosition),gn=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)))*mat3(viewMatrix),rf=refract(vv,gn,.7);vec3 p1=vGW+rf*.18,p2=vGW+rf*.5;float f1=texture(gCor,vec3((p1.xy+p1.z)*.9,13.)).a,f2=texture(gCor,vec3((p2.zy-p2.x)*.55,13.)).a,fn=pow(1.-clamp(-dot(vv,gn),0.,1.),3.);float ve=smoothstep(.52,.62,f1)*.55+smoothstep(.5,.7,f2)*.5;diffuseColor.rgb*=mix(.38,1.35,ve)+.25*max(rf.y,0.);vec3 rr=reflect(vv,gn);diffuseColor.rgb=mix(diffuseColor.rgb,gLuzCeu(rr)*max(gK.y,.3)*.8+diffuseColor.rgb*.3,fn*.7);gAsp=.12;}}else if(gT3.z>-.5){c=texture(gCor,gT3);gR4=texture(gRel,gT3);diffuseColor.rgb*=c.rgb*2.;gCav=gR4.a;gAsp=gR4.b;}
if(gRe>0.&&gT3.z>.5&&gT3.z<8.5&&(gT3.z<4.5||gT3.z>6.5)){vec3 ws=texture(gCor,vec3((vGW.xz+vGW.zx*.4)*vec2(.55,.55)+vec2(0.,vGW.y*.07),1.)).rgb*2.;vec4 wg=texture(gCor,vec3(vGW.xz*.13+vGW.y*vec2(.13,.09),1.));vec3 gn=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)))*mat3(viewMatrix);float pd=1.-abs(gn.y),man=smoothstep(.86,1.16,wg.g*2.);
if(gT3.z<1.5){diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.55,.47),pd*clamp((1.1-ws.g)*1.6+(.4-man)*.35,0.,.75));}else if(gT3.z<3.5||gT3.z>6.5){float mu=smoothstep(.55,.95,man*.8+(.5-c.a)*1.1+max(gn.y,0.)*.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.1,.035)*(.5+c.g*2.),mu*.6);diffuseColor.rgb*=mix(1.08,.74,man);}}
float gMu=0.,gRo=step(12.5,gT3.z)*step(gT3.z,13.5),gMa=step(4.5,gT3.z)*step(gT3.z,6.5);vec4 gR5=vec4(.5,.5,.8,1.);if(gRe>0.&&gRo+gMa>.5){vec3 t2=vec3(vTx.xy*vec2(3.1,gMa>.5?1.7:3.1)+.37,gT3.z);vec4 c2=texture(gCor,t2);gR5=texture(gRel,t2);diffuseColor.rgb*=mix(1.,c2.g*2.,.7);gCav*=mix(1.,gR5.a,.6);
if(gRo>.5){float lu=dot(diffuseColor.rgb,vec3(.3,.55,.15));vec2 pw=vGW.xz*.21+vGW.y*vec2(.17,.11);vec3 mz=texture(gCor,vec3(pw,1.)).rgb*2.;diffuseColor.rgb=mix(diffuseColor.rgb,lu*mix(vec3(.86,.88,.92),vec3(1.12,.98,.82),smoothstep(.85,1.15,mz.g)),.72);
vec3 gn=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)))*mat3(viewMatrix);float gx=texture(gCor,vec3(vGW.xz*.9,9.)).a,mk=texture(gCor,vec3(vGW.zx*.37,1.)).g*2.;gMu=smoothstep(.35,.75,gn.y*.75+(mk-1.)*1.5+(gx-.5)*.5)*step(-.5,vB);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.085,.022)*(.45+1.5*gx)*(lu*1.6+.55),gMu*.9);gCav=mix(gCav,.55+.45*gx,gMu);
float lq=smoothstep(.2,.1,distance(fract(vTx.xy*2.3+mz.rg*.3),vec2(.5)))*smoothstep(1.02,1.12,mz.r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.35,.24)*(.6+c2.g),lq*.55*(1.-gMu));gAsp=mix(gAsp,.95,gMu);}}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gRelK>0.){float fo=1.+gRe*(gRo*.5+gMa*.6);normal=gRelevo(normal,vTx.xy,(gR4.xy-.5)*fo*.8*(1.-gMu*.7)+.5,1.);if(gRe>0.&&gRo+gMa>.5)normal=gRelevo(normal,vTx.xy,(gR5.xy-.5)*.6*(1.-gMu)+.5,1.);}'); }
  if (o.chao && tex2) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 r=(gR3.xy*2.-1.)*gRk*gRelK;normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz);}');
  if (cp) f = f.replace('#include <normal_fragment_maps>', o.corpo).replace('void main() {', 'void main() {\n');
  f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(gAsp>=0.)roughnessFactor=gAsp;');
  f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 wn=normalize(normal)*mat3(viewMatrix),vd=normalize(cameraPosition-vGW);vec4 mp=gNoMapa(vGW);float al=max(0.,vGW.y-mp.a*8.);
float oc=${o.chao || o.rente ? 'mp.r*.62+mp.g*.5' : 'max(0.,mp.r*1.5-al)*.42+max(0.,mp.g*2.4-al)*.17'};float ao=clamp(1.-oc*gK.x,.3,1.)*mix(1.,gCav,.85);
float lm=(1.-exp(-mp.b*1.5))*${o.chao ? '1.' : 'exp(-max(0.,al-1.6)*.55)*(.55+.45*clamp(1.-wn.y*.5,0.,1.))'};
reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*ao*mix(1.,.62,gK.y)+diffuseColor.rgb*RECIPROCAL_PI*(gLuzCeu(wn)*gK.y*1.95*ao+gLamp*lm*gK.z*mix(1.,gCav,.6));
${o.chao ? 'reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15))*vec3(1.12,.8,1.75),.34*gK.y*(1.-.6*gRe));' : ''}
reflectedLight.directDiffuse*=mix(1.,ao,.32)*mix(1.,gCav,.35);
float fr=pow(1.-clamp(dot(wn,vd),0.,1.),5.),li=1.-material.specularRoughness;reflectedLight.indirectSpecular+=gLuzCeu(reflect(-vd,wn))*(.035+fr*.5)*li*li*ao*gK.y*1.5;reflectedLight.directSpecular*=mix(1.,gCav,.7);
if(gRe>0.&&gK.y>0.){vec2 nu=(vGW.xz-vGW.y*vec2(1.,.55))*.085+vec2(gT*.045,gT*.02);float nv2=sin(nu.x+sin(nu.y*1.3)*1.4)+.6*sin(nu.y*1.7-nu.x*.8+sin(nu.x*2.1)*.9)+.25*sin(nu.x*4.1+nu.y*3.3);float ns=1.-.5*smoothstep(.45,1.15,nv2)*gK.y;reflectedLight.directDiffuse*=ns;reflectedLight.directSpecular*=ns;}
reflectedLight.directDiffuse*=vec3(1.)+vec3(.42,.36,.26)*gRe*gK.y;reflectedLight.indirectDiffuse*=1.-.32*gRe*gK.y;
${o.chao ? `if(gPo>.01){vec3 nr=normalize(vec3(sin(vGW.x*7.+vGW.z*3.)*.008,1.,sin(vGW.z*8.-vGW.x*2.)*.008)),rr=reflect(-vd,nr);float dv=length(cameraPosition-vGW),fz=.06+.94*pow(1.-clamp(dot(nr,vd),0.,1.),3.2);vec4 q=gReflexo(vGW+vec3(0.,.03,0.),rr);vec3 e=mix(gLuzCeu(rr)*max(gK.y,.18),q.rgb*q.rgb*.95,q.a);reflectedLight.indirectSpecular+=e*fz*gPo;reflectedLight.directDiffuse*=1.-.6*gPo;reflectedLight.indirectDiffuse*=1.-.5*gPo;}` : ''}
${tx ? `if(gT3.z>3.5&&gT3.z<4.5&&wn.y>.8&&gRe>0.){float dv=length(cameraPosition-vGW);if(dv<30.){vec2 pq=vGW.xz*.13;float po=smoothstep(.98,1.12,texture(gCor,vec3(pq,1.)).g*2.);vec3 nr=normalize(mix(wn,vec3(0.,1.,0.),.55+.43*po)),rr=reflect(-vd,nr);float fz=.05+.95*pow(1.-clamp(dot(nr,vd),0.,1.),4.);vec4 q=gReflexo(vGW+vec3(0.,.03,0.),rr);vec3 e=mix(gLuzCeu(rr)*.8,q.rgb*q.rgb*.9,q.a);float kk=mix(.35*gCav*li,1.,po)*fz*(1.-smoothstep(18.,30.,dv))*gRe;reflectedLight.directDiffuse*=1.-.35*po*gRe;reflectedLight.indirectDiffuse*=1.-.35*po*gRe;reflectedLight.indirectSpecular+=e*kk*ao;}}` : ''}${cp ? `${o.gente ? 'reflectedLight.indirectDiffuse*=1.+(.35+.75*gPl)*gRe*gK.y;reflectedLight.directDiffuse*=1.+.35*gPl*gRe;' : ''}
{ float nv=clamp(dot(wn,vd),0.,1.),nl=dot(wn,vec3(${SOL.map(v => v.toFixed(4))})),wr=max(0.,(nl+.4)/1.4)-max(0.,nl),tr=pow(max(0.,dot(-vd,vec3(${SOL.map(v => v.toFixed(4))}))),2.)*(1.-nv);
reflectedLight.directDiffuse+=diffuseColor.rgb*gSolC*gRe*gK.y*gPl*(wr*wr*vec3(.5,.2,.13)*1.6+tr*vec3(.6,.34,.24));
reflectedLight.indirectDiffuse+=(diffuseColor.rgb*.75+.04)*gLuzCeu(wn)*pow(1.-nv,2.5)*gRe*gFu*1.5*ao; }` : ''} }`);
  s.vertexShader = v; s.fragmentShader = f; return s; }

// personagens: grão fino pelo próprio corpo (trama no pano, poro no bicho), sem tocar em rosto, casca polida nem brilho; contorno quente do lado do sol e frio do outro
function corpo(s, gente) {
  if (gente) s.fragmentShader = 'uniform vec3 uPele,uCab;\n' + s.fragmentShader;
  veste(s, { gente, corpo: `#include <normal_fragment_maps>
{ vec3 w=abs(normalize(vGN));vec2 q=w.x>w.y&&w.x>w.z?vGP.zy:w.y>w.z?vGP.xz:vGP.xy;float k=(1.-smoothstep(${gente ? '.06,.2' : '.12,.4'},vAux.y))*(1.-min(vAux.x*2.,1.));
${gente ? 'vec3 cd=normalize(vColor+.001),cp=normalize(uPele+.001);k*=smoothstep(.06,.16,distance(cd,cp));vec3 gu=vec3(q*11.,12.);' : 'float cs=smoothstep(.12,.35,vAux.y)*(1.-smoothstep(.6,.68,vAux.y))*(1.-min(vAux.x*2.,1.));vec3 gu=vec3(q*(cs>.5?1.25:1.5),1.);k=max(k*.8,cs);'}
if(k>.02){vec4 r=texture(gRel,gu);normal=gRelevo(normal,gu.xy,r.xy,k*${gente ? '.5' : '.8'});gCav=mix(1.,r.a,k*.9);float gl=texture(gCor,gu).g*2.;diffuseColor.rgb*=mix(1.,gl,k*${gente ? '.35' : '.6*(1.-gRe*(1.-cs))'});}
${gente ? `float pe=(1.-smoothstep(.06,.16,distance(cd,cp)))*(1.-min(vAux.x*2.,1.))*gRe;gPl=pe;if(pe>.1){vec3 gv=vec3(q*9.,1.);normal=gRelevo(normal,gv.xy,texture(gRel,gv).xy,pe*.22);gAsp=.52;}
float lc=dot(uCab,vec3(.33)),cb=(1.-smoothstep(.16,.3,distance(cd,normalize(uCab+.001))))*(1.-smoothstep(lc*2.+.02,lc*3.+.04,dot(vColor,vec3(.33))))*(1.-smoothstep(.3,.5,vAux.y))*(1.-min(vAux.x*2.,1.))*gRe;
if(cb>.1){vec3 gv=vec3(q*vec2(5.2,2.),8.);vec4 rh=texture(gRel,gv),ch=texture(gCor,gv);normal=gRelevo(normal,gv.xy,rh.xy,cb*.9);diffuseColor.rgb*=mix(1.,.35+.85*ch.g*2.,cb);gCav=mix(gCav,rh.a*rh.a,cb);gAsp=mix(.5,.36,ch.a);}
else if(pe<.1&&gRe>0.){float kv=(1.-smoothstep(.2,.5,vAux.y))*(1.-min(vAux.x*2.,1.));vec3 g1=vec3(q*vec2(1.5,2.6)+.2,0.),g2=vec3(q*vec2(3.2,3.9)+.6,1.);vec4 r1=texture(gRel,g1),r2=texture(gRel,g2);float couro=smoothstep(.1,.25,(cd.r-max(cd.g,cd.b)));
normal=gRelevo(normal,g1.xy,(r1.xy-.5)*3.+.5,kv*.5);normal=gRelevo(normal,g2.xy,r2.xy,kv*mix(.45,.8,couro));float gs=texture(gCor,g2).g*2.;diffuseColor.rgb*=mix(1.,gs*gs,kv*mix(.4,.75,couro));gCav*=mix(1.,r1.a*r2.a,kv*.8);if(kv>.5)gAsp=mix(.88,.42+.3*(1.-gs*.6),couro);}` : `gFu=(1.-smoothstep(.05,.16,vAux.y))*(1.-min(vAux.x*2.,1.))*gRe;gPl=.55*gRe;
if(gFu>.02){vec2 on=vec2(sin(q.y*9.+q.x*4.),0.)*.012;vec3 gp=vec3((q+on)*vec2(2.1,1.5),8.);vec4 rp=texture(gRel,gp),cq=texture(gCor,gp);float nv=dot(normalize(vNormal),normalize(vViewPosition)),fio=cq.g*2.;
if(nv<.3&&cq.a<(.3-nv)*2.1*gFu)discard;normal=gRelevo(normal,gp.xy,rp.xy,gFu*.75);diffuseColor.rgb*=mix(1.,.5+.55*fio,gFu*.85);gCav=mix(gCav,rp.a,gFu*.7);gAsp=mix(.72,.6,fio*.5);}`} }` });
  s.fragmentShader = s.fragmentShader.replace('uRim*rim*', 'mix(uRim*1.15,gSolC*.5,smoothstep(-.1,.7,dot(normal,(viewMatrix*vec4(${SOL.map(v => v.toFixed(3))},0.)).xyz)))*rim*gRimK*'.replace('${SOL.map(v => v.toFixed(3))}', SOL.map(v => v.toFixed(3)).join())).replace('float rim=', 'float gRimK=1.;float rim='); }

const CASCAS = 8;
function pelagem(T, corpoM, base, nao, curto) { const m0 = corpoM.material, m = m0.clone(), cab = m0.onBeforeCompile; const nc = { value: CASCAS }; m.skinning = true; m.customProgramCacheKey = () => 'pelagem'; m.onBeforeCompile = s => { cab(s); s.uniforms.uCas = nc;
  s.vertexShader = 'attribute float pel;uniform float uCas;varying float vH,vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=(uCas-float(gl_InstanceID))/uCas;{float pl=(1.-smoothstep(.05,.16,aux.y))*(1.-min(aux.x*2.,1.));float cp=.056*pel*pl*(1.-smoothstep(7.,11.,length(modelViewMatrix[3].xyz)));vec3 tb=vec3(sin(position.y*13.+position.z*7.)*.45,-1.,-.35+sin(position.x*11.)*.4);transformed+=(normal*vH+tb*vH*vH*.5)*cp;vL=cp;}');
  s.fragmentShader = 'varying float vH,vL;\n' + s.fragmentShader.replace('void main() {', 'float fk=0.;\nvoid main() {{vec3 w=abs(vGN);vec2 q=w.x>w.y&&w.x>w.z?vGP.zy:w.y>w.z?vGP.xz:vGP.xy;if(gRe<.5||vAux.y>.13||vL<.003)discard;vec2 fq=(q+vec2(sin(q.y*21.),cos(q.x*19.))*.006)*125.,fi=floor(fq);float fh=fract(sin(dot(fi,vec2(12.9898,78.233)))*43758.5453),fz=fract(fh*57.31);fk=fz;vec2 fc=fract(fq)-.5-(vec2(fk,fract(fh*91.7))-.5)*.5;float alto=.45+.55*fh,df=length(fc)*(1.-.75*smoothstep(.35,1.1,length(fwidth(fq))));if(vH>alto||df>.62*(1.-vH/alto)+.1)discard;}').replace('if(nv<.3&&cq.a<(.3-nv)*2.1*gFu)discard;', 'diffuseColor.rgb*=mix(.62,1.55,vH)*(.82+.4*fk);').replace('gCav=mix(gCav,rp.a,gFu*.7);', 'gCav=mix(.6,1.,vH);'); };
  const n = new T.InstancedBufferGeometry(), at = corpoM.geometry.attributes, a = at.aux.array, k = at.skinIndex.array, ix = base.index.array, l = []; for (let i = 0; i < ix.length; i += 3) if (a[ix[i] * 2 + 1] < .16 && a[ix[i] * 2] < .4 && !nao[k[ix[i] * 4]]) l.push(ix[i], ix[i + 1], ix[i + 2]); n.setIndex(l); { const e = new Float32Array(a.length / 2); for (let i = 0; i < e.length; i++) e[i] = curto[k[i * 4]] ? .42 : 1; /* perto de olho, bico, brasão e joia o pelo encurta até sumir */ const P = at.position.array, B = {}; for (let i = 0; i < e.length; i++) if (a[i * 2 + 1] > .17 || a[i * 2] > .12) (B[k[i * 4]] || (B[k[i * 4]] = [])).push(i); for (const b in B) { const L = B[b], s = max(1, floor(L.length / 500)); B[b] = L.filter((_, i) => i % s === 0); } for (let i = 0; i < e.length; i++) { const L = B[k[i * 4]]; if (!L || a[i * 2 + 1] > .17) continue; let m = 1; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; for (const j of L) { const X = P[j * 3] - x, Y = P[j * 3 + 1] - y, Z = P[j * 3 + 2] - z, d = X * X + Y * Y + Z * Z; if (d < m) m = d; } e[i] *= ss(.012, .075, sqrt(m)); } n.setAttribute('pel', new T.BufferAttribute(e, 1)); } for (const q in at) n.setAttribute(q, at[q]); n.instanceCount = n._maxInstanceCount = CASCAS; n.boundingSphere = base.boundingSphere;
  const o = new T.SkinnedMesh(n, m); o.bind(corpoM.skeleton, corpoM.bindMatrix); o.receiveShadow = true; o.name = 'pelo'; const pv = new T.Vector3(), pc = new T.Vector3(); let faixa = 0; /* de longe, menos camadas (com margem, para não ficar trocando na divisa); desligado, nenhuma */ o.onBeforeRender = (re, ce, ca) => { const d = pv.setFromMatrixPosition(o.matrixWorld).distanceTo(pc.setFromMatrixPosition(ca.matrixWorld)); if (d < 4.4) faixa = 0; else if (d > 7.2) faixa = 2; else if ((d > 4.8 && d < 6.8) || (faixa === 0 && d > 4.8) || (faixa === 2 && d < 6.8)) faixa = 1; const c = !est.real || est.nivel < 2 || d > 11 ? 0 : est.poupa ? 4 : CASCAS - 2 * faixa; n.instanceCount = c; est.triPelo = (est.triPelo || 0) + l.length / 3 * c; nc.value = c || 1; }; return o; }

// ar: a névoa esquenta para o lado do sol e assenta nas partes baixas. Vale para todos os materiais do three
function ar(T_) { const C = T_.ShaderChunk, S = SOL.map((v, i) => i === 1 ? .12 : v), l = hypot(...S);
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float fogDepth;varying vec3 vNv;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\nfogDepth=-mvPosition.z;vNv=mvPosition.xyz*mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying float fogDepth;varying vec3 vNv;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
float fogFactor=1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth);
#else
float fogFactor=smoothstep(fogNear,fogFar,fogDepth);
fogFactor=max(fogFactor,(1.-exp(-max(0.,fogDepth-fogNear*.35)*.011))*(1.-smoothstep(-6.,7.,vNv.y))*step(20.,fogNear)*.8);
#endif
float fogS=pow(max(dot(normalize(vNv),vec3(${S.map(v => (v / l).toFixed(4))})),0.),5.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*(1.+vec3(.42,.2,.02)*fogS),fogFactor);
#endif`; }

// contas que o iPhone sente: sombra com 4 leituras (eram 16), luz pontual só onde ela chega, sol só na face virada para ele
function alivia(T_) { const C = T_.ShaderChunk, troca = (n, a, b) => { if (C[n].indexOf(a) < 0) return console.warn('grafico: trecho ausente em ' + n); C[n] = C[n].replace(a, b); };
  const k = C.shadowmap_pars_fragment, i = k.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = k.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i); if (i > 0 && j > i) C.shadowmap_pars_fragment = k.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
vec2 tx1=1./shadowMapSize,ps=shadowCoord.xy*shadowMapSize,c0=floor(ps)+.5,f=ps-c0,wa=.5*(.5-f)*(.5-f),wb=.75-f*f,wc=.5*(.5+f)*(.5+f),uv=c0*tx1;float z=shadowCoord.z;
shadow=wa.y*(wa.x*texture2DCompare(shadowMap,uv-tx1,z)+wb.x*texture2DCompare(shadowMap,uv+vec2(0.,-tx1.y),z)+wc.x*texture2DCompare(shadowMap,uv+vec2(tx1.x,-tx1.y),z))
+wb.y*(wa.x*texture2DCompare(shadowMap,uv+vec2(-tx1.x,0.),z)+wb.x*texture2DCompare(shadowMap,uv,z)+wc.x*texture2DCompare(shadowMap,uv+vec2(tx1.x,0.),z))
+wc.y*(wa.x*texture2DCompare(shadowMap,uv+vec2(-tx1.x,tx1.y),z)+wb.x*texture2DCompare(shadowMap,uv+vec2(0.,tx1.y),z)+wc.x*texture2DCompare(shadowMap,uv+tx1,z));
` + k.slice(j);
  const L = C.lights_fragment_begin, p = L.indexOf('getPointDirectLightIrradiance'), pf = L.indexOf('RE_Direct( directLight, geometry, material, reflectedLight );', p), d = L.indexOf('getDirectionalDirectLightIrradiance'), dm = L.indexOf(';', d) + 1, df = L.indexOf('RE_Direct( directLight, geometry, material, reflectedLight );', d), R_ = 'RE_Direct( directLight, geometry, material, reflectedLight );';
  if (p > 0 && d > pf && df > dm) C.lights_fragment_begin = L.slice(0, p) + 'if(pointLight.color.r+pointLight.color.g>.001&&distance(pointLight.position,geometry.position)<pointLight.distance){' + L.slice(p, pf) + R_ + '}' + L.slice(pf + R_.length, dm) + 'if(dot(geometry.normal,directLight.direction)>0.){' + L.slice(dm, df) + 'if(directLight.color.r+directLight.color.g+directLight.color.b>.0005){' + R_ + '}}' + L.slice(df + R_.length); }

// folhagem: a luz é calculada por vértice (cada tufo tem uma normal só) e o pixel só recorta a folha e lê a sombra
function folhagem(s) { for (const k in U) s.uniforms[k] = U[k];
  s.vertexShader = GL_COMUM.replace('varying vec3 vGW;', '') + '\n' + s.vertexShader.replace('#include <lights_lambert_vertex>', `#include <lights_lambert_vertex>
{ vec3 wn=normalize(transformedNormal)*mat3(viewMatrix);vec3 gw=cameraPosition+mvPosition.xyz*mat3(viewMatrix);vec4 mp=gNoMapa(gw);float al=max(0.,gw.y-mp.a*8.);float ao=clamp(1.-(max(0.,mp.r*1.5-al)*.42+max(0.,mp.g*2.4-al)*.17)*gK.x,.3,1.);
float lm=(1.-exp(-mp.b*1.5))*exp(-max(0.,al-1.6)*.55)*(.55+.45*clamp(1.-wn.y*.5,0.,1.));vIndirectFront=vIndirectFront*ao*mix(1.,.62,gK.y)+gLuzCeu(wn)*gK.y*1.95*ao+gLamp*lm*gK.z;
#if NUM_DIR_LIGHTS > 0
float tr=pow(max(0.,dot(normalize(mvPosition.xyz),directionalLights[0].direction)),3.);vLightFront=vLightFront*mix(1.,ao,.32)+directionalLights[0].color*tr*mix(.32,.75,gRe);
#endif
#ifdef DOUBLE_SIDED
vLightBack=vLightFront;vIndirectBack=vIndirectFront;
#endif
}`); return s; }

function criar(T_, r) { // chamado antes de qualquer material nascer
  alivia(T_);
  T = T_; ren = r; tex2 = !!(r.capabilities.isWebGL2 && T.DataTexture2DArray && r.getContext().getParameter(0x88FF) >= CAMADAS); if (/semtex/.test(location.search)) tex2 = false;
  ar(T); const v3 = (a, b, c) => new T.Color(a, b, c); U.gK.value = new T.Vector4(1, 1, 1, 0); U.gLamp.value = v3(1.7, .8, .27); U.gCeu.value = v3(.3, .26, .62); U.gHor.value = v3(.95, .5, .42); U.gSolC.value = v3(2.4, 1.5, .8);
  U.gVP.value = new T.Matrix4(); const vazio = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, T.RGBAFormat); vazio.needsUpdate = true; U.gMapa.value = U.gChao.value = U.gMini.value = vazio;
  if (tex2) { const an = min(4, r.capabilities.getMaxAnisotropy()); for (const k of ['gCor', 'gRel']) { const t = new T.DataTexture2DArray(null, N, N, CAMADAS); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = k === 'gCor' ? an : min(2, an); U[k].value = arr = t; } }
}
let prontas = null; // texturas desenhadas pelo Worker; enche() as entrega antes do primeiro quadro
function enche() { if (!tex2) return; const d = prontas || desenha(); prontas = null; for (const [k, a] of [['gCor', d.cor], ['gRel', d.rel]]) { const t = U[k].value; t.image.data = a; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; } }

// ================================================================ 3. mapa da praça: visto do alto
// r: algo encostado (perto), g: algo alto por perto, b: luz dos lampiões, a: altura do terreno / 8
let mapaT = null, altR = null;
function mapa(cena, terra, luzes, postes) {
  const n = PR.n, L = PR.lado, h = L / 2; if (!altR) altR = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const c = new T.OrthographicCamera(-h, h, h, -h, 1, 80), mt = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float y;void main(){float a=clamp((y+4.)/20.,0.,.999)*255.;gl_FragColor=vec4(floor(a)/255.,fract(a),0.,1.);}' });
  c.position.set(PR.x, 40, PR.z); c.up.set(0, 0, -1); c.lookAt(PR.x, 0, PR.z); c.updateMatrixWorld(); const cor = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha(), sm = ren.shadowMap.autoUpdate, s = new T.Scene(), dados = new Uint8Array(n * n * 4), pais = cena.map(o => [o, o.parent]); ren.shadowMap.autoUpdate = false;
  const malhas = []; for (const o of cena) o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.material && !m.material.isShaderMaterial && m.userData.fora !== 1) malhas.push(m); }); // desenha cópias soltas: não mexe na cena
  for (const m of malhas) { m.updateWorldMatrix(true, false); const k = new T.Mesh(m.geometry, mt); k.matrixAutoUpdate = false; k.matrix.copy(m.matrixWorld); k.frustumCulled = false; s.add(k); }
  ren.setClearColor(0, 0); const alvo = ren.getRenderTarget(); ren.setRenderTarget(altR); ren.clear(); ren.render(s, c); ren.readRenderTargetPixels(altR, 0, 0, n, n, dados); ren.setRenderTarget(alvo); ren.setClearColor(cor, al); ren.shadowMap.autoUpdate = sm; mt.dispose();
  const H = new Float32Array(n * n), G = new Float32Array(n * n), B = new Float32Array(n * n), A = new Float32Array(n * n), X = i => PR.x - h + (i + .5) / n * L;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (n - 1 - j) * n + i, s4 = k * 4, x = X(i), z = X(j) - PR.x + PR.z, t = A[j * n + i] = terra(x, z), y = dados[s4 + 3] ? (dados[s4] + dados[s4 + 1] / 255) / 255 * 20 - 4 : t; H[j * n + i] = lim((y - t - .06) * 1.6, 0, 1.6); G[j * n + i] = lim(y - t - .3, 0, 3) / 2.4; }
  const pinta = (D, x, z, r, f) => { const a = (x - PR.x + h) / L * n, b = (z - PR.z + h) / L * n, q = r / L * n; for (let j = max(0, floor(b - q)); j < min(n, b + q); j++) for (let i = max(0, floor(a - q)); i < min(n, a + q); i++) { const d = hypot(i + .5 - a, j + .5 - b) / q; if (d < 1) D[j * n + i] = f(D[j * n + i], d); } };
  for (const [x, z, r] of postes) pinta(H, x, z, r, (v, d) => max(v, 1.2)); for (const [x, z, r, k] of luzes) pinta(B, x, z, r, (v, d) => { const q = 1 - d; return v + k * q * q * (1.2 - .2 * q); });
  const bl = (D, r) => { const t = new Float32Array(n * n), o = new Float32Array(n * n), w = 1 / (2 * r + 1), I = i => i < 0 ? 0 : i >= n ? n - 1 : i; for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i <= r; i++) s += D[j * n + I(i)]; for (let i = 0; i < n; i++) { t[j * n + i] = s * w; s += D[j * n + I(i + r + 1)] - D[j * n + I(i - r)]; } } for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[I(j) * n + i]; for (let j = 0; j < n; j++) { o[j * n + i] = s * w; s += t[I(j + r + 1) * n + i] - t[I(j - r) * n + i]; } } return o; };
  const P = bl(bl(H, 1), 2), F = bl(bl(G, 6), 7), o = new Uint8Array(n * n * 4); sem = 9; for (let i = 0; i < n * n; i++) { o[i * 4] = lim(P[i] / 1.6 + (R() - .5) / 255) * 255; o[i * 4 + 1] = lim(F[i] + (R() - .5) / 255) * 255; o[i * 4 + 2] = lim(B[i]) * 255; o[i * 4 + 3] = lim(A[i] / 8) * 255; }
  if (!mapaT) { mapaT = new T.DataTexture(o, n, n, T.RGBAFormat); mapaT.minFilter = mapaT.magFilter = T.LinearFilter; U.gMapa.value = mapaT; } else mapaT.image.data = o; mapaT.needsUpdate = true; }

// ================================================================ 4. imagem final
let alvo = null, ao1, ao2, ra1, ra2, mini, mA, mAb, mR1, mR2, mM, vaz1, solV = null, b1, b2, b3, quad, cq, mD, mB, mF, larg = 0, alt = 0, ms = -1;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
function prepara(w, h, m) {
  if (!quad) { cq = new T.Camera(); quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const S = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 p;' + f, uniforms: Object.assign({ a: { value: null }, p: { value: new T.Vector2() } }, u), depthTest: false, depthWrite: false, toneMapped: false });
    mD = S('void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 q=texture2D(a,u+o*p).rgb;float l=dot(q,vec3(.3,.55,.15)),m=max(q.r,max(q.g,q.b));c+=q*smoothstep(.8,1.05,mix(l,m,.3));}gl_FragColor=vec4(c*.25,1.);}');
    mB = S('void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+p*1.3846).rgb+texture2D(a,u-p*1.3846).rgb)*.316;c+=(texture2D(a,u+p*3.2308).rgb+texture2D(a,u-p*3.2308).rgb)*.0702;gl_FragColor=vec4(c,1.);}');
    const Z = 'uniform vec4 pj;uniform vec2 px;float Z(vec2 v){v=clamp(v,vec2(.001),vec2(.999));float d=texture2D(a,v).r;return pj.z*pj.w/(pj.w-d*(pj.w-pj.z));}', up = () => ({ pj: { value: new T.Vector4() }, px: { value: new T.Vector2() } });
    // sombra de contato: 8 leituras em espiral, girando de ponto em ponto; o segundo passe junta 16 pontos sem passar de um objeto para outro
    mA = S(Z + `vec3 P(vec2 v){v=clamp(v,vec2(.001),vec2(.999));float z=Z(v);return vec3((v*2.-1.)*pj.xy*z,-z);}void main(){vec2 u=clamp((floor(gl_FragCoord.xy)*2.+.5)*px,px*1.5,1.-px*1.5);vec3 c=P(u);float z=-c.z;if(z>55.){gl_FragColor=vec4(1.,1.-exp(-z/25.),0.,1.);return;}vec3 l=c-P(u-vec2(px.x,0.)),r=P(u+vec2(px.x,0.))-c,b=c-P(u-vec2(0.,px.y)),t=P(u+vec2(0.,px.y))-c,n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
float R=min(.85,.16*z);vec2 rr=min(vec2(R)/(z*2.*pj.xy),vec2(.2));float f=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,s=0.;for(int i=0;i<8;i++){float a1=f+float(i)*2.4,q=(float(i)+.6)/8.;vec3 v=P(u+vec2(cos(a1),sin(a1))*rr*q)-c;float d=dot(v,v);s+=max(0.,dot(v,n)-.012-.004*z)/sqrt(d+.0004)*max(0.,1.-d/(R*R*1.25));}
float o=1.-clamp(s*.34,0.,.66);gl_FragColor=vec4(mix(o,1.,smoothstep(28.,55.,z)),1.-exp(-z/25.),0.,1.);}`, up());
    mAb = S(`uniform vec2 px;void main(){vec2 c=texture2D(a,u).rg;float s=0.,w=0.;for(int i=0;i<16;i++){vec2 o=vec2(mod(float(i),4.)-1.5,floor(float(i)*.25)-1.5);vec2 q=texture2D(a,u+o*px).rg;float k=max(.001,1.-abs(q.g-c.g)*45.);s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, up());
    // raios de sol: só o céu perto do sol brilha; o que está na frente recorta os fachos
    mR1 = S(Z + `uniform sampler2D cor;uniform vec2 so;uniform float asp;void main(){vec2 d=(so-u)*.09;vec2 v=u;vec3 s=vec3(0.);float w=1.;for(int i=0;i<10;i++){vec2 e=(v-so)*vec2(asp,1.);float c=step(.99999,texture2D(a,v).r)*exp(-dot(e,e)*7.)*step(0.,v.x)*step(v.x,1.)*step(v.y,1.);s+=texture2D(cor,v).rgb*c*w;w*=.93;v+=d;}gl_FragColor=vec4(s*.1,1.);}`, Object.assign(up(), { cor: { value: null }, so: { value: new T.Vector2() }, asp: { value: 1 } }));
    mR2 = S(`uniform vec2 so;void main(){vec2 d=(so-u)*.0105;vec2 v=u;vec3 s=vec3(0.);for(int i=0;i<9;i++){s+=texture2D(a,v).rgb;v+=d;}gl_FragColor=vec4(s/9.,1.);}`, { so: { value: new T.Vector2() } });
    mM = S(Z + `uniform sampler2D cor;void main(){vec3 c=(texture2D(cor,u-px).rgb+texture2D(cor,u+px).rgb+texture2D(cor,u+vec2(px.x,-px.y)).rgb+texture2D(cor,u+vec2(-px.x,px.y)).rgb)*.25;gl_FragColor=vec4(c,1.-exp(-Z(u)/25.));}`, Object.assign(up(), { cor: { value: null } }));
    mF = S(`uniform sampler2D b1,b2,aot,rat,mn;uniform float re,kr;uniform vec3 crr;uniform float k,asp,t,niti,bordas;void main(){vec3 c=texture2D(a,u).rgb;const vec3 Y=vec3(.299,.587,.114);vec3 n0=texture2D(a,u-p).rgb,n1=texture2D(a,u+vec2(p.x,-p.y)).rgb,n2=texture2D(a,u+vec2(-p.x,p.y)).rgb,n3=texture2D(a,u+p).rgb;float l0=dot(n0,Y),l1=dot(n1,Y),l2=dot(n2,Y),l3=dot(n3,Y),lc=dot(c,Y),lo=min(lc,min(min(l0,l1),min(l2,l3))),hi=max(lc,max(max(l0,l1),max(l2,l3)));
if(bordas>0.&&hi-lo>max(.035,hi*.11)){vec2 d=vec2(l2+l3-l0-l1,l0+l2-l1-l3);float r=1./(min(abs(d.x),abs(d.y))+max((l0+l1+l2+l3)*.03125,.0078));d=clamp(d*r,-8.,8.)*p;vec3 A=.5*(texture2D(a,u-d*.16667).rgb+texture2D(a,u+d*.16667).rgb),B=A*.5+.25*(texture2D(a,u-d*.5).rgb+texture2D(a,u+d*.5).rgb);float lb=dot(B,Y);c=lb<lo||lb>hi?A:B;}
else if(niti>0.)c=clamp(c+(c*4.-n0-n1-n2-n3)*niti,min(c,min(min(n0,n1),min(n2,n3))),max(c,max(max(n0,n1),max(n2,n3))));
if(re>0.){vec2 az=texture2D(aot,u).rg;float ao=az.r,ds=smoothstep(.72,.97,az.g)*re;if(ds>0.){vec2 e=p*3.2;c=mix(c,(texture2D(mn,u+e*vec2(.7,.3)).rgb+texture2D(mn,u+e*vec2(-.3,.7)).rgb+texture2D(mn,u+e*vec2(-.7,-.3)).rgb+texture2D(mn,u+e*vec2(.3,-.7)).rgb)*.25,ds*.72);}ao=mix(ao,1.,smoothstep(.7,1.,dot(c,Y))*.8);c*=mix(vec3(1.),pow(vec3(ao),vec3(1.05,1.12,.95)),re);vec3 rs=texture2D(rat,u).rgb*crr*kr;c+=rs*(1.-c*.7);}
c+=(texture2D(b1,u).rgb*.42+texture2D(b2,u).rgb*.62)*k*(1.-c*.55);
float l=dot(c,vec3(.299,.587,.114));vec3 g=mix(c*vec3(.93,.95,1.1)+vec3(.012,.004,.03),c*vec3(1.045,1.0,.93),smoothstep(.12,.72,l));g=mix(vec3(dot(g,vec3(.299,.587,.114))),g,1.08);g=mix(g,g*g*(3.-2.*g),.12);
if(re>0.){float mx=max(g.r,max(g.g,g.b)),mn=min(g.r,min(g.g,g.b)),st=(mx-mn)/(mx+.001),lu=dot(g,Y);vec3 h=mix(vec3(lu),g,1.-.42*smoothstep(.25,.95,st));float ve=clamp((g.g-max(g.r,g.b*.92))*4.,0.,1.);h=mix(h,h*vec3(1.12,.9,.74),ve);float mg=clamp((min(g.r,g.b)-g.g)*2.6,0.,.62);h=mix(h,mix(vec3(dot(h,Y)),h,.55)*vec3(1.06,1.,.9),mg);h=mix(h,h*h*(3.-2.*h),.18);h+=(fract(sin(dot(gl_FragCoord.xy,vec2(39.3468,11.135))+t)*24634.6345)-.5)*.018*(1.-lu);g=mix(g,h,re);}
vec2 q=(u-.5)*vec2(min(1.,asp*1.25),min(1.,1.25/asp));g*=1.-smoothstep(.18,.62,dot(q,q)*1.6)*.32;g+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(g,1.);}`, { b1: { value: null }, b2: { value: null }, k: { value: .55 }, asp: { value: 1 }, t: { value: 0 }, niti: { value: 0 }, bordas: { value: 1 }, aot: { value: null }, rat: { value: null }, mn: { value: null }, re: { value: 1 }, kr: { value: 0 }, crr: { value: new T.Vector3(1, .8, .6) } }); }
  if (w === larg && h === alt && m === ms) return; larg = w; alt = h; ms = m; for (const x of [alvo, b1, b2, b3, ao1, ao2, ra1, ra2, mini]) if (x) x.dispose();
  const o = { encoding: T.sRGBEncoding, stencilBuffer: true, generateMipmaps: false }; alvo = m && T.WebGLMultisampleRenderTarget && ren.capabilities.isWebGL2 ? new T.WebGLMultisampleRenderTarget(w, h, o) : new T.WebGLRenderTarget(w, h, o); alvo.samples = m; if (!alvo.isWebGLMultisampleRenderTarget) { alvo.stencilBuffer = true; const dt = alvo.depthTexture = new T.DepthTexture(w, h, T.UnsignedInt248Type); dt.format = T.DepthStencilFormat; dt.minFilter = dt.magFilter = T.NearestFilter; }
  const q = d => new T.WebGLRenderTarget(max(1, w / d | 0), max(1, h / d | 0), { depthBuffer: false }); b1 = q(4); b2 = q(4); b3 = q(8); ao1 = q(2); ao2 = q(2); ao1.texture.minFilter = ao1.texture.magFilter = T.NearestFilter; ra1 = q(5); ra2 = q(5); mini = q(4); mini.novo = 1; }
let vS = null; const SOLCEU = [.93, .13, .27].map(v => v / hypot(.93, .13, .27));
function realce(cam) { // depois da cena, antes do brilho
  const re = est.real && est.nivel > 1 && alvo.depthTexture ? 1 : 0; U.gRe.value = mF.uniforms.re.value = re; if (!re) return; const F = { texture: alvo.depthTexture }, ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0], pj = (m, x, y) => { m.uniforms.pj.value.set(tx, ty, cam.near, cam.far); m.uniforms.px.value.set(x, y); };
  pj(mA, 1 / alvo.width, 1 / alvo.height); passe(mA, F, ao1, 0, 0); mAb.uniforms.px.value.set(1 / ao1.width, 1 / ao1.height); passe(mAb, ao1, ao2, 0, 0); mF.uniforms.aot.value = ao2.texture;
  if (!vS) vS = new T.Vector4(); vS.set(...SOLCEU, 0).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); const sx = vS.x / vS.w * .5 + .5, sy = vS.y / vS.w * .5 + .5, fora = max(0, abs(sx - .5) - .5, abs(sy - .5) - .5), kr = vS.w > 0 ? U.gK.value.y * max(0, 1 - fora * 2.2) * lim(U.gSolC.value.r * 2 - .6) : 0;
  mF.uniforms.kr.value = kr * .4; if (kr > .01) { pj(mR1, 0, 0); mR1.uniforms.cor.value = alvo.texture; mR1.uniforms.asp.value = alvo.width / alvo.height; mR1.uniforms.so.value.set(sx, sy); mR2.uniforms.so.value.set(sx, sy); passe(mR1, F, ra1, 0, 0); passe(mR2, ra1, ra2, 0, 0); mF.uniforms.rat.value = ra2.texture; }
  pj(mM, 1 / alvo.width, 1 / alvo.height); mM.uniforms.cor.value = alvo.texture; passe(mM, F, mini, 0, 0); U.gMini.value = mF.uniforms.mn.value = mini.texture; U.gVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); mF.uniforms.t.value = (mF.uniforms.t.value + 1.37) % 61; }
function passe(m, a, d, px, py) { m.uniforms.a.value = a.texture; m.uniforms.p.value.set(px, py); quad.material = m; ren.setRenderTarget(d); ren.render(quad, cq); }
let tamV = null; function solta() { // avisa a GPU que as amostras e a profundidade não serão mais lidas
  const g = ren.getContext(), p = ren.properties && ren.properties.get(alvo), f = p && p.__webglMultisampledFramebuffer; if (!g.invalidateFramebuffer) return; if (!f) { return; } g.bindFramebuffer(g.READ_FRAMEBUFFER, f); g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0, g.DEPTH_STENCIL_ATTACHMENT]); g.bindFramebuffer(g.READ_FRAMEBUFFER, null); }
function desenhar(cena, cam) { // troca o ren.render do jogo
  if (!tamV) tamV = new T.Vector2();
  if (!ren.capabilities.isWebGL2) { ren.setRenderTarget(null); ren.render(cena, cam); return 0; }
  const v = ren.getDrawingBufferSize(tamV), es = est.esc; prepara(max(2, round(v.x * es)), max(2, round(v.y * es)), est.amostras /* não muda durante o jogo: trocar obriga o iPhone a refazer os programas */); ren.setRenderTarget(alvo);
  if (alvo.isWebGLMultisampleRenderTarget && alvo.depthBuffer) { alvo.depthBuffer = alvo.stencilBuffer = false; } /* o quadro já nasceu com profundidade; assim ela não é copiada à toa no fim */ ren.render(cena, cam); solta(); const tri = ren.info.render.triangles, ac = ren.shadowMap.autoUpdate, nu = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = false; realce(cam);
  const br = est.nivel > 1 && est.brilho; mF.uniforms.k.value = br ? .55 : 0; const ja = performance.now(); if (br && (ja - est.ultBrilho > 24 || est.ultLarg !== alvo.width)) { est.ultBrilho = ja; est.ultLarg = alvo.width; passe(mD, alvo, b1, 1 / alvo.width, 1 / alvo.height); passe(mB, b1, b2, 1 / b1.width, 0); passe(mB, b2, b1, 0, 1 / b1.height); // brilho curto
  if (!b3.irmao) b3.irmao = b3.clone(); passe(mB, b1, b3, 1.6 / b1.width, 0); passe(mB, b3, b3.irmao, 0, 1.6 / b3.height); passe(mB, b3.irmao, b3, 2.4 / b3.width, 0); } // brilho largo
  mF.uniforms.b1.value = b1.texture; mF.uniforms.b2.value = b3.texture; mF.uniforms.asp.value = v.x / v.y; mF.uniforms.niti.value = est.niti; mF.uniforms.bordas.value = est.amostras ? 0 : 1; passe(mF, alvo, null, 1 / alvo.width, 1 / alvo.height); ren.shadowMap.autoUpdate = ac; ren.shadowMap.needsUpdate = nu; return tri; }

// desenha uma vez tudo o que existe, num canto de 4 pixels: programas, modelos e texturas ficam prontos antes do passeio
function aquecer(cena, cam) { if (!ren.capabilities.isWebGL2) return; if (!alvo) { const v = ren.getDrawingBufferSize(new T.Vector2()); prepara(max(2, round(v.x * est.esc)), max(2, round(v.y * est.esc)), est.amostras); }
  alvo.viewport.set(0, 0, 4, 4); alvo.scissor.set(0, 0, 4, 4); alvo.scissorTest = true; ren.setRenderTarget(alvo); ren.render(cena, cam); alvo.viewport.set(0, 0, larg, alt); alvo.scissor.set(0, 0, larg, alt); alvo.scissorTest = false; ren.setRenderTarget(null); }

// sombra de contato de quem anda: discos macios, uma chamada só
let mch = null; function manchas(cena, L) {
  if (!mch) { const g = new T.PlaneGeometry(2, 2).rotateX(-PI / 2); mch = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=smoothstep(1.,.05,length(u)*2.);gl_FragColor=vec4(.09,.03,.17,a*a*.62);}' }), 16); mch.frustumCulled = false; mch.renderOrder = 1; cena.add(mch); }
  if (mch.parent !== cena) cena.add(mch); const m = new T.Matrix4(); mch.count = min(16, L.length); mch.visible = mch.count > 0; for (let i = 0; i < mch.count; i++) { const [x, y, z, r] = L[i]; m.makeScale(r, 1, r).setPosition(x, y + .035, z); mch.setMatrixAt(i, m); } mch.instanceMatrix.needsUpdate = true; }

// ================================================================ 5. qualidade
const est = { real: true, nivel: 3, auto: true, esc: 1, brilho: true, amostras: 0, niti: .2, ultBrilho: 0, ultLarg: 0, // esc: fração da resolução em que a cena é desenhada; o acabamento devolve o tamanho cheio
  NOMES: ['Automática', 'Leve', 'Média', 'Alta'] };
return { MAT, METROS, desenha, recebe(d) { prontas = d; }, enche, criar, veste, folhagem, corpo, manchas, pelagem, get temPelo() { return tex2 && est.nivel > 1; }, GL_REFLEXO, debug: () => ({ ao1, ao2, mini, alvo }), mapa, desenhar, aquecer, U, PR, est, get rico() { return tex2; }, get texturas() { return tex2 ? N * N * 4 * CAMADAS * 2 * 4 / 3 : 0; } };
})();
if (typeof document === 'undefined') postMessage(0), onmessage = () => { const d = GRAFICO.desenha(); postMessage([0, d], [d.cor.buffer, d.rel.buffer]); };

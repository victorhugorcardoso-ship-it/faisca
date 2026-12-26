// Faísca, Capítulo 1: Gruta do Eco (desenho original).
// window.CAVE.build(THREE, timeUniform) -> cena local de ~70x70, x para o leste, z para o sul.
// A luz é quase toda assada nos vértices ("luzes virtuais"), então não há PointLight real:
// a gruta custa cerca de 20 draw calls e o programador só ajusta a luz global da cena (campo light).
window.CAVE = { build(T, tempo) {
const { sin, cos, abs, min, max, PI, sqrt, floor, pow, atan2, exp, hypot } = Math;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let semente = 41; const R = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const C = h => new T.Color(h).convertSRGBToLinear(), lin = h => { const c = C(h); return [c.r, c.g, c.b]; };
const grupo = new T.Group(), tm = tempo || { value: 0 };

// ================================================================ planta da gruta
const NEVOA = '#141a4a', PERTO = 15, LONGE = 66, AGUA = -.4, FURO = { x: -5, z: -23, r: 3.4 }, POCA = { x: -25.6, z: -4.2, r: 2.1 };
const TRILHA = [[6, 36], [6, 29], [4.5, 23], [7.5, 16], [9.5, 9], [10, 1], [9.5, -6], [8, -13], [5, -18]], PALCO = [[9.3, 7], [3, 6.2], [-3, 6]];
const seg = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], h = lim(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1)); return hypot(x - a[0] - X * h, z - a[1] - Z * h); };
const poli = (x, z, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = min(d, seg(x, z, P[i - 1], P[i])); return d; };
const uni = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const SALAS = [ // [ponto a, ponto b, raio]
  [[6, 40], [6, 28], 3.5], [[3, 21], [3, 21], 9.5], [[-9, 4], [-9, 4], 16.6], [[6, 6], [6, 6], 9], [[10, -4], [8, -14], 5], [[4, -21], [4, -21], 11.4], [[-7, -10], [-7, -23], 5.4],
  [[14, 8], [20, 9], 3.5],            // recanto âmbar (baú 1)
  [[-5, 24], [-13, 27], 2.1], [[-14, 27.5], [-14, 27.5], 3.7], // sala do fio (baú 2)
  [[-22, -3], [-30, -6], 2.3], [[-30.3, -6.3], [-30.3, -6.3], 3.4], // sala da poça (baú 3)
  [[10, 21.5], [18, 22], 2.1], [[19, 22.4], [19, 22.4], 3.4],  // toca da pedra rachada
  [[12, -25], [22, -30], 2.8]         // saída dos fundos
];
const COLUNAS = [[-20.5, 13.2, 1.5], [-3.6, -11.6, 1.2], [14.6, -.6, 1.1], [-22.5, -8.5, 1.1]];
function sala(x, z) { let d = 1e9; for (const [a, b, r] of SALAS) d = uni(d, seg(x, z, a, b) - r, 2.2); for (const [a, b, r] of COLUNAS) d = -uni(-d, -(r - hypot(x - a, z - b)), 1.2); return d + .35 * sin(x * .9 + 1) * cos(z * .8) + .16 * sin(x * 2.1 + z * 1.7); }
function lago(x, z) { // < 0 dentro d'água
  let d = uni(hypot((x + 10.5) * .95, z - 3) - 10.2, hypot(x + 5.5, z + .5) - 7.6, 4);
  d = -uni(-d, seg(x, z, [8, 6.4], [-3, 6]) - (2.0 + .9 * ss(1, -2, x)), 1.4);           // península do palco
  d = min(d, seg(x, z, [-7, -6], [-5.4, -20]) - 1.45 - .25 * sin(z * .8));             // riacho que cai no buraco
  return d + .45 * sin(x * .8 + z * .5) * cos(z * .7 - x * .3);
}
const noFuro = (x, z) => hypot(x - FURO.x, z - FURO.z);
function ground(x, z) {
  const p = min(poli(x, z, TRILHA), poli(x, z, PALCO)), s = sala(x, z);
  let y = (.3 * sin(x * .35 + 1) * cos(z * .3) + .1 * sin(x * .9 + z * .7)) * mix(.2, 1, ss(1.2, 4, p));
  y += 2.3 * ss(25, 35, z) * (1 - ss(2, -6, x)) + 1.5 * ss(14, 21, x) * ss(-22, -27, z) + .8 * ss(-2, .2, s) + .12;
  y = mix(y, -2.8, ss(.9, -4.6, lago(x, z)));
  y -= 1.05 * (1 - ss(.5, POCA.r + .2, hypot(x - POCA.x, z - POCA.z)));
  return mix(-.12, y, ss(FURO.r, FURO.r + 2, noFuro(x, z)));
}
const teto = (x, z, s) => 6.2 + 10.5 * ss(-.5, -11, s) + 1.4 * sin(x * .31) * cos(z * .27) + ground(x, z) * .5;

// campo da caverna numa grade (paredes e altura real do teto)
const h3 = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const ru = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z), f = t => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), q = (i, j) => mix(h3(X, Y + i, Z + j), h3(X + 1, Y + i, Z + j), a); return mix(mix(q(0, 0), q(1, 0), b), mix(q(0, 1), q(1, 1), b), c); };
const CAMPO = (() => {
  const e = 1.02, x0 = -37, y0 = -4, z0 = -36, nx = 63, ny = 24, nz = 80, F = new Float32Array(nx * ny * nz), sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = x0 + i * e, z = z0 + k * e, s = sala(x, z), te = teto(x, z, s); for (let j = 0; j < ny; j++) { const y = y0 + j * e; let v; if (s > 5) v = s; else { const b = (ru(x * .45, y * .5, z * .45) - .5) * 2.1 + (ru(x * 1.1 + 9, y * 1.1, z * 1.1) - .5) * .7; v = -uni(-(s - .12 * max(0, y) * (1 - ss(6, 14, y))), -(y - te), 5) + b * ss(-.4, 1.6, y); } F[i + j * sy + k * sz] = v; } }
  return { e, x0, y0, z0, nx, ny, nz, F, sy, sz };
})();
function tetoReal(x, z) { const { e, x0, y0, z0, ny, F, sy, sz } = CAMPO, c = floor((x - x0) / e + .5) + floor((z - z0) / e + .5) * sz; for (let j = 5; j < ny; j++) if (F[c + j * sy] >= 0) { const a = F[c + (j - 1) * sy], b = F[c + j * sy]; return y0 + (j - 1 + a / (a - b)) * e; } return 16; }

// ================================================================ luzes virtuais e enfeites
const CI = '#28e0f0', AN = '#5a7bff', MA = '#ff4fc0', AM = '#ffae3a', VD = '#4dffb0';
const luzes = []; const luz = (x, y, z, cor, f, alc) => { const c = lin(cor); luzes.push([x, y, z, c[0] * f, c[1] * f, c[2] * f, alc]); };
for (const [x, z] of [[-10, 3], [-16, 6], [-15, -2], [-6, 11], [-4, -1], [-10, -5], [-6.5, -14]]) luz(x, .6, z, CI, .75, 7);
luz(FURO.x, -1, FURO.z, '#ffc56a', 2.6, 8); luz(FURO.x, 5, FURO.z, '#6af0ff', .8, 9);
luz(6, 5, 37, '#ffbf8a', 2.2, 8); luz(20, 4, -29, '#ffcf96', 2, 7); luz(-3, 6, 6, '#ffe2a8', 1.6, 6);
const col = [], cristais = [], cog = [], pedras = [], halos = [];
const livre = (x, z, m = 1.7) => min(poli(x, z, TRILHA), poli(x, z, PALCO)) > m;
const halo = (x, y, z, cor, tam, op, fase = R() * 6) => halos.push([x, y, z, ...lin(cor), tam, op, fase]);
// ramo de cristais: um grande no centro e filhos inclinados para fora
function ramo(x, z, cor, s, n = 7, o = {}) {
  const y = o.y == null ? ground(x, z) - .15 : o.y, inv = o.teto ? -1 : 1;
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), k = i ? .35 + R() * .4 : 1, d = i ? (.25 + R() * .45) * s : 0; cristais.push({ x: x + sin(a) * d, y, z: z + cos(a) * d, ax: (i ? cos(a) * (.25 + R() * .4) : (R() - .5) * .2) * inv + (o.teto ? PI : 0), az: i ? -sin(a) * (.25 + R() * .4) : (R() - .5) * .2, ry: R() * 6, l: .2 * s * (i ? .7 : 1), h: 1.9 * s * k, cor }); }
  luz(x, y + 1.1 * s * inv, z, cor, .8 * sqrt(s), 3.2 * s + 1.4); halo(x, y + .8 * s * inv, z, cor, 3.4 * s, .28);
  if (!o.teto && !o.solto && sala(x, z) < -.4) col.push({ x, z, r: .5 * s });
}
// marcos junto ao caminho
ramo(10.4, 28.6, AN, 1.1); ramo(1.8, 30.2, CI, .8, 5); ramo(11.2, 17.6, MA, 1.3); ramo(-5.4, 13.6, CI, .9, 5, { solto: 1, y: ground(-5.4, 13.6) });
ramo(14.4, 3.4, AN, 1.5, 8); ramo(4.4, -8.6, CI, 1.5, 8); ramo(13.4, -9.8, MA, 1.2); ramo(-24, 9, AN, 1.5, 8); ramo(-17.5, 17.3, MA, 1.1); ramo(-14.5, -10.8, AN, 1.4, 8);
// recanto âmbar, sala do fio, sala da poça, toca
ramo(21.6, 11.2, AM, 1.0); ramo(21.8, 6.9, AM, .7, 5); ramo(-16.2, 29.6, VD, .9, 6); ramo(-15.8, 25.1, VD, .6, 5); ramo(-32.4, -4.8, MA, .8, 6); ramo(-31.2, -8.6, AM, .7, 5); ramo(21.2, 23.8, CI, .7, 5);
// arena: diapasões gigantes em volta
[[14.4, -19, CI], [12.2, -28.2, MA], [4.2, -31.4, AN], [-1.6, -31, MA], [13, -14.6, AN]].forEach(([x, z, c], i) => ramo(x, z, c, 1.7 + (i % 2) * .4, 9));
// ilhota de cristal no lago e cachos no teto
ramo(-14.5, 1.5, CI, 1.9, 10, { solto: 1, y: -1.2 }); ramo(-9.5, -3.2, AN, 1.1, 7, { solto: 1, y: -1.2 });
[[-9, 6, CI, 2.4], [2, 20, AN, 1.9], [5, -20, MA, 2.2], [-17, -1, MA, 1.8], [8, 3, CI, 1.6]].forEach(([x, z, c, s]) => ramo(x, z, c, s, 9, { teto: 1, y: tetoReal(x, z) + .5 }));
// cogumelos de luz
const cogu = (x, z, s, cor, colide) => { const y = ground(x, z) - .05; cog.push({ x, y, z, s, cor, r: R() * 6, t: (R() - .5) * .3 }); if (s > .8) { luz(x, y + s * .9, z, cor, .3 * s, 2.2 * s + 1); halo(x, y + s * .95, z, cor, 2.2 * s, .2); } if (colide) col.push({ x, z, r: .22 * s + .1 }); };
const LUZ8 = { x: -4.7, z: 17.4 };
[[-2.9, 18.3, 1.7, CI], [-3.6, 19.3, 1.25, VD], [-2.4, 17.1, 1.3, AN], [-4.3, 20.1, .9, CI], [-1.9, 18.9, .8, VD]].forEach(q => cogu(...q, 1)); // moita que esconde a vaga-luz
[[10.8, 13.2, 2.3, VD], [11.9, 12.4, 1.2, CI], [-1, 27.4, 1.5, AN], [.2, 28.2, .9, CI], [13.4, -4.9, 1.9, CI], [-20.8, 9.6, 2.1, VD], [-19.6, 10.8, 1.2, CI], [-19, -7.6, 1.8, AN], [6.9, -28.6, 1.6, VD], [-10.6, -27, 1.2, CI]].forEach(q => cogu(...q, 1));
for (let i = 0, n = 0; i < 4000 && n < 74; i++) { const x = R() * 62 - 36, z = R() * 66 - 33, s = sala(x, z); if (s > -.5 || s < -3.4 || lago(x, z) < .5 || !livre(x, z, 2.4) || noFuro(x, z) < 5) continue; n++; for (let k = 0; k < 2; k++) cogu(x + (R() - .5) * .9, z + (R() - .5) * .9, .2 + R() * .42, [CI, VD, AN][n % 3]); }
// pedras: margem da trilha, plateia do palco, borda do buraco, espalhadas
const pedra = (x, z, s, cor = '#6a62a8', h = .7, af = .25) => pedras.push({ x, z, y: ground(x, z) - s * af, s, h: s * h, cor, r: R() * 6 });
for (let i = 1; i < TRILHA.length; i++) { const [a, b] = [TRILHA[i - 1], TRILHA[i]], L = hypot(b[0] - a[0], b[1] - a[1]), n = floor(L / 1.5); for (let k = 0; k < n; k++) for (const l of [-1, 1]) { const f = (k + R() * .6) / n, x = mix(a[0], b[0], f) + (b[1] - a[1]) / L * l * (1.75 + R() * .3), z = mix(a[1], b[1], f) - (b[0] - a[0]) / L * l * (1.75 + R() * .3); if (sala(x, z) < -.3 && lago(x, z) > .2 && livre(x, z, 1.3)) pedra(x, z, .14 + R() * .16, '#9c90cc'); } }
for (let i = 0; i < 7; i++) { const a = .35 + i * .21; pedra(-3 + sin(a) * 4.6 + (i % 2) * .6, 6 + cos(a) * -4.6 + 4.4, .3, '#8f86c4', .8); }
for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI; if (abs(((a - .02 + PI) % (2 * PI)) - PI) < .5) continue; pedra(FURO.x + sin(a) * (FURO.r + .15), FURO.z + cos(a) * (FURO.r + .15), .3 + R() * R() * .75, i % 3 ? '#4a4488' : '#66589c', .75, .3); }
for (let i = 0, n = 0; i < 3000 && n < 90; i++) { const x = R() * 60 - 35, z = R() * 66 - 33, s = sala(x, z); if (s > .1 || !livre(x, z, 2.2) || noFuro(x, z) < 4.6) continue; const l = lago(x, z); if (l > -.6 && l < .1) continue; n++; const q = .25 + R() * .55 * (s > -2 ? 1.5 : 1); pedra(x, z, q, l < 0 ? '#3f5f9e' : '#5d5598'); if (q > .55 && l > 0 && s < -.6) col.push({ x, z, r: q * .8 }); }

function brilhoEm(x, y, z, n) { // soma das luzes virtuais num ponto
  let r = .035, g = .04, b = .09; for (const L of luzes) { const X = L[0] - x, Y = L[1] - y, Z = L[2] - z, d2 = X * X + Y * Y + Z * Z, a = L[6]; if (d2 > a * a * 9) continue; const d = sqrt(d2) || 1, q = 1 - d / (a * 3), f = q * q / (1 + d2 / (a * a) * 2.2) * (n ? .3 + .7 * max(0, (X * n[0] + Y * n[1] + Z * n[2]) / d) : .8); r += L[3] * f; g += L[4] * f; b += L[5] * f; }
  return [r, g, b];
}

// de onde vem a luz em cada ponto: é o que faz o relevo da pedra aparecer sem nenhuma luz de verdade
const GR = window.GRAFICO, rico = !!(GR && GR.rico), UT = rico ? { gCor: GR.U.gCor, gRel: GR.U.gRel, gRelK: GR.U.gRelK } : {};
function rumoEm(x, y, z, n) { let a = n[0] * .02, b = n[1] * .02 + .01, c = n[2] * .02; for (const L of luzes) { const X = L[0] - x, Y = L[1] - y, Z = L[2] - z, d2 = X * X + Y * Y + Z * Z, r = L[6]; if (d2 > r * r * 9) continue; const d = sqrt(d2) || 1, q = 1 - d / (r * 3), f = q * q / (1 + d2 / (r * r) * 2.2) * (L[3] + L[4] + L[5]) / d; a += X * f; b += Y * f; c += Z * f; } const l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
// pedra projetada pelos dois lados que mais aparecem (em vez de três): cor, relevo e fenda. st: tamanho; cam: camada
const GLPEDRA = rico ? `uniform highp sampler2DArray gCor,gRel;uniform float gRelK;
void pedra3(vec3 p,vec3 n,float st,float cam,out vec3 cor,out vec3 nr,out float cv,out float asp){vec3 a=abs(n);a=max(a-.18,0.);float m=min(a.x,min(a.y,a.z));vec3 w=a-m;w/=w.x+w.y+w.z+1e-4;vec3 q=p*st,dx=dFdx(q),dy=dFdy(q);float lo=.25*log2(max(dot(dx,dx)*dot(dy,dy),1e-20))+8.8;cor=vec3(0.);vec3 b=vec3(0.);cv=0.;asp=0.;vec4 r;
if(w.x>.01){cor+=textureLod(gCor,vec3(q.zy,cam),lo).rgb*w.x;r=textureLod(gRel,vec3(q.zy,cam),lo);b+=vec3(0.,r.y-.5,r.x-.5)*w.x;cv+=r.a*w.x;asp+=r.b*w.x;}
if(w.y>.01){cor+=textureLod(gCor,vec3(q.xz,cam),lo).rgb*w.y;r=textureLod(gRel,vec3(q.xz,cam),lo);b+=vec3(r.x-.5,0.,r.y-.5)*w.y;cv+=r.a*w.y;asp+=r.b*w.y;}
if(w.z>.01){cor+=textureLod(gCor,vec3(q.xy,cam),lo).rgb*w.z;r=textureLod(gRel,vec3(q.xy,cam),lo);b+=vec3(r.x-.5,r.y-.5,0.)*w.z;cv+=r.a*w.z;asp+=r.b*w.z;}
cor*=2.;nr=normalize(n+b*2.2*gRelK);}
` : '';

// ================================================================ paredes: superfície do campo da caverna
const GLNEVOA = `vec3 nevoa(vec3 c,float d){return mix(c,vec3(${new T.Color(NEVOA).toArray().map(v => v.toFixed(4))}),smoothstep(${PERTO}.,${LONGE}.,d));}void perto(float d,float a,float b){if(d<b){vec2 q=floor(mod(gl_FragCoord.xy,4.));float k=mod(q.x*7.+q.y*5.+q.x*q.y*3.,16.)/16.;if(smoothstep(a,b,d)<=k+.03)discard;}}`, FIM = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
{
  const { e, x0, y0, z0, nx, ny, nz, F, sy, sz } = CAMPO;
  const id = new Int32Array(F.length).fill(-1), P = [], of = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], ar = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const s = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) if (F[s + of[q]] < 0) m |= 1 << q; if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of ar) if ((m >> a & 1) !== (m >> b & 1)) { const f = F[s + of[a]], t = f / (f - F[s + of[b]]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; } id[s] = P.length; P.push([x0 + (i + x / n) * e, y0 + (j + y / n) * e, z0 + (k + z / n) * e]); }
  const tri = [], N = P.map(() => [0, 0, 0]);
  const t3 = (a, b, c) => { const A = P[a], B = P[b], D = P[c]; if (max(A[1], B[1], D[1]) < ground(A[0], A[2]) - 1.2) return; const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; tri.push([a, b, c, n]); for (const q of [a, b, c]) for (let i = 0; i < 3; i++) N[q][i] += n[i]; };
  const face = (a, b, c, d, v) => { if (min(a, b, c, d) < 0) return; if (v) { t3(a, b, c); t3(a, c, d); } else { t3(a, c, b); t3(a, d, c); } }; // normal para dentro do vão
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = i + j * sy + k * sz, q = F[s] >= 0; if (q !== F[s + 1] >= 0) face(id[s], id[s - sy], id[s - sy - sz], id[s - sz], q); if (q !== F[s + sy] >= 0) face(id[s], id[s - sz], id[s - sz - 1], id[s - 1], q); if (q !== F[s + sz] >= 0) face(id[s], id[s - 1], id[s - 1 - sy], id[s - sy], q); }
  const p = [], c = [], nn = [], rr = [], un = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, NN = N.map(un);
  const r1 = lin('#5a4a9c'), r2 = lin('#2f3f86'), r3 = lin('#7d5cae');
  for (const [a, b, d, n] of tri) { const f = un(n); for (const q of [a, b, d]) { const [x, y, z] = P[q], m = un([NN[q][0] + f[0] * .8, NN[q][1] + f[1] * .8, NN[q][2] + f[2] * .8]), L = brilhoEm(x, y, z, m), k = ru(x * .3, y * .9, z * .3), pe = mix(.45, 1, ss(-.3, 2.5, y - ground(x, z))); p.push(x, y, z); if (rico) { nn.push(...un([NN[q][0] + f[0] * .35, NN[q][1] + f[1] * .35, NN[q][2] + f[2] * .35])); rr.push(...rumoEm(x, y, z, m)); } for (let i = 0; i < 3; i++) c.push(mix(mix(r2[i], r1[i], ss(.3, .6, k)), r3[i], ss(.62, .85, k)) * L[i] * pe * 2.1 + L[i] * .02); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('cor', new T.Float32BufferAttribute(c, 3)); if (rico) { g.setAttribute('nn', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('rumo', new T.Float32BufferAttribute(rr, 3)); }
  const m = new T.Mesh(g, rico ? paredeRica() : new T.ShaderMaterial({ uniforms: { t: tm }, vertexShader: 'attribute vec3 cor;varying vec3 vC,vP;varying float vD;void main(){vC=cor;vP=position;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 vC,vP;varying float vD;uniform float t;${GLNEVOA}
    void main(){perto(vD,4.,9.);vec3 p=vP;float a=sin(p.y*2.6+sin(p.x*.7+p.z*.5)*1.6+sin(p.x*2.3)*.4);vec3 c=vC*(.86+.2*a);
    float q=sin(p.x*.55+sin(p.y*.8+p.z*.35)*1.5)+sin(p.z*.6+sin(p.y*.6-p.x*.3)*1.4);float v=1.-smoothstep(.0,.05,abs(q));float w=pow(.5+.5*sin(p.y*.7+p.x*.25+p.z*.3-t*1.1),4.);
    c+=vec3(.05,.5,.62)*v*(.1+.9*w)*smoothstep(1.,3.,p.y)*.55;gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }));
  function paredeRica() { return new T.ShaderMaterial({ uniforms: Object.assign({ t: tm }, UT), vertexShader: 'attribute vec3 cor,nn,rumo;varying vec3 vC,vP,vN,vR;varying float vD;void main(){vC=cor;vP=position;vN=nn;vR=rumo;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 vC,vP,vN,vR;varying float vD;uniform float t;${GLNEVOA}${GLPEDRA}
    void main(){perto(vD,4.,9.);vec3 p=vP,n=normalize(vN),r=normalize(vR),tc,nr;float cv,as;pedra3(p,n,.2,13.,tc,nr,cv,as);
    float a=sin(p.y*2.2+sin(p.x*.7+p.z*.5)*1.6);float l0=.35+.65*max(dot(n,r),0.),l1=.35+.65*max(dot(nr,r),0.);vec3 c=vC*tc*mix(.45,1.12,cv)*(.92+.1*a)*clamp(l1/l0,.35,2.1);
    vec3 v=normalize(cameraPosition-p);float br=pow(max(dot(reflect(-r,nr),v),0.),18.);c+=vC*br*(1.-as)*2.4;
    float mu=smoothstep(.35,.8,nr.y)*smoothstep(.35,.65,tc.g*.5);c=mix(c,vC*vec3(.35,1.35,.95)*tc.g,mu*.4);
    float q=sin(p.x*.55+sin(p.y*.8+p.z*.35)*1.5+(tc.r-1.)*.35)+sin(p.z*.6+sin(p.y*.6-p.x*.3)*1.4);float dv=abs(q);float w=pow(.5+.5*sin(p.y*.7+p.x*.25+p.z*.3-t*1.1),4.);float al=smoothstep(1.,3.,p.y);
    c+=(vec3(.12,.75,.85)*(1.-smoothstep(.0,.028,dv))*(.18+.9*w)+vec3(.02,.2,.3)*(1.-smoothstep(.0,.22,dv))*(.12+.5*w))*al*.6;gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }); }
  m.name = 'paredes'; m.frustumCulled = false; grupo.add(m);
}

// ================================================================ chão (recebe sombra das criaturas)
{
  const e = .58, x0 = -36, z0 = -35, nx = 105, nz = 136, id = new Int32Array(nx * nz).fill(-1), p = [], c = [], l = [], ix = [], rm = [], tp = [], areia = lin('#b98a5c'), rocha = lin('#38357f'), rocha2 = lin('#5a3f92'), musgo = lin('#1c7a70'), fundo = lin('#155a8c');
  const S = new Float32Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) S[i + k * nx] = sala(x0 + i * e, z0 + k * e);
  const vtx = (i, k) => { const s = i + k * nx; if (id[s] >= 0) return id[s]; let x = x0 + i * e, z = z0 + k * e, d = noFuro(x, z); if (abs(d - FURO.r) < e * .75) { x = FURO.x + (x - FURO.x) / d * FURO.r; z = FURO.z + (z - FURO.z) / d * FURO.r; }
    const y = ground(x, z), q = .4, n = [ground(x - q, z) - ground(x + q, z), 2 * q, ground(x, z - q) - ground(x, z + q)], h = hypot(...n); n.forEach((v, a) => n[a] = v / h);
    const tr = 1 - ss(1.0, 1.9, min(poli(x, z, TRILHA), poli(x, z, PALCO)) + .25 * sin(x * 2.1 + z)), L = brilhoEm(x, y, z, n), k1 = ru(x * .35, 0, z * .35), k2 = ru(x * .5 + 20, 3, z * .5), la = lago(x, z), ao = mix(.5, 1, ss(0, -2.2, S[s]));
    const cr = [0, 1, 2].map(a => mix(mix(mix(mix(rocha[a], rocha2[a], ss(.35, .7, k1)), musgo[a], ss(.55, .75, k2) * .8), areia[a], max(tr * .92, ss(1.6, .3, la) * .55)), fundo[a], ss(.1, -1.2, la)) * (.9 + R() * .16));
    if (rico) { rm.push(...rumoEm(x, y + .3, z, n)); tp.push(tr, ss(.55, .75, k2), ss(1.4, .1, la)); } p.push(x, y, z); c.push(...cr); l.push(...L.map(v => v * ao)); return id[s] = p.length / 3 - 1; };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) { const s = i + k * nx; if (min(S[s], S[s + 1], S[s + nx], S[s + nx + 1]) > 1.1) continue; const d = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => noFuro(x0 + (i + a) * e, z0 + (k + b) * e)); if (max(...d) < FURO.r + e * .76) continue; const a = vtx(i, k), b = vtx(i + 1, k), q = vtx(i, k + 1), w = vtx(i + 1, k + 1); ix.push(a, q, b, b, q, w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('luz', new T.Float32BufferAttribute(l, 3)); if (rico) { g.setAttribute('rumo', new T.Float32BufferAttribute(rm, 3)); g.setAttribute('tp', new T.Float32BufferAttribute(tp, 3)); } g.setIndex(ix); g.computeVertexNormals();
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.t = tm; s.vertexShader = 'attribute vec3 luz;varying vec3 vL,vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=luz;vP=position;');
    s.fragmentShader = 'varying vec3 vL,vP;uniform float t;float hd(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}float rd(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hd(i),hd(i+vec2(1,0)),f.x),mix(hd(i+vec2(0,1)),hd(i+vec2(1,1)),f.x),f.y);}\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    {vec2 q=vP.xz;float a=rd(q*1.7)*.6+rd(q*4.3)*.4;float cr=smoothstep(.035,.0,abs(rd(q*.9+5.)-.5))*smoothstep(.35,.6,rd(q*.35));diffuseColor.rgb*=(.62+.72*a)*(1.-.2*cr);}
    totalEmissiveRadiance+=diffuseColor.rgb*vL*1.35;
    {float d=distance(vP.xz,vec2(1.,-22.));float o=smoothstep(.86,1.,sin(d*2.6-t*1.4))*smoothstep(13.,3.,d)*smoothstep(1.2,2.6,d);totalEmissiveRadiance+=vec3(.05,.55,.62)*o*.55;
    float s=smoothstep(.15,-.5,vP.y);vec2 q=vP.xz*1.3;float k=sin(q.x+sin(q.y*1.3+t)*1.1)+sin(q.y*1.2+sin(q.x*1.1-t*.8)*1.2);totalEmissiveRadiance+=vec3(.08,.6,.7)*smoothstep(1.1,1.9,k)*s*.5;}`); };
  if (rico) { const antes = m.onBeforeCompile; m.onBeforeCompile = s => { antes(s); Object.assign(s.uniforms, UT); s.vertexShader = 'attribute vec3 rumo,tp;varying vec3 vR,vTp,vNg;\n' + s.vertexShader.replace('vL=luz;', 'vL=luz;vR=rumo;vTp=tp;vNg=normal;');
    const f = s.fragmentShader, i = f.indexOf('{vec2 q=vP.xz;float a=rd(q*1.7)'), j = f.indexOf('totalEmissiveRadiance+=diffuseColor.rgb*vL*1.35;');
    s.fragmentShader = 'varying vec3 vR,vTp,vNg;uniform highp sampler2DArray gCor,gRel;uniform float gRelK;\n' + f.slice(0, i) + `{ vec2 q=vP.xz,q2=vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8),dx=dFdx(q),dy=dFdy(q);float lo=.25*log2(max(dot(dx,dx)*dot(dy,dy),1e-20))+9.-.3;vec3 n=normalize(vNg),r=normalize(vR);
      float mz=rd(q*1.3)-.5;vec4 a=vec4(.5),b=a,ra=vec4(.5,.5,.8,1.),rb=ra;float w=clamp((vTp.x-.5)*2.4+.5+mz*.9,0.,1.);
      if(w<.98){a=textureLod(gCor,vec3(q2*.24,13.),lo-2.06);ra=textureLod(gRel,vec3(q2*.24,13.),lo-2.06);}if(w>.02){b=textureLod(gCor,vec3(q*.3,10.),lo-1.74);rb=textureLod(gRel,vec3(q*.3,10.),lo-1.74);}
      w=clamp((w-.5)*1.8+.5+(b.a-a.a)*.7,0.,1.);float mu=clamp(vTp.y*1.4-.25+(.55-a.a)*1.3+mz,0.,1.)*(1.-w);
      vec3 tc=mix(a.rgb*2.,b.rgb*2.,w);vec2 rel=mix(vec2(ra.x*.8+ra.y*.6-.7,ra.y*.8-ra.x*.6-.1),rb.xy-.5,w);float cv=mix(ra.a,rb.a,w),as=mix(mix(ra.b,rb.b,w),.35,vTp.z*.8);vec3 nr=normalize(n+vec3(rel.x,0.,rel.y)*2.*gRelK);
      diffuseColor.rgb*=tc*mix(.5,1.08,cv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.3,.22)*(.5+tc.g*.6),mu*.55);diffuseColor.rgb*=mix(1.,.62,vTp.z*(1.-w*.4));
      float l0=.4+.6*max(dot(n,r),0.),l1=.4+.6*max(dot(nr,r),0.);vec3 v=normalize(cameraPosition-vP);float br=pow(max(dot(reflect(-r,nr),v),0.),24.)*(1.-as);
      totalEmissiveRadiance+=vL*br*(.5+2.2*vTp.z);diffuseColor.rgb*=clamp(l1/l0,.4,1.9); }
    ` + f.slice(j); }; }
  const o = new T.Mesh(g, m); o.name = 'chao'; o.receiveShadow = true; o.frustumCulled = false; grupo.add(o);
}

// ================================================================ lago e riacho de luz
{
  const e = .7, x0 = -24, z0 = -21, nx = 46, nz = 54, id = {}, p = [], a = [], ix = [];
  const v = (i, k) => { const s = i + k * nx; if (s in id) return id[s]; const x = x0 + i * e, z = z0 + k * e; p.push(x, AGUA, z); a.push(AGUA - ground(x, z)); return id[s] = p.length / 3 - 1; };
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) { const x = x0 + (i + .5) * e, z = z0 + (k + .5) * e; if (lago(x, z) > 1.1 || noFuro(x, z) < FURO.r - .3) continue; const q = v(i, k), b = v(i + 1, k), c = v(i, k + 1), d = v(i + 1, k + 1); ix.push(q, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('prof', new T.Float32BufferAttribute(a, 1)); g.setIndex(ix);
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: tm }, vertexShader: 'attribute float prof;varying float vF,vD;varying vec3 vP,vV;void main(){vF=prof;vP=position;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;vV=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying float vF,vD;varying vec3 vP,vV;uniform float t;${GLNEVOA}float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    void main(){vec2 p=vP.xz;float w=sin(p.x*1.1+sin(p.y*.9+t*.7)*1.3+t*.5)+sin(p.y*1.3+sin(p.x*.8-t*.6)*1.2-t*.4);float f=max(vF,0.);
    vec3 c=mix(vec3(.01,.46,.47),vec3(.004,.07,.24),smoothstep(.05,1.9,f));c+=vec3(.0,.30,.36)*smoothstep(.75,1.95,w)*.8;
    // rios de luz sob a água, correndo para o riacho e o buraco
    vec2 al=vec2(-6.8,-8.);vec2 r=p-al;float an=atan(r.x,r.y),di=length(r);float ond=an*19.+sin(di*.55)*2.;float faixa=smoothstep(.6,1.,sin(ond));float cor=fract(di*.09+t*.13+h(vec2(mod(floor((ond-1.5708)/6.2832+.5),19.),2.)));c+=vec3(.2,.8,.68)*faixa*smoothstep(.45,.85,cor)*smoothstep(1.,.88,cor)*smoothstep(.2,1.,f)*smoothstep(1.5,5.,di)*.6;
    float ri=smoothstep(-8.,-10.,p.y);c+=vec3(.35,.9,.85)*ri*smoothstep(.55,1.,sin(p.x*5.+sin(p.y*1.5)*.8)*.5+.5)*smoothstep(.3,1.,fract(p.y*.22+t*.7+sin(p.x*4.)*.2))*.7;
    vec3 ve=normalize(cameraPosition-vec3(vP.x,-.4,vP.z));float fr=pow(1.-clamp(ve.y+w*.03,0.,1.),4.);float fa=sin(atan(ve.x,ve.z)*13.+w*.5);c+=mix(vec3(.05,.03,.2),vec3(.02,.3,.4),smoothstep(.55,1.,fa))*fr*.9;
    float es=smoothstep(.34+.08*sin(p.x*3.+p.y*2.+t*1.6),.12,vF);c=mix(c,vec3(.25,.95,.86),es*.7);
    float br=step(.9965,h(floor(p*4.)))*smoothstep(.5,.1,length(fract(p*4.)-.5))*pow(.5+.5*sin(t*2.+h(floor(p*4.)+3.)*40.),6.);c+=vec3(.8,1.,1.)*br;
    gl_FragColor=vec4(c,mix(.55,.93,smoothstep(0.,1.4,f))*smoothstep(-.12,.04,vF));${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }));
  o.name = 'lago'; o.renderOrder = 1; o.frustumCulled = false; grupo.add(o);
}

// ================================================================ o buraco: a luz cai e há uma vila lá embaixo
{
  const p = [], k = [], ix = [], n = 40; // k.x: 0 parede, 1 fundo, 2 cascata; k.y: altura 0..1; k.z: ângulo
  const anel = (r, y, tipo, h) => { const b = p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; p.push(FURO.x + sin(a) * r, y, FURO.z + cos(a) * r); k.push(tipo, h, a); } return b; };
  const liga = (a, b, v) => { for (let i = 0; i < n; i++) v ? ix.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i) : ix.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
  const A = anel(FURO.r, -.1, 0, 1), B = anel(FURO.r * 1.05, -5, 0, .55), D = anel(FURO.r * 1.5, -13, 0, 0); liga(A, B, 1); liga(B, D, 1);
  const E1 = anel(FURO.r * 1.5, -13, 1, 0), E0 = anel(.01, -13, 1, 1); liga(E1, E0, 1);
  // cascata do riacho
  const m = 14, b0 = p.length / 3; for (let j = 0; j <= 12; j++) for (let i = 0; i <= m; i++) { const u = i / m, h = j / 12, a = (u - .5) * mix(1.0, .8, h) - .02, r = FURO.r + .5 - 1.7 * sqrt(h) - .3 * h, y = AGUA + .04 - 12 * h * h - .4 * h; p.push(FURO.x + sin(a) * r, y, FURO.z + cos(a) * r); k.push(2, h, u); }
  for (let j = 0; j < 12; j++) for (let i = 0; i < m; i++) { const a = b0 + j * (m + 1) + i; ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 3)); g.setIndex(ix);
  const o = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: tm }, vertexShader: 'attribute vec3 k;varying vec3 vK,vP;varying float vD;void main(){vK=k;vP=position;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 vK,vP;varying float vD;uniform float t;${GLNEVOA}float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    void main(){vec3 c;if(vK.x<.5){float y=vK.y;c=mix(vec3(.95,.5,.16),vec3(.1,.09,.3),smoothstep(0.,.75,y))*(.75+.25*sin(vK.z*11.+sin(vP.y*1.7)*2.));c+=vec3(.1,.7,.7)*smoothstep(.9,1.,sin(vK.z*7.+sin(vP.y*1.3)))*.22;}
    else if(vK.x<1.5){vec2 q=vP.xz*2.6;vec2 g=floor(q),f=fract(q)-.5;float a=h(g);float l=step(.45,a)*smoothstep(.34,.05,length(f+vec2(h(g+3.)-.5,h(g+7.)-.5)*.4));c=vec3(.22,.12,.2)+vec3(.5,.3,.12)*(1.-length(vP.xz-vec2(${FURO.x}.,${FURO.z}.))/5.5);c+=mix(vec3(1.6,.95,.35),vec3(.4,1.3,1.2),step(.86,a))*l*(.75+.25*sin(t*1.7+a*40.));}
    else{float u=vK.z,y=vK.y;float l=floor(u*22.);float s=fract(y*1.6-t*(.75+.3*h(vec2(l,1.)))+h(vec2(l,5.)));c=mix(vec3(.3,.95,.95),vec3(.95,.8,.45),y)*(.35+.5*smoothstep(.4,1.,s)+.25*sin(u*40.));float bd=min(u,1.-u)*8.;if(bd<.35+.4*h(vec2(floor(y*30.-t*6.),l))*y)discard;}
    gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }));
  o.name = 'buraco'; grupo.add(o); halo(FURO.x, .2, FURO.z, '#ffb95a', 9, .4); halo(FURO.x, -5, FURO.z, '#ffa040', 8, .5);
}

// ================================================================ instâncias: cristais, cogumelos, pedras, estalactites
const dum = new T.Object3D();
function instancia(g, mat, L, f, nome, sombra) { const o = new T.InstancedMesh(g, mat, L.length), c = new Float32Array(L.length * 3); L.forEach((q, i) => { dum.rotation.set(0, 0, 0); f(q, dum); dum.updateMatrix(); o.setMatrixAt(i, dum.matrix); const k = typeof q.cor === 'string' ? lin(q.cor) : q.cor; c.set(k, i * 3); }); o.instanceColor = new T.InstancedBufferAttribute(c, 3); o.name = nome; o.frustumCulled = false; o.castShadow = !!sombra; o.receiveShadow = false; grupo.add(o); return o; }
// material aceso das instâncias: cor por instância, degradê por altura, facetas e contorno
const aceso = (corpo, pre = '', tex) => new T.ShaderMaterial({ uniforms: tex && rico ? Object.assign({ t: tm }, UT) : { t: tm }, vertexShader: `varying vec3 vC,vN,vV,vO,vNo;varying float vD,vF;attribute vec3 tinta;varying vec3 vT;void main(){vC=instanceColor;vO=position;vNo=normal;vT=tinta;vec4 w=instanceMatrix*vec4(position,1.);vF=instanceMatrix[3].x*1.7+instanceMatrix[3].z;mat3 m=mat3(instanceMatrix);vec3 n=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));vec4 q=modelViewMatrix*w;vN=normalMatrix*(m*n);vD=-q.z;vV=q.xyz;gl_Position=projectionMatrix*q;}`,
  fragmentShader: `varying vec3 vC,vN,vV,vO,vT,vNo;varying float vD,vF;uniform float t;${GLNEVOA}${pre}void main(){perto(vD,3.2,5.);vec3 n=normalize(vN),v=normalize(-vV);float fr=pow(1.-abs(dot(n,v)),2.);float lu=.5+.5*n.y;vec3 c;${corpo}gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` });
const malha = (P, tinta) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); if (tinta) g.setAttribute('tinta', new T.Float32BufferAttribute(tinta, 3)); return g; };
{ // cristal hexagonal de ponta inclinada, base em y=0, altura 1
  const P = [], pt = (i, r, y) => { const a = i / 6 * 2 * PI; return [sin(a) * r, y + (y > .5 ? .05 * sin(a) : 0), cos(a) * r]; };
  for (let i = 0; i < 6; i++) { const a = pt(i, .8, 0), b = pt(i + 1, .8, 0), c = pt(i, 1, .72), d = pt(i + 1, 1, .72); P.push(...a, ...b, ...c, ...b, ...d, ...c, ...c, ...d, .12, 1, .05); }
  instancia(malha(P), aceso('float h=vO.y;float pu=.85+.15*sin(t*1.3+vF);c=vC*mix(.1,.74,pow(h,1.25))*pu*(.55+.6*lu);float fi=sin(vO.x*7.+vO.y*9.+vF)+sin(vO.z*8.-vO.y*13.);c+=vC*smoothstep(1.1,1.9,fi+abs(dot(n,v))*.5)*.5*h;c+=(vC*.9+.1)*pow(1.-fr,3.)*.28*smoothstep(.1,.7,h);c+=(vC*.7+.16)*fr*.85;c+=vec3(1.)*pow(max(0.,dot(n,normalize(vec3(.3,.8,.5)))),24.)*.35;'), cristais, (q, d) => { d.position.set(q.x, q.y, q.z); d.rotation.set(q.ax, q.ry, q.az, 'XZY'); d.scale.set(q.l, q.h, q.l); }, 'cristais');
  dum.rotation.order = 'XYZ';
}
{ // cogumelo: pé, saia de lamelas e chapéu com pintas
  const P = [], K = [], pf = [[.09, 0, 0], [.06, .35, 0], [.075, .7, 0], [.44, .66, 1], [.47, .74, 2], [.36, .93, 2], [.18, 1.03, 2], [.001, 1.06, 2]], n = 10;
  for (let j = 0; j < pf.length - 1; j++) for (let i = 0; i < n; i++) { const q = (a, b) => { const w = a / n * 2 * PI, [r, y, k] = pf[b]; return [[sin(w) * r, y, cos(w) * r], [k, a % 2, r]]; }; for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const [p, k] = q(a, b); P.push(...p); K.push(...k); } }
  const g = malha(P, K), N = g.attributes.normal, A = g.attributes.position; for (let i = 0; i < N.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), r = hypot(x, z) || 1; if (y > .7) { const l = hypot(x, (y - .62) * 1.2, z) || 1; N.setXYZ(i, x / l, (y - .62) * 1.2 / l, z / l); } else if (y < .66) N.setXYZ(i, x / r, 0, z / r); }
  instancia(g, aceso('float pu=.85+.15*sin(t*1.1+vF);float ch=smoothstep(1.2,1.8,vT.x),la=smoothstep(.2,.9,vT.x)*(1.-ch);float an=atan(vO.x,vO.z);float pin=smoothstep(.82,.95,sin(an*5.)*sin(vO.y*26.));c=mix(vec3(.5,.42,.62)*(.25+.5*vO.y)+vC*.15,vC*(.32+.55*lu)*pu,ch);c=mix(c,vC*1.05*(.75+.25*sin(an*30.))*pu,la);c+=(vC*.5+.3)*pin*ch*.8;c+=vC*fr*.5;'), cog, (q, d) => { d.position.set(q.x, q.y, q.z); d.rotation.set(q.t, q.r, q.t * .7); d.scale.setScalar(q.s); }, 'cogumelos');
}
const rochaMat = aceso(rico ? `vec3 tc,nr;float cv,as;vec3 po=vO*2.2+vF;pedra3(po,normalize(vNo),.42,13.,tc,nr,cv,as);float l2=clamp(.5+.5*nr.y,0.,1.);c=vC*tc*mix(.45,1.1,cv)*(.35+1.05*l2)+vC*fr*.45;c=mix(c,vC*vec3(.3,1.2,.8)*tc.g,smoothstep(.45,.85,nr.y)*smoothstep(.8,1.1,tc.g)*.45);` : 'c=vC*(.55+.75*lu)+vC*fr*.6;', GLPEDRA, 1);
// rocha com volume: cortes planos nas bordas, cantos gastos
function rochaG(det, seed) { const g = new T.IcosahedronGeometry(1, det), P = g.attributes.position, pl = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, h = 1 - 2 * (i + .5) / 9, r = sqrt(1 - h * h); pl.push([cos(a) * r, h, sin(a) * r, .74 + .16 * abs(sin(i * 5.3 + seed))]); } const N = []; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; let k = 1, q = v; for (const p of pl) { const d = v[0] * p[0] + v[1] * p[1] + v[2] * p[2]; if (d > 0 && p[3] / d < k) { k = p[3] / d; q = p; } } P.setXYZ(i, v[0] * k * 1.12, v[1] * k * 1.12, v[2] * k * 1.12); const l = [q[0] * .7 + v[0] * .3, q[1] * .7 + v[1] * .3, q[2] * .7 + v[2] * .3], m = hypot(...l); N.push(l[0] / m, l[1] / m, l[2] / m); } g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; }
{ const g = rico ? rochaG(1, 2) : new T.IcosahedronGeometry(1, 0); if (!rico) { if (g.index) g.toNonIndexed(); g.computeVertexNormals(); } const alb = q => { const L = brilhoEm(q.x, q.y + q.s * .5, q.z), a = lin(q.cor); return a.map((v, i) => v * (L[i] * 1.7 + .05)); }; pedras.forEach(q => q.cor = alb(q)); instancia(g, rochaMat, pedras, (q, d) => { d.position.set(q.x, q.y + q.h * .4, q.z); d.rotation.set(q.r, q.r * 2, 0); d.scale.set(q.s, q.h, q.s); }, 'pedras'); }
{ // estalactites e estalagmites, com ponta que pega a luz do lago
  const L = []; for (let i = 0, n = 0; i < 6000 && n < 150; i++) { const x = R() * 62 - 36, z = R() * 66 - 34, s = sala(x, z); if (s > -1.6) continue; n++; const y = tetoReal(x, z) + .45, h = 1.3 + pow(R(), 2.5) * (s < -6 ? 5 : 2.4), q = brilhoEm(x, y - h, z).map((v, a) => v * [.5, .52, .85][a] * 1.1 + [.01, .012, .04][a]); L.push({ x, y, z, h: -h, s: .16 + h * .1, cor: q }); }
  for (let i = 0, n = 0; i < 3000 && n < 26; i++) { const x = R() * 62 - 36, z = R() * 66 - 34, s = sala(x, z); if (s > -.3 || s < -1.8 || !livre(x, z, 3) || lago(x, z) < .4 || noFuro(x, z) < 6) continue; n++; const h = .8 + R() * 1.8, y = ground(x, z) - .2; L.push({ x, y, z, h, s: .2 + h * .14, cor: brilhoEm(x, y + h * .5, z).map((v, a) => v * [.5, .48, .85][a] * 1.1) }); if (s < -.7) col.push({ x, z, r: .22 + h * .12 }); }
  const P = [], pf = [[1, 0], [.62, .22], [.5, .3], [.26, .62], [.001, 1]]; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const q = (a, b) => { const w = (a + b * .5) / 6 * 2 * PI; return [sin(w) * pf[b][0], pf[b][1], cos(w) * pf[b][0]]; }; P.push(...q(i, j), ...q(i + 1, j), ...q(i, j + 1), ...q(i + 1, j), ...q(i + 1, j + 1), ...q(i, j + 1)); }
  const m = aceso(rico ? `vec3 tc,nr;float cv,as;vec3 po=vec3(vO.x*.7,vO.y*2.6,vO.z*.7)+vF;pedra3(po,normalize(vNo),.55,13.,tc,nr,cv,as);float an=.5+.5*sin(vO.y*26.+sin(vF)*3.+tc.r*2.);c=vC*tc*mix(.4,1.05,cv)*(.3+.45*(1.-lu))*(.55+.75*vO.y)*(.86+.2*an)+vC*fr*.22;` : 'c=vC*(.55+.5*(1.-lu))*(.6+.9*vO.y)+vC*fr*.5;', GLPEDRA, 1); m.side = T.DoubleSide; instancia(malha(P), m, L, (q, d) => { d.position.set(q.x, q.y, q.z); d.rotation.set(0, q.x * 9, 0); d.scale.set(q.s, q.h, q.s); }, 'estalactites');
}

// ================================================================ o fio da vila: guia da entrada até o buraco
{
  const plano = new T.CatmullRomCurve3([[8.8, 41], [8.2, 32], [8.1, 28.4], [6.9, 24], [9.9, 17.2], [11.8, 10], [12.2, 2], [11.7, -5], [10.4, -12.4], [7.8, -17.4], [2.6, -18.2], [-1.2, -20.6]].map(([x, z]) => new T.Vector3(x, 0, z)));
  const F = new T.CatmullRomCurve3([...Array.from({ length: 111 }, (_, i) => { const q = plano.getPointAt(i / 110); q.y = max(ground(q.x, q.z), ground(q.x + .4, q.z), ground(q.x - .4, q.z)) + .15; return q; }), new T.Vector3(-2.7, -.3, -21.6), new T.Vector3(-3.5, -3, -22.1), new T.Vector3(-4.6, -11, -23)]);
  const tb = new T.TubeGeometry(F, 170, .075, 5), n = 170, p = [], u = [], ix = []; for (let i = 0; i <= n * .85; i++) { const q = F.getPointAt(i / n), d = F.getTangentAt(i / n), l = hypot(d.x, d.z) || 1; for (const s of [-1, 1]) { const x = q.x + d.z / l * s * .75, z = q.z - d.x / l * s * .75; p.push(x, max(ground(x, z), ground(q.x, q.z)) + .05, z); u.push(i / n, s); } if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
  const vs = 'varying vec2 u;varying float vD;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}', pul = 'float s=fract(u.x*9.-t*.32);float w=smoothstep(.0,.85,s)*smoothstep(1.,.9,s);';
  const o = new T.Mesh(tb, new T.ShaderMaterial({ uniforms: { t: tm }, vertexShader: vs, fragmentShader: `varying vec2 u;varying float vD;uniform float t;${GLNEVOA}void main(){${pul}vec3 c=mix(vec3(.5,.24,.05),vec3(1.5,.95,.4),w);gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD*.6);}` })); o.name = 'fio'; grupo.add(o);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const r = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: tm }, vertexShader: vs, fragmentShader: `varying vec2 u;varying float vD;uniform float t;void main(){${pul}float a=1.-abs(u.y);gl_FragColor=vec4(vec3(.95,.55,.2)*a*a*(.1+.4*w)*(1.-smoothstep(15.,60.,vD)),1.);}` })); r.name = 'clarao do fio'; r.renderOrder = 2; grupo.add(r);
}

// ================================================================ fendas de luz no teto
{
  const p = [], k = [], ix = []; const feixe = (x, z, X, Z, y1, r0, r1, cor) => { const c = lin(cor), b = p.length / 3, n = 14, y0 = ground(x, z) - .1; for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, r = j ? r0 : r1; p.push((j ? X : x) + sin(a) * r, j ? y1 : y0, (j ? Z : z) + cos(a) * r * (j ? .35 : 1)); k.push(c[0], c[1], c[2], j); } for (let i = 0; i < n; i++) ix.push(b + i, b + i + 1, b + n + 1 + i, b + i + 1, b + n + 2 + i, b + n + 1 + i); };
  feixe(-3, 6, -.5, 7.5, 15, .8, 2.5, '#ffdf9a'); feixe(1.4, 20, 3.5, 18.5, 13, .5, 1.7, '#9fd0ff'); feixe(20, -29, 21, -29.8, 8, .8, 2.3, '#ffc98a'); feixe(-29.8, -6.2, -30.4, -6.8, 8, .3, 1.2, '#ffb0e0'); feixe(6, 35.5, 6, 38, 9, 1.2, 3, '#ffb98a'); feixe(8.5, -21, 9.5, -22, 14, .5, 1.8, '#a8e8ff');
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals();
  const o = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: tm }, vertexShader: 'attribute vec4 k;varying vec4 vK;varying vec3 vN,vV,vP;void main(){vK=k;vP=position;vN=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);vV=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec4 vK;varying vec3 vN,vV,vP;uniform float t;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=f*f*(.12+.3*vK.w)*smoothstep(0.,.12,vK.w)*(.9+.1*sin(t*.7+vP.x));gl_FragColor=vec4(vK.rgb*a,1.);}' })); o.name = 'fendas'; o.renderOrder = 3; o.frustumCulled = false; grupo.add(o);
  halo(-3, .2, 6, '#ffd890', 5, .28); halo(20, 1.6, -29, '#ffc98a', 5, .35); halo(6, 3.4, 37.5, '#ffb98a', 7, .4);
}

// ================================================================ marcas de mão na parede, subindo do buraco
const VISTA = { x: -10.4, z: -21.6 };
{
  const p = [], u = [], ix = []; let dx = -1, dz = -.15; // procura a parede a oeste do mirante
  for (let i = 0; i < 9; i++) { const zz = VISTA.z - 2.4 + i * .62, yy = ground(VISTA.x, zz) + .35 + (i * .37 % 1) * .9 + i * .05; let x = VISTA.x - .2; while (sala(x, zz) - .12 * max(0, yy) + (ru(x * .45, yy * .5, zz * .45) - .5) * 2.1 * ss(-.4, 1.6, yy) + (ru(x * 1.1 + 9, yy * 1.1, zz * 1.1) - .5) * .7 * ss(-.4, 1.6, yy) < -.28 && x > -20) x -= .05; const b = p.length / 3, s = .33, a = (i * 1.7 % 1 - .5) * .7; for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, yy + (sin(a) * q + cos(a) * w) * s, zz + (cos(a) * q - sin(a) * w) * -s); u.push(q, w); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: tm }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 w;uniform float t;float d(vec2 a,vec2 b,float r){vec2 p=u-a,q=b-a;return length(p-q*clamp(dot(p,q)/dot(q,q),0.,1.))-r;}void main(){float m=d(vec2(-.08,-.45),vec2(.08,-.4),.33);m=min(m,d(vec2(-.28,-.1),vec2(-.42,.5),.1));m=min(m,d(vec2(-.08,0.),vec2(-.1,.75),.1));m=min(m,d(vec2(.12,0.),vec2(.2,.68),.1));m=min(m,d(vec2(.28,-.1),vec2(.46,.42),.09));m=min(m,d(vec2(.3,-.45),vec2(.7,-.1),.1));float a=smoothstep(.05,-.03,m);if(a<.01)discard;gl_FragColor=vec4(vec3(1.,.72,.32)*(.75+.25*sin(t*1.2+w.z*2.)),a*.85);}' })); o.name = 'maos'; o.renderOrder = 2; grupo.add(o);
}

// ================================================================ pontos de luz: halos, vaga-lumes do teto e poeira
{
  const p = [], c = [], k = []; for (const h of halos) { p.push(h[0], h[1], h[2]); c.push(h[3] * h[7], h[4] * h[7], h[5] * h[7]); k.push(h[6], h[8], 0); }
  for (let i = 0, n = 0; i < 5000 && n < 330; i++) { const x = R() * 62 - 36, z = R() * 66 - 34, s = sala(x, z); if (s > -2.5) continue; n++; const q = lin(R() < .75 ? '#7fe9ff' : '#ffd9a0'); p.push(x, tetoReal(x, z) - .35 - R() * .7, z); c.push(...q.map(v => v * .9)); k.push(.16 + R() * .22, R() * 40, 1); } // constelação no teto
  for (let i = 0, n = 0; i < 5000 && n < 170; i++) { const x = R() * 60 - 35, z = R() * 66 - 34, s = sala(x, z); if (s > -1) continue; n++; const q = lin(R() < .6 ? '#6ff5e6' : '#ffc88a'); p.push(x, max(AGUA, ground(x, z)) + .3 + R() * 4.5, z); c.push(...q.map(v => v * .7)); k.push(.1 + R() * .14, R() * 40, 2); }
  for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = sqrt(R()) * 2.6; p.push(FURO.x + sin(a) * r, -9, FURO.z + cos(a) * r); c.push(...lin('#ffc46a')); k.push(.16 + R() * .16, R() * 40, 3); } // luzinhas que sobem do buraco
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('cor', new T.Float32BufferAttribute(c, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 3));
  const esc = { value: 800 }, o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: tm, esc },
    vertexShader: 'attribute vec3 cor,k;varying vec3 vC;varying float vH;uniform float t,esc;void main(){vec3 p=position;float a=1.;if(k.z<.5)a=.88+.12*sin(t*1.2+k.y);else if(k.z<1.5)a=.35+.65*pow(.5+.5*sin(t*1.4+k.y),2.);else if(k.z<2.5){p+=vec3(sin(t*.3+k.y),sin(t*.5+k.y*2.)*.6,cos(t*.27+k.y))*.8;a=.5+.5*sin(t*1.7+k.y);}else{float f=fract(t*.07+k.y);p.y+=f*17.;p.xz+=vec2(sin(t+k.y),cos(t*.8+k.y))*.35;a=smoothstep(0.,.15,f)*smoothstep(1.,.6,f);}vec4 q=modelViewMatrix*vec4(p,1.);float d=-q.z;vH=step(k.z,.5);vC=cor*a*(1.-smoothstep(18.,70.,d)*.8)*smoothstep(.5,3.,d);gl_PointSize=min(k.x*esc/max(d,.1),420.);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 vC;varying float vH;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=1.-d;a=mix(a*a*a+smoothstep(.35,.1,d),a*a,vH);gl_FragColor=vec4(vC*a,1.);}' }));
  const v2 = new T.Vector2(); o.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(v2); esc.value = v2.y * .5 * cam.projectionMatrix.elements[5]; };
  o.name = 'luzes'; o.renderOrder = 4; o.frustumCulled = false; grupo.add(o);
}

// ================================================================ obstáculos opcionais (cada parceiro abre um recanto)
const obst = [{ id: 'gruta-pedra', type: 'pedra', x: 13.6, z: 21.7, r: 2.2 }, { id: 'gruta-fio', type: 'fio', x: -8.4, z: 25.3, r: 2.2 }, { id: 'gruta-agua', type: 'agua', x: POCA.x, z: POCA.z, r: 2.35 }];
{
  const corEm = (x, y, z, h, f = 1.7) => { const L = brilhoEm(x, y, z); return lin(h).map((v, i) => v * (L[i] * f + .12)); };
  // pedra rachada: seis blocos encaixados com luz âmbar nas frestas
  const a = obst[0], ya = ground(a.x, a.z), B = [[0, .75, 0, 1.0], [-.15, .55, 1.15, .85], [.1, .55, -1.15, .85], [.2, 1.75, .45, .75], [-.1, 1.7, -.6, .7], [.1, 2.4, .05, .5], [-.5, .3, .6, .5], [.5, .3, -.6, .5]];
  const gi = new T.IcosahedronGeometry(1, 0); a.blocos = B.map(b => ({ x: a.x + b[0], y: ya + b[1], z: a.z + b[2], s: b[3], r: R() * 6, cor: corEm(a.x - 1, ya + 1, a.z, '#a77f8f', 2.4) }));
  a.m = instancia(gi, aceso('c=vC*(.6+.7*lu)+vC*fr*.6;float g=abs(sin(vO.x*3.1+sin(vO.y*2.7+vF)*1.4+vO.z*1.3));g=min(g,abs(sin(vO.y*2.6+sin(vO.z*3.3+vO.x)*1.3+1.)));float ra=1.-smoothstep(.03,.13,g);c=mix(c,vec3(1.3,.55,.1)*(.75+.25*sin(t*2.)),ra*.85);'), a.blocos, (q, d) => { d.position.set(q.x, q.y, q.z); d.rotation.set(q.r, q.r * 2, 0); d.scale.setScalar(q.s); }, 'pedra rachada', 1);
  // porta do fio: laje entre dois postes de cristal, com o canal apagado
  const f = obst[1], yf = ground(f.x, f.z), ang = atan2(-8, 3) + PI, gp = f.g = new T.Group(); gp.position.set(f.x, yf, f.z); gp.rotation.y = ang; f.y0 = yf;
  f.u = { t: tm, on: { value: 0 }, cor: { value: new T.Color(...corEm(f.x + 1, yf + 1, f.z, '#7c70c0', 2.4)) } };
  const laje = new T.Mesh(new T.BoxGeometry(4.4, 3.4, .5, 1, 1, 1), new T.ShaderMaterial({ uniforms: f.u, vertexShader: 'varying vec3 p,n;varying float vD;void main(){p=position;n=normal;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: `varying vec3 p,n;varying float vD;uniform float t,on;uniform vec3 cor;${GLNEVOA}void main(){vec3 c=cor*(.75+.35*n.y+.12*sin(p.x*3.+sin(p.y*4.))+.1*sin(p.y*9.));float o=.2+.62*sin(p.x*2.9)*(1.-.32*abs(p.x));float l=abs(p.y-o)*.62;vec2 b=vec2(abs(p.x)-1.62,p.y-.2-.62*sin(1.62*2.9)*.48*sign(p.x));l=min(l,abs(abs(p.x)+abs(p.y-.2)*.8-.34));l=min(l,abs(abs(b.x)+abs(b.y)*.8-.2));float a=smoothstep(.075,.03,l);vec3 fio=mix(vec3(.13,.1,.05),vec3(1.5,1.05,.3),max(on,.18+.14*sin(t*2.6)));c=mix(c,fio,a);gl_FragColor=vec4(c,1.);${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }));
  laje.position.y = 1.45; laje.castShadow = true; laje.name = 'laje do fio'; gp.add(laje); f.laje = laje; grupo.add(gp);
  // poça funda: a água desce quando o Lontrilho canta
  const w = obst[2]; w.u = { t: tm, op: { value: 1 } };
  w.m = new T.Mesh(new T.CircleGeometry(POCA.r + .75, 28).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: w.u, vertexShader: 'varying vec3 p;varying float vD;void main(){p=position;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: `varying vec3 p;varying float vD;uniform float t,op;${GLNEVOA}void main(){float r=length(p.xz),o=sin(r*6.-t*2.2);vec3 c=mix(vec3(.02,.2,.5),vec3(.05,.65,.7),smoothstep(.6,2.7,r))+vec3(.3,.7,.7)*smoothstep(.8,1.,o)*.45;c+=vec3(1.,.8,.4)*smoothstep(.5,.0,r)*(.5+.3*sin(t*3.));gl_FragColor=vec4(c,op*.92*smoothstep(2.85,2.6,r));${FIM}gl_FragColor.rgb=nevoa(gl_FragColor.rgb,vD);}` }));
  w.y0 = .02; w.m.position.set(w.x, w.y0, w.z); w.m.name = 'poca'; w.m.renderOrder = 1; grupo.add(w.m);
}
function pose(o, k) { // k de 0 (fechado) a 1 (aberto)
  if (o.type === 'pedra') { o.m.visible = k < 1; o.blocos.forEach((q, i) => { const a = i * 2.4, e = 1 - (1 - k) * (1 - k); dum.position.set(q.x + sin(a) * e * 2.2, max(ground(q.x, q.z) - k * .6, q.y + e * 1.6 * (i % 3 + 1) * .5 - k * k * 5), q.z + cos(a) * e * 2.2); dum.rotation.set(q.r + k * 7, q.r * 2 + k * 5, 0); dum.scale.setScalar(q.s * (1 - ss(.35, 1, k)) * (k < .12 ? 1 + k : 1) + .0001); dum.updateMatrix(); o.m.setMatrixAt(i, dum.matrix); }); o.m.instanceMatrix.needsUpdate = true; }
  else if (o.type === 'fio') { o.u.on.value = ss(0, .3, k); o.laje.position.set(k > .3 && k < 1 ? sin(k * 90) * .03 : 0, 1.45 - 3.6 * ss(.35, 1, k), 0); o.g.visible = k < 1; }
  else { o.m.position.y = o.y0 - 1.15 * ss(0, .95, k); o.m.scale.setScalar(max(.05, 1 - k * .75)); o.u.op.value = 1 - ss(.75, 1, k); o.m.visible = k < 1; }
}
// remove o obstáculo; agora=true pula a animação (ao carregar jogo salvo). Devolve false se já estava aberto
function clear(id, agora) { const o = obst.find(q => q.id === id || q.type === id); if (!o || o.aberto) return false; o.aberto = true; const i = obstacles.findIndex(q => q.id === o.id); if (i >= 0) obstacles.splice(i, 1); if (agora) { o.k = 1; pose(o, 1); } else o.k = 0; return true; }
const obstacles = obst.map(({ x, z, r, type, id }) => ({ x, z, r, type, id, clear: agora => clear(id, agora) }));

// ================================================================ regras de andar e pontos do jogo
function blocked(x, z) { // já considera um corpo de ~0,35 de raio
  if (sala(x, z) > -.8 || z > 37 || lago(x, z) < -.3 || noFuro(x, z) < FURO.r + .45) return true;
  for (const o of obstacles) if (hypot(x - o.x, z - o.z) < o.r) return true; return false;
}
let ult = null;
function update(t) { tm.value = tempo ? tm.value : t; const dt = ult == null ? 0 : lim(t - ult, 0, .1); ult = t; for (const o of obst) if (o.aberto && o.k < 1) { o.k = min(1, o.k + dt / (o.type === 'pedra' ? .9 : 1.7)); pose(o, o.k); } }

return {
  group: grupo, ground, blocked, colliders: col, update, clear, obstacles,
  entry: { x: 6, z: 32, face: PI }, exit: { x: 6, z: 35.6 }, exit2: { x: 20, z: -28.9 },
  partner: { x: -3, z: 6, face: PI / 2 }, boss: { x: 1.4, z: -22.4, face: .72 },
  spawns: [{ x: 0, z: 23.4, id: 'gotejo' }, { x: 13.2, z: 8.4, id: 'gotejo' }, { x: 8.2, z: -4, id: 'mariflux' }, { x: -12.6, z: 15, id: 'gotejo' }, { x: -22, z: 2.6, id: 'mariflux' }],
  chests: [{ x: 20.4, z: 9.2, id: 'gruta1' }, { x: -14.6, z: 27.6, id: 'gruta2' }, { x: -30.6, z: -6.5, id: 'gruta3' }],
  lights: [{ x: LUZ8.x, z: LUZ8.z, id: 'l8' }, { x: POCA.x, z: POCA.z, id: 'l9' }, { x: 19.4, z: 22.6 }, { x: -17.6, z: -9.6 }],
  views: [{ x: VISTA.x, z: VISTA.z, id: 'maos' }], npc: { x: 9.2, z: 24.6, id: 'ofelia', face: -2.2 }, sign: { x: 3.6, z: 31.2, face: 0 },
  fog: { color: NEVOA, near: PERTO, far: LONGE, object: new T.Fog(new T.Color(NEVOA), PERTO, LONGE) }, bg: NEVOA, bgColor: new T.Color(NEVOA),
  // luz global sugerida para as criaturas ficarem bem na gruta
  light: { hemiSky: '#8fa8ff', hemiGround: '#1f7f8c', hemi: .7, sun: '#cfe6ff', sunPower: 1.35, sunOffset: [7, 24, 11] }
};
} };

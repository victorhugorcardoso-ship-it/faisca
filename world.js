/* Faísca: mundo externo (Beira-Clara, Mata dos Fios, ponte, Mata Torcida, Torre) e pessoas.
   window.MUNDO.criar(THREE, tempo) -> { grupo, chao(x,z), bloqueado(x,z), col, baus, obst, luzes, ... }
   x cresce para o leste, z para o sul. Um terreno só, cortado em células: o que está longe ou fora da câmera não é desenhado.
   Quase tudo que não se mexe é costurado numa malha por célula (1 draw call), com cor, brilho e vento por vértice. */
window.MUNDO = (() => {
'use strict';
const { sin, cos, abs, min, max, PI, hypot, atan2, floor, ceil, sqrt, exp, round } = Math;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const sorteio = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const corCache = {};
function lin(h) { // '#rrggbb' -> [r,g,b] linear
  if (typeof h !== 'string') return h;
  return corCache[h] || (corCache[h] = [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }));
}
const mc = (a, b, k) => { a = lin(a); b = lin(b); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

// uniformes de clima, partilhados por todos os materiais
const U = { t: { value: 0 }, festa: { value: 0 }, rim: { value: null }, nevoaC: { value: null }, nevoa: { value: null }, esc: { value: 800 } };

// ================================================================ Molde: costura formas numa malha só
let T, G;
class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.m = new T.Matrix4(); this.pilha = []; this.t = Molde.textura && GR && GR.rico ? [] : null; /* u, v, camada + 1 (0 = sem textura) */ }
  alinha() { if (this.t) while (this.t.length < this.p.length) this.t.push(0, 0, 0); return this; }
  // muda a origem das próximas peças
  em(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { this.m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s)); return this; }
  // cor: '#hex', [r,g,b] ou {de, ate} (degradê de baixo para cima)
  add(geo, cor, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, o = {}) {
    if (Molde.fofo && COPAS.has(geo) && !o.brilho && o.mat == null && max(sx, sy, sz) > .15 && viva_(cor.de || cor) && (this.tuf || (this.tuf = new Molde.Tufos()))) { // copa: miolo escuro coberto de tufos de folha
      const k = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1)).premultiply(this.m), pal = cor.de ? [cor.de, cor.ate] : [mc(cor, '#1a1030', .4), cor]; this.tuf.bola(k, sx, sy, sz, pal, o.centro, 7 + (++txN) % 9000); cor = mc(mc(pal[0], pal[1], .22), '#1a1238', .3); sx *= .86; sy *= .86; sz *= .86; geo = geo === G.copa ? G.copaM : geo; o = Object.assign({}, o, { mat: -1 }); }
    const g = geo.index ? (geo.solta || (geo.solta = geo.toNonIndexed())) : geo, P = g.attributes.position, N = g.attributes.normal;
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz)); m.premultiply(this.m);
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), n = new T.Vector3(); if (!g.boundingBox) g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, dy = g.boundingBox.max.y - y0 || 1, grad = cor.de ? [lin(cor.de), lin(cor.ate)] : null, liso = lin(grad ? cor.de : cor), vira = sx * sy * sz < 0; const tx = this.t && this.alinha() && texto(geo, g, liso, sx, sy, sz, o, m);
    for (let i = 0; i < P.count; i++) {
      const j = vira ? i - i % 3 + [0, 2, 1][i % 3] : i, k = (P.getY(j) - y0) / dy;
      v.fromBufferAttribute(P, j).applyMatrix4(m); n.fromBufferAttribute(N, j).applyMatrix3(nm).normalize();
      if (o.centro) { n.multiplyScalar(1 - o.fofo).add(v.clone().sub(o.centro).normalize().multiplyScalar(o.fofo)).normalize(); }
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      const c = grad ? [mix(grad[0][0], grad[1][0], k), mix(grad[0][1], grad[1][1], k), mix(grad[0][2], grad[1][2], k)] : liso, s = o.escuro ? mix(1 - o.escuro, 1, k) : 1;
      this.c.push(c[0] * s, c[1] * s, c[2] * s); this.a.push(o.brilho || 0, o.fixo ? -1e-5 : (o.vento || 0) * (o.ventoTudo ? 1 : k)); if (this.t) { if (tx) this.t.push(tx.u[j], tx.v[j], tx.c); else this.t.push(0, 0, 0); }
    }
    return this;
  }
  juntar(o, x, y, z, ry, s, tinta) { this.alinha(); // cópia de outro molde (árvores)
    const c = cos(ry) * s, d = sin(ry) * s; tinta = tinta || [1, 1, 1];
    for (let i = 0; i < o.p.length; i += 3) {
      this.p.push(o.p[i] * c + o.p[i + 2] * d + x, o.p[i + 1] * s + y, -o.p[i] * d + o.p[i + 2] * c + z);
      this.n.push((o.n[i] * c + o.n[i + 2] * d) / s, o.n[i + 1], (-o.n[i] * d + o.n[i + 2] * c) / s);
      this.c.push(o.c[i] * tinta[0], o.c[i + 1] * tinta[1], o.c[i + 2] * tinta[2]);
    }
    for (const q of o.a) this.a.push(q); if (this.t) { this.t.length = this.p.length - o.p.length; if (o.t) { o.alinha(); for (const q of o.t) this.t.push(q); } this.alinha(); } return this;
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(this.a, 2));
    const q = new Int8Array(this.n.length); for (let i = 0; i < q.length; i++) q[i] = this.n[i] * 127; g.setAttribute('normal', new T.BufferAttribute(q, 3, true));
    if (this.t) { this.alinha(); g.setAttribute('tx', new T.Float32BufferAttribute(this.t, 3)); }
    g.computeBoundingSphere(); return g;
  }
  malha(sombra = true) { const o = new T.Mesh(this.geo(), matPintado()); o.castShadow = sombra; o.receiveShadow = true; if (this.tuf && this.tuf.p.length && !this.tufFora) o.add(this.tuf.malha()); return o; }
}
const COPAS = new Set(), viva_ = c => { c = lin(c); const a = max(...c); return a > 0 && (a - min(...c)) / a > .45; }; // cor de planta (e não de farinha ou serragem)

Molde.textura = true;
const GR = window.GRAFICO;
// que matéria é esta? decide pela cor quando a peça não diz (o.mat)
function materia(c, geo) { const r = c[0], g = c[1], b = c[2], M = GR.MAT, a = max(r, g, b), i = min(r, g, b), s = a ? (a - i) / a : 0; if (geo === G.pedra || geo === G.pedra0) return M.rocha; if (geo === G.almofada) return M.tecido;
  const h = a === i ? 0 : a === r ? (g - b) / (a - i) : a === g ? 2 + (b - r) / (a - i) : 4 + (r - g) / (a - i); if (geo === G.copa || geo === G.copaM || geo === G.copaS || geo === G.copaZ) return h > .9 && h < 3.2 && s > .3 ? M.folha : M.liso;
  if (h > .08 && h < .8 && s > .6 && s < .97 && a < .62) return M.madeira; if (h > 3.6 && h < 5.4 && s < .62 && a < .7) return M.rocha; return M.liso; }
// coordenadas de textura de uma peça, em metros: cilindros usam a volta, o resto projeta pela face; o veio segue o lado mais comprido
let txN = 0; const TX = { u: new Float32Array(9000), v: new Float32Array(9000), c: 0 };
function texto(geo, g, cor, sx, sy, sz, o, m) {
  if (o.mat === -1 || (o.brilho && o.mat == null)) return null; const c = o.mat == null ? materia(cor, geo) : o.mat, f = 1 / (GR.METROS[c] * (o.escT || 1)), P = g.attributes.position, N = g.attributes.normal, n = P.count, esc = hypot(m.elements[0], m.elements[1], m.elements[2]) / abs(sx || 1), F = f * esc, UV = g.attributes.uv; if (n > TX.u.length) { TX.u = new Float32Array(n); TX.v = new Float32Array(n); }
  TX.c = c + 1; txN++; const du = (txN * .377) % 1, dv = (txN * .713) % 1, rolo = UV && !o.caixa && /Lathe|Cylinder|Tube/.test(geo.type), bb = g.boundingBox, lx = (bb.max.x - bb.min.x) * abs(sx), ly = (bb.max.y - bb.min.y) * abs(sy), lz = (bb.max.z - bb.min.z) * abs(sz);
  if (rolo && geo.type !== 'TubeGeometry') { const vt = max(1, round(PI * (lx + lz) / 2 * F)), W = o.volta || vt; for (let i = 0; i < n; i++) { TX.u[i] = UV.getX(i) * W + du; const pl = abs(N.getY(i)) > .8; TX.v[i] = (P.getY(i) * sy - (pl ? hypot(P.getX(i) * sx, P.getZ(i) * sz) : 0)) * F + dv; } return TX; }
  if (rolo) { const L = max(lx, ly, lz) * F; for (let i = 0; i < n; i++) { TX.u[i] = UV.getY(i) + du; TX.v[i] = UV.getX(i) * L + dv; } return TX; }
  const fibra = c === 5 || c === 6 || c === 8, maior = lx > ly && lx > lz ? 0 : ly >= lz ? 1 : 2;
  for (let i = 0; i < n; i += 3) { const a = abs(N.getX(i) + N.getX(i + 1) + N.getX(i + 2)) / (abs(sx) + 1e-6), b = abs(N.getY(i) + N.getY(i + 1) + N.getY(i + 2)) / (abs(sy) + 1e-6), d = abs(N.getZ(i) + N.getZ(i + 1) + N.getZ(i + 2)) / (abs(sz) + 1e-6), e = a > b && a > d ? 0 : b > d ? 1 : 2;
    for (let k = i; k < i + 3; k++) { const x = P.getX(k) * sx, y = P.getY(k) * sy, z = P.getZ(k) * sz; let u = e === 0 ? z : x, v = e === 1 ? z : y; if (fibra && (e === 0 ? maior === 2 : e === 1 ? maior === 0 : maior === 0)) { const q = u; u = v; v = q; } TX.u[k] = u * F + du; TX.v[k] = v * F + dv; } }
  return TX; }
let matP, matL;
/* material único de cenário e pessoas. Dois sabores: o comum some em pontinhos quando encosta na câmera; o limpo não tem esse recorte,
   e aí o aparelho descarta sozinho tudo o que está escondido. visibilidade() troca um pelo outro */
function matPintado(limpo) {
  if (limpo ? matL : matP) return limpo ? matL : matP;
  const matP_ = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }); if (limpo) matL = matP_; else matP = matP_; matP_.customProgramCacheKey = () => limpo ? 'pintado-limpo' : 'pintado';
  matP_.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.t, uFesta: U.festa, uRim: U.rim });
    s.vertexShader = 'attribute vec2 aux;varying float vB,vF;uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position;vB=aux.x;vF=aux.y<0.?-1.:step(.001,aux.y)*step(1.4,position.y-0.);float fv=sin(uT*1.5+position.x*.35+position.z*.3)+.5*sin(uT*2.7+position.x*.9);transformed.x+=fv*aux.y;transformed.z+=fv*aux.y*.6;');
    s.fragmentShader = 'varying float vB,vF;uniform float uFesta;uniform vec3 uRim;\n' + s.fragmentShader.replace('void main() {', limpo ? 'void main() {' : 'void main() {\nfloat pd=length(vViewPosition);float pa=vF>.5?5.2:1.4,pb=vF>.5?6.3:2.8;if(pd<pb&&vF>-.5){vec2 pq=floor(mod(gl_FragCoord.xy,4.));if(smoothstep(pa,pb,pd)<=mod(pq.x*7.+pq.y*5.+pq.x*pq.y*3.,16.)/16.+.03)discard;}').replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nfloat b=vB<0.?-vB*uFesta:vB;float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*b+uRim*rim*(diffuseColor.rgb+.1);'); if (GR) GR.veste(s, { tex: 1 });
  };
  return matP_;
}

function formas() { // geometrias de base, uma vez
  const talhada = (det, seed) => { const g = new T.IcosahedronGeometry(1, det), P = g.attributes.position, pl = [], N = []; for (let i = 0; i < 10; i++) { const a = i * 2.4 + seed, h = 1 - 2 * (i + .5) / 10, r = sqrt(1 - h * h); pl.push([cos(a) * r, h, sin(a) * r, .76 + .15 * abs(sin(i * 5.3 + seed))]); }
    for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; let k = 1, q = v; for (const p of pl) { const d = v[0] * p[0] + v[1] * p[1] + v[2] * p[2]; if (d > 0 && p[3] / d < k) { k = p[3] / d; q = p; } } P.setXYZ(i, v[0] * k * 1.1, v[1] * k * 1.1, v[2] * k * 1.1); const l = [0, 1, 2].map(j => q[j] * .5 + v[j] * .5), m = hypot(...l); N.push(l[0] / m, l[1] / m, l[2] / m); } g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; };
  const plano = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
  const caixaR = r => { // cubo chanfrado: 44 triângulos, com normais que arredondam as quinas
    const P = [], N = [], h = .5, e = .5 - r, v = (s, a) => { const p = s.map((q, i) => q * (i === a ? h : e)), n = [0, 0, 0]; n[a] = s[a]; return [p, n]; }, tri = (a, b, c) => { const u = a[0], q = b[0], w = c[0], x = [q[0] - u[0], q[1] - u[1], q[2] - u[2]], y = [w[0] - u[0], w[1] - u[1], w[2] - u[2]], nx = x[1] * y[2] - x[2] * y[1], ny = x[2] * y[0] - x[0] * y[2], nz = x[0] * y[1] - x[1] * y[0]; if (nx * (u[0] + q[0] + w[0]) + ny * (u[1] + q[1] + w[1]) + nz * (u[2] + q[2] + w[2]) < 0) [b, c] = [c, b]; for (const k of [a, b, c]) { P.push(...k[0]); N.push(...k[1]); } }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, S = (x, y, z) => { const q = []; q[a] = x; q[b] = y; q[c] = z; return q; }; for (const s of [-1, 1]) quad(v(S(s, -1, -1), a), v(S(s, 1, -1), a), v(S(s, 1, 1), a), v(S(s, -1, 1), a)); for (const y of [-1, 1]) for (const z of [-1, 1]) quad(v(S(-1, y, z), b), v(S(1, y, z), b), v(S(1, y, z), c), v(S(-1, y, z), c)); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(v([x, y, z], 0), v([x, y, z], 1), v([x, y, z], 2)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; };
  const torno = (pf, n, facetado) => { const g = new T.LatheGeometry(pf.map(q => new T.Vector2(q[0], q[1])), n); if (n === 4) g.rotateY(PI / 4); return facetado ? plano(g) : g; };
  const irregular = (g, k, s) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + k * (sin(x * 5.1 + s) * cos(z * 4.3 - s) + .6 * sin(y * 6.7 + s * 2)); p.setXYZ(i, x * q, y * q, z * q); } return g; };
  G = {
    caixa: new T.BoxGeometry(1, 1, 1), caixaR: caixaR(.12), almofada: caixaR(.3), esf: new T.SphereGeometry(1, 14, 9), esfM: new T.SphereGeometry(1, 8, 6), lajota: plano(torno([[.72, 0], [.72, .7], [.6, 1], [.001, 1]], 4)), meia: new T.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2),
    cil: new T.CylinderGeometry(1, 1, 1, 12), cil6: new T.CylinderGeometry(1, 1, 1, 6), afila: new T.CylinderGeometry(.7, 1, 1, 10), cone: new T.ConeGeometry(1, 1, 12), cone5: plano(new T.ConeGeometry(1, 1, 5)),
    oct: plano(new T.OctahedronGeometry(1)), pedra: GR && GR.rico ? talhada(2, 2) : plano(irregular(new T.IcosahedronGeometry(1, 1), .09, 2)), pedra0: GR && GR.rico ? talhada(1, 5) : plano(irregular(new T.IcosahedronGeometry(1, 0), .1, 5)), copa: irregular(new T.IcosahedronGeometry(1, 2), .07, 1), copaM: irregular(new T.IcosahedronGeometry(1, 1), .08, 4), copaS: (() => { const g = new T.IcosahedronGeometry(1.06, 1), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); return g; })(), copaZ: (() => { const g = new T.IcosahedronGeometry(1.14, 0), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); return g; })(),
    florz: (() => { const p = [], n = [], tri = (a, b, d) => { for (const v of [a, b, d]) { p.push(...v); const l = hypot(v[0], 1.3, v[2]); n.push(v[0] / l, 1.3 / l, v[2] / l); } }; for (let i = 0; i < 5; i++) { const a = i * 1.2566, q = (r, w, y) => [sin(a + w) * r, y, cos(a + w) * r]; tri([0, -.05, 0], q(.7, -.52, .16), q(1.05, 0, .3)); tri([0, -.05, 0], q(1.05, 0, .3), q(.7, .52, .16)); } for (let i = 0; i < 3; i++) { const a = i * 2.094, b = a + 2.094; tri([sin(a) * .3, .0, cos(a) * .3], [sin(b) * .3, .0, cos(b) * .3], [0, .3, 0]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; })(),
    toro: new T.TorusGeometry(1, .22, 5, 12), arco: new T.TorusGeometry(1, .12, 6, 16, PI), disco: new T.CircleGeometry(1, 24), plano, torno,
    cristal: plano(torno([[.72, 0], [1, .55], [.62, .8], [.001, 1]], 6)),
    telha: torno([[1.02, 0], [1.0, .05], [.84, .15], [.86, .19], [.66, .35], [.68, .39], [.46, .58], [.48, .62], [.24, .82], [.001, 1]], 4, true),
    telhaR: torno([[1.04, 0], [1.0, .05], [.82, .16], [.84, .2], [.6, .38], [.62, .42], [.38, .62], [.4, .66], [.16, .86], [.001, 1]], 14, true)
  };
}
function tubo(pts, r0, r1, n = 8, lados = 6) { // galho ou cabo: pontos [x,y,z], raio de r0 a r1
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, n, 1, lados), p = g.attributes.position, v = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const r = mix(r0, r1, i / n); for (let j = 0; j <= lados; j++) { const k = i * (lados + 1) + j; v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q); p.setXYZ(k, v.x, v.y, v.z); } }
  return g;
}

let texLuz; // mancha de luz macia
function luzTex() { if (texLuz) return texLuz; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.22, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return texLuz = new T.CanvasTexture(c); }
const halo = (h, s, o = .8) => { const c = lin(h), p = new T.Sprite(new T.SpriteMaterial({ map: luzTex(), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false })); p.material.color.setRGB(...c); p.scale.set(s, s, 1); return p; };

// nuvem de brilhos fixos: 1 draw call para todos os halos do cenário. tipo 0 sempre, 1 só na festa, 2 vaga (sobe e desce)
function nuvem(lista) {
  const g = new T.BufferGeometry(), p = [], c = [], k = [];
  for (const q of lista) { p.push(q.x, q.y, q.z); const h = lin(q.cor); c.push(h[0] * q.op, h[1] * q.op, h[2] * q.op); k.push(q.tam, q.tipo || 0, q.fase == null ? (q.x * 7 + q.z * 3) % 6 : q.fase); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('cor', new T.Float32BufferAttribute(c, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: U.t, esc: U.esc, festa: U.festa },
    vertexShader: 'attribute vec3 cor,k;varying vec3 vC;uniform float t,esc,festa;void main(){vec3 p=position;float a=.85+.15*sin(t*1.6+k.z);if(k.y>1.5){p+=vec3(sin(t*.31+k.z),sin(t*.5+k.z*2.)*.7,cos(t*.27+k.z*3.))*1.1;a=.25+.75*pow(.5+.5*sin(t*1.3+k.z*5.),2.);}else if(k.y>.5)a*=festa;vec4 q=modelViewMatrix*vec4(p,1.);float d=-q.z;vC=cor*a*(1.-smoothstep(45.,120.,d)*.8)*smoothstep(.6,3.,d);gl_PointSize=a<.01?0.:min(k.x*esc/max(d,.1),360.);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=1.-d;gl_FragColor=vec4(vC*(a*a*.8+smoothstep(.3,.0,d)*.7),1.);}' }));
  o.frustumCulled = false; o.renderOrder = 4; return o;
}

// ================================================================ pessoas: poucos ossos, mesma interface das criaturas
/* o: pele, cabelo, roupa, roupa2, calca, lenco, bota, alt (altura), largo, idade('menino'|'idosa'), penteado, chapeu, extra(molde do tronco, G) */
function pessoa(o) {
  const g = new T.Group(), corpo = new T.Group(), H = o.alt || 1.65, k = H / 1.65, L = o.largo || 1, cb = o.cabelo, B = {}; g.add(corpo);
  const osso = (nome, pai, x, y, z, f) => { const m = new Molde(), q = new T.Group(); f(m); const h = m.malha(); q.add(h); q.position.set(x, y, z); pai.add(q); B[nome] = q; return q; };
  const pernaY = .52, troncoY = .5, ombroY = .98, cabY = 1.08;
  for (const s of [-1, 1]) osso(s < 0 ? 'pD' : 'pE', corpo, s * .115 * L, pernaY, 0, m => { m.add(G.afila, o.calca, 0, -.2, 0, .1, .42, .1, PI); m.add(G.esf, o.bota || '#4a2c3a', 0, -.44, .045, .115, .09, .17); m.add(G.cil, o.bota || '#4a2c3a', 0, -.35, 0, .105, .14, .105); });
  osso('tronco', corpo, 0, troncoY, 0, m => {
    m.add(G.torno([[.001, 0], [.2 * L, 0], [.27 * L, .06], [.25 * L, .2], [.2 * L, .4], [.13, .53], [.07, .58]], 16), { de: mc(o.roupa, '#1a1030', .25), ate: o.roupa }, 0, 0, 0, 1, 1, .86);
    if (o.saia) m.add(G.torno([[.36 * L, -.3], [.33 * L, -.16], [.24 * L, .1], [.2 * L, .16]], 16), { de: mc(o.saia, '#1a1030', .3), ate: o.saia }, 0, 0, 0, 1, 1, .9);
    if (o.roupa2) { m.add(G.torno([[.281 * L, .03], [.285 * L, .09], [.262 * L, .1]], 16), o.roupa2, 0, 0, 0, 1, 1, .87); m.add(G.caixaR, o.roupa2, 0, .27, .19 * L, .05, .36, .05, -.22); }
    if (o.lenco) { m.add(G.toro, o.lenco, 0, .53, .01, .16, .15, .2, PI / 2); m.add(G.cone, o.lenco, .07, .43, .17, .06, .2, .04, PI - .3, 0, .3); }
    if (o.extra) o.extra(m, G);
  });
  for (const s of [-1, 1]) osso(s < 0 ? 'bD' : 'bE', corpo, s * .215 * L, ombroY, 0, m => { m.add(G.afila, { de: o.roupa, ate: o.manga || o.roupa }, s * .035, -.17, 0, .07, .36, .07, 0, 0, s * .16); m.add(G.toro, o.roupa2 || o.roupa, s * .068, -.33, 0, .062, .062, .1, PI / 2); m.add(G.esf, o.pele, s * .08, -.4, .01, .068, .075, .07); if (s > 0 && o.mao) o.mao(m, G); });
  osso('cabeca', corpo, 0, cabY, 0, m => {
    const e = o.pele, sombra = mc(o.pele, '#8a2f4a', .35), alto = .3;
    m.add(G.cil, sombra, 0, .02, 0, .065, .12, .065); m.add(G.esf, e, 0, alto, 0, .275, .27, .265); m.add(G.esf, e, 0, alto - .11, .05, .215, .17, .2);
    for (const s of [-1, 1]) { m.add(G.esfM, e, s * .27, alto - .03, -.01, .045, .06, .04); m.add(G.esfM, mc(o.pele, '#ff5a6a', .4), s * .155, alto - .1, .2, .048, .03, .02, 0, s * .5); }
    m.add(G.esfM, mc(o.pele, '#c04a4a', .18), 0, alto - .055, .272, .03, .026, .026);
    m.add(tubo([[-.062, alto - .125, .243], [-.02, alto - .147, .262], [.03, alto - .146, .261], [.066, alto - .12, .242]], .009, .009, 6, 4), '#5a1c33');
    for (const s of [-1, 1]) m.add(tubo([[s * .055, alto + .098, .262], [s * .105, alto + .118, .25], [s * .16, alto + .092, .222]], .015, .009, 4, 4), mc(cb, '#20102a', .3));
    // cabelo
    const c = { de: mc(cb, '#120818', .35), ate: cb };
    if (o.penteado !== 'careca') { m.add(G.esf, c, 0, alto + .05, -.055, .3, .285, .28); for (const [x, y, z, s] of [[-.2, .2, .12, .11], [-.07, .245, .17, .115], [.08, .24, .165, .12], [.205, .19, .11, .11], [-.265, .06, .03, .08], [.265, .06, .03, .08]]) m.add(G.esfM, c, x, alto + y, z, s, s * .75, s * .75); }
    if (o.penteado === 'cachos') { for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .1 + .15 * ((i * 7) % 5) / 5; m.add(G.esfM, c, sin(a) * r * 1.2, alto + .32 + .16 * cos(i * 1.7) * .7, -.17 + cos(a) * r, .125, .12, .125); } m.add(G.toro, o.lenco, 0, alto + .19, -.12, .24, .24, .3, PI / 2 - .5); m.add(G.cone, o.lenco, .13, alto + .13, -.37, .06, .24, .03, .5 + PI, 0, .5); m.add(G.cone, o.lenco, .02, alto + .1, -.4, .06, .26, .03, .4 + PI); }
    if (o.penteado === 'coque') { m.add(G.esf, c, 0, alto + .3, -.16, .13, .12, .13); m.add(G.toro, o.lenco || '#d9a03a', 0, alto + .22, -.14, .1, .1, .1, PI / 2 - .4); }
    if (o.penteado === 'longo') { m.add(G.esf, c, 0, alto - .13, -.13, .26, .32, .17); m.add(tubo([[.2, alto - .05, .06], [.24, alto - .25, .04], [.19, alto - .42, .07]], .06, .03, 5, 6), c); m.add(tubo([[-.2, alto - .05, .06], [-.24, alto - .25, .04], [-.19, alto - .42, .07]], .06, .03, 5, 6), c); }
    if (o.barba) { m.add(G.esf, { de: o.barba, ate: mc(o.barba, '#ffffff', .1) }, 0, alto - .2, .13, .19, .16, .13); for (const s of [-1, 1]) m.add(G.esfM, o.barba, s * .07, alto - .1, .245, .08, .035, .035, 0, 0, s * -.35); }
    if (o.chapeu) o.chapeu(m, G, alto);
  });
  osso('olhos', B.cabeca, 0, .325, 0, m => { for (const s of [-1, 1]) { m.add(G.esfM, '#fff6ee', s * .098, 0, .232, .05, .062, .028, 0, s * .34); m.add(G.esfM, o.olho || '#2a1433', s * .1, -.004, .247, .036, .05, .024, 0, s * .34); m.add(G.esfM, '#ffffff', s * .1 + .013, .018, .266, .013, .015, .008, 0, 0, 0, { brilho: .8 }); } });
  if (o.idosa) { B.tronco.rotation.x = .16; B.cabeca.position.z = .09; }
  corpo.scale.set(k, k, k); const f0 = (o.fase || 0);
  let ph = 0, ult = null, mv = 0, gesto = 0;
  function anim(t, move, estado) {
    const dt = ult == null ? 0 : lim(t - ult, 0, .1); ult = t; mv += (move - mv) * min(1, dt * 10); ph += dt * (7 + 4.5 * max(0, move - 1)) * min(1.4, mv); gesto += ((estado === 'win' || estado === 'attack' ? 1 : estado === 'talk' ? .45 : 0) - gesto) * min(1, dt * 8);
    const a = sin(ph), w = .8 * min(1.35, mv), r = sin(t * 1.9 + f0);
    B.pE.rotation.x = -a * w; B.pD.rotation.x = a * w; B.bE.rotation.x = a * w * .8 - gesto * (1.9 + .35 * sin(t * 7 + f0)); B.bD.rotation.x = -a * w * .8 - (estado === 'win' ? gesto * 2 : 0); B.bE.rotation.z = .1 + mv * .1 + gesto * .25; B.bD.rotation.z = -.1 - mv * .1;
    corpo.position.y = abs(cos(ph)) * .055 * mv + (estado === 'win' ? abs(sin(t * 6)) * .16 : 0); B.tronco.scale.y = 1 + r * .014; B.tronco.rotation.y = a * .12 * mv; corpo.rotation.x = .1 * max(0, mv - .6) ;
    B.cabeca.position.y = cabY + r * .007; B.cabeca.rotation.set(estado === 'talk' ? sin(t * 5 + f0) * .06 : (o.idosa ? -.05 : 0), sin(t * .6 + f0) * .16 * (1 - min(1, mv)), sin(t * .8 + f0 * 2) * .04);
    const q = (t / 3.1 + f0) % 1; B.olhos.scale.y = q < .035 ? .1 : 1;
  }
  g.userData = { height: H, fly: false, anim, bones: B, pessoa: true }; anim(0, 0); return g;
}
const PINHO = '#8a5a3c', ELENCO = {
  dalva: { pele: '#a8683f', cabelo: '#4b2142', roupa: '#1c9c95', roupa2: '#ffb23e', calca: '#3b2f6b', lenco: '#ff8a2e', bota: '#5a2d2a', penteado: 'cachos', alt: 1.62, olho: '#3a1a22',
    extra: (m) => { m.add(G.caixaR, '#6b3f2a', 0, .1, 0, .58, .07, .5); m.add(G.caixaR, '#ffc95a', 0, .1, .235, .1, .09, .04); // cinto
      m.add(G.cil, '#8a4a22', -.27, .02, .1, .055, .03, .055); m.add(G.esfM, '#ffc34a', -.27, -.06, .1, .055, .07, .055, 0, 0, 0, { brilho: 1.6 }); m.add(G.cil, '#8a4a22', -.27, -.13, .1, .05, .025, .05); // lanterna
      m.add(G.cil, '#9b6a3e', .28, -.05, .05, .017, .28, .017, .1); m.add(G.caixaR, '#8d93b5', .28, .1, .06, .06, .07, .16); // martelo
      m.add(G.cil, '#7a4b30', .02, .3, -.24, .022, 1.35, .022, 0, 0, .55); m.add(G.oct, '#ffe08a', -.36, .88, -.24, .06, .11, .06, 0, 0, .55, { brilho: 1.5 }); m.add(G.almofada, '#3f3277', 0, .27, -.23, .3, .34, .18); } },
  cidalia: { pele: '#7b4a33', cabelo: '#e9e4f2', roupa: '#8c4f9e', roupa2: '#ffd27a', saia: '#6b3b86', calca: '#4b2c55', lenco: '#f3b23c', penteado: 'coque', alt: 1.45, largo: 1.08, idosa: 1, fase: 1,
    extra: m => { m.add(G.torno([[.3, .2], [.29, .34], [.16, .52], [.1, .56]], 14), { de: '#c64f6b', ate: '#e8788a' }, 0, 0, 0, 1, 1, .92); }, mao: m => { m.add(G.cil, PINHO, .1, -.62, .06, .02, .95, .02); m.add(G.oct, '#ffd27a', .1, -.1, .06, .045, .08, .045, 0, 0, 0, { brilho: .8 }); } },
  nonato: { pele: '#e2b08a', cabelo: '#7a5236', roupa: '#f3e6cf', roupa2: '#d9733a', calca: '#7d5b4b', alt: 1.6, largo: 1.4, barba: '#7a5236', fase: 2,
    extra: m => { m.add(G.esf, '#f3e6cf', 0, .16, .07, .3, .24, .26); m.add(G.caixaR, '#ffffff', 0, .06, .31, .34, .42, .04, -.05); }, chapeu: (m, G, a) => { m.add(G.cil, '#fff8ea', 0, a + .24, -.02, .25, .14, .25); m.add(G.esf, '#fff8ea', 0, a + .39, -.02, .31, .17, .3); } },
  quiteria: { pele: '#c98a5e', cabelo: '#c2572f', roupa: '#d8486a', roupa2: '#ffe0a8', saia: '#a32f5b', calca: '#6a2448', lenco: '#ffe0a8', penteado: 'longo', alt: 1.64, fase: 3,
    chapeu: (m, G, a) => { m.add(G.torno([[.42, 0], [.4, .02], [.24, .05], [.22, .17], [.1, .23], [.001, .24]], 16), { de: '#e8b45a', ate: '#f6d58c' }, 0, a + .16, -.04, 1, 1, 1, -.12); m.add(G.toro, '#d8486a', 0, a + .23, -.045, .225, .225, .14, PI / 2 - .12); } },
  bento: { pele: '#8d5636', cabelo: '#2b1a2e', roupa: '#ffb43c', roupa2: '#2f7fbd', calca: '#2f5f9e', alt: 1.12, fase: 4, chapeu: (m, G, a) => { m.add(G.meia, '#2f7fbd', 0, a + .1, -.03, .31, .25, .3); m.add(G.almofada, '#2f7fbd', 0, a + .12, .27, .3, .05, .22, .12); m.add(G.esfM, '#ffb43c', 0, a + .36, -.03, .05); } },
  anselmo: { pele: '#b4724a', cabelo: '#9a9aa8', roupa: '#4b7f5b', roupa2: '#e0a24a', calca: '#59483f', barba: '#b9b9c6', alt: 1.74, largo: 1.15, fase: 5,
    extra: m => { m.add(G.caixaR, '#7a4b30', 0, .1, 0, .64, .09, .52); m.add(G.caixaR, '#7a4b30', .27, -.02, .1, .12, .2, .1); }, chapeu: (m, G, a) => { m.add(G.meia, '#a5673a', 0, a + .1, -.03, .31, .24, .3); m.add(G.cil, '#e9d9a0', .27, a + .08, .08, .016, .22, .016, 1.2, .3); } },
  ofelia: { pele: '#e9c3a4', cabelo: '#57407a', roupa: '#46618f', roupa2: '#9fe3d0', saia: '#39507e', calca: '#2f2a55', lenco: '#7fd8c4', penteado: 'longo', alt: 1.58, fase: 6,
    chapeu: (m, G, a) => { m.add(G.torno([[.001, .02], [.43, 0], [.45, .05], [.34, .2], [.16, .31], [.001, .33]], 16), { de: '#3fb5a8', ate: '#8ff0d8' }, 0, a + .17, -.03); for (let i = 0; i < 6; i++) m.add(G.esfM, '#e8fff4', sin(i * 1.05) * .28, a + .37 - (i % 2) * .05, -.03 + cos(i * 1.05) * .28, .045, .02, .045, 0, 0, 0, { brilho: .7 }); },
    mao: m => { m.add(G.torno([[.09, 0], [.15, .13], [.16, .16]], 10), '#b9854e', .1, -.68, .06); for (let i = 0; i < 4; i++) m.add(G.esfM, i % 2 ? '#8ff0d8' : '#c9b0ff', .1 + sin(i * 1.6) * .07, -.52, .06 + cos(i * 1.6) * .07, .06, .045, .06, 0, 0, 0, { brilho: .5 }); } },
  gaspar: { pele: '#d39a70', cabelo: '#37284f', roupa: '#5b4aa8', roupa2: '#ffc75a', calca: '#3a2f5e', lenco: '#ff7a5a', alt: 1.78, largo: .9, fase: 7,
    extra: m => { m.add(G.almofada, '#a5673a', .27, .08, .06, .16, .26, .3); m.add(G.caixaR, '#8a4f2a', 0, .32, .0, .05, .62, .5, 0, 0, -.75); m.add(G.caixaR, '#fff3d6', .3, .23, .06, .03, .12, .2, 0, 0, -.2); }, chapeu: (m, G, a) => { m.add(G.torno([[.33, 0], [.31, .03], [.25, .05], [.27, .17], [.001, .2]], 16), '#5b4aa8', 0, a + .15, -.02, 1, 1, 1, -.05); m.add(G.oct, '#ffc75a', 0, a + .24, .24, .05, .07, .02, 0, 0, 0, { brilho: .9 }); } }
};

// ================================================================ planta do mapa
const VILA = [-50, -12], TORRE = [62, 40], PONTE = { x: 22, z: 5, meio: 6.6, larg: 1.55 }, ILHA = { x: 24.6, z: -13.2, r: 2.7 };
const LIM = { x0: -78, x1: 76, z0: -46, z1: 53 };
const RIO = [[40, 84], [35, 62], [31, 44], [24, 26], [22, 6], [24.6, -13], [22, -27], [13, -37], [5, -46], [4, -56]];
const TRILHAS = [
  [[-50, -12], [-38, -10], [-28, -8], [-18, -1], [-8, 5], [4, 7], [14, 5], [22, 5], [31, 5], [40, -3], [49, -4], [56, 6], [57, 18], [60, 28], [62, 33]], // tronco principal
  [[-6, 5], [-3, -6], [2, -18], [-2, -30], [-1, -44]],                 // para a gruta
  [[-18, -1], [-21, 14], [-15, 28], [-4, 35]],                       // volta do sul: árvore do raio
  [[-3, 8], [0, 18], [8, 27]],                                       // poste velho
  [[-2, -32], [-14, -32], [-25, -29], [-36, -24], [-46, -15]],         // atalho para a vila (pedra)
  [[-50, -12], [-56, 4], [-58, 18], [-64, 28]], [[-50, -12], [-60, -14], [-71, -20]], [[-52, -14], [-55, -26], [-56, -36]], [[-54, 0], [-47, 9]],
  [[49, -4], [47, -14]], [[56, 6], [63, 3]], [[62, 33], [54, 38], [56, 49], [62, 50]], [[14, 5], [12, -8]]
];
const MANCHAS = [ // x, z, raio cheio, raio de fora, altura
  [-50, -12, 8, 15, .3], [-6, 13, 6, 11, .45], [8, 28, 4.5, 8, .5], [-31, -8, 5, 8, .35], [62, 39, 10.5, 25, 5], [-72, -22, 2.4, 11, 4.6], [-1, -42, 4, 9, .35], [51, -5, 4, 7, .7],
  [1, -10, 5, 8, .4], [0, 30, 3, 6, .5], [41, -2, 4.5, 8, .5], [57, 9, 5, 8, 1], [-20, 14, 4, 7, .6], [-13, 36, 4, 7, .7], [13, 20, 4, 7, .4], [45, 13, 4, 7, .6], [66, -9, 4, 7, .8], [48, 24, 4, 7, 1.1], [-3, -24, 4, 7, .4], [-46, 14, 4, 7, .3], [16, -2.6, 3.4, 5.5, .3]
];
const POCOS = [{ id: 'poco', x: 16, z: -2.8, r: 2.1 }, { id: 'tanque', x: -46, z: 14.5, r: 2.5 }];

function criar(T_, tempo) {
T = T_; U.t = tempo || U.t; U.rim.value = new T.Color(.3, .24, .4); U.nevoaC.value = new T.Color(1, 1, 1); U.nevoa.value = new T.Vector2(30, 100); if (!G) formas();
const rico = !!(GR && GR.rico && window.CASARIO); let K = null, fumoRoxa = null; // K: construções e folhagem novas
const R = sorteio(77), grupo = new T.Group(), col = [], brilhos = [], luzes = [] /* luz dos lampiões para o mapa da praça: x, z, raio, força */, V3 = (x, y, z) => new T.Vector3(x, y, z);
const suave = (P, passo) => { const c = new T.CatmullRomCurve3(P.map(p => V3(p[0], 0, p[1])), false, 'centripetal'), n = ceil(c.getLength() / passo); return c.getSpacedPoints(n).map(q => [q.x, q.z]); };
const seg = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], h = lim(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1)); return hypot(x - a[0] - X * h, z - a[1] - Z * h); };
const poli = (x, z, P) => { let m = 1e18, a = P[0]; for (let i = 1; i < P.length; i++) { const b = P[i], X = b[0] - a[0], Z = b[1] - a[1], u = x - a[0], v = z - a[1]; let h = (u * X + v * Z) / (X * X + Z * Z || 1); h = h < 0 ? 0 : h > 1 ? 1 : h; const c = u - X * h, e = v - Z * h, q = c * c + e * e; if (q < m) m = q; a = b; } return Math.sqrt(m); };
const rio = suave(RIO, 2), trilhas = TRILHAS.map(p => suave(p, 2.2));
const larg = z => 3.7 + 4.6 * exp(-(((z - ILHA.z) / 7) ** 2));
const dRio = (x, z) => poli(x, z, rio) - larg(z);
const dTrilha = (x, z) => { let d = 1e9; for (const p of trilhas) d = min(d, poli(x, z, p)); return d; };
const ruimEm = (x, z) => ss(27, 35, x + sin(z * .3) * 1.5);

// ---------------------------------------------------------------- relevo em grade
const P0 = 1.2, X0 = -90, Z0 = -64, NX = 151, NZ = 111, H = new Float32Array(NX * NZ), DR = new Float32Array(NX * NZ), DT = new Float32Array(NX * NZ);
const naBase = (x, z) => { let y = 1.25 * sin(x * .075 + 1) * cos(z * .083) + .6 * sin(x * .19 + z * .13) + .22 * sin(x * .43 - z * .37) + .5; return y; };
for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
  const x = X0 + i * P0, z = Z0 + k * P0, s = i + k * NX, dr = DR[s] = dRio(x, z), dt = DT[s] = dTrilha(x, z); let y = naBase(x, z);
  y = mix(.42 + y * .28, y, ss(1.8, 7, dt));
  let topo = 0; for (const [a, b, r0, r1, h] of MANCHAS) { const q = 1 - ss(r0, r1, hypot(x - a, z - b)); if (h > 3) { topo = max(topo, q * h); y = mix(y, y * .3, q); } else y = mix(y, h, q); } y += topo;
  y = mix(y, .32, 1 - ss(1.5, 7, dr)); y = mix(y, -2.3, 1 - ss(-2.6, .5, dr));
  const di = hypot(x - ILHA.x, z - ILHA.z); y = max(y, mix(.55, -2.3, ss(1.8, 4.2, di)));
  for (const p of POCOS) y = mix(y, -1.15, 1 - ss(p.r * .45, p.r + .5, hypot(x - p.x, z - p.z)));
  const fora = max(LIM.x0 - x, x - LIM.x1, LIM.z0 - z, z - LIM.z1, 0); if (fora > 0) { const q = ss(-3, 4, dr); y += q * (fora * .75 * (1 + .35 * sin(x * .4 + z * .3) * cos(z * .37)) + ss(0, 3, fora) * 1.2); }
  const gr = hypot(x + 1, z + 52); y += 7 * (1 - ss(5, 15, gr)) * ss(-45, -49.5, z); // morro da gruta
  H[s] = y;
}
const amostra = (A, x, z) => { const a = lim((x - X0) / P0, 0, NX - 1.001), b = lim((z - Z0) / P0, 0, NZ - 1.001), i = a | 0, k = b | 0, u = a - i, v = b - k, s = i + k * NX; return (A[s] * (1 - u) + A[s + 1] * u) * (1 - v) + (A[s + NX] * (1 - u) + A[s + NX + 1] * u) * v; };
const terra = (x, z) => amostra(H, x, z);
const naPonte = (x, z) => abs(x - PONTE.x) < PONTE.meio && abs(z - PONTE.z) < PONTE.larg + .25;
const arcoP = x => .42 + .95 * cos((x - PONTE.x) / PONTE.meio * PI / 2);
const passagens = [{ ax: 15.4, bx: 23.4, z: ILHA.z, l: .95, y: .12, aberta: false }]; // pedras que sobem até a ilhota
const naPassagem = (x, z) => { for (const p of passagens) if (p.aberta && x > p.ax && x < p.bx && abs(z - p.z) < p.l) return p; return null; };
function chao(x, z) { let y = terra(x, z); if (naPonte(x, z)) y = max(y, arcoP(x)); const p = naPassagem(x, z); return p ? max(y, p.y) : y; }

// ---------------------------------------------------------------- células
const CX = 30, CZ = 27, ncx = 6, ncz = 5, celulas = [];
for (let k = 0; k < ncz; k++) for (let i = 0; i < ncx; i++) celulas.push({ i, k, m: new Molde(), perto: new Molde(), longe: new Molde(), nevoa: new Molde(), relva: [], flores: [], g: new T.Group(), cx: X0 + (i + .5) * CX, cz: Z0 + (k + .5) * CZ });
const cel = (x, z) => celulas[lim(floor((x - X0) / CX), 0, ncx - 1) + lim(floor((z - Z0) / CZ), 0, ncz - 1) * ncx];
const em = (x, z, ry, s, y) => cel(x, z).m.em(x, y == null ? terra(x, z) : y, z, ry, s);
const colide = (x, z, r, alto) => { const c = { x, z, r, alto: alto || 1 }; col.push(c); return c; };
const brilho = (x, y, z, cor, tam, op, tipo) => { brilhos.push({ x, y, z, cor, tam, op, tipo }); if (K && !tipo && x < -20 && tam > 2 && /^#ffa|^#ffb/.test(cor)) luzes.push([x, z, tam * 1.25, op * 1.5]); };
if (rico) { K = CASARIO.criar({ T, G, Molde, lin, mc, terra, tubo, tufos: (x, z) => cel(x, z).m.tuf }); Molde.Tufos = K.Tufos; for (const g of [G.copa, G.copaM, G.copaS, G.copaZ]) COPAS.add(g); Molde.fofo = true; for (const c of celulas) { c.m.tuf = new K.Tufos(); c.m.tufFora = true; c.nevoa.t = null; } }

// ================================================================ vegetação
const F_BOA = [['#125a5a', '#63d3a2'], ['#1b5f4a', '#9add78'], ['#8d2f6d', '#ffa9c6'], ['#0f4f6b', '#58c8d6']];
function arvore(pal, seed, simples) {
  const r = sorteio(seed * 131 + 7), m = new Molde(), d = r() - .5, c = V3(d, 3.3, 0); if (simples && Molde.fofo) m.tuf = { bola() {} }; /* as folhas vêm da árvore cheia */ m.em(0, 0, 0);
  m.add(tubo([[0, -.4, 0], [d * .5, .9, .1], [-d * .3, 1.9, 0], [d, 3, 0]], .3, .12, simples ? 3 : 6, simples ? 4 : 7), { de: '#4e3350', ate: '#a3746b' });
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); if (!simples) m.add(tubo([[sin(a) * .15, .35, cos(a) * .15], [sin(a) * .45, .1, cos(a) * .45], [sin(a) * .85, -.15, cos(a) * .85]], .12, .04, 3, 5), '#5b3d55'); }
  const N = 6; for (let i = 0; i < N; i++) { const a = i * 2.4 + r(), e = i === 0 ? 0 : .95 + r() * .25, s = i === 0 ? 1.35 : .8 + r() * .35, x = d + sin(a) * e, y = i === 0 ? 3.75 : 2.7 + r() * .75, z = cos(a) * e; m.add(simples ? (i ? G.copaZ : G.copaS) : i ? G.copaM : G.copa, { de: pal[0], ate: pal[1] }, x, y, z, s, s * .84, s, 0, r() * 6, 0, { centro: c, fofo: .55, escuro: .25, vento: .05, ventoTudo: 1 }); }
  if (!simples) for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(), e = .9 + r() * .7, x = d + sin(a) * e, z = cos(a) * e, l = .6 + r() * 1; m.add(G.caixa, '#8fe9d4', x, 2.5 - l / 2, z, .014, l, .014, 0, 0, 0, { brilho: .55, vento: .03, ventoTudo: 1 }); m.add(G.oct, pal[1], x, 2.45 - l, z, .06, .12, .06, 0, 0, 0, { brilho: 1.3, vento: .03, ventoTudo: 1 }); }
  return m;
}
function torta(seed, pano, simples) {
  const r = sorteio(seed * 97 + 5), m = new Molde(), pts = [], g = r() * 6; if (simples && Molde.fofo) m.tuf = { bola() {} }; m.em(0, 0, 0);
  for (let i = 0; i < 7; i++) { const a = g + i * 1.05, e = .1 + i * .11; pts.push([sin(a) * e, -.4 + i * .72, cos(a) * e]); }
  m.add(tubo(pts, .34, .1, simples ? 6 : 12, simples ? 4 : 7), GR && GR.rico ? { de: '#3d2454', ate: '#8a5296' } : { de: '#2a1840', ate: '#6b3c78' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, GR && GR.rico ? { mat: GR.MAT.madeira } : {});
  for (let i = 0; i < 5; i++) { const q = pts[2 + i % 5], a = r() * 6, l = 1 + r(); m.add(tubo([q, [q[0] + sin(a) * l * .5, q[1] + .5, q[2] + cos(a) * l * .5], [q[0] + sin(a + .9) * l, q[1] + .35 + r() * .5, q[2] + cos(a + .9) * l], [q[0] + sin(a + 1.6) * l * 1.1, q[1] - .1, q[2] + cos(a + 1.6) * l * 1.1]], .1, .02, simples ? 3 : 6, simples ? 3 : 5), { de: '#4d2b62', ate: '#7d4585' }); const x = q[0] + sin(a + .9) * l, z = q[2] + cos(a + .9) * l; m.add(simples ? G.copaZ : G.copaM, { de: '#3a1c5e', ate: '#b04c96' }, x, q[1] + .55, z, .55 + r() * .3, .3, .55 + r() * .3, 0, r() * 6, 0, { escuro: .3, vento: .05, ventoTudo: 1 }); }
  for (let i = 0; i < 5; i++) { const q = pts[1 + i % 5], a = r() * 6; m.add(G.cristal, { de: '#a3277f', ate: '#ff7ac8' }, q[0] + sin(a) * .2, q[1], q[2] + cos(a) * .2, .09, .5 + r() * .5, .09, .9, a, 0, { brilho: .9 }); }
  if (pano) { for (const [i, c] of [[2, '#e8c07a'], [3, '#d97b5a']]) { const q = pts[i]; m.add(G.toro, c, q[0], q[1], q[2], .3, .3, .5, PI / 2); m.add(G.caixaR, c, q[0] + .3, q[1] - .25, q[2], .05, .5, .12, 0, 0, .15, { vento: .06 }); } for (const s of [-1, 1]) m.add(G.cil6, '#c99a62', s * .75, .95, 0, .05, 2.2, .05, 0, 0, s * .32); }
  return m;
}
const boas = [0, 1, 2, 3, 0, 1].map((p, i) => arvore(F_BOA[p], i + 1)), tortas = [1, 2, 3].map(i => torta(i)), boasS = [0, 1, 2, 3, 0, 1].map((p, i) => arvore(F_BOA[p], i + 1, 1)), tortasS = [1, 2, 3].map(i => torta(i, 0, 1)), remendadas = [4, 5].map(i => torta(i, 1));
// vulto: a mesma árvore vista de muito longe, na névoa (uns 80 triângulos)
function vulto(o, de, ate) { const m = new Molde(); if (Molde.fofo) m.t = null; const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < o.p.length; i += 3) if (o.p[i + 1] > 1.9) { b[0] = min(b[0], o.p[i]); b[1] = max(b[1], o.p[i]); b[2] = min(b[2], o.p[i + 1]); b[3] = max(b[3], o.p[i + 1]); b[4] = min(b[4], o.p[i + 2]); b[5] = max(b[5], o.p[i + 2]); }
  const X = (b[0] + b[1]) / 2, Z = (b[4] + b[5]) / 2, rx = (b[1] - b[0]) / 2, rz = (b[5] - b[4]) / 2, h = b[3] - b[2]; const fo = Molde.fofo; Molde.fofo = false; m.em(0, 0, 0).add(G.cil6, { de: mc(de, '#1a1030', .4), ate: mc(de, '#8a6a7a', .4) }, X * .4, 1.4, Z * .4, .2, 3.4, .2); for (const [x, y, z, s] of [[0, .62, 0, .72], [.42, .4, .3, .5], [-.45, .45, -.3, .5]]) m.add(G.copaZ, { de, ate }, X + x * rx, b[2] + h * y, Z + z * rz, rx * s, h * .34, rz * s, 0, x * 9, 0); Molde.fofo = fo; return m; }
const boasV = boasS.map((o, i) => vulto(o, ...F_BOA[[0, 1, 2, 3, 0, 1][i]])), tortasV = tortasS.map(o => vulto(o, '#3a1c5e', '#b04c96'));
const moita = (x, z, s, pal) => { const m = em(x, z, R() * 6, s); for (let i = 0; i < 3; i++) m.add(G.copaM, { de: pal[0], ate: pal[1] }, (i - 1) * .5, .28 + (i === 1 ? .15 : 0), (i % 2) * .3, .55, .45, .5, 0, i, 0, { centro: V3(x, terra(x, z), z), fofo: .4, escuro: .3 }); };
const pedra = (x, z, s, cor = '#8d86ad', h = .75) => em(x, z, R() * 6).add(s > .6 ? G.pedra : G.pedra0, { de: mc(cor, '#2a2050', .45), ate: mc(cor, '#ffffff', .12) }, 0, s * h * .35, 0, s, s * h, s, R() * .3, 0, R() * .3);
function cristais(x, z, s, cor, n = 6, op = .3) { const m = em(x, z, R() * 6, s); for (let i = 0; i < n; i++) { const a = i * 2.4, e = i ? .3 + R() * .35 : 0, h = i ? .5 + R() * .7 : 1.7; m.add(G.cristal, { de: mc(cor, '#1a1040', .6), ate: mc(cor, '#ffffff', .25) }, sin(a) * e, -.12, cos(a) * e, .13 + h * .06, h, .13 + h * .06, i ? cos(a) * .4 : .05, 0, i ? -sin(a) * .4 : 0, { brilho: .75 }); } brilho(x, terra(x, z) + s * .7, z, cor, 3 * s, op); }

// ================================================================ vila
const janela = (m, x, y, z, w, h, ry, acesa = 1) => { // acesa: 1 sempre, -1 só na festa
  m.add(G.caixaR, '#6d4058', x, y, z, w + .16, h + .16, .1, 0, ry); const o = { brilho: acesa > 0 ? 1.5 : -1.7 }; m.add(G.caixaR, acesa > 0 ? '#ffc561' : '#c98f58', x + sin(ry) * .04, y, z + cos(ry) * .04, w, h, .08, 0, ry, 0, o);
  m.add(G.caixa, '#6d4058', x + sin(ry) * .085, y, z + cos(ry) * .085, .05, h, .03, 0, ry); m.add(G.caixa, '#6d4058', x + sin(ry) * .085, y, z + cos(ry) * .085, w, .05, .03, 0, ry); };
function casa(x, z, ry, tel, o = {}) {
  if (K) return casaNova(x, z, ry, tel, o);
  const s = o.s || 1, y = terra(x, z), m = em(x, z, ry, s, y), W = o.w || 3.6, D = 3.1, A = 2.3, lz = o.acesa === undefined ? 1 : o.acesa, tc = { de: mc(tel, '#2a1040', .35), ate: mc(tel, '#fff0d0', .12) };
  m.add(G.caixaR, { de: '#7f7396', ate: '#a79fba' }, 0, .1, 0, W + .4, .7, D + .4); m.add(G.caixaR, { de: '#d9b48f', ate: '#fff0d6' }, 0, 1.4, 0, W, A, D);
  m.add(o.redonda ? G.telhaR : G.telha, tc, 0, 2.42, 0, W * .73, 2.1, D * .78); m.add(G.caixaR, '#6a4058', 0, 2.42, 0, W + .3, .16, D + .3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(G.caixaR, '#7d4f5a', a * (W / 2 - .06), 1.35, b * (D / 2 - .06), .24, 2.3, .24);
  m.add(G.torno([[.001, .0], [.47, 0], [.47, 1.1], [.4, 1.42], [.22, 1.62], [.001, 1.68]], 12), '#6a3b4a', 0, .4, D / 2 - .02, 1, 1, .2); m.add(G.torno([[.001, 0], [.37, 0], [.37, 1.05], [.31, 1.32], [.17, 1.48], [.001, 1.52]], 12), { de: mc(tel, '#3a1840', .3), ate: tel }, 0, .42, D / 2 + .04, 1, 1, .2); m.add(G.esfM, '#ffd36b', .22, 1.05, D / 2 + .14, .05, .05, .05, 0, 0, 0, { brilho: .7 });
  m.add(G.caixaR, '#a79fba', 0, .28, D / 2 + .5, 1.3, .22, .7);
  for (const a of [-1, 1]) { janela(m, a * W * .33, 1.55, D / 2 + .01, .56, .72, 0, lz); m.add(G.caixaR, '#8a5a3c', a * W * .33, 1.05, D / 2 + .17, .8, .2, .28); if (!o.vazia) for (let i = 0; i < 4; i++) m.add(G.copaM, ['#ff8fb0', '#ffd36b', '#8fe0a0'][(i + (a > 0)) % 3], a * W * .33 + (i - 1.5) * .18, 1.2 + (i % 2) * .05, D / 2 + .19, .11); }
  janela(m, W / 2 + .01, 1.55, 0, .7, .72, PI / 2, lz); janela(m, -W / 2 - .01, 1.55, 0, .7, .72, -PI / 2, lz);
  m.add(G.caixaR, '#a07a80', W * .26, 3.75, -.45, .5, 1.5, .5); m.add(G.caixaR, '#7d5560', W * .26, 4.5, -.45, .62, .16, .62);
  m.add(G.oct, '#ffe08a', 0, 4.72, 0, .13, .26, .13, 0, 0, 0, { brilho: lz > 0 ? 1.5 : -1.6 });
  const px = (a, b) => [x + (a * cos(ry) + b * sin(ry)) * s, z + (-a * sin(ry) + b * cos(ry)) * s];
  const [hx, hz] = px(0, D / 2 + .7); brilho(hx, y + 1.5 * s, hz, '#ffb050', 3.6, .3, lz > 0 ? 0 : 1); colide(x, z, 2.35 * s, 5); for (const a of [-1.05, 1.05]) { const [cx, cz] = px(a, 0); colide(cx, cz, 1.75 * s, 5); }
  return { x, z, y, ry, px };
}
const TIPOS = { '-58': 'rosa', '-43.5': 'padaria', '-62.5': 'bento', '-41': 'amarela', '-61': 'roxa', '-70': 'rute' };
function casaNova(x, z, ry, tel, o) { const s = o.s || 1, y = terra(x, z), W = 3.6, D = 3.1, ac = o.acesa === undefined ? 1 : o.acesa, px = (a, b) => [x + (a * cos(ry) + b * sin(ry)) * s, z + (-a * sin(ry) + b * cos(ry)) * s];
  K.casa(em(x, z, ry, s, y), TIPOS[x], tel, { W, acesa: ac, vazia: o.vazia }); const [hx, hz] = px(-.66, D / 2 + .5); brilho(hx, y + 1.8 * s, hz, '#ffb050', 2.6, .4, ac > 0 ? 0 : 1); colide(x, z, 2.35 * s, 5); for (const a of [-1.05, 1.05]) { const [cx, cz] = px(a, 0); colide(cx, cz, 1.75 * s, 5); } return { x, z, y, ry, px }; }
const virado = (x, z) => atan2(VILA[0] - x, VILA[1] - z);
casa(-58, -21, virado(-58, -21), '#e0608a', {}); const padaria = casa(-43.5, -21.5, virado(-43.5, -21.5), '#ef8a2e', { s: 1.12, redonda: 1 }); const casaBento = casa(-62.5, -9.5, virado(-62.5, -9.5), '#4a90d6', { redonda: 1 }); casa(-41, -1.5, virado(-41, -1.5), '#e0b040', { s: .95 });
casa(-61, 4.5, virado(-61, 4.5) + .2, '#8a62c8', { s: .92 }); const casaRute = casa(-70, 14, PI / 2 - .25, '#4fa06a', { s: .95, vazia: 1, acesa: -1 });
{ // forno e balcão da padaria
  const [x, z] = padaria.px(-3, 1.3), m = em(x, z, padaria.ry); m.add(G.caixaR, '#a79fba', 0, .4, 0, 1.7, .9, 1.4); m.add(G.meia, { de: '#b8644a', ate: '#e8a07a' }, 0, .8, 0, .85, .8, .75); m.add(G.cil, '#3a1a2a', 0, 1.02, .66, .3, .1, .3, PI / 2); m.add(G.cil, '#ff8a3a', 0, 1, .7, .24, .06, .24, PI / 2, 0, 0, { brilho: -2.2 }); m.add(G.cil, '#8a5a50', .3, 1.75, -.2, .14, .7, .14); colide(x, z, .95);
  const [a, b] = padaria.px(2.7, 2.1), q = em(a, b, padaria.ry); q.add(G.caixaR, '#9a6a45', 0, .5, 0, 1.5, .14, .7); for (const s of [-.6, .6]) q.add(G.caixaR, '#6d4a3c', s, .22, 0, .12, .5, .5); for (let i = 0; i < 4; i++) q.add(G.esfM, { de: '#a8602e', ate: '#eab06a' }, -.5 + i * .32, .64, (i % 2) * .15 - .08, .17, .1, .12); colide(a, b, .75); }
function lampiao(x, z, ry = 0, aceso = 1, alto = 2.7) { const y = terra(x, z), m = em(x, z, ry, 1, y); if (K) K.lampiao(m, alto, aceso); else { m.add(G.cil6, '#5a4a80', 0, .15, 0, .2, .35, .2); m.add(tubo([[0, 0, 0], [0, alto * .7, 0], [.05, alto, 0], [.35, alto + .22, 0], [.62, alto, 0]], .065, .04, 10, 6), { de: '#3b2f60', ate: '#7a68a8' }); m.add(G.cone5, '#5a4a80', .62, alto - .1, 0, .2, .16, .2); m.add(G.cristal, { de: '#ff9a35', ate: '#ffe9a0' }, .62, alto - .55, 0, .14, .42, .14, 0, 0, 0, { brilho: aceso > 0 ? 1.7 : -1.9 }); m.add(G.cil6, '#5a4a80', .62, alto - .57, 0, .12, .06, .12); } brilho(x + cos(ry) * .62, y + alto - .35, z - sin(ry) * .62, '#ffa040', 3, .42, aceso > 0 ? 0 : 1); colide(x, z, .22); }
[[-56, -17.5, .6, 1], [-43.5, -14.5, 2.4, 1], [-56.5, -5, -.6, -1], [-45, -5.5, -2.2, -1], [-35.5, -12.6, PI / 2, 1], [-57.5, 10, 0, -1], [-61, 24, .4, -1], [-48.5, 8.5, 1, 1]].forEach(q => lampiao(...q));
{ // lampião grande da praça (personagem da história)
  const m = em(-45.8, -9.4, 0); m.add(G.torno([[.62, 0], [.6, .2], [.42, .26], [.38, .45], [.16, .6], [.12, .8]], K ? 14 : 8, !K), { de: '#6f6388', ate: '#a596b4' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, K ? { mat: GR.MAT.bloco, escT: .7 } : {}); m.add(G.cil6, { de: '#4a3b74', ate: '#7f6db4' }, 0, 1.9, 0, .11, 2.5, .11); m.add(G.toro, '#ffc65a', 0, 2.6, 0, .17, .17, .2, PI / 2); m.add(G.torno([[.001, 0], [.26, .06], [.34, .2]], 8, true), '#6a5a96', 0, 3.05, 0); for (let i = 0; i < 4; i++) m.add(G.cil6, '#6a5a96', sin(i * PI / 2) * .3, 3.6, cos(i * PI / 2) * .3, .03, .8, .03); m.add(G.torno([[.5, 0], [.42, .08], [.2, .25], [.05, .5], [.001, .7]], 8, true), '#8a5cc0', 0, 3.95, 0); m.add(G.oct, '#ffc65a', 0, 4.7, 0, .08, .16, .08); colide(-45.8, -9.4, .7); }
{ // fonte
  const m = em(VILA[0], VILA[1], 0); if (K) K.fonte(m, VILA[0], VILA[1], terra(...VILA)); else m.add(G.torno([[2.1, 0], [2.15, .18], [1.95, .3], [1.98, .62], [1.72, .66], [1.68, .3], [.001, .28]], 12, true), { de: '#7f74a6', ate: '#cfc4e2' }); m.add(G.torno([[.34, .2], [.22, .7], [.26, 1.1], [.85, 1.35], [.9, 1.45], [.72, 1.42], [.001, 1.3]], 12, true), { de: '#8d82b4', ate: '#ddd2ee' }); for (let i = 0; i < 6; i++) m.add(G.oct, '#ffc65a', sin(i * PI / 3) * 1.98, .5, cos(i * PI / 3) * 1.98, .09, .14, .09, 0, 0, 0, { brilho: .6 }); colide(VILA[0], VILA[1], 2.2).cam = 1; brilho(VILA[0], terra(...VILA) + 2.3, VILA[1], '#6ff0e0', K ? 5 : 6, K ? .13 : .5); }
{ // calçamento em anel, bandeirinhas de luz entre as casas
  const m = em(VILA[0], VILA[1], 0, 1); for (let a = 0; a < 3; a++) { const r = 3.1 + a * 1.25, n = floor(r * 4.6); for (let i = 0; i < n; i++) { const w = i / n * 2 * PI + a * .4, x = VILA[0] + sin(w) * r, z = VILA[1] + cos(w) * r; const e1 = R(); if (K) continue; m.em(x, terra(x, z) - .02, z, w); m.add(G.lajota, ['#a98a86', '#bf9f8c', '#977c94'][(i * 7 + a) % 3], 0, -.03, 0, .92 + e1 * .2, .1, .98, 0, 0, 0, { fixo: 1 }); } } if (K) K.piso(m, VILA[0], VILA[1], 6.95, terra(...VILA)); }
function varal(a, b, n, tipo) { const m = cel((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).m.em(0, 0, 0), p = k => [mix(a[0], b[0], k), mix(a[1], b[1], k) - sin(k * PI) * .9, mix(a[2], b[2], k)]; m.add(tubo([p(0), p(.25), p(.5), p(.75), p(1)], .018, .018, 12, 4), '#5a4060'); for (let i = 1; i < n; i++) { const q = p(i / n); m.add(G.oct, ['#ffb84a', '#ff7f9c', '#7fe6d4'][i % 3], q[0], q[1] - .17, q[2], .09, .15, .09, 0, 0, 0, { brilho: tipo ? 1.2 : -1.8 }); if (i % 2) brilho(q[0], q[1] - .17, q[2], ['#ffb84a', '#ff7f9c', '#7fe6d4'][i % 3], 1.5, .4, tipo ? 0 : 1); } }
varal([-55.5, 4, -19.2], [-45.8, 4, -20], 9, 1); varal([-56.5, 3.8, -19], [-60.6, 3.8, -10.5], 9, 0); varal([-45.8, 4.4, -9.4], [-42.2, 3.6, -3], 8, 0); varal([-46, 4.4, -10], [-45.5, 3.8, -20], 9, 0);
{ // carroça da Quitéria, cheia de malas
  const x = -37.2, z = -15.6, m = em(x, z, .5); m.add(G.caixaR, '#9a6a45', 0, .75, 0, 2.4, .2, 1.4); for (const s of [-1, 1]) { m.add(G.caixaR, '#7d5238', 0, 1, s * .68, 2.4, .4, .1); m.add(G.toro, '#6d4a3c', -.3, .5, s * .85, .48, .48, .4); m.add(G.caixa, '#a87a50', -.3, .5, s * .85, .08, .9, .06); m.add(G.caixa, '#a87a50', -.3, .5, s * .85, .9, .08, .06); } m.add(tubo([[1.1, .75, 0], [2, .6, 0], [2.6, .25, 0]], .07, .05, 5, 5), '#7d5238');
  for (const [a, y, b, w, h, d, c, r] of [[-.6, 1.15, .1, .9, .6, .8, '#c2503f', .1], [.35, 1.1, -.2, .8, .5, .7, '#4a7fb0', -.2], [-.3, 1.65, 0, .7, .42, .6, '#e0a24a', .3], [.5, 1.52, -.1, .5, .36, .5, '#8a5cb0', .1]]) { m.add(G.caixaR, c, a, y, b, w, h, d, 0, r); m.add(G.caixaR, '#5a3a30', a, y, b, .1, h + .02, d + .02, 0, r); } m.add(G.telhaR, '#ffd98a', -.35, 1.9, 0, .28, .42, .28, 0, 0, .3); colide(x, z, 1.35); }
const moinho = new T.Group(); { // moinho de cristal: marco do sul da vila
  const x = -57, z = 28.5, m = em(x, z, .6); m.add(G.torno([[1.7, 0], [1.6, .3], [1.2, 2.2], [1, 3.6], [1.12, 3.7]], K ? 22 : 10, !K), { de: '#a78c9e', ate: '#fff0d6' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, K ? { mat: GR.MAT.reboco } : {}); if (K) K.telhado(m, 3.65, 1.42, 1.42, 1.42, 1.7, '#3f8ea2', { n: 6, nu: 22, torto: [.12, 0] }); else m.add(G.telhaR, { de: '#2a5f7a', ate: '#58b8c8' }, 0, 3.65, 0, 1.3, 1.5, 1.3); janela(m, 0, 2.2, 1.18, .5, .7, 0, 1); m.add(G.torno([[.001, 0], [.4, 0], [.4, .95], [.3, 1.25], [.001, 1.4]], 12), '#6a3b4a', 0, .1, 1.62, 1, 1, .2); colide(x, z, 1.8, 5);
  const q = new Molde(); q.add(G.cil6, '#7d5238', 0, 0, 0, .14, .5, .14, PI / 2); for (let i = 0; i < 6; i++) { const a = i * PI / 3; q.em(0, 0, .12, 0, 1, 0, a); q.add(G.cil6, '#8a5a3c', 0, .85, 0, .035, 1.7, .035); q.add(G.oct, { de: '#2fa8c0', ate: '#c8fff4' }, .2, 1.2, 0, .24, .75, .04, .0, .4, 0, { brilho: .5 }); } const h = q.malha(); h.position.set(0, 0, 0); moinho.add(h); moinho.position.set(x + sin(.6) * 1.35, terra(x, z) + 3.45, z + cos(.6) * 1.35); moinho.rotation.y = .6; }
{ // horta e barris
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const x = -51 + j * 1.1, z = 20 + i * 1.4, m = em(x, z, 0); m.add(G.almofada, '#7a5040', 0, .02, 0, 1.2, .24, .7, 0, 0, 0, GR && GR.rico ? { mat: GR.MAT.terra } : {}); m.add(G.copaM, { de: '#2f7f4a', ate: i === 1 ? '#ffae5a' : '#a6e07a' }, 0, .25, 0, .25, .24, .25, 0, j, 0, { vento: .04 }); }
  for (const [x, z] of [[-66, -7], [-66.6, -6], [-47.5, -23.6], [-37, -2]]) { em(x, z, 0).add(G.torno([[.3, 0], [.38, .25], [.38, .55], [.3, .8], [.001, .8]], 10), { de: '#7a4b30', ate: '#b07a4a' }).add(G.toro, '#5a4a80', 0, .55, 0, .37, .37, .1, PI / 2); colide(x, z, .4); } }
// muro baixo com cerca viva entre a vila e a mata: um portão e uma pedra rachada
const muro = (P) => { for (const [x, z] of suave(P, 1.55)) { if (abs(x) > 88) continue; const m = em(x, z, R() * 6); m.add(G.pedra0, { de: '#5f5585', ate: '#a79fc0' }, 0, .3, 0, 1.05, .75, .95); m.add(G.copaM, { de: '#1b5f4a', ate: '#7fce7c' }, .1, 1.05, 0, .95, .6, .85, 0, R() * 6, 0, { escuro: .3, vento: .03 }); if (R() < .3) m.add(G.oct, ['#ffb6d0', '#ffe08a'][R() * 2 | 0], .2, 1.6, .2, .07, .1, .07, 0, 0, 0, { brilho: .5 }); colide(x, z, .98, 1.5); } };
muro([[-26, -60], [-24.5, -46], [-26, -38], [-25, -31.6]]); muro([[-25, -26.4], [-28, -20], [-27.6, -11.4]]); muro([[-27.8, -4.6], [-30, 6], [-28, 20], [-31, 36], [-29, 50], [-30, 66]]);
{ const m = em(-27.7, -11.2, 0); m.add(G.cil6, { de: '#5a4a80', ate: '#a598cc' }, 0, 1.7, 0, .24, 3.6, .24); em(-27.8, -4.8, 0).add(G.cil6, { de: '#5a4a80', ate: '#a598cc' }, 0, 1.7, 0, .24, 3.6, .24); const y = terra(-27.8, -8); m.em(-27.75, y, -8, 0); m.add(G.arco, '#7a68a8', 0, 3.2, 0, 3.2, 1.2, 1.4, 0, PI / 2); for (let i = -2; i <= 2; i++) m.add(G.cristal, { de: '#ff9a35', ate: '#ffe9a0' }, 0, 3.25 - abs(i) * .05 + (2 - abs(i)) * .3, i * .95, .1, .42, .1, PI, 0, 0, { brilho: 1.4 }); for (const i of [-1.9, 0, 1.9]) brilho(-27.75, y + 3.6, -8 + i, '#ffa040', 2.2, .35); }

// ================================================================ floresta
{ // registro do Corujisco: espirais de pedrinhas em volta da clareira
  const x0 = -6, z0 = 13; for (let i = 0; i < 40; i++) { const a = i * .52, r = 2.1 + i * .075, x = x0 + sin(a) * r, z = z0 + cos(a) * r; pedra(x, z, .17 + (i % 7 === 0 ? .1 : 0), i % 7 === 0 ? '#ffd58a' : '#b8b0d8', 1.1); }
  cristais(-11.6, 17.5, 1.3, '#ffd24a', 7); cristais(-.6, 18.2, 1, '#8f7bff', 6); }
{ // árvore do raio, partida ao meio, com ninho
  const x = -4, z = 38, m = em(x, z, .3); for (const s of [-1, 1]) m.add(tubo([[0, -.4, 0], [s * .25, 1.2, 0], [s * .9, 2.6, .1], [s * 1.5, 3.9 + s * .5, .2]], .55, .12, 9, 8), { de: '#241a30', ate: s > 0 ? '#6b4a5e' : '#4a3346' }); for (let i = 0; i < 6; i++) m.add(G.caixa, '#ffcf5a', (i % 2 - .5) * .24, .5 + i * .33, .32 - i * .02, .05, .4, .05, 0, 0, i % 2 ? .6 : -.6, { brilho: 1.3 }); m.add(G.toro, '#a87a50', -.62, 2.35, .1, .5, .5, .9, PI / 2); for (let i = 0; i < 5; i++) m.add(G.esfM, '#d8d0f0', -.85 + i * .12, 2.5, .3, .06); colide(x, z, .9, 4); cristais(-7.5, 41, 1.1, '#ffd24a', 5); }
function oco(x, z, ry) { const m = em(x, z, ry); m.add(new T.CylinderGeometry(.62, .7, 3.4, 12, 1, true), { de: '#5b3d55', ate: '#8f6370' }, 0, .55, 0, 1, 1, 1, 0, 0, PI / 2); m.add(new T.CylinderGeometry(.5, .5, 3.38, 12, 1, true).scale(-1, 1, 1), '#241430', 0, .55, 0, 1, 1, 1, 0, 0, PI / 2); for (const s of [-1, 1]) m.add(G.toro, '#c99a78', s * 1.7, .55, 0, .58, .58, .4, 0, PI / 2); for (let i = 0; i < 4; i++) m.add(G.copaM, { de: '#1b5f4a', ate: '#8fdc86' }, -1.2 + i * .8, 1.2, .1, .45, .16, .4); m.add(tubo([[.6, 1, 0], [.8, 1.6, .2], [.7, 2, .5]], .12, .05, 4, 5), '#6b4a5e'); for (const s of [-1, 0, 1]) colide(x + cos(ry) * s * 1.1, z - sin(ry) * s * 1.1, .6); }
oco(-15.5, -7.5, .5);
function posteVelho(x, z) { const m = em(x, z, 0); m.add(G.torno([[.4, 0], [.36, .25], [.16, .4]], 6, true), '#6a5a96'); m.add(G.cil6, { de: '#3b2f60', ate: '#7a68a8' }, 0, 2, 0, .1, 3.6, .1); m.add(G.caixaR, '#5a4a80', 0, 3.6, 0, 1.5, .1, .1); m.add(G.torno([[.3, 0], [.1, .26], [.001, .4]], 6, true), '#8a5cc0', 0, 4.1, 0); colide(x, z, .35); }
posteVelho(9.6, 30.4); posteVelho(-10, -20);
{ // boca da gruta: arco de rochas com cristais, e o rio entrando ao lado
  const y = .3; for (let i = 0; i < 15; i++) { const a = -.35 + i / 14 * (PI + .7), x = -1 - cos(a) * 3.3, h = y + sin(a) * 3.9; const m = em(x, -47.4, 0, 1, h); m.add(G.pedra, { de: '#3f3768', ate: '#8a80b8' }, 0, 0, 0, 1.35 + R() * .4, 1.25, 1.5 + R() * .4, R(), R() * 3, R()); }
  const m = em(-1, -47.9, 0, 1, y); m.add(G.disco, '#0a0a24', 0, 1.6, 0, 3.1, 3.3, 1); for (const [x, z, s, c] of [[-5.2, -45.4, 1.5, '#46e6ea'], [3, -45.6, 1.1, '#7f8cff'], [-6.6, -46, 1, '#ff6fd0']]) { cristais(x, z, s, c, 8, .45); colide(x, z, .7 * s); } brilho(-1, 1.9, -47, '#38d8f0', 8, .45);
  for (const [x, z] of [[-5, -48], [-4, -47.6], [2.3, -47.6], [3.3, -48], [-3, -49], [1, -49], [-1, -49.6]]) colide(x, z, 1.25, 4); }
{ // saída dos fundos da gruta, perto da ponte
  const x = 11, z = -12.6; for (let i = 0; i < 9; i++) { const a = i / 8 * PI; em(x - cos(a) * 1.7, z, 0, 1, terra(x, z) + sin(a) * 2).add(G.pedra, { de: '#3f3768', ate: '#8a80b8' }, 0, 0, 0, .8, .75, 1.2, R(), R() * 3, 0); } for (let i = 0; i < 6; i++) em(x + (R() - .5) * 3, z - 1.6 - R(), 0).add(G.pedra, { de: '#3f3768', ate: '#7fae90' }, 0, .7, 0, 1.4, 1.5, 1.2, 0, R() * 3); em(x, z - .5, 0).add(G.disco, '#0a0a24', 0, .9, 0, 1.6, 1.8, 1); colide(x - 1.9, z - .2, .9); colide(x + 1.9, z - .2, .9); colide(x, z - 1.7, 1.5, 2); cristais(x + 2.8, z + .5, .8, '#46e6ea', 6); }
{ // ponte do Anselmo
  const w = ['#c08a55', '#b07848', '#cf9a62'], d = '#7d4f3a', { x: bx, z: bz, meio } = PONTE; for (let i = 0; i < 24; i++) { const x = bx - meio + .28 + i * .56, y = arcoP(x) - .08, m = em(x, bz, 0, 1, y); m.add(G.caixaR, w[i % 3], 0, 0, 0, .5, .14, 3.5, 0, (R() - .5) * .05, -(x - bx) / meio * .2, { fixo: 1 }); if (i % 4 === 0 || i === 23) for (const s of [-1, 1]) { m.add(G.caixaR, d, 0, .5, s * 1.72, .18, 1.3, .18); m.add(G.oct, '#ffc65a', 0, 1.25, s * 1.72, .08, .13, .08, 0, 0, 0, { brilho: .8 }); } }
  const m = cel(bx, bz).m; for (const s of [-1, 1]) { const p = [], q = []; for (let i = 0; i <= 8; i++) { const x = bx - meio + i * meio / 4; p.push([x, arcoP(x) + .92, bz + s * 1.72]); q.push([x, arcoP(x) - .25, bz + s * 1.4]); } m.em(0, 0, 0).add(tubo(p, .06, .06, 16, 5), d).add(tubo(q, .13, .13, 16, 5), '#6a4232'); } for (const [x, s] of [[-meio, 1], [-meio, -1], [meio, 1], [meio, -1]]) colide(bx + x, bz + s * 1.9, .3); }
{ // oficina do Anselmo
  const x = 17.5, z = 10.8, m = em(x, z, -.3); m.add(G.caixaR, '#a87a50', 0, .75, 0, 2, .14, .9); for (const a of [-.8, .8]) m.add(G.caixaR, '#7d5238', a, .35, 0, .14, .75, .7); for (let i = 0; i < 5; i++) m.add(G.caixaR, ['#c08a55', '#d9a870'][i % 2], 1.7 + (i % 3) * .1, .12 + i * .13, 0, .5, .12, 2.4, 0, i * .05); m.add(G.caixaR, '#8d93b5', -.4, .88, .1, .5, .05, .16, 0, .4); colide(x, z, 1.1); colide(x + 1.7, z + .5, .9); }
// recanto: ferradura de pedras com a abertura virada para ang
function recanto(x, z, ang, cor, r = 2.7) { for (let i = 0; i < 11; i++) { const a = ang + PI + (i - 5) * .47, px = x + sin(a) * r, pz = z + cos(a) * r; const m = em(px, pz, 0); m.add(G.pedra, { de: mc(cor, '#1a1040', .5), ate: mc(cor, '#ffffff', .15) }, 0, .75, 0, 1.0 + R() * .2, 1.35 + R() * .6, 1.0 + R() * .2, 0, R() * 6, 0); if (i % 3 === 0) m.add(G.copaM, { de: '#1b5f4a', ate: '#7fce7c' }, 0, 2, 0, .7, .3, .7); colide(px, pz, 1, 2.5); } }

// ================================================================ mata torcida
{ // o nó: raiz gigante em arco sobre a trilha
  const x = 57.2, z = 14.5, y = terra(x, z), m = cel(x, z).m; for (const [f, c, r] of [[0, '#4a2a62', .5], [2.1, '#6b3c78', .38], [4.2, '#8a4a8a', .3]]) { const p = []; for (let i = 0; i <= 10; i++) { const k = i / 10, a = k * PI, e = .5 * sin(k * 12 + f); p.push([x - cos(a) * 4.3 + e * .4, y - .5 + sin(a) * 4.9 + .35 * cos(k * 12 + f), z + e]); } m.em(0, 0, 0).add(tubo(p, r, r * .8, 26, rico ? 9 : 7), rico ? { de: mc(c, '#2a1440', .2), ate: mc(c, '#d09ad8', .3) } : { de: mc(c, '#12081f', .4), ate: c }, 0, 0, 0, 1, 1, 1, 0, 0, 0, rico ? { mat: GR.MAT.madeira } : {}); } for (let i = 1; i < 7; i++) { const a = i / 7 * PI; m.em(x - cos(a) * 4.2, y - .6 + sin(a) * 4.8, z, 0); m.add(G.cristal, { de: '#a3277f', ate: '#ff8ad0' }, 0, 0, .2, .13, .7, .13, 2.6, i, 0, { brilho: 1.1 }); } brilho(x, y + 4.2, z, '#ff5fb0', 6, .3); colide(x - 4.3, z, .8, 4); colide(x + 4.3, z, .8, 4); }
cristais(37, -6.5, 1.3, '#ff5fb0', 7); cristais(44.5, 2.6, 1, '#b05fff', 6); cristais(61.5, 11, 1.4, '#ff5fb0', 8); cristais(52.8, 24.5, 1.1, '#ff8a4a', 6); cristais(72, -14, 1.8, '#ff5fb0', 9); for (const [x, z, r] of [[37, -6.5, .7], [44.5, 2.6, .55], [61.5, 11, .8], [72, -14, 1]]) colide(x, z, r);
cristais(-20, 5, 1, '#46e6c8', 6); cristais(6, 1.6, .9, '#46e6c8', 6); cristais(-8, -14, 1.2, '#7f8cff', 7); cristais(6.4, -24, 1.1, '#46e6c8', 7); cristais(-27.4, 24, 1.3, '#ff9ac8', 7); cristais(3, 40, 1, '#46e6c8', 6); for (const [x, z] of [[-20, 5], [6, 1.6], [-8, -14], [6.4, -24]]) colide(x, z, .55);
const remendos = [[62, 1], [65, -.6], [68, .3], [71, -1]]; remendos.forEach(([x, z], i) => { cel(x, z).m.juntar(remendadas[i % 2], x, terra(x, z), z, i * 1.3, .85); if (K) cel(x, z).m.tuf.copiar(remendadas[i % 2].tuf, x, terra(x, z), z, i * 1.3, .85, [1, 1, 1]); colide(x, z, .5, 3); });
function bica(x, z, ry) { const m = em(x, z, ry); m.add(G.torno([[.95, 0], [1, .3], [.85, .5], [.75, .5], [.72, .3], [.001, .28]], 9, true), { de: '#7f74a6', ate: '#cfc4e2' }); m.add(G.pedra, { de: '#5f5585', ate: '#a79fc0' }, 0, .9, -.75, .85, 1.2, .6); m.add(tubo([[0, 1.3, -.4], [0, 1.45, -.1], [0, 1.2, .15]], .1, .09, 5, 6), '#ffc65a'); m.add(G.cil, '#8ff5f0', 0, .82, .17, .05, .8, .05, 0, 0, 0, { brilho: .9 }); m.add(G.disco, '#58dfe8', 0, .42, 0, .78, .78, 1, -PI / 2, 0, 0, { brilho: .7 }); colide(x, z, 1.05); brilho(x, terra(x, z) + 1, z, '#6ff0e0', 3, .4); return { x, z, r: 2.4 }; }
const bicas = [{ x: VILA[0], z: VILA[1], r: 3.6 }, bica(12.4, 9.6, PI), bica(52, 29.5, 2.2)];

// ================================================================ torre
const torre = new T.Group(), luzT = new T.MeshStandardMaterial({ color: 0x000000, roughness: .4 }); luzT.emissive = new T.Color(...lin('#ff4f9e')); luzT.emissiveIntensity = 1.5;
const feixe = new T.Mesh(new T.CylinderGeometry(.9, 1.3, 110, 18, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: U.t, k: U.festa }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform float t,k;void main(){float f=abs(dot(normalize(n),normalize(v)));float s=.75+.25*sin(u.y*60.-t*5.);gl_FragColor=vec4(vec3(1.,.72,.3)*f*f*s*(1.-u.y)*k*.8,1.);}' }));
const haloT = halo('#ff4f9e', 15, .7); let olhoT;
{ const y = terra(...TORRE) - .3, m = new Molde(); m.em(0, 0, 0); torre.position.set(TORRE[0], y, TORRE[1]);
  m.add(G.torno([[5.2, 0], [5.2, .5], [4.7, .6], [4.6, 1.1], [4.1, 1.2]], rico ? 20 : 10, !rico), rico ? { de: '#6a5c9c', ate: '#b0a4d6' } : { de: '#4a3f78', ate: '#8a7eb8' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, rico ? { mat: GR.MAT.pedra } : {});
  m.add(G.torno([[3.5, 1], [3, 3], [2.6, 6.5], [2.45, 10], [2.7, 11], [3.3, 11.6], [3.4, 12.1], [2.4, 12.3], [2.1, 14.2], [1.75, 17], [2.1, 17.6], [2.6, 18], [2.6, 18.3], [1.5, 18.5]], rico ? 20 : 10, !rico), rico ? { de: '#6d5da6', ate: '#b9a9e4' } : { de: '#4b3f7c', ate: '#9488c4' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, rico ? { mat: GR.MAT.bloco } : {});
  if (rico) { const P = GR.MAT.pedra, M = GR.MAT.madeira; // cintas de pedra, janelinhas acesas e trepadeira subindo
    for (const [h, r] of [[4.4, 2.92], [8, 2.6], [15.4, 2.02]]) m.add(G.torno([[r - .1, 0], [r + .16, .06], [r + .16, .3], [r - .1, .36]], 20), '#cbbdf0', 0, h, 0, 1, 1, 1, 0, 0, 0, { mat: P });
    for (const [h, r, a] of [[6.1, 2.74, 2.5], [9.4, 2.52, 3.9], [6.1, 2.74, .9], [14.2, 2.14, 3.1], [14.2, 2.14, 1.2], [9.4, 2.52, 5.6]]) { const c = sin(a), d = cos(a); m.add(G.caixaR, '#d8cdf0', c * r, h, d * r, .84, 1.24, .3, 0, a, 0, { mat: P }); m.add(G.caixaR, '#ffcf70', c * (r + .1), h, d * (r + .1), .56, .94, .2, 0, a, 0, { brilho: 1 }); m.add(G.caixa, '#5a3a58', c * (r + .21), h, d * (r + .21), .05, .94, .03, 0, a, 0); m.add(G.caixaR, '#a87a50', c * (r + .2), h - .68, d * (r + .2), 1, .1, .36, 0, a, 0, { mat: M }); }
    for (const [a0, g, h] of [[2.1, .55, 7.6], [4.4, -.5, 9.8], [.2, .4, 5.6]]) { const p = []; for (let i = 0; i <= 9; i++) { const y = 1 + h * i / 9, r = mix(3.5, 2.5, ss(1, 9, y)) + .1, a = a0 + g * sin(i * .8) * .5 + g * i / 9; p.push([sin(a) * r, y, cos(a) * r]); if (i > 1) for (let j = 0; j < 2; j++) m.add(G.copaZ, { de: '#5a1f6e', ate: ['#e05aa8', '#b04cc0', '#ff8ab0'][(i + j) % 3] }, sin(a + (j - .5) * .2) * (r + .08), y + j * .3, cos(a + (j - .5) * .2) * (r + .08), .34, .3, .3, 0, i * 2 + j, 0, { vento: .02 }); } m.add(tubo(p, .1, .04, 14, 5), '#5a3460', 0, 0, 0, 1, 1, 1, 0, 0, 0, { mat: M }); } }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + .3; m.add(tubo([[sin(a) * 4.8, 0, cos(a) * 4.8], [sin(a) * 3.8, 4, cos(a) * 3.8], [sin(a) * 2.75, 9.4, cos(a) * 2.75]], .55, .24, 8, rico ? 8 : 6), rico ? { de: '#5c4f90', ate: '#a294d2' } : { de: '#3d3368', ate: '#7568a8' }, 0, 0, 0, 1, 1, 1, 0, 0, 0, rico ? { mat: GR.MAT.rocha } : {}); m.add(G.cristal, { de: '#6a5a96', ate: '#b8aee0' }, sin(a) * 3.2, 12, cos(a) * 3.2, .26, 1.7, .26, cos(a) * .2, 0, -sin(a) * .2); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; m.add(G.cil6, '#6a5da0', sin(a) * 1.9, 19.6, cos(a) * 1.9, .1, 2.6, .1); } m.add(G.torno([[2.5, 0], [2.3, .15], [1.3, .9], [.4, 2.4], [.001, 3.6]], rico ? 18 : 10, !rico), { de: rico ? '#8a3f8a' : '#5a3f8a', ate: rico ? '#e08ac8' : '#b88ae0' }, 0, 20.8, 0, 1, 1, 1, 0, 0, 0, rico ? { mat: GR.MAT.telha } : {});
  // porta (norte), capacho, xícaras, janela baixa (oeste)
  const pz = -3.3; m.add(G.torno([[.001, 0], [.95, 0], [.95, 1.9], [.78, 2.5], [.4, 2.95], [.001, 3.1]], 12), '#3a2c5e', 0, 1.1, pz + .1, 1, 1, .5); m.add(G.torno([[.001, 0], [.74, 0], [.74, 1.75], [.6, 2.25], [.3, 2.6], [.001, 2.7]], 12), { de: '#7a3f4a', ate: '#c87a5a' }, 0, 1.15, pz - .12, 1, 1, .5); m.add(G.esfM, '#ffd36b', -.4, 2.2, pz - .52, .08, .08, .08, 0, 0, 0, { brilho: 1 });
  for (let i = 0; i < 4; i++) m.add(G.caixaR, '#8a7eb8', 0, 1 - i * .27, pz - 1.2 - i * .5, 2.8 + i * .3, .28, .8); m.add(G.caixaR, '#d9733a', 0, 1.16, pz - .85, 1.3, .06, .6);
  const w = -3.05; m.add(G.caixaR, '#d8cdf0', w - .05, 2.6, 0, .5, 1.9, 1.8); m.add(G.caixaR, '#ffcf70', w - .22, 2.65, 0, .3, 1.45, 1.35, 0, 0, 0, { brilho: 1.1 }); m.add(G.caixa, '#6a4a70', w - .4, 2.65, 0, .06, 1.45, .06); m.add(G.caixaR, '#a87a50', w - .45, 1.75, 0, .5, .12, 1.9); for (const s of [-.35, .35]) m.add(G.torno([[.06, 0], [.1, .1], [.11, .18]], 10), '#fff6ee', w - .5, 1.82, s);
  torre.add(m.malha()); const n = new Molde(); n.em(0, 0, 0); for (let i = 0; i < 30; i++) { const a = i * .62, h = 2.5 + i * .5, r = h < 11 ? mix(3.2, 2.5, ss(2, 10, h)) + .02 : h < 13 ? 0 : mix(2.35, 1.85, ss(13, 17, h)); if (r && !(h < 5 && cos(a) < -.4)) n.add(G.oct, '#ffffff', sin(a) * r, h, cos(a) * r, .15, .32, .12, 0, a, 0); } n.add(G.oct, '#ffffff', 0, 19.7, 0, .85, 1.25, .85); const o = new T.Mesh(n.geo(), luzT); torre.add(o); olhoT = o; haloT.position.y = 19.7; feixe.position.y = 75; feixe.visible = false; torre.add(haloT, feixe); colide(TORRE[0], TORRE[1], 5.3, 20); }
for (const [x, z, s, c] of [[53.5, 33.5, 1.3, '#ff8a4a'], [70.5, 33, 1.5, '#ff5fb0'], [71, 47, 1.2, '#b05fff'], [55, 45, 1, '#ff5fb0']]) { cristais(x, z, s, c, 8); colide(x, z, .6 * s); }

// ================================================================ fio da trilha: guia que corre da torre à vila
const postes = [], fios = []; { const p = trilhas[0]; let ac = 0; for (let i = 3; i < p.length - 3; i++) { ac += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (ac < 8.5) continue; const dx = p[i + 1][0] - p[i - 1][0], dz = p[i + 1][1] - p[i - 1][1], l = hypot(dx, dz), x = p[i][0] + dz / l * 2.7, z = p[i][1] - dx / l * 2.7; if (amostra(DR, x, z) < 1.2 && abs(x - PONTE.x) < 7) continue; if (hypot(x + 27.8, z + 8) < 4.5) continue; ac = 0; const y = terra(x, z), m = em(x, z, 0), bom = x < 28; m.add(G.cil6, bom ? { de: '#4a3b74', ate: '#8a78b8' } : { de: '#2f1f48', ate: '#70487f' }, 0, 1.3, 0, .07, 2.8, .07, bom ? 0 : (R() - .5) * .3, 0, bom ? 0 : (R() - .5) * .3); m.add(G.toro, '#ffc65a', 0, 2.62, 0, .12, .12, .2, PI / 2); colide(x, z, .2); postes.push([x, y + 2.66, z]); } }
function cabo(P, r, op) { // tubo fino com pulsos de luz correndo
  const c = new T.CatmullRomCurve3(P.map(q => V3(...q))), g = new T.TubeGeometry(c, P.length * 5, r, 4), o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { t: U.t, k: U.festa, op: { value: op }, l: { value: c.getLength() / 9 } }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec2 u;varying float d;uniform float t,k,op,l;void main(){float s=fract(u.x*l+t*mix(.22,-.35,k));float w=smoothstep(.0,.9,s)*smoothstep(1.,.93,s);vec3 c=mix(vec3(.9,.42,.16),vec3(1.,.8,.4),w)*(.28+w*1.5+k*.8);gl_FragColor=vec4(c*op*(1.-smoothstep(60.,150.,d)*.6)*smoothstep(2.,6.,d),1.);}' })); o.frustumCulled = false; return { o, c }; }
{ const P = []; for (let i = 0; i < postes.length; i++) { P.push(postes[i]); if (i < postes.length - 1) { const a = postes[i], b = postes[i + 1]; P.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .55, (a[2] + b[2]) / 2]); } } fios.push(cabo(P, .028, 1).o); }
const topoT = [TORRE[0] - 2.2, torre.position.y + 12.6, TORRE[1] - 1], tirolesa = cabo([topoT, [30, 13.5, 22], [-10, 9.5, 2], [-45.8, terra(-45.8, -9.4) + 4.75, -9.4]], .05, .55); fios.push(tirolesa.o);

// ================================================================ coisas que o jogo mexe
const coisas = new T.Group(); coisas.name = 'coisas';
function bauMalha() { const a = new Molde(), b = new Molde(); a.em(0, 0, 0).add(G.caixaR, { de: '#5a3550', ate: '#a8623f' }, 0, .28, 0, .95, .56, .66).add(G.caixaR, '#ffc65a', 0, .5, 0, 1.0, .09, .7); for (const s of [-1, 1]) a.add(G.caixaR, '#ffc65a', s * .36, .27, 0, .1, .6, .7); a.add(G.disco, '#ffe9a8', 0, .53, 0, .4, .26, 1, -PI / 2, 0, 0, { brilho: 1.4 });
  b.em(0, 0, 0).add(new T.CylinderGeometry(.33, .33, .95, 14, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), { de: '#a8623f', ate: '#d08a55' }, 0, 0, .33, 1, .95, 1); for (const s of [-1, 1]) b.add(new T.CylinderGeometry(.345, .345, .11, 14, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), '#ffc65a', s * .36, 0, .33); b.add(G.oct, '#7ff0dd', 0, .03, .68, .09, .13, .05, 0, 0, 0, { brilho: 1.3 }); return [a.geo(), b.geo()]; }
let bauG; function fazBau(pai, x, y, z, ry) { bauG = bauG || bauMalha(); const g = new T.Group(), a = new T.Mesh(bauG[0], matPintado()), b = new T.Mesh(bauG[1], matPintado()); a.castShadow = b.castShadow = true; b.position.set(0, .54, -.33); g.add(a, b); const h = halo('#ffd27a', 1.7, .35); h.position.y = .9; g.add(h); g.position.set(x, y, z); g.rotation.y = ry; pai.add(g); return { x, z, g, h, abrir(k) { b.rotation.x = -1.9 * k; h.material.opacity = .35 * (1 - k); } }; }
const baus = {}; const poeBau = (id, x, z, ry) => { baus[id] = fazBau(coisas, x, terra(x, z), z, ry); baus[id].id = id; };
const obst = {};
const pedraG = (() => { const m = new Molde(); m.em(0, 0, 0).add(G.pedra, { de: '#6b4a5e', ate: '#d0a890' }, 0, 1.05, 0, 1.35, 1.3, 1.1).add(G.pedra0, { de: '#6b4a5e', ate: '#b98f86' }, .9, .5, .3, .65, .6, .6).add(G.pedra0, { de: '#6b4a5e', ate: '#b98f86' }, -.95, .45, .2, .6, .55, .55); for (const [x, y, z, rx, rz, l] of [[0, 1.5, 1.02, 0, .3, .9], [.2, .95, 1.1, 0, -.5, .7], [-.3, 1.05, 1.08, 0, .9, .6], [.45, 1.6, .8, 0, -1.1, .5], [0, 1.5, -1.02, 0, .4, .9], [.2, .9, -1.08, 0, -.6, .7]]) m.add(G.caixa, '#ffa04a', x, y, z, .05, l, .06, rx, 0, rz, { brilho: 1.6 }); return m.geo(); })();
function fazPedra(id, x, z, ry) { const o = new T.Mesh(pedraG, matPintado()); o.castShadow = o.receiveShadow = true; o.position.set(x, terra(x, z) - .1, z); o.rotation.y = ry; coisas.add(o); obst[id] = { id, type: 'pedra', x, z, r: 1.45, obj: o, k: 0 }; }
function fazFio(id, x, z, ry, alvo) { // dois tocos com fio partido; alvo: cúpula de cristal ou poste
  const g = new T.Group(), m = new Molde(), c = cos(ry), s = sin(ry); m.em(0, 0, 0); for (const q of [-1, 1]) { m.add(G.cil6, { de: '#3b2f60', ate: '#8a78b8' }, q * 1.15, .55, 0, .1, 1.25, .1); m.add(G.toro, '#ffc65a', q * 1.15, 1.1, 0, .14, .14, .2, PI / 2); } g.add(m.malha());
  const ro = new Molde(); ro.em(0, 0, 0); for (const q of [-1, 1]) { ro.add(tubo([[q * 1.15, 1.1, 0], [q * .85, .5, .12], [q * .5, .1, .2], [q * .2, .06, .32 * q]], .035, .03, 8, 5), '#7a6a9a', 0, 0, 0, 1, 1, 1, 0, 0, 0, { brilho: .1 }); ro.add(G.oct, '#ffe27a', q * .2, .08, .32 * q, .07, .07, .07, 0, 0, 0, { brilho: 2 }); } const partido = ro.malha(); g.add(partido);
  const li = new Molde(); li.em(0, 0, 0).add(tubo([[-1.15, 1.1, 0], [-.5, .85, 0], [0, .78, 0], [.5, .85, 0], [1.15, 1.1, 0]], .045, .045, 12, 5), '#ffe08a', 0, 0, 0, 1, 1, 1, 0, 0, 0, { brilho: 2 }); const ligado = li.malha(); ligado.visible = false; g.add(ligado); g.position.set(x, terra(x, z), z); g.rotation.y = ry; coisas.add(g); for (const q of [-1, 1]) colide(x + c * 1.15 * q, z - s * 1.15 * q, .2);
  obst[id] = { id, type: 'fio', x, z, r: 0, obj: g, partido, ligado, alvo, k: 0 }; }
function cupula(x, z, r) { const o = new T.Mesh(new T.IcosahedronGeometry(r, 1), new T.MeshStandardMaterial({ color: 0x4a78d8, emissive: 0x18306a, transparent: true, opacity: .42, roughness: .15, flatShading: true, depthWrite: false })); o.position.set(x, terra(x, z) + .1, z); coisas.add(o); return o; }
const aguaMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, op: { value: 1 }, fogC: U.nevoaC, fogN: U.nevoa }, vertexShader: 'varying vec3 p;varying float d;void main(){p=position;vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 p;varying float d;uniform float t,op;uniform vec3 fogC;uniform vec2 fogN;void main(){float r=length(p.xz);float o=sin(r*5.-t*2.+sin(p.x*3.+t)*.6);vec3 c=mix(vec3(.02,.16,.42),vec3(.08,.55,.66),smoothstep(.4,2.6,r))+vec3(.5,.9,.85)*smoothstep(.85,1.,o)*.35;c=mix(c,fogC,smoothstep(fogN.x,fogN.y,d));gl_FragColor=vec4(c,op*.92);\n#include <encodings_fragment>\n}' });
function fazAgua(id, p) { const o = new T.Mesh(new T.CircleGeometry(p.r + .45, 30).rotateX(-PI / 2), aguaMat()); o.position.set(p.x, .1, p.z); coisas.add(o); for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI + .2, x = p.x + sin(a) * (p.r + .75), z = p.z + cos(a) * (p.r + .75); if (i % 4) pedra(x, z, .34 + R() * .2, '#a79fc0'); } obst[id] = { id, type: 'agua', x: p.x, z: p.z, r: p.r + .35, obj: o, y0: .1, k: 0 }; }

poeBau('vila1', -62.5, 31.5, 1.2); poeBau('vila2', -46, 14.5, 0); fazAgua('ob-tanque', POCOS[1]);
poeBau('floresta1', -13.4, -17.5, .6);
recanto(9, 39.5, PI, '#7a72a0'); poeBau('floresta2', 9, 40, PI); fazPedra('ob-bau2', 9, 36.9, PI);
poeBau('floresta3', 17.5, 38.5, -2.2); const cup = cupula(17.5, 38.5, 1.25); fazFio('ob-bau3', 14.6, 35.6, .8, { cupula: cup, x: 17.5, z: 38.5, r: 1.3 });
poeBau('corrompida1', 46.5, -17.5, .2); recanto(37.5, 19.5, 1.9, '#5f4584'); poeBau('corrompida2', 37.2, 19.6, 1.9); fazPedra('ob-bau5', 40.1, 18.6, 1.9); poeBau('corrompida3', 71.5, -21, -1); poeBau('torre1', 62.5, 49.5, PI);
recanto(-21.5, 41.5, 2.2, '#7a72a0'); fazPedra('ob-laje', -19.3, 39.9, 2.2); // laje do forno
fazPedra('ob-atalho', -25, -29, 1.4); recanto(-56, -41, 0, '#8d86ad', 2.5); fazPedra('ob-l3', -56, -38.4, 0); recanto(59.5, -14.5, -.5, '#5f4584', 2.5); fazPedra('ob-l11', 58.3, -12.2, -.5);
fazFio('ob-poste', 7, 28, .9, { poste: [9.6, 30.4] }); fazFio('ob-l6', -8, -18.4, .4, { poste: [-10, -20] }); fazAgua('ob-prumo', POCOS[0]);
const lapides = new Molde(); lapides.em(0, 0, 0); for (let i = 0; i < 6; i++) lapides.add(G.torno([[.62, 0], [.7, .12], [.6, .3], [.001, .34]], 9, true), { de: '#5f5585', ate: '#c8c0dc' }, 16.4 + i * 1.32, -.3, ILHA.z + (i % 2 - .5) * .5, 1, 1.35, 1, 0, i); const degraus = lapides.malha(); degraus.position.y = -1.6; coisas.add(degraus); obst['ob-l7'] = { id: 'ob-l7', type: 'agua', x: 16.6, z: ILHA.z, r: 0, obj: null, degraus, passagem: passagens[0], k: 0 };
{ const { x, z } = ILHA; for (const [a, b, s] of [[1.2, .6, .7], [-1.4, -.9, .5], [.8, -1.4, .4]]) pedra(x + a, z + b, s, '#a79fc0'); cristais(x + 1, z + 1.3, .8, '#7ff0dd', 5); }
// peças das missões
const laje = (() => { const m = new Molde(); m.em(0, 0, 0).add(G.caixaR, { de: '#7f6f8c', ate: '#d8c4b0' }, 0, .75, 0, 1.3, 1.5, .24, -.18); for (const [x, y, w, h] of [[-.3, 1.1, .3, .05], [.1, 1.1, .25, .05], [-.1, .95, .5, .05], [0, .62, .06, .36]]) m.add(G.caixa, '#ffb45a', x, y, .16 - (y - .75) * .18, w, h, .04, -.18, 0, 0, { brilho: .8 }); m.add(G.cone5, '#ffb45a', 0, .4, .2, .13, .16, .04, PI - .18, 0, 0, { brilho: .8 }); const o = m.malha(); o.position.set(-21.8, terra(-21.8, 41.8), 41.8); o.rotation.y = 2.2; coisas.add(o); return o; })();
const prumo = (() => { const m = new Molde(); m.em(0, 0, 0).add(G.torno([[.001, 0], [.16, .26], [.19, .44], [.08, .52], [.05, .62]], 12), { de: '#c8862e', ate: '#ffd98a' }, 0, .05, 0).add(tubo([[0, .65, 0], [.2, .9, .1], [.5, .3, .2], [.9, .12, .1]], .02, .02, 8, 4), '#e8d8b0').add(G.toro, { de: '#ff9a7a', ate: '#ffd8c0' }, -.45, .12, .25, .13, .13, .3, PI / 2); const o = m.malha(); o.position.set(16, terra(16, -2.8), -2.8); coisas.add(o); return o; })();
const lampadas = {}; for (const [id, x, z] of [['ob-poste', 9.6, 30.4], ['ob-l6', -10, -20]]) { const m = new Molde(); m.em(0, 0, 0).add(G.cristal, { de: '#ff9a35', ate: '#fff0b0' }, 0, 0, 0, .2, .55, .2, 0, 0, 0, { brilho: 2 }); const g = new T.Group(), a = m.malha(false), h = halo('#ffb050', 6, .8); g.add(a, h); h.position.y = .3; g.position.set(x, terra(x, z) + 3.68, z); g.visible = false; coisas.add(g); lampadas[id] = g; }
{ const m = new Molde(); m.em(0, 0, 0).add(G.cristal, { de: '#8a7f9a', ate: '#c8c0d8' }, 0, 0, 0, .18, .5, .18); for (const [x, z] of [[9.6, 30.4], [-10, -20]]) { const o = new T.Mesh(m.geo(), matPintado()); o.position.set(x, terra(x, z) + 3.7, z); coisas.add(o); } }
const balde = (() => { const m = new Molde(); m.em(0, 0, 0).add(G.torno([[.42, 0], [.4, .06], [.3, .62], [.001, .64]], 12), { de: '#7f8db0', ate: '#c0cce4' }).add(G.toro, '#5a6a90', 0, .06, 0, .4, .4, .15, PI / 2).add(G.arco, '#8a5a3c', 0, .1, .1, .4, .3, .3, 1.2); const o = m.malha(); o.position.set(-61.6, terra(-61.6, -23.6), -23.6); coisas.add(o); return o; })();
const lampP = new T.Group(); { const m = new Molde(); m.em(0, 0, 0).add(G.cristal, { de: '#ff9a35', ate: '#fff0b0' }, 0, 0, 0, .23, .72, .23, 0, 0, 0, { brilho: 1.9 }); const a = m.malha(false), h = halo('#ffa040', 5, .7); h.position.y = .35; lampP.add(a, h); lampP.position.set(-45.8, terra(-45.8, -9.4) + 3.2, -9.4); lampP.userData = { cristal: a, halo: h }; coisas.add(lampP); }
const fonteC = new T.Group(); { const m = new Molde(); const cf = K ? { de: '#17809c', ate: '#8fe6e0' } : { de: '#2fb8c0', ate: '#d8fff4' }, bf = K ? .2 : 1; m.em(0, 0, 0).add(G.cristal, cf, 0, -.2, 0, .34, 1.5, .34, 0, 0, 0, { brilho: bf }); for (let i = 0; i < 4; i++) m.add(G.cristal, cf, sin(i * PI / 2) * .3, -.15, cos(i * PI / 2) * .3, .13, .7, .13, cos(i * PI / 2) * .4, 0, -sin(i * PI / 2) * .4, { brilho: bf }); fonteC.add(m.malha(false)); fonteC.position.set(VILA[0], terra(...VILA) + 1.6, VILA[1]); coisas.add(fonteC); }
const espelho = new T.Mesh(new T.CircleGeometry(1.75, 28).rotateX(-PI / 2), K ? K.matEspelho(U.t) : aguaMat()); if (K) { const a = K.agua(VILA[0], VILA[1], terra(...VILA), U.t); a.userData.sempre = 1; coisas.add(a); } espelho.position.set(VILA[0], terra(...VILA) + .56, VILA[1]); coisas.add(espelho);
// estática que fecha a ponte: cortina de faíscas
const estatica = new T.Mesh(new T.PlaneGeometry(4, 3.2).rotateY(PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: U.t, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,k;float h(float x){return fract(sin(x*91.7)*4375.5);}void main(){float s=0.;for(int i=0;i<5;i++){float f=float(i),q=floor(t*9.+f*3.7);float y=.1+.19*f+.07*sin(u.x*9.+q*2.+f)+.05*(h(floor(u.x*14.)+q+f*7.)-.5);s+=smoothstep(.022,.0,abs(u.y-y))*(.4+.6*h(q+f));}float b=smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x);gl_FragColor=vec4((vec3(.75,.5,1.)*s+vec3(.25,.1,.4)*.25)*b*k,1.);}' })); estatica.position.set(16.2, 1.7, PONTE.z); coisas.add(estatica);

// placas
const sinais = [['vila', -31.5, -11.6, 1.2], ['vila', -53.2, -8.2, .4], ['floresta', -5.4, .4, .6], ['floresta', 13, 2.2, .2], ['corrompida', 34.6, 1.6, .5], ['torre', 58, 29.6, 2.6]].map(([region, x, z, ry], i) => { const m = em(x, z, ry); m.add(G.cil6, '#7d5238', 0, .6, 0, .07, 1.3, .07); m.add(G.caixaR, { de: '#a87a50', ate: '#d9a870' }, 0, 1.15, .06, 1.15, .62, .1, 0, 0, (i % 2 - .5) * .08); for (let j = 0; j < 3; j++) m.add(G.caixa, '#6a4232', -.05, 1.3 - j * .15, .125, .8 - j * .18, .045, .02); if (i === 1) m.add(G.caixaR, '#fff6e0', .2, 1.12, .13, .5, .42, .02, 0, 0, .1); colide(x, z, .3); return { region, x, z }; });

// ================================================================ espalhar árvores, moitas, pedras e capim
const SPAWNS = { vila: [{ x: -31.5, z: -8, id: 'mariflux', tutorial: 1 }],
  floresta: [[1, -10], [-3, -24], [-20, 14], [-13, 36], [0, 30], [13, 20]].map(p => ({ x: p[0], z: p[1] })), corrompida: [[41, -2], [57, 9], [45, 13], [66, -9], [48, 24]].map(p => ({ x: p[0], z: p[1] })) };
// lampiões mudos: forquilha baixa com um cristal apagado que pulsa devagar no ritmo do sinal, à espera de resposta
const MUDOS = { m1: [-67.5, 24.5], m2: [-10.5, 26.5], m3: [21, 47.5], m5: [43, -35], m6: [72, 45.5] }, mudos = {};
let mudoG; function fazMudo(pai, x, y, z, ry = 0) {
  if (!mudoG) { const a = new Molde(), b = new Molde(); a.em(0, 0, 0).add(G.torno([[.52, 0], [.5, .16], [.34, .24], [.26, .5], [.2, .95], [.27, 1.05], [.001, 1.08]], 7, true), { de: '#4a3f78', ate: '#a598cc' }); for (const s of [-1, 1]) a.add(tubo([[s * .1, 1, 0], [s * .4, 1.3, 0], [s * .42, 1.75, 0], [s * .27, 2.15, 0]], .075, .045, 7, 6), { de: '#5a4a80', ate: '#9a88cc' }).add(G.toro, '#ffc65a', s * .42, 1.62, 0, .09, .09, .2, PI / 2); b.em(0, 0, 0).add(G.cristal, { de: '#8a7f9a', ate: '#d8d0ea' }, 0, 1.3, 0, .2, .78, .2).add(G.oct, '#d8d0ea', 0, 1.24, 0, .1, .14, .1); const c = new Molde(); c.em(0, 0, 0).add(G.cristal, { de: '#ff9a35', ate: '#fff0b0' }, 0, 1.3, 0, .21, .8, .21, 0, 0, 0, { brilho: 2 }).add(G.oct, '#ffe08a', 0, 1.24, 0, .1, .14, .1, 0, 0, 0, { brilho: 2 }); mudoG = [a.geo(), b.geo(), c.geo()]; for (const g of mudoG) g.eterna = 1; }
  const g = new T.Group(), [p, a, l] = mudoG.map(q => new T.Mesh(q, matPintado())), h = halo('#ffb050', 3, .3); p.castShadow = p.receiveShadow = true; l.visible = false; h.position.y = 1.7; g.add(p, a, l, h); g.position.set(x, y, z); g.rotation.y = ry; pai.add(g);
  const o = { x, z, y, g, h, aceso: false, k: 0, acende(v) { o.aceso = v; a.visible = !v; l.visible = v; }, pisca(t) { const c = t % 6.5, q = c < .2 ? 1 : c > .42 && c < .62 ? 1 : c > .84 && c < 1.7 ? 1 : 0; o.k += ((o.aceso ? 1 : q) - o.k) * .22; if (o.livre) return; h.material.opacity = o.aceso ? .42 + .05 * sin(t * 2) : .1 + o.k * .55; h.scale.setScalar(o.aceso ? 3.4 : 2.6 + o.k * 1.6); } }; return o; }
for (const id in MUDOS) { const [x, z] = MUDOS[id]; mudos[id] = fazMudo(coisas, x, terra(x, z) - .05, z, x * 1.3); colide(x, z, .5, 1.2); }
{ // clareira de quem esperava: tronco de sentar e quarenta risquinhos
  const m = em(44.8, -33.6, .9); m.add(G.cil, { de: '#4d2b62', ate: '#a07aa8' }, 0, .28, 0, .3, 1.7, .3, 0, 0, PI / 2); colide(44.8, -33.6, .7); cristais(40, -37.6, 1.2, '#ffb45a', 7); colide(40, -37.6, .6); }

const reservas = [...SPAWNS.vila, ...SPAWNS.floresta, ...SPAWNS.corrompida].map(s => [s.x, s.z, 6.2]).concat([[-6, 13, 6.5], [8, 28, 4.5], [62, 32, 7], [62, 40, 10], [-72, -22, 4], [-4, 36, 4], [-1, -43, 5], [-46, 14.5, 4], [16, -3, 4], [17.5, 38.5, 3], [-50, 21, 4], [-61.6, -23.6, 1.8], [11, -9.5, 4], [47, -15, 4], [64, 3, 3.5], [51, -7, 2.5], [ILHA.x, ILHA.z, 3], [16, ILHA.z, 2.5]], Object.values(MUDOS).map(p => [p[0], p[1], 3.6]));
const casasR = [[-58, -21], [-43.5, -21.5], [-62.5, -9.5], [-41, -1.5], [-61, 4.5], [-70, 14], [-57, 28.5]];
const grade = new Map(), ch = (x, z) => floor(x / 6) + ',' + floor(z / 6), guarda = c => { const k = ch(c.x, c.z); (grade.get(k) || grade.set(k, []).get(k)).push(c); }; col.forEach(guarda);
const vazio = (x, z, r) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = grade.get(ch(x + a * 6, z + b * 6)); if (l) for (const c of l) if (hypot(c.x - x, c.z - z) < c.r + r) return false; } return true; };
const podeVeg = (x, z, mT, r) => { if (amostra(DR, x, z) < 1.2 + r * .4 || amostra(DT, x, z) < mT) return false; for (const [a, b, q] of reservas) if (hypot(a - x, b - z) < q + r * .5) return false; for (const [a, b] of casasR) if (hypot(a - x, b - z) < 4.6 + r) return false; return vazio(x, z, r); };
let nArv = 0; for (let t = 0; t < 9000 && nArv < 205; t++) {
  const x = -86 + R() * 170, z = -58 + R() * 120, fora = x < LIM.x0 || x > LIM.x1 || z < LIM.z0 || z > LIM.z1, vila = x < -29, ruim = x > 28 + sin(z * .3) * 1.5, tor = hypot(x - 62, z - 40) < 17;
  if (tor || (vila && !fora && R() < .8) || (fora && R() < .55) || hypot(x + 1, z + 51) < 7.5) continue; const s = .85 + R() * .5; if (!podeVeg(x, z, 3 + s, vila ? 3 : 1.55)) continue; nArv++; if (K && fora && K.perto(x, z)) continue; /* lugar das casas da encosta */
  const y = terra(x, z) - .05, C = cel(x, z), ry = R() * 6, q = R(), k = ruim ? R() * 3 | 0 : q < .14 ? 2 : q < .3 ? 3 : q < .62 ? 1 : R() < .5 ? 0 : 4, e = s * (ruim ? 1.05 : 1.02), tom = ruim ? null : [.9 + R() * .2, .9 + R() * .2, .9 + R() * .2]; C.perto.juntar((ruim ? tortas : boas)[k], x, y, z, ry, e, tom); C.longe.juntar((ruim ? tortasS : boasS)[k], x, y, z, ry, e, tom); C.nevoa.juntar((ruim ? tortasV : boasV)[k], x, y, z, ry, e, tom); if (K) C.m.tuf.copiar((ruim ? tortas : boas)[k].tuf, x, y, z, ry, e, tom || [1, 1, 1]);
  const c = colide(x, z, .42 * s, 3); guarda(c); }
for (let i = 0, n = 0; i < 3000 && n < 120; i++) { const x = -80 + R() * 158, z = -50 + R() * 106; if (!podeVeg(x, z, 2.6, .7)) continue; n++; if (x > 29) { if (R() < .5) cristais(x, z, .35 + R() * .35, ['#ff5fb0', '#b05fff', '#ff8a4a'][n % 3], 4, .16); else pedra(x, z, .3 + R() * .5, '#6b578d'); } else if (R() < .6) moita(x, z, .6 + R() * .5, F_BOA[R() * 4 | 0]); else pedra(x, z, .3 + R() * .5); }
for (let i = 0, n = 0; i < 3000 && n < 70; i++) { const p = rio[R() * rio.length | 0], a = R() * 6, x = p[0] + sin(a) * 6, z = p[1] + cos(a) * 6, d = amostra(DR, x, z); if (d < -.2 || d > 1.1 || naPonte(x, z) || abs(z) > 56 || hypot(x - 16, z - ILHA.z) < 2) continue; n++; const m = em(x, z, R() * 6); for (let j = 0; j < 5; j++) m.add(G.cone5, { de: '#1f6a5a', ate: x > 28 ? '#c07ad0' : '#c8ea8a' }, (R() - .5) * .7, .45, (R() - .5) * .7, .05, 1 + R() * .8, .05, (R() - .5) * .3, 0, (R() - .5) * .3, { vento: .1 }); if (n % 3 === 0) pedra(x + .6, z + .4, .4 + R() * .3, '#8d86ad'); }
// cogumelos e flores grandes à beira das trilhas laterais: algo a cada poucos passos
for (const p of trilhas.slice(1)) for (let i = 3; i < p.length; i += 4) { const a = R() * 6, x = p[i][0] + sin(a) * 2.3, z = p[i][1] + cos(a) * 2.3; if (amostra(DT, x, z) < 1.5 || amostra(DR, x, z) < .8 || !vazio(x, z, .4)) continue; const m = em(x, z, R() * 6), c = x > 28 ? ['#7a2f8a', '#ff9ad8'] : [['#2f8f9e', '#a8fff0'], ['#c04a6a', '#ffd0dc'], ['#b86a1f', '#ffe29a']][i % 3]; for (let j = 0; j < 3; j++) { const s = .16 + R() * .2, X = (j - 1) * .34, Z = (R() - .5) * .4; m.add(G.cil6, '#f0e2d0', X, s * .8, Z, s * .2, s * 1.8, s * .2); m.add(G.meia, { de: c[0], ate: c[1] }, X, s * 1.55, Z, s, s * .8, s, 0, 0, 0, { brilho: .35 }); } brilho(x, terra(x, z) + .5, z, c[1], 1.6, .16); }
{ const tuf = new T.BufferGeometry(), p = [], c = [], ix = []; if (rico) for (let i = 0, k = 0; i < 17; i++) { const a = i * 2.4, s = sin(a), q = cos(a), e = .03 + (i * 29 % 17) * .023, h = (.52 + (i * 37 % 10) * .055) * (1 - e * .7), w = .0085, inc = .1 + (i * 17 % 7) * .035, dobra = i % 4 === 0; p.push(s * e - q * w, 0, q * e + s * w, s * e + q * w, 0, q * e - s * w); c.push(.4, .43, .42, .4, .43, .42); const tom = .85 + (i * 7 % 5) * .07;
    if (dobra) { p.push(s * (e + inc * .35) - q * w * .8, h * .55, q * (e + inc * .35) + s * w * .8, s * (e + inc * .35) + q * w * .8, h * .55, q * (e + inc * .35) - s * w * .8, s * (e + inc * 1.3), h, q * (e + inc * 1.3)); c.push(.6 * tom, .64 * tom, .52, .6 * tom, .64 * tom, .52, 1.02 * tom, .96 * tom, .6); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); k += 5; }
    else { p.push(s * (e + inc), h * .9, q * (e + inc)); c.push(.95 * tom, .92 * tom, .6); ix.push(k, k + 1, k + 2); k += 3; } }
  else for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, s = sin(a), q = cos(a), e = .1 + (i % 3) * .05, h = .72 + (i * 37 % 10) * .034, w = .024, k = i * 5, inc = .16 + (i % 2) * .12; p.push(s * e - q * w, 0, q * e + s * w, s * e + q * w, 0, q * e - s * w, s * (e + inc * .4) - q * w * .75, h * .55, q * (e + inc * .4) + s * w * .75, s * (e + inc * .4) + q * w * .75, h * .55, q * (e + inc * .4) - s * w * .75, s * (e + inc), h, q * (e + inc)); if (rico) c.push(.44, .44, .5, .44, .44, .5, .66, .72, .62, .66, .72, .62, .86, .9, .66); else c.push(.72, .74, .76, .72, .74, .76, .98, 1, .95, .98, 1, .95, 1.5, 1.42, 1.15); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  tuf.setAttribute('position', new T.Float32BufferAttribute(p, 3)); tuf.setAttribute('color', new T.Float32BufferAttribute(c, 3)); tuf.setAttribute('normal', new T.Float32BufferAttribute(p.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); tuf.setIndex(ix);
  const mr = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x0c0c12 }); mr.onBeforeCompile = s => { s.uniforms.uT = U.t; s.uniforms.uFesta = U.festa; s.vertexShader = 'uniform float uT;varying float vR,vP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvP=-mvPosition.z;').replace('#include <lights_lambert_vertex>', '#include <lights_lambert_vertex>\nvLightBack=vLightFront;vIndirectBack=vIndirectFront;').replace('#include <begin_vertex>', 'vec3 transformed=position;vec2 wp=vec2(instanceMatrix[3].x,instanceMatrix[3].z);vR=smoothstep(27.,35.,wp.x);transformed*=smoothstep(2.4,5.,distance(cameraPosition,vec3(wp.x,instanceMatrix[3].y,wp.y)));float fv=(sin(uT*1.7+wp.x*.55+wp.y*.4)+.5*sin(uT*3.1+wp.x*1.3))*.16;transformed.x+=fv*position.y;transformed.z+=fv*.6*position.y;'); s.fragmentShader = 'varying float vR,vP;uniform float uFesta;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.r*.75,diffuseColor.b*.95,diffuseColor.g*1.3),vR*uFesta);'); };
  for (let i = 0; i < (rico ? 66000 : 40000); i++) { const x = -84 + R() * 166, z = -54 + R() * 114, dt = amostra(DT, x, z); if (amostra(DR, x, z) < 1.1 || dt < 1.5 + R() * .7 || hypot(x - VILA[0], z - VILA[1]) < 7 || (hypot(x - 62, z - 40) < 9 && R() < .75) || hypot(x + 6, z - 13) < 2 + R() * 3) continue; const ruim = x > 29 + sin(z * .3) * 1.5; cel(x, z).relva.push([x, z, ruim ? ['#7a55b0', '#a05aa8', '#5a4aa0'][i % 3] : x < -29 ? ['#6fbf55', '#9ad05f', '#4fa858'][i % 3] : ['#3fa070', '#6fc27a', '#2f8a6a'][i % 3], 1 + R() * .7, .2 + R() * .32]); if (i % (rico ? 31 : 17) === 0) cel(x, z).flores.push([x + .3, z, ruim ? ['#ff7ac8', '#c58aff'][i % 2] : ['#ffd36b', '#ff9ec4', '#fff3cf', '#8fe9ff'][i % 4]]); }
  const flor = new T.BufferGeometry(); { // cinco pétalas dobradas e um miolo: 14 triângulos
    const p = [], n = [], c = [], tri = (a, b, d, cor) => { for (const v of [a, b, d]) { p.push(...v); const l = hypot(v[0], 1.6, v[2]); n.push(v[0] / l, 1.6 / l, v[2] / l); c.push(...cor); } };
    for (let i = 0; i < 5; i++) { const a = i * 1.257, q = (r, w, y) => [sin(a + w) * r, y, cos(a + w) * r], b = [0, 0, 0], e = q(.62, -.5, .2), d = q(.62, .5, .2), f = q(1.05, 0, .1); tri(b, e, f, [1, 1, 1]); tri(b, f, d, [.8, .8, .84]); } for (let i = 0; i < 4; i++) { const a = i * PI / 2, b = a + PI / 2; tri([sin(a) * .24, .12, cos(a) * .24], [sin(b) * .24, .12, cos(b) * .24], [0, .3, 0], [1.5, 1.1, .3]); }
    flor.setAttribute('position', new T.Float32BufferAttribute(p, 3)); flor.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); flor.setAttribute('color', new T.Float32BufferAttribute(c, 3)); } const mf = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x222222, side: T.DoubleSide }); mf.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*smoothstep(2.2,4.2,distance(cameraPosition,instanceMatrix[3].xyz));'); };
  const dum = new T.Object3D(), cr = new T.Color(); for (const c of celulas) { const faz = (g, m, L, f) => { if (!L.length) return null; const o = new T.InstancedMesh(g, m, L.length); L.forEach((q, i) => { f(q, dum); dum.updateMatrix(); o.setMatrixAt(i, dum.matrix); cr.setRGB(...lin(q[2])); o.setColorAt(i, cr); }); o.frustumCulled = false; o.receiveShadow = true; c.g.add(o); return o; };
    c.nR = c.relva.length; c.oR = faz(tuf, mr, c.relva, (q, d) => { d.position.set(q[0], terra(q[0], q[1]) - .04, q[1]); d.rotation.set(0, q[0] * 9, 0); d.scale.set(q[3], q[4], q[3]); }); c.oF = faz(flor, mf, c.flores, (q, d) => { d.position.set(q[0], terra(q[0], q[1]) + .3, q[1]); d.rotation.set(.2, q[0] * 5, .1); d.scale.setScalar(.14); }); c.relva = c.flores = null; } }

// ================================================================ malhas finais
const texChao = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), r = sorteio(9), gr = k => { const a = new Float32Array(k * k); for (let i = 0; i < a.length; i++) a[i] = r(); return (u, v) => { const X = u * k, Y = v * k, i = floor(X), j = floor(Y), f = X - i, g = Y - j, s = q => q * q * (3 - 2 * q), at = (p, q) => a[(p % k) + (q % k) * k]; return mix(mix(at(i, j), at(i + 1, j), s(f)), mix(at(i, j + 1), at(i + 1, j + 1), s(f)), s(g)); }; }; const A = gr(8), B = gr(24), D = gr(80); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, q = 205 + 50 * (A(u, v) * .4 + B(u, v) * .35 + D(u, v) * .5 - .55) * 1.5, k = (i + j * N) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = q; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
const matChao = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, map: texChao }); matChao.onBeforeCompile = s => { if (GR && GR.rico) return chaoRico(s); s.uniforms.uFesta = U.festa; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = 'varying vec3 vW;uniform float uFesta;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec3 dt=texture2D(map,vUv).rgb*texture2D(map,vUv*.173+.3).rgb*1.55;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat ru=smoothstep(27.,35.,vW.x+sin(vW.z*.3)*1.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.r*.8,diffuseColor.b*.85,diffuseColor.g*1.2),ru*uFesta*.9);diffuseColor.rgb*=dt;'); if (GR) GR.veste(s, { chao: 1 }); };
// terreno com textura: grama, terra batida e rocha se encaixam pela altura do grão, sem borda reta
function chaoRico(s) { s.uniforms.uFesta = U.festa; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
  GR.veste(s, { chao: 1 }); s.fragmentShader = 'varying vec3 vW,vNG;uniform float uFesta;\n' + s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', `#include <color_fragment>
vec2 gUv=vW.xz*.4;float gRk=1.;float ru=smoothstep(27.,35.,vW.x+sin(vW.z*.3)*1.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.r*.8,diffuseColor.b*.85,diffuseColor.g*1.2),ru*uFesta*.9);
{ vec2 g2=vec2(vW.x*.8-vW.z*.6,vW.x*.6+vW.z*.8),dx=dFdx(vW.xz),dy=dFdy(vW.xz),ga=vec2(dot(dx,dx),dot(dy,dy));float gL=.25*log2(max(ga.x*ga.y,1e-20))+8.7;vec4 n1=texture(gCor,vec3(g2*.071,1.)),md=vec4(.5),a=md,b=md,c=md,ra=vec4(.5,.5,.8,1.),rb=ra,rc=ra;
vec3 vc=diffuseColor.rgb;float verde=mix(smoothstep(-.06,.16,(max(vc.g,vc.b*.8)-vc.r)/(vc.g+vc.r+.02)),1.-smoothstep(.05,.24,dot(vc,vec3(.3,.5,.2))),ru),ing=vNormalMundo,pg=(verde-.5)*2.6+.5+(n1.r-.5)*1.6;float pr=(smoothstep(5.,8.5,vW.y)+smoothstep(.86,.7,ing)*.8-.5)*2.5+.5;
if(pg>-.8)a=textureLod(gCor,vec3(gUv,9.),gL+log2(.4));if(pg<1.8)b=textureLod(gCor,vec3(g2*.3,10.),gL+log2(.3));float wg=clamp(pg+(a.a-b.a)*.8,0.,1.),wr=0.;
if(pr>-.45){c=textureLod(gCor,vec3(g2*.22,13.),gL+log2(.22));wr=clamp(pr+(c.a-.5)*.9,0.,1.);}
vc*=mix(vec3(1.),vec3(.76,.75,.9),1.-verde);a.rgb=mix(a.rgb,vec3(.5),.38);vec3 cg=a.rgb*2.*mix(.78,1.22,n1.g)*(vc*vec3(.96,1.,.9)),ct=b.rgb*2.*mix(1.,n1.r*2.,.6)*mix(vc,vc.rgb*vec3(1.12,.92,.8),verde);
diffuseColor.rgb=mix(ct,cg,wg);diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb*2.*vc,wr);
if(vW.y>-9.&&gRelK>0.){ if(wg>.04)ra=textureLod(gRel,vec3(gUv,9.),gL+log2(.4));if(wg<.96)rb=textureLod(gRel,vec3(g2*.3,10.),gL+log2(.3));if(wr>.04)rc=textureLod(gRel,vec3(g2*.22,13.),gL+log2(.22)); }
vec2 qb=rb.xy-.5,qc=rc.xy-.5;rb.xy=vec2(qb.x*.8+qb.y*.6,qb.y*.8-qb.x*.6)+.5;rc.xy=vec2(qc.x*.8+qc.y*.6,qc.y*.8-qc.x*.6)+.5;gR3=mix(mix(rb.xyz,ra.xyz,wg),rc.xyz,wr);gCav=mix(mix(rb.a,ra.a,wg),rc.a,wr);gAsp=gR3.z;gRk=mix(.9,.4,wg);gCav=mix(gCav,1.,wg*.55);gAsp=mix(gAsp,.95,wg*.8); }`).replace(/vNormalMundo/g, 'normalize(vNG).y'); s.vertexShader = s.vertexShader.replace('varying vec3 vW;', 'varying vec3 vW,vNG;').replace('vW=position;', 'vW=position;vNG=normal;'); }
const corChao = (x, z, y, s, o) => { const n = .5 + .5 * sin(x * .31 + sin(z * .4) * 2) * cos(z * .23 - x * .1), rm = ruimEm(x, z), dt = DT[s], dr = DR[s], vl = 1 - ss(-34, -24, x);
  let c = mc(mc('#1f7a56', '#48a467', n), mc('#3f9048', '#74b552', n), vl); c = mc(c, mc('#2b2454', '#54407c', n), rm); const torreP = 1 - ss(8, 13, hypot(x - 62, z - 39)); c = mc(c, '#7d6fae', torreP * .8);
  const bord = .25 * sin(x * 1.7 + z) + .2 * sin(z * 2.3 - x); c = mc(c, rm > .5 ? '#a08098' : vl > .5 ? '#d29a62' : '#b98a5e', (1 - ss(1.0, 2.1, dt + bord)) * .9); c = mc(c, '#c0926a', (1 - ss(5.6, 7.4, hypot(x - VILA[0], z - VILA[1]) + bord * 2)) * .9); c = mc(c, rm > .5 ? '#8a6f9c' : '#c9ab78', (1 - ss(.4, 2.2, dr)) * .85); c = mc(c, '#2b5a78', 1 - ss(-1.4, -.2, y)); if (y > 5.6) c = mc(c, rm > .5 ? '#5a4684' : '#6f6a9a', ss(5.6, 9, y)); return c; };
if (K) { for (const q of K.encosta(em, terra)) brilho(q[0], q[1], q[2] + (q[3] ? 0 : 1.6), '#ffa848', q[3] ? 2.4 : 3.4, .32); for (const id of ['', 'roxa']) { const l = K.fumo.filter(q => (q[3] === 'roxa') === !!id); if (l.length) { const f = K.fumaca(l, U.t); grupo.add(f); if (id) fumoRoxa = f; } } K.beiras(em, terra, trilhas, col, (x, z) => amostra(DT, x, z)); }
// a sombra só precisa das peças grandes e do que está acima do chão: mesma malha, lista de triângulos menor, na camada que só a sombra enxerga
function soGrande(o) { const P = o.geometry.attributes.position.array, ix = []; for (let i = 0; i < P.length; i += 9) { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], ar = hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2, y = max(P[i + 1], P[i + 4], P[i + 7]); if (ar < .0045 || y < terra(P[i], P[i + 2]) + .12) continue; const k = i / 3; ix.push(k, k + 1, k + 2); }
  const g = new T.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(ix); g.boundingSphere = o.geometry.boundingSphere; const s = new T.Mesh(g, o.material); s.castShadow = true; s.layers.set(3); o.castShadow = false; o.add(s); return s; }
{ // terreno em pedaços, um por célula
  const nor = new Float32Array(NX * NZ * 3), cr = new Float32Array(NX * NZ * 3); for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const s = i + k * NX, a = H[k * NX + max(0, i - 1)], b = H[k * NX + min(NX - 1, i + 1)], c = H[max(0, k - 1) * NX + i], d = H[min(NZ - 1, k + 1) * NX + i], nx = a - b, nz = c - d, ny = 2 * P0, l = hypot(nx, ny, nz); nor[s * 3] = nx / l; nor[s * 3 + 1] = ny / l; nor[s * 3 + 2] = nz / l; const q = corChao(X0 + i * P0, Z0 + k * P0, H[s], s), v = .94 + R() * .12; cr[s * 3] = q[0] * v; cr[s * 3 + 1] = q[1] * v; cr[s * 3 + 2] = q[2] * v; }
  for (const c of celulas) { const i0 = floor(c.i * CX / P0), i1 = min(NX - 1, floor((c.i + 1) * CX / P0)), k0 = floor(c.k * CZ / P0), k1 = min(NZ - 1, floor((c.k + 1) * CZ / P0)), w = i1 - i0 + 1, p = [], n = [], q = [], uv = [], ix = []; for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const s = i + k * NX, x = X0 + i * P0, z = Z0 + k * P0; p.push(x, H[s], z); n.push(nor[s * 3], nor[s * 3 + 1], nor[s * 3 + 2]); q.push(cr[s * 3], cr[s * 3 + 1], cr[s * 3 + 2]); uv.push(x / 5, z / 5); if (i < i1 && k < k1) { const a = (k - k0) * w + i - i0; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const o = new T.Mesh(g, matChao); o.receiveShadow = true; c.g.add(o);
    for (const [k, m] of [['fixo', c.m], ['arvP', c.perto], ['arvL', c.longe], ['arvV', c.nevoa]]) if (m.p.length) { c[k] = m.malha(k === 'fixo'); c.g.add(c[k]); } if (K && c.fixo) c.sombra = soGrande(c.fixo); if (K && c.m.tuf.p.length) c.g.add(c.tuf = c.m.tuf.malha()); c.m = c.perto = c.longe = c.nevoa = null; const cx = -90 + (c.i + .5) * CX, cz = Z0 + (c.k + .5) * CZ; c.cxr = new T.Box3(V3(cx - 15.6, -3, cz - 14.1), V3(cx + 15.6, 9, cz + 14.1)); c.cxa = new T.Box3(V3(cx - 23, -3, cz - 19), V3(cx + 17, 13, cz + 15.5)); /* folga para copas e para a sombra, que cai para -x e -z */ c.cx = cx; c.cz = cz; grupo.add(c.g); } }
{ // rio
  const v = [], u = [], ix = []; rio.forEach((p, i) => { const a = rio[max(0, i - 1)], b = rio[min(rio.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz), w = larg(p[1]) + 1.1; for (const s of [-1, 1]) { v.push(p[0] - dz / l * s * w, -.32, p[1] + dx / l * s * w); u.push((s + 1) / 2 * w * 2, i * 2, w * 2); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('q', new T.Float32BufferAttribute(u, 3)); g.setIndex(ix);
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: Object.assign({ t: U.t, k: U.festa, fogC: U.nevoaC, fogN: U.nevoa }, rico ? { ceu: GR.U.gCeu, hor: GR.U.gHor, gMini: GR.U.gMini, gVP: GR.U.gVP, gRe: GR.U.gRe } : {}), vertexShader: 'attribute vec3 q;varying vec3 u,w;varying float d;void main(){u=q;w=position;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: rico ? `${window.GRAFICO.GL_REFLEXO}varying vec3 u,w;varying float d;uniform float t,k;uniform vec3 fogC,ceu,hor;uniform vec2 fogN;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    vec3 nd(vec2 v){vec2 i=floor(v),f=fract(v),s=f*f*(3.-2.*f),g=6.*f*(1.-f);float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),e=h(i+vec2(1,1));float q=a-b-c+e;return vec3(a+(b-a)*s.x+(c-a)*s.y+q*s.x*s.y,g*(vec2(b-a,c-a)+q*s.yx));}
    void main(){vec2 q=vec2(u.x*1.1,u.y*.62-t*1.15);vec3 a=nd(q),b=nd(q*2.7+vec2(4.,-t*.9)+a.yz*.18);float lg=1.-smoothstep(16.,48.,d);vec2 o=(a.yz*.6+b.yz*.5*lg)*.24;vec3 n=normalize(vec3(o.x,1.,o.y)),v=normalize(cameraPosition-w);
    float e=min(u.x,u.z-u.x)-1.05,il=length(w.xz-vec2(${ILHA.x},${ILHA.z}))-${ILHA.r};e=min(e,il*.9);float fu=smoothstep(0.,2.4,e+a.x*.5);
    vec3 c=mix(vec3(.16,.62,.62),vec3(.02,.3,.46),fu);c*=.74+.5*a.x;c+=vec3(.05,.3,.32)*smoothstep(.55,.9,a.x*.6+b.x*.5)*lg*.5;c+=vec3(.1,.5,.45)*smoothstep(.62,.95,b.x)*(1.-fu)*.35;c=mix(c,vec3(.55,.42,.16),k*.3*a.x);
    float f=.04+.96*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 rc=mix(hor,ceu,smoothstep(0.,.55,r.y));c=mix(c,c*vec3(.62,.74,.78),gRe);if(gRe>0.){vec4 rx=gReflexo(w,normalize(vec3(r.x,max(r.y,.04),r.z)));rc=mix(rc,rx.rgb*.92,rx.a);f=mix(f,min(1.,f*1.5+.1),gRe);}c=mix(c,rc,min(f,mix(.6,.85,gRe)));
    float br=pow(max(dot(r,normalize(vec3(.93,.2,.27))),0.),90.);c+=vec3(1.,.8,.55)*min(br,.5)*1.1+mix(vec3(.5,1.,.9),vec3(1.,.8,.35),k)*smoothstep(.8,.97,b.x*.6+a.x*.45)*(.35+k*.5)*lg;
    float es=smoothstep(.55,.0,e-.35*b.x+.12*sin(u.y*1.7+t*1.3)),ra=smoothstep(.06,.0,abs(e-.85-.3*a.x-.12*sin(t*.9+u.y*.5)))*step(.38,b.x);c=mix(c,vec3(.88,.97,.97),es*(.45+.5*b.x)+ra*.45);
    c=mix(c,fogC,smoothstep(fogN.x,fogN.y,d));gl_FragColor=vec4(c,mix(.72,.96,fu));\n#include <encodings_fragment>\n}` : `varying vec3 u,w;varying float d;uniform float t,k;uniform vec3 fogC;uniform vec2 fogN;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    void main(){float z=u.y;float a=sin(z*1.3-t*1.7+sin(w.x*1.2+t)*1.1)+sin(w.x*1.9+z*.7+t*.9);float e=min(u.x,u.z-u.x);vec3 c=mix(vec3(.02,.2,.42),vec3(.06,.5,.62),.5+.25*a);c=mix(c,vec3(.55,.42,.16),k*.35*(.5+.25*a));
    vec3 v=normalize(cameraPosition-w);float f=pow(1.-clamp(v.y+a*.03,0.,1.),4.);c=mix(c,fogC*1.15,f*.65);c+=vec3(1.,.82,.7)*smoothstep(1.55,1.95,a)*.45;
    float l=floor(u.x*1.6),s=fract(z*.045-t*(.10+.1*h(vec2(l,1.)))+h(vec2(l,2.)));c+=mix(vec3(.45,1.,.9),vec3(1.,.8,.35),k)*smoothstep(.9,1.,s)*smoothstep(.5,.2,abs(fract(u.x*1.6)-.5))*(.7+k*.8);
    c=mix(c,vec3(.85,.98,.96),smoothstep(1.45+.25*sin(z*2.3+t*1.6),1.05,e)*.65);c=mix(c,fogC,smoothstep(fogN.x,fogN.y,d));gl_FragColor=vec4(c,.93);\n#include <encodings_fragment>\n}` })); o.frustumCulled = false; o.renderOrder = 1; grupo.add(o); }
{ // montanhas ao longe, na cor do horizonte
  const p = [], c = [], ix = []; for (let l = 0; l < 3; l++) { const n = rico ? 200 : 90, r = 150 - l * 14, b = p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, h = (24 - l * 6) * (.55 + .45 * sin(a * 7 + l * 2) * cos(a * 3 + l)) + 5 * sin(a * 23 + l) + (rico ? 1.6 * sin(a * 41 + l * 3) + 1.1 * abs(sin(a * 29 + l)) : 0) + (l === 0 ? 8 : 2); p.push(sin(a) * r, -6, cos(a) * r, sin(a) * r, max(2, h), cos(a) * r); c.push(l / 3, 0, l / 3, 1); if (i < n) { const k = b + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('q', new T.Float32BufferAttribute(c, 2)); g.setIndex(ix); const o = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { fogC: U.nevoaC }, vertexShader: 'attribute vec2 q;varying vec2 u;varying vec3 w;void main(){u=q;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 w;uniform vec3 fogC;float h(float i){return fract(sin(i*12.9898)*43758.5);}float n(float v){float i=floor(v),f=fract(v);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}float m(vec2 v){return mix(n(v.x+n(v.y)*2.),n(v.y+v.x*.6+7.),.5);}void main(){float az=atan(w.x,w.z)*26.,a=m(vec2(az*.7+w.y*.10,w.y*.16+az*.2)),b=m(vec2(az*1.9-w.y*.22,w.y*.42)),cr=a*.7+b*.3,al=smoothstep(0.,.7,u.y);vec3 c=mix(fogC,fogC*vec3(.46,.4,.7),(.62+u.x*.5+.5*(.5-cr))*al);c+=vec3(.16,.09,.06)*fogC*smoothstep(.5,.8,cr)*al*(1.-u.x*.5);c*=mix(1.,mix(.42,1.,smoothstep(.06,.2,dot(fogC,vec3(.3,.5,.2)))),al);gl_FragColor=vec4(c,1.);\n#include <encodings_fragment>\n}' })); o.frustumCulled = false; o.renderOrder = -1; o.name = 'montanhas'; grupo.add(o); }
for (let i = 0; i < 170; i++) { const x = -78 + R() * 154, z = -46 + R() * 98; brilhos.push({ x, y: terra(x, z) + .7 + R() * 2.6, z, cor: x > 29 ? '#ff9ad8' : '#ffe9a0', tam: .22 + R() * .2, op: .9, tipo: 2, fase: R() * 40 }); }
grupo.add(nuvem(brilhos), torre, moinho, coisas, ...fios); grupo.userData.fios = fios;

// ================================================================ estado das coisas
function posar(o, k) { // k: 0 fechado, 1 aberto
  o.k = k; if (o.type === 'pedra') { o.obj.scale.setScalar(max(.001, 1 + .12 * sin(k * PI * 3) - ss(.25, .6, k))); o.obj.visible = k < .62; }
  else if (o.type === 'fio') { o.partido.visible = k < .3; o.ligado.visible = k >= .3; if (o.alvo.cupula) { const c = o.alvo.cupula; c.visible = k < 1; c.scale.setScalar(1 + ss(.4, 1, k) * .6); c.material.opacity = .42 * (1 - ss(.4, 1, k)); } if (lampadas[o.id]) lampadas[o.id].visible = k > .5; }
  else { if (o.obj) { o.obj.position.y = o.y0 - 1.3 * ss(0, .9, k); o.obj.scale.setScalar(1 - .45 * k); o.obj.material.uniforms.op.value = 1 - ss(.7, 1, k); o.obj.visible = k < 1; } if (o.degraus) o.degraus.position.y = -1.6 + 1.6 * ss(0, .8, k); } }
const animando = [];
function abrir(id, agora) { const o = obst[id]; if (!o || o.aberto) return false; o.aberto = true; if (o.passagem) o.passagem.aberta = true; if (agora) posar(o, 1); else animando.push(o); return true; }
function fechar(id) { const o = obst[id]; if (!o || !o.aberto) return; o.aberto = false; if (o.passagem) o.passagem.aberta = false; const i = animando.indexOf(o); if (i >= 0) animando.splice(i, 1); posar(o, 0); }
let ponteFechada = true;
function ponte(aberta) { ponteFechada = !aberta; estatica.visible = !aberta; }
const vivos = Object.values(obst), cup3 = obst['ob-bau3'];
function bloqueado(x, z) {
  if (x < LIM.x0 || x > LIM.x1 || z < LIM.z0 || z > LIM.z1) return true;
  if (!naPonte(x, z) && !naPassagem(x, z) && amostra(DR, x, z) < .1 && hypot(x - ILHA.x, z - ILHA.z) > ILHA.r) return true;
  if (naPonte(x, z) && amostra(DR, x, z) < .4 && abs(z - PONTE.z) > PONTE.larg - .2) return true;
  if (ponteFechada && x > 15.8 && x < 28 && abs(z - PONTE.z) < 3) return true;
  for (const o of vivos) if (!o.aberto && o.r && hypot(x - o.x, z - o.z) < o.r) return true;
  return !cup3.aberto && hypot(x - 17.5, z - 38.5) < 1.6;
}
let sujo = 2; // o mapa da praça é refeito um quadro depois de a vila mudar
function atualizar(t, dt) {
  if (sujo && !--sujo) mapear();
  for (const id in mudos) mudos[id].pisca(t);
  U.t.value = t; moinho.rotation.z = t * .5; fonteC.rotation.y = t * .6; fonteC.position.y = terra(VILA[0], VILA[1]) + 1.6 + sin(t * 1.4) * .08; olhoT.rotation.y = 0; haloT.material.opacity = .55 + .12 * sin(t * 1.7);
  for (let i = animando.length; i--;) { const o = animando[i]; posar(o, min(1, o.k + dt / (o.type === 'pedra' ? .8 : 1.8))); if (o.k >= 1) animando.splice(i, 1); }
}
const corA = new T.Color(...lin('#ff4f9e')), corB = new T.Color(...lin('#ffb640'));
function festa(k) { U.festa.value = k; luzT.emissive.lerpColors(corA, corB, k); luzT.emissiveIntensity = 1.5 + k * .8; haloT.material.color.lerpColors(corA, corB, k); haloT.scale.setScalar(15 + k * 12); feixe.visible = k > .02; }
// o que está longe ou fora de vista não é desenhado; sombra só de perto
const fr = new T.Frustum(), pm = new T.Matrix4(); let visiveis = 0, fart = 1, apt = 0;
// fartura: o capim e as árvores cheias cedem um pouco quando o quadro passa da conta, e voltam devagar quando sobra folga
// se o capim ralo não bastar, entra o aperto: figuras de longe e árvores usam a versão simples
let teto_ = 236000, nivelG = 3; const teto = (n, q) => { teto_ = n; nivelG = q; };
function folga(tri) { if (K && U.largo) tri += 25000; if (tri > teto_) { if (fart > .2) fart = max(.2, fart - .02); else if (tri > teto_ + 7000) apt = min(1, apt + .04); } else if (tri < teto_ - 32000) { if (apt > 0) apt = max(0, apt - .01); else fart = min(1, fart + .004); } }
// cubinhos de 1,2 m que têm alguma peça: diz se há algo encostado na câmera
const cheio = [new Set(), new Set()], QV = 1.2, chave = (i, j, k) => (i + 100) * 65536 + (j + 20) * 512 + k + 100;
function ocupa(g) { const P = g.attributes.position.array, A = g.attributes.aux.array, poe = (x, y, z, s) => { if (y > terra(x, z) + .5) s.add(chave(floor(x / QV), floor(y / QV), floor(z / QV))); }; for (let i = 0; i < P.length; i += 9) { const a = A[i / 3 * 2 + 1]; if (a < 0) continue; const s = cheio[a > .001 && P[i + 1] > 1.4 ? 1 : 0]; for (let q = 0; q < 3; q++) { const u = i + q * 3, v = i + (q + 1) % 3 * 3; poe(P[u], P[u + 1], P[u + 2], s); poe((P[u] + P[v]) / 2, (P[u + 1] + P[v + 1]) / 2, (P[u + 2] + P[v + 2]) / 2, s); } const L = max(abs(P[i] - P[i + 3]) + abs(P[i + 1] - P[i + 4]) + abs(P[i + 2] - P[i + 5]), abs(P[i] - P[i + 6]) + abs(P[i + 1] - P[i + 7]) + abs(P[i + 2] - P[i + 8])); if (L > 1.6) { const n = min(24, ceil(L)); for (let b = 0; b <= n; b++) for (let c = 0; c <= n - b; c++) { const e = b / n, f = c / n, h = 1 - e - f; poe(P[i] * h + P[i + 3] * e + P[i + 6] * f, P[i + 1] * h + P[i + 4] * e + P[i + 7] * f, P[i + 2] * h + P[i + 5] * e + P[i + 8] * f, s); } } } }
for (const c of celulas) for (const k of ['fixo', 'arvP']) if (c[k]) ocupa(c[k].geometry);
const encosta_ = (p, r, s) => { const n = ceil(r / QV), a = floor(p.x / QV), b = floor(p.y / QV), c = floor(p.z / QV); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) if (s.has(chave(a + i, b + j, c + k)) && hypot(max(0, abs((a + i + .5) * QV - p.x) - QV / 2), max(0, abs((b + j + .5) * QV - p.y) - QV / 2), max(0, abs((c + k + .5) * QV - p.z) - QV / 2)) < r) return true; return false; };
let nv = 0, juntinho = true;
let forca = null; // na abertura os dois sabores são desenhados uma vez, para o aparelho não preparar nenhum no meio do passeio
function trocaMat(cam) { if (forca == null && nv++ % 5) return; juntinho = forca != null ? forca : encosta_(cam.position, 2.9, cheio[0]) || encosta_(cam.position, 6.4, cheio[1]); const m = matPintado(!juntinho); for (const c of celulas) for (const k of ['fixo', 'arvP', 'arvL', 'arvV']) if (c[k]) c[k].material = m; }
function visibilidade(cam, x, z, longe) { trocaMat(cam);
  pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); visiveis = 0; const cx = cam.position.x, cz = cam.position.z;
  for (const c of celulas) { const dx = max(0, abs(cx - c.cx) - CX / 2), dz = max(0, abs(cz - c.cz) - CZ / 2), d = hypot(dx, dz), v = d < longe && fr.intersectsBox(c.cxa); c.g.visible = v; if (!v) continue; visiveis++; const rv = fr.intersectsBox(c.cxr); if (c.oR) { c.oR.visible = rv && d < 34; const q = (c.cx < -30 ? .74 : 1) * (K ? (nivelG === 1 ? .5 : nivelG === 2 ? .8 : 1.05) * (U.largo ? .38 : 1) : U.largo ? .42 : .7) * fart; /* na vila o capim cede lugar ao que ela ganhou */ c.oR.count = d < 1 ? c.nR * .8 * q | 0 : d < 10 ? c.nR * .3 * q | 0 : c.nR * .07 * q | 0; } if (c.oF) c.oF.visible = rv && d < 24; if (c.fixo) { (c.sombra || c.fixo).castShadow = d < (U.largo ? 1 : 2) - apt; c.fixo.visible = d < (U.largo ? 50 : 70); } if (c.arvP) { const p = d < (U.largo ? 1 : 4); c.arvP.visible = p; const lv = (U.largo ? 20 : 30) * (.35 + .65 * fart) * (1 - .7 * apt); c.arvV.visible = d > lv; c.arvL.visible = d <= lv; c.arvL.layers.set(p ? 3 : 0); c.arvL.castShadow = p && d < 12; if (c.tuf) { const lt = d < (nivelG === 2 ? 60 : 72); c.tuf.visible = lt; c.tuf.castShadow = d < 3 && nivelG > 1; c.arvV.visible = !lt; c.arvL.visible = lt; c.arvP.visible = p && d < 2; c.arvL.layers.set(c.arvP.visible ? 3 : 0); } } }
  for (const o of coisas.children) { const q = o.position; if (o.userData.sempre || o === estatica || o === degraus) continue; o.layers.mask = hypot(q.x - cx, q.z - cz) < 50 ? 1 : 0; for (const f of o.children) { f.layers.mask = o.layers.mask; for (const h of f.children) h.layers.mask = o.layers.mask; } }
  torre.children[0].castShadow = hypot(cx - TORRE[0], cz - TORRE[1]) < 34;
}
const regiao = (x, z) => x < -28 ? 'vila' : x < 27.5 ? 'floresta' : hypot(x - 62, z - 39) < 15.5 ? 'torre' : 'corrompida';

// ================================================================ Vila Viva: placas, mural, cantos com lascas e reformas (desenhos em town.js). Vem por último para não mexer no sorteio da mata
const placas = {}, cantos = {}; let mural = null, papel = null, reformar = () => {};
// o canto sorteado cai no lugar livre mais próximo do ponto pedido
const perto = (x, z, r) => { for (let i = 0; i < 90; i++) { const a = i * 2.4, d = .32 * sqrt(i), X = x + sin(a) * d, Z = z + cos(a) * d; if (!bloqueado(X, Z) && !col.some(c => hypot(c.x - X, c.z - Z) < c.r + r)) return [X, Z]; } return [x, z]; };
function fazCanto(pai, id, tipo, x, z, y) { const g = window.TOWN.canto(T, tipo); g.position.set(x, y, z); g.rotation.y = x * 1.7; pai.add(g); return { id, tipo, x, z, y, g, feito: false }; }
if (window.TOWN) {
  const marca = (x, z, r) => { const c = colide(x, z, r, 1); guarda(c); return c; };
  for (const id of TOWN.ids) { const g = TOWN.fachada(T, id, chao), u = g.userData; coisas.add(g); marca(u.sugestao.x, u.sugestao.z, u.r); placas[id] = { id, g, x: u.porta.x, z: u.porta.z, face: u.porta.face }; }
  { const g = TOWN.mural(T), u = g.userData, q = u.sugestao; g.position.set(q.x, terra(q.x, q.z), q.z); g.rotation.y = q.ry; coisas.add(g); for (const c of u.colliders) marca(c.x, c.z, c.r); mural = { g, x: q.x, z: q.z, ry: q.ry, frente: [q.x + sin(q.ry) * 1.1, q.z + cos(q.ry) * 1.1], papeis: u.papeis }; }
  { const [x, z] = perto(-54.6, 26.4, .5), g = TOWN.papel(T), h = halo('#fff0b8', 1.5, .55); h.position.y = .3; g.add(h); g.scale.setScalar(1.5); g.position.set(x, terra(x, z) + .02, z); g.visible = false; coisas.add(g); papel = { g, x, z }; }
  for (const [id, tipo, x, z] of [['cv1', 'vaso', -39.6, -25.4], ['cv2', 'folhas', -67.5, -1.6], ['cv3', 'pedra', -43.6, 23.6], ['cv4', 'folhas', -33.4, -21], ['cv5', 'vaso', -66.4, 18.6],
    ['cf1', 'folhas', -12.6, -25.4], ['cf2', 'pedra', -23, 26.6], ['cf3', 'vaso', 10.4, 13.6], ['cf4', 'folhas', 4.6, 33.4], ['cf5', 'pedra', -16.6, -36.4],
    ['cc1', 'pedra', 42.6, -11], ['cc2', 'folhas', 52, 16], ['cc3', 'vaso', 54.4, -10.2], ['cc4', 'pedra', 68.4, 7.4], ['ct1', 'vaso', 53.6, 36.6], ['ct2', 'pedra', 70.4, 42.2]]) { const [X, Z] = perto(x, z, .85); cantos[id] = fazCanto(coisas, id, tipo, X, Z, terra(X, Z)); }
  // reformas compradas na oficina: uma malha só, refeita quando a lista muda
  let obra = null, tinha = ''; const telhinha = new T.SphereGeometry(1, 8, 4, 0, PI * 2, 0, PI / 2), colR = [], BANCOS = [[-56.5, -13.7], [-50.4, -5.5], [-44.2, -12.7]];
  reformar = lista => { const k = lista.join(); if (k === tinha) return; tinha = k; sujo = 2; if (obra) { grupo.remove(obra); for (const o of obra.children) o.geometry.dispose(); obra = null; } for (const c of colR) { const i = col.indexOf(c); if (i >= 0) col.splice(i, 1); } colR.length = 0; if (!lista.length) return; const liso = new Molde(), bancos = new Molde(); let m = liso; // telha e tinta ficam coladas na casa: só os bancos fazem sombra
    const naCasa = id => { const c = TOWN.casa(id); m.em(c.x, terra(c.x, c.z), c.z, c.ry, c.s); };
    if (lista.includes('ref1')) for (const [id, a, b] of [['rosa', '#ff9ab8', '#ffd9e4'], ['padaria', '#ffb45a', '#ffe6b0'], ['bento', '#6fb8f0', '#d4ecff']]) { naCasa(id); for (let i = 0; i < 9; i++) m.add(telhinha, i % 2 ? a : b, (i - 4) * .44, 2.52, 1.86, .23, .36, .07, PI + .25); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) m.add(telhinha, i % 2 ? b : a, s * 2.02, 2.52, (i - 3) * .46, .07, .36, .23, PI, 0, s * .25); }
    if (lista.includes('ref2')) for (const [id, a, b, t] of [['rosa', '#3fb0a0', '#eafff4', 0], ['padaria', '#d8486a', '#ffe9c8', 1], ['bento', '#ffb43c', '#2f5f9e', 2], ['amarela', '#4a7fd0', '#fff0c0', 0], ['roxa', '#f07a4a', '#fff0d6', 1]]) { naCasa(id); m.add(G.torno([[.001, 0], [.37, 0], [.37, 1.05], [.31, 1.32], [.17, 1.48], [.001, 1.52]], 12), { de: mc(a, '#1a1030', .25), ate: a }, 0, .42, 1.6, 1.02, 1.01, .22); for (let i = 0; i < 4; i++) { const y = .72 + i * .3; if (t === 0) m.add(G.oct, b, 0, y, 1.69, .1, .12, .03); else if (t === 1) m.add(G.caixa, b, 0, y, 1.68, .56 - i * .05, .06, .03, 0, 0, i % 2 ? .12 : -.12); else for (const s of [-1, 1]) m.add(G.esfM, b, s * .13, y + (s > 0 ? .1 : 0), 1.67, .055, .055, .03); } m.add(G.esfM, '#ffd36b', .22, 1.05, 1.72, .05, .05, .05, 0, 0, 0, { brilho: .7 }); }
    m = bancos; if (lista.includes('ref3')) BANCOS.forEach(([x, z], i) => { const ry = atan2(VILA[0] - x, VILA[1] - z), t = ['#d8486a', '#3f97a6', '#f0b04a'][i]; m.em(x, terra(x, z), z, ry); for (let q = 0; q < 3; q++) m.add(G.caixaR, { de: '#8a5236', ate: '#d9a062' }, 0, .46, (q - 1) * .17, 1.7, .07, .15); for (let q = 0; q < 2; q++) m.add(G.caixaR, q ? t : '#d9a062', 0, .74 + q * .19, -.26 - q * .04, 1.7, .15, .06, -.14); for (const s of [-1, 1]) m.add(G.caixaR, { de: '#4a3b74', ate: '#8a78b8' }, s * .66, .24, -.02, .1, .46, .5).add(G.caixaR, '#7a68a8', s * .66, .72, -.27, .08, .62, .07, -.14); m.add(G.almofada, t, .45, .53, 0, .42, .1, .4); for (const s of [-.45, .45]) { const c = colide(x + cos(ry) * s, z - sin(ry) * s, .5, 1); colR.push(c); } });
    obra = new T.Group(); obra.name = 'reformas'; if (liso.p.length) obra.add(liso.malha(false)); if (bancos.p.length) obra.add(bancos.malha()); grupo.add(obra); };
}
// aconchego: town.js monta os cinco níveis; aqui só entram as colisões
const viva = window.TOWN ? TOWN.vila(T, chao) : null, colV = []; if (viva) grupo.add(viva.group);
function mapear() { if (!K) return; const l = celulas.filter(c => c.i < 3 && c.fixo).map(c => c.fixo); l.push(coisas); if (viva) l.push(viva.group); const o = grupo.children.find(q => q.name === 'reformas'); if (o) l.push(o); GR.mapa(l, terra, K.luz.concat(luzes, viva && viva.luzes || []), col.filter(q => q.r < .62 && q.x < -15).map(q => [q.x, q.z, q.r * 1.5])); }
function aconchego(n, agora) { sujo = 2; if (fumoRoxa) fumoRoxa.visible = n >= 3; /* a chaminé apagada volta a fumegar no nível 3 */ if (!viva || (n === viva.nivel && agora)) return; viva.ate(n, agora); viva.group.traverse(o => { if (o.isMesh) o.castShadow = /2$/.test(o.parent.name); }); for (const c of colV) { const i = col.indexOf(c); if (i >= 0) col.splice(i, 1); } colV.length = 0; for (const c of viva.colliders) { const q = { x: c.x, z: c.z, r: c.r, alto: 1 }; colV.push(q); col.push(q); } }

return { nome: 'fora', aquecer: v => { forca = v; }, get juntinho() { return juntinho; }, grupo, chao, terra, bloqueado, col, baus, obst, bicas, sinais, regiao, abrir, fechar, ponte, atualizar, festa, visibilidade, folga, teto, get fartura() { return fart; }, get aperto() { return apt; }, laje, prumo, balde, lampP, lampadas, moinho, torre, tirolesa: tirolesa.c, janelaBento: (() => { const [x, z] = casaBento.px(1.19, 1.75), h = halo('#ffd890', 3.4, 0); h.position.set(x, casaBento.y + 1.6, z); h.userData.sempre = 1; coisas.add(h); return { x, z, h }; })(), trilhas, rio, fazBau, fazMudo, mudos, coisas, SPAWNS, corChao, LIM, get visiveis() { return visiveis; },
  placas, mural, papel, cantos, fazCanto, reformar: l => reformar(l), aconchego, viva,
  distRio: (x, z) => amostra(DR, x, z), distTrilha: (x, z) => amostra(DT, x, z), ruimEm,
  pontos: { praca: [-50, -12], inicio: [-47.6, -6.6], corujisco: [-6, 13], gruta: [-1, -44.4], saidaGruta: [-1, -41.5], fundos: [11, -11.2], saidaFundos: [11, -8.6], ponte: [22, 5], vesper: [62, 32.4], lampiao: [-45.8, -9.4], ilha: [ILHA.x, ILHA.z], tirolesa: [66.8, 32.6], laje: [-21.8, 41.8], prumo: [16, -2.8] },
  npcs: { cidalia: [-53.6, -14.6, 1], nonato: padaria.px(-1.95, 3.05).concat(padaria.ry + .35), quiteria: [-38.6, -13.3, -1], bento: [-55.4, -5.6, .8], anselmo: [15.8, 8.6, -.6], gaspar: [51.5, -7, 0], vesper: [62, 32.4, PI] },
  luzes: { l1: [-61.6, -23.6], l2: [padaria.px(-1, 2.6)[0], padaria.px(-1, 2.6)[1]], l3: [-56, -41.2], l4: [-15.5, -7.5], l5: [-8.6, 15.4], l6: [-10, -20], l7: [ILHA.x, ILHA.z - .4], l10: [65, -.6], l11: [59.6, -14.8], l12: [56.7, 40.6] },
  casas: [[-58, -21, '#e0608a'], [-43.5, -21.5, '#ef8a2e'], [-62.5, -9.5, '#4a90d6'], [-41, -1.5, '#e0b040'], [-61, 4.5, '#8a62c8'], [-70, 14, '#4fa06a'], [-57, 28.5, '#58b8c8']], vistas: { casaRute: [-66.2, 13], mirante: [-72, -22], arvoreRaio: [-4, 36.2], remendos: [64, 1.8], janela: [56, 40] }, padariaTopo: [padaria.px(.9, -.45)[0], terra(-43.5, -21.5) + 5.4, padaria.px(.9, -.45)[1]] };
}
return { criar, pessoa: (T_, id) => { T = T_; if (!U.rim.value) U.rim.value = new T.Color(.3, .24, .4); if (!G) formas(); const g = pessoa(ELENCO[id]); g.userData.id = id; return g; }, Molde, halo, luzTex, nuvem, lin, mc, U, get G() { return G; }, ELENCO, matPintado };
})();

/* Faísca, Capítulo 1: Vila Viva (desenhos originais). Precisa de world.js (usa MUNDO.Molde, MUNDO.G e o mesmo material pintado).
   window.TOWN = {
     interior(THREE, id, tempo) -> cena local de 'padaria' | 'repouso' | 'oficina', x para a direita, z para a câmera, chão em y=0
     mural, moeda, canto, nivel, vila, fachada: coisas da rua      acessorio(THREE, parceiro, estagio, grupo): prende ao modelo
     deitar(grupo, t) e sentar(grupo, t, altura): poses por cima do anim      umaMalha(THREE, grupo): personagem inteiro em 1 draw call }
   A luz dos interiores é quase toda assada nos vértices; não há luz real dentro dos grupos (campo light traz a sugestão). */
window.TOWN = (() => {
'use strict';
const { sin, cos, abs, min, max, PI, hypot, atan2, floor, sqrt } = Math;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let T, M, G, lin, mc, semente = 7; const R = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
function prepara(T_) { T = T_; M = window.MUNDO; if (!M.G) M.pessoa(T, 'dalva'); G = M.G; lin = M.lin; mc = M.mc; }
const novo = () => new M.Molde().em(0, 0, 0);
const V = (x, y, z) => new T.Vector3(x, y, z);

// ================================================================ ferramentas de modelagem
// superfície pos(u,v)->[x,y,z] costurada no molde. o.brilho, o.vento: número ou f(u,v); o.dupla: visível dos dois lados; o.vira: inverte; o.chapado: uma cor por quadrado (listras nítidas)
function sup(m, nu, nv, pos, cor, o = {}) {
  const e = 1e-3, P = [], N = [], C = [], B = [], W = [], p = V(), a = V(), b = V(), nm = new T.Matrix3().getNormalMatrix(m.m), val = (q, u, v) => typeof q === 'function' ? q(u, v) : q || 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, q = pos(u, v), u1 = pos(min(1, u + e), v), u0 = pos(max(0, u - e), v), v1 = pos(u, min(1, v + e)), v0 = pos(u, max(0, v - e));
    a.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]); b.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]); a.cross(b); if (a.lengthSq() < 1e-16) a.set(0, 1, 0); if (o.vira) a.negate(); a.applyMatrix3(nm).normalize();
    p.set(q[0], q[1], q[2]).applyMatrix4(m.m); P.push([p.x, p.y, p.z]); N.push([a.x, a.y, a.z]); C.push(lin(cor(u, v))); B.push(val(o.brilho, u, v)); W.push(val(o.vento, u, v));
  }
  let CC = null; const TX = m.t && o.tex != null ? P.map((q, k) => { const i = k % (nu + 1), j = (k - i) / (nu + 1), c = pos(i / nu, j / nv), f = 1 / window.GRAFICO.METROS[o.tex]; return [(c[0] + c[2]) * f, c[1] * f, o.tex + 1]; }) : null; if (TX) m.alinha(); const poe = (k, s) => { if (TX) m.t.push(...TX[k]); m.p.push(...P[k]); m.n.push(N[k][0] * s, N[k][1] * s, N[k][2] * s); m.c.push(...(CC || C[k])); m.a.push(B[k], W[k]); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (o.chapado) CC = lin(cor((i + .5) / nu, (j + .5) / nv)); const k = j * (nu + 1) + i, q = [k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1], inv = [q[0], q[2], q[1], q[3], q[5], q[4]];
    for (const x of o.vira ? inv : q) poe(x, 1); if (o.dupla) for (const x of o.vira ? q : inv) poe(x, -1);
  }
  return m;
}
function tubo(pts, r0, r1 = r0, n = 8, lados = 6) {
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), g = new T.TubeGeometry(c, n, 1, lados), p = g.attributes.position, v = V(), q = V();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const r = mix(r0, r1, i / n); for (let j = 0; j <= lados; j++) { const k = i * (lados + 1) + j; v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q); p.setXYZ(k, v.x, v.y, v.z); } }
  return g;
}
// luz assada: multiplica a cor de cada vértice pela soma das luzes virtuais. Peça com brilho próprio fica de fora
function assar(m, amb, luzes, canto) {
  const A = lin(amb.cor).map(v => v * amb.f);
  for (let i = 0; i < m.p.length; i += 3) {
    if (m.a[i / 3 * 2] > .3) continue; const x = m.p[i], y = m.p[i + 1], z = m.p[i + 2]; let r = A[0], g = A[1], b = A[2];
    for (const l of luzes) { const X = l.x - x, Y = l.y - y, Z = l.z - z, d = hypot(X, Y, Z); if (d > l.alc) continue; const nl = (m.n[i] * X + m.n[i + 1] * Y + m.n[i + 2] * Z) / (d || 1), w = l.f * (1 - d / l.alc) ** 2 * (.3 + .7 * max(0, nl)), c = lin(l.cor); r += c[0] * w; g += c[1] * w; b += c[2] * w; }
    const k = canto ? canto(x, y, z) : 1; m.c[i] *= r * k; m.c[i + 1] *= g * k; m.c[i + 2] *= b * k;
  }
  return m;
}
const tabua = (m, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, o) => m.add(G.caixaR, c, x, y, z, w, h, d, rx, ry, rz, o);
const esc = (c, k = .35) => mc(c, '#1a1030', k), cla = (c, k = .2) => mc(c, '#fff0d6', k);

// ================================================================ a caixa da sala: chão, parede do fundo com empena, laterais, forro e vigas
const LARG = 7.2, FUNDO = -3, FRENTE = 3.3, BEIRA = 2.95, CUME = 5.3, teto = x => CUME - abs(x) / (LARG / 2) * (CUME - BEIRA);
const cantoEscuro = (x, y, z) => { const a = LARG / 2 - abs(x), b = z - FUNDO, q = (d, f) => mix(f, 1, ss(-.05, .75, d)); return (y < .02 ? q(min(a, b), .5) : b < .05 ? q(min(a, y), .55) * q(teto(x) - y, .5) : a < .05 ? q(min(b, y), .55) * q(BEIRA - y, .6) : 1) * (z > 1.9 ? mix(1, .45, ss(1.9, 2.9, z)) : 1); };
// furos: janelas na parede do fundo [x0,x1,y0,y1]; a vista aparece atrás. o.parede(x,y,lado) e o.piso(m)
function sala(m, o) {
  o.piso(m); const mp = o.matPar == null ? 1 : o.matPar; // reboco, ou tábua pintada na oficina
  const nx = 24, ny = 14, H = o.furos || [], fx = u => (u - .5) * LARG;
  for (let i = 0; i < nx; i++) { // fundo em colunas, com vãos de janela
    const x0 = fx(i / nx), x1 = fx((i + 1) / nx), f = H.find(q => (x0 + x1) / 2 > q[0] && (x0 + x1) / 2 < q[1]), faixas = f ? [[0, f[2]], [f[3], 1e9]] : [[0, 1e9]];
    for (const [a, b] of faixas) sup(m, 1, f ? 5 : ny, (u, v) => { const x = mix(x0, x1, u), t = min(b, teto(x)); return [x, mix(a, t, v), FUNDO]; }, (u, v) => { const x = mix(x0, x1, u); return o.parede(x, mix(a, min(b, teto(x)), v), 0); }, { tex: mp });
  }
  for (const s of [-1, 1]) {
    sup(m, 14, 8, (u, v) => [s * LARG / 2, v * BEIRA, mix(FUNDO, FRENTE, u)], (u, v) => o.parede(mix(FUNDO, FRENTE, u), v * BEIRA, s), { vira: s < 0, tex: mp });
    sup(m, 8, 8, (u, v) => { const x = s * mix(0, LARG / 2, u); return [x, teto(x), mix(FUNDO, FRENTE - .6, v)]; }, (u, v) => mc(o.forro, '#120a22', .25 + (floor(v * 8) % 2) * .06), { vira: s < 0 });
  }
  // rodapé, barrado, pilares e vigas
  tabua(m, o.madeira2, 0, .09, FUNDO + .05, LARG, .2, .1); for (const s of [-1, 1]) tabua(m, o.madeira2, s * (LARG / 2 - .05), .09, 0, .1, .2, FRENTE - FUNDO);
  for (const x of o.pilares || [-3.5, -1.95, 1.95, 3.5]) tabua(m, { de: esc(o.madeira, .3), ate: o.madeira }, x, teto(x) / 2, FUNDO + .07, .2, teto(x), .18);
  { const z = -1.55; tabua(m, o.madeira, 0, 3.5, z, LARG, .17, .17); tabua(m, o.madeira, 0, 4.4, z, .13, 1.75, .13); for (const s of [-1, 1]) { tabua(m, o.madeira, s * .6, 4.05, z, .09, 1.45, .09, 0, 0, s * -.85); tabua(m, esc(o.madeira, .2), s * LARG / 4, (CUME + BEIRA) / 2 - .1, z, .15, 4.3, .15, 0, 0, s * (PI / 2 - atan2(CUME - BEIRA, LARG / 2))); } }
  tabua(m, esc(o.madeira, .2), 0, CUME - .1, 0, .2, .22, FRENTE - FUNDO);
}
// janela com caixilho e peitoril, na parede do fundo (lado 0) ou da direita (lado 1)
function caixilho(m, cor, x, y, z, w, h, lado, nx = 2, ny = 2) {
  const e = lado ? -PI / 2 : 0, q = new T.Matrix4().copy(m.m); m.m.multiply(new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(e)));
  for (const s of [-1, 1]) { tabua(m, cor, s * (w / 2 + .05), 0, .05, .14, h + .24, .18); tabua(m, cor, 0, s * (h / 2 + .05), .05, w + .24, .14, .18); }
  for (let i = 1; i < nx; i++) tabua(m, cor, (i / nx - .5) * w, 0, .02, .05, h, .06); for (let i = 1; i < ny; i++) tabua(m, cor, 0, (i / ny - .5) * h, .02, w, .05, .06);
  tabua(m, cla(cor, .15), 0, -h / 2 - .12, .14, w + .36, .08, .36); m.m.copy(q);
}

// ================================================================ vista da janela: fim de tarde sobre o rio (ou noite estrelada, com hora(1))
function vista(quadros, tempo, noite) { // quadros: [centro, largura, altura, lado, [u0,u1,v0,v1] pedaço da paisagem]
  const p = [], uv = [], ix = []; for (const [c, w, h, lado, q] of quadros) { const k = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(c[0] + (lado ? 0 : a * w / 2), c[1] + b * h / 2, c[2] + (lado ? a * w / 2 : 0)); uv.push(a < 0 ? q[0] : q[1], b < 0 ? q[2] : q[3]); } if (lado) ix.push(k, k + 2, k + 1, k, k + 3, k + 2); else ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: tempo, n: noite }, side: T.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,n;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
    void main(){float x=u.x,y=u.y;vec3 c=mix(mix(vec3(1.,.72,.36),vec3(.93,.42,.44),smoothstep(.42,.75,y)),vec3(.42,.26,.6),smoothstep(.7,1.05,y));vec3 cn=mix(vec3(.16,.22,.5),vec3(.04,.05,.18),smoothstep(.4,1.,y));
    vec2 s=vec2(x-1.05,y-.6);float d=length(s);c+=vec3(1.,.62,.25)*exp(-d*3.2)*.7;c=mix(c,vec3(1.,.95,.78),smoothstep(.088,.08,d));
    vec2 g=floor(u*vec2(26.,30.));cn+=step(.93,h(g))*smoothstep(.3,.05,length(fract(u*vec2(26.,30.))-.5))*(.6+.4*sin(t*2.+h(g)*30.));cn=mix(cn,vec3(.93,.95,1.),smoothstep(.062,.055,length(u-vec2(1.3,.8))));
    float fa=smoothstep(.5,.95,sin(x*5.+y*22.+sin(x*3.+t*.05)*2.)*.5+.5)*smoothstep(.55,.66,y);c=mix(c,vec3(1.,.8,.66),fa*.45);c=mix(c,cn,n);
    float m1=.47+.06*sin(x*3.1+1.)+.03*sin(x*7.7);c=mix(c,mix(vec3(.55,.3,.5),vec3(.09,.1,.28),n),smoothstep(.004,.0,y-m1));
    float m2=.415+.035*sin(x*4.7+2.6)+.012*sin(x*17.);c=mix(c,mix(vec3(.2,.36,.36),vec3(.04,.09,.18),n),smoothstep(.004,.0,y-m2));
    float r=smoothstep(.0,-.004,y-.37);float ond=sin(y*150.+t*1.4+sin(x*16.+t)*1.2)*.5+.5;vec3 w=mix(mix(vec3(.98,.6,.4),vec3(.2,.34,.52),smoothstep(.37,.05,y)),vec3(.05,.12,.3),n);w+=mix(vec3(1.,.8,.5),vec3(.4,1.,.9),n)*smoothstep(.72,1.,ond)*(.18+.7*exp(-abs(x-1.05)*5.)*(1.-n*.6));
    c=mix(c,w,r);float b=.12+.05*sin(x*6.)+.07*pow(abs(sin(x*46.+sin(x*13.)*2.+sin(t*.9+x*4.)*.35)),6.);c=mix(c,mix(vec3(.1,.27,.2),vec3(.02,.06,.1),n),smoothstep(.006,.0,y-b));gl_FragColor=vec4(c*mix(1.12,.9,n),1.);}` }));
}
// fachos que entram pela janela da direita e as manchas de sol no chão: uma malha aditiva
const SOL = [-.66, -.66, -.36];
function fachos(L, tempo, noite, cor = [1, .66, .3]) { // L: {c:[x,y,z], w, h, op, nx, ny, plano?:altura da mancha}
  const p = [], q = [], ix = []; const poe = (P, Q) => { const k = p.length / 3; P.forEach((v, i) => { p.push(...v); q.push(...Q[i]); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const l of L) {
    const at = (a, b, k) => [l.c[0] + (l.teto ? a * l.w : 0) + SOL[0] * k, l.c[1] + (l.teto ? 0 : b * l.h) + SOL[1] * k, l.c[2] + (l.teto ? b * l.h : a * l.w) + SOL[2] * k], chao = (a, b) => (at(a, b, 0)[1] - (l.y || .03)) / -SOL[1];
    for (let i = 0; i < 5; i++) { const b = i / 4 - .5; poe([at(-.5, b, 0), at(.5, b, 0), at(.5, b, chao(.5, b)), at(-.5, b, chao(-.5, b))], [[0, 0, l.op, 0], [1, 0, l.op, 0], [1, 1, l.op, 0], [0, 1, l.op, 0]]); }
    for (let i = 0; i < 4; i++) { const a = i / 3 - .5; poe([at(a, -.5, 0), at(a, .5, 0), at(a, .5, chao(a, .5)), at(a, -.5, chao(a, -.5))], [[0, 0, l.op, 0], [1, 0, l.op, 0], [1, 1, l.op, 0], [0, 1, l.op, 0]]); }
    poe([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([a, b]) => at(a, b, chao(a, b))), [[0, 0], [1, 0], [1, 1], [0, 1]].map(v => [...v, (l.chao || 1) * .75, (l.nx || 2) * 10 + (l.ny || 2)]));
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 4)); g.setIndex(ix);
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: tempo, n: noite, cor: { value: new T.Vector3(...cor) } }, vertexShader: 'attribute vec4 q;varying vec4 u;varying vec3 w;void main(){u=q;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec4 u;varying vec3 w;uniform float t,n;uniform vec3 cor;void main(){float a;if(u.w>.5){float nx=floor(u.w*.1),ny=u.w-nx*10.;vec2 b=smoothstep(vec2(0.),vec2(.09),u.xy)*smoothstep(vec2(1.),vec2(.91),u.xy);vec2 f=abs(fract(u.xy*vec2(nx,ny)+.5)-.5);vec2 k=smoothstep(vec2(.02),vec2(.07),f);if(nx<1.5)k.x=1.;if(ny<1.5)k.y=1.;vec2 e=abs(u.xy-.5);a=b.x*b.y*mix(1.,k.x*k.y,.8)*u.z;}
    else{float s=sin(u.x*3.1416);a=s*s*pow(1.-u.y,.8)*smoothstep(0.,.08,u.y)*u.z*(.8+.2*sin(w.x*3.+w.y*4.-t*.35)*sin(w.z*5.+t*.22));}
    vec3 c=mix(cor,vec3(.3,.42,.9),n);gl_FragColor=vec4(c*a*mix(1.,.45,n),1.);}` })); o.renderOrder = 3; o.frustumCulled = false; return o;
}

// ================================================================ peças que se repetem
function pao(m, tipo, x, y, z, s = 1, ry = 0) { // cinco pães da casa e a baguete; medida: ~.3 de largura
  const q = m.m.clone(); m.m.multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), V(s, s, s))); const c = { de: '#a85a26', ate: '#f0b264' }, c2 = { de: '#8f4a22', ate: '#e09a4c' }, F = '#ffe6b8';
  if (tipo === 'broa') { m.add(G.esfM, c2, 0, .085, 0, .17, .11, .17); for (const a of [.8, -.8]) m.add(G.caixa, F, 0, .18, 0, .2, .02, .025, 0, a); }
  else if (tipo === 'rosca') { m.add(G.toro, c, 0, .06, 0, .13, .13, .28, PI / 2); }
  else if (tipo === 'tranca') { for (let i = 0; i < 5; i++) m.add(G.esfM, i % 2 ? c : c2, (i - 2) * .085, .075, (i % 2 - .5) * .05, .075, .075 - abs(i - 2) * .008, .1, 0, (i % 2 ? 1 : -1) * .6); }
  else if (tipo === 'susto') { m.add(G.esfM, c, 0, .09, 0, .2, .1, .13); for (let i = 0; i < 4; i++) m.add(G.cone5, F, (i - 1.5) * .09, .2, 0, .035, .1, .035, 0, i, (1.5 - i) * .25); }
  else if (tipo === 'ontem') { tabua(m, c2, 0, .08, 0, .36, .16, .2, 0, .1); tabua(m, F, .19, .08, .02, .012, .13, .17, 0, .1); }
  else { m.add(G.esfM, c, 0, .06, 0, .3, .065, .075); for (let i = 0; i < 4; i++) m.add(G.caixa, F, (i - 1.5) * .11, .118, 0, .015, .015, .09, 0, .7); }
  m.m.copy(q);
}
const PAES = ['tranca', 'susto', 'broa', 'ontem', 'rosca'];
function cesto(m, x, y, z, r, h, cor = '#b9854e') { m.add(G.torno([[.001, .02], [.8, 0], [.92, .5], [1, 1], [.9, 1], [.84, .55], [.7, .5]], 12), { de: esc(cor), ate: cor }, x, y, z, r, h, r); m.add(G.toro, cla(cor, .1), x, y + h, z, r * .95, r * .95, r * .35, PI / 2); }
function xicara(m, x, y, z, cor = '#ffd9b0', s = 1) { m.add(G.torno([[.001, .012], [.045, 0], [.06, .05], [.066, .1], [.058, .1], [.05, .085], [.001, .08]], 10), { de: cor, ate: cla(cor, .5) }, x, y, z, s); m.add(G.toro, cor, x + .075 * s, y + .055 * s, z, .026 * s, .032 * s, .03 * s); m.add(G.cil, '#7a3f2a', x, y + .088 * s, z, .052 * s, .004, .052 * s); }
function vaso(m, x, y, z, s, cor, folha = ['#1f6a4a', '#9ad86a'], tipo = 0) { m.add(G.torno([[.001, 0], [.13, 0], [.2, .16], [.17, .3], [.2, .34], [.17, .34], [.15, .3], [.001, .29]], 12), { de: esc(cor), ate: cor }, x, y, z, s); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .11 : 0; if (tipo) m.add(G.esfM, { de: folha[0], ate: folha[1] }, x + sin(a) * r * s * 1.4, y + (.52 + (i % 3) * .08) * s, z + cos(a) * r * s * 1.4, .05 * s, .24 * s, .1 * s, cos(a) * .5, a, -sin(a) * .5); else m.add(G.copaM, { de: folha[0], ate: folha[1] }, x + sin(a) * r * s, y + (.42 + (i % 3) * .07) * s, z + cos(a) * r * s, .12 * s, .13 * s, .12 * s); } }
// lampião baixo de papel e arame: gomos acesos
function lanterna(m, x, y, z, r, h, cor = '#ffb04a', o = {}) { const p = [[.001, 0], [.55, 0]]; for (let i = 1; i < 8; i++) p.push([sin(i / 8 * PI) * .5 + .5 + (i % 2) * .05, i / 8]); p.push([.55, 1], [.001, 1]); m.add(G.torno(p, 12), { de: mc(cor, '#ff6a2a', .45), ate: cla(cor, .35) }, x, y, z, r, h, r, 0, 0, 0, { brilho: o.brilho || 1.15 }); for (const k of [0, 1]) m.add(G.cil, o.aro || '#5a3a48', x, y + h * k, z, r * .56, .03, r * .56); if (o.fio) m.add(G.cil6, '#4a3040', x, y + h + o.fio / 2, z, .012, o.fio, .012); }
function almofadao(m, x, z, r, h, c1, c2, y = 0) { m.em(x, y, z, x * 3); m.add(G.torno([[.001, 0], [.8, 0], [.97, .22], [1, .5], [.95, .78], [.78, .96], [.45, .93], [.16, .82], [.001, .74]], 20), { de: esc(c1, .4), ate: c1 }, 0, 0, 0, r, h, r); m.add(G.toro, c2, 0, h * .5, 0, r * .985, r * .985, r * .13, PI / 2); m.add(G.esfM, c2, 0, h * .78, 0, .07, .045, .07); for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.add(G.esfM, mc(c1, '#2a1838', .16), sin(a) * r * .5, h * .915, cos(a) * r * .5, r * .035, .014, r * .3, .1, a); } m.em(0, 0, 0); }
function saco(m, x, y, z, s, cor = '#e9d6b4', marca = '#d9733a') { m.add(G.torno([[.001, 0], [.3, 0], [.38, .12], [.37, .42], [.27, .62], [.13, .7], [.2, .8], [.14, .82], [.001, .74]], 12), { de: esc(cor, .3), ate: cor }, x, y, z, s, s, s * .85); m.add(G.toro, marca, x, y + .7 * s, z, .13 * s, .11 * s, .14 * s, PI / 2); m.add(G.esfM, marca, x, y + .32 * s, z + .3 * s, .11 * s, .11 * s, .03 * s); }
// tapete redondo de anéis trançados
function tapete(m, x, z, rx, rz, cores) { const n = cores.length * 2; sup(m, 40, n, (u, v) => { const a = u * 2 * PI, k = v + (v > .99 ? .02 * sin(a * 20) : 0); return [x + sin(a) * rx * k, .015 + .012 * (1 - v) + (v > .99 ? -.01 : 0), z + cos(a) * rz * k]; }, (u, v) => mc(cores[min(cores.length - 1, floor(v * cores.length * .999))], '#2a1838', (floor(v * n * .999) % 2) * .12), { vira: true, chapado: 1 }); }

// monta as malhas comuns dos interiores e devolve o contrato
function fecha(id, o) {
  const grupo = new T.Group(), casca = o.casca.malha(false), movel = o.movel.malha(true); grupo.name = id; grupo.add(casca, movel, o.vista, o.fachos); if (o.fogo) grupo.add(o.fogo);
  const pontos = M.nuvem(o.brilhos); pontos.name = 'brilhos'; grupo.add(pontos);
  const bate = (x, z) => { if (z > 1.75 || z < o.zMin || abs(x) > 1.62 - max(0, z - .2) * .28) return true; for (const c of o.colliders) if (hypot(x - c.x, z - c.z) < c.r) return true; return false; };
  return { id, group: grupo, entry: { x: 0, z: 1.2, face: PI }, exit: { x: 0, z: 1.72 }, counter: o.counter, npc: o.npc, spots: o.spots, lugares: o.lugares || [], colliders: o.colliders, blocked: bate, ground: o.ground || (() => 0),
    light: Object.assign({ sunOffset: [26.4, 26.4, 14.4] }, o.light), lightNoite: Object.assign({ sunOffset: [26.4, 26.4, 14.4] }, o.light, { sun: '#9fb4ff', sunPower: .75, hemi: .62 }), fog: { color: o.bg, near: 14, far: 40, object: new T.Fog(new T.Color(o.bg), 14, 40) }, bg: o.bg, bgColor: new T.Color(o.bg),
    // cam: retrato (fov 60); paisagem (fov 46); loja: perto do dono, com a metade de baixo livre para o painel
    cam: { pos: [0, 4.15, 5.95], look: [0, .82, -1.7], fov: 60, paisagem: { pos: [0, 3.55, 5.15], look: [0, .92, -1.5], fov: 46 }, loja: { pos: [o.npc.x - .25, 2.35, 2.35], look: [o.npc.x - .12, .72, -1.6], fov: 60 }, lojaPaisagem: { pos: [o.npc.x + .3, 1.95, 2.0], look: [o.npc.x + .3, 1.15, -1.7], fov: 46 } },
    ...(o.extra || {}),
    hora(k) { o.noite.value = k; }, update(t) { if (o.dono) o.tempo.value = t; if (o.anima) o.anima(t); },
    dispose() { grupo.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material && q.material !== M.matPintado()) q.material.dispose(); }); } };
}

// ================================================================ PADARIA do Seu Nonato: tijolo, trigo e forno aceso
function padaria(tempo, dono) {
  semente = 11; const c = novo(), m = novo(), noite = { value: 0 }, MAD = '#8a5236', MAD2 = '#5f3430';
  sala(c, { madeira: MAD, madeira2: MAD2, forro: '#7a4a44', pilares: [-3.5, 3.5, 2.3],
    piso: m => { for (let i = 0; i < 18; i++) for (let j = 0; j < 15; j++) { const x = (i - 8.5) * .4, z = FUNDO + .2 + j * .4; m.add(G.lajota, (i + j) % 2 ? ['#d98a68', '#cf7d5c'][i % 2] : ['#f4dcc0', '#ead0b4'][j % 2], x, -.05, z, .383, .05, .383); } sup(m, 6, 6, (u, v) => [mix(-3.6, 3.6, u), -.012, mix(FRENTE, FUNDO, v)], () => '#8a5a50'); },
    parede: (x, y, l) => y < 1.02 ? mc('#8fcab8', '#5fa89c', (floor(y / .26) + floor(x * 2.2)) % 2 ? .45 : .1) : mc('#fff0d8', '#f0cfa8', .3 + .3 * sin(x * 2.3 + y * 3.1) * cos(y * 1.7 - x)) });
  tabua(c, MAD, 0, 1.04, FUNDO + .05, LARG, .1, .14); for (const s of [-1, 1]) tabua(c, MAD, s * 3.55, 1.04, 0, .14, .1, FRENTE - FUNDO);
  for (let i = 0; i < 26; i++) tabua(c, ['#b9583c', '#cf7550', '#a84c38'][i % 3], (R() - .5) * 6.8, 1.25 + R() * 2.2, FUNDO + .01, .3, .13, .03); // tijolos à mostra no reboco
  // FORNO: base de pedra, cúpula caiada, boca em arco, chaminé
  const fx = -1.22, fz = -2.35; m.em(fx, 0, fz);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) tabua(m, ['#a88a94', '#947a8c', '#bba0a4'][(i + j * 2) % 3], (i - 2) * .37 + (j % 2) * .08 - .04, .15 + j * .28, .42 + R() * .03, .36, .27, .36);
  for (const s of [-1, 1]) tabua(m, '#8d7486', s * .88, .42, -.15, .22, .84, 1.1); tabua(m, '#6d5468', 0, .45, .56, .74, .5, .12); tabua(m, '#2a1420', 0, .42, .6, .62, .4, .08);
  for (let i = 0; i < 6; i++) m.add(G.cil6, { de: '#6a4030', ate: '#a8704a' }, (i % 3 - 1) * .18 + (i > 2 ? .09 : 0) - .04, .31 + (i > 2 ? .16 : 0), .62, .08, .1, .08, PI / 2);
  tabua(m, '#c9b0a8', 0, .92, .12, 2.02, .13, 1.4);
  m.add(G.torno([[1, 0], [1.0, .3], [.92, .6], [.72, .88], [.42, 1.06], [.001, 1.12]], 20), { de: '#e8b48a', ate: '#fff0d8' }, 0, .96, -.02, .94, .98, .66);
  m.add(G.torno([[.42, 0], [.34, .3], [.27, 1], [.25, 2.6], [.33, 2.66], [.33, 2.8]], 10), { de: '#f0c8a0', ate: '#c98a68' }, 0, 1.86, -.2, 1, 1, .9);
  for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i / 8) * PI; m.add(G.caixaR, i % 2 ? '#c9684a' : '#e0885e', sin(a) * .47, 1.07 + cos(a) * .47, .64, .19, .24, .22, 0, 0, -a); }
  const arcoBoca = z => (u, v) => { const a = (u - .5) * PI; return [sin(a) * .42 * v, 1.05 + max(0, cos(a)) * .42 * v, z + .01 * v]; }; sup(m, 14, 3, arcoBoca(.65), (u, v) => mc('#8a3a2a', '#2a1220', v), { vira: true });
  for (const [x, s] of [[-.16, .75], [.15, .8]]) pao(m, 'broa', x, 1.05, .74, s); m.add(G.meia, '#b0705a', 0, 1.62, .6, .1, .07, .03); m.add(G.cil, '#d99a4a', .72, 1.35, .42, .09, .03, .09, PI / 2 - .2, .4); // termômetro de latão
  // pá do forno e lenha
  m.em(-2.22, 0, -2.45, 0, 1, -.1, .1).add(G.cil, '#a8704a', 0, .95, 0, .022, 1.9, .022); m.add(G.caixaR, '#d9a870', 0, 2.05, 0, .34, .5, .035);
  // PRATELEIRAS com os pães
  m.em(0, 0, 0); for (const [y, n] of [[1.34, 6], [1.92, 6], [2.5, 5]]) {
    tabua(m, { de: MAD2, ate: '#b0764a' }, 1.0, y, -2.76, 2.5, .07, .42); for (const x of [-.1, 1.0, 2.1]) tabua(m, MAD2, x, y - .13, -2.84, .06, .2, .24);
    for (let i = 0; i < n; i++) { const x = -.02 + i * (2.04 / (n - 1)), t = y < 1.4 ? PAES[(i + 3) % 5] : y < 2 ? PAES[i % 5] : 0; if (t) { pao(m, t, x, y + .035, -2.74, 1.02, (R() - .5) * .5); if (t === 'broa' || t === 'rosca') pao(m, t, x + .03, y + .035 + (t === 'broa' ? .15 : .08), -2.76, .8, 1); } else pao(m, 'baguete', x, y + .04 + (i % 2) * .03, -2.72, .85, PI / 2 - .4 + R() * .3); }
  }
  for (const x of [-.1, 2.1]) tabua(m, MAD2, x, 1.95, -2.9, .08, 1.5, .1);
  // roscas penduradas e trigo na viga; tachos de cobre
  for (const [x, n] of [[-.62, 3], [.62, 4], [1.3, 3]]) { m.add(G.cil6, '#d9b48f', x, 3.32 - n * .14, -1.45, .01, n * .28, .01); for (let i = 0; i < n; i++) m.add(G.toro, { de: '#a85a26', ate: '#f0b264' }, x, 3.12 - i * .27, -1.45, .115, .115, .24, 0, i * .7); }
  for (const x of [-1.5, 0, 1.75]) { for (let i = 0; i < 7; i++) m.add(G.oct, { de: '#ffe39a', ate: '#d9983a' }, x + (i - 3) * .045, 2.93 - abs(i - 3) * -.015, -1.42 + (i % 2) * .04, .028, .17, .028, 0, 0, (i - 3) * .13); m.add(G.toro, '#d8486a', x, 3.1, -1.42, .06, .05, .06, PI / 2); m.add(G.cil6, '#c99a4a', x, 3.17, -1.42, .05, .22, .05); }
  // BALCÃO
  const bx = .38, bz = -.92, W = 2.3; m.em(bx, 0, bz); for (let i = 0; i < 9; i++) tabua(m, [{ de: '#a8603f', ate: '#e0a06a' }, { de: '#98553a', ate: '#d0905c' }][i % 2], (i - 4) * W / 9, .45, .2, W / 9 - .01, .82, .1); for (const s of [-1, 1]) tabua(m, { de: '#7f4238', ate: '#c56f46' }, s * (W / 2 - .03), .45, 0, .1, .82, .5); tabua(m, '#5f3430', 0, .06, .02, W + .06, .12, .56);
  tabua(m, { de: '#c08a55', ate: '#f0cc92' }, 0, .92, .02, W + .24, .1, .74); // tampo
  for (let i = 0; i < 5; i++) { m.add(G.meia, i % 2 ? '#fff0d0' : '#ffb84a', (i - 2) * .46, .8, .262, .2, .24, .02, PI); } // barrado de meias-luas de pano
  sup(m, 12, 2, (u, v) => { const a = u * 2 * PI; return [-.1 + sin(a) * .46 * v, .975, .02 + cos(a) * .24 * v]; }, () => '#fff8ec', { vira: true }); m.add(G.esf, { de: '#e8c89a', ate: '#fff0d4' }, -.2, .98, .02, .17, .1, .14); m.add(G.cil, '#c98a50', .14, 1.01, .05, .045, .34, .045, 0, .5, PI / 2); for (const s of [-1, 1]) m.add(G.cil, '#8a4f34', .14 + s * .21 * cos(.5), 1.01, .05 - s * .21 * sin(.5), .02, .1, .02, 0, .5, PI / 2);
  cesto(m, .86, .97, .06, .23, .16); for (let i = 0; i < 5; i++) pao(m, i % 2 ? 'broa' : 'susto', .86 + sin(i * 1.3) * .11, 1.05 + (i > 2 ? .09 : 0), .06 + cos(i * 1.3) * .1, .62, i);
  xicara(m, -.62, .97, .16, '#7fc4b8', 1.15); tabua(m, '#a8704a', -.93, 1.0, .02, .34, .05, .3); pao(m, 'tranca', -.93, 1.02, .02, .8, .3);
  // cantos: sacos de farinha à esquerda, cesto alto de baguetes e massa descansando à direita (aparecem inteiros em paisagem)
  m.em(0, 0, 0); for (const [x, y, z, s] of [[-2.75, 0, -2.4, 1.15], [-3.2, 0, -1.9, 1.05], [-2.55, 0, -1.55, .95], [-2.9, .78, -2.2, .8]]) saco(m, x, y, z, s); m.add(G.torno([[.3, 0], [.38, .25], [.38, .55], [.3, .8], [.001, .8]], 12), { de: '#7a4b30', ate: '#b07a4a' }, -3.1, 0, -.6, 1.1); m.add(G.toro, '#5a4a50', -3.1, .6, -.6, .41, .41, .12, PI / 2); m.add(G.copaM, '#fff4e0', -3.1, .86, -.6, .3, .1, .3);
  cesto(m, 2.35, 0, -1.6, .3, .62, '#c08a4a'); for (let i = 0; i < 8; i++) m.add(G.esfM, { de: '#a85a26', ate: '#f0b264' }, 2.35 + sin(i * .8) * .16, .78 + (i % 3) * .06, -1.6 + cos(i * .8) * .16, .06, .42, .06, cos(i * .8) * .22, 0, -sin(i * .8) * .22);
  tabua(m, '#a8704a', 3.05, .78, -.4, .9, .1, 2.4); for (const z of [-1.45, .65]) for (const x of [2.7, 3.4]) tabua(m, MAD2, x, .38, z, .1, .76, .1); for (let i = 0; i < 3; i++) { m.add(G.torno([[.001, 0], [.2, 0], [.29, .17], [.25, .17], [.001, .1]], 12), '#c9805a', 3.02, .83, -1.15 + i * .72); m.add(G.meia, { de: '#e8c89a', ate: '#fff4e0' }, 3.02, .97, -1.15 + i * .72, .24, .16, .24); }
  caixilho(m, MAD, 3.58, 2.0, -.1, 1.5, 1.25, 1, 3, 2); caixilho(m, MAD, .55, 3.55, -2.98, .8, .8, 0);
  // capacho
  tabua(m, '#d9983a', 0, .02, 1.75, 1.15, .035, .5); tabua(m, '#a8522e', 0, .03, 1.75, .95, .035, .32);
  const L = [{ x: fx, y: 1.25, z: -1.45, cor: '#ff9a54', f: 2.0, alc: 3.4 }, { x: 1.2, y: 2.9, z: -1.6, cor: '#ffd8a0', f: .95, alc: 3.2 }, { x: 1.0, y: .6, z: .1, cor: '#ffc890', f: .6, alc: 3 }, { x: 3.3, y: 2, z: -.1, cor: '#ffb870', f: 1.2, alc: 3.4 }, { x: -2.6, y: 2.2, z: -.6, cor: '#ff9a60', f: .7, alc: 3 }], A = { cor: '#fff0ea', f: .72 }; assar(c, A, L, cantoEscuro); assar(m, { cor: '#fff4ee', f: .8 }, L);
  // fogo: línguas que balançam
  const f = novo(), ve = novo(); f.em(0, -1.03, -.7); sup(f, 14, 5, arcoBoca(.662), (u, v) => mc('#ffd070', '#c8361a', v), { brilho: (u, v) => mix(2.4, 1.1, v), vira: true }); f.em(0, 0, 0); for (const [x, h] of [[-.27, .12], [0, .17], [.27, .1]]) { ve.add(G.cil, '#fff0d6', x, h / 2, .08, .035, h, .035).add(G.oct, { de: '#ff8a2a', ate: '#fff4b0' }, x, h + .07, .08, .022, .055, .022, 0, 0, 0, { brilho: 2.4 }); } for (let i = 0; i < 6; i++) f.add(G.cone5, { de: '#ff7a1a', ate: '#fff0a0' }, (i - 2.5) * .11, .14 - abs(i - 2.5) * .02, (i % 2) * .05, .07, .3 - abs(i - 2.5) * .05, .05, 0, i, 0, { brilho: 2 }); const fogo = new T.Group(), linguas = f.malha(false), velas = ve.malha(false); velas.visible = false; fogo.add(linguas, velas); fogo.position.set(fx, 1.03, fz + .7);
  const B = [{ x: fx, y: 1.25, z: -1.5, cor: '#ff8a30', tam: 2.6, op: .5 }, { x: fx, y: .3, z: -1.2, cor: '#ff7a30', tam: 1.8, op: .22 }, { x: .55, y: 3.55, z: -2.8, cor: '#ffb060', tam: 1.6, op: .3 }];
  for (let i = 0; i < 70; i++) { const k = R(), z = -.1 + (R() - .5) * 1.4; B.push({ x: 3.3 - k * 3.4 + (R() - .5) * .5, y: 2.3 - k * 1.7 + (R() - .5) * .9, z: z - k * 1.2, cor: '#ffe2b8', tam: .05 + R() * .05, op: .8, tipo: 2, fase: R() * 40 }); }
  for (let i = 0; i < 16; i++) B.push({ x: bx + (R() - .5) * 1.4, y: 1.3 + R() * .4, z: bz + (R() - .5) * .5, cor: '#fff0dc', tam: .045, op: .8, tipo: 2, fase: R() * 40 });
  return fecha('padaria', { casca: c, movel: m, noite, tempo, dono, fogo, brilhos: B, zMin: -.2, bg: '#2a1424',
    vista: vista([[[3.585, 2.0, -.1], 1.5, 1.25, 1, [.7, 1.4, .3, .95]], [[.55, 3.55, -2.99], .8, .8, 0, [.8, 1.2, .5, .92]]], tempo, noite), fachos: fachos([{ c: [3.5, 2.0, -.1], w: 1.5, h: 1.25, op: .13, nx: 3, ny: 2, chao: .75 }], tempo, noite),
    anima: t => { const q = sin(t * 11) * sin(t * 6.3) + .5 * sin(t * 17); linguas.scale.set(1, 1 + .035 * q, 1); velas.scale.y = 1 + .04 * q; },
    // forno(false): apagado, só com velas na boca (a história acende o forno na flag vesper)
    extra: { forno(v) { linguas.visible = !!v; velas.visible = !v; } },
    npc: { x: .4, z: -1.62, face: -.06 }, counter: { x: -.32, z: -.12, face: 2.75 }, spots: [{ x: -.98, z: .3, face: 2.35 }, { x: 1.0, z: .02, face: -2.3 }, { x: .82, z: .98, face: -2.7 }],
    colliders: [{ x: -.6, z: -.92, r: .62 }, { x: .1, z: -.92, r: .62 }, { x: .8, z: -.92, r: .62 }, { x: 1.4, z: -.92, r: .62 }, { x: -1.3, z: -1.6, r: .9 }],
    light: { hemiSky: '#ffe8dc', hemiGround: '#a8786a', hemi: .72, sun: '#ffd6a8', sunPower: 1.45, ponto: { x: fx + .15, y: 1.5, z: -1.35, color: '#ff9a50', power: 1.3, dist: 5 } } });
}

// ================================================================ CASA DE REPOUSO da Dona Cidália: janela larga para o rio, almofadas e lampiões baixos
function repouso(tempo, dono) {
  semente = 23; const c = novo(), m = novo(), noite = { value: 0 }, MAD = '#a3694c', MAD2 = '#6b4150', J = [-1.8, .3, 1.0, 2.7];
  sala(c, { madeira: MAD, madeira2: MAD2, forro: '#5f5078', pilares: [-3.5, 3.5], furos: [J],
    piso: m => { for (let i = 0; i < 24; i++) for (let j = 0; j < 5; j++) { const w = 7.2 / 24, d = 1.5; m.add(G.caixa, ['#c98f66', '#b97d5a', '#d59c70', '#bf8660'][(i * 5 + j * 3) % 4], (i - 11.5) * w, -.04, FUNDO + .5 + j * d - (i * 7 % 3) * .4, w - .014, .08, d - .014); } sup(m, 4, 4, (u, v) => [mix(-3.6, 3.6, u), -.06, mix(FRENTE, FUNDO, v)], () => '#5a3340'); },
    parede: (x, y) => y < .95 ? mc('#7fb0a8', '#5a8f94', .3 + .25 * sin(x * 9)) : mc(mc('#e6d3e8', '#c9a8d8', ss(1, 4.5, y)), '#ffd8c0', .25 + .2 * sin(x * 1.7 + 1) * cos(y * 2)) });
  tabua(c, MAD, 0, .97, FUNDO + .05, LARG, .08, .13); for (const s of [-1, 1]) tabua(c, MAD, s * 3.55, .97, 0, .13, .08, FRENTE - FUNDO);
  caixilho(m, '#8a5470', (J[0] + J[1]) / 2, (J[2] + J[3]) / 2, FUNDO + .02, J[1] - J[0], J[3] - J[2], 0, 3, 2);
  // banco da janela com colchonete e rolos
  const jx = (J[0] + J[1]) / 2; tabua(m, { de: MAD2, ate: MAD }, jx, .24, -2.62, 2.3, .48, .62); tabua(m, { de: '#c4506a', ate: '#f08a88' }, jx, .55, -2.62, 2.22, .17, .6); for (const s of [-1, 1]) m.add(G.almofada, s > 0 ? '#ffc65a' : '#5fb0b8', jx + s * .82, .78, -2.72, .46, .42, .2, -.25, -s * .35); m.add(G.almofada, '#fff0dc', jx - .38, .74, -2.76, .36, .34, .16, -.3, .1);
  // cortinas de pano leve, presas de lado
  for (const s of [-1, 1]) sup(m, 12, 9, (u, v) => { const k = 1 - v, w = mix(.62, .26, ss(0, .62, k) * (1 - ss(.7, 1, k) * .4)), x = jx + s * (1.24 - u * w); return [x, 3.0 - k * 2.5, -2.86 + .055 * sin(u * 20 + k * 2) + .02]; }, (u, v) => mc('#ffe9dc', '#f2a89a', .25 + .45 * (1 - v) + .15 * sin(u * 20)), { dupla: 1, brilho: .16 }); tabua(m, MAD2, jx, 3.02, -2.84, 2.9, .06, .06); for (const s of [-1, 1]) { m.add(G.esfM, '#ffc65a', jx + s * 1.47, 3.02, -2.84, .07); m.add(G.toro, '#ffc65a', jx + s * 1.1, 1.52, -2.83, .12, .06, .12, PI / 2); }
  // parede da direita: prateleira de potes, ervas secas, tear redondo
  for (const [y, n] of [[1.55, 5], [2.12, 4]]) { tabua(m, MAD, 1.32, y, -2.82, 1.7, .06, .3); for (let i = 0; i < n; i++) { const x = .62 + i * (1.4 / (n - 1)), k = (i + (y > 2 ? 2 : 0)) % 4; if (k === 3) vaso(m, x, y + .03, -2.8, .62, '#d98a6a', ['#2f7f6a', '#b0e08a'], 1); else { m.add(G.torno([[.001, 0], [.085, 0], [.1, .05], [.1, .17], [.07, .21], [.07, .24], [.001, .24]], 10), { de: ['#c86a5a', '#4a90a0', '#c99a3a'][k], ate: ['#ffb8a0', '#a8e0e0', '#ffe08a'][k] }, x, y + .03, -2.8, 1.1); m.add(G.cil, '#8a5a3c', x, y + .31, -2.8, .06, .05, .06); } } }
  for (let i = 0; i < 4; i++) { const x = .72 + i * .4; m.add(G.cil6, '#d9c0a0', x, 1.36, -2.72, .008, .16, .008); for (let j = 0; j < 5; j++) m.add(G.oct, { de: ['#8a6ac0', '#6aa86a', '#d87a8a', '#8a6ac0'][i], ate: cla(['#c0a0f0', '#a8d890', '#ffb0b0', '#c0a0f0'][i], .1) }, x + (j - 2) * .025, 1.2 + (j % 2) * .02, -2.72, .026, .12, .026, 0, 0, (j - 2) * .16 + PI); }
  // no alto, sozinha, a xícara de visita (some com visita(true), quando ela desce para a mesa); cabide com casaco; vela na janela
  tabua(m, MAD, 1.32, 2.62, -2.82, .8, .06, .28); sup(m, 6, 2, (u, v) => [mix(1.12, 1.52, u), v < .6 ? 2.655 : mix(2.655, 2.52, (v - .6) / .4), mix(-2.9, -2.67, min(1, v / .6))], u => floor(u * 6.001) % 2 ? lin('#fff6e6') : lin('#ffd0d0'), { vira: true, chapado: 1 });
  m.add(G.cil6, MAD2, 2.05, .9, -2.55, .035, 1.8, .035); m.add(G.cil6, MAD2, 2.05, .03, -2.55, .24, .06, .24); for (let i = 0; i < 4; i++) m.add(G.cil6, MAD2, 2.05 + sin(i * 1.57 + .7) * .08, 1.78, -2.55 + cos(i * 1.57 + .7) * .08, .018, .2, .018, cos(i * 1.57 + .7) * .8, 0, -sin(i * 1.57 + .7) * .8); m.add(G.torno([[.001, .02], [.17, 0], [.2, .1], [.13, .62], [.05, .72], [.001, .72]], 10), { de: '#3f6f8a', ate: '#7fb8c8' }, 2.05, .98, -2.42, 1, 1, .6); m.add(G.torno([[.21, 0], [.12, .04], [.1, .15], [.001, .17]], 12), '#e8b45a', 2.07, 1.82, -2.52, 1, 1, 1, 0, 0, .15);
  m.add(G.cil, '#fff0d6', jx + .95, .7, -2.44, .035, .14, .035); m.add(G.oct, { de: '#ff8a2a', ate: '#fff4b0' }, jx + .95, .83, -2.44, .022, .05, .022, 0, 0, 0, { brilho: 2.2 });
  // MESA DE CHÁ da Cidália
  const bx = 1.0, bz = -1.08; m.em(bx, 0, bz); tabua(m, { de: MAD2, ate: '#c98a62' }, 0, .4, 0, 1.24, .74, .4); for (let i = 0; i < 3; i++) { tabua(m, '#8a5470', (i - 1) * .39, .42, .21, .34, .5, .04); m.add(G.esfM, '#ffc65a', (i - 1) * .39 + .1, .42, .24, .028); } tabua(m, { de: '#b07850', ate: '#eebc8a' }, 0, .82, 0, 1.46, .09, .62); sup(m, 6, 3, (u, v) => [mix(-.24, .24, u), v < .67 ? .872 : mix(.872, .56, (v - .67) * 3), mix(-.28, .325, min(1, v * 1.5))], (u, v) => (floor(u * 6) % 2 ? mc('#5fb0b8', '#2f7f8c', .2) : lin('#fff0dc')), { vira: true, chapado: 1 });
  m.add(G.torno([[.001, 0], [.15, 0], [.19, .08], [.17, .19], [.09, .25], [.001, .26]], 14), { de: '#c0603a', ate: '#ffa868' }, 0, .875, -.02); m.add(G.esfM, '#ffd98a', 0, 1.15, -.02, .03); m.add(tubo([[.15, .97, -.02], [.24, 1.0, 0], [.29, 1.1, .02]], .035, .018, 5, 6), '#e0885a'); m.add(tubo([[-.12, 1.08, -.02], [-.08, 1.26, -.02], [.08, 1.26, -.02], [.12, 1.08, -.02]], .016, .016, 8, 5), '#6b4150'); xicara(m, .45, .87, .1, '#ff9a8a', 1.15); xicara(m, .6, .87, -.12, '#ffd06a', 1.15); xicara(m, -.5, .87, .16, '#7fc4d8', 1.15);
  cesto(m, -.52, .87, -.1, .13, .1); for (let i = 0; i < 5; i++) m.add(G.esfM, { de: '#a85a26', ate: '#f0c274' }, -.52 + sin(i * 1.3) * .06, .97, -.1 + cos(i * 1.3) * .06, .055, .04, .055);
  // tapete, almofadões dos parceiros
  m.em(0, 0, 0); tapete(m, 0, .62, 1.95, 1.3, ['#ffd9a0', '#e07a6a', '#fff0dc', '#4f97a0', '#ffd9a0', '#8a5aa0', '#e07a6a']);
  const CAMA = [{ x: -.98, z: -.62, r: .66, h: .24, a: '#e8745e', b: '#ffd98a' }, { x: -.92, z: .98, r: .66, h: .24, a: '#3f97a6', b: '#ffe9c8' }, { x: 1.02, z: .62, r: .66, h: .24, a: '#f0b04a', b: '#c4506a' }]; for (const q of CAMA) almofadao(m, q.x, q.z, q.r, q.h, q.a, q.b, .02);
  // lampiões baixos: três no chão, três pendurados na altura do ombro
  const B = [], lam = (x, y, z, r, h, o) => { lanterna(m, x, y, z, r, h, '#ffb24e', o); B.push({ x, y: y + h / 2, z: z + .12, cor: '#ff9a40', tam: r * 7.5, op: .34 }); };
  lam(-1.78, .03, -.02, .15, .3); lam(.02, .03, -1.5, .14, .27); lam(1.72, .03, -.3, .13, .26); lam(-1.55, 2.12, -1.5, .17, .3, { fio: .95 }); lam(.42, 2.42, -1.5, .15, .27, { fio: .68 }); lam(1.78, 1.95, -1.5, .16, .28, { fio: 1.15 });
  // cantos: samambaia, pilha de mantas, cama com colcha de retalhos
  vaso(m, -2.65, 0, -2.45, 1.7, '#4f8f9a', ['#1f6a4a', '#9ad86a'], 1); for (let i = 0; i < 5; i++) tabua(m, ['#e07a6a', '#ffd98a', '#5fb0b8', '#c9a8e0', '#fff0dc'][i], -2.95, .14 + i * .2, -.9, .85 - i * .04, .19, .66, 0, (i % 2 - .5) * .1); tabua(m, MAD2, -2.95, .02, -.9, 1, .06, .8); vaso(m, -3.0, 0, .5, 1.2, '#d98a6a');
  tabua(m, { de: MAD2, ate: MAD }, 2.85, .2, -1.4, 1.2, .3, 2.3); tabua(m, '#fff0dc', 2.85, .4, -1.4, 1.12, .2, 2.2); tabua(m, { de: MAD2, ate: MAD }, 2.85, .62, -2.55, 1.24, .95, .1); m.add(G.almofada, '#ffffff', 2.85, .58, -2.2, .8, .2, .42, .2); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) tabua(m, ['#e07a6a', '#ffd98a', '#4f97a0', '#c9a8e0', '#fff0dc', '#8a5aa0'][(i * 2 + j * 3) % 6], 2.85 + (i - 1.5) * .3, .5, -1.6 + j * .32, .295, .07, .315);
  caixilho(m, '#8a5470', 3.58, 2.0, .1, 1.3, 1.2, 1, 2, 2); tabua(m, '#ffd98a', 0, .02, 1.78, 1.05, .035, .42); tabua(m, '#4f97a0', 0, .03, 1.78, .85, .035, .26);
  const L = [{ x: jx, y: 1.9, z: -2.0, cor: '#ffb08a', f: 1.5, alc: 3.4 }, { x: -1.78, y: .3, z: .1, cor: '#ff9a40', f: 1.5, alc: 1.9 }, { x: .02, y: .3, z: -1.3, cor: '#ff9a40', f: 1.4, alc: 1.8 }, { x: 1.72, y: .3, z: -.1, cor: '#ff9a40', f: 1.4, alc: 1.8 }, { x: -1.55, y: 2.2, z: -1.4, cor: '#ffa850', f: 1.3, alc: 2.2 }, { x: 1.78, y: 2.05, z: -1.4, cor: '#ffa850', f: 1.5, alc: 2.4 }, { x: .42, y: 2.5, z: -1.4, cor: '#ffa850', f: 1.1, alc: 2 }, { x: 3.2, y: 2, z: .1, cor: '#ffb870', f: 1, alc: 3 }];
  assar(c, { cor: '#dcc8ff', f: .66 }, L, cantoEscuro); assar(m, { cor: '#e8d8ff', f: .74 }, L);
  for (let i = 0; i < 46; i++) { const k = R(); B.push({ x: 3.2 - k * 3 + (R() - .5) * .6, y: 2.2 - k * 1.5 + (R() - .5) * .9, z: .1 + (R() - .5) - k * 1.1, cor: '#ffdfb0', tam: .045 + R() * .05, op: .7, tipo: 2, fase: R() * 40 }); } B.push({ x: jx, y: 1.8, z: -2.7, cor: '#ff9a70', tam: 3, op: .16 });
  const xb = novo(); xicara(xb, 0, 0, 0, '#c45a8a', 1.5); xb.add(G.toro, '#ffc84a', 0, .148, 0, .095, .095, .05, PI / 2).add(G.cil, '#ffd98a', 0, -.004, 0, .15, .014, .15); const boa = xb.malha(false), alta = V(1.32, 2.675, -2.78); boa.position.copy(alta);
  return fecha('repouso', { casca: c, movel: m, fogo: boa, noite, tempo, dono, brilhos: B, extra: { visita(v) { if (v) boa.position.set(bx - .2, .885, bz + .2); else boa.position.copy(alta); } }, // xícara boa: false no alto, true na mesa
    zMin: -1.0, bg: '#1d1534',
    vista: vista([[[jx, (J[2] + J[3]) / 2, FUNDO - .02], J[1] - J[0], J[3] - J[2], 0, [.35, 1.4, .02, .92]], [[3.585, 2.0, .1], 1.3, 1.2, 1, [1.3, 2.0, .2, .9]]], tempo, noite), fachos: fachos([{ c: [3.5, 2.0, .1], w: 1.3, h: 1.2, op: .085, nx: 2, ny: 2, chao: .5 }], tempo, noite, [1, .6, .38]),
    npc: { x: 1.02, z: -1.78, face: -.15 }, counter: { x: .3, z: -.42, face: 2.65 }, spots: CAMA.map((q, i) => ({ x: q.x, z: q.z, y: q.h * .9 + .02, face: [.75, 1.15, -.7][i], cama: true })), lugares: [{ x: jx - .4, y: .63, z: -2.42, face: .1 }, { x: jx + .35, y: .63, z: -2.42, face: 0 }],
    ground: (x, z) => { for (const q of CAMA) { const d = hypot(x - q.x, z - q.z); if (d < q.r * .92) return q.h * .9 + .02; } return hypot(x / 1.95, (z - .62) / 1.3) < 1 ? .025 : 0; },
    colliders: [{ x: .5, z: -1.08, r: .45 }, { x: 1.05, z: -1.08, r: .5 }, { x: 1.6, z: -1.08, r: .45 }, { x: .02, z: -1.5, r: .3 }, ...CAMA.map(q => ({ x: q.x, z: q.z, r: q.r * .85 }))],
    light: { hemiSky: '#e6ccff', hemiGround: '#8f5f78', hemi: .74, sun: '#ffbe94', sunPower: 1.15, ponto: { x: .9, y: 1.7, z: -.6, color: '#ff9a48', power: 1.1, dist: 4.5 } } });
}

// ================================================================ OFICINA do Seu Anselmo: claraboia, ferramentas na parede e um barco pela metade
function oficina(tempo, dono) {
  semente = 37; const c = novo(), m = novo(), noite = { value: 0 }, MAD = '#96623f', MAD2 = '#4f3a48';
  sala(c, { madeira: MAD, madeira2: MAD2, forro: '#4a5568', pilares: [-3.5, 3.5, -2.0, 2.05],
    piso: m => { for (let i = 0; i < 21; i++) for (let j = 0; j < 4; j++) { const d = 7.2 / 3; m.add(G.caixa, ['#a07a62', '#8d6a5a', '#b08a6c', '#96725e'][(i * 3 + j * 5) % 4], (j - 1.5) * d + (i * 5 % 4) * .5 - .7, -.04, FUNDO + .15 + i * .3, d - .014, .08, .286); } sup(m, 4, 4, (u, v) => [mix(-3.6, 3.6, u), -.06, mix(FRENTE, FUNDO, v)], () => '#3f2c38'); },
    matPar: 5, parede: (x, y) => mc(mc('#4f8a92', '#3a6a80', ss(0, 3, y)), '#9ad0c0', (floor((x + 9) / .3) % 3) * .12) });
  for (let i = 0; i < 24; i++) tabua(c, '#2f5668', (i - 11.5) * .3, teto((i - 11.5) * .3) / 2, FUNDO + .005, .022, teto((i - 11.5) * .3), .02); // mata-juntas
  // PAINEL de ferramentas, cada uma com a silhueta pintada atrás
  const px = .82; m.em(px, 0, FUNDO); tabua(m, { de: '#c08a5a', ate: '#e8bc84' }, 0, 2.05, .07, 2.2, 1.55, .06); for (const s of [-1, 1]) { tabua(m, MAD2, 0, 2.05 + s * .8, .08, 2.34, .1, .1); tabua(m, MAD2, s * 1.13, 2.05, .08, .1, 1.6, .1); }
  const ACO = { de: '#7f8db0', ate: '#e2ecff' }, CAB = { de: '#8a4a30', ate: '#d98a50' }, som = '#8a5c44';
  const serrote = (x, y, r) => { m.add(G.caixa, som, x + .03, y - .02, .102, .64, .2, .008, 0, 0, r); m.add(G.caixa, ACO, x, y, .125, .52, .11, .014, 0, 0, r); m.add(G.toro, CAB, x + cos(r) * .33, y + sin(r) * .33, .13, .075, .09, .11, 0, 0, r); };
  serrote(-.68, 2.62, .06); serrote(-.7, 2.36, -.05);
  for (const [x, y, s] of [[-.12, 2.4, 1], [.13, 2.42, .82]]) { m.add(G.caixa, som, x + .02, y - .03, .102, .06, .5 * s, .008); m.add(G.cil, CAB, x, y - .04, .13, .022, .46 * s, .022); m.add(G.caixaR, ACO, x, y + .2 * s, .135, .22 * s, .09, .08); m.add(G.cone5, ACO, x - .15 * s, y + .2 * s, .135, .045, .1, .045, 0, 0, PI / 2); }
  for (let i = 0; i < 5; i++) { const x = .4 + i * .14, l = .16 + i * .035; m.add(G.caixa, som, x + .012, 2.5 - l / 2, .102, .05, l + .2, .008); m.add(G.cil, i % 2 ? '#d8486a' : CAB, x, 2.6, .13, .026, .15, .026); m.add(G.caixa, ACO, x, 2.52 - l / 2, .13, .034, l, .012); }
  for (const [x, r] of [[-.82, .15], [-.4, .21]]) { m.add(G.toro, som, x + .02, 1.8, .102, r, r, .02); m.add(G.toro, ['#c98a50', '#e0a86a'][x < -.6 ? 0 : 1], x, 1.82, .13, r, r, .16); } // rolos de corda e aro
  m.add(G.caixa, ACO, .12, 1.86, .125, .035, .4, .012); m.add(G.caixa, CAB, .27, 1.675, .125, .32, .045, .03); m.add(G.arco, ACO, .66, 1.78, .125, .13, .24, .13); m.add(G.cil, '#d8486a', .66, 2.03, .125, .03, .08, .03); // esquadro e compasso
  tabua(m, '#e8bc84', .98, 1.62, .16, .28, .04, .16); m.add(G.torno([[.05, 0], [.07, .1], [.06, .13]], 8), '#d8486a', .93, 1.64, .17); m.add(G.torno([[.05, 0], [.07, .1], [.06, .13]], 8), '#ffc65a', 1.05, 1.64, .17);
  // BANCADA
  const bx = .92, bz = -.95; m.em(bx, 0, bz); for (const x of [-.85, .85]) for (const z of [-.22, .22]) tabua(m, { de: '#5a3a34', ate: '#a86f48' }, x, .42, z, .16, .84, .16); tabua(m, '#8a5a3c', 0, .22, 0, 1.75, .07, .5); tabua(m, '#a86f48', 0, .72, .24, 1.7, .16, .07); tabua(m, { de: '#b07a4a', ate: '#f2cc92' }, 0, .9, 0, 2.05, .13, .74);
  for (let i = 0; i < 4; i++) tabua(m, ['#d9a870', '#c08a55'][i % 2], -.35 + (i % 2) * .07, .3 + i * .075, 0, 1.0, .065, .16, 0, (i - 1.5) * .05); m.add(G.torno([[.001, 0], [.13, 0], [.16, .2], [.14, .24], [.001, .22]], 10), '#5fb0b8', .6, .26, .05);
  tabua(m, '#7a4b30', -.86, 1.02, .34, .3, .22, .1); tabua(m, '#a86f48', -.86, 1.02, .48, .3, .22, .08); m.add(G.cil, ACO, -.86, .98, .56, .03, .2, .03, PI / 2); m.add(G.cil, '#d99a4a', -.86, .98, .66, .014, .26, .014, 0, 0, PI / 2 - .4); // morsa de madeira
  tabua(m, '#e8bc84', -.3, 1.0, .06, .62, .07, .2, 0, .12); tabua(m, { de: '#8a4a30', ate: '#d98a50' }, -.22, 1.09, .05, .27, .1, .11, 0, .12); m.add(G.esfM, '#7a3f2a', -.13, 1.17, .04, .035, .05, .035); // plaina
  // lanterna em reforma: armação aberta e o cristal ao lado
  for (let i = 0; i < 4; i++) m.add(G.cil6, '#d99a4a', .42 + sin(i * PI / 2 + .8) * .1, 1.1, .05 + cos(i * PI / 2 + .8) * .1, .012, .26, .012); for (const y of [.98, 1.23]) m.add(G.cil, '#b9753a', .42, y, .05, .13, .025, .13); m.add(G.cone, '#b9753a', .42, 1.29, .05, .11, .1, .11); m.add(G.cristal, { de: '#ff9a35', ate: '#ffe9a0' }, .42, 1.0, .05, .045, .19, .045, 0, 0, 0, { brilho: 1.6 }); xicara(m, .84, .965, .14, '#8fd0c8', 1.2);
  // bichinhos entalhados: tatu, lontra e coruja em madeira clara
  { const w = { de: '#c08a55', ate: '#ffe0a8' }; m.add(G.meia, w, .68, .97, -.2, .09, .08, .06); m.add(G.esfM, w, .77, 1.0, -.2, .035); m.add(G.esfM, w, .88, 1.04, -.22, .045, .08, .045); m.add(G.esfM, w, .88, 1.13, -.21, .04); m.add(G.esfM, w, .56, 1.03, -.24, .05, .065, .045); for (const s of [-1, 1]) m.add(G.cone5, w, .56 + s * .03, 1.11, -.24, .018, .05, .018); }
  // BARCO: casco com metade das tábuas, cavernas à mostra, sobre cavaletes
  m.em(-1.2, 0, -1.42, .2); const Lb = 1.42, boca = k => .56 * Math.pow(max(0, 1 - Math.pow(abs(k), k > 0 ? 2.1 : 3.2)), .8) + (k < 0 ? .1 * (1 - abs(k)) : 0), quilha = k => .66 + .3 * Math.pow(max(0, k), 3) + .1 * Math.pow(max(0, -k), 3), borda = k => 1.2 + .26 * k * k * (k > 0 ? 1.25 : .8);
  const casco = (k, v, e = 0) => { const a = v * PI / 2, b = boca(k) + e; return [sin(a) * b * (.55 + .45 * v), mix(quilha(k), borda(k), 1 - cos(a)) - e * .5 * (1 - v), k * Lb]; };
  for (const s of [-1, 1]) { const n = s > 0 ? 3 : 6; for (let i = 0; i < n; i++) { const v0 = i / 6, v1 = (i + .97) / 6, fim = s > 0 ? [1, .98, .55][i] : 1; sup(m, 16, 1, (u, v) => { const k = mix(-.97, .985 * fim, u), p = casco(k, mix(v0, v1, v), .022 + .012 * (1 - v)); return [p[0] * s, p[1], p[2]]; }, () => ['#d99a5e', '#c9854c', '#e8b070'][(i + (s > 0 ? 1 : 0)) % 3], { dupla: 1, vira: s > 0 }); } }
  for (let i = 0; i < 9; i++) { const k = -.82 + i * .205, P = []; for (const v of [-1, -.8, -.55, -.3, 0, .3, .55, .8, 1]) { const p = casco(k, abs(v)); P.push([p[0] * Math.sign(v), p[1], p[2]]); } m.add(tubo(P, .03, .03, 14, 5), { de: '#8a5236', ate: '#c98a56' }); }
  for (const s of [-1, 1]) m.add(tubo([-.97, -.6, -.2, .2, .6, .985].map(k => { const p = casco(k, 1, .02); return [p[0] * s, p[1] + .01, p[2]]; }), .032, .03, 14, 5), '#7a4632'); m.add(tubo([-.98, -.5, 0, .5, .8, .97, 1.02].map((k, i) => [0, i > 5 ? 1.62 : quilha(k) - .04, k * Lb]), .05, .045, 14, 6), '#7a4632'); for (const k of [-.4, .2]) tabua(m, '#e8b070', 0, 1.12, k * Lb, boca(k) * 1.75, .05, .24); m.add(G.oct, '#ffc65a', 0, 1.68, Lb * 1.02, .05, .09, .05, 0, 0, 0, { brilho: .8 });
  for (const z of [-.85, .75]) { tabua(m, '#a86f48', 0, .56, z, 1.05, .12, .14); for (const s of [-1, 1]) for (const q of [-1, 1]) tabua(m, '#8a5a3c', s * .42, .27, z + q * .13, .08, .58, .07, q * .22, 0, s * .16); }
  // banquinho de três pernas com encosto, caixotes de mudança da Quitéria, balde de pregos
  m.em(-2.0, 0, 1.1, .75); m.add(G.cil, { de: '#c08a55', ate: '#f0cc92' }, 0, .44, 0, .21, .06, .21); for (let i = 0; i < 3; i++) m.add(G.cil6, '#a86f48', sin(i * 2.09) * .15, .21, cos(i * 2.09) * .15, .026, .44, .026, cos(i * 2.09) * -.18, 0, sin(i * 2.09) * .18); for (const s of [-1, 1]) m.add(G.cil6, '#a86f48', s * .12, .68, -.17, .02, .46, .02, -.1); tabua(m, '#d8486a', 0, .86, -.19, .38, .15, .05, -.1);
  for (const [x, y, z, s, r0] of [[2.72, 0, .95, .72, .2], [2.62, .72, .98, .56, -.15], [-2.9, 0, 1.0, .7, .3]]) { m.em(x, y, z, r0, s); tabua(m, { de: '#a8784a', ate: '#d9a96a' }, 0, .5, 0, 1, 1, .92); for (const q of [.12, .5, .88]) tabua(m, '#8a5a3c', 0, q, 0, 1.03, .06, .95); for (const q of [-.42, .42]) tabua(m, '#8a5a3c', q, .5, 0, .1, 1.02, .96); tabua(m, '#fff3d6', .1, .68, .48, .36, .22, .02, 0, 0, .08); }
  m.em(1.86, 0, -.42); m.add(G.torno([[.001, 0], [.11, 0], [.15, .24], [.13, .24], [.001, .2]], 10), { de: '#7f8db0', ate: '#c8d4ea' }); for (let i = 0; i < 7; i++) m.add(G.cil6, '#8d99ba', sin(i * 2) * .06, .25, cos(i * 2) * .06, .008, .14, .008, sin(i) * .5, 0, cos(i * 3) * .5);
  // serragem, cavacos enrolados, vassoura
  m.em(0, 0, 0); for (const [x, z, s] of [[-.35, -.55, .42], [.75, -.42, .3], [-1.7, .25, .28]]) { m.add(G.copaS, { de: '#c98f56', ate: '#ffdc9a' }, x, .0, z, s, s * .28, s * .8); } for (let i = 0; i < 26; i++) { const x = (R() - .5) * 3.2, z = -.5 + R() * 1.9, a = R() * 6; m.add(G.toro, ['#ffdc9a', '#e8b070'][i % 2], x, .035, z, .035 + R() * .03, .035 + R() * .03, .16 + R() * .1, R() * .6, a); }
  m.em(2.02, 0, -2.5, 0, 1, -.12, -.05).add(G.cil, CAB, 0, .9, 0, .02, 1.5, .02); m.add(G.cone, { de: '#ffd98a', ate: '#c98a3a' }, 0, .2, 0, .16, .4, .09);
  // tábuas em pé e estante de madeira nos cantos; remos; roda; roupa da casa em azul e barro
  m.em(0, 0, 0); for (let i = 0; i < 6; i++) tabua(m, ['#d9a870', '#c08a55', '#e8bc84'][i % 3], -2.45 - i * .15, 1.35 + (i % 3) * .12, -2.78 + (i % 2) * .05, .15, 2.7 + (i % 3) * .24, .06, -.05, 0, .02 * (i - 3)); for (const [y, n] of [[.3, 5], [.95, 6], [1.6, 4]]) { tabua(m, MAD2, 3.15, y - .1, -1.5, .7, .07, .1); tabua(m, MAD2, 3.15, y - .1, .0, .7, .07, .1); for (let i = 0; i < n; i++) tabua(m, ['#d9a870', '#c08a55', '#e8bc84', '#b07a4a'][(i + n) % 4], 2.9 + (i % 3) * .2, y + floor(i / 3) * .11, -.75, .18, .09, 2.3, 0, (R() - .5) * .04); } for (const z of [-1.5, 0]) tabua(m, MAD2, 3.5, 1, z, .1, 2, .12);
  for (const s of [0, 1]) { m.add(G.cil, '#c08a55', -3.52, 1.7, -1.6 + s * .5, .025, 1.7, .025); m.add(G.esfM, s ? '#d8486a' : '#ffc65a', -3.5, .8, -1.6 + s * .5, .03, .34, .12); } m.add(G.toro, '#c08a55', -3.5, 1.7, .1, .5, .5, .3, 0, PI / 2); for (let i = 0; i < 4; i++) m.add(G.cil6, '#a86f48', -3.5, 1.7, .1, .03, .95, .03, i * PI / 4); cesto(m, -2.7, 0, .1, .28, .4, '#a8784a'); for (let i = 0; i < 6; i++) m.add(G.cil6, ['#d9a870', '#b07a4a'][i % 2], -2.7 + sin(i) * .13, .45, .1 + cos(i) * .13, .035, .6, .035, cos(i) * .2, 0, -sin(i) * .2);
  // pendurados na viga: lanternas de teste, polia com corda
  const B = []; for (const [x, y, cor] of [[-.62, 2.62, '#ffb04a'], [.3, 2.82, '#7fe6d4'], [1.72, 2.55, '#ffb04a']]) { m.add(G.cil6, '#3a2a3a', x, (y + .2 + 3.3) / 2, -1.5, .01, 3.1 - y, .01); m.add(G.cone5, '#b9753a', x, y + .2, -1.5, .14, .11, .14); m.add(G.cristal, { de: mc(cor, '#ff6a2a', .3), ate: cla(cor, .4) }, x, y - .1, -1.5, .075, .25, .075, 0, 0, 0, { brilho: 1.5 }); m.add(G.cil, '#b9753a', x, y - .11, -1.5, .1, .025, .1); B.push({ x, y, z: -1.4, cor, tam: 1.5, op: .34 }); }
  m.add(G.toro, MAD2, -1.35, 3.05, -1.5, .15, .15, .4, 0, .3); m.add(tubo([[-1.2, 3.05, -1.48], [-1.2, 2.4, -1.45], [-1.24, 1.72, -1.42]], .014, .014, 6, 4), '#d9b48f'); m.add(tubo([[-1.5, 3.05, -1.52], [-1.62, 2.3, -1.9], [-1.95, 1.6, -2.75]], .014, .014, 6, 4), '#d9b48f');
  caixilho(m, MAD2, 3.58, 2.15, -.1, 1.7, 1.2, 1, 3, 2); caixilho(m, MAD2, -.95, 2.45, -2.98, .85, 1.0, 0, 2, 2); tabua(m, '#5fb0b8', 0, .02, 1.75, 1.1, .035, .45); tabua(m, '#2f5668', 0, .03, 1.75, .9, .035, .29);
  const L = [{ x: 1.2, y: 1.6, z: -.6, cor: '#ffc88a', f: 1.15, alc: 3 }, { x: -.6, y: 2.3, z: -1.2, cor: '#ffc890', f: 1.35, alc: 3.2 }, { x: 0, y: .5, z: -.2, cor: '#ffd8a0', f: 1.0, alc: 2.4 }, { x: 3.2, y: 2.1, z: -.1, cor: '#ffc88a', f: 1.1, alc: 3.4 }, { x: .3, y: 2.7, z: -1.6, cor: '#8fe6d8', f: .5, alc: 1.8 }, { x: -2.6, y: 1.8, z: -.6, cor: '#ffb070', f: .7, alc: 3 }];
  assar(c, { cor: '#d6e6ff', f: .72 }, L, cantoEscuro); assar(m, { cor: '#f0e8f0', f: .8 }, L);
  for (let i = 0; i < 80; i++) { const k = R(), claro = i % 2; B.push({ x: (claro ? 1.7 : 3.3) - k * 2.6 + (R() - .5) * .6, y: (claro ? 3.6 : 2.3) - k * (claro ? 3 : 1.7) + (R() - .5) * .7, z: (claro ? .5 : -.1) + (R() - .5) - k * 1.4, cor: '#ffdc9a', tam: .045 + R() * .05, op: .8, tipo: 2, fase: R() * 40 }); }
  return fecha('oficina', { casca: c, movel: m, noite, tempo, dono, brilhos: B, zMin: -.3, bg: '#141a30',
    vista: vista([[[3.585, 2.15, -.1], 1.7, 1.2, 1, [.6, 1.4, .3, .95]], [[-.95, 2.45, -2.99], .85, 1.0, 0, [.75, 1.25, .3, .9]]], tempo, noite), fachos: fachos([{ c: [3.5, 2.15, -.1], w: 1.7, h: 1.2, op: .1, nx: 3, ny: 2, chao: .6 }, { c: [1.75, 4.1, .75], w: 1.1, h: .9, op: .13, nx: 2, ny: 1, chao: .75, teto: 1 }], tempo, noite, [1, .74, .42]),
    npc: { x: .92, z: -1.66, face: -.12 }, counter: { x: .12, z: -.16, face: 2.55 }, spots: [{ x: -.95, z: .72, face: 2.3 }, { x: 1.0, z: .12, face: -2.3 }, { x: .8, z: 1.05, face: -2.7 }],
    colliders: [{ x: .1, z: -.95, r: .5 }, { x: .65, z: -.95, r: .6 }, { x: 1.3, z: -.95, r: .6 }, { x: -1.05, z: -.75, r: .72 }, { x: -1.25, z: -1.6, r: .75 }, { x: -.95, z: -.25, r: .5 }],
    light: { hemiSky: '#cfe0ff', hemiGround: '#8a6a58', hemi: .76, sun: '#ffd49c', sunPower: 1.6, ponto: { x: 1.4, y: 1.9, z: -.3, color: '#ffb060', power: .9, dist: 4.5 } } });
}
function interior(T_, id, tempo) { prepara(T_); const t = tempo || { value: 0 }; return ({ padaria, repouso, oficina }[id] || padaria)(t, !tempo); }

// ================================================================ rua: casas da vila (mesma planta de world.js)
const PRACA = [-50, -12], praca = (x, z) => atan2(PRACA[0] - x, PRACA[1] - z);
const CASAS = { rosa: [-58, -21, 0, 1], padaria: [-43.5, -21.5, 0, 1.12], bento: [-62.5, -9.5, 0, 1], amarela: [-41, -1.5, 0, .95], roxa: [-61, 4.5, .2, .92], rute: [-70, 14, null, .95] };
const casaDe = id => { const [x, z, d, s] = CASAS[id], ry = d == null ? PI / 2 - .25 : praca(x, z) + d; return { x, z, ry, s, px: (a, b) => [x + (a * cos(ry) + b * sin(ry)) * s, z + (-a * sin(ry) + b * cos(ry)) * s] }; };
const LUGARES = { padaria: 'padaria', repouso: 'rosa', oficina: 'amarela' };
const chaoDe = f => f || (window.JOGO && JOGO.mundo ? JOGO.mundo.chao : () => .3);
// molde com a origem na praça: em(x, z, ry, escala) usa coordenadas do mundo e assenta no terreno
function naRua(chao) { const f = chaoDe(chao), m = novo(), y0 = f(PRACA[0], PRACA[1]), o = { m, y0, em: (x, z, ry = 0, s = 1, dy = 0) => m.em(x - PRACA[0], f(x, z) - y0 + dy, z - PRACA[1], ry, s), livre: () => m.em(-PRACA[0], -y0, -PRACA[1]), casa: id => { const c = casaDe(id); return o.em(c.x, c.z, c.ry, c.s); }, col: [], bancos: [], f }; return o; }

// placas de entrada: cada lugar com forma e desenho próprios, fincadas ao lado da porta
function fachada(T_, id, chao) {
  prepara(T_); const c = casaDe(LUGARES[id] || 'amarela'), f = chaoDe(chao), m = novo(), MAD = { de: '#5a3a44', ate: '#9a6a50' }, g = new T.Group();
  m.add(G.cil6, MAD, 0, 1.2, 0, .085, 2.5, .085); m.add(G.pedra0, '#8d86ad', 0, .05, 0, .28, .2, .28); m.add(G.oct, '#ffc65a', 0, 2.55, 0, .09, .15, .09, 0, 0, 0, { brilho: .9 });
  m.add(tubo([[0, 2.28, 0], [.3, 2.42, 0], [.72, 2.36, 0], [1.02, 2.4, 0]], .05, .035, 8, 6), MAD); for (const x of [.28, .86]) m.add(G.cil6, '#d9b48f', x, 2.24, 0, .014, .26, .014); m.em(.57, 1.72, 0);
  const casco = z => (u, v) => { const x = mix(-.56, .56, u), b = -.34 * sqrt(max(0, 1 - (x / .58) ** 2)); return [x, mix(b, .24 + .1 * (x / .56) ** 2, v), z]; };
  for (const s of [1, -1]) { const q = m.m.clone(); if (s < 0) m.m.multiply(new T.Matrix4().makeRotationY(PI));
    if (id === 'padaria') { if (s > 0) { m.add(G.cil, { de: '#c9683a', ate: '#ffc27a' }, 0, 0, 0, .5, .1, .5, PI / 2); m.add(G.toro, '#8a4a34', 0, 0, 0, .49, .49, .3); } m.add(G.toro, { de: '#a85a26', ate: '#ffd08a' }, 0, -.12, .08, .2, .17, .34); for (let i = -1; i < 2; i++) m.add(tubo([[i * .15, .14, .075], [i * .15 + .05, .22, .075], [i * .15 - .03, .29, .075], [i * .15 + .02, .37, .075]], .022, .012, 8, 4), '#fff6e0'); }
    else if (id === 'repouso') { if (s > 0) m.add(G.torno([[.001, -.42], [.5, -.42], [.52, -.1], [.42, .22], [.22, .42], [.001, .48]], 14), { de: '#3f8f9a', ate: '#a8e6d8' }, 0, 0, 0, 1, 1, .12); m.add(G.almofada, { de: '#e07a6a', ate: '#ffc0a0' }, 0, -.2, .07, .56, .22, .08); m.add(G.almofada, '#ffe0b0', 0, -.05, .07, .4, .17, .08); m.add(G.torno([[.001, 0], [.07, .02], [.11, .1], [.07, .18], [.001, .2]], 8), '#ffd06a', 0, .1, .07, 1, 1, .5, 0, 0, 0, { brilho: 1.1 }); }
    else { sup(m, 10, 2, casco(.045), (u, v) => mc('#8a5236', '#e0a468', v)); if (s > 0) m.add(tubo([-1, -.5, 0, .5, 1].map(k => [k * .57, .25 + .1 * k * k, 0]), .055, .055, 10, 6), '#4f6a90');
      m.add(G.caixaR, { de: '#2f5668', ate: '#5fa0a8' }, .02, -.02, .08, .44, .13, .08); m.add(G.esfM, '#ffd98a', -.12, .09, .08, .05, .06, .04); m.add(G.caixa, '#e2ecff', .06, .06, .085, .035, .14, .05, 0, 0, -.5); m.add(tubo([[.1, .1, .09], [.18, .22, .09], [.3, .2, .09], [.28, .1, .09], [.2, .12, .09]], .02, .012, 10, 4), '#ffe6b0'); }
    m.m.copy(q); }
  const o = m.malha(); g.add(o); const [x, z] = c.px(1.55, 2.45), [px, pz] = c.px(0, 2.15); g.userData = { id, sugestao: { x, z, ry: c.ry }, porta: { x: px, z: pz, face: c.ry + PI }, r: .3 }; g.position.set(x, f(x, z), z); g.rotation.y = c.ry; return g;
}

// ================================================================ mural da praça: tábuas, telhadinho e três papéis de tamanhos diferentes
function mural(T_) {
  prepara(T_); const m = novo(), p = novo(), g = new T.Group(), fim = [0], MAD = { de: '#5a3a44', ate: '#a8704e' };
  for (const s of [-1, 1]) { m.add(G.cil6, MAD, s * 1.02, 1.15, 0, .09, 2.4, .09); m.add(G.pedra0, '#8d86ad', s * 1.02, .06, 0, .3, .22, .3); } for (let i = 0; i < 5; i++) tabua(m, [{ de: '#b07a4e', ate: '#d9a268' }, { de: '#a06c46', ate: '#c98f5a' }][i % 2], 0, .84 + i * .27, (i % 2) * .012, 1.98, .26, .07);
  tabua(m, MAD, 0, .68, .02, 2.2, .1, .14); tabua(m, MAD, 0, 2.12, .02, 2.24, .1, .14); for (const s of [-1, 1]) sup(m, 6, 1, (u, v) => [mix(-1.35, 1.35, u), 2.62 - v * .36 + .03 * sin(u * PI * 6), s * v * .46], (u, v) => mc('#e0608a', '#8a3a68', v), { dupla: 1, vira: s < 0 }); tabua(m, '#8a3a68', 0, 2.63, 0, 2.78, .09, .1);
  for (const s of [-1, 1]) { m.add(G.cil6, '#4a3040', s * 1.2, 2.22, .3, .01, .2, .01); lanterna(m, s * 1.2, 1.9, .3, .1, .22, '#ffb04a', { brilho: 1.3 }); }
  tabua(m, '#8a5236', .72, .74, .13, .42, .16, .14); for (let i = 0; i < 3; i++) m.add(G.cil6, ['#d8486a', '#4f97a0', '#ffc65a'][i], .6 + i * .11, .87, .13, .014, .2, .014, 0, 0, (i - 1) * .25); for (let i = 0; i < 5; i++) m.add(G.copaM, { de: '#2f7f4a', ate: '#9ad86a' }, (i - 2) * .42, .1, .16, .2, .16, .15); for (let i = 0; i < 7; i++) m.add(G.copaZ, ['#ff8fb0', '#ffd36b', '#fff0dc'][i % 3], (i - 3) * .3, .24 + (i % 2) * .06, .24, .055);
  const folha = (x, y, w, h, rz, cor, fita, des) => { p.em(x, y, .06, 0, 1, 0, rz); sup(p, 3, 4, (u, v) => [(u - .5) * w, (v - .5) * h, .015 + .05 * (1 - v) ** 3 * (u - .3)], (u, v) => mc(cor, '#d9a878', .12 * (1 - v)), { dupla: 1, brilho: .22 }); for (let i = 0; i < 3; i++) tabua(p, '#6a4a5a', -w * .06 + (i === 2 ? -w * .12 : 0), h * (.02 - i * .12), .035 + i * .004, w * (i === 2 ? .4 : .66), .022, .006);
    if (des === 0) { p.add(G.esfM, fita, 0, h * .24, .03, w * .13, w * .13, .012); for (let i = 0; i < 6; i++) p.add(G.oct, fita, sin(i * PI / 3) * w * .2, h * .24 + cos(i * PI / 3) * w * .2, .03, .02, .02, .008); } else if (des === 1) { p.add(G.meia, fita, 0, h * .16, .03, w * .22, h * .16, .012); tabua(p, fita, 0, h * .13, .03, w * .5, .025, .012); } else { for (let i = 0; i < 3; i++) p.add(G.esfM, fita, (i - 1) * w * .2, h * .22 + (i % 2) * .05, .03, w * .07, w * .1, .012); }
    p.add(G.esfM, '#ffc65a', 0, h * .45, .045, .032, .032, .025); fim.push(p.p.length / 3); };
  folha(-.6, 1.5, .5, .66, .06, '#fff3d6', '#d8486a', 0); folha(.05, 1.38, .44, .5, -.07, '#ffe0b8', '#3f8f9a', 1); folha(.62, 1.52, .42, .6, .04, '#fff8ea', '#8a5cb0', 2);
  const base = m.malha(), pap = p.malha(false); g.add(base, pap); const X = -55.7, Z = -10.7, ry = praca(X, Z);
  g.userData = { height: 2.7, r: 1.1, sugestao: { x: X, z: Z, ry }, colliders: [-.8, 0, .8].map(a => ({ x: X + a * cos(ry), z: Z - a * sin(ry), r: .5 })), papeis(n) { pap.visible = n > 0; pap.geometry.setDrawRange(0, fim[lim(n | 0, 0, 3)]); } }; return g;
}

// ================================================================ lasca de luz (moeda) e cantos com lascas
function fuso(arco, raio, n, lados) { const c = new T.CatmullRomCurve3(arco.map(p => V(...p))), g = new T.TubeGeometry(c, n, 1, lados), p = g.attributes.position, v = V(), q = V(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const r = raio(i / n); for (let j = 0; j <= lados; j++) { const k = i * (lados + 1) + j; v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q); p.setXYZ(k, v.x, v.y, v.z); } } return G.plano(g); }
const guardado = {}, eterno = (k, f) => { if (!guardado[k]) { guardado[k] = f(); guardado[k].eterna = true; } return guardado[k]; };
function moeda(T_) { // lasca curva de luz com duas farpas soltas
  prepara(T_); const geo = eterno('moeda', () => { const m = novo(); m.add(fuso([[-.05, -.26, 0], [.05, -.1, 0], [.06, .08, 0], [-.04, .27, 0]], k => .004 + .095 * Math.pow(sin(PI * lim(k, .001, .999)), .8), 6, 4), { de: '#ff8f2a', ate: '#fff6cf' }, 0, 0, 0, 1, 1, .62, 0, 0, 0, { brilho: 1.15 }); m.add(G.oct, { de: '#ffb03a', ate: '#fff0c0' }, .15, .12, .02, .03, .07, .02, 0, 0, -.5, { brilho: 1.4 }); m.add(G.oct, { de: '#ffb03a', ate: '#fff0c0' }, -.14, -.1, -.02, .025, .055, .02, 0, 0, -.4, { brilho: 1.4 }); return m.geo(); });
  const g = new T.Group(), o = new T.Mesh(geo, M.matPintado()); if (!guardado.sprite) guardado.sprite = M.halo('#ffb040', .8, .5).material; const h = new T.Sprite(guardado.sprite); h.scale.set(.85, .85, 1); g.add(o, h); const f = R() * 6;
  g.userData = { height: .5, anim(t) { o.rotation.y = t * 2.2 + f; o.position.y = .34 + .05 * sin(t * 2.6 + f); h.position.y = o.position.y; o.rotation.z = .12 * sin(t * 1.7 + f); } }; g.userData.anim(0); return g;
}
function papel(T_) { // folha dobrada (a lista da Quitéria, no pé do moinho)
  prepara(T_); const m = novo(); for (const s of [-1, 1]) sup(m, 1, 2, (u, v) => [s * u * .17, .035 + u * .09, (v - .5) * .3], (u, v) => mc('#fff6e0', '#e8c890', u * .4), { dupla: 1, vira: s > 0, brilho: .3 }); for (let i = 0; i < 4; i++) tabua(m, '#8a5a6a', .09, .1, -.09 + i * .06, .1, .006, .012, 0, 0, .49); m.add(G.toro, '#d8486a', 0, .045, 0, .05, .16, .1, PI / 2); return m.malha();
}
function canto(T_, tipo) { // 'vaso' | 'folhas' | 'pedra'. {usar(agora)}: gasta o canto; update(t): anima. Antes de usado, pulsa de leve
  prepara(T_); if (tipo === 'brilho') tipo = 'pedra'; const faz = cheio => () => { const m = novo(); semente = 5;
    if (tipo === 'vaso') { m.add(G.torno([[.001, 0], [.2, 0], [.33, .2], [.31, .4], [.2, .5], [.25, .57], [.2, .57], [.16, .5], [.001, .48]], 12, true), { de: '#7a3f58', ate: '#ff9a6a' }); m.add(G.toro, '#ffd98a', 0, .27, 0, .325, .325, .1, PI / 2); m.add(G.cil, cheio ? '#ffe08a' : '#4a2c3a', 0, .5, 0, .17, .03, .17, 0, 0, 0, cheio ? { brilho: 1.9 } : {});
      for (let i = 0; i < 4; i++) { const a = i * 1.7, l = .3 + (i % 2) * .16; m.add(tubo([[sin(a) * .05, .48, cos(a) * .05], [sin(a) * .1, .5 + l * .6, cos(a) * .1], [sin(a) * .24, .5 + l, cos(a) * .24]], .016, .007, 4, 4), '#a8785a'); m.add(G.oct, { de: '#8a5a3c', ate: '#d9a468' }, sin(a) * .24, .47 + l, cos(a) * .24, .035, .085, .06, .5, a, .3); } if (cheio) for (let i = 0; i < 3; i++) m.add(G.oct, '#fff0b0', sin(i * 2.1) * .1, .6 + i * .05, cos(i * 2.1) * .1, .02, .05, .015, 0, i, .4, { brilho: 1.8 }); }
    else if (tipo === 'folhas') { for (let i = 0; i < 30; i++) { const a = i * 2.4, k = sqrt(i / 30), r = cheio ? .5 * k : .25 + .85 * k, y = cheio ? .34 * (1 - r / .55) + .06 : .035, t = cheio ? 1 : .35; m.add(G.oct, { de: ['#b8502e', '#d98a2e', '#8a3a4a', '#c9a03a'][i % 4], ate: ['#ff9a4a', '#ffd06a', '#e0607a', '#fff08a'][i % 4] }, sin(a) * r, y, cos(a) * r, .13, .025, .2, (R() * .9 - .45) * t, a, (R() * .8 - .4) * t); } if (cheio) for (const [x, y, z, r] of [[.1, .42, .12, .7], [-.18, .3, .22, -.5], [.02, .34, -.2, .3]]) m.add(G.oct, '#fff0b0', x, y, z, .035, .09, .02, .3, 0, r, { brilho: 1.8 }); }
    else { m.add(G.pedra, { de: '#4f4680', ate: '#a59ad0' }, 0, .24, 0, .42, .34, .36, cheio ? 0 : .35); m.add(G.pedra0, { de: '#4f4680', ate: '#8f86c0' }, .4, .1, .16, .18, .15, .16); for (let i = 0; i < 9; i++) { const a = i * .7 - .6; m.add(G.oct, cheio ? '#ffe39a' : '#4a3f78', sin(a) * .4, .045, cos(a) * .35, .08, .03, .05, 0, a, 0, cheio ? { brilho: 1.7 } : {}); } m.add(G.copaZ, { de: '#1f6a4a', ate: '#8fdc7a' }, -.36, .06, .2, .17, .1, .15); }
    return m.geo(); };
  const a = eterno('cheio' + tipo, faz(1)), b = eterno('vazio' + tipo, faz(0)), g = new T.Group(), o = new T.Mesh(a, M.matPintado()); o.castShadow = o.receiveShadow = true; g.add(o); let k = 1, ult = null;
  const u = g.userData = { tipo, height: tipo === 'vaso' ? 1 : .5, r: .4, usado: false, usar(agora) { if (u.usado) return false; u.usado = true; k = agora ? 1 : 0; if (agora) o.geometry = b; return true; }, update(t) { const dt = ult == null ? 0 : lim(t - ult, 0, .1); ult = t; if (k < 1) { k = min(1, k + dt / .55); if (k > .3) o.geometry = b; const s = sin(k * PI); o.scale.set(1 + .18 * s * sin(k * 14), 1 - .25 * s * cos(k * 12), 1 + .18 * s * sin(k * 14)); o.rotation.z = .14 * s * sin(k * 20); } else if (!u.usado) { const p = max(0, sin(t * 2.2)) ** 8 * .05; o.scale.set(1 + p, 1 + p * 1.6, 1 + p); } else { o.scale.set(1, 1, 1); o.rotation.z = 0; } } }; return g;
}

// ================================================================ a vila que renasce: o que cada nível do aconchego acrescenta (tabela em story.js)
const FLORES = ['#ff4a86', '#ffb41e', '#fff6ea', '#ff6a2e', '#8f5cf0'], VERDES = { de: '#12543a', ate: '#5cb844' };
const moita = (m, x, y, z, a, b, c, i = 0) => m.add(G.copaZ, VERDES, x, y, z, a, b, c, 0, i), flor = (m, i, x, y, z, s, br = .22) => window.MUNDO.Molde.fofo ? m.add(G.florz, { de: '#ffd24a', ate: FLORES[(i % 5 + 5) % 5] }, x, y + s * 1.2, z, s * 1.3, s * 1.3, s * 1.3, .35 * sin(i * 2.1), i, .35 * cos(i * 1.7), { brilho: br * .5 }) : m.add(G.oct, FLORES[(i % 5 + 5) % 5], x, y, z, s * 1.15, s * .75, s * 1.15, .3, i, .2, { brilho: br });
// caixote de mudança virado jardineira, com a etiqueta ainda colada
function jardineira(m, x, y, z, w, n, k = 0) { m.add(G.caixa, { de: '#94603c', ate: '#d9a062' }, x, y, z, w, .3, .36); m.add(G.caixa, '#6a3f2e', x, y - .02, z + .02, w * 1.03, .05, .36); m.add(G.caixa, '#fff3d6', x + .06, y + .05, z + .185, .26, .14, .01, 0, 0, .08); for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * (w * .92 / n); moita(m, a, y + .24, z + (i % 2 - .5) * .08, w * .56 / n, .22, .2, i); for (let j = 0; j < 3; j++) flor(m, i + k + j * 2, a + (j - 1) * .11, y + .36 + (j === 1 ? .1 : 0), z + .12 + (j === 1 ? -.06 : .03), .085); } }
const NIVEIS = {
  1(o) { // jardineiras de caixote nas janelas, vasos na porta, canteiros na praça e arco florido na entrada
    const m = o.m; const vf = window.MUNDO.Molde.fofo, vx = vf ? 1.3 : .92, vr = vf ? .7 : 1; ['rosa', 'padaria', 'bento', 'amarela', 'roxa'].forEach((id, j) => { o.casa(id); for (const s of [-1, 1]) jardineira(m, s * 1.19, .98, 1.86, 1.04, 3, j + s); const s = j % 2 ? 1 : -1; m.add(G.torno([[.17, 0], [.24, .3], [.001, .28]], 6), { de: '#a8422e', ate: '#ff9a5a' }, s * vx, 0, 2.1); moita(m, s * vx, .42 + .08 * vr, 2.1, .27 * vr, .4 * vr, .27 * vr, j); for (let i = 0; i < 4; i++) flor(m, i + j, s * vx + sin(i * 1.8) * .2 * vr, .5 + i * .12 * vr, 2.1 + cos(i * 1.8) * .2, .09, .25); });
    const fo = window.MUNDO.Molde.fofo, ev = fo ? .72 : 1; /* com folhagem cheia, o canteiro da padaria sai da frente da porta */ for (const [x, z, k] of [fo ? [-48.9, -16.3, 0] : [-46.1, -13.6, 0], [-54.2, -12.9, 2], [-51.8, -8.2, 1]]) { o.em(x, z, praca(x, z), k ? 1 : ev); for (let i = 0; i < 4; i++) { moita(m, (i - 1.5) * .34, .08, (i % 2) * .18, .25, .2, .24, i); for (let j = 0; j < 3; j++) flor(m, i + k + j, (i - 1.5) * .34 + (j - 1) * .13, .27 + (j % 2) * .07, (i % 2) * .18 + (j % 2 - .5) * .16, .085); } }
    { const x = -40.6, z = -10.8, ry = 1.42; o.em(x, z, ry); for (const s of [-1, 1]) { m.add(G.cil6, { de: '#5a2f2e', ate: '#a86f48' }, s * 1.75, 1.3, 0, .07, 2.7, .07); o.col.push({ x: x + s * 1.75 * cos(ry), z: z - s * 1.75 * sin(ry), r: .3 }); } m.add(tubo([[-1.75, 2.6, 0], [-.9, 3.15, 0], [0, 3.32, 0], [.9, 3.15, 0], [1.75, 2.6, 0]], .06, .06, 6, 3), '#a86f48'); for (let i = 0; i < 15; i++) { const a = i / 7 - 1, q = abs(a), y = q > .8 ? mix(2.6, .9, (q - .8) / .2) : 3.32 - .72 * (a / .8) ** 2, X = Math.sign(a) * min(1.75, q / .8 * 1.75), e = q > .8 ? .15 : .24; m.add(G.copaZ, VERDES, X, y, 0, e, e * .8, e, i, i); for (const l of [-1, 1]) flor(m, i + l, X + l * .09, y + .1 * (i % 3 - 1), l * e * .85, .1, .25); } } },
  2(o) { // três mesas emendadas, cadeiras de alturas diferentes, um lugar posto e vazio na ponta; e uma banca
    const m = o.m, x = -50.4, z = -19.1, ry = .06, C = cos(ry), S = sin(ry); o.em(x, z, ry); const H = [.76, .82, .73]; for (let k = 0; k < 3; k++) { const a = (k - 1) * 1.56; for (const i of [-1, 1]) m.add(G.caixa, { de: '#5a3a44', ate: '#a06c4a' }, a + i * .6, H[k] / 2, 0, .1, H[k], .66); for (let i = 0; i < 2; i++) m.add(G.caixa, [['#c98f5a', '#d9a268'], ['#8f6aa8', '#a880c0'], ['#5f97a0', '#7ab4b8']][k][i], a, H[k], (i - .5) * .46, 1.54, .07, .45); }
    const alt = a => H[a < -.78 ? 0 : a < .78 ? 1 : 2] + .045; sup(m, 15, 4, (u, v) => { const a = mix(-2.2, 1.35, u), b = (v - .5) * 1.3, q = max(0, abs(b) - .48); return [a, alt(a) - q * 1.6, Math.sign(b) * (min(abs(b), .48) + q * .15) + .02 * sin(u * 22) * q * 4]; }, u => floor(u * 14.99) % 2 ? lin('#ffe9c8') : lin('#ff7a5a'), { dupla: 1, vira: true, brilho: .1, chapado: 1 });
    m.add(G.torno([[.001, 0], [.13, 0], [.17, .14], [.1, .27], [.12, .33], [.001, .3]], 8), { de: '#3f7fa0', ate: '#a8e0e8' }, .3, alt(0), 0); flor(m, 0, .27, alt(0) + .42, 0, .15); flor(m, 1, .42, alt(0) + .37, .08, .1); m.add(G.torno([[.001, 0], [.2, .02], [.26, .13], [.001, .1]], 8), '#c98a50', -.55, alt(0), 0); for (let i = 0; i < 4; i++) m.add(G.copaZ, ['#ff7a4a', '#ffc84a', '#d8486a', '#ff9a5a'][i], -.55 + sin(i * 1.6) * .1, alt(0) + .14, cos(i * 1.6) * .1, .09); m.add(G.copaZ, { de: '#a85a26', ate: '#f0b264' }, -1.5, alt(-1.5) + .07, .05, .26, .1, .14, 0, .3);
    for (const [a, b] of [[-1.75, .3], [-.35, .31], [.62, .3], [-1.35, -.3], [.1, -.32], [1.2, -.3]]) { m.add(G.cil6, '#fff3e0', a, alt(a) + .015, b, .13, .02, .13); m.add(G.cil6, FLORES[abs(floor(a * 10)) % 5], a + .2, alt(a) + .06, b * .85, .045, .1, .045); }
    m.add(G.cil6, '#ffffff', 2.05, alt(2) + .02, 0, .16, .02, .16); m.add(G.cil6, '#ffc84a', 2.05, alt(2) + .012, 0, .185, .012, .185); m.add(G.torno([[.001, 0], [.05, 0], [.075, .11], [.001, .09]], 8), '#d8486a', 1.95, alt(2), .27); m.add(G.cil6, '#8fdc7a', 1.93, alt(2) + .13, -.24, .01, .24, .01); flor(m, 1, 1.93, alt(2) + .27, -.24, .07, .4); // o lugar que espera
    const cad = [[-1.7, 1, 0], [-.6, 1, 1], [.45, 1, 2], [1.45, 1, 3], [-1.6, -1, 2], [-.5, -1, 3], [.5, -1, 0], [1.5, -1, 1], [2.85, 0, 0]];
    for (const [a, s, t] of cad) { const Z = s * (.93 + (t % 2) * .06), A = [.46, .36, .54, .42][t], cor = ['#d8486a', '#3f97a6', '#f0b04a', '#8a5cb0'][s ? t : 2], X = x + a * C + Z * S, W = z - a * S + Z * C, f = s ? ry + (s > 0 ? PI : 0) + (t - 1.5) * .07 : ry - PI / 2; o.em(X, W, f);
      if (t === 1) { m.add(G.cil6, { de: '#7a4b30', ate: '#c98f5a' }, 0, .17, 0, .24, .34, .24); m.add(G.cil6, cor, 0, .35, 0, .25, .05, .25); } else if (t === 3) { m.add(G.caixa, { de: '#a87048', ate: '#e0ac70' }, 0, .19, 0, .5, .38, .42); m.add(G.caixa, cor, 0, .4, 0, .46, .05, .38); } else { m.add(G.caixa, cor, 0, A - .03, 0, .46, .07, .44); for (const i of [-1, 1]) for (const j of [-1, 1]) m.add(G.caixa, esc(cor, .3), i * .18, A / 2 - .03, j * .17, .05, A, .05); if (t === 0) { m.add(G.caixa, cor, 0, A + .4, -.2, .46, .2, .05); for (const i of [-1, 1]) m.add(G.caixa, esc(cor, .2), i * .2, A + .22, -.2, .05, .5, .05); } else m.add(G.caixa, cor, 0, A + .26, -.2, .4, .42, .05, -.12); }
      o.bancos.push({ x: X, z: W, face: f, alt: A + .02, livre: !s }); }
    for (let i = 0; i < 7; i++) { const a = -2.2 + i * .8; o.col.push({ x: x + a * C, z: z - a * S, r: .62 }); }
    // banca: toldo de listras, caixotes de fruta e raiz
    const bx = -39.2, bz = -6.9, br = PI - .15; o.em(bx, bz, br); for (const a of [-1.15, 1.15]) { m.add(G.cil6, '#c98f5a', a, 1.1, .5, .05, 2.2, .05); m.add(G.cil6, '#c98f5a', a, 1.25, -.5, .05, 2.5, .05); } sup(m, 12, 3, (u, v) => { const k = v * 1.5; return [mix(-1.35, 1.35, u), 2.62 - k * .32 - (v > .9 ? .16 + .06 * abs(sin(u * PI * 6)) : 0), mix(-.62, .78, min(1, v * 1.12))]; }, u => floor(u * 6.001) % 2 ? lin('#fff3dc') : lin('#e8503a'), { chapado: 1, dupla: 1, vira: true, brilho: .12 }); m.add(G.caixa, { de: '#7a4b30', ate: '#c98f5a' }, 0, .55, .1, 2.4, .1, .95); m.add(G.caixa, '#a06c4a', 0, .28, .1, 2.2, .5, .7);
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .57; m.add(G.caixa, { de: '#a87048', ate: '#e0ac70' }, a, .7, .2, .52, .18, .62, .2); for (let j = 0; j < 5; j++) m.add(G.copaZ, ['#ff7a3a', '#c05ab0', '#ffd24a', '#8fd05a'][i], a + (j % 3 - 1) * .15, .84 + (j > 2 ? .02 : 0), .08 + floor(j / 3) * .26, .1); } for (const a of [-.9, 0, .9]) o.col.push({ x: bx + a * cos(br), z: bz - a * sin(br), r: .6 }); o.bancos.push({ x: bx - sin(br) * .95, z: bz - cos(br) * .95, face: br, alt: 0, dePe: true }); },
  3(o) { // nove lençóis entre duas casas, um varal menor com roupa miúda e fumaça na chaminé que estava apagada
    const m = o.m, A = casaDe('bento').px(1.2, 1.9), B = casaDe('roxa').px(-1.0, 1.7), cordas = [[A, B, 3.05, 9], [casaDe('amarela').px(-1.4, 1.6), [-46.2, .2], 2.9, 5]];
    { const [x, z] = cordas[1][1]; o.em(x, z); m.add(G.cil6, { de: '#5a3a44', ate: '#a06c4a' }, 0, 1.5, 0, .08, 3, .08); m.add(G.caixa, '#a06c4a', 0, 2.88, 0, .5, .08, .08); o.col.push({ x, z, r: .25 }); }
    const COR = [['#ffffff', '#fff0dc'], ['#4f97c0', '#d8f0ff'], ['#ffd24a', '#fff6d8'], ['#fff6ea', '#ffc0c8'], ['#ff8f6a', '#fff0dc'], ['#9a7ad8', '#efe0ff'], ['#6abf8a', '#eaffd8']];
    cordas.forEach(([a, b, h, n], q) => { const X = b[0] - a[0], Z = b[1] - a[1], L = hypot(X, Z), ya = o.f(a[0], a[1]) + h, yb = o.f(b[0], b[1]) + h, y = k => mix(ya, yb, k) - sin(k * PI) * .3; o.livre(); m.add(tubo([0, .25, .5, .75, 1].map(k => [a[0] + X * k, y(k), a[1] + Z * k]), .016, .016, 10, 4), '#5a4060');
      for (let i = 0; i < n; i++) { const w = q ? .5 : L / n * (.8 + (i % 2) * .1), hh = q ? [.55, .42, .6, .35, .55][i] : [1.25, 1.1, 1.35, 1.0, 1.3, 1.15, 1.4, 1.05, 1.2][i], k0 = (i + .5) / n, c = COR[(i + q * 4) % 7], camisa = q && i % 2 === 0;
        sup(m, 4, 4, (u, v) => { const e = camisa && v > .7 ? 1.5 : 1, k = k0 + (u - .5) * w * e / L, f = (1 - v) * .1 * sin(u * 7 + i); return [a[0] + X * k - Z / L * f, y(k) - (1 - v) * hh, a[1] + Z * k + X / L * f]; }, (u, v) => camisa ? mc(c[0], c[1], v > .8 ? .8 : 0) : lin((i % 3 === 0 ? v < .3 : i % 3 === 1 ? floor(u * 4.01) % 2 : (floor(u * 4.01) + floor(v * 4.01)) % 2) ? c[0] : c[1]), { chapado: 1, dupla: 1, brilho: .16, vento: (u, v) => .001 + (1 - v) * .16 });
        for (const s of [-1, 1]) { const k = k0 + s * w * .4 / L; m.add(G.caixa, '#ffb84a', a[0] + X * k, y(k) + .02, a[1] + Z * k, .04, .12, .04); } } });
    { const [x, z] = casaDe('roxa').px(2.35, .9); o.em(x, z, .4); cesto(m, 0, 0, 0, .32, .34); m.add(G.copaZ, '#fff3e0', 0, .36, 0, .27, .14, .27); m.add(G.copaZ, '#ff8f6a', .12, .42, .05, .15, .1, .14); o.col.push({ x, z, r: .35 }); const [a, b] = casaDe('roxa').px(.1, 3.2); o.bancos.push({ x: a, z: b, face: casaDe('roxa').ry, alt: 0, dePe: true, de: 'zilda' }); }
    o.casa('roxa'); for (let i = 0; i < (window.MUNDO.Molde.fofo ? 0 : 10); i++) { const k = i / 9, s = .22 + .5 * sin((k * .8 + .12) * PI); m.add(G.copaZ, { de: '#d0a8b8', ate: '#fff4ea' }, .94 + k * k * 2 + sin(i * 2.1) * .16, 4.85 + k * 4.4, -.45 + sin(i * 1.7) * .22, s, s * .82, s, i, i * 2, 0, { brilho: .24, vento: .05 + k * .28, ventoTudo: 1 }); } },
  4(o) { // lampiões de lata, cada um na altura de quem pendurou (um quase no chão), e o cantinho da música
    const m = o.m, f = o.f; o.glow = []; const lata = (x, y, z, i, s = .13 + (i * 7 % 3) * .025) => { const c = ['#ffb84a', '#ff8f6a', '#ffd88a', '#7fe6d4'][i % 4]; m.add(G.cil6, { de: '#5f6a90', ate: '#c8d4ea' }, x, y, z, s, s * 2.1, s, 0, 0, 0, { mat: window.GRAFICO ? GRAFICO.MAT.liso : -1 }); m.add(G.cil6, c, x, y, z, s * 1.05, s * 1.15, s * 1.05, 0, .3, 0, { brilho: 1.15 }); o.glow.push({ x: x - PRACA[0], y: y - o.y0, z: z - PRACA[1], cor: c, tam: 1.5 + (i % 3) * .4, op: .42 }); };
    const L = [[[-56.3, -18.7], [-43.1, -4.0], 4.3, 10], [[-60.2, -8.9], [-44.9, -19.3], 4.2, 10]]; let n = 0; o.livre(); for (const [a, b, h, k] of L) { const ya = f(...a) + h, yb = f(...b) + h, p = t => [mix(a[0], b[0], t), mix(ya, yb, t) - sin(t * PI) * .75, mix(a[1], b[1], t)]; m.add(tubo([0, .2, .4, .6, .8, 1].map(p), .017, .017, 12, 3), '#4a3050'); for (let i = 1; i <= k; i++) { const q = p(i / (k + 1)), d = [.35, 1.0, .55, 1.35, .25, .8][(i + n) % 6]; m.add(G.caixa, '#4a3050', q[0], q[1] - d / 2, q[2], .014, d, .014); lata(q[0], q[1] - d - .15, q[2], i + n); } n += 3; }
    { const x = -54.4, z = -9.9, y = f(x, z); m.add(tubo([[x - .5, y, z], [x - .4, y + .75, z], [x - .1, y + .85, z], [x, y + .62, z]], .03, .02, 7, 5), '#a06c4a'); lata(x, y + .3, z, 2, .15); o.col.push({ x: x - .2, z, r: .35 }); } // a do Tatuzol: ilumina os pés
    // música: tapete, tambor de cabaça, rabeca de lata, garrafas afinadas, banquinhos
    const x = -47.1, z = -3.5, ry = PI + .3; o.em(x, z, ry); sup(m, 16, 3, (u, v) => { const a = u * 2 * PI; return [sin(a) * 1.75 * v, .05 + .02 * (1 - v), cos(a) * 1.15 * v]; }, (u, v) => lin(['#ffd98a', '#c4506a', '#3f97a6', '#ffe9c8'][min(3, floor(v * 3.99))]), { vira: true, chapado: 1 });
    m.add(G.torno([[.001, 0], [.2, .02], [.33, .22], [.26, .46], [.24, .56], [.001, .58]], 9), { de: '#a8522e', ate: '#ffb86a' }, -.95, .04, .1); m.add(G.cil6, '#4f97a0', -.95, .58, .1, .27, .06, .27); m.add(G.cil6, '#fff3dc', -.95, .62, .1, .22, .02, .22); for (const s of [-1, 1]) m.add(G.cil6, '#d9a268', -.95 + s * .1, .7, .15, .014, .34, .014, 1.2, s * .5);
    m.add(G.cil6, { de: '#8d9ac0', ate: '#dbe6fa' }, -.1, .5, -.38, .2, .42, .15, -.15, 0, 0, { mat: window.GRAFICO ? GRAFICO.MAT.liso : -1 }); m.add(G.cil6, '#8a4a30', -.1, 1.02, -.46, .028, .95, .028, -.15); m.add(G.caixa, '#d8486a', -.1, 1.5, -.53, .11, .16, .05, -.15); m.add(G.cil6, '#c98f5a', -.1, .15, -.33, .02, .3, .02, -.15); m.add(G.cil6, '#d9a268', .26, .55, -.3, .012, .9, .012, 0, 0, .35);
    for (const s of [-1, 1]) m.add(G.caixa, '#a06c4a', .95 + s * .6, .5, .05, .07, 1, .3); m.add(G.caixa, '#c98f5a', .95, 1.0, .05, 1.4, .06, .1); for (let i = 0; i < 6; i++) { const h = .2 + i * .035; m.add(G.torno([[.001, 0], [.06, 0], [.065, .6], [.02, .8], [.012, 1], [.012, 1.35]], 6), ['#4fc0a8', '#ffb84a', '#ff7f7a', '#7fb0ff', '#c09aff', '#a8dc6a'][i], .95 + (i - 2.5) * .2, .9 - h, .05, 1, h, 1, 0, 0, 0, { brilho: .35 }); }
    for (const [a, b] of [[-.95, -.62], [-.1, -.85], [.95, -.7]]) { m.add(G.cil6, { de: '#7a4b30', ate: '#d9a062' }, a, .23, b, .2, .42, .2); m.add(G.cil6, '#d8486a', a, .45, b, .21, .05, .21); o.bancos.push({ x: x + a * cos(ry) + b * sin(ry), z: z - a * sin(ry) + b * cos(ry), face: ry, alt: .47, musica: true }); } for (const [a, b, r] of [[-.95, .0, .45], [-.1, -.5, .4], [.95, 0, .45], [.5, 0, .35], [1.4, 0, .35]]) o.col.push({ x: x + a * cos(ry) + b * sin(ry), z: z - a * sin(ry) + b * cos(ry), r }); },
  5(o) { // casa da Rute: lamparina na porta, cortina ainda torta, banco, pão num pano e as lascas que cada um deixou
    const m = o.m; o.casa('rute'); for (const s of [-1, 1]) { m.add(G.caixa, '#ffc561', s * 1.19, 1.55, 1.6, .58, .74, .06, 0, 0, 0, { brilho: 1.7 }); jardineira(m, s * 1.19, 1.0, 1.84, .98, 2, s + 1); for (const q of [-1, 1]) m.add(G.caixa, { de: '#2f7f5a', ate: '#8fd89a' }, s * 1.19 + q * .46, 1.55, 1.66, .26, .82, .05, 0, q * .3); }
    m.add(G.caixa, '#ff9aa8', 1.05, 1.66, 1.64, .26, .56, .02, 0, 0, .16, { brilho: .5 }); m.add(G.caixa, '#ff9aa8', 1.4, 1.58, 1.64, .2, .66, .02, 0, 0, -.03, { brilho: .5 }); m.add(G.caixa, '#7a4b34', 1.19, 1.92, 1.66, .7, .035, .03, 0, 0, .13); for (const a of [-1.19]) { m.add(G.caixa, '#6d4058', a, 1.55, 1.64, .05, .74, .03); m.add(G.caixa, '#6d4058', a, 1.55, 1.64, .58, .05, .03); }
    m.add(tubo([[.62, 2.1, 1.6], [.66, 2.3, 1.85], [.72, 2.2, 2.05]], .03, .024, 5, 4), '#4a3a60'); lanterna(m, .72, 1.76, 2.05, .17, .36, '#ffb04a', { brilho: 1.9 });
    m.add(G.caixa, { de: '#7a4b30', ate: '#d9a062' }, -2.55, .44, 2.1, 1.7, .09, .5); for (const s of [-1, 1]) m.add(G.caixa, '#8a5236', -2.55 + s * .68, .2, 2.1, .1, .42, .42); m.add(G.caixa, { de: '#7a4b30', ate: '#d9a062' }, -2.55, .84, 1.88, 1.7, .22, .06, -.12); sup(m, 6, 3, (u, v) => [mix(-2.95, -2.15, u), v < .7 ? .495 : mix(.495, .3, (v - .7) / .3), mix(1.9, 2.37, min(1, v / .7))], u => floor(u * 6.001) % 2 ? lin('#d8486a') : lin('#fff3dc'), { vira: true, chapado: 1 }); m.add(G.esfM, { de: '#7a3a1e', ate: '#d98a42' }, -2.55, .58, 2.1, .24, .12, .15, 0, .3); for (const s of [-1, 1]) m.add(G.cone5, s > 0 ? '#d8486a' : '#fff3dc', -2.55 + s * .28, .57, 2.1, .13, .3, .1, 0, .3, s * 1.2);
    for (let i = 0; i < 7; i++) m.add(G.oct, { de: '#ff9a3a', ate: '#fff0c0' }, .15 + sin(i * 2.4) * .42, .47 + (i % 3) * .015, 2.1 + cos(i * 2.4) * .22, .035, .085, .03, .9, i, .4, { brilho: 1.5 }); // lascas no degrau
    const h = casaDe('rute'); for (let i = 0; i < 6; i++) { const [x, z] = h.px(sin(i * 1.4) * .22, 2.9 + i * .66); o.em(x, z, h.ry + i * .3); m.add(G.lajota, ['#cfa88e', '#bf9f8c', '#d9bca0'][i % 3], 0, .0, 0, .5, .07, .42); } for (let i = 0; i < 6; i++) { const [x, z] = h.px((i % 2 ? 1 : -1) * 1.0, 3.0 + floor(i / 2) * 1.2); o.em(x, z, i); moita(m, 0, .1, 0, .22, .16, .22); flor(m, i, .04, .27, .03, .11, .25); }
    for (const a of [-3.0, -2.1]) { const [x, z] = h.px(a, 2.1); o.col.push({ x, z, r: .42 }); } for (const a of [-3.15, -1.95]) { const [x, z] = h.px(a, 2.12); o.bancos.push({ x, z, face: h.ry, alt: .49 }); } }
};
// halos do nível 5: moram na nuvem do nível 4 (1 draw call para os dois) e só aparecem com mostrar5
function brilhoRute(f, y0) { const h = casaDe('rute'), y = f(h.x, h.z) - y0, q = (a, b, c, tam, op) => { const [x, z] = h.px(a, c); return { x: x - PRACA[0], y: y + b * h.s, z: z - PRACA[1], cor: '#ffb050', tam, op }; }; return [q(.72, 1.94, 2.15, 2.6, .6), q(-1.19, 1.55, 1.95, 2.6, .36), q(1.19, 1.55, 1.95, 2.6, .36), q(.15, .5, 2.2, 1.6, .4)]; }
function nivel(T_, n, chao) { // só o que o nível n acrescenta. Coloque o grupo em (x, chao(x,z), z) com rotação ry
  prepara(T_); semente = 100 + n; if (!NIVEIS[n]) return []; const o = naRua(chao); NIVEIS[n](o); const g = new T.Group(), a = o.m.malha(true); g.name = 'aconchego' + n; g.add(a); let mostrar5 = null;
  if (o.glow) { const k = o.glow.length, p = M.nuvem([...o.glow, ...brilhoRute(o.f, o.y0)]); p.geometry.setDrawRange(0, k); g.add(p); mostrar5 = v => p.geometry.setDrawRange(0, v ? 1e9 : k); }
  return [{ group: g, x: PRACA[0], z: PRACA[1], ry: 0, y: o.y0, colliders: o.col, bancos: o.bancos, mostrar5, luzes: (o.glow || []).filter(q => q.tam > .8 && lin(q.cor)[0] > lin(q.cor)[2] * 2).map(q => [q.x + PRACA[0], q.z + PRACA[1], q.tam * 1.4, q.op * .8]) }];
}
// atalho para o programador: cuida dos cinco níveis. ate(n) mostra até o nível n (com surgimento animado, a menos que agora=true)
function vila(T_, chao) {
  prepara(T_); const group = new T.Group(), pronto = {}; let ult = null, atual = 0;
  const v = { group, get nivel() { return atual; }, colliders: [], bancos: [], luzes: [],
    ate(n, agora) { n = lim(n | 0, 0, 5); for (let i = 1; i <= 5; i++) { if (i <= n && !pronto[i]) { const e = pronto[i] = nivel(T, i, chao)[0]; e.k = agora ? 1 : 0; e.group.position.set(e.x, e.y, e.z); group.add(e.group); } if (pronto[i]) pronto[i].group.visible = i <= n; } if (pronto[4]) pronto[4].mostrar5(n >= 5); atual = n; v.colliders.length = v.bancos.length = v.luzes.length = 0; for (let i = 1; i <= n; i++) { v.colliders.push(...pronto[i].colliders); v.bancos.push(...pronto[i].bancos); v.luzes.push(...pronto[i].luzes); } v.update(ult || 0); },
    update(t) { const dt = ult == null ? 0 : lim(t - ult, 0, .1); ult = t; for (const i in pronto) { const e = pronto[i]; e.k = min(1, e.k + dt / 1.1); const k = e.k; e.group.scale.y = k < 1 ? max(.001, 1 - Math.pow(1 - k, 3) + .12 * sin(k * PI)) : 1; } } }; return v;
}

// ================================================================ acessórios: medem o corpo com raios e se amarram nele
// ponto de fora do corpo em cada direção de um anel (centro, eixo); alisa buracos e ignora penas soltas
function anelNoCorpo(malhas, centro, eixo, cima, n, a0 = 0, a1 = 2 * PI, longe = 4, folga = 1.18) {
  const O = V(...centro), E = V(...eixo).normalize(), Y = V(...cima); Y.addScaledVector(E, -Y.dot(E)).normalize(); const X = Y.clone().cross(E), rc = new T.Raycaster(), rs = [], ds = [], total = abs(a1 - a0) > 6.2;
  for (let i = 0; i < n; i++) { const a = mix(a0, a1, total ? i / n : i / (n - 1)), d = Y.clone().multiplyScalar(cos(a)).addScaledVector(X, sin(a)); ds.push(d); rc.set(O.clone().addScaledVector(d, longe), d.clone().negate()); rc.far = longe; const h = rc.intersectObjects(malhas); rs.push(h.length ? longe - h[0].distance : 0); }
  const at = i => total ? (i + n) % n : lim(i, 0, n - 1), med = i => { const q = [-3, -2, -1, 0, 1, 2, 3].map(j => rs[at(i + j)]).filter(v => v > .02).sort((a, b) => a - b); return q[q.length >> 1] || .2; };
  let r = rs.map((v, i) => { const q = med(i); return v < q * .8 || v > q * folga ? q : v; }); for (let p = 0; p < 2; p++) r = r.map((v, i) => max(v * .985, (r[at(i - 1)] + v * 2 + r[at(i + 1)]) / 4));
  return { n, total, E, r, pos: ds.map((d, i) => O.clone().addScaledVector(d, r[i])), dir: ds };
}
const noAnel = (q, u) => { const f = q.total ? u * q.n : u * (q.n - 1), i = min(floor(f), q.total ? q.n - 1 : q.n - 2), k = f - i, j = q.total ? (i + 1) % q.n : i + 1; return [q.pos[i].clone().lerp(q.pos[j], k), q.dir[i].clone().lerp(q.dir[j], k).normalize()]; };
function correia(m, q, larg, esp, cor, cor2) { m.em(0, 0, 0); const pf = [[-.5, -.4], [-.46, 1], [-.3, 1.05], [.3, 1.05], [.46, 1], [.5, -.4]]; sup(m, q.n, 5, (u, v) => { const [p, d] = noAnel(q, u), f = v * 5, i = min(4, floor(f)), k = f - i; p.addScaledVector(q.E, mix(pf[i][0], pf[i + 1][0], k) * larg).addScaledVector(d, mix(pf[i][1], pf[i + 1][1], k) * esp); return [p.x, p.y, p.z]; }, (u, v) => lin(cor2 && v > .3 && v < .7 ? cor2 : cor), { vira: true }); }
// encosta a próxima peça na superfície: y local = para fora, z local = ao longo do eixo
function encosta(m, p, d, eixo, fora = 0) { const Y = d.clone(), Z = eixo.clone().addScaledVector(Y, -eixo.dot(Y)).normalize(), X = Y.clone().cross(Z); m.m.makeBasis(X, Y, Z).setPosition(p.clone().addScaledVector(d, fora)); return m; }
function geoVivo(m, pivo, verniz = .3) { const g = new T.BufferGeometry(), n = m.p.length / 3, p = new Float32Array(m.p), a = new Float32Array(n * 2), ix = new Uint16Array(n); for (let i = 0; i < n; i++) { p[i * 3] -= pivo.x; p[i * 3 + 1] -= pivo.y; p[i * 3 + 2] -= pivo.z; a[i * 2] = m.a[i * 2]; a[i * 2 + 1] = verniz; ix[i] = i; } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(m.c, 3)); g.setAttribute('aux', new T.BufferAttribute(a, 2)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.eterna = true; return g; }
const COURO = '#8a4526', COURO2 = '#c47a42', CORAL = '#f0604a', CREME = '#fff0d6', DOURO = '#ffc84a';
function laco(m, s) { // laço de fita vermelha: y local = para fora do corpo, x = lado
  const F = '#e0402f', F2 = '#8f1f2a'; for (const l of [-1, 1]) { m.add(G.esfM, { de: F2, ate: F }, l * .1 * s, .045 * s, 0, .1 * s, .042 * s, .068 * s, 0, l * .15, l * .3); m.add(G.esfM, F2, l * .15 * s, .052 * s, .012 * s, .04 * s, .028 * s, .062 * s, 0, l * .15, l * .3); sup(m, 1, 4, (u, v) => [l * (.02 + v * .1) * s, (.03 + .025 * sin(v * 4)) * s, (.03 + v * .2 + (u - .5) * l * .07 * (1 + v * .5)) * s], (u, v) => mc(F, F2, v * .6), { dupla: 1 }); } m.add(G.almofada, F, 0, .045 * s, 0, .07 * s, .06 * s, .065 * s); }
// babador que acompanha o peito. y0 topo, y1 barra, w meia largura; malhas do peito medidas pela frente
function babador(m, malhas, y0, y1, w, s, z0 = 4) {
  const N = 10, rc = new T.Raycaster(), larg = v => (v < .3 ? mix(.62, 1, ss(0, .3, v)) : sqrt(max(0, 1 - Math.pow(max(0, (v - .55) / .47), 2.6)))) * w, Zs = []; for (let j = 0; j <= N; j++) { const l = []; for (let i = 0; i <= N; i++) { const v = j / N; rc.set(V((i / N * 2 - 1) * larg(v), mix(y0, y1, v), z0), V(0, 0, -1)); rc.far = z0 + .3; const h = rc.intersectObjects(malhas); l.push(h.length ? h[0].point.z : null); } const meio = l[N / 2] == null ? (Zs[j - 1] ? Zs[j - 1][N / 2] : .3) : l[N / 2]; Zs.push(l.map((z, i) => { const x = (i / N * 2 - 1) * larg(j / N), piso = meio - x * x / w * .55; return z == null ? piso : max(min(z, meio + .02 * s), piso); })); }
  for (let p = 0; p < 2; p++) for (let j = 1; j < N; j++) for (let i = 0; i <= N; i++) Zs[j][i] = max(Zs[j][i], (Zs[j - 1][i] + Zs[j + 1][i]) / 2);
  const z = (u, v) => { const a = min(N - 1e-6, u * N), b = min(N - 1e-6, v * N), i = floor(a), j = floor(b), f = a - i, g = b - j; return mix(mix(Zs[j][i], Zs[j][i + 1], f), mix(Zs[j + 1][i], Zs[j + 1][i + 1], f), g) + (.022 + .05 * v * v) * s; }, P = (u, v, e = 0) => [(u * 2 - 1) * larg(v), mix(y0, y1, v), z(u, v) + e];
  sup(m, 14, 14, (u, v) => P(u, v), (u, v) => { const b = min(1, max(abs(u * 2 - 1), v * 1.02, 1 - v)); return b > .88 ? lin('#5a2a1e') : mc('#a04a2c', '#c06636', 1 - v); }, { dupla: 1, vira: true });
  const borda = t => { const k = t * 2 - 1, v = .06 + .9 * (1 - abs(k)); return [k < 0 ? .06 : .94, v]; }; for (let i = 0; i <= 20; i++) { const [u, v] = i < 8 ? [.07, .08 + i * .1] : i > 12 ? [.93, .08 + (20 - i) * .1] : [.07 + (i - 7) / 6 * .86, .93], q = P(u, v, .012 * s); m.add(G.caixa, CREME, q[0], q[1], q[2], (i < 8 || i > 12 ? .014 : .04) * s, (i < 8 || i > 12 ? .035 : .014) * s, .01 * s); }
  sup(m, 6, 4, (u, v) => { const q = P(.27 + u * .46, mix(.45, .8, v), .008 * s); q[2] += .03 * s * sin(u * PI) + .008 * s; return q; }, (u, v) => v < .2 ? lin(CREME) : lin('#7a3422'), { dupla: 1, vira: true }); // bolso, com colher de pau
  { const q = P(.56, .5, .03 * s); m.em(q[0], q[1], q[2], 0, s, 0, -.22); m.add(G.cil6, '#f0cc92', 0, .05, 0, .014, .2, .014); m.add(G.esfM, '#f6d8a4', 0, .16, .004, .045, .058, .018); m.em(0, 0, 0); }
  for (const l of [.06, .94]) { const q = P(l, .05, .02 * s); m.add(G.esfM, DOURO, q[0], q[1], q[2], .026 * s, .026 * s, .016 * s); } return { topo: l => P(l < 0 ? .06 : .94, .05), lado: l => P(l < 0 ? .02 : .98, .5) };
}
function concha(m, s) { for (let i = 0; i < 5; i++) { const r = .07 * Math.pow(.74, i); m.add(G.esfM, i % 2 ? '#ffd9c0' : { de: '#f2512f', ate: '#ffae90' }, .012 * sin(i * 2) * s, (.03 + i * .034) * s, 0, r * s, r * .72 * s, r * .92 * s, 0, 0, i * .12); } m.add(G.esfM, '#ffe9dc', .03 * s, .02 * s, .045 * s, .036 * s, .044 * s, .026 * s); }

function modeloAcessorio(parceiro, e, B) { // devolve [{osso, geo}] em repouso; guardado por parceiro e estágio
  const piv = B.corpo.p0.clone(), malha = (o, p) => { const q = new T.Mesh(o.userData.g0 || o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); q.position.copy(p); q.updateMatrixWorld(); return q; }, corpo = malha(B.corpo, piv), pc = B.cabeca ? piv.clone().add(B.cabeca.p0) : piv, cab = B.cabeca ? malha(B.cabeca, pc) : null, m = novo(), Y = V(0, 1, 0);
  if (parceiro === 'tatu') { // babador de couro: bolso com colher de pau, amarrado nas costas com um laço
    const A = [{ y0: .5, y1: .12, w: .27, s: 1.15, z: .1 }, { y0: 1.13, y1: .63, w: .27, s: 1.25, y: .84 }, { y0: .98, y1: .24, w: .64, s: 2.3, z: .28 }][e], b = babador(m, [corpo], A.y0, A.y1, A.w, A.s);
    if (e === 1) { const q = anelNoCorpo([corpo], [0, A.y, 0], [0, 1, .06], [0, 0, 1], 36, 0, 2 * PI, 3, 1.4); correia(m, q, .07, .024, COURO, COURO2); const [p, d] = noAnel(q, .5); encosta(m, p, d, V(0, -1, 0), .02); laco(m, 1.7);
      for (const l of [-1, 1]) { const q2 = anelNoCorpo([corpo], [l * .17, .95, 0], [1, 0, 0], [0, 1, 0], 22, -1.45, 1.7, 3, 1.4); correia(m, q2, .055, .02, COURO, COURO2); } }
    else { const q = anelNoCorpo([corpo], [0, e ? 1.05 : .44, A.z], [0, 0, 1], [0, 1, 0], 40, 0, 2 * PI, 4, 1.35); correia(m, q, .06 * A.s, .02 * A.s, COURO, COURO2); const [p, d] = noAnel(q, 0); encosta(m, p, d, V(0, 0, -1), .015 * A.s); laco(m, A.s * (e ? 1.1 : 1.25)); m.em(0, 0, 0);
      for (const l of [-1, 1]) { const a = b.lado(l), [p1] = noAnel(q, l < 0 ? .64 : .36), [p2] = noAnel(q, l < 0 ? .36 : .64), alvo = Math.sign(p1.x) === l ? p1 : p2; m.add(tubo([a, [mix(a[0], alvo.x, .5) + l * .03 * A.s, mix(a[1], alvo.y, .5), mix(a[2], alvo.z, .45)], [alvo.x, alvo.y, alvo.z]], .018 * A.s, .018 * A.s, 6, 5), COURO); } }
    return [{ osso: 'corpo', geo: geoVivo(m, piv) }]; }
  if (parceiro === 'lontra') { // bolsinha a tiracolo com janelinha e uma concha espiando
    const A = [{ c: [0, .36, .02], e: [.42, 0, .9], y: [0, 1, 0], u: .27, s: 1, k: [] }, { c: [0, .92, 0], e: [.72, .68, 0], y: [0, 0, 1], u: .735, s: 1.15, k: [] }, { c: [0, 1.08, .52], e: [.38, .1, .92], y: [0, 1, 0], u: .235, s: 1.9, k: ['pataFE', 'pataFD'] }][e], q = anelNoCorpo([corpo, ...A.k.map(n => malha(B[n], piv.clone().add(B[n].p0)))], A.c, A.e, A.y, 40, 0, 2 * PI, 3, 1.3), s = A.s; correia(m, q, .045 * s, .014 * s, COURO, COURO2);
    const [p, d] = noAnel(q, A.u); d.y = 0; d.normalize(); const Xl = Y.clone().cross(d); m.m.makeBasis(Xl, Y, d).setPosition(p.clone().addScaledVector(d, .06 * s).add(V(0, -.03 * s, 0))); const base = m.m.clone(), em = (x, y, z, k = 1, rz = 0) => m.m.copy(base).multiply(new T.Matrix4().compose(V(x * s, y * s, z * s), new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz)), V(k * s, k * s, k * s)));
    em(0, 0, 0); m.add(G.almofada, { de: COURO, ate: COURO2 }, 0, 0, 0, .25, .2, .11); m.add(G.caixaR, '#5a2c1c', 0, .092, 0, .2, .03, .075); m.add(G.toro, DOURO, 0, -.012, .056, .055, .055, .06); m.add(G.cil, '#ffe6b0', 0, -.012, .052, .052, .012, .052, PI / 2, 0, 0, { brilho: .45 }); m.add(G.caixa, DOURO, 0, -.012, .062, .1, .01, .01); m.add(G.caixa, DOURO, 0, -.012, .062, .01, .1, .01); for (const l of [-1, 1]) { m.add(G.esfM, DOURO, l * .105, .07, .04, .015); m.add(G.caixaR, '#3f97a6', l * .042, -.012, .066, .022, .075, .01, 0, l * .5, 0); }
    em(-.015, .085, .0, 1.15, .16); concha(m, 1); return [{ osso: 'corpo', geo: geoVivo(m, piv) }]; }
  // coruja: abafador de orelha, duas rolhas e um arco
  const A = [{ c: [0, .62, -.05], s: 1, a: 1.62, o: 'corpo' }, { c: [0, 1.52, .0], s: .84, a: 1.66, o: 'cabeca' }, { c: [0, .82, .13], s: 1.15, a: 1.62, o: 'cabeca' }][e], s = A.s, alvo = A.o === 'corpo' ? corpo : cab, q = anelNoCorpo([alvo], A.c, [0, 0, 1], [0, 1, 0], 25, -A.a, A.a, 3, 1.12);
  correia(m, q, .06 * s, .026 * s, COURO, CREME); for (const u of [0, 1]) { const [p, d] = noAnel(q, u); d.y *= .3; d.normalize(); encosta(m, p, d, V(0, 0, 1), .0); m.add(G.torno([[.001, 0], [.135, 0], [.16, .03], [.135, .065], [.001, .065]], 12), CORAL, 0, .01 * s, 0, s); m.add(G.torno([[.11, 0], [.122, .02], [.105, .15], [.09, .165], [.001, .165]], 12), { de: '#b87a48', ate: '#f0c88e' }, 0, .06 * s, 0, s); for (let i = 0; i < 7; i++) m.add(G.esfM, '#8a5230', sin(i * 2.4) * (.03 + i * .008) * s, .224 * s, cos(i * 2.4) * (.03 + i * .008) * s, .012 * s, .005 * s, .009 * s); m.add(G.toro, DOURO, 0, .12 * s, 0, .117 * s, .117 * s, .06 * s, PI / 2); }
  return [{ osso: A.o, geo: geoVivo(m, A.o === 'corpo' ? piv : pc) }];
}
const modelos = {};
function acessorio(T_, parceiro, estagio, grupo) { // devolve {malhas, tira()}. Usa o material do próprio bicho: clarão de dano e pulso valem para o acessório
  prepara(T_); const u = grupo.userData, B = u.bones; if (!B || !B.corpo || !['tatu', 'lontra', 'coruja'].includes(parceiro)) return null; if (u.acessorio) return u.acessorio; const e = lim(estagio | 0, 0, 2), k = parceiro + e, L = modelos[k] || (modelos[k] = modeloAcessorio(parceiro, e, B)), feitos = [];
  for (const q of L) { const o = new T.Mesh(q.geo, B.corpo.material); o.name = 'acessorio'; o.receiveShadow = true; o.castShadow = false; B[q.osso].add(o); feitos.push(o); }
  return u.acessorio = { malhas: feitos, tira() { for (const o of feitos) if (o.parent) o.parent.remove(o); delete u.acessorio; } };
}

// ================================================================ poses por cima do anim (chamar no lugar de anim)
// parceiro deitado no almofadão. o.acordado: olhos abertos (para conversar)
function deitar(g, t, o = {}) {
  const u = g.userData, b = u.bones; u.anim(t, 0, 'idle'); const r = sin(t * 1.5 + (g.id % 7)), pal = (n, x) => { if (b[n]) b[n].rotation.x = x; }; if (!o.acordado) { pal('palpS', .16); pal('palpI', -.08); if (b.boca) b.boca.visible = false; }
  const c = b.corpo, baixa = { tatu: .17, lontra: .15, coruja: .09 }[u.id] || .12; c.position.y = c.p0.y - baixa + r * .012; c.rotation.set(0, 0, 0);
  if (u.id === 'coruja') { c.rotation.set(.1, 0, r * .02); for (const n of ['peE', 'peD']) if (b[n]) b[n].position.y = b[n].p0.y - .1; b.raiz.scale.y *= .95; b.raiz.scale.x *= 1.05; b.raiz.scale.z *= 1.05; }
  else if (b.pataFE && b.cauda2) { for (const [n, x, z] of [['pataFE', -1.25, .25], ['pataFD', -1.25, -.25], ['pataTE', 1.1, .45], ['pataTD', 1.1, -.45]]) { b[n].rotation.set(x, 0, z); b[n].position.y = b[n].p0.y - .03; }
    b.cabeca.rotation.set((o.acordado ? .02 : .2) + r * .02, o.acordado ? sin(t * .6) * .12 : .12, .05); b.cabeca.position.y = b.cabeca.p0.y - (o.acordado ? .04 : .13); b.cauda.rotation.set(.12, .75, 0); b.cauda2.rotation.set(.1, .7, .1); }
}
// ao levantar: devolve as juntas que o anim não reposiciona sozinho
function levantar(g) { const b = g.userData.bones; for (const n in b) if (b[n].p0 && n !== 'raiz') { b[n].position.copy(b[n].p0); b[n].rotation.set(0, 0, 0); } }
// pessoa sentada; alt: altura do assento (campo alt de bancos). O grupo fica no chão, na posição do banco
function sentar(g, t, alt = .46, estado = 'idle') { const u = g.userData, b = u.bones; u.anim(t, 0, estado); if (!b || !b.quadril) return; const s = b.raiz.scale.y || 1; b.quadril.position.y = alt / s + .09; for (const [n, l] of [['E', 1], ['D', -1]]) { b['coxa' + n].rotation.set(-1.42, 0, l * .1); b['canela' + n].rotation.x = 1.36 + .08 * l * sin(t * .8); } }

// ================================================================ personagem inteiro em um draw call: as peças viram ossos de uma malha só
// o esqueleto e o anim continuam os mesmos. Devolve {malha, desliga()}. Prender o acessório antes; não usar junto com troca de detalhe
function umaMalha(T_, g) {
  prepara(T_); const pecas = [], L = new T.Layers(), donos = []; g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) { donos.push([o, o.layers.mask]); if (o.layers.test(L)) pecas.push(o); } }); if (!pecas.length) return null;
  let nv = 0, ni = 0; const G0 = pecas.map(o => o.userData.g0 || o.geometry); for (const q of G0) { nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), A = new Float32Array(nv * 2), S = new Uint16Array(nv * 4), W = new Float32Array(nv * 4), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, k = 0;
  G0.forEach((q, i) => { const n = q.attributes.position.count, a = q.attributes; for (const [d, s, w] of [[P, a.position, 3], [N, a.normal, 3], [C, a.color, 3], [A, a.aux, 2]]) if (s) d.set(s.array.subarray(0, n * w), v * w); for (let j = 0; j < n; j++) { S[(v + j) * 4] = i; W[(v + j) * 4] = 1; } const ix = q.index; for (let j = 0, z = ix ? ix.count : n; j < z; j++) I[k++] = v + (ix ? ix.array[j] : j); v += n; });
  const geo = new T.BufferGeometry(); for (const [n, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['aux', A, 2], ['skinIndex', S, 4], ['skinWeight', W, 4]]) geo.setAttribute(n, new T.BufferAttribute(a, w)); geo.setIndex(new T.BufferAttribute(I, 1));
  const m0 = pecas[0].material, mat = m0.clone(); mat.onBeforeCompile = m0.onBeforeCompile; mat.skinning = true; const o = new T.SkinnedMesh(geo, mat), esq = new T.Skeleton(pecas, pecas.map(() => new T.Matrix4())), atualiza = esq.update;
  esq.update = function () { atualiza.call(this); const m = this.boneMatrices; pecas.forEach((p, i) => { let q = p, ve = true; while (q && q !== g) { if (!q.visible) ve = false; q = q.parent; } if (!ve) for (let j = 0; j < 16; j++) m[i * 16 + j] = 0; }); };
  o.bind(esq, new T.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.name = 'umaMalha'; g.add(o); for (const [p] of donos) p.layers.mask = 0;
  return { malha: o, desliga() { g.remove(o); for (const [p, l] of donos) p.layers.mask = l; geo.dispose(); mat.dispose(); if (esq.boneTexture) esq.boneTexture.dispose(); } };
}

return { interior, mural, moeda, papel, canto, nivel, vila, fachada, acessorio, deitar, levantar, sentar, umaMalha, pao: (T_, tipo) => { prepara(T_); const m = novo(); pao(m, tipo, 0, 0, 0, 1); return m.malha(); }, casa: casaDe, ids: ['padaria', 'repouso', 'oficina'], cantos: ['vaso', 'folhas', 'pedra'] };
})();

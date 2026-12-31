/* Faísca, Capítulo 1: laço principal, câmera, passeio, cenas e progresso.
   Ordem dos scripts: story, balance, music, creatures, people, cave, save, world, town, battle, ui, game.
   J é o objeto partilhado com battle.js e ui.js. Todo tempo passa por step(dt): nada depende de setTimeout. */
(() => {
'use strict';
const $ = i => document.getElementById(i), T = window.THREE, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const falha = m => { $('play').textContent = m; $('titulo').hidden = false; if ($('intro')) $('intro').hidden = true; }, respira = () => new Promise(r => { let ok = 0; const f = () => { if (!ok) { ok = 1; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });
// o trabalho pesado da abertura vai para os outros núcleos do aparelho; o que não voltar é feito aqui mesmo
let prontos_ = 0; // quantos já acordaram: eles só arrancam enquanto a página respira
function forja(arquivo, pedidos, recebe) { return new Promise(fim => { let w = null, faltam = Array.isArray(pedidos) ? pedidos.length : 1, relogio = 0; const acaba = () => { clearTimeout(relogio); if (w) w.terminate(); w = null; fim(); }, vigia = ms => { clearTimeout(relogio); relogio = setTimeout(acaba, ms); };
  if (!faltam) return fim(); try { const s = document.querySelector('script[src*="' + arquivo + '"]'); w = new Worker(s.src); w.onerror = () => { prontos_++; acaba(); }; w.onmessage = e => { vigia(9000); if (!e.data) return prontos_++; recebe(e.data[0], e.data[1]); if (--faltam <= 0) acaba(); }; w.postMessage(pedidos); vigia(4000); /* quem não acordar em 4 s não vem */ } catch (e) { prontos_++; acaba(); } }); }
const NOVOS = ['ninamba0', 'grilampo0', 'panelejo0', 'lesmalume0', 'tracolha0'];
// modelos primeiro, um por quadro, para a barra andar de verdade
async function carregar() {
  const P = window.PEOPLE, gente = P && P.preload ? ['dalva', ...STORY.npcs.concat(...STORY.escolhas.map(e => e.npcs)).map(n => n.id).filter(i => (P.ids || []).includes(i))] : [], bichos = [['tatu', 0], ['coruja', 0], ['lontra', 0], ['tamandua', 0], ['dinora', 0], ['vesper', 0], ['ecoante', 0]], total = gente.length * 2 + bichos.length + NOVOS.length + 7; let n = 0;
  { const passo = () => UI.carregando((n += 1) / total), G = window.GRAFICO, pessoa = (id, d) => { P.recebe(id, d); passo(); }, chave = ([id, e]) => id + (e | 0), lado = k => gente.filter((_, i) => i % 2 === k);
    const modelos = Promise.all([forja('grafico.js', 1, (_, d) => G.recebe(d)), forja('people.js', lado(0), pessoa), forja('people.js', lado(1), pessoa), forja('creatures.js', bichos.map(chave), (id, d) => { CREATURES.recebe(id, d); }), forja('creatures2.js', NOVOS, (id, d) => { CREATURES.recebe(id, d); })]);
    for (const t0 = performance.now(); prontos_ < 5 && performance.now() - t0 < 700;) await new Promise(r => setTimeout(r, 8)); return iniciar(() => modelos.then(elenco)); }
  async function elenco() {
  const min_ = Math.min; let pausa = performance.now();
  for (const id of gente) { try { P.preload(T, id); } catch (e) { console.warn(e); } UI.carregando(min_(n += 1, total) / total); if (performance.now() - pausa > 30) { await respira(); pausa = performance.now(); } }
  for (const [id, e] of bichos) { if (CREATURES.preload) CREATURES.preload(T, id, e); UI.carregando(++n / total); if (performance.now() - pausa > 30) { await respira(); pausa = performance.now(); } }
  for (const k of NOVOS) { CREATURES.preload(T, k.slice(0, -1), 0); UI.carregando(++n / total); await respira(); }
  if (window.TOWN) { const g = CREATURES.make(T, 'tatu', 0); TOWN.acessorio(T, 'tatu', 0, g); if (g.userData.dispose) g.userData.dispose(); UI.carregando(++n / total); await respira(); } // medir o corpo do Tatuzol é o mais demorado
  UI.carregando(n / total, 'Acendendo Beira-Funda…'); await respira(); } }
if (!T) falha('Sem conexão com a biblioteca 3D. Recarregue.'); else carregar().catch(e => { console.error(e); falha('Este aparelho não abriu o 3D'); });

async function iniciar(elenco) { // elenco(): espera os modelos que os outros núcleos estão fazendo
const { sin, cos, abs, min, max, PI, hypot, atan2, floor, round } = Math;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const giro = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * min(1, k); };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cru = h => new T.Color(h), linC = h => new T.Color(h).convertSRGBToLinear();
const S = SALVO.carregar(), BICHOS = CREATURES.ids; let gTam = null; const B = BALANCE, ORD = STORY.flags, W = B.town, VT = STORY.town;

// ================================================================ renderizador e luz global
const ren = new T.WebGLRenderer({ antialias: !(window.GRAFICO && self.WebGL2RenderingContext) /* o acabamento já suaviza as bordas */, powerPreference: 'high-performance' });
let pr = min(self.devicePixelRatio || 1, 2); ren.setPixelRatio(pr); ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1;
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.info.autoReset = false;
if (window.GRAFICO) GRAFICO.criar(T, ren); document.body.prepend(ren.domElement); const cv = ren.domElement;
const sc = new T.Scene(); sc.fog = new T.Fog(0xffffff, 30, 100); const cam = new T.PerspectiveCamera(55, 1, .12, 330);
let retrato = true, vs = 0, hs = 0, hsAlvo = 0; // hs: desvio para a esquerda, na luta em paisagem; vs: quanto a imagem sobe para dar lugar ao painel de baixo
function projetar() { cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = -vs; cam.projectionMatrix.elements[8] = hs; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
function sobraTela() { // quantos pontos da tela o iOS deixou de fora da página (só no iPhone, aberto pelo ícone)
  if (navigator.standalone !== true || !/iPhone/.test(navigator.userAgent)) return 0; const a = max(screen.width, screen.height), b = min(screen.width, screen.height), pe = innerWidth < innerHeight, f = (pe ? a : b) - innerHeight; return abs(innerWidth - (pe ? b : a)) < 2 && f > 12 && f < 100 ? f : 0; }
let altV = 0, folgaV = 0; setInterval(() => { if (altV !== innerHeight || self.FALTA !== sobraTela()) tamanho(); }, 1000); // o iOS às vezes muda a altura sem avisar
function tamanho() { altV = innerHeight; const f = self.FALTA = sobraTela(), rz = document.documentElement; rz.style.setProperty('--falta', f + 'px'); if (f > folgaV) { folgaV = f; rz.style.setProperty('--folga', f + 'px'); rz.classList.add('falta'); } /* a folga nunca sai: é ela que faz o iOS devolver a altura cheia; tirar traz a faixa de volta e a tela fica pulando */ const w = innerWidth, h = innerHeight + f; ren.setSize(w, h, false); cam.aspect = w / h; retrato = w < h; MUNDO.U.largo = !retrato; cam.fov = retrato ? 60 : 46; MUNDO.U.esc.value = h * pr * .5 / Math.tan(cam.fov * PI / 360); projetar(); }
addEventListener('resize', tamanho);
const hemi = new T.HemisphereLight(0xffffff, 0xffffff, .8), sol = new T.DirectionalLight(0xffffff, 2.4), solDir = V(.62, .62, .34).normalize(), solA = V(0, 1, 0).cross(solDir).normalize(), solB = V().crossVectors(solDir, solA), alvoS = V();
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 }); sol.shadow.bias = -.0005; sol.shadow.normalBias = .035;
const luzP = new T.PointLight(0xffa050, .6, 7, 2), luzE = new T.PointLight(0xffffff, 0, 14, 2);
{ const s = sol.shadow, f = s.updateMatrices; s.updateMatrices = function (l) { cam.layers.enable(3); f.call(s, l); }; sc.onBeforeRender = () => cam.layers.disable(3); }
sc.add(hemi, sol, sol.target, luzP, luzE); // o número de luzes nunca muda: evita recompilar

// ---------------------------------------------------------------- clima: cores que deslizam de uma região para outra
const CLIMAS = {
  vila: { topo: '#2c2a78', meio: '#a5588f', hor: '#ff9e74', nev: '#c98a9a', sol: '#ffb478', hc: '#a494ff', hg: '#7a5a5c', n0: 34, n1: 135, ps: 2.25, ph: .66, est: .16 },
  floresta: { topo: '#25346f', meio: '#6f6aa8', hor: '#f2b08f', nev: '#a59bb4', sol: '#ffd6a0', hc: '#a9bdff', hg: '#3f6f5c', n0: 26, n1: 100, ps: 2.15, ph: .74, est: .15 },
  corrompida: { topo: '#1b1648', meio: '#5f3480', hor: '#ea6f80', nev: '#7e4a80', sol: '#ffbfa0', hc: '#a99bff', hg: '#54406a', n0: 17, n1: 80, ps: 1.95, ph: .8, est: .3 },
  torre: { topo: '#16113f', meio: '#5d3486', hor: '#ff935c', nev: '#94558a', sol: '#ffb486', hc: '#b99cff', hg: '#5b4470', n0: 26, n1: 105, ps: 2.2, ph: .78, est: .4 },
  noite: { topo: '#080b2a', meio: '#1d2c6a', hor: '#5367ad', nev: '#3a4889', sol: '#a9c2ff', hc: '#8ea6ff', hg: '#6b5440', n0: 26, n1: 108, ps: 1.15, ph: .66, est: 1 },
  apagada: { topo: '#05071d', meio: '#0f1a45', hor: '#22315f', nev: '#17214c', sol: '#8fa8f0', hc: '#6f86e0', hg: '#2f2c44', n0: 22, n1: 104, ps: .55, ph: .36, est: 1 },
  varal: { topo: '#6a5a9a', meio: '#a48fc4', hor: '#e8c8d0', nev: '#8f7fb4', sol: '#ffe9d4', hc: '#d8d0ff', hg: '#7a5f86', n0: 34, n1: 130, ps: .98, ph: .74, est: 0 },
  remanso: { topo: '#3a3068', meio: '#7a5a86', hor: '#d8a088', nev: '#a07a88', sol: '#ffe0b0', hc: '#d8c8ff', hg: '#a07850', n0: 24, n1: 92, ps: .84, ph: .7, est: 0 },
  subida: { topo: '#1c2358', meio: '#3f4c90', hor: '#8fa6dc', nev: '#5a68a8', sol: '#d8e4ff', hc: '#b0c0ff', hg: '#56689c', n0: 22, n1: 84, ps: .9, ph: .7, est: 0 },
  varalN: { topo: '#2a2658', meio: '#4a4488', hor: '#8f86b8', nev: '#4a4684', sol: '#c4ccff', hc: '#a9b0ff', hg: '#4c4470', n0: 30, n1: 120, ps: .5, ph: .56, est: 0 },
  gruta: { topo: '#141a4a', meio: '#141a4a', hor: '#141a4a', nev: '#141a4a', sol: '#cfe6ff', hc: '#8fa8ff', hg: '#1f7f8c', n0: 15, n1: 66, ps: 1.35, ph: .7, est: 0 }
};
for (const k in CLIMAS) { const c = CLIMAS[k]; for (const q of ['topo', 'meio', 'hor', 'nev']) c[q] = cru(c[q]); for (const q of ['sol', 'hc', 'hg']) c[q] = linC(c[q]); }
const ceuU = { t: MUNDO.U.t, topo: { value: cru('#33307c') }, meio: { value: cru('#b9608f') }, hor: { value: cru('#ffa673') }, est: { value: .1 }, fio: MUNDO.U.festa };
const ceu = new T.Mesh(new T.SphereGeometry(210, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: ceuU,
  vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 p;uniform float t,est,fio;uniform vec3 topo,meio,hor;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  vec2 nuv(float az,float y){return vec2(n(vec2(az*5.+t*.003,3.))*.55+n(vec2(az*13.,y*17.+7.))*.3+n(vec2(az*31.,y*42.))*.15,.1+.2*n(vec2(az*2.6+9.,1.)));}
  void main(){vec3 q=normalize(p);float y=q.y;vec3 c=mix(hor,meio,smoothstep(0.,.26,y));c=mix(c,topo,smoothstep(.16,.62,y));
  vec3 s=normalize(vec3(.93,.13,.27));float d=max(dot(q,s),0.),dia=1.-smoothstep(.5,1.,est);c+=(hor*.6+.1)*pow(d,10.)*.55*dia;c+=(hor*.5+vec3(.12,.05,0.))*pow(d,160.)*.3*dia;c=mix(c,vec3(1.,.95,.8),smoothstep(.9974,.9981,d)*dia);
  vec3 l=normalize(vec3(-.35,.5,.62));float m=dot(q,l);c=mix(c,vec3(.93,.95,1.),smoothstep(.9965,.9972,m)*(1.-smoothstep(.9962,.997,dot(q,normalize(vec3(-.31,.52,.63)))))*(1.-dia));c+=vec3(.3,.36,.6)*pow(max(m,0.),60.)*.5*(1.-dia);
  vec2 w=q.xz/(abs(y)+.16);if(y>.015){vec2 b=w*vec2(1.,1.5)*1.15+vec2(t*.006,2.);b+=.55*vec2(n(b*1.7),n(b*1.7+9.));vec2 ls=normalize(vec2(.93,.27))*.16;float k=n(b)*.52+n(b*2.3)*.26+n(b*5.1)*.14+n(b*11.)*.08,k2=n(b+ls)*.52+n(b*2.3+ls*2.3)*.26+.11;float al=smoothstep(.47,.74,k)*smoothstep(.015,.2,y)*(.86-.45*est),lz=clamp(.5+(k-k2)*3.2,0.,1.);
  vec3 so=mix(meio,topo,.55)*.78,ac=mix(hor*1.12,vec3(1.,.9,.78),.22+.4*pow(d,4.)*dia);c=mix(c,mix(so,ac,lz*(.45+.55*pow(d,1.5)))+ac*pow(d,30.)*(1.-al)*.12*dia,al);}
  float az=atan(q.x,q.z);vec2 nv=nuv(az,y);float em=smoothstep(2.5,3.14159,abs(az))*.5;if(em>0.)nv=mix(nv,nuv(az-sign(az)*6.283185,y),em);float nb=nv.x,tp=nv.y,cu=smoothstep(-.02,.17,nb-.44+(tp-y)*1.7)*smoothstep(.015,.09,y)*smoothstep(tp+.16,tp-.02,y);float lu=clamp(.5+(nb-.5)*1.6+(y-tp)*2.6+.35*q.x,0.,1.);c=mix(c,mix(mix(meio,topo,.35)*.95,hor*1.04+vec3(.05,.06,.06),lu),cu*(.72-.45*est));
  vec2 g=floor(w*26.),gf=fract(w*26.)-.5-(vec2(h(floor(w*26.)+7.),h(floor(w*26.)+13.))-.5)*.6;float e=step(.955,h(g))*smoothstep(.17,.02,length(gf))*(.6+h(g+5.));c+=e*est*smoothstep(.1,.4,y)*(.5+.5*sin(t*1.5+h(g+3.)*40.))*vec3(.9,.95,1.);
  float f=sin(w.x*.8+sin(w.y*.6+t*.05)*1.8);c+=vec3(1.,.72,.35)*smoothstep(.985,1.,f)*smoothstep(.1,.5,y)*(.05+.25*fio);gl_FragColor=vec4(c,1.);}` }));
ceu.renderOrder = -2; sc.add(ceu);
let climaAlvo = CLIMAS.vila;
function clima(k) { // aproxima o clima atual do alvo
  const a = climaAlvo, U = MUNDO.U; ceuU.topo.value.lerp(a.topo, k); ceuU.meio.value.lerp(a.meio, k); ceuU.hor.value.lerp(a.hor, k); ceuU.est.value += (a.est - ceuU.est.value) * k;
  sc.fog.color.lerp(a.nev, k); sc.fog.near += (a.n0 - sc.fog.near) * k; sc.fog.far += (a.n1 - sc.fog.far) * k;
  sol.color.lerp(a.sol, k); sol.intensity += (a.ps - sol.intensity) * k; hemi.color.lerp(a.hc, k); hemi.groundColor.lerp(a.hg, k); hemi.intensity += (a.ph - hemi.intensity) * k;
  U.nevoaC.value.copy(sc.fog.color); U.nevoa.value.set(sc.fog.near, sc.fog.far); U.rim.value.copy(hemi.color).multiplyScalar(.34); if (window.GRAFICO) { const g = GRAFICO.U, f = R === mundo ? 1 : 0; g.gCeu.value.copy(hemi.color).multiplyScalar(hemi.intensity * .62); g.gHor.value.copy(sc.fog.color).multiplyScalar(hemi.intensity * .62); g.gSolC.value.copy(sol.color).multiplyScalar(sol.intensity * .42); g.gK.value.set(f, f, f * mix(1.5, .62, lim((sol.intensity - .6) / 1.5)), 0); }
}

// ================================================================ mundo e elenco
const leves = new Map(), meios = new Map(), vultos = new Map(); // vultos: só para a sombra
MUNDO.Molde.oco = true; const mundo = MUNDO.criar(T, MUNDO.U.t); MUNDO.Molde.oco = false; sc.add(mundo.grupo); let caverna = null, casa = null, R = mundo; // R: espaço ativo (fora, gruta ou uma casa da vila)
const J = window.JOGO = { T, ren, sc, cam, S, B, mundo, V, lim, mix, ss, giro, linC, calmo, luzE, get R() { return R; }, get t() { return t; }, vel: 1, lento: 1 };
const FX = J.FX = EFEITOS.criar(J); tamanho();
// único lugar que cria gente: usa people.js quando ele existir
function pessoa(id) { let g = null; if (BICHOS.includes(id)) { g = CREATURES.make(T, id, 0); g.userData.id = id; return g; } if (window.PEOPLE) try { g = PEOPLE.make(T, id); } catch (e) { console.warn('people.js', id, e); } if (!g) g = MUNDO.pessoa(T, id); g.userData.id = id; g.userData.pessoa = true; g.userData.modelo = window.PEOPLE ? 'people' : 'mundo'; return g; } J.pessoa = pessoa;
await elenco(); if (window.GRAFICO) GRAFICO.enche();
const heroi = sombraLeve(pessoa('dalva')); sc.add(heroi); J.heroi = heroi;
const nivelFlag = f => f == null ? -1 : ORD.indexOf(f), jaFoi = f => nivelFlag(S.flag) >= nivelFlag(f); J.jaFoi = jaFoi;
const INIM = { mariflux: 'Mariflux', gotejo: 'Gotejo', brasouro: 'Brasouro', grilampo: 'Grilampo', panelejo: 'Panelejo', lesmalume: 'Lesmalume' }, NOMES = id => STORY.chars[id] ? STORY.chars[id].name : INIM[id] || id; J.nome = NOMES;
// criaturas reaproveitadas: cria uma vez, esconde quando não usa
const reserva = {};
function veste(g, id, e) { // acessório da oficina: vale no mapa, na luta, nos retratos e em cada evolução
  if (!window.TOWN || !B.partners[id]) return; const a = g.userData.acessorio, tem = S.vila.oficina.includes('ac_' + id); if (tem === !!a) return; const j = g.userData.junta; if (j) j.desliga(); if (tem) TOWN.acessorio(T, id, e, g); else a.tira(); if (j) fundir(g, true); }
function pegar(id, e = 0) { const l = reserva[id + e] || (reserva[id + e] = []), g = l.pop() || sombraLeve(CREATURES.make(T, id, e)); g.visible = true; detalhe(g, false); g.scale.setScalar(1); g.rotation.set(0, 0, 0); g.userData.flash = 0; g.userData.festa = 0; veste(g, id, e); if (/^(tatu|coruja|lontra|tamandua|mariflux)$/.test(id)) fundir(g, true); /* pelo também nas formas evoluídas e em quem ainda vai entrar no grupo */ sc.add(g); return g; }
function largar(g) { if (!g) return; g.visible = false; sc.remove(g); const k = g.userData.id + (g.userData.stage || 0), l = reserva[k] || (reserva[k] = []); if (!l.includes(g)) l.push(g); }
J.pegar = pegar; J.largar = largar; const altura = g => g.userData.fly ? g.userData.hover || 0 : 0; J.altura = altura;
const inteiro = g => { fundir(g, true); return g; }; // quem anda junto é desenhado de uma vez só
const equipe = []; // {id, g, x, z, face, mv}: quem anda atrás de Dalva
function sincEquipe() {
  const ordem = [S.lead, ...S.membros.map(m => m.id).filter(i => i !== S.lead)];
  for (let i = equipe.length; i--;) if (!ordem.includes(equipe[i].id)) { largar(equipe[i].g); equipe.splice(i, 1); }
  for (const id of ordem) if (!equipe.some(e => e.id === id)) equipe.push({ id, g: inteiro(pegar(id)), x: px - 1, z: pz + 1, y: null, face: 0, mv: 0 });
  equipe.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
}
const membro = id => S.membros.find(m => m.id === id), disposto = id => { const m = membro(id); return !!m && m.hp > 0; }; J.membro = membro;
const achados = () => S.baus.filter(i => STORY.achados.itens[i]).length; J.achados = achados;
// o que as regras da vila precisam saber do salvamento
const ctxV = () => ({ flag: S.flag, lutas: S.lutas, membros: S.membros.map(m => m.id), itens: S.itens, pocket: 0, missoes: Object.keys(S.lados).filter(k => S.lados[k].f).length, mudos: S.mudos });
const bonus = () => B.teamBonus({ town: W.paraBonus(S.vila, ctxV()), fireflies: S.luzes.length, missions: Object.keys(S.lados).filter(k => S.lados[k].f), codex: S.codexPronto, finds: achados(), twin: S.baus.includes('toca'), lamps: S.mudos.length }); J.bonus = bonus; J.ctxVila = () => { const c = ctxV(); c.pocket = bonus().pocket; return c; }; J.nivelVila = () => W.nivel(S.vila, ctxV());
const vidaMax = m => B.maxHp(m.id, S.lv, 0, m.bond, bonus()); J.vidaMax = vidaMax;
const npcs = {}; const VIZINHOS = STORY.npcs.concat(STORY.escolhas[0].npcs, STORY.escolhas[2].npcs).filter(n => ['poco', 'funda', 'varal', 'remanso'].includes(n.region) && n.id !== 'ninamba'), falaDe = id => STORY.npcs.find(n => n.id === id) || STORY.escolhas[S.escolha == null ? 2 : S.escolha].npcs.find(n => n.id === id);
for (const n of VIZINHOS) { const g = sombraLeve(pessoa(n.id)), p = mundo.npcs[n.id]; g.visible = false; sc.add(g); npcs[n.id] = { id: n.id, g, x: p ? p[0] : 0, z: p ? p[1] : 0, face: p ? p[2] : 0, base: p ? [p[0], p[1], p[2]] : null, r: 'gruta', visivel: false, fala: 0 }; }
let gNin = null, gTra = null, gVesper = null, gEcoante = null, gCoruja = null, gLontra = null;
// versão leve de um modelo, para quando está longe: junta vértices vizinhos que olham para o mesmo lado
function leve(geo, q = .05) {
  const memo = q < .04 ? meios : q > .06 ? vultos : leves; if (memo.has(geo)) return memo.get(geo); const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, K = q < .04 && geo.attributes.color, tom = i => K ? round(K.getX(i) * 5) * 100 + round(K.getY(i) * 5) * 10 + round(K.getZ(i) * 5) : ''; let o = geo;
  if (I && I.count > 900) { const m = new Map(), rep = new Uint32Array(P.count), ix = []; for (let i = 0; i < P.count; i++) { const k = round(P.getX(i) / q) + ',' + round(P.getY(i) / q) + ',' + round(P.getZ(i) / q) + ',' + (N.getX(i) > 0) + (N.getY(i) > 0) + (N.getZ(i) > 0) + tom(i); if (!m.has(k)) m.set(k, i); rep[i] = m.get(k); } for (let i = 0; i < I.count; i += 3) { const a = rep[I.getX(i)], b = rep[I.getX(i + 1)], c = rep[I.getX(i + 2)]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
    o = new T.BufferGeometry(); for (const k in geo.attributes) o.setAttribute(k, geo.attributes[k]); o.setIndex(ix); o.boundingSphere = geo.boundingSphere; } memo.set(geo, o); if (memo === leves) memo.set(o, o); return o; }
// a sombra usa a versão leve: ela mora na camada 3, que a câmera só enxerga durante o desenho da sombra
function sombraLeve(g) { const l = []; g.traverse(o => { if (o.isMesh && o.castShadow) l.push(o); }); for (const o of l) { const p = new T.Mesh(leve(o.geometry, .08), o.material); p.castShadow = true; p.layers.set(3); o.castShadow = false; o.add(p); } return g; }
// personagem inteiro em uma chamada de desenho (TOWN.umaMalha): os três níveis de detalhe e a sombra dividem os mesmos vértices e só trocam a lista de triângulos
const fundidos = []; let simples_ = false;
function fundir(g, todos) {
  if (!window.TOWN || g.userData.junta) return; if (todos) { detalhe(g, 'meio'); detalhe(g, true); } detalhe(g, false); const pecas = []; g.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && (o.layers.mask & 1)) pecas.push(o); }); const f = TOWN.umaMalha(T, g); if (!f) return; const m = f.malha, cheia = m.geometry, h = g.userData.height || 1.6;
  const corta = pega => { const ix = []; let v = 0; for (const o of pecas) { const q = pega(o), n = (o.userData.g0 || o.geometry).attributes.position.count, i = q && q.index; if (i) for (let k = 0; k < i.count; k++) ix.push(v + i.getX(k)); else if (q) for (let k = 0; k < n; k++) ix.push(v + k); v += n; } const c = new T.BufferGeometry(); for (const k in cheia.attributes) c.setAttribute(k, cheia.attributes[k]); c.setIndex(ix); c.boundingSphere = new T.Sphere(V(0, h * .5, 0), max(1.7, h * 1.1)); return c; };
  cheia.boundingSphere = new T.Sphere(V(0, h * .5, 0), max(1.7, h * 1.1)); const meio = todos && corta(o => o.userData.gm), longe = todos && corta(o => o.userData.g1), vulto = corta(o => { const q = o.children.find(k => k.isMesh && k.castShadow && !pecas.includes(k)); return q && q.geometry; }), p = new T.SkinnedMesh(vulto, m.material); p.bind(m.skeleton, m.bindMatrix); p.castShadow = true; p.layers.set(3); m.castShadow = false; m.frustumCulled = p.frustumCulled = !!todos; g.add(p); let pelo = null; if (todos && window.GRAFICO && GRAFICO.temPelo && /^(tatu|lontra|coruja|tamandua|mariflux)$/.test(g.userData.id)) { const nao = pecas.map(o => /palp|boca|sob|olho|acess|asa.*|antena/i.test(o.name)); pelo = GRAFICO.pelagem(T, m, meio, nao, pecas.map(o => /cabeca|focinho|pata|mao|pe[ED]|orelha/i.test(o.name))); g.add(pelo); }
  const u = g.userData.junta = { g, pelo, detalhe(v) { if (pelo) pelo.visible = v !== true; m.geometry = v && todos ? v === 'meio' ? meio : longe : cheia; }, sombra(v) { p.visible = v; }, desliga() { delete g.userData.junta; m.geometry = cheia; g.remove(p); if (pelo) { g.remove(pelo); pelo.geometry.dispose(); pelo.material.dispose(); } for (const q of [meio, longe, vulto]) if (q) q.dispose(); f.desliga(); const i = fundidos.indexOf(u); if (i >= 0) fundidos.splice(i, 1); } }; if (!todos) fundidos.push(u); }
// longe: false inteiro, 'meio' para quem anda a uns 7 m da câmera, true bem simples
function detalhe(g, longe) { if (g.userData.longe === longe) return; g.userData.longe = longe; if (g.userData.junta) return g.userData.junta.detalhe(longe); g.traverse(o => { if (!o.isMesh) return; const u = o.userData; if (!u.g0) { u.g0 = o.geometry; u.g1 = leve(o.geometry); } if (longe === 'meio' && !u.gm) u.gm = leve(u.g0, g.userData.meio || (g.userData.pessoa ? .03 : .024)); o.geometry = longe === 'meio' ? u.gm : longe ? u.g1 : u.g0; }); }
function sombraDe(n, v) { if (n.sb === v) return; n.sb = v; if (n.g.userData.junta) return n.g.userData.junta.sombra(v); n.g.traverse(o => { if (o.isMesh) { if (o.userData.sb == null) o.userData.sb = o.castShadow; o.castShadow = v && o.userData.sb; } }); }
function poe(g, x, z, face) { g.position.set(x, R.chao(x, z) + altura(g), z); g.rotation.set(0, face, 0); }
function noNinho() { const [x, z] = R.c.ninhoP; poe(gNin, x, z, 0); gNin.position.y += .45; if (gNin.userData.filhotes) gNin.userData.filhotes(jaFoi('ninamba') ? 0 : 4); }
function noArco() { const solto = jaFoi('tracolha'), c = R.c, [x, z] = solto ? c.ladoR : c.chefeR, u = gTra.userData; poe(gTra, x, z, solto ? .55 : 0); if (u.solto) u.solto(solto ? 1 : 0); if (u.casco) u.casco(0); }
function chefes() { // quem está no mapa por causa da história
  { const v = R === caverna && !membro('tamandua'); if (!gTam !== !v) { if (v) { gTam = pegar('tamandua'); poe(gTam, R.partner.x, R.partner.z, R.partner.face); } else { largar(gTam); gTam = null; } } if (R === caverna) { const q = px < -80 && jaFoi('tamandua'); if (!gNin !== !q) { if (q) { gNin = pegar('ninamba'); noNinho(); } else { largar(gNin); gNin = null; } } const w = px > 110 && jaFoi('janta'); if (!gTra !== !w) { if (w) { gTra = pegar('tracolha'); noArco(); } else { largar(gTra); gTra = null; } } } return; }
  const c = R === caverna, f = R === mundo, v = f && hypot(px - mundo.pontos.vesper[0], pz - mundo.pontos.vesper[1]) < 48, cj = f && S.flag === 'luta1', lo = c && !membro('lontra');
  if (!gVesper !== !v) { if (v) { gVesper = pegar('vesper'); poe(gVesper, ...mundo.pontos.vesper, PI); } else { largar(gVesper); gVesper = null; } }
  if (!gCoruja !== !cj) { if (cj) { gCoruja = pegar('coruja'); poe(gCoruja, ...mundo.pontos.corujisco, -2.2); } else { largar(gCoruja); gCoruja = null; } }
  if (!gEcoante !== !c) { if (c) { gEcoante = pegar('ecoante'); poe(gEcoante, R.boss.x, R.boss.z, R.boss.face || 0); } else { largar(gEcoante); gEcoante = null; } }
  if (!gLontra !== !lo) { if (lo) { gLontra = pegar('lontra'); poe(gLontra, R.partner.x, R.partner.z, R.partner.face || 0); } else { largar(gLontra); gLontra = null; } }
}

for (const id in npcs) fundir(npcs[id].g, true); fundir(heroi, true);

// ================================================================ estado de quem joga
let modo = 'titulo', t = 0, yaw = -PI / 2 - .35, arf = .3, px = 0, pz = 0, py = 0, face = 0, vel = 0, tremor = 0, corte = 1, graca = 0, soco = 0, recente = 0, passoAc = 0, distC = 1, apagado = false, parado = false;
const cp = V(), cl = V(), quer = V(), olhar = V(); let vsAlvo = 0, camLivre = null, zoom = 0, zoomAlvo = 0; // camLivre: função que escreve quer/olhar
Object.assign(J, { cp, cl, quer, olhar, camera: f => { camLivre = f; }, corta: () => { corte = 1; }, tremer: f => { if (!calmo) tremor = max(tremor, f); }, soco: f => { if (!calmo) soco = f; }, painel: (v, h = 0) => { vsAlvo = v; hsAlvo = h; } });
const nada = () => {}, tws = [], tw = (d, f, real) => new Promise(r => tws.push({ t: 0, d: max(.001, d), f, r, real })), espera = (s, real) => tw(s, nada, real); J.tw = tw; J.espera = espera;
const modoDe = m => { modo = m; if (m !== 'andar') { largaToque(); vel = 0; } UI.modo(m); }; J.modo = modoDe; J.qualModo = () => modo;
Object.defineProperties(J, { regiao: { get: () => regiao }, px: { get: () => px }, pz: { get: () => pz }, yaw: { get: () => yaw }, face: { get: () => face }, retratoTela: { get: () => retrato } });

// ================================================================ som (só depois de um toque)
let ac = null; const M = window.MUSIC, som = (n, k) => { if (M) M.sfx(n, k); }, vinheta = n => M ? M.sting(n) : 0, faixa = n => { if (M) n ? M.play(n) : M.stop(); };
// ---- som no iPhone: o áudio nasce só num toque completo (o dedo soltou) e um canal de mídia mudo evita o corte pela chave de silencioso
let mudo = null; const wav = (seg, hz) => { const T = 8000, n = seg * T | 0, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); }; w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, T, true); b.setUint32(28, T, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128 + (hz ? round(70 * sin(i / T * hz * PI * 2) * min(1, i / 200, (n - i) / 200)) : 0)); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); };
const tocaTag = a => { const r = a.play(); return r && r.then ? r.then(() => true, () => false) : Promise.resolve(true); };
function ligaSom(ev) { if (!M) return; const gesto = !ev || ev.type !== 'pointerdown'; if (!gesto) return;
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
  try { if (!mudo) { mudo = document.createElement('audio'); mudo.setAttribute('playsinline', ''); mudo.loop = true; mudo.preload = 'auto'; mudo.src = wav(1, 0); } if (S.som && mudo.paused) tocaTag(mudo); } catch (e) {}
  try { if (!ac) { ac = new (self.AudioContext || self.webkitAudioContext)(); M.init(ac); M.setOn(S.som); } if (ac.state !== 'running') { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); const v = ac.createBufferSource(); v.buffer = ac.createBuffer(1, 1, ac.sampleRate); v.connect(ac.destination); v.start(); } } catch (e) { J.erroSom = String(e && e.message || e); } }
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, ev => { if (!ac || ac.state !== 'running' || (S.som && mudo && mudo.paused)) ligaSom(ev); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden && mudo) mudo.pause(); });
async function testaSom() { ligaSom(); if (!ac) return 'Falhou: ' + (J.erroSom || 'sem suporte'); if (!S.som) return 'Som desligado'; await Promise.race([ac.resume().catch(() => {}), new Promise(r => setTimeout(r, 700))]); const a = ac.currentTime; await new Promise(r => setTimeout(r, 250)); if (ac.state !== 'running') return 'Bloqueado (' + ac.state + ')'; if (ac.currentTime === a) return 'Parado'; som('sinal'); return 'Tocando'; }
async function testaApito() { ligaSom(); const a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.src = wav(.8, 660); return await tocaTag(a) ? 'Tocando' : 'Bloqueado'; }
const faixaRegiao = () => R === caverna ? (regiao === 'poco' ? 'gruta' : regiao) : { vila: 'vila', floresta: 'floresta', corrompida: jaFoi('vesper') ? 'floresta' : 'corrompida', torre: jaFoi('vesper') ? 'titulo' : 'corrompida' }[regiao];
Object.assign(J, { som, vinheta, faixa, ligaSom, testaSom, testaApito, voltaMusica: () => faixa(faixaRegiao()) });

// ================================================================ toque e teclado
const teclas = {}; let perdeu = 0, dedoE = null, dedoD = null; const vet = { x: 0, y: 0 }, alav = $('stick'), bola = alav.firstElementChild;
addEventListener('keydown', e => { const k = e.key.toLowerCase(), ag = k === 'e' || k === 'enter' || k === ' '; if (e.repeat && ag) return; teclas[k] = 1; if (modo === 'casa' && k === 'escape') return UI.casaVolta(); if (modo !== 'andar') return; if (ag && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) { e.preventDefault(); agir(); } else if (k === 'm') UI.abrir('mapa'); else if (k === 'q' && !e.repeat) campo(); });
addEventListener('keyup', e => { teclas[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in teclas) teclas[k] = 0; largaToque(); });
cv.addEventListener('pointerdown', e => {
  if (modo !== 'andar' && modo !== 'casa') return; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  if (!dedoE && e.clientX < innerWidth * .5) { dedoE = { id: e.pointerId, x: e.clientX, y: e.clientY }; alav.hidden = false; alav.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; } else if (!dedoD) dedoD = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointermove', e => {
  if (dedoE && e.pointerId === dedoE.id) { const x = e.clientX - dedoE.x, y = e.clientY - dedoE.y, l = hypot(x, y), k = l > 52 ? 52 / l : 1; vet.x = x * k / 52; vet.y = y * k / 52; bola.style.transform = `translate(${x * k}px,${y * k}px)`; alav.classList.toggle('corre', l > 49);
    if (l > 84) { dedoE.x = e.clientX - x / l * 84; dedoE.y = e.clientY - y / l * 84; alav.style.transform = `translate(${dedoE.x}px,${dedoE.y}px)`; } } // a alavanca acompanha o dedo que se afasta
  else if (dedoD && e.pointerId === dedoD.id && R !== casa) { yaw -= (e.clientX - dedoD.x) * .0075; arf = lim(arf + (e.clientY - dedoD.y) * .005, .06, .95); dedoD.x = e.clientX; dedoD.y = e.clientY; recente = 1.6; } });
function soltaE() { dedoE = null; vet.x = vet.y = 0; alav.hidden = true; bola.style.transform = ''; } function largaToque() { soltaE(); dedoD = null; }
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (dedoE && e.pointerId === dedoE.id) soltaE(); if (dedoD && e.pointerId === dedoD.id) dedoD = null; });
document.addEventListener('gesturestart', e => e.preventDefault()); cv.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); /* a alavanca na beirada não vira o gesto de voltar do Safari */ cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perdeu = 1; if (podeSalvar()) salvar(); }); cv.addEventListener('webglcontextrestored', () => { perdeu = 0; if (window.GRAFICO) GRAFICO.enche(); /* as texturas são redesenhadas */ });

// ================================================================ andar
function empurra(o, r) { // sai de dentro de árvores, casas e gente
  for (const c of R.col) { const a = o.x - c.x, b = o.z - c.z, m = c.r + r; if (a > m || a < -m || b > m || b < -m) continue; const l = hypot(a, b); if (l < m && l > 1e-4) { o.x = c.x + a / l * m; o.z = c.z + b / l * m; } }
  for (const id in npcs) { const n = npcs[id]; if (!n.g.visible) continue; const a = o.x - n.x, b = o.z - n.z, l = hypot(a, b), m = .45 + r; if (l < m && l > 1e-4) { o.x = n.x + a / l * m; o.z = n.z + b / l * m; } } }
const pas = { x: 0, z: 0 }; let regiao = 'vila';
const RASTRO = 160, rx = new Float32Array(RASTRO), rz = new Float32Array(RASTRO); let ri = 0; // por onde Dalva passou
function rastroPoe() { // refaz o rastro para trás, sem mexer na equipe
  const a = face + PI; for (let i = 0; i < RASTRO; i++) { const d = i * .22; let x = px + sin(a) * d, z = pz + cos(a) * d; if (R.bloqueado(x, z)) { x = px; z = pz; } const j = (ri - i + RASTRO * 2) % RASTRO; rx[j] = x; rz[j] = z; } }
function rastroZera() { rastroPoe(); // a equipe reaparece logo atrás dela
  equipe.forEach((e, i) => { const j = (ri - (i + 1) * 7 + RASTRO) % RASTRO; e.x = rx[j]; e.z = rz[j]; e.y = null; e.face = face; }); }
function porta(x, z, y, f) { px = x; pz = z; py = R.chao(x, z); if (f != null) face = f; if (y != null) yaw = y; corte = 1; rastroZera(); } J.porta = porta;
function andar(dt) {
  const x = vet.x + (teclas.d || teclas.arrowright ? 1 : 0) - (teclas.a || teclas.arrowleft ? 1 : 0), y = vet.y + (teclas.s || teclas.arrowdown ? 1 : 0) - (teclas.w || teclas.arrowup ? 1 : 0), l = min(1, hypot(x, y)), corre = l > .93 && !teclas.shift;
  const alvoV = l > .1 ? (R === casa ? 2.4 : corre ? 8.2 : 1.4 + l * 3.6) : 0; vel += (alvoV - vel) * min(1, dt * (alvoV > vel ? 7 : 11));
  if (l > .1) { face = giro(face, yaw + PI + atan2(-x, -y), dt * 11); if (!dedoD && recente <= 0 && R !== casa) yaw += -x / l * dt * (.55 + .5 * l); } recente -= dt;
  if (vel < .05) return;
  pas.x = px + sin(face) * vel * dt; pas.z = pz + cos(face) * vel * dt; empurra(pas, .34); const nx = pas.x, nz = pas.z;
  if (!R.bloqueado(nx, nz)) { px = nx; pz = nz; } else if (!R.bloqueado(nx, pz)) px = nx; else if (!R.bloqueado(px, nz)) pz = nz;
  else for (const s of [.7, -.7, 1.25, -1.25]) { const a = px + sin(face + s) * vel * dt * .7, b = pz + cos(face + s) * vel * dt * .7; if (!R.bloqueado(a, b) && !perto2(a, b)) { px = a; pz = b; break; } } // desliza na borda, sem entrar em pedra nem árvore
  if (hypot(px - rx[ri], pz - rz[ri]) > .22) { ri = (ri + 1) % RASTRO; rx[ri] = px; rz[ri] = pz; }
  passoAc += vel * dt; if (passoAc > (vel > 6 ? 2.1 : 1.45)) { passoAc = 0; som('passo', piso()); if (vel > 6) FX.poeira(px, py + .08, pz, 2); }
}
// o chão muda o som do passo, e o lugar muda o som em volta (vento, grilos, água por perto)
const piso = () => R === casa ? 'Madeira' : R === caverna ? regiao === 'varal' && pz < 22 ? 'Madeira' : 'Pedra' : hypot(px - mundo.pontos.ponte[0], pz - mundo.pontos.ponte[1]) < 4.5 ? 'Madeira' : regiao === 'vila' ? hypot(px - mundo.pontos.praca[0], pz - mundo.pontos.praca[1]) < 11 ? 'Pedra' : '' : regiao === 'floresta' ? 'Grama' : '';
const RIO_ = [[40, 84], [35, 62], [31, 44], [24, 26], [22, 6], [24.6, -13], [22, -27], [13, -37], [5, -46], [4, -56]]; let ouveT = 0;
function ouve(dt) { if ((ouveT += dt) < .3 || !M || !M.ambiente) return; ouveT = 0; let d = 99; for (const b of R.bicas) d = min(d, hypot(px - b.x, pz - b.z) - b.r); if (R === mundo) for (let i = 1; i < RIO_.length; i++) { const [a, b] = RIO_[i - 1], [c, e] = RIO_[i], k = max(0, min(1, ((px - a) * (c - a) + (pz - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2))); d = min(d, hypot(px - a - (c - a) * k, pz - b - (e - b) * k) - 2.5); }
  M.ambiente(modo === 'titulo' || modo === 'intro' ? 'nada' : R === casa ? 'casa' : R === caverna ? 'gruta' : regiao, d < 11 ? (1 - max(0, d) / 11) ** 2 : 0); }
let recente1 = false; // verdadeiro quando a câmera está colada em Dalva
const seguirUm = e => { e.g.position.set(e.x, R.chao(e.x, e.z) + altura(e.g), e.z); e.g.userData.anim(t, 0, 'win'); };
function poeEquipe(e, dt) { const y = R.chao(e.x, e.z); e.y = e.y == null || abs(e.y - y) > 2 ? y : mix(e.y, y, min(1, dt * 14)); e.g.position.set(e.x, e.y + altura(e.g), e.z); }
function perto2(x, z) { for (const c of R.col) { const a = x - c.x, b = z - c.z; if (a * a + b * b < (c.r + .3) * (c.r + .3)) return true; } return false; }
function seguir(dt) {
  for (let i = 0; i < equipe.length; i++) { const e = equipe[i]; if (e.ocupado) continue; const n = (retrato ? 1 + i * 3 : 3 + i * 5), j = (ri - n + RASTRO) % RASTRO, j2 = (j - 3 + RASTRO) % RASTRO, tx = rx[j] - rx[j2], tz = rz[j] - rz[j2], tl = hypot(tx, tz) || 1; // ao lado do rastro, um para cada lado
    let l = (retrato ? [1.02, -1, 1.1, -1.15] : [1.25, -1.3, 1.45, -1.5])[i], X = rx[j] - tz / tl * l, Z = rz[j] + tx / tl * l; if (R.bloqueado(X, Z) || perto2(X, Z)) { X = rx[j]; Z = rz[j]; } const dx = X - e.x, dz = Z - e.z, d = hypot(dx, dz), v = d > 7 ? d : min(d, min(11, d * 6) * dt);
    if (d > .05) { e.x += dx / d * v; e.z += dz / d * v; } const s = d > .12 ? min(1, v / dt / 5) : 0; e.mv += (s - e.mv) * min(1, dt * 9); if (d > .12) e.face = giro(e.face, atan2(dx, dz), dt * 9); else if (vel < .2) e.face = giro(e.face, atan2(px - e.x, pz - e.z), dt * 2);
    const m = membro(e.id); poeEquipe(e, dt); e.g.rotation.set(0, e.face, 0); e.g.scale.set(1, m && m.hp <= 0 ? .82 : 1, 1); e.g.userData.anim(t, e.mv, e.g.userData.festa ? 'win' : 'idle'); } }
J.equipeEm = id => equipe.find(e => e.id === id); J.equipe = equipe;

// ================================================================ selvagens
const pastos = []; // cada ponto de aparição do mapa
const criaPastos = (e, lista, reg) => { for (const s of lista) pastos.push({ e, reg, hx: s.x, hz: s.z, x: s.x, z: s.z, fixo: s.id, id: null, on: false, volta: 0, face: Math.random() * 6, fase: Math.random() * 6, g: null, viu: 0, tut: s.tutorial, rad: false, nv: 1, y: 0 }); };
for (const r in mundo.SPAWNS) criaPastos('fora', mundo.SPAWNS[r], r);
function nasce(p) { const r = B.regions[p.reg], ids = r ? r.ids : ['mariflux']; p.id = p.fixo || ids[floor(Math.random() * ids.length)]; p.nv = p.tut ? 1 : B.spawnLevel(p.reg, S.lv, Math.random()); p.rad = !p.tut && jaFoi('coruja') && Math.random() < B.radiant.chance; p.x = p.hx; p.z = p.hz; p.on = true; p.viu = 0; }
const soltar = p => { if (p.g) { largar(p.g); p.g = null; } };
const halosR = [0, 1].map(() => { const h = MUNDO.halo('#ffd257', 4.6, 0); h.visible = false; sc.add(h); return h; });
function selvagens(dt) {
  if (modo === 'intro') return;
  graca -= dt; let nr = 0; const aqui = R === mundo ? 'fora' : R === caverna ? 'gruta' : 'casa';
  for (const p of pastos) {
    if (p.e !== aqui || (p.tut ? S.flag !== 'inicio' : !jaFoi('luta1'))) { soltar(p); continue; }
    const dx = px - p.x, dz = pz - p.z, d = hypot(dx, dz);
    if (!p.on) { soltar(p); p.volta -= dt; if (p.volta > 0 || (!p.tut && d > 44) || (p.id != null && d < 17)) continue; nasce(p); }
    // quem fica longe volta a ser sorteado: assim o nível acompanha a equipe
    if (d > 46) { soltar(p); if (!p.tut) { p.on = false; p.volta = 0; } p.x = p.hx; p.z = p.hz; p.viu = 0; continue; } if (!p.g) p.g = pegar(p.id);
    let gx = p.hx + sin(t * .37 + p.fase) * 2.4, gz = p.hz + cos(t * .29 + p.fase) * 2.4, v = 1.5, q = 0; const casa = hypot(p.x - p.hx, p.z - p.hz);
    if (p.zonzo > 0) { p.zonzo -= dt; p.viu = 0; gx = p.x; gz = p.z; p.face += dt * 7; if (Math.random() < dt * 5) FX.nota(p.x, p.y + p.g.userData.height + altura(p.g), p.z, '#ffe45a'); }
    else if (p.tut) { gx = p.hx + sin(t * 9) * .05; gz = p.hz; } else if (modo === 'andar') {
      if (p.viu <= 0 && d < 6.2 && graca <= 0 && casa < 6) { p.viu = 5; FX.susto(p.x, p.g.position.y + p.g.userData.height * .8 + .3, p.z); som('aviso'); }
      if (p.viu > 0) { p.viu -= dt; if (graca > 0 || casa > 9 || d > 11) p.viu = 0; else if (p.viu < 4.55) { gx = px; gz = pz; v = 5.1; } else { gx = p.x; gz = p.z; } } }
    if (modo === 'andar' || modo === 'titulo') { const a = gx - p.x, b = gz - p.z, l = hypot(a, b); q = min(l, v * dt); if (l > .05) { const nx = p.x + a / l * q, nz = p.z + b / l * q; if (!R.bloqueado(nx, nz)) { p.x = nx; p.z = nz; } p.face = giro(p.face, p.viu > 0 || p.tut ? atan2(dx, dz) : atan2(a, b), dt * 5); } }
    const g = p.g, esc = p.rad ? 1.25 : 1; detalhe(g, d > 11 && modo === 'andar'); g.scale.setScalar(esc); p.y = R.chao(p.x, p.z); g.position.set(p.x, p.y + altura(g) * esc, p.z); g.rotation.set(0, p.face, 0); g.userData.flash = p.rad ? .16 + .1 * sin(t * 5) : p.tut ? .06 + .06 * sin(t * 13) : 0; g.userData.anim(t + p.fase * 9, dt ? min(1, q / dt / 3) : 0, 'idle');
    if (p.rad && nr < 2) { const h = halosR[nr++]; h.visible = true; h.position.set(p.x, g.position.y + g.userData.height * .3, p.z); h.material.opacity = .5 + .15 * sin(t * 4); if (Math.random() < dt * 5) FX.sobe(p.x, p.y + .3, p.z, '#ffd257'); }
    if (modo === 'andar' && graca <= 0 && !p.tut && !(p.zonzo > 0) && d < 1.55 + g.userData.height * .22) { encontro(p); break; }
  }
  for (; nr < 2; nr++) halosR[nr].visible = false;
}
// ---------------------------------------------------------------- truque de quem vai na frente
let bebe = 0, noiteK = 0, campoT = 0; const campoD = { tatu: 3.5, coruja: 9, lontra: 14, tamandua: 10 };
async function campo() {
  const id = S.lead, e = J.equipeEm(id); if (modo !== 'andar' || campoT > 0 || !disposto(id) || !e || e.ocupado || !jaFoi('luta1')) return; campoT = campoD[id]; const g = e.g, y = R.chao(e.x, e.z), aqui = R === mundo ? 'fora' : 'gruta', perto = r => pastos.filter(p => p.e === aqui && p.on && p.g && !p.tut && hypot(p.x - px, p.z - pz) < r);
  if (id === 'coruja') { som('fio'); UI.clarao('#fff4c0', .3, .3); FX.anel(e.x, y, e.z, '#ffe45a', 9, .6); for (let i = 0; i < 4; i++) { const a = i * 1.57 + face; FX.raio(e.x, y + 1.2, e.z, e.x + sin(a) * 4, y + .3, e.z + cos(a) * 4, '#ffe27a'); } for (const p of perto(11)) { p.zonzo = 6; FX.raio(e.x, y + 1.4, e.z, p.x, p.y + .8, p.z, '#fff6c0'); } e.g.userData.festa = 1; await espera(.6); e.g.userData.festa = 0; return; }
  if (id === 'lontra') { som('cura'); graca = max(graca, 9); FX.anel(e.x, y, e.z, '#7ff5ee', 12, 1); for (const p of perto(16)) { p.viu = 0; FX.nota(p.x, p.y + 1.6, p.z, '#7ff5ee'); } g.userData.festa = 1; for (let i = 0; i < 6; i++) { FX.nota(e.x, y + 1.3, e.z, i % 2 ? '#7ff5ee' : '#ffe2a0'); await espera(.14); } g.userData.festa = 0; return; }
  if (id === 'tamandua') { som('magia'); g.userData.festa = 1; for (let i = 0; i < 10; i++) { const a = i * .9; FX.solta(e.x + sin(a) * 3, y + 1.6, e.z + cos(a) * 3, -sin(a) * 4, -.6, -cos(a) * 4, '#ffcf6b', .3, .6, 0); } bebe = 1; FX.anel(e.x, y, e.z, '#a99cff', 8, .7); await espera(1); g.userData.festa = 0; await espera(3.4); bebe = 0; som('luz', 4); FX.estouro(e.x, y + 1, e.z, '#ffcf6b', 14, 3); return; }
  let dir = face, mel = .75; for (const p of perto(11)) { const a = abs(giro(0, atan2(p.x - px, p.z - pz) - face, 1)); if (a < mel) { mel = a; dir = atan2(p.x - e.x, p.z - e.z); } } // mira de leve no bicho mais à frente
  e.ocupado = true; e.face = dir; som('magia'); let ult = 0, alvo = null, para = false, n = 0; await tw(.2, k => { g.position.y = y + sin(k * PI) * .4; g.rotation.set(-k * .6, dir, 0, 'YXZ'); });
  await tw(.62, k => { if (para || modo !== 'andar') return; const v = (k - ult) * 9; ult = k; const X = e.x + sin(dir) * v, Z = e.z + cos(dir) * v; if (R.bloqueado(X, Z) || perto2(X, Z)) { para = true; som('golpe'); J.tremer(.15); FX.poeira(e.x, R.chao(e.x, e.z) + .2, e.z, 8); return; } e.x = X; e.z = Z; const Y = R.chao(X, Z); g.position.set(X, Y + .2 + abs(sin(k * PI * 5)) * .22, Z); g.rotation.set(k * PI * 9, dir, 0, 'YXZ'); g.userData.anim(t, 1, 'attack'); if (k * 14 > n) { n++; FX.estouro(X, Y + .1, Z, '#ffb03a', 3, 1.6); }
    for (const p of pastos) if (!alvo && p.e === aqui && p.on && p.g && !p.tut && hypot(p.x - X, p.z - Z) < 1.5) { alvo = p; para = true; } });
  g.rotation.set(0, dir, 0); e.y = null; e.ocupado = false; if (alvo && modo === 'andar') { som('critico'); J.tremer(.35); J.soco(.6); FX.estouro(alvo.x, alvo.y + .9, alvo.z, '#ffb03a', 26, 5); FX.numero(alvo.x, alvo.y + 1.6, alvo.z, 'Pou!', 'perf'); encontro(alvo, true); } }
J.campo = campo;
async function encontro(p, surpresa) { // luta comum
  modoDe('luta'); som('aviso'); const g = p.g; detalhe(g, false); p.g = null; const r = await BATALHA.lutar({ id: p.id, nv: p.nv, x: p.hx, z: p.hz, radiante: p.rad, g, surpresa });
  p.x = p.hx; p.z = p.hz; p.viu = 0; graca = r === 2 ? 5 : 3; if (r === 1) { p.on = false; p.volta = B.regions[p.reg] ? B.regions[p.reg].respawn : 60; }
  modoDe('andar'); if (r === 1) { conferirCodice(); avisaFeitos(); } }
J.esconderPastos = () => { for (const p of pastos) soltar(p); halosR.forEach(h => { h.visible = false; }); };

// ================================================================ progresso
const podeSalvar = () => S.flag && (modo === 'andar' || modo === 'casa');
const salvar = () => { S.pos = R === casa ? { r: 'fora', x: rua.x, z: rua.z, yaw: rua.yaw } : { r: R === caverna ? 'gruta' : 'fora', x: px, z: pz, yaw }; SALVO.guardar(); }; J.salvar = salvar; // dentro de casa, guarda a porta da rua
function aplicarFlag() { const mt = heroi.userData.bones && heroi.userData.bones.martelo; if (mt) mt.visible = !jaFoi('ecoante'); if (caverna && caverna.c.varal) caverna.c.varal.noite(jaFoi('ninamba')); if (caverna && caverna.c.remanso && jaFoi('tracolha')) caverna.c.remanso.solta(true); mundo.ponte(jaFoi('ecoante')); mundo.festa(jaFoi('fim') ? .75 : jaFoi('vesper') ? 1 : 0); mundo.reformar(S.vila.reformas); mundo.aconchego(nivelVisto(), true); lanterna(); povoar(); poeMural(); }
function marcar(f) { if (nivelFlag(f) > nivelFlag(S.flag)) S.flag = f; aplicarFlag(); montarPontos(); salvar(); UI.objetivo(1); }
const limpa = m => ({ id: m.id, hp: m.hp, bond: m.bond }), encher = ups => { S.membros = B.recover(S.membros, S.lv, ups, bonus()).map(limpa); }; J.limpa = limpa;
function ganharXp(n, quieto) { const r = B.addXp(S.lv, S.xp, n); S.xp = r.xp; S.lv = r.level; if (r.ups) { encher(r.ups); if (!quieto) { vinheta('nivel'); UI.aviso('Nível ' + S.lv, 'A equipe ficou mais forte e recuperou toda a vida.', 'nivel'); FX.coluna(px, py, pz, '#ffd257'); } } UI.equipe(); return r; } J.ganharXp = ganharXp;
function ganharItens(it) { // o que não cabe na bolsa vira experiência: nenhum achado é perdido
  const r = B.addItems(S.itens, it, bonus().pocket), sobra = Object.values(r.leftover).reduce((a, n) => a + n, 0), l = Object.keys(it).filter(k => it[k] > (r.leftover[k] || 0)).map(k => { const n = it[k] - (r.leftover[k] || 0); return `${n > 1 ? n + '×' : n} ${STORY.items[k].name}`; }); S.itens = r.items;
  if (sobra) { const x = sobra * B.rewards.leftoverXp; l.push(`${x} de experiência, porque a bolsa está cheia`); espera(.1).then(() => ganharXp(x)); } return l.join(' e '); } J.ganharItens = ganharItens;
function laco(id, n) { const m = membro(id); if (!m) return; const a = B.bondLevel(m.bond); m.bond += n; if (B.bondLevel(m.bond) > a) UI.aviso('Laço mais forte', `${NOMES(id)} confia ainda mais em Dalva.`, 'laco'); }
function codice(id) { if (S.codex.includes(id)) return; S.codex.push(id); UI.novidade('codice'); } J.codice = codice;
function conferirCodice() { if (S.codexPronto || !B.rewards.codex.needs.every(i => S.codex.includes(i))) return; S.codexPronto = true; UI.aviso('Códice completo', B.rewards.codex.t, 'codice'); vinheta('item'); ganharXp(B.rewards.codex.xp); salvar(); }
function juntar(id) { if (membro(id)) return; const nv = B.partners[id].joinLevel; if (S.lv < nv) { S.lv = nv; S.xp = 0; } S.membros.push({ id, hp: 1, bond: 0 }); encher(1); codice(id); chefes(); sincEquipe(); UI.equipe(); }
function curarTudo(frase) { encher(1); S.energia = B.energy.max; S.embalo = R !== caverna && regiao === 'vila' ? W.descansar(J.nivelVila(), S.embalo) : 0; UI.equipe(); som('cura'); for (const e of equipe) FX.cura(e.x, e.y == null ? py : e.y, e.z); salvar(); if (frase) UI.aviso('Descanso', frase, 'agua'); } J.curarTudo = curarTudo;

// ================================================================ lugares e pessoas
function povoar() { for (const id in npcs) { const n = npcs[id], d = falaDe(id); n.senta = null; if (R === casa) { n.visivel = id === casa.dono; if (n.visivel) { n.x = casa.c.npc.x; n.z = casa.c.npc.z; n.face = casa.c.npc.face; } continue; }
  const aqui = (n.r === 'gruta') === (R !== mundo); n.visivel = !!n.base && aqui && (S.flag ? !!d && !!d.byFlag[S.flag] : false); if (n.base) { n.x = n.base[0]; n.z = n.base[1]; n.face = n.base[2]; } } if (R === mundo) gentePraca(); }
function montaCaverna() { // Capítulo 2: Poço e Beira-Funda são um espaço só
  const c = FUNDA.build(T, MUNDO.U.t, { escolha: S.escolha }), chao = (x, z) => c.ground(x, z), coisas = new T.Group(); sc.add(c.group); c.group.add(coisas);
  caverna = { nome: 'gruta', c, grupo: c.group, chao, terra: chao, bloqueado: c.blocked, col: c.colliders, boss: c.boss, partner: c.partner, regiao: c.regiao, baus: {}, obst: {}, bicas: [c.sopa], sinais: c.sinais, luzes: {}, vistas: {}, brindes: [], mudos: {}, coisas };
  for (const o of c.obstacles) caverna.obst[o.id] = { ...o, aberto: false }; caverna.abrir = (id, agora) => { const o = caverna.obst[id]; if (!o || o.aberto) return false; o.aberto = true; c.clear(id, agora); return true; };
  for (const q of c.lights) caverna.luzes[q.id] = [q.x, q.z]; for (const q of c.views) caverna.vistas[q.id] = [q.x, q.z]; for (const id in c.gente) if (npcs[id]) npcs[id].base = c.gente[id];
  if (!pastos.some(p => p.reg === 'varal')) { criaPastos('gruta', c.bichosV, 'varal'); criaPastos('gruta', c.bichosR, 'remanso'); }
  const q = CLIMAS.gruta, l = c.light; q.sol = linC(l.sun); q.hc = linC(l.hemiSky); q.hg = linC(l.hemiGround); q.ph = l.hemi; q.ps = l.sunPower; q.nev = cru(c.fog.color); q.n0 = c.fog.near; q.n1 = c.fog.far; }
function montaGruta1() { // a gruta do Capítulo 1
  const c = CAVE.build(T, MUNDO.U.t), chao = (x, z) => c.ground(x, z), col = c.colliders.map(q => ({ x: q.x, z: q.z, r: q.r, alto: 1 })), coisas = new T.Group(); sc.add(c.group); c.group.add(coisas);
  caverna = { nome: 'gruta', c, grupo: c.group, chao, terra: chao, bloqueado: c.blocked, col, boss: c.boss, partner: c.partner, regiao: () => 'gruta', baus: {}, obst: {}, bicas: [], sinais: c.sign ? [{ region: 'gruta', x: c.sign.x, z: c.sign.z }] : [], luzes: {}, vistas: {}, brindes: [], mudos: {}, coisas };
  (c.chests || []).forEach((q, i) => { const id = q.id || 'gruta' + (i + 1), b = caverna.baus[id] = mundo.fazBau(coisas, q.x, chao(q.x, q.z), q.z, atan2(c.partner.x - q.x, c.partner.z - q.z)); b.id = id; });
  (c.obstacles || []).forEach(o => { caverna.obst[o.id] = { id: o.id, type: o.type, x: o.x, z: o.z, r: o.r, aberto: false }; });
  caverna.abrir = (id, agora) => { const o = caverna.obst[id]; if (!o || o.aberto) return false; o.aberto = true; c.clear(id, agora); return true; };
  (c.lights || []).forEach((q, i) => { if (STORY.luzes.lista.some(l => l.id === q.id)) caverna.luzes[q.id] = [q.x, q.z]; else if (i === 2) caverna.brindes.push({ id: 'toca', x: q.x, z: q.z }); }); // a toca da pedra guarda um item, não uma vaga-luz
  (c.views || []).forEach(q => { caverna.vistas[q.id || 'maos'] = [q.x, q.z]; });
  { const [x, z] = [13, -19]; caverna.mudos.m4 = mundo.fazMudo(coisas, x, chao(x, z) - .05, z, .4); col.push({ x, z, r: .5 }); }
  if (c.sign) { const m = new MUNDO.Molde(), G = MUNDO.G; m.em(c.sign.x, chao(c.sign.x, c.sign.z), c.sign.z, c.sign.face || 0); m.add(G.cil6, '#7d5238', 0, .6, 0, .07, 1.3, .07).add(G.caixaR, { de: '#a87a50', ate: '#d9a870' }, 0, 1.15, .06, 1.15, .62, .1, 0, 0, .05); for (let j = 0; j < 3; j++) m.add(G.caixa, '#6a4232', -.05, 1.3 - j * .15, .125, .8 - j * .18, .045, .02); coisas.add(m.malha()); col.push({ x: c.sign.x, z: c.sign.z, r: .3 }); }
  if (window.TOWN) { caverna.cantos = {}; for (const [id, tipo, x, z] of [['cg1', 'pedra', -5.5, 24.5], ['cg2', 'vaso', -15.2, 15.8], ['cg3', 'pedra', -8, -27], ['cg4', 'vaso', 17.4, -28]]) caverna.cantos[id] = mundo.fazCanto(coisas, id, tipo, x, z, chao(x, z)); }
  const of = c.npc || { x: c.entry.x + 2.5, z: c.entry.z - 6, face: 0 }; npcs.ofelia.base = [of.x, of.z, of.face || 0];
  if (!pastos.some(p => p.e === 'gruta')) criaPastos('gruta', c.spawns, 'gruta');
  const q = CLIMAS.gruta; if (c.light) { const l = c.light; q.sol = linC(l.sun); q.hc = linC(l.hemiSky); q.hg = linC(l.hemiGround); q.ph = l.hemi; q.ps = l.sunPower; } if (c.fog) { q.nev = cru(c.fog.color); q.n0 = c.fog.near; q.n1 = c.fog.far; }
}
function desmontaCaverna() { if (!caverna) return; sc.remove(caverna.grupo); caverna.grupo.traverse(o => { if (o.geometry && !o.geometry.eterna) o.geometry.dispose(); if (o.material && o.material !== MUNDO.matPintado()) o.material.dispose(); }); caverna = null; }
function trocaEspaco(dentro, id) { // id: uma das três casas
  for (const p of pastos) soltar(p); if (casa) desmontaCasa(); if (id) { montaCasa(id); R = casa; } else if (dentro) { if (!caverna) montaCaverna(); R = caverna; } else { R = mundo; desmontaCaverna(); }
  mundo.grupo.visible = ceu.visible = !dentro && !id; sc.background = id ? casa.c.bgColor : dentro ? CLIMAS.gruta.nev : null; aplicarObst(); povoar(); montarPontos(); }
const qualClima = () => R === casa ? CLIMAS.casa : R === caverna ? regiao === 'varal' ? jaFoi('ninamba') ? CLIMAS.varalN : CLIMAS.varal : CLIMAS[regiao] || CLIMAS.gruta : jaFoi('vesper') ? CLIMAS.noite : CLIMAS[regiao];
function chegou(quieto) { regiao = R.regiao(px, pz); climaAlvo = qualClima(); faixa(faixaRegiao()); const novo = !S.regioes.includes(regiao); if (novo) S.regioes.push(regiao); if (!quieto) UI.lugar(STORY.regions[regiao], novo ? 'Lugar novo no mapa' : ''); }
async function entrarGruta(fundos) {
  modoDe('cena'); await UI.cortina(1); trocaEspaco(true); const c = R.c, e = fundos ? { x: c.exit2.x - 2.6, z: c.exit2.z + 1.5, face: -1.1 } : c.entry; porta(e.x, e.z, (e.face || 0) + PI, e.face || 0); arf = .26; chefes(); chegou(1); clima(1); aqueceTudo(1); await UI.cortina(0);
  if (S.flag === 'coruja') { await cena('grutaEntrada', { par: 'coruja', dist: 6.5 }); marcar('gruta'); } modoDe('andar'); graca = 2; salvar(); chegou(); }
async function sairGruta(fundos) { modoDe('cena'); await UI.cortina(1); trocaEspaco(false); const p = fundos ? mundo.pontos.saidaFundos : mundo.pontos.saidaGruta; porta(p[0], p[1], PI, 0); arf = .3; chefes(); chegou(1); clima(1); aqueceTudo(1); await UI.cortina(0); modoDe('andar'); graca = 2; salvar(); chegou(); }
function aplicarObst() { if (R === casa) return; for (const id of S.obst) R.abrir(id, true); for (const id of S.baus) if (R.baus[id]) R.baus[id].abrir(1); for (const id of S.mudos) if (R.mudos[id]) R.mudos[id].acende(true); for (const id in R.cantos || {}) if (S.vila.cantos.includes(id)) { const c = R.cantos[id]; c.feito = true; c.g.userData.usar(true); } if (R === mundo) { mundo.laje.visible = !(S.lados.laje && S.lados.laje.a); mundo.prumo.visible = !(S.lados.prumo && S.lados.prumo.a); mundo.balde.rotation.x = S.obst.includes('balde') ? 1.5 : 0; } }

// ---------------------------------------------------------------- vaga-luzes
const vagas = STORY.luzes.lista.map(d => { const g = new T.Group(), m = new MUNDO.Molde(); m.em(0, 0, 0).add(MUNDO.G.oct, '#fff6c8', 0, 0, 0, .1, .16, .1, 0, 0, 0, { brilho: window.GRAFICO && GRAFICO.rico ? 1.1 : 2.4 }); g.add(m.malha(false), ...(window.GRAFICO && GRAFICO.rico ? [MUNDO.halo('#ffc860', 1.7, .34), MUNDO.halo('#ffe6a0', .5, .5)] : [MUNDO.halo('#ffdc6a', 2.3, .75), MUNDO.halo('#fff8d8', .7, 1)])); g.visible = false; sc.add(g); return { id: d.id, d, g, x: 0, z: 0, y: 1, k: 0, fora: false, pego: false }; });
const noTempo = d => (!d.de || jaFoi(d.de)) && (!d.ate || nivelFlag(S.flag) <= nivelFlag(d.ate));
const ALTOS = { l4: .6, l9: .5, l10: 1.5, l12: 1.7 };
function vagaluzes(dt) {
  if (modo === 'intro') { for (let i = 0; i < vagas.length; i++) vagas[i].g.visible = false; return; }
  for (const v of vagas) { if (v.pego) continue; const p = (R === mundo) === v.fora && R.luzes[v.id];
    if (!p || S.luzes.includes(v.id) || !S.flag || !noTempo(v.d) || (R.c && R.c.varal && R.c.varal.segredo(v.id)) || (v.id === 'l1' && !S.obst.includes('balde'))) { v.g.visible = false; continue; } const d = hypot(px - p[0], pz - p[1]); if (d > 42) { v.g.visible = false; continue; }
    let x = p[0], z = p[1], alto = ALTOS[v.id] || 1;
    if (v.id === 'l2') { const q = mundo.padariaTopo; v.k = lim(v.k + (d < 5.5 ? dt * .7 : -dt * .4)); const k = ss(0, 1, v.k); x = mix(q[0] + sin(t * 1.7) * 1.1, x, k); z = mix(q[2] + cos(t * 1.7) * 1.1, z, k); alto = mix(q[1] - R.chao(p[0], p[1]), 1.1, k); }
    else if (v.id === 'l6') { v.k = lim(v.k + (S.obst.includes('ob-l6') ? dt * .5 : 0)); const k = ss(0, 1, v.k); alto = mix(4.6, 1, k); x += .2 + k * 1.1; }
    v.x = x; v.z = z; v.y = R.chao(x, z) + alto + sin(t * 2.2 + z) * .12; v.g.visible = true; v.g.position.set(x + sin(t * 1.3) * .1, v.y, z); v.g.rotation.y = t * 2; if (Math.random() < dt * 3) FX.sobe(x, v.y, z, '#ffdc6a');
    if (modo === 'andar' && alto < 2 && hypot(px - x, pz - z) < 1.35) pegarLuz(v); } }
function pegarLuz(v) {
  v.pego = true; S.luzes.push(v.id); const n = S.luzes.length, y0 = v.g.position.y; som('luz', n); FX.estouro(v.g.position.x, y0, v.g.position.z, '#ffe08a', 16, 3);
  tw(.9, k => { const a = k * 9, r = 1.1 * (1 - k); v.g.position.set(px + sin(a) * r, mix(y0, py + .8, k) + sin(k * PI) * .9, pz + cos(a) * r); v.g.scale.setScalar(1 - k * .7); }).then(() => { v.g.visible = false; v.g.scale.setScalar(1); });
  ganharXp(B.rewards.fireflyXp); UI.contaLuz(n); UI.balao([v.d.fala]); const m = B.rewards.fireflies.find(q => q.at === n); if (m) { vinheta('item'); UI.aviso(`${n} vaga-luzes`, `${m.t} Vocês também acharam: ${ganharItens(m.items)}.`, 'luz'); }
  if (STORY.luzes.premios[n]) recados.push(STORY.luzes.premios[n].lines); salvar(); }
const recados = []; let premioT = 0; // o desenho das luzes conversa quando tudo está calmo
async function cenaLivre(lines) { modoDe('cena'); await dialogo(lines, {}); modoDe('andar'); graca = max(graca, 2); }

// ================================================================ VILA VIVA: casas, compras, mural, cantos e aconchego (regras em BALANCE.town, falas em STORY.town, desenhos em town.js)
const livre = () => modoDe(R === casa ? 'casa' : 'andar'), juntaTexto = (a, n) => a + (n ? (a ? ' e ' : '') + n + ' lascas' : '');
// ---------------------------------------------------------------- lascas: soma, contador e as faíscas que voam até a Dalva
const voando = []; let nVoa = 0;
function chuva(n, x, y, z) { for (let i = 0; i < n; i++) { let m = voando.find(q => q.k >= 1); if (!m) { if (voando.length >= 10) return; m = { g: TOWN.moeda(T), k: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, d: 0 }; sc.add(m.g); voando.push(m); } const a = i * 2.4 + Math.random(); m.k = 0; m.d = i * .055; m.x = x; m.y = y; m.z = z; m.vx = sin(a) * (.8 + Math.random() * .7); m.vz = cos(a) * (.8 + Math.random() * .7); m.g.visible = false; nVoa++; } }
function moedas(dt) { if (!nVoa) return; for (const m of voando) { if (m.k >= 1) continue; if (m.d > 0) { m.d -= dt; continue; } m.k = min(1, m.k + dt / .85); const k = m.k, a = min(1, k / .45), b = ss(.42, 1, k); m.g.visible = k < 1; m.g.position.set(mix(m.x + m.vx * a, px, b), mix(m.y + sin(a * PI * .8) * 1.1 - .3 * a, py + .75, b), mix(m.z + m.vz * a, pz, b)); m.g.scale.setScalar(1 - b * .5); m.g.userData.anim(t * 2.4 + m.vx * 9); if (k >= 1) { nVoa--; som('moeda'); FX.estouro(px, py + 1, pz, '#ffd27a', 3, 1.2); } } }
function lascas(n, x, y, z) { if (!n) return; S.vila = W.ganhar(S.vila, n); UI.lascas(n); if (x != null) chuva(min(8, max(2, n)), x, y, z); }
// ---------------------------------------------------------------- lanterna melhorada: vidro limpo, pavio trançado, refletor de panela
let enfeite = null, nLan = 0;
function lanterna() {
  const n = S.vila.oficina.filter(i => i.startsWith('lan')).length; brilhoB = 1 + n * .3; luzL = .55 + n * .05; luzP.distance = 7 + n * .4; heroi.userData.lamp = brilhoB; const b = heroi.userData.bones && heroi.userData.bones.lampiao; if (!b || n === nLan) return; nLan = n; const j = heroi.userData.junta; if (j) j.desliga(); if (enfeite) { b.remove(enfeite); enfeite.geometry.dispose(); enfeite = null; } b.scale.setScalar(1 + n * .13); if (!n) { if (j) fundir(heroi, true); return; }
  const m = new MUNDO.Molde(), G = MUNDO.G, y = -.15, x = .023; m.em(0, 0, 0); m.add(G.oct, '#fff6d0', x, y, 0, .042, .062, .042, 0, .4, 0, { brilho: 2.6 }); for (const s of [-1, 1]) m.add(G.toro, '#ffc65a', x, y + s * .058, 0, .05, .05, .05, PI / 2);
  if (n > 1) for (let i = 0; i < 6; i++) m.add(G.esfM, ['#d8486a', '#ffe9c8', '#3f97a6'][i % 3], x + (i % 2 - .5) * .014, y - .075 - i * .017, 0, .013, .012, .013); if (n > 2) m.add(G.torno([[.001, 0], [.06, .006], [.1, .03], [.125, .06], [.118, .06], [.09, .036], [.001, .014]], 16), { de: '#8d9ac0', ate: '#f4f8ff' }, x, y, -.075, 1, 1, 1, PI / 2).add(G.toro, '#ffc65a', x, y, -.018, .12, .12, .1);
  enfeite = m.malha(false); b.add(enfeite); if (j) fundir(heroi, true); }
// ---------------------------------------------------------------- mural da praça
const abertos = () => W.pedidos(S.vila, S.flag).filter(p => p.estado === 'aceito'), filaB = [], feitosLuta = [];
function poeMural() { if (!mundo.mural) return; mundo.mural.papeis(S.flag ? W.pedidos(S.vila, S.flag).filter(p => p.estado === 'novo').length : 0); const q = S.vila.mural.m1; mundo.papel.g.visible = !!q && !q.ok; }
function conta(tipo, alvo) { // avisa o mural do que aconteceu; quem não aceitou pedido nenhum não vê nada
  const a = S.vila, r = W.contar(a, tipo, alvo); S.vila = r.vila; for (const id in r.vila.mural) { const q = r.vila.mural[id], v = a.mural[id]; if (!q.ok && v && q.n > v.n) UI.aviso(VT.mural[id].titulo, `${q.n} de ${W.mural[id].n}.`, 'mural'); } r.feitos.forEach(id => cumprido(id)); UI.objetivo(); return r.feitos; }
function cumprido(id, quieto) { const n = W.mural[id].reward; UI.aviso(VT.quadro.cumprido, `${VT.mural[id].titulo}. ${n} lascas.`, 'mural'); vinheta('item'); UI.lascas(n); chuva(8, px, py + 2.4, pz); if (!quieto) filaB.push(VT.mural[id].feito); UI.novidade('missoes'); poeMural(); }
function avisaFeitos() { while (feitosLuta.length) cumprido(feitosLuta.shift()); UI.objetivo(); } J.feitosLuta = feitosLuta;
function pegarPapel() { som('luz', 5); FX.estouro(mundo.papel.x, py + .5, mundo.papel.z, '#fff0b8', 14, 2.4); conta('achar', 'moinho'); poeMural(); salvar(); }
async function entregar(id) { const p = abertos().find(q => q.kind === 'levar' && [].concat(q.target).includes(id)); if (!p) return false; if (!(S.itens[p.item] > 0)) { UI.aviso(VT.mural[p.id].titulo, `Falta 1 ${STORY.items[p.item].name} na bolsa.`, 'mural'); return false; }
  modoDe('cena'); S.itens[p.item]--; S.vila = W.contar(S.vila, 'levar', id).vila; salvar(); cumprido(p.id, true); await dialogo(VT.mural[p.id].feito, { npc: id }); UI.equipe(); livre(); graca = max(graca, 1.5); return true; }
async function abrirMural() { modoDe('cena'); const q = mundo.mural, y = mundo.chao(q.x, q.z), some = v => { heroi.visible = v; for (const e of equipe) e.g.visible = v; }; some(false); J.painel(retrato ? .56 : 0, retrato ? 0 : .42); J.camera(() => { const d = retrato ? 3.5 : 3.3; quer.set(q.x + sin(q.ry) * d, y + 1.95, q.z + cos(q.ry) * d); olhar.set(q.x, y + 1.5, q.z); }); corte = 1; som('menu');
  await UI.mural(id => { const r = W.aceitar(S.vila, id, ctxV()); S.vila = r.vila; som('abrir'); UI.novidade('missoes'); r.feitos.forEach(f => cumprido(f)); poeMural(); salvar(); }); some(true); J.painel(0); J.camera(null); yaw = q.ry + 1.15; recente = .8; corte = 1; UI.objetivo(); modoDe('andar'); graca = max(graca, 1.5); }
// onde fica cada pedido aberto, para o mapa e para a linha pequena do objetivo
function pontosPedidos() { const o = [], m = mundo; for (const p of abertos()) { const poe = (x, z) => o.push({ id: p.id, x, z }), v = S.vila.mural[p.id].vistos; if (p.kind === 'achar') poe(m.papel.x, m.papel.z); else if (p.kind === 'levar') poe(m.npcs[p.target][0], m.npcs[p.target][1]); else if (p.kind === 'lutar') { if (p.target === 'gotejo') poe(...m.pontos.gruta); else poe(...(p.target === 'brasouro' ? [0, 30] : [1, -10])); } else if (p.kind === 'visitar') { for (const k of [].concat(p.target)) if (!v.includes(k)) { if (m.placas[k]) poe(m.placas[k].x, m.placas[k].z); else if (m.vistas[k]) poe(...m.vistas[k]); } } else for (const k in m.mudos) if ((p.target === '*' || p.target === k) && !v.includes(k)) poe(m.mudos[k].x, m.mudos[k].z); } return o; }
J.pedidoPerto = () => { const l = abertos(); if (!l.length) return ''; let m = l[0]; if (R === mundo && l.length > 1) { let d = 1e9; for (const q of pontosPedidos()) { const e = hypot(q.x - px, q.z - pz); if (e < d) { d = e; m = l.find(p => p.id === q.id); } } } return VT.mural[m.id].objetivo + (m.n > 1 ? ` (${m.feito} de ${m.n})` : ''); };
// ---------------------------------------------------------------- cantos com lascas: basta passar por cima
function pegarCanto(c) { c.feito = true; const r = W.canto(S.vila, c.id, c.tipo); if (!r.lascas) return; S.vila = r.vila; c.g.userData.usar(); som(c.tipo === 'pedra' ? 'pedra' : 'passo'); J.tremer(.08); FX.estouro(c.x, c.y + .5, c.z, c.tipo === 'folhas' ? '#ff9a4a' : '#ffd27a', 18, 3); UI.lascas(r.lascas); chuva(r.lascas, c.x, c.y + .4, c.z); UI.aviso(`${r.lascas} lascas`, sorteia(Math.random() < .65 ? VT.cantosPor[c.tipo] : VT.cantos, 'canto'), 'lasca'); salvar(); }
// ---------------------------------------------------------------- aconchego: cada nível tem uma cena curta, com a mudança acontecendo à vista
let aberto = false; // cena de aconchego: tudo num plano só, sem trocar de câmera
const nivelVisto = () => { let n = 0; while (n < 5 && S.cenas.includes('nivel' + (n + 1))) n++; return n; };
function zilda() { if (npcs.zilda || !window.TOWN) return; const g = sombraLeve(pessoa('zilda')); fundir(g, true); g.visible = false; sc.add(g); npcs.zilda = { id: 'zilda', g, x: 0, z: 0, face: 0, base: null, r: 'vila', visivel: false, fala: 0 }; }
function gentePraca() { // quem voltou, e quem parou para sentar
  const n = nivelVisto(), b = mundo.viva ? mundo.viva.bancos : []; if (n >= 3) { zilda(); const q = b.find(k => k.de === 'zilda'), z = npcs.zilda; if (q && z) { z.base = [q.x, q.z, q.face]; z.x = q.x; z.z = q.z; z.face = q.face; z.visivel = true; } } else if (npcs.zilda) npcs.zilda.visivel = false;
  if (n >= 2 && jaFoi('vesper') && b[1]) { const q = npcs.quiteria; q.x = b[1].x; q.z = b[1].z; q.face = b[1].face; q.senta = b[1].alt; } }
function palcoNivel(n) { const c = (id, a, b) => TOWN.casa(id).px(a, b); return { // foco: para onde se olha; cam: x, z, altura, altura do olhar
  1: { foco: c('padaria', 0, 2), cam: [...c('padaria', .2, 9.4), 2.3, 1.25], dalva: c('padaria', -1.5, 4.3), gente: { quiteria: c('padaria', 1.3, 4), anselmo: c('padaria', 2.5, 4.5) } },
  2: { foco: [-50.2, -18.9], cam: [-49.6, -12.9, 3.1, .9], dalva: [-52.4, -17], gente: { nonato: [-51.4, -16.9], quiteria: [-48.6, -16.9], cidalia: [-47.6, -17.2] } },
  3: { foco: [-60, -3], cam: [-52.4, -2.6, 2.3, 1.7], dalva: [-57.6, -5], gente: { zilda: [-57.9, -2.6], cidalia: [-57.6, -1.5] } },
  4: { foco: [-52.6, -13], cam: [-49.4, -4.6, 1.9, 2.3], dalva: [-52.3, -7.6], gente: { bento: [-51.3, -8.5], cidalia: [-50.3, -8.9] } },
  5: { foco: c('rute', 0, 1.8), cam: [...c('rute', .6, 9), 2.2, 1.3], dalva: c('rute', -.7, 4.4), gente: { cidalia: c('rute', 1.5, 4.2), nonato: c('rute', 2.5, 4.6) } } }[n]; }
async function cenaNivel(n) {
  const q = VT.niveis[n - 1], p = palcoNivel(n), [fx, fz] = p.foco, [px_, pz_] = p.dalva; aberto = true; modoDe('cena'); await UI.cortina(1, .25); if (n === 3) zilda(); for (const id in p.gente) { const g = npcs[id], [x, z] = p.gente[id]; g.visivel = true; g.senta = null; g.x = x; g.z = z; g.face = giro(atan2(px_ - x, pz_ - z), atan2(p.cam[0] - x, p.cam[1] - z), .55); g.g.rotation.y = g.face; }
  px = p.dalva[0]; pz = p.dalva[1]; py = R.chao(px, pz); { const g = Object.values(p.gente)[0]; face = giro(atan2(g[0] - px, g[1] - pz), atan2(p.cam[0] - px, p.cam[1] - pz), .45); } const fr = atan2(p.cam[0] - px, p.cam[1] - pz); parado = true; equipe.forEach((e, i) => { const l = [-1.25, -2.35, -1.7][i], f = [.35, -.1, 1.3][i]; let X = px + cos(fr) * l + sin(fr) * f, Z = pz - sin(fr) * l + cos(fr) * f; if (R.bloqueado(X, Z) || perto2(X, Z)) { X = mix(px, X, .6); Z = mix(pz, Z, .6); } e.x = X; e.z = Z; e.y = null; e.face = fr + .5; }); for (let i = 0; i < RASTRO; i++) { rx[i] = px; rz[i] = pz; }
  const y = R.chao(fx, fz); let gira = 0; const fala_ = V(fx, y, fz), alvoF = V(fx, y, fz); J.camera(dt => { gira += dt; const a = calmo ? 0 : sin(gira * .4) * .3; quer.set(p.cam[0] + a, y + p.cam[2], p.cam[1] + a * .5); const q = retrato ? .62 : .3; alvoF.x += (mix(fx, fala_.x, q) - alvoF.x) * min(1, dt * 4); alvoF.z += (mix(fz, fala_.z, q) - alvoF.z) * min(1, dt * 4); olhar.set(alvoF.x, y + p.cam[3], alvoF.z); }); corte = 1; await UI.cortina(0, .35); await espera(.3); som('magia'); vinheta('novoParceiro'); mundo.aconchego(n, false); UI.clarao('#ffe2a0', .5, .35); for (let i = 0; i < 5; i++) { FX.estouro(fx + (Math.random() - .5) * 5, y + .5 + Math.random() * 1.6, fz + (Math.random() - .5) * 3, ['#ffd27a', '#ff9ac0', '#8fe0a0'][i % 3], 12, 2.6); await espera(.16); } await espera(.7);
  S.cenas.push('nivel' + n); J.painel(.26); await UI.falar(q.lines, { aoMostrar: l => { falando = l.who; const g = ator(l.who); if (g) fala_.copy(g.position); } }); falando = null; J.painel(0); await UI.cortina(1, .2); parado = false; J.camera(null); povoar(); montarPontos(); porta(px, pz, yawPara(px, pz, fx, fz), face); await UI.cortina(0, .3); UI.aviso(`${VT.aconchego.nome} ${n}: ${q.nome}`, W.aconchego.perks[n - 1].t, 'casa'); UI.novidade('missoes'); salvar(); aberto = false; modoDe('andar'); graca = max(graca, 3); }
// ---------------------------------------------------------------- o que a vila confere enquanto se anda
let vilaT = 0, calmaT = 0, pedTxt = '';
function passoVila(dt) {
  const L = R.cantos; if (L) for (const id in L) { const c = L[id], a = px - c.x, b = pz - c.z, d = a * a + b * b; c.g.visible = d < 1400; if (d > 400) continue; c.g.userData.update(t); if (!c.feito) { if (Math.random() < dt * 1.6) FX.sobe(c.x, c.y + .5, c.z, '#ffd97a'); if (d < 1.35 && S.flag) pegarCanto(c); } }
  if ((vilaT += dt) < .5) return; vilaT = 0; if (feitosLuta.length) avisaFeitos(); if (filaB.length && !UI.balaoAberto()) UI.balao(filaB.shift()); const calma = graca <= 0 && !recados.length && !filaB.length && !UI.balaoAberto();
  const p = J.pedidoPerto(); if (p !== pedTxt) { pedTxt = p; UI.objetivo(); }
  if (R !== mundo || !S.flag) return; calmaT = calma && regiao === 'vila' ? calmaT + .5 : min(calmaT, 0); if (calmaT >= 2 && nivelVisto() < J.nivelVila()) { calmaT = -30; cenaNivel(nivelVisto() + 1); return; }
  if (S.tempo > 180 && calma && !S.cenas.includes('dicaVila') && (jaFoi('coruja') || (jaFoi('luta1') && regiao === 'vila')) && S.vila.lascas >= 18) { S.cenas.push('dicaVila'); UI.dica('Lascas de luz valem pão e melhorias nas casas com placa, lá na vila.'); }
}
// ---------------------------------------------------------------- entrar numa casa
CLIMAS.casa = { topo: cru('#000000'), meio: cru('#000000'), hor: cru('#000000'), nev: cru('#000000'), sol: linC('#ffffff'), hc: linC('#ffffff'), hg: linC('#ffffff'), n0: 14, n1: 40, ps: 1, ph: .7, est: 0 };
const rua = { x: 0, z: 0, yaw: 0 }, LUGAR = { tatu: 0, lontra: 1, coruja: 2 }, ACORDADO = { acordado: true }, DORMINDO = {}; let dormindo = false, mostra = null;
function montaCasa(id) {
  const c = TOWN.interior(T, id, MUNDO.U.t), noite = jaFoi('vesper'), l = noite ? c.lightNoite : c.light, q = CLIMAS.casa, chao = (x, z) => c.ground(x, z), rep = id === 'repouso'; c.hora(noite ? 1 : 0); if (c.forno) c.forno(noite); if (c.visita) c.visita(jaFoi('fim'));
  for (const k of ['topo', 'meio', 'hor', 'nev']) q[k].set(c.bg); q.sol.copy(linC(l.sun)); q.hc.copy(linC(l.hemiSky)); q.hg.copy(linC(l.hemiGround)); q.ps = l.sunPower; q.ph = l.hemi; q.n0 = c.fog.near; q.n1 = c.fog.far;
  casa = { nome: 'casa', id, dono: VT.lugares[id].dono, c, grupo: c.group, chao, terra: chao, bloqueado: (x, z) => c.blocked(x, z), col: rep ? [] : equipe.map(e => ({ x: c.spots[LUGAR[e.id]].x, z: c.spots[LUGAR[e.id]].z, r: .34, alto: 1 })), regiao: () => 'vila', baus: {}, obst: {}, bicas: [], sinais: [], luzes: {}, vistas: {}, brindes: [], mudos: {}, luz: { p: l.ponto, cor: linC(l.ponto.color) } }; sc.add(c.group); luzE.distance = l.ponto.dist; dormindo = false; mostra = null; }
function desmontaCasa() { hsAlvo = 0; while (fundidos.length) fundidos[0].desliga(); for (const e of equipe) { TOWN.levantar(e.g); e.g.visible = true; e.y = null; } sc.remove(casa.grupo); casa.c.dispose(); casa = null; luzE.distance = 14; luzE.intensity = 0; }
const luzSala = () => { const l = casa.luz; luzE.position.set(l.p.x, l.p.y, l.p.z); luzE.color.copy(l.cor); luzE.intensity = l.p.power * (dormindo ? .5 : 1); };
function poeCasa(dt) { const loja = UI.lojaAberta() || mostra, rep = casa.id === 'repouso'; for (const e of equipe) { const s = casa.c.spots[LUGAR[e.id]], g = e.g; e.x = s.x; e.z = s.z; e.y = s.y == null ? 0 : s.y; g.visible = !loja || mostra === e.id; g.position.set(s.x, e.y + altura(g), s.z); g.scale.setScalar(1); e.face = giro(e.face, mostra === e.id ? .35 : s.face, dt * 7); g.rotation.set(0, e.face, 0); if (rep) TOWN.deitar(g, t, dormindo ? DORMINDO : ACORDADO); else g.userData.anim(t, 0, g.userData.festa ? 'win' : 'idle'); } }
const primeiraVez = e => ORD.find(f => e[f] === e[S.flag]); // a mesma conversa vale para várias bandeiras seguidas
async function entrarCasa(id) {
  aberto = true; modoDe('cena'); parado = false; const q = mundo.placas[id], L = VT.lugares[id]; som('porta'); face = q.face; // a volta: um passo à frente da porta, com a câmera no lado mais livre
  { const a = q.face + PI, X = q.x + sin(a) * 1.7, Z = q.z + cos(a) * 1.7, ruim = R.bloqueado(X, Z) || perto2(X, Z); let m = 1e9; rua.x = ruim ? px : X; rua.z = ruim ? pz : Z; for (const d of [PI, 2.5, -2.5, 2, -2, 1.5, -1.5]) { const s = obstrui(rua.x + sin(a + d) * 6, rua.z + cos(a + d) * 6, rua.x, rua.z) + (PI - abs(d)) * .3; if (s < m) { m = s; rua.yaw = a + d; } } }
  await UI.cortina(1, .2); aberto = false; trocaEspaco(false, id); const c = casa.c; porta(c.entry.x, c.entry.z, 0, c.entry.face); climaAlvo = CLIMAS.casa; clima(1); for (const e of equipe) e.face = c.spots[LUGAR[e.id]].face; poeCasa(0); sombraDe(npcs[casa.dono], true); fundir(heroi); fundir(npcs[casa.dono].g); for (const e of equipe) fundir(e.g); corte = 1; aqueceTudo(1); UI.cortina(0, .28);
  const x0 = px, z0 = pz; await tw(.75, k => { px = mix(x0, c.counter.x, k); pz = mix(z0, c.counter.z, k); vel = 2; face = atan2(c.counter.x - x0, c.counter.z - z0); }); vel = 0; face = c.counter.face; if (!S.cenas.includes('dicaVila')) S.cenas.push('dicaVila');
  const m8 = S.vila.mural.m8, k = `en-${id}-${primeiraVez(L.entrada)}`; if (m8 && !m8.ok && !m8.vistos.includes(id)) await dialogo(VT.mural.m8.visita[id]); else if (!S.cenas.includes(k)) { S.cenas.push(k); await dialogo(L.entrada[S.flag]); } else UI.balao([{ who: casa.dono, t: sorteia(L.oi, 'oi' + id) }]);
  conta('visitar', id); salvar(); modoDe('casa'); }
async function sairCasa() { if (R !== casa || modo === 'cena') return; const id = casa.id, l = VT.lugares[id].saida.filter(noTempo); modoDe('cena'); som('porta'); await UI.cortina(1, .2); aberto = true; trocaEspaco(false); porta(rua.x, rua.z, rua.yaw, mundo.placas[id].face + PI); chegou(1); clima(1); aqueceTudo(1); await UI.cortina(0, .26); aberto = false; modoDe('andar'); graca = 2; salvar(); UI.balao(sorteia(l, 'sai' + id).lines); }
const papoNovo = () => VT.lugares[casa.id].conversa.find(q => !S.conversas.includes(q.id) && noTempo(q));
J.casa = {
  get id() { return casa && casa.id; }, get dono() { return casa && casa.dono; }, sair: () => sairCasa(), novo: () => { const l = ladoDe(casa.dono), s = l && S.lados[l.id]; return !!papoNovo() || (!!l && (!s || !s.p || !!s.a)); },
  async conversar() { const l = ladoDe(casa.dono), s = l && S.lados[l.id]; if (l && (!s || !s.p || s.a)) return falarCom(casa.dono); const q = papoNovo(); if (!q) return UI.balao([{ who: casa.dono, t: sorteia(VT.lugares[casa.id].oi, 'oi' + casa.id) }]); modoDe('cena'); S.conversas.push(q.id); await dialogo(q.lines); salvar(); modoDe('casa'); },
  async descansar() { const L = VT.lugares.repouso, falta = S.energia < B.energy.max || S.membros.some(m => m.hp < vidaMax(m)); modoDe('cena'); dormindo = true; await UI.cortina(.72, .4); for (let i = 0; i < 6; i++) { const e = equipe[i % equipe.length]; FX.nota(e.x, e.y + .9, e.z, i % 2 ? '#a9c8ff' : '#ffe2a0'); await espera(.13); } if (falta) curarTudo(); else som('cura'); await espera(.35); dormindo = false; await UI.cortina(0, .4);
    const d = VT.descanso.find(q => !S.conversas.includes(q.id) && noTempo(q) && q.com.every(membro)), f = { who: 'cidalia', t: falta ? sorteia(L.cura, 'cura') : L.semPrecisar[0] }; if (d) { S.conversas.push(d.id); await dialogo([f, ...d.lines]); } else UI.balao([f]); salvar(); modoDe('casa'); },
  abrir() { modoDe('loja'); som('menu'); UI.loja(true); }, fechar() { UI.loja(false); som('toque'); modoDe('casa'); },
  prateleira: () => W.loja(S.vila, J.ctxVila()).filter(o => o.lugar === casa.id),
  async comprar(id) { // devolve o que aconteceu; a tela da loja mostra
    const c = J.ctxVila(), o = W.loja(S.vila, c).find(q => q.id === id), r = W.comprar(S.vila, c, id); if (!r.ok) { som('erro'); return { ok: false, o }; } S.vila = r.vila; if (o.tipo === 'item') S.itens = B.addItems(S.itens, r.itens, c.pocket).items; UI.lascas(-o.price); salvar(); som('moeda'); const p = casa.c.npc; npcs[casa.dono].feliz = .95; UI.clarao('#ffe2a0', .35, .28); FX.estouro(p.x, 1.35, p.z + .75, '#ffd27a', 20, 2.6);
    if (o.tipo === 'reforma') { mundo.reformar(S.vila.reformas); vinheta('item'); } else if (o.tipo === 'melhoria') await festejo(id); return { ok: true, o }; } };
async function festejo(id) { // a peça nova, vista de perto em quem usa
  const ac = id.startsWith('ac_') && id.slice(3), c = casa.c; let x = px, z = pz, y = 1.15, d = 2.3; modoDe('cena'); UI.loja(false); await UI.cortina(1, .16); vinheta('evolucao');
  if (ac) { const e = J.equipeEm(ac); veste(e.g, ac, 0); mostra = ac; e.face = .35; x = e.x; z = e.z; y = .55; d = 2.5; UI.equipe(); } else { lanterna(); mostra = '-'; face = .3; gesto = true; }
  heroi.visible = !ac; J.camera(() => { quer.set(x + 1.15, y + .95, z + d * 1.75); olhar.set(x, y, z); }); zoomAlvo = retrato ? 24 : 18; corte = 1; await UI.cortina(0, .22); const g = ac ? J.equipeEm(ac).g : heroi; g.userData.festa = 1; FX.anel(x, .05, z, '#ffd27a', 2.6, .7); for (let i = 0; i < 4; i++) { FX.estouro(x + (Math.random() - .5) * 1.4, y + Math.random() * .7, z + .3, i % 2 ? '#ffd27a' : '#fff6dc', 10, 1.8); await espera(.14); } await espera(.45); gesto = false; g.userData.festa = 0;
  await dialogo(VT.oficina[id].entrega); await UI.cortina(1, .16); J.camera(null); zoomAlvo = 0; mostra = null; heroi.visible = true; face = c.counter.face; corte = 1; modoDe('loja'); UI.loja(true); await UI.cortina(0, .2); }
// peças que a luta vai precisar vestir ficam prontas atrás da passagem, para a evolução não engasgar
J.aquecer = () => { for (const m of S.membros) if (S.vila.oficina.includes('ac_' + m.id)) B.partners[m.id].evo.forEach((e, i) => { const k = m.id + (i + 1); if (S.lv >= e.level && !(reserva[k] && reserva[k].length)) largar(pegar(m.id, i + 1)); }); };

// ---------------------------------------------------------------- pontos de interação do espaço ativo
let pontos = [], perto = null; const seta = MUNDO.halo('#fff2b0', .55, 0); sc.add(seta);
const P = (x, z, r, rotulo, fazer, o = {}) => pontos.push(Object.assign({ x, z, r, rotulo, fazer, y: 1.6 }, o));
const PRESO = { vila2: 'ob-tanque', floresta2: 'ob-bau2', floresta3: 'ob-bau3', corrompida2: 'ob-bau5', gruta2: 'gruta-fio', gruta3: 'gruta-agua' };
function montarPontos() {
  pontos = []; if (perto) UI.acao(null); perto = null; if (R === casa) return; const fora = R === mundo, m = mundo.pontos;
  for (const id in npcs) { const n = npcs[id]; if ((n.r === 'gruta') === !fora && n.base) P(n.x, n.z, 2.3, () => n.visivel ? 'Falar' : null, () => falarCom(id), { y: 2.1, npc: n }); }
  for (const b of R.bicas) P(b.x, b.z, b.r + .3, () => S.flag ? 'Beber' : null, () => { FX.agua(b.x, R.chao(b.x, b.z) + 1.4, b.z); curarTudo('Toda a equipe recuperou vida e energia.'); });
  R.sinais.forEach((s, i) => { const l = STORY.signs.filter(q => q.region === s.region), k = R.sinais.slice(0, i).filter(q => q.region === s.region).length; if (l[k]) P(s.x, s.z, 1.9, () => 'Ler', () => UI.placa(l[k].t)); });
  for (const id in R.baus) { const b = R.baus[id]; P(b.x, b.z, 1.9, () => S.baus.includes(id) || (PRESO[id] && !S.obst.includes(PRESO[id])) ? null : 'Abrir', () => abrirBau(id), { y: 1.2 }); }
  for (const id in R.obst) { const o = R.obst[id]; P(o.x, o.z, o.r + 1.75, () => S.obst.includes(id) || (id === 'ob-atalho' && !jaFoi('luta1')) ? null : STORY.obst[o.type].acao, () => usarObst(o), { y: 1.8, grande: 1 }); }
  for (const v of STORY.vistas) { const p = R.vistas[v.id]; if (p) P(p[0], p[1], 2.1, () => 'Olhar', () => verVista(v), { y: 1.5 }); }
  for (const d of STORY.mudos.lista) { const o = R.mudos[d.id]; if (o) P(o.x, o.z, 2.3, () => noTempo(d) ? 'Sinal' : null, () => sinalizar(d, o), { y: 2.6 }); }
  if (fora) {
    for (const id in mundo.placas) { const q = mundo.placas[id]; P(q.x + sin(q.face + PI) * .7, q.z + cos(q.face + PI) * .7, 1.75, () => S.flag ? 'Entrar' : null, () => entrarCasa(id), { y: 2.7 }); }
    if (mundo.mural) { const q = mundo.mural; P(...q.frente, 1.45, () => S.flag ? 'Mural' : null, abrirMural, { y: 2.3 }); P(mundo.papel.x, mundo.papel.z, 1.7, () => mundo.papel.g.visible ? 'Pegar' : null, pegarPapel, { y: 1.1 }); }
    P(...m.gruta, 2.6, () => 'Entrar', () => jaFoi('coruja') ? entrarGruta(false) : UI.balao([STORY.gates.gruta]), { y: 2.2 }); P(...m.fundos, 2, () => jaFoi('ecoante') ? 'Entrar' : null, () => entrarGruta(true));
    P(...mundo.luzes.l1, 1.8, () => S.obst.includes('balde') ? null : 'Virar', virarBalde, { y: 1.2 });
    for (const id of ['laje', 'prumo']) P(...m[id], 2.1, () => S.obst.includes('ob-' + id) && !(S.lados[id] && S.lados[id].a) ? 'Pegar' : null, () => achar(id));
    P(...m.lampiao, 2.6, () => S.flag === 'vesper' ? 'Tocar' : null, cenaFinal, { y: 2.6 }); P(...m.tirolesa, 2.3, () => jaFoi('vesper') ? 'Deslizar' : null, tirolesa, { y: 2 }); P(...m.vesper, 3, () => jaFoi('vesper') ? 'Falar' : null, () => falarCom('vesper'), { y: 3.4 });
  } else if (R.c.sopa) { const [a, b] = R.c.portaoP; P(a, b, 4.6, () => jaFoi('tamandua') ? 'Entrar' : null, () => passaVaral(true), { y: 3 }); const v = R.c.voltaV, n = R.c.ninhoP; P(v.x, v.z, 2.4, () => 'Sair', () => passaVaral(false), { y: 2.4 }); P(n[0], n[1], 5.2, () => jaFoi('ninamba') ? 'Falar' : null, () => falarCom('ninamba'), { y: 4 });
    { const c = R.c, [x, z] = c.passoR, w = c.voltaR, [a, b] = c.corpoR; P(x, z, 2.4, () => jaFoi('ninamba') ? 'Entrar' : null, () => jaFoi('janta') ? passaRemanso(true) : UI.balao([STORY.gates.remanso]), { y: 2.6 }); P(w.x, w.z, 2.2, () => 'Sair', () => passaRemanso(false), { y: 2.4 }); P(a, b, 4.8, () => jaFoi('tracolha') ? 'Falar' : null, () => falarCom('tracolha'), { y: 4.4 }); }
  } else { const c = R.c; P(c.exit.x, c.exit.z, 2, () => 'Sair', () => sairGruta(false), { y: 2 }); if (c.exit2) P(c.exit2.x, c.exit2.z, 2.4, () => jaFoi('ecoante') ? 'Sair' : null, () => sairGruta(true), { y: 2 }); P(c.boss.x, c.boss.z, 4.6, () => jaFoi('ecoante') ? 'Falar' : null, () => falarCom('ecoante'), { y: 3.2 });
    for (const b of R.brindes) { const h = b.h || (b.h = MUNDO.halo('#9ff5e0', 1.5, .7)); h.position.set(b.x, R.chao(b.x, b.z) + .6, b.z); h.visible = !S.baus.includes(b.id); R.coisas.add(h); P(b.x, b.z, 1.7, () => S.baus.includes(b.id) ? null : 'Pegar', () => { S.baus.push(b.id); h.visible = false; vinheta('novoParceiro'); FX.coluna(b.x, h.position.y - .5, b.z, '#ffd27a', .8, 1.2); FX.estouro(b.x, h.position.y, b.z, '#9ff5e0', 26, 3.6); J.tremer(.15); UI.achado(b.id, achados()); { const n = W.earn.bau[b.id] || 0; if (n) UI.aviso('Junto veio', n + ' lascas.', 'lasca'); lascas(n, b.x, h.position.y, b.z); } ganharXp(B.rewards.chestXp); presente(b.id); salvar(); }, { y: 1.4 }); } }
}
function agir() { if (modo !== 'andar' || !perto || !perto.rotulo()) return; const p = perto; /* dois toques no mesmo quadro não abrem o baú duas vezes */ som('toque'); vel = 0; if (!p.grande) face = atan2(p.x - px, p.z - pz); p.fazer(); } J.agir = agir;
function procuraPonto(dt) {
  let m = null, md = 9; for (const p of pontos) { const dx = px - p.x, dz = pz - p.z; if (dx > 7 || dx < -7 || dz > 7 || dz < -7) continue; const d = hypot(dx, dz); if (d < p.r && d < md && p.rotulo()) { m = p; md = d; } }
  if (m !== perto) { perto = m; UI.acao(m ? m.rotulo() : null); } const o = seta.material; if (m) { seta.position.set(m.x, R.chao(m.x, m.z) + m.y + sin(t * 4) * .1, m.z); o.opacity = min(.9, o.opacity + dt * 5); } else o.opacity = max(0, o.opacity - dt * 5); }

function abrirBau(id) { const b = R.baus[id], d = B.rewards.chests.find(q => q.id === id), y = R.chao(b.x, b.z); S.baus.push(id); som('bau'); tw(.5, k => b.abrir(1 - (1 - k) ** 3)); espera(.22).then(() => { FX.estouro(b.x, y + .8, b.z, '#ffd27a', 22, 3.4); vinheta('item'); }); UI.achado(id, achados()); const nl = W.earn.bau[id] || 0; UI.aviso('Junto veio', juntaTexto(ganharItens(d ? d.items : { seiva: 1 }), nl) + '.', 'bau'); lascas(nl, b.x, y + .9, b.z); ganharXp(B.rewards.chestXp); presente(id); salvar(); }
function presente(id) { // comentário e marcos dos achados
  const q = STORY.achados.itens[id], n = achados(), m = B.rewards.finds.find(f => f.at === n); UI.balao([q.fala]); if (id === 'toca') UI.aviso('Reforço novo', B.rewards.twin.t, 'luz'); if (m) UI.aviso(`${n} achados`, m.t, 'bau'); if (n === Object.keys(STORY.achados.itens).length) recados.push(STORY.achados.completo); }
function virarBalde() { S.obst.push('balde'); som('abrir'); const b = mundo.balde, y = mundo.terra(b.position.x, b.position.z); tw(.4, k => { b.rotation.x = 1.5 * k; b.position.y = y + sin(k * PI) * .4 + k * .2; }); FX.estouro(b.position.x, y + .4, b.position.z, '#ffe08a', 10, 2); salvar(); }
const ultima = {}; function sorteia(l, k) { let i = floor(Math.random() * l.length); if (l.length > 1 && i === ultima[k]) i = (i + 1) % l.length; ultima[k] = i; return l[i]; }
async function usarObst(o) { // a habilidade de cada parceiro
  const d = STORY.obst[o.type]; if (!disposto(d.parceiro)) { som('erro'); return UI.balao(sorteia(d.sem, o.type + 's')); }
  modoDe('cena'); parado = true; UI.balao(sorteia(d.com, o.type)); const e = J.equipeEm(d.parceiro), g = e.g, an = s => g.userData.anim(t, 0, s), a = atan2(o.x - px, o.z - pz), rr = (o.r || .8) + .9, ax = o.x - sin(a) * rr, az = o.z - cos(a) * rr, alvoF = o.alvo || o, y = R.chao(o.x, o.z), h = altura(g), xa = e.x, za = e.z; e.ocupado = true;
  J.camera(() => { quer.set(px - sin(a) * 4.6 + cos(a) * 2.6, py + 3.2, pz - cos(a) * 4.6 - sin(a) * 2.6); olhar.set(o.x, y + .9, o.z); });
  await tw(.45, k => { e.x = mix(xa, ax, k); e.z = mix(za, az, k); g.position.set(e.x, R.chao(e.x, e.z) + h, e.z); g.rotation.y = giro(g.rotation.y, atan2(ax - xa, az - za), .3); g.userData.anim(t, 1, 'walk'); }); g.rotation.y = e.face = a;
  if (o.type === 'pedra') { await tw(.32, () => an('attack')); await tw(.3, k => { g.position.set(mix(ax, o.x, k * .55), y + sin(k * PI) * 1.1, mix(az, o.z, k * .55)); g.rotation.x = k * 2 * PI; }); g.rotation.x = 0; som('pedra'); J.tremer(.5); FX.estouro(o.x, y + 1, o.z, '#ffb070', 26, 5); FX.lascas(o.x, y + 1, o.z, '#c9a08c', 26); R.abrir(o.id); await tw(.35, () => an('idle')); }
  else if (o.type === 'fio') { await tw(.35, () => an('attack')); for (let i = 0; i < 3; i++) { som('fio'); FX.raio(g.position.x, g.position.y + 1.3, g.position.z, o.x + (i - 1) * .8, y + .8, o.z, '#ffe27a'); UI.clarao('#fff2b0', .25); await espera(.14); } R.abrir(o.id); J.tremer(.2); const po = o.alvo && o.alvo.poste; if (po) FX.estouro(po[0], R.chao(...po) + 4, po[1], '#ffd27a', 26, 3); else FX.estouro(alvoF.x, y + 1.2, alvoF.z, '#9fc4ff', 24, 4); await tw(.6, () => an('win')); }
  else if (o.type === 'clarao') { som('magia'); let n = 0; await tw(1.2, k => { an('win'); if (k * 14 > n) { n++; const q = n * 2.4, X = o.x + sin(q) * .4, Z = o.z + cos(q) * .4; FX.solta(X, y + 2.4, Z, (g.position.x - X) * 1.5, -1.5, (g.position.z - Z) * 1.5, '#ffcf6b', .35, .65, 0); } if (k > .55) R.abrir(o.id); }); FX.estouro(o.x, y + .8, o.z, '#9a86ff', 24, 3); }
  else { som('agua'); let n = 0; await tw(1.1, k => { an('win'); if (k * 9 > n) { n++; FX.nota(g.position.x, g.position.y + 1.2, g.position.z, '#7ff5ee'); FX.agua(o.x + sin(n * 2) * (o.r || 1) * .7, y + .4, o.z + cos(n * 2) * (o.r || 1) * .7); } if (k > .3) R.abrir(o.id); }); }
  S.obst.push(o.id); laco(d.parceiro, B.affinity.gain.mapSkill); await tw(o.type === 'agua' ? .8 : .35, () => an('idle')); e.x = g.position.x; e.z = g.position.z; e.ocupado = false; J.camera(null); parado = false;
  if (o.id === 'ob-poste') return achar('poste'); if (o.id === 'v-clarao') return achar('travesseiro'); if (o.id === 'v-sino') { som('sinal'); J.tremer(.35); return achar('sino'); } if (o.id === 'r-fundo') return achar('cachorro'); if (o.id === 'ob-atalho') UI.aviso('Atalho aberto', 'Agora dá para cortar caminho entre a gruta e a vila.', 'mapa'); salvar(); perto = null; modoDe('andar'); }
async function achar(id) { const l = STORY.sides.find(q => q.id === id), s = S.lados[id] || (S.lados[id] = {}); if (!s.a) { modoDe('cena'); const p = id === 'poste' ? [8.4, 28.6] : R.c && R.c.pontosV && R.c.pontosV[id] || mundo.pontos[id]; await dialogo(l.achar, { foco: p }); s.a = 1; if (mundo[id]) mundo[id].visible = false; vinheta('item'); FX.estouro(p[0], R.chao(...p) + 1, p[1], '#ffd27a', 20, 3); UI.aviso(l.nome, (s.p ? '' : 'Alguém deve estar procurando. ') + l.volta + '.', 'missao'); UI.novidade('missoes'); salvar(); } perto = null; modoDe('andar'); }
// ---------------------------------------------------------------- o sinal feito com o dedo
let gesto = false, brilhoL = 1, brilhoB = 1, luzL = .55, janelaT = 0; // brilhoB e luzL crescem com as melhorias da lanterna
 const haloMao = MUNDO.halo('#ffd27a', 2.6, 0); haloMao.visible = false; sc.add(haloMao);
const pedeSinal = async txt => { J.painel(.24); await UI.fazSinal(txt, v => { gesto = v; if (v) FX.estouro(px, py + 1.9, pz, '#ffd27a', 5, 1.4); }); gesto = false; };
function passoSinal(dt) { // lanterna no alto enquanto o dedo segura, e a janela do Bento que pisca sozinha
  brilhoL += ((gesto ? R === casa ? 2 : 5 : 1) - brilhoL) * min(1, dt * 16); if (abs(brilhoL - 1) > .02) heroi.userData.lamp = brilhoL * brilhoB; const k = (brilhoL - 1) / 4; haloMao.visible = k > .02; if (haloMao.visible) { const b = heroi.userData.bones && heroi.userData.bones.anteD; if (b) b.localToWorld(haloMao.position.set(0, -.34, 0)); else haloMao.position.set(px, py + 1.8, pz); haloMao.material.opacity = k * .9; haloMao.scale.setScalar(.8 + k * 1.7); }
  const j = mundo.janelaBento, on = modo !== 'intro' && R === mundo && jaFoi('luta1') && !jaFoi('vesper') || R === mundo && jaFoi('fim'); j.h.visible = on; if (!on) return; const a = janelaT; janelaT = (janelaT + dt) % 11; const q = janelaT < .15 || (janelaT > .3 && janelaT < .45) || (janelaT > .6 && janelaT < 1.7); j.h.material.opacity += ((q ? .95 : .05) - j.h.material.opacity) * min(1, dt * 22); if (janelaT < a && modo === 'andar' && hypot(px - j.x, pz - j.z) < 11) som('resposta'); }
async function sinalizar(d, o) {
  modoDe('cena'); parado = true; const novo = !S.mudos.includes(d.id), a = atan2(o.x - px, o.z - pz), lado = obstrui(px - sin(a) * 2.6 + cos(a) * 2.5, pz - cos(a) * 2.6 - sin(a) * 2.5, o.x, o.z) <= obstrui(px - sin(a) * 2.6 - cos(a) * 2.5, pz - cos(a) * 2.6 + sin(a) * 2.5, o.x, o.z) ? 1 : -1; face = a;
  J.camera(() => { quer.set(px - sin(a) * 2.9 + cos(a) * 2.7 * lado, py + 1.9, pz - cos(a) * 2.9 - sin(a) * 2.7 * lado); quer.y = max(quer.y, R.chao(quer.x, quer.z) + .7); olhar.set(mix(px, o.x, .55), py + 1.35, mix(pz, o.z, .55)); });
  await pedeSinal(STORY.sinal.mudo); if (novo) { o.acende(true); som('luz', 9); UI.clarao('#ffd27a', .5, .4); FX.coluna(o.x, o.y + .2, o.z, '#e08a2e', .8, 1.2); J.tremer(.12); }
  const mudo = S.flag === 'vesper'; await espera(novo ? 1.5 : .8); if (mudo) await espera(1.8); else { o.livre = true; piscaResposta(o.h); await espera(2.1); o.livre = false; }
  const cabe = l => l.every(q => q.who === 'dalva' || disposto(q.who)), l = mudo ? (novo && d.id === 'm6' ? d.lines : sorteia(STORY.mudos.silencio, 'ms')) : jaFoi('fim') ? sorteia(STORY.mudos.volta, 'mv') : novo ? (cabe(d.lines) ? d.lines : STORY.mudos.lista[1].lines) : sorteia(STORY.mudos.responde, 'mr');
  if (novo) await dialogo(l, { foco: [o.x, o.z], fechado: 1 }); J.camera(null); J.painel(0); parado = false; const e0 = S.embalo; curarTudo(); S.embalo = e0;
  if (novo) { S.mudos.push(d.id); for (const m of S.membros) laco(m.id, B.rewards.lamps.bond); const n = S.mudos.length, tot = STORY.mudos.lista.length; vinheta('item'); UI.aviso('Lampião aceso', `A equipe descansou na luz. ${n} de ${tot}.`, 'lampiao'); ganharXp(B.rewards.lamps.xp); if (n === tot) UI.aviso(STORY.mudos.completo, B.rewards.lamps.t, 'lampiao'); } else UI.balao(l);
  perto = null; conta('acender', d.id); salvar(); modoDe('andar'); graca = max(graca, 2); }
function piscaResposta(h, quieto) { // alguém repete o sinal do outro lado
  if (!quieto) som('resposta'); const e = h.scale.x; tw(2, k => { const s = k * 2, q = s < .16 || (s > .3 && s < .46) || (s > .6 && s < 1.7) ? 1 : 0; h.scale.setScalar(e + q * 2.6); h.material.opacity = .25 + q * .5; }).then(() => h.scale.setScalar(e)); }
async function verVista(v) { modoDe('cena'); const novo = !S.vistas.includes(v.id); await dialogo(v.id === 'janela' && (S.vila.mural.m8 || {}).ok ? VT.mural.m8.janela : v.lines, { foco: R.vistas[v.id], vista: v.id }); if (novo) { S.vistas.push(v.id); ganharXp(B.rewards.chestXp); UI.aviso('Lembrança guardada', `${S.vistas.length} de ${STORY.vistas.length} vistas.`, 'vista'); } conta('visitar', v.id); salvar(); modoDe('andar'); }
const ladoDe = id => { const l = STORY.sides.find(q => q.dono === id); return l && jaFoi(l.de) && (!l.precisa || membro(l.precisa)) && !(S.lados[l.id] && S.lados[l.id].f) ? l : null; };
async function falarCom(id) { // conversa solta, missões e entrega de pedido do mural
  const d = falaDe(id); if (!d || !d.byFlag[S.flag]) return; if (await entregar(id)) return; modoDe('cena'); const l = ladoDe(id), n = npcs[id], solta = d.byFlag[S.flag].map(t => ({ who: id, t })); let premio = null, pede = null, linhas = solta;
  if (l) { const s = S.lados[l.id] || (S.lados[l.id] = {}); if (s.a) { linhas = (s.p ? [] : l.pedido).concat(jaFoi('vesper') && l.conclusaoFim ? l.conclusaoFim : l.conclusao); s.p = 1; premio = l; } else if (!s.p) { linhas = l.pedido; s.p = 1; pede = l; } else if (n.fala++ % 2 === 0) linhas = l.andamento; }
  await dialogo(linhas, { npc: id }); if (pede) { UI.aviso('Missão: ' + l.nome, l.objetivo + '.', 'missao'); UI.novidade('missoes'); }
  if (premio) { S.lados[premio.id].f = 1; const r = B.rewards.missions[premio.id]; const nl = W.earn.missao[premio.id] || 0; vinheta('item'); UI.aviso('Missão concluída', `${r.t} Recompensa: ${juntaTexto(ganharItens(r.items), nl)}.`, 'missao'); ganharXp(r.xp); lascas(nl, n.x, n.g.position.y + 1, n.z); }
  const mim = STORY.escolhas[S.escolha == null ? 2 : S.escolha]; if (mim.npcs[0].id === id && !S.marcas.includes('presente')) { S.marcas.push('presente'); vinheta('item'); UI.aviso('Presente', `${NOMES(id)} deu ${ganharItens(mim.presente)}.`, 'bau'); }
  salvar(); UI.equipe(); livre(); graca = max(graca, 1.5); }
const yawPara = (x, z, X, Z) => atan2(X - x, Z - z) + PI;
let cavalga = null; // posição da equipe durante o deslize
async function tirolesa() { // desliza da torre à praça por cima de tudo que já foi explorado
  modoDe('viagem'); const c = mundo.tirolesa, p = V(), q = V(), sai = [px, py, pz]; som('fio'); faixa('titulo'); let ult = 0; c.getPointAt(0, p); c.getTangentAt(0, q);
  let ka = 0; const cp2 = V(); cavalga = (e, i) => { const k = ka - (i + 1) * .021; if (k < 0) { seguirUm(e); return; } c.getPointAt(k, cp2); const g = e.g, h = g.userData.height; e.x = cp2.x; e.z = cp2.z; e.y = null; g.position.set(cp2.x, cp2.y - .3 - (g.userData.fly ? .4 : h * .95), cp2.z); g.rotation.set(sin(t * 3 + i) * .12, face, 0); g.userData.anim(t, 0, 'win'); };
  J.camera(() => { quer.set(px - q.x * 5.2 + q.z * 1.6, py + 1.8, pz - q.z * 5.2 - q.x * 1.6); olhar.set(px + q.x * 7, py - 1.2, pz + q.z * 7); });
  await tw(1, k => { px = mix(sai[0], p.x, k * k); pz = mix(sai[2], p.z, k * k); py = mix(sai[1], p.y - 1.9, k * k); face = atan2(q.x, q.z); });
  await tw(9.5, k => { const e = k < .1 ? k * k * 5 : .05 + (k - .1) * 1.0556; ka = min(1, e); c.getPointAt(ka, p); c.getTangentAt(ka, q); px = p.x; pz = p.z; py = p.y - 1.9; face = atan2(q.x, q.z); if (t - ult > .05) { ult = t; FX.sobe(px, py + 2, pz, '#ffd27a'); } });
  J.camera(null); cavalga = null; const f = mundo.pontos.lampiao; porta(f[0] - 2, f[1] + 2.4, yawPara(f[0] - 2, f[1] + 2.4, -50, -12)); som('golpe'); FX.poeira(px, py + .1, pz, 14); J.tremer(.2); chegou(1); salvar(); modoDe('andar'); graca = 3; }

// ================================================================ cenas: quem fala, onde fica, para onde a câmera olha
const emCampo = id => { const e = J.equipeEm(id); return e ? e.g : null; }, extra = {};
const ator = q => q === 'dalva' ? heroi : q === 'tamandua' ? emCampo(q) || gTam : npcs[q] ? npcs[q].g : q === 'vesper' ? gVesper : q === 'ninamba' ? gNin : q === 'tracolha' ? gTra : q === 'ecoante' ? gEcoante : q === 'coruja' ? emCampo(q) || gCoruja : q === 'lontra' ? emCampo(q) || gLontra : q === 'tatu' ? emCampo(q) : npcs[q] ? npcs[q].g : null; let falando = null;
const altoDe = g => (g.userData.fly ? g.userData.height * .32 : g.userData.height) * g.scale.x;
function obstrui(ax, az, bx, bz) { // quanto atrapalha a linha entre a câmera e o assunto
  let s = 0; const X = bx - ax, Z = bz - az, L = X * X + Z * Z || 1; for (const c of R.col) { const h = ((c.x - ax) * X + (c.z - az) * Z) / L; if (h > .93) continue; if (h < .02) { if (hypot(c.x - ax, c.z - az) < c.r + .5) s += 2; continue; } if (hypot(ax + X * h - c.x, az + Z * h - c.z) < c.r + .25) s += c.alto > 1.4 ? 2 : .5; }
  if (R === caverna && R.bloqueado(ax, az)) s += hypot(ax - R.boss.x, az - R.boss.z) < 9 ? .4 : 1.2; return s; } J.obstrui = obstrui;
const corpos = []; function tapa(ax, az, g) { // quanto os outros personagens cobrem quem fala
  let s = 0; const X = g.position.x - ax, Z = g.position.z - az, L = X * X + Z * Z || 1; corpos.length = 0; corpos.push(heroi); for (const e of equipe) corpos.push(e.g); if (gVesper) corpos.push(gVesper); if (gEcoante) corpos.push(gEcoante); if (gTam) corpos.push(gTam); if (gTra) corpos.push(gTra); if (gCoruja) corpos.push(gCoruja); if (gLontra) corpos.push(gLontra); for (const id in npcs) if (npcs[id].visivel) corpos.push(npcs[id].g);
  for (const c of corpos) { if (c === g) continue; const a = c.position.x - ax, b = c.position.z - az, h = (a * X + b * Z) / L; if (h > .9 || h < -.12) continue; const l = hypot(a - X * h, b - Z * h); if (l < .85) s += 1.6 * (1 - l / .85) * (h < .45 ? 1.4 : 1); } return s; }
function plano(quem, op) { // escolhe o melhor ângulo livre para enquadrar quem fala
  const g = ator(quem), l = mundo.lampP.position; if (!g) { // vozes sem corpo
    if (quem === 'lampiao' || quem === 'fundo') { quer.set(l.x - 2.6, l.y - .9, l.z + 3.4); olhar.copy(l); return; }
    if (quem === 'acima') { quer.set(px - 6, py + 5, pz - 3); olhar.set(px + 30, py + 5.5, pz + 34); return; }
    if (quem === 'eco') { quer.set(px + 3, py + 2, pz + 5); olhar.set(px - 5, py + 4, pz - 14); return; } }
  const a = g || heroi, p = a.position, h = altoDe(a), o = a === heroi ? (op.par && ator(op.par)) || emCampo('tatu') : heroi, dx = o.position.x - p.x, dz = o.position.z - p.z, base = hypot(dx, dz) > .3 ? atan2(dx, dz) : a.rotation.y, dist = 1.75 + h * 1.25 + (retrato ? .35 : .7), meio = p.y + h * (a.userData.pessoa ? .8 : .62);
  let mel = 1e9, ma = base; for (const d of [.5, -.5, .8, -.8, .2, -.2, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2]) { const s = obstrui(p.x + sin(base + d) * dist, p.z + cos(base + d) * dist, p.x, p.z) * 1.2 + tapa(p.x + sin(base + d) * dist, p.z + cos(base + d) * dist, a) + abs(d) * .28 + (d < 0 ? .04 : 0) + abs(giro(0, base + d - a.rotation.y, 1)) * .22; if (s < mel) { mel = s; ma = base + d; } }
  quer.set(p.x + sin(ma) * dist, meio + .22 + h * .1, p.z + cos(ma) * dist); quer.y = max(quer.y, R.chao(quer.x, quer.z) + .7); olhar.set(p.x, meio, p.z); }
function geral(op) { // plano aberto que mostra todo mundo
  const o = op.par && ator(op.par), t0 = emCampo('tatu').position; let x = (px + t0.x) / 2, z = (pz + t0.z) / 2; if (o && op.par !== 'tatu') { x = (px + o.position.x) / 2; z = (pz + o.position.z) / 2; } else if (op.foco) [x, z] = op.centro;
  const sep = o ? hypot(o.position.x - px, o.position.z - pz) : 1.5, vira = sep > 4 ? .75 : 1.25, dois = o && op.par !== 'tatu', a0 = dois ? atan2(px - o.position.x, pz - o.position.z) + vira : op.ang == null ? yaw : op.ang, d = dois ? (retrato ? 3 : 2) * (sep * sin(vira) / 2 + (sep > 4 ? 1.5 : .95)) : op.dist || 6.2, y = R.chao(x, z); let mel = 1e9, ma = a0; for (const q of dois ? [0, -2 * vira, .3, -2 * vira - .3, -.3, -2 * vira + .3] : [0, .35, -.35, .8, -.8, 1.4, -1.4, 2.2, -2.2]) { const s = obstrui(x + sin(a0 + q) * d, z + cos(a0 + q) * d, x, z) + (dois ? min(abs(q), abs(q + 2 * vira) + .1) : abs(q)) * .5; if (s < mel) { mel = s; ma = a0 + q; } }
  quer.set(x + sin(ma) * d, y + 2.5 + (op.alto || 0), z + cos(ma) * d); quer.y = max(quer.y, R.chao(quer.x, quer.z) + .9); olhar.set(x, y + 1.1 + (op.alto || 0) * .5, z); }
async function dialogo(linhas, op = {}) { // op: foco, npc, centro, par, ang, dist, alto, fechado, antes(i, linha)
  if (R === casa) { await UI.falar(linhas, { aoMostrar: l => { falando = l.who; } }); falando = null; return; } // a sala tem câmera própria
  const n = op.npc && npcs[op.npc], q = op.npc && ator(op.npc); if (n) n.olha = 1; if (q) face = atan2(q.position.x - px, q.position.z - pz); else if (op.foco && hypot(op.foco[0] - px, op.foco[1] - pz) > .4) face = atan2(op.foco[0] - px, op.foco[1] - pz);
  if (!op.centro) op.centro = q ? [mix(px, q.position.x, .5), mix(pz, q.position.z, .5)] : op.foco ? [mix(px, op.foco[0], .4), mix(pz, op.foco[1], .4)] : [px, pz]; if (op.npc) op.par = op.npc;
  let deriva = 0, anterior = null; const de = V(), para = V(); J.painel(.3); J.camera(dt => { deriva += dt; quer.lerpVectors(de, para, min(.5, deriva * .03)); olhar.copy(para); });
  await UI.falar(linhas, { aoMostrar: (l, i) => { falando = l.who; if (op.antes) op.antes(i, l); for (const id in npcs) { const n = npcs[id]; if (n.visivel) n.g.position.set(n.x, R.chao(n.x, n.z), n.z); } if (/^[•—\s]+$/.test(l.t)) sinal(l.who, l.t); else if (/Dois curtos, um longo/.test(l.t)) { som('sinal'); UI.clarao('#ffe2a0', 1.4, .2); } const abre = i === 0 && !op.fechado; if (!abre && anterior === l.who && !op.fixa) return;
    if (op.fixa && op.fixa(i, l)) { de.copy(quer); para.copy(olhar); deriva = 0; corte = 1; anterior = null; return; }
    if (op.vista === 'mirante' && abre) { quer.set(px - 7, py + 3.4, pz - 4); olhar.set(px + 20, py + 1, pz + 9); } else if (abre) geral(op); else plano(l.who, op); de.copy(quer); para.copy(olhar); deriva = 0; if (!abre || cp.distanceTo(de) > 9) corte = 1; anterior = abre ? null : l.who; } });
  falando = null; if (n) n.olha = 0; J.camera(null); J.painel(0); }
function sinal(quem, txt) { // dois curtos, um longo: a luz pisca de verdade
  const sig = txt.match(/•|—+/g) || [], completo = sig.length === 3 && sig[0] === '•'; if (/^(lanternaIraci|acima)$/.test(quem)) return sinalJanta(quem, sig, completo); if (completo) som(quem === 'fundo' ? 'resposta' : 'sinal'); let at = 0;
  for (const c of sig) { const d = c === '•' ? .13 : completo ? 1 : .6; espera(at).then(() => { if (!completo) som('traco'); UI.clarao(quem === 'acima' ? '#a9c8ff' : '#ffe2a0', d + .1, .34); if (quem === 'lanterna') { FX.estouro(px, py + 1, pz, '#ffd27a', 6, 1.5); tw(d + .1, k => { heroi.userData.lamp = brilhoB + sin(k * PI) * 4; }); } else if (quem !== 'acima') { const h = mundo.lampP.userData.halo; tw(d + .12, k => { h.scale.setScalar(5 + sin(k * PI) * 7); }); } }); at += completo ? .3 : 1.1; } }
// Dalva de frente para o alvo, equipe em meia-lua, sem atravessar nada
function formar(cx, cz, ang, dist) {
  for (const q of [0, .4, -.4, .8, -.8, 1.3, -1.3, 2, -2, PI]) { const X = cx - sin(ang + q) * dist, Z = cz - cos(ang + q) * dist; px = X; pz = Z; if (!R.bloqueado(X, Z) && !R.col.some(c => hypot(c.x - X, c.z - Z) < c.r + .4)) { ang += q; break; } } py = R.chao(px, pz); face = ang; parado = true;
  const L = [[-1.35, -.35], [1.4, -.5], [-.3, -1.75], [1.9, -1.8]]; equipe.forEach((e, i) => { const [l, f] = L[i]; let X = px + cos(ang) * l + sin(ang) * f, Z = pz - sin(ang) * l + cos(ang) * f; if (R.bloqueado(X, Z)) { X = mix(px, X, .4); Z = mix(pz, Z, .4); } e.x = X; e.z = Z; e.face = ang + (l > 0 ? -.25 : .25); e.y = null; }); for (let i = 0; i < RASTRO; i++) { rx[i] = px; rz[i] = pz; } corte = 1; }
async function cena(id, op = {}) { if (!S.cenas.includes(id)) S.cenas.push(id); parado = true; await dialogo(op.linhas || STORY.scenes[id].lines, op); parado = false; rastroPoe(); if (op.yaw != null) yaw = op.yaw; }
async function quadro(f) { await UI.cortina(1, .22); f(); corte = 1; await UI.cortina(0, .3); }
async function novoParceiro(id) { juntar(id); vinheta('novoParceiro'); parado = true; const e = J.equipeEm(id), g = e.g, x = e.x, z = e.z, y = R.chao(x, z); J.camera(() => { const a = e.face + .35 + sin(t * .5) * .15; quer.set(x + sin(a) * 3.1, y + 1.3, z + cos(a) * 3.1); olhar.set(x, y + .85, z); }); corte = 1; FX.coluna(x, y, z, g.userData.glow); g.userData.festa = 1; J.painel(.34); await UI.cartaz(id); J.painel(0); g.userData.festa = 0; J.camera(null); parado = false; rastroPoe(); }

// ================================================================ capítulo
const olhaDe = (a, b) => { quer.set(...a); olhar.set(...b); return true; };
async function cenaDescida() { // no alto da escada do Anselmo, e a queda
  modoDe('cena'); faixa('gruta'); if (S.escolha == null) { porta(9, -13, 0, 0); await UI.cortina(0, .3); J.camera(() => olhaDe([-1.5 + sin(t * .3) * .5, 4.2, -2.4], [0, 3.9, 15])); corte = 1; S.escolha = await UI.escolher('No fim do Capítulo 1, a Vésper perguntou o que fazer com a luz. O que a Dalva respondeu?', STORY.escolhas.map(e => e.resposta)); await UI.cortina(1, .3); J.camera(null); desmontaCaverna(); trocaEspaco(true); }
  const c = R.c, { x, z } = c.topo, y0 = 30, a = npcs.anselmo; formar(x, z, PI, 3.5); a.visivel = true; a.x = x + 3.3; a.z = z + 1.2; a.face = -2.2; gEcoante = pegar('ecoante'); poe(gEcoante, x - 3.7, z - 2.6, .75); gEcoante.scale.setScalar(.62); corte = 1; UI.cortina(0, .8); if (!S.regioes.includes('poco')) S.regioes.push('poco');
  await cena('descida', { centro: [x, z + .6], par: 'anselmo', dist: 7.4, alto: .7, antes: (i, l) => { face = l.who === 'anselmo' ? atan2(a.x - px, a.z - pz) : l.who === 'ecoante' ? atan2(x - 3.7 - px, z - 2.6 - pz) : atan2(x - px, z - pz); if (i === 10) { som('resposta'); FX.nota(x, y0 + .6, z, '#ffd27a'); } } });
  // pulam com convicção
  modoDe('viagem'); parado = true; const de = [[px, pz], ...equipe.map(e => [e.x, e.z])], ang = face; J.camera(() => olhaDe([x + 3.6, y0 + 3.6, z + 5], [x, y0 + .5, z])); corte = 1; let kq = 0;
  const salto = (k, i) => { const q = lim((k - i * .13) / .5), [ax, az] = de[i], s = lim(q * 1.5); return [mix(ax, x + sin(i * 2) * .3, s), y0 + sin(min(1, q * 1.5) * PI * .5) * 1.5 * (q < .667 ? 1 : 0) + (q >= .667 ? 1.5 - ((q - .667) * 7.5) ** 2 : 0), mix(az, z + cos(i * 2) * .3, s)]; };
  cavalga = (e, i) => { const [X, Y, Z] = salto(kq, i + 1); e.g.position.set(X, Y + altura(e.g), Z); e.g.rotation.set(0, ang, 0); e.g.visible = Y > y0 - 6; e.g.userData.anim(t, 0, kq > (i + 1) * .13 ? 'win' : 'idle'); }; som('passo'); let np = 0;
  await tw(2.3, k => { kq = k; const [X, Y, Z] = salto(k, 0); px = X; py = Y; pz = Z; if (k * 5 > np + .4) { np++; som('magia'); } }); await UI.cortina(1, .15); largar(gEcoante); gEcoante = null; gVesper = null;
  const P = c.poco, chaoP = R.chao(P.x, P.z), q0 = [[P.x + .5, P.z + 1], [P.x - 1.3, P.z + .2], [P.x + 1.9, P.z + .1], [P.x + .1, P.z + 2.7]]; povoar(); a.visivel = true; kq = 0; px = q0[0][0]; pz = q0[0][1]; J.camera(() => olhaDe([P.x - 1, chaoP + .8, P.z - 5.2], [P.x + .4, chaoP + mix(9, 1.2, ss(.1, .55, kq)), P.z + 1.4])); corte = 1; let caiu = 0;
  const queda = (k, i) => { const q = lim((k - [.36, 0, .5, .2][i]) / .3); return mix(24, 0, q * q); }; cavalga = (e, i) => { const h = queda(kq, i + 1), [X, Z] = q0[i + 1]; e.x = X; e.z = Z; e.g.visible = true; e.g.position.set(X, R.chao(X, Z) + h + altura(e.g), Z); e.g.rotation.set(h > .05 && e.id === 'tatu' ? kq * 40 : 0, PI, 0, 'YXZ'); e.g.userData.anim(t, 0, h > .05 ? 'win' : 'idle'); };
  UI.cortina(0, .2); await tw(2.6, k => { kq = k; py = chaoP + queda(k, 0); face = PI; const n = [0, 1, 2, 3].filter(i => k > [.36, 0, .5, .2][i] + .3).length; if (n > caiu) { caiu = n; const i = [1, 3, 0, 2][n - 1], [X, Z] = q0[i]; som('golpe'); J.tremer(i === 1 ? .5 : .2); FX.poeira(X, chaoP + .1, Z, i === 1 ? 18 : 8); } });
  cavalga = null; await espera(.7); J.camera(null); for (const e of equipe) { e.g.visible = true; e.y = null; e.face = PI; } marcar('descida'); porta(px, pz, 0, PI); arf = .22; regiao = 'poco'; climaAlvo = qualClima(); parado = false; modoDe('andar'); graca = 1; UI.lugar(STORY.regions.poco, STORY.chapter); UI.dica('Arraste no lado esquerdo para andar. O barulho vem do corredor.', true); salvar(); }
async function cenaPraca() { // saem de trás do Paredão, no meio da novela
  modoDe('cena'); const c = R.c, U = c.telaU, v = npcs.valdelice, d = npcs.dinora, w = S.escolha === 2 ? npcs.vesper : null; await UI.cortina(1, .3); for (const id in npcs) if (npcs[id].base && id !== 'anselmo' && falaDe(id)) npcs[id].visivel = true; U.t0.value = 10.6 - t % 26;
  if (!S.regioes.includes('funda')) S.regioes.push('funda'); formar(.6, 8.9, PI, 3); face = PI; const some = m => { heroi.visible = m; for (const e of equipe) e.g.visible = m; }; some(false); c.animar(1); regiao = 'funda'; faixa('vila'); UI.cortina(0, .5); v.face = 1.95;
  await cena('praca', { par: 'valdelice', fechado: 1, fixa: (i, l) => { c.animar(l.who === 'plateia' || i === 0 ? 1 : 0); if (i === 1) { som('aviso'); tw(.5, k => { U.sombra.value = k; }); } if (i === 2) { some(true); tw(.9, k => { U.sombra.value = 1 - k; }); }
    if (i === 0) return olhaDe([.2, 4.1, -1.9], [.3, 3.7, 15]); if (i === 1) return olhaDe([.4, 4, -.6], [.3, 3.9, 15]); if (l.who === 'plateia') return olhaDe([2.8, 2.7, 14.1], [-.9, 1.4, 4]); if (i === 4) return olhaDe([3.1, 1.6, 7.6], [-.7, 3.7, 15]); return false; } });
  await quadro(() => { if (w) { w.x = -2.6; w.z = 9.9; w.face = .7; } d.x = 3.4; d.z = 10.4; d.face = -1.2; formar(.6, 9.2, PI, 3); }); const m = STORY.scenes.marca, pre = m.porEscolha[S.escolha || 0], n = pre.length;
  await cena('marca', { linhas: pre.concat(m.lines), centro: [.6, 11], dist: 6.4, ang: PI + .35, alto: .3, par: S.escolha === 2 ? 'vesper' : 'valdelice', antes: (i, l) => { if (l.who === 'dinora') face = atan2(d.x - px, d.z - pz); else if (i < n) { const o = w || v; face = atan2(o.x - px, o.z - pz); } }, fixa: i => i === 0 && S.escolha === 0 ? olhaDe([2.5, 1.9, 5.6], [0, 4.4, 15]) : i === 0 && S.escolha === 1 ? olhaDe([5, 1.7, 12.5], [-3, 5, -2]) : false });
  c.animar(0); marcar('praca'); povoar(); await quadro(() => { porta(.6, 6.6, 0 + PI * .0, PI); }); parado = false; modoDe('andar'); graca = 1; UI.lugar(STORY.regions.funda, 'Lugar novo no mapa'); UI.dica('A guarda fica no portão do Varal, na ponta leste da praça. A sopa do caldeirão recupera a equipe.'); }
async function cenaTam() {
  modoDe('cena'); chefes(); const { x, z } = R.partner, a0 = atan2(x, z); await quadro(() => { formar(x, z, a0, 2.7); poe(gTam, x, z, atan2(px - x, pz - z)); }); const e = J.equipeEm('tatu');
  await cena('tamandua', { centro: [mix(px, x, .5), mix(pz, z, .5)], par: 'tamandua', dist: 6, antes: i => { if (i === 1 && e) { const xa = e.x, za = e.z, X = mix(x, px, .24), Z = mix(z, pz, .24); tw(.7, k => { e.x = mix(xa, X, k); e.z = mix(za, Z, k); e.face = a0; }); } if (i === 3 && e) { const xa = e.x, za = e.z, q = J.equipeEm('coruja'), X = px - cos(a0) * 1.4, Z = pz + sin(a0) * 1.4; tw(.6, k => { e.x = mix(xa, X, k); e.z = mix(za, Z, k); }); }
    if (i === 10) { som('magia'); UI.clarao('#0a0626', 1.6, .7); const g = R.c.portaoP; for (let j = 0; j < 12; j++) espera(j * .05).then(() => FX.solta(g[0] + sin(j) * 1.6, R.chao(x, z) + 2.8, g[1] + cos(j), (x - g[0]) * 1.4, -1.8, (z - g[1]) * 1.4, '#ffcf6b', .35, .7, 0)); } } });
  await novoParceiro('tamandua'); marcar('tamandua'); modoDe('andar'); graca = 2; UI.dica('Toque no retrato da Tamandurna para ela ir na frente e apagar as luzes por uns segundos.'); }
async function passaVaral(entra) { // o arco no portão da praça e o arco na parede do vão são a mesma passagem
  modoDe('cena'); await UI.cortina(1); const e = entra ? R.c.entraV : R.c.saiV, f = entra ? e.face : atan2(-e.x, -e.z); porta(e.x, e.z, f + PI, f); arf = entra ? .3 : .22; chefes(); chegou(1); clima(1); aqueceTudo(1); if (entra && S.flag === 'tamandua') return cenaVaral(); await UI.cortina(0); modoDe('andar'); graca = 2; salvar(); chegou(); }
async function cenaVaral() { // primeira vista do vão, com tudo pendurado
  const { x, z } = R.c.entraV; formar(x, z - 1.4, PI, 2.8); UI.cortina(0, .8); const larga = () => olhaDe([x + 3.4 + sin(t * .2) * .6, py + 6.4, z + 1.2], [x - 1, py + 3.2, z - 34]);
  await cena('varal', { par: 'tamandua', centro: [px, pz], dist: 6.2, alto: .5, fixa: (i, l) => i === 0 || i === 1 ? larga() : i === 2 || i === 3 ? olhaDe([x + 1.2, py + 8.2, z - 40.4], [x + 2.6, py + 6.3, z - 46]) : i === 9 ? olhaDe([x + 1.6, py + 9.6, z - 49], [x, py + 10.6, z - 65]) : false });
  marcar('varal'); porta(px, pz, face + PI, face); modoDe('andar'); graca = 2; UI.lugar(STORY.regions.varal, 'Lugar novo no mapa'); UI.dica('As pontes de flores só abrem no escuro. Ponha a Tamandurna na frente e toque em Apagar.'); chegou(1); }
// ---------------------------------------------------------------- janta: a lanterna da Dona Iraci chama e, lá no alto, alguém responde
const LONGE = [16, 27, 34], haloJ = MUNDO.halo('#ffd98a', 1, 0), haloA = MUNDO.halo('#bcd4ff', 1, 0); haloJ.visible = haloA.visible = false; sc.add(haloJ, haloA);
function sinalJanta(quem, sig, completo) { // cada marca acende a luz de quem está falando
  const h = quem === 'acima' ? haloA : haloJ, m = R.c.mesa, gr = quem === 'acima' ? 7 : 3.4; if (h === haloA) h.position.set(...LONGE); else h.position.set(m[0], R.chao(...m) + 1.15, m[1]); h.visible = true; if (completo) som('sinal'); else if (sig.length === 2) vinheta('janou'); let at = .1;
  for (const c of sig) { const d = c === '•' ? .13 : completo ? 1 : sig.length === 2 ? 1 : .7; espera(at).then(() => { if (sig.length === 3 && !completo) som(c === '•' ? 'ponto2' : 'traco'); UI.clarao(quem === 'acima' ? '#a9c8ff' : '#ffe2a0', d + .1, .2); tw(d + .12, k => { const q = min(1, sin(k * PI) * 2.4); h.material.opacity = q * .95; h.scale.setScalar(gr * (.55 + q * .45)); }); }); at += completo ? .3 : sig.length === 2 ? 1.5 : d + .3; }
  espera(at + 1.2).then(() => { h.visible = false; }); }
function naMesa(dist = 2.5) { // Dalva de frente para a casa, com a mesa de um lado e a dona da casa do outro
  const m = R.c.mesa, i = npcs.iraci, b = i.base, a = b[2] + PI; formar((m[0] + b[0]) / 2, (m[1] + b[1]) / 2, a, dist); i.visivel = true; i.x = b[0]; i.z = b[1]; i.face = atan2(px - i.x, pz - i.z); return { m, i, a, y: R.chao(...m), f: b[2] }; }
const daMesa = q => { const f = q.f - .55; return olhaDe([q.m[0] + sin(f) * 2.7, q.y + 1.75, q.m[1] + cos(f) * 2.7], [q.m[0], q.y + 1.02, q.m[1]]); }, praCima = q => olhaDe([q.m[0] - 3.4, q.y + 2, q.m[1] - 1.2], [LONGE[0], LONGE[1] - 4.5, LONGE[2]]);
async function cenaJanta() {
  modoDe('cena'); let q; await quadro(() => { q = naMesa(); }); const { i, m } = q;
  await cena('janta', { par: 'iraci', centro: [(px + m[0]) / 2, (pz + m[1]) / 2], dist: 6, alto: .3, antes: (k, l) => { if (k === 1) faixa(null); if (l.who === 'iraci' && k > 1) i.face = atan2(px - i.x, pz - i.z); if (l.who === 'lanternaIraci') i.face = atan2(m[0] - i.x, m[1] - i.z); }, fixa: (k, l) => l.who === 'lanternaIraci' ? daMesa(q) : l.who === 'acima' ? praCima(q) : false });
  marcar('janta'); J.voltaMusica(); povoar(); modoDe('andar'); graca = 2; UI.aviso('Passagem aberta', 'O arco de pedra no lado oeste da praça desce para o Remanso.', 'mapa'); }
// ---------------------------------------------------------------- Remanso e Boca da Subida
async function passaRemanso(entra) {
  modoDe('cena'); await UI.cortina(1); const e = entra ? R.c.entraR : R.c.saiR, f = entra ? e.face : atan2(-e.x, -e.z); porta(e.x, e.z, f + PI, f); arf = entra ? .3 : .22; chefes(); chegou(1); clima(1); aqueceTudo(1); if (entra && S.flag === 'janta') return cenaRemanso(); await UI.cortina(0); modoDe('andar'); graca = 2; salvar(); chegou(); }
async function cenaRemanso() { // o lago visto de cima, e a pescadora
  modoDe('cena'); const X = R.c.entraR.x, n = npcs.nair; n.visivel = true; formar(n.x, n.z, n.face + PI, 2.5); UI.cortina(0, .8);
  await cena('remanso', { par: 'nair', centro: [(px + n.x) / 2, (pz + n.z) / 2], dist: 6, alto: .3, antes: (i, l) => { n.face = atan2(px - n.x, pz - n.z); }, fixa: (i, l) => i === 0 ? olhaDe([X + 1.5, 7.4, 25.5], [X, .4, 4]) : i === 3 ? olhaDe([X - 2.4, 3.9, 16.9], [X - 2.6, 0, 13.2]) : i === 5 || i === 6 ? olhaDe([X - 1.3, 4.4, 1.4], [X - 1.5, 0, -3.6]) : i === 8 ? olhaDe([X - .3, 2.7, -1.4], [X - .6, 0, -4]) : false });
  marcar('remanso'); porta(px, pz, face + PI, face); modoDe('andar'); graca = 2; UI.lugar(STORY.regions.remanso, 'Lugar novo no mapa'); UI.dica('O Lontrilho abaixa a água nos poços mais fundos. A cantoria vinha do outro lado do lago.'); chegou(1); }
async function cenaTracolha() {
  const c = R.c, [x, z] = c.chefeR; if (!await chefe('tracolha', 'tracolhaAntes', x, z, 0, 5.8)) return; const u = gTra.userData; J.voltaMusica(); if (u.casco) u.casco(0);
  const sobe = () => olhaDe([x + 5.6, 3.1, z + 12.6], [x - .6, 6.8 + sin(t * .2) * .2, z - 5]);
  await cena('tracolhaDepois', { par: 'tracolha', centro: [mix(px, x, .45), mix(pz, z, .45)], dist: 8, alto: .9, antes: (i, l) => { if (i === 0) { u.solto(1); som('pedra'); espera(.3).then(() => { som('ponto1'); J.tremer(.55); }); for (let j = 0; j < 10; j++) FX.lascas(x + sin(j) * 2.4, R.chao(x, z + 1) + 1 + j * .25, z + .6, '#a89cc4', 3); } if (i === 1) { c.remanso.solta(); gTra.position.set(c.ladoR[0], R.chao(...c.ladoR) + altura(gTra), c.ladoR[1]); gTra.rotation.y = .55; som('agua'); som('magia'); J.tremer(.4); UI.clarao('#cfe0ff', 1.2, .4); } if (l.who === 'odete') vinheta('novoParceiro'); },
    fixa: (i, l) => i === 1 || i === 3 || i === 6 ? sobe() : l.who === 'odete' ? olhaDe([x + 1.5, 2, z + 8], [x, 19, z - 9]) : l.who === 'tracolha' && i > 0 ? olhaDe([x - 1.4, 2.7, z + 10.6], [x - 5.2, 1.7, z + 4]) : false });
  marcar('tracolha'); await quadro(() => { noArco(); porta(x + .6, z + 7.4, 0, PI); climaAlvo = qualClima(); }); conferirCodice(); modoDe('andar'); graca = 4; UI.aviso('A água voltou a subir', 'O rio dá a volta. Conte para a Dona Iraci, na praça.', 'mapa'); }
async function cenaMesa() { // a mesa cheia, a resposta e o último sinal da noite
  modoDe('cena'); const v = npcs.valdelice; let q; await quadro(() => { q = naMesa(2.7); v.visivel = true; const a = q.f + 1.1; v.x = q.m[0] + sin(a - 2.2) * 1.7; v.z = q.m[1] + cos(a - 2.2) * 1.7; if (R.bloqueado(v.x, v.z)) { v.x = mix(px, q.m[0], .3) - cos(q.f) * 1.4; v.z = mix(pz, q.m[1], .3) + sin(q.f) * 1.4; } v.face = atan2(px - v.x, pz - v.z); }); const { m, i } = q, M = STORY.scenes.mesa, ctr = [(px + m[0]) / 2, (pz + m[1]) / 2], op = extra => Object.assign({ par: 'iraci', centro: ctr, dist: 6.6, alto: .5, antes: (k, l) => { face = l.who === 'valdelice' ? atan2(v.x - px, v.z - pz) : atan2(i.x - px, i.z - pz); } }, extra);
  if (S.escolha2 == null) { await cena('mesa', op()); parado = true; J.painel(.3); plano('iraci', { par: 'dalva' }); const de = quer.clone(), pa = olhar.clone(); J.camera(() => { quer.copy(de); olhar.copy(pa); }); corte = 1; S.escolha2 = await UI.escolher(M.choice.ask, M.choice.options.map(o => o.t)); J.camera(null); await cena('mesa', op({ linhas: M.choice.options[S.escolha2].reply, fechado: 1 })); }
  parado = true; await espera(.3); await cena('final', op({ fechado: 1, antes: (k, l) => { if (k === 4) faixa(null); if (l.who === 'lanternaIraci') i.face = atan2(m[0] - i.x, m[1] - i.z); else if (l.who !== 'acima') i.face = atan2(px - i.x, pz - i.z); }, fixa: (k, l) => l.who === 'lanternaIraci' ? daMesa(q) : l.who === 'acima' ? praCima(q) : false }));
  await UI.cortina(1, 1.4); await espera(.9); sinalJanta('acima', ['———', '———', '•'], false); await espera(3.6); marcar('fim'); povoar(); faixa('final'); await UI.cortina(0, 1.2); await UI.fim(); J.voltaMusica(); modoDe('andar'); graca = 2; UI.lugar(STORY.regions.funda, 'Passeie, converse e complete o que faltou'); }
async function cenaNinamba() {
  const c = R.c, x = c.lutaV[0], z = c.lutaV[1]; if (!await chefe('ninamba', 'ninambaAntes', x, z, 0, 5)) return; const F = gNin.userData.filhotes || (() => {}); F(12); J.voltaMusica(); let n = 12;
  await cena('ninambaDepois', { centro: [mix(px, x, .45), mix(pz, z, .45)], par: 'ninamba', dist: 7.6, alto: .9, antes: i => { if (i === 4) { bebe = 1; som('magia'); for (let j = 0; j < 14; j++) FX.solta(x + sin(j) * 2.4, R.chao(x, z) + 3, z + cos(j * 2) * 2, (px - x) * .8, -1.4, (pz - z) * .8, '#ffcf6b', .35, .8, 0); } const q = i < 5 ? 12 : i === 5 ? 5 : max(0, 5 - (i - 5)); if (q < n) { n = q; F(n); som('luz', 3); } } });
  c.varal.noite(true); bebe = 0; marcar('ninamba'); if (window.MUSIC && MUSIC.sting) vinheta('novoParceiro'); await quadro(() => { climaAlvo = qualClima(); clima(1); noNinho(); porta(x, z + 4.6, 0, PI); }); conferirCodice(); modoDe('andar'); graca = 4; UI.aviso('Os doze dormiram', 'O Varal ficou no escuro, e as pontes de flores não fecham mais.', 'mapa'); }
const lampOff = v => { apagado = v; mundo.lampP.userData.cristal.visible = !v; };
async function abertura() {
  modoDe('cena'); faixa('vila'); const [x, z] = mundo.pontos.lampiao, c = npcs.cidalia; lampOff(false); formar(x, z, atan2(1.6, -2.4), 2.9); UI.cortina(0, .8);
  if (!S.regioes.includes('vila')) S.regioes.push('vila'); const L = STORY.scenes.abertura.lines, tt = equipe[0], tx = tt.x, tz = tt.z, tf = tt.face; tt.ocupado = true; tt.g.visible = false; await cena('abertura', { linhas: L.slice(0, 1), fechado: 1 }); parado = true;
  const cf = face + .45; J.camera(() => { quer.set(px + sin(cf) * 3.7, py + 1.25, pz + cos(cf) * 3.7); olhar.set(px, py + 1.2, pz); }); corte = 1; await pedeSinal(STORY.sinal.chama); await espera(.25);
  tt.g.visible = true; const bx = tx - sin(face) * 9 + cos(face) * 3, bz = tz - cos(face) * 9 - sin(face) * 3, va = atan2(tx - bx, tz - bz); let np = 0; som('magia'); await tw(1.15, k => { const X = mix(bx, tx, k), Z = mix(bz, tz, k), g = tt.g; g.position.set(X, R.chao(X, Z) + .25 + abs(sin(k * PI * 4)) * .5 * (1 - k), Z); g.rotation.set(k * PI * 10, va, 0, 'YXZ'); g.userData.anim(t, 1, 'attack'); if (k * 16 > np) { np++; FX.poeira(X, R.chao(X, Z) + .1, Z, 3); } });
  tt.g.rotation.set(0, tf, 0); som('golpe'); J.tremer(.18); FX.poeira(tx, py + .1, tz, 10); tt.ocupado = false; tt.g.userData.festa = 1; await espera(.55); tt.g.userData.festa = 0; J.camera(null);
  await cena('abertura', { linhas: L.slice(2), centro: [x - .8, z + 1], par: 'tatu', dist: 7, ang: 2.4, yaw: yawPara(px, pz, -28, -8), antes: i => { if (i === 3) face = atan2(x - px, z - pz); if (i === 5) espera(.3).then(() => { som('golpe'); J.tremer(.25); FX.estouro(x, py + 2.6, z, '#ffd27a', 14, 3); lampOff(true); }); if (i === 8) { c.x = x + 2.7; c.z = z + 2.2; c.face = atan2(px - c.x, pz - c.z); face = atan2(c.x - px, c.z - pz); } } });
  lampOff(true); marcar('inicio'); face = 1.5; modoDe('andar'); graca = 1; UI.lugar(STORY.regions.vila, STORY.chapter); UI.dica('Arraste no lado esquerdo para andar. Empurre até o fim para correr.', true); }
async function cenaTutorial() {
  modoDe('cena'); const p = pastos.find(q => q.tut), c = npcs.cidalia; if (!S.cenas.includes('lutaTutorial')) { await quadro(() => { formar(p.hx, p.hz, PI / 2, 3.6); c.x = px - .6; c.z = pz + 2; c.face = PI / 2 + .3; }); await cena('lutaTutorial', { centro: [p.hx - 1.8, p.hz], dist: 6.6, ang: PI + 1.2, par: 'tatu' }); }
  modoDe('luta'); const g = p.g; p.g = null; const r = await BATALHA.lutar({ id: 'mariflux', nv: 1, x: p.hx, z: p.hz, g, tutorial: true }); if (r === 1) { p.on = false; marcar('luta1'); UI.aviso('A trilha está livre', 'Siga o fio de luz para dentro da Mata dos Fios.', 'mapa'); dicaCampo(); } else povoar(); graca = 3; modoDe('andar'); }
async function cenaCoruja() {
  modoDe('cena'); chefes(); const [x, z] = mundo.pontos.corujisco; await quadro(() => { formar(x, z, atan2(x - px, z - pz), 2.7); poe(gCoruja, x, z, atan2(px - x, pz - z)); });
  await cena('coruja', { centro: [mix(px, x, .5), mix(pz, z, .5)], par: 'coruja', dist: 6, antes: i => { if (i === 14 && gCoruja) { UI.clarao('#ffffff', .5, .6); som('fio'); const e = J.equipeEm('tatu'); poe(gCoruja, e.x + .5, e.z + .4, face); } } });
  S.flag = 'coruja'; await novoParceiro('coruja'); marcar('coruja'); modoDe('andar'); graca = 2; UI.dica('Corujisco religa fios partidos. Toque num retrato para escolher quem vai na frente.'); }
async function cenaLontra() { modoDe('cena'); chefes(); const { x, z } = R.partner; await quadro(() => { formar(x, z, atan2(x - px, z - pz), 2.8); poe(gLontra, x, z, atan2(px - x, pz - z)); }); await cena('lontra', { centro: [mix(px, x, .5), mix(pz, z, .5)], par: 'lontra', dist: 6 }); await novoParceiro('lontra'); marcar('lontra'); modoDe('andar'); graca = 2; UI.dica('Lontrilho faz a água baixar. Experimente em poças e poços fundos.'); }
async function chefe(id, cenaA, x, z, fr, dist) { // conversa, luta e novas tentativas
  modoDe('cena'); chefes(); const g = id === 'ninamba' ? gNin : id === 'tracolha' ? gTra : id === 'vesper' ? gVesper : gEcoante, ang = fr + PI; encher(1); UI.equipe();
  if (!S.cenas.includes(cenaA)) { faixa(null); await quadro(() => formar(x, z, ang, dist)); poe(g, x, z, atan2(px - x, pz - z)); await cena(cenaA, { centro: [mix(px, x, .45), mix(pz, z, .45)], par: id, dist: 8, alto: .8, antes: i => { if (id === 'ninamba' && i === 7 && g.userData.filhotes) { g.userData.filhotes(12); som('aviso'); } if (id === 'ecoante' && i === 3) { som('resposta'); for (const [s, d] of [[0, .13], [.3, .13], [.6, 1.1]]) espera(s).then(() => UI.clarao('#6fdcff', d + .15, .3)); } } }); } // o sinal vem lá de baixo
  const ja = 'venceu-' + id; while (!S.cenas.includes(ja)) { modoDe('luta'); const r = await BATALHA.lutar({ id, nv: B.bossLevel(id, S.lv), x, z, face: fr, chefe: true, g, apoio: S.apoio[id] }); if (r === 1) { S.cenas.push(ja); salvar(); break; } /* fechar a página na conversa seguinte não desfaz a vitória */ if (r === 'fonte') { graca = 4; modoDe('andar'); return false; } encher(1); }
  modoDe('cena'); formar(x, z, ang, dist); g.visible = true; sc.add(g); poe(g, x, z, atan2(px - x, pz - z)); return true; }
async function cenaEcoante() { const { x, z, face: f } = R.boss; if (!await chefe('ecoante', 'ecoanteAntes', x, z, f || 0, 6.4)) return; J.voltaMusica(); await cena('ecoanteDepois', { centro: [mix(px, x, .45), mix(pz, z, .45)], par: 'ecoante', dist: 8, alto: .8 }); marcar('ecoante'); conferirCodice(); modoDe('andar'); graca = 3; UI.aviso('A ponte parou de zumbir', 'Há uma saída no fundo da gruta, bem ao lado da ponte.', 'mapa'); }
async function cenaPonte() { modoDe('cena'); await quadro(() => formar(24.5, 5, -PI / 2 + .25, 1.6)); await cena('ponte', { centro: [23, 5], ang: PI / 2 + .5, dist: 7, alto: .4, par: 'tatu', yaw: yawPara(24, 5, 40, -2) }); marcar('ponte'); face = PI / 2; modoDe('andar'); graca = 2; }
async function cenaVesper() {
  const [x, z] = mundo.pontos.vesper; if (!await chefe('vesper', 'vesperAntes', x, z, PI, 5)) return; const centro = [mix(px, x, .45), mix(pz, z, .45)];
  parado = true; J.camera(() => { quer.set(x - 11, py + 3, z - 17); olhar.set(x, py + 10, z + 6); }); corte = 1; faixa('titulo'); await espera(.7); som('magia'); J.tremer(.6); await tw(2.6, k => mundo.festa(k)); await espera(.9); UI.clarao('#ffe2a0', 1, .5);
  await cena('vesperDepois', { centro, par: 'vesper', dist: 8.5, alto: 1, antes: i => { if (i === 4) faixa(null); } }); const e = STORY.scenes.vesperDepois.choice; J.painel(.3); parado = true; plano('dalva', { par: 'vesper' }); const de = quer.clone(), pa = olhar.clone(); J.camera(() => { quer.copy(de); olhar.copy(pa); }); corte = 1;
  S.escolha = await UI.escolher(e.ask, e.options.map(o => o.t)); J.camera(null); await cena('vesperDepois', { linhas: e.options[S.escolha].reply, centro, par: 'vesper', fechado: 1 });
  codice('vesper'); marcar('vesper'); chegou(1); modoDe('andar'); graca = 4; UI.aviso('Madrugada', 'O fio aceso desce até a praça. Dá para deslizar por ele, ao lado da torre.', 'mapa'); }
async function cenaFinal() {
  modoDe('cena'); const [x, z] = mundo.pontos.lampiao, f = STORY.scenes.final, c = npcs.cidalia, pre = f.porEscolha[S.escolha || 0], n = pre.length; await quadro(() => { formar(x, z, atan2(1.6, -2.4), 2.9); c.x = x + 2.5; c.z = z + 2.2; c.face = atan2(px - c.x, pz - c.z); lampOff(false); });
  const op = () => ({ centro: [x - .6, z + 1.2], par: 'tatu', dist: 7, ang: 2.4 }), iS = f.lines.findIndex(l => l.who === 'lanterna'), iF = f.lines.findIndex(l => l.who === 'fundo'), noLamp = perto => { const b = atan2(px - x, pz - z), lado = (retrato ? [.6, -.6] : [1.05, -1.05]).sort((p, q) => obstrui(x + sin(b + p) * 6, z + cos(b + p) * 6, x, z) - obstrui(x + sin(b + q) * 6, z + cos(b + q) * 6, x, z))[0], a = b + lado, d = perto ? 5.4 : 5.8, m = perto ? .4 : .5; J.camera(() => { quer.set(mix(x, px, m) + sin(a) * d, py + (perto ? 1.5 : 1.7), mix(z, pz, m) + cos(a) * d); olhar.set(mix(x, px, m), py + (perto ? 2.2 : 1.75), mix(z, pz, m)); }); corte = 1; };
  await cena('final', Object.assign(op(), { linhas: pre.concat(f.lines.slice(0, iS)), antes: (i, l) => { if (i === n) faixa(null); if (l.who === 'cidalia') face = atan2(c.x - px, c.z - pz); if (i === n + 4) tw(1.5, k => mundo.festa(1 - k * .25)); } })); parado = true; face = atan2(x - px, z - pz);
  noLamp(false); await pedeSinal(STORY.sinal.final); J.painel(0); await espera(2.4); await cena('final', Object.assign(op(), { linhas: f.lines.slice(iS + 1, iF), fechado: 1 })); parado = true; noLamp(true); await espera(3.2); // o silêncio também conta
  await cena('final', Object.assign(op(), { linhas: f.lines.slice(iF), fechado: 1, antes: (i, l) => { if (l.who === 'fundo') faixa('final'); if (l.who === 'cidalia') face = atan2(c.x - px, c.z - pz); } }));
  marcar('fim'); await UI.fim(); modoDe('andar'); graca = 2; UI.lugar(STORY.regions.vila, 'Passeie, converse e complete o que faltou'); }

// ---------------------------------------------------------------- gatilhos do capítulo, conferidos enquanto se anda
let avisado = 0; const recado = (g, s) => { if (avisado <= 0) { avisado = s; UI.balao([STORY.gates[g]]); } };
const longe = (x, z, d) => hypot(px - x, pz - z) > d;
function gatilhos(dt) {
  avisado -= dt; const f = S.flag, m = mundo.pontos;
  if (R.c && R.c.sopa) { const p = R.partner; if (f === 'descida' && px < 45 && pz < 22.6) return cenaPraca(); if (f === 'praca' && !longe(p.x, p.z, 4)) return cenaTam(); if (f === 'ninamba' && abs(px) < 60 && !longe(...R.c.mesa, 4.2)) return cenaJanta(); if (f === 'tracolha' && abs(px) < 60 && !longe(...R.c.mesa, 4.2)) return cenaMesa(); if (px > 110) { if (f === 'janta') return cenaRemanso(); if (f === 'remanso' && graca <= 0 && !longe(...R.c.chefeR, 7.6)) return cenaTracolha(); return; } if (px < -80) { if (f === 'varal' && graca <= 0 && !longe(...R.c.lutaV, 6.3)) return cenaNinamba(); if (!jaFoi('ninamba') && !bebe && avisado <= 0 && R.c.varal.fechada(px, pz)) { avisado = 12; UI.dica(S.lead === 'tamandua' ? 'A ponte de flores está fechada. Toque em Apagar.' : 'A ponte de flores só abre no escuro. Ponha a Tamandurna na frente e toque em Apagar.'); } } return; }
  if (R === mundo) {
    if (f === 'inicio') { if (graca <= 0 && !longe(-31.5, -8, 5.6)) return cenaTutorial(); if (px > -29.4) { px = -29.6; recado('floresta', 5); } }
    if (f === 'luta1' && !longe(m.corujisco[0], m.corujisco[1], 4.6)) return cenaCoruja(); if (!jaFoi('ecoante') && px > 14.6 && abs(pz - 5) < 3) recado('ponte', 9);
    if (f === 'ecoante' && px > 23 && px < 28 && abs(pz - 5) < 2) return cenaPonte(); if (f === 'ponte' && !S.cenas.includes('respira') && !longe(60, 27, 4)) { S.cenas.push('respira'); recado('torre', 5); }
    if (f === 'ponte' && graca <= 0 && !longe(m.vesper[0], m.vesper[1], 5.4)) return cenaVesper();
  } else { if (f === 'gruta' && hypot(px - R.partner.x, pz - R.partner.z) < 4.2) return cenaLontra(); const a = px - R.boss.x, b = pz - R.boss.z, d = hypot(a, b); if (f === 'gruta' && d < 9.5) { const X = px + a / d * .4, Z = pz + b / d * .4, j = (ri - 3 + RASTRO) % RASTRO; [px, pz] = R.bloqueado(X, Z) ? [rx[j], rz[j]] : [X, Z]; vel = 0; recado('lago', 5); } if (f === 'lontra' && d < 7.6 && graca <= 0) return cenaEcoante(); } }
const alvoP = [0, 0], pt = (a, b) => { alvoP[0] = a; alvoP[1] = b; return alvoP; };
function alvo() { // para onde a seta aponta
  const f = S.flag, p = mundo.pontos; if (f === 'fim' || !f) return null; if (R.c && R.c.sopa) return f === 'descida' ? pt(0, 21) : f === 'praca' ? pt(R.partner.x, R.partner.z) : px < -80 ? f === 'varal' ? pt(...R.c.rumo(px, pz)) : pt(R.c.voltaV.x, R.c.voltaV.z) : px > 110 ? f === 'remanso' ? pt(R.c.chefeR[0], R.c.chefeR[1] + 5) : pt(R.c.voltaR.x, R.c.voltaR.z) : f === 'tamandua' || f === 'varal' ? pt(...R.c.portaoP) : f === 'janta' || f === 'remanso' ? pt(...R.c.passoR) : pt(...R.c.mesa); if (R === caverna) { const c = R.c, q = f === 'gruta' ? c.partner : f === 'lontra' ? c.boss : jaFoi('ecoante') && c.exit2 ? c.exit2 : c.exit; return pt(q.x, q.z); }
  if (f === 'inicio') return pt(-31.5, -8); if (f === 'luta1') return p.corujisco; if (f === 'ecoante') return p.ponte; if (f === 'ponte') return p.vesper; if (f === 'vesper') return px > 45 ? p.tirolesa : p.lampiao; return p.gruta; } J.alvo = alvo;
let papo = 40; function conversas(dt) { papo -= dt; if (papo > 0 || UI.balaoAberto()) return; const b = STORY.banter.find(b => b.region === regiao && !S.conversas.includes(b.id) && b.com.every(disposto) && noTempo(b)); papo = b ? 62 : 25; if (b) { S.conversas.push(b.id); UI.balao(b.lines); } }

// ================================================================ um passo de tempo
let guardaT = 0;
function step(dtR) {
  const dt = dtR * J.lento * (modo === 'luta' ? J.vel : 1); t += dt; S.tempo += dtR; MUNDO.U.t.value = t; if (window.GRAFICO) GRAFICO.U.gT.value = t;
  for (let i = tws.length; i--;) { const w = tws[i]; if (!w) continue; w.t += w.real ? dtR : dt; const k = min(1, w.t / w.d); if (k >= 1) tws.splice(i, 1); w.f(k); if (k >= 1) w.r(); }
  if (campoT > 0) { campoT -= dt; UI.recarga(campoT > 0 ? 1 - campoT / campoD[S.lead] : 1); }
  if (modo === 'andar') { andar(dt); gatilhos(dt); } else if (modo === 'casa') { andar(dt); if (pz > 1.5 && abs(px) < .75) sairCasa(); }
  if (modo === 'andar') { procuraPonto(dt); const r = R.regiao(px, pz); if (r !== regiao) chegou(); conversas(dt); passoVila(dt); if ((guardaT += dt) > 12) { guardaT = 0; salvar(); } if (recados.length && (premioT += dt) > 2.6 && !UI.balaoAberto()) { premioT = 0; cenaLivre(recados.shift()); } } else if (seta.material.opacity > 0) seta.material.opacity = 0;
  const longeDe = (modo === 'andar' && !recente1) || modo === 'viagem' || aberto ? 'meio' : false; detalhe(heroi, longeDe); simples_ = modo === 'andar' && R === mundo && mundo.aperto > (simples_ ? .2 : .5); const comPelo = window.GRAFICO && GRAFICO.est.real && GRAFICO.est.nivel > 1; for (let i = 0; i < equipe.length; i++) { const g = equipe[i].g, j = g.userData.junta; detalhe(g, simples_ && (i || !retrato) && !(comPelo && j && j.pelo) ? true : longeDe); } /* quem tem pelo não vira a versão simples: o pelo piscava */
  ouve(dt);
  chefes(); if (modo !== 'luta') {
    if (modo !== 'viagem') { const y = R.chao(px, pz); py = abs(py - y) > 1.5 ? y : mix(py, y, min(1, dt * 16)); }
    if (R === casa) poeCasa(dt); else if (cavalga) for (let i = 0; i < equipe.length; i++) cavalga(equipe[i], i); else if (!parado) seguir(dt); else for (const e of equipe) if (!e.ocupado) { poeEquipe(e, dt); e.g.rotation.set(0, giro(e.g.rotation.y, e.face, dt * 7), 0); e.g.userData.anim(t, 0, e.g.userData.festa ? 'win' : 'idle'); }
    selvagens(dt); heroi.position.set(px, py, pz); heroi.rotation.y = modo === 'cena' ? giro(heroi.rotation.y, face, dt * 9) : face; heroi.userData.vel = vel; heroi.userData.anim(t, modo === 'viagem' || vel < .2 ? 0 : min(1, vel < 5.4 ? .45 + vel / 9 : 1), modo === 'viagem' ? 'cheer' : gesto ? 'sinal' : falando === 'dalva' ? 'talk' : vel > 4 ? 'run' : vel > .2 ? 'walk' : 'idle');
    if (gVesper) { gVesper.userData.anim(t, 0, 'idle'); detalhe(gVesper, modo === 'andar' && hypot(px - gVesper.position.x, pz - gVesper.position.z) > 15); } if (gEcoante) gEcoante.userData.anim(t, 0, 'idle'); if (gCoruja) gCoruja.userData.anim(t, 0, 'idle'); if (gLontra) gLontra.userData.anim(t, 0, 'idle'); if (gTam) gTam.userData.anim(t, 0, 'idle'); if (gTra) gTra.userData.anim(t, 0, 'idle'); if (gNin) { gNin.userData.anim(t, 0, jaFoi('ninamba') && falando !== 'ninamba' ? 'win' : 'idle'); detalhe(gNin, modo === 'andar' && hypot(px - gNin.position.x, pz - gNin.position.z) > 15); } }
  for (const id in npcs) { const n = npcs[id], d = hypot(n.x - px, n.z - pz), v = n.visivel && modo !== 'luta' && modo !== 'intro' && d < 24; n.g.visible = v; if (!v) continue; sombraDe(n, d < 4.2); detalhe(n.g, R === casa ? false : aberto ? 'meio' : n.olha || falando === id ? false : d > (mundo.aperto > .5 ? 2.4 : 3.4) ? (modo === 'cena' && hypot(n.x - cp.x, n.z - cp.z) < 9 ? 'meio' : true) : modo !== 'cena' ? 'meio' : false); n.g.position.set(n.x, R.chao(n.x, n.z), n.z); n.g.rotation.y = giro(n.g.rotation.y, n.olha || (d < 4 && modo === 'andar') ? atan2(px - n.x, pz - n.z) : n.face, dt * 5); const est = n.feliz > 0 ? 'cheer' : falando === id ? 'talk' : 'idle'; if (n.feliz > 0) n.feliz -= dt; if (n.senta) TOWN.sentar(n.g, t + n.x, n.senta, est); else n.g.userData.anim(t + n.x, 0, est); }
  marcaNpc(dt); vagaluzes(dt); if (R === mundo) { mundo.atualizar(t, dt); for (const f of mundo.grupo.userData.fios) f.visible = modo !== 'luta'; } else { if (R.c.escurece) R.c.escurece(bebe, px, pz); R.c.update(t); if (R.c.mostra) { R.c.mostra(...(modo === 'titulo' ? [0, 0] : [px, pz])); R.c.troca(cam.position); } for (const id in R.mudos) R.mudos[id].pisca(t); } passoSinal(dt); if (window.INTRO && INTRO.ativo) INTRO.passo(dtR); if (modo === 'luta') BATALHA.passo(dt, dtR); FX.passo(dt); if (R === casa) luzSala(); if (R === mundo && mundo.viva) mundo.viva.update(t); moedas(dt); UI.passo(dtR); if (apagado) mundo.lampP.userData.halo.material.opacity = 0; else mundo.lampP.userData.halo.material.opacity = .7; clima(min(1, dt * 1.1)); if (bebe || noiteK > .01) { noiteK += (bebe - noiteK) * min(1, dt * 3.4); ren.toneMappingExposure = 1 - .7 * noiteK; }
  camera(dt, dtR);
}
function camera(dt, dtR) {
  if (modo === 'titulo') { const a = sin(t * .12); hsAlvo = retrato ? 0 : -.3; quer.set(6.5 + a * 2, 5.2, -5.5); olhar.set(-1 + a * .8, 4.6, 12); } else if (modo === 'tituloAntigo') { hsAlvo = retrato ? 0 : -.4; const a = 2.2 + sin(t * .1) * .3; quer.set(px + sin(a) * 6.2, py + 2.1, pz + cos(a) * 6.2); olhar.set(px + .3, py + 1.5, pz); } else if (camLivre) camLivre(dt);
  else if (R === casa) { hsAlvo = UI.lojaAberta() && !retrato ? .4 : 0; const q = casa.c.cam, k = UI.lojaAberta() ? (retrato ? q.loja : q.lojaPaisagem) : retrato ? q : q.paisagem; quer.fromArray(k.pos); olhar.fromArray(k.look); }
  else { const d = retrato ? 7.1 : 6.6, c = cos(arf), sx = sin(yaw), cz = cos(yaw); let k = 1; // chega mais perto quando há algo alto no caminho
    for (const q of R.col) { if (q.alto < 1.4 && !q.cam) continue; const a = q.x - px, b = q.z - pz, h = a * sx + b * cz; if (h < 1.3 || h > d * c + .4) continue; if (abs(a * cz - b * sx) < q.r * .8) k = min(k, max(.34, (h - q.r - .35) / (d * c))); }
    recente1 = distC < .72; distC += (k - distC) * min(1, dt * (k < distC ? 9 : 2.5)); const e = d * distC; quer.set(px + sx * e * c, py + 1.25 + e * sin(arf), pz + cz * e * c); quer.y = max(quer.y, R.chao(quer.x, quer.z) + .55); { const y0 = quer.y; let y = y0; for (const f of [.25, .35, .45, .55, .7, .85]) { const g = R.chao(px + sx * e * c * f, pz + cz * e * c * f) + .25, h = max(.2, f - .07); if (g > py + .45) y = max(y, py + .15 + (g - py - .15) / h); } quer.y = min(y, y0 + 3); } olhar.set(px + sin(face) * vel * .07, py + 1.55, pz + cos(face) * vel * .07); }
  const corte0 = corte, k = corte ? 1 : min(1, dtR * (modo === 'cena' ? 5 : modo === 'luta' ? 6.5 : modo === 'viagem' ? 4 : R === casa ? 5.5 : 10)); if (modo !== 'titulo') corte = 0; cp.lerp(quer, k); cl.lerp(olhar, k); cam.position.copy(cp);
  if (tremor > 0) { tremor -= dtR; const f = min(.32, tremor * .7); cam.position.x += sin(t * 91) * f; cam.position.y += cos(t * 113) * f; } cam.lookAt(cl);
  vs += (vsAlvo - vs) * min(1, dtR * 6); hs += (hsAlvo - hs) * min(1, dtR * 6); soco *= max(0, 1 - dtR * 7); zoom += (zoomAlvo - zoom) * (corte0 ? 1 : min(1, dtR * 5)); cam.fov = (retrato ? 60 : 46) - soco * 9 - zoom; projetar(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  // a sombra anda de pixel em pixel: a borda não treme
  const b = modo === 'luta' ? BATALHA.centro : modo === 'intro' ? INTRO.centro : null, tx = b ? b[0] : px, tz = b ? b[1] : pz, pc = 44 / sol.shadow.mapSize.x; alvoS.set(tx, py, tz); const sa = alvoS.dot(solA), sb = alvoS.dot(solB); alvoS.addScaledVector(solA, round(sa / pc) * pc - sa).addScaledVector(solB, round(sb / pc) * pc - sb); sol.target.position.copy(alvoS); sol.position.copy(alvoS).addScaledVector(solDir, 40); ceu.position.set(cam.position.x, 0, cam.position.z);
  luzP.position.set(px + .5, py + 1.1, pz); luzP.intensity = luzL + .06 * sin(t * 7); if (R === mundo) mundo.visibilidade(cam, px, pz, sc.fog.far + 4);
}
const marcas = {}; let marcaT = 0; function marcaNpc(dt) { // "!" sobre quem tem missão; a conta é refeita só de vez em quando
  if ((marcaT -= dt) < 0) { marcaT = .3; for (const id in npcs) { const n = npcs[id], l = n.visivel ? ladoDe(id) : null, s = l && S.lados[l.id]; n.quer = !!l && (!s || !s.p || !!s.a); if (n.quer && !marcas[id]) sc.add(marcas[id] = FX.exclama()); } }
  for (const id in marcas) { const n = npcs[id], m = marcas[id], v = n.quer && n.g.visible && modo === 'andar'; m.visible = v; if (v) m.position.set(n.x, n.g.position.y + n.g.userData.height + .55 + abs(sin(t * 3)) * .14, n.z); } }

// ================================================================ retratos para menus (desenhados uma vez, fora da tela)
const cacheR = {}; let alvoR = null, cenaR = null; const camR = new T.PerspectiveCamera(30, 1, .1, 40);
function estudio(g, x, y, z, alto) { // desenha g fora da tela e devolve a imagem
  const N = 384; if (!alvoR) { alvoR = new T.WebGLRenderTarget(N, N, { encoding: T.sRGBEncoding }); cenaR = new T.Scene(); const a = new T.DirectionalLight(0xffe6c8, 1.7), b = new T.HemisphereLight(0xb8a8ff, 0x5a3f60, .75); a.position.set(2, 4, 5); cenaR.add(a, b); }
  cenaR.add(g); camR.position.set(x, y, z); camR.lookAt(0, alto, 0);
  const cor = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha(), dados = new Uint8Array(N * N * 4); ren.setClearColor(0, 0); ren.setRenderTarget(alvoR); ren.clear(); ren.render(cenaR, camR); ren.readRenderTargetPixels(alvoR, 0, 0, N, N, dados); ren.setRenderTarget(null); ren.setClearColor(cor, al); cenaR.remove(g);
  const c = document.createElement('canvas'); c.width = c.height = N; const k = c.getContext('2d'), im = k.createImageData(N, N); for (let j = 0; j < N; j++) im.data.set(dados.subarray((N - 1 - j) * N * 4, (N - j) * N * 4), j * N * 4); k.putImageData(im, 0, 0); const f = document.createElement('canvas'); f.width = f.height = 192; f.getContext('2d').drawImage(c, 0, 0, 192, 192); return f.toDataURL(); }
function retratoDe(id, e = 0, com) { // com: já vestindo o acessório da oficina, para a prateleira
  const ac = B.partners[id] && (com || S.vila.oficina.includes('ac_' + id)), chave = id + e + (ac ? 'a' : ''); if (cacheR[chave]) return cacheR[chave];
  const p = !!npcs[id] || id === 'dalva', g = p ? pessoa(id) : CREATURES.make(T, id, e), u = g.userData, h = u.height; if (ac && window.TOWN) TOWN.acessorio(T, id, e, g); g.traverse(o => { if (o.isSprite) o.visible = false; }); u.anim(.9, 0, 'idle');
  const alto = p ? h * .8 : u.fly ? h * .12 : h * .56, d = p ? 2.5 : h * (u.fly ? 2.3 : id === 'ecoante' ? 2.6 : 2.15) + .5;
  const img = estudio(g, d * .42, alto + d * .12, d * .92, alto); if (u.dispose) u.dispose(); return cacheR[chave] = img; } J.retrato = retratoDe; J.fotoPao = tipo => { const k = 'pao' + tipo; if (cacheR[k]) return cacheR[k]; const g = TOWN.pao(T, tipo); g.scale.setScalar(9); return cacheR[k] = estudio(g, 2.7, 4.6, 6.8, .7); }; // de longe: o material da rua some perto da câmera

// ================================================================ começar
J.mapaInfo = () => ({ px: R === casa ? rua.x : px, pz: R === casa ? rua.z : pz, face, R, caverna, alvo: alvo(), regiao, pedidos: pontosPedidos() });
const dicaCampo = () => { const k = 'dicaCampo' + S.lead; if (!S.cenas.includes(k)) { S.cenas.push(k); UI.dica(STORY.campo[S.lead].dica); } };
J.trocarLider = id => { if (!disposto(id) || S.lead === id) return false; S.lead = id; campoT = min(campoT, 1); if (jaFoi('luta1')) dicaCampo(); sincEquipe(); salvar(); som('toque'); return true; };
J.usarItem = (it, id) => { // fora da luta, pela bolsa
  const m = membro(id); if (!(S.itens[it] > 0) || !m) return false; if (it === 'centelha') { if (S.energia >= B.energy.max) return false; S.energia = min(B.energy.max, S.energia + B.items.centelha.value); } else if (it === 'seiva') { if (m.hp <= 0 || m.hp >= vidaMax(m)) return false; m.hp = min(vidaMax(m), round(m.hp + vidaMax(m) * B.items.seiva.value)); } else { if (m.hp > 0) return false; m.hp = round(vidaMax(m) * B.items.orvalho.value); }
  S.itens[it]--; som('cura'); const e = J.equipeEm(id); FX.cura(e.x, e.y == null ? py : e.y, e.z); UI.equipe(); salvar(); return true; };
J.fonte = () => { parado = false; if (R === caverna && R.c.sopa) { const e = R.c.saiV, f = atan2(-e.x, -e.z); porta(e.x, e.z, f + PI, f); chefes(); curarTudo(); chegou(1); clima(1); return; } trocaEspaco(false); porta(-47, -8.4, yawPara(-47, -8.4, -50, -12), -2); chefes(); curarTudo(); chegou(1); clima(1); };
// qualidade da imagem: automática desce sozinha se o ritmo cair
const QUAL = { 3: { pr: 2, sombra: 1280, tri: 330000 }, 2: { pr: 1.7, sombra: 1280, tri: 285000 }, 1: { pr: 1.6, sombra: 1024, tri: 230000 } }, DPR = self.devicePixelRatio || 1;
function qualidade(n) { const G = window.GRAFICO; if (!G) return; const q = QUAL[n]; G.est.nivel = n; G.est.esc = 1; G.U.gRelK.value = n > 1 ? 1 : 0; mundo.teto(q.tri, n); pr = min(DPR, S.grafico ? q.pr : 1.5); ren.setPixelRatio(pr); if (sol.shadow.mapSize.x !== q.sombra) { sol.shadow.mapSize.set(q.sombra, q.sombra); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } } ren.shadowMap.autoUpdate = true; tamanho(); }
if (window.GRAFICO) { J.grafico = { nome: () => S.grafico ? GRAFICO.est.NOMES[S.grafico] : 'Automática (' + GRAFICO.est.NOMES[GRAFICO.est.nivel].toLowerCase() + ')', troca() { S.grafico = (S.grafico + 1) % 4; qualidade(S.grafico || GRAFICO.est.sugerido || 3); salvar(); }, poe: qualidade }; const q = /[?&]q=([123])/.exec(location.search); qualidade(q ? +q[1] : S.grafico || 3); }
J.fluido = () => { S.q60 = !S.q60; salvar(); };
J.recomecar = async () => { await UI.cortina(1); UI.fecharTudo(); SALVO.apagar(); desmontaCaverna(); for (const id in mundo.obst) mundo.fechar(id); for (const id in mundo.baus) mundo.baus[id].abrir(0); for (const v of vagas) { v.pego = false; v.k = 0; } for (const p of pastos) { soltar(p); p.on = false; p.id = null; p.volta = 0; } recados.length = 0; for (const id in mundo.mudos) mundo.mudos[id].acende(false); for (const id in mundo.cantos) { const c = mundo.cantos[id]; if (c.feito) { mundo.coisas.remove(c.g); mundo.cantos[id] = mundo.fazCanto(mundo.coisas, c.id, c.tipo, c.x, c.z, c.y); } } for (const e of equipe) veste(e.g, e.id, 0); filaB.length = 0; feitosLuta.length = 0; UI.lascas(0, 1); arranca(); return comecar(); };
function arranca() { // põe tudo no lugar segundo o jogo salvo
  const q = S.flag && S.pos; [px, pz] = q ? [S.pos.x, S.pos.z] : S.flag ? [.5, 46] : [72, 48]; trocaEspaco(true); if (!q) encher(1); aplicarFlag(); lampOff(!!S.flag && !jaFoi('fim')); if (R.bloqueado(px, pz)) [px, pz] = R === caverna ? px < -80 ? [R.c.entraV.x, R.c.entraV.z] : px > 110 ? [R.c.entraR.x, R.c.entraR.z] : [R.c.entry.x, R.c.entry.z] : mundo.pontos.inicio;
  if (!S.codex.includes('tatu')) S.codex.push('tatu'); sincEquipe(); if (q) porta(px, pz, S.pos.yaw || 0, (S.pos.yaw || 0) + PI); else porta(px, pz, 2.4 + PI, 2.4); regiao = R.regiao(px, pz); climaAlvo = qualClima(); clima(1); chefes(); graca = 3; }
// tudo pronto antes de jogar: nada de compilar programa, montar modelo ou subir malha no meio do passeio
let foraPronto = false; function aqueceTudo(raiz) { const G = window.GRAFICO; if (!G || !G.rico || (raiz && R === mundo && foraPronto)) return; if (R === mundo) foraPronto = true; const antes = [], extra = []; let bicho = null;
  if (!raiz) { for (const id of ['mariflux', 'gotejo', 'brasouro']) if (CREATURES.ids ? CREATURES.ids.includes(id) : 1) { const g = pegar(id); detalhe(g, 'meio'); detalhe(g, true); detalhe(g, false); extra.push(g); } bicho = extra[0];
    for (const id of ['coruja', 'lontra', 'ecoante', 'vesper']) if (CREATURES.ids ? CREATURES.ids.includes(id) : 1) { const g = pegar(id); detalhe(g, 'meio'); detalhe(g, true); detalhe(g, false); extra.push(g); } }
  sc.updateMatrixWorld(true); const anda = (o, v) => { if ((o === mundo.grupo || o === ceu) && R !== mundo) return; v = v && o.visible; antes.push([o, o.visible, o.frustumCulled]); if (o.isLight) o.visible = v; else { o.visible = true; o.frustumCulled = false; } for (const f of o.children) anda(f, v); }; anda(sc, true);
  try { for (const v of R === mundo ? [false, true] : [null]) { if (R === mundo) mundo.aquecer(v); G.aquecer(sc, cam); } if (R === mundo) mundo.aquecer(null); } finally { for (const [o, v, f] of antes) { o.visible = v; o.frustumCulled = f; } for (const g of extra) largar(g); }
  ren.shadowMap.needsUpdate = true; }
J.aqueceTudo = aqueceTudo;
async function comecar() { J.painel(0); UI.equipe(); UI.lascas(0, 1); if (!S.flag) { modoDe('cena'); await UI.cortina(1, .3); return cenaDescida(); } corte = 1; if (STORY.resumo[S.flag]) espera(1.4).then(() => { if (modo === 'andar') UI.balao([STORY.resumo[S.flag]]); }); modoDe('andar'); chegou(); UI.objetivo(1); UI.cortina(0, .4); }
UI.criar(J); BATALHA.criar(J); arranca(); aqueceTudo(); UI.modo('titulo'); if (!window.INTRO) { if ($('intro')) $('intro').hidden = true; $('titulo').hidden = false; $('verab').parentElement.hidden = true; /* sem abertura; o código do Capítulo 1 ainda não serve aqui */ }
// a abertura pega emprestado o palco e devolve tudo como o salvamento mandava
J.palcoIntro = { lamp: lampOff, gesto: v => { gesto = v; }, festeja: v => { equipe[0].g.userData.festa = v; }, clima: (n, k) => { climaAlvo = CLIMAS[n]; if (k) clima(1); },
  entra() { modoDe('intro'); if (R !== mundo) trocaEspaco(false); chefes(); J.esconderPastos(); parado = true; },
  poe(x, z, f, tx, tz, tf) { px = x; pz = z; py = R.chao(x, z); face = f; vel = 0; for (const e of equipe) e.g.visible = e.id === 'tatu'; const e = J.equipeEm('tatu'); e.x = tx; e.z = tz; e.y = null; e.face = tf; e.g.rotation.y = tf; },
  sai() { gesto = false; parado = false; for (const e of equipe) { e.g.visible = true; e.g.userData.festa = 0; } mundo.lampP.userData.halo.scale.setScalar(5); modoDe('titulo'); arranca(); corte = 1; } };
{ const entrada = f => () => { if (window.INTRO) INTRO.encerra(); $('titulo').hidden = true; ligaSom(); f(); }; UI.titulo(SALVO.tem, entrada(() => { som('toque'); comecar(); }), entrada(() => J.recomecar())); if (window.INTRO) INTRO.criar(J); }
document.addEventListener('visibilitychange', () => { largaToque(); /* o iPhone pode engolir o fim do toque */ if (document.hidden && podeSalvar()) salvar(); }); addEventListener('pagehide', () => { if (podeSalvar()) salvar(); });
addEventListener('click', () => { ligaSom(); if (modo === 'titulo' && !(window.INTRO && INTRO.ativo)) faixa('titulo'); }, { once: true });

// ?fps no endereço: contador discreto, para medir no aparelho
let placar = null; if (/[?&]fps\b/.test(location.search)) { const d = document.createElement('div'); d.id = 'fps'; d.style.cssText = 'position:fixed;left:calc(env(safe-area-inset-left) + 8px);bottom:calc(env(safe-area-inset-bottom) + 6px);z-index:99;font:600 11px/1.3 ui-monospace,Menlo,monospace;color:#fff;background:#0008;padding:3px 7px;border-radius:7px;pointer-events:none;white-space:pre'; d.textContent = '-- qps'; document.body.append(d); let n = 0, s = 0, pior = 0; const L = []; placar = ms => { n++; s += ms; L.push(ms); pior = max(pior, ms); if (s < 700) return; const i = ren.info.render; L.sort((a, b) => a - b); d.textContent = round(1000 / L[L.length >> 1]) + ' qps  pior ' + round(pior) + ' ms\n' + i.calls + ' desenhos  ' + round(i.triangles / 1000) + ' mil tri\n' + (window.GRAFICO ? GRAFICO.est.NOMES[GRAFICO.est.nivel] + '  ' : '') + ren.domElement.width + 'x' + ren.domElement.height + (window.GRAFICO ? '  ' + round(GRAFICO.est.esc * 100) + '%' : ''); n = s = pior = L.length = 0; }; }
// no automático, a resolução da cena desce e sobe em passos pequenos para segurar 60 quadros; só depois disso cai o nível
// regras: quadro isolado muito longo não conta; depois de mudar, espera assentar; só age com duas janelas ruins seguidas; nunca cai sozinho para Leve nem troca o tamanho da tela
const rt = { v: [], bom: 0, ruim: 0, espera: 1200, folga: 120, ms0: 0, passos: 0, preso: false }, ESCALAS = [.7, .78, .85, .93, 1];
J.ritmoZera = () => { rt.v.length = 0; rt.ruim = rt.bom = 0; rt.folga = 150; };
function ritmo(ms, base = 16.7) { const G = window.GRAFICO; if (!G || !G.rico || S.grafico || self.__medindo || modo === 'titulo' || modo === 'intro' || t < 3) return; if (rt.folga > 0) { rt.folga--; return; } if (ms > 90) return; rt.v.push(ms); if (rt.v.length < 75) return;
  const m = rt.v.sort((a, b) => a - b).slice(7, 68).reduce((a, b) => a + b) / 61, e = G.est; rt.v.length = 0; if (rt.preso) return; let k = 0; while (k < ESCALAS.length - 1 && ESCALAS[k] < e.esc - .01) k++; const teto = ESCALAS.length - 1;
  if (m > base + 2) { if (rt.bom > 0 && rt.bom < 300) rt.espera = min(57600, rt.espera * 4); rt.bom = 0; if (++rt.ruim < 2) return; rt.ruim = 0; if (!rt.passos) rt.ms0 = m; rt.passos++; e.poupa = 1; /* primeiro alívio: metade das camadas de pelo */ if (k > 0) { e.esc = ESCALAS[k - 1]; rt.folga = 45; if (k === 1 && m > rt.ms0 * .97 && m > 31 && base < 20 && rt.passos > 1) { rt.preso = true; e.esc = 1; } } /* reduzir não mudou nada: o aparelho está limitado a 30 */ else if (e.nivel === 3 && !rt.ralo) { rt.ralo = 1; mundo.teto(QUAL[2].tri, 2); rt.folga = 45; } else if (e.real) { e.real = false; rt.folga = 45; } } /* último recurso: desliga o acabamento novo */
  else { rt.ruim = rt.passos = 0; rt.bom += 75; if (rt.bom > rt.espera && k < teto) { e.esc = ESCALAS[k + 1]; rt.bom = 1; rt.folga = 45; } } }
let aq = 0; // primeiros quadros do título: aquece os programas
const desenhar = () => { if (window.GRAFICO && GRAFICO.rico) { const l = []; if (modo !== 'luta' && modo !== 'viagem') { const p = (g, r) => { if (g && g.visible && g.parent) l.push([g.position.x, R.chao(g.position.x, g.position.z), g.position.z, r]); }; p(heroi, .42); for (const e of equipe) if (!e.g.userData.fly) p(e.g, .3 + .28 * (e.g.userData.height || 1)); for (const id in npcs) if (npcs[id].visivel && !npcs[id].senta) p(npcs[id].g, .4); } GRAFICO.manchas(sc, l); } ren.info.reset(); if (window.GRAFICO) GRAFICO.est.triPelo = 0; if (R === mundo && aq < 7) { mundo.aquecer(aq < 6 ? aq % 2 === 0 : null); aq++; mundo.visibilidade(cam, px, pz, 132); } const comSombra = ren.shadowMap.needsUpdate; if (window.GRAFICO) GRAFICO.desenhar(sc, cam); else ren.render(sc, cam); if (R === mundo && (ren.shadowMap.autoUpdate || comSombra)) mundo.folga(ren.info.render.triangles - (window.GRAFICO ? GRAFICO.est.triPelo : 0)); /* o pelo tem o próprio freio: est.poupa, pelo tempo do quadro */ }; let ant = 0, lentos = 0, nq = 0;
let sq_ = false, corte0_ = 0, menuT = 0;
// esquentar menos: com a câmera parada e ninguém mexendo, 30 quadros bastam; qualquer toque ou movimento volta aos 60 no quadro seguinte
const calma = { ms: 0, mexeu: 0, p: V(), q: new T.Quaternion(), jogo: 0 }; for (const e of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel']) addEventListener(e, () => { calma.mexeu = performance.now(); calma.ms = 0; }, { capture: true, passive: true });
const emCalma = () => !self.__medindo && (!S.q60 || calma.ms > 700);
function olhaCalma(real, n) { const d = cam.position.distanceTo(calma.p) / real * 1000, g = 1 - abs(cam.quaternion.dot(calma.q)); calma.p.copy(cam.position); calma.q.copy(cam.quaternion);
  if (d > .3 || g > 1e-7 * real || vel > .05 || tws.length || modo === 'intro' || modo === 'viagem' || corte || n - calma.mexeu < 400) calma.ms = 0; else calma.ms += real; }
J.calma = calma; J.emCalma = emCalma;
function laco_(n) { // resolução cai sozinha se o aparelho não acompanhar
  if (self.__hold) return; requestAnimationFrame(laco_); const lento = emCalma(); if (n - ant < (lento ? 28 : 10)) return; /* 10: telas de 120 desenham 60 */ const real = n - ant, dt = min(.05, real / 1000 || .016); ant = n; if (perdeu) { /* sem 3D o jogo espera; se não voltar em 4 s, oferece recarregar */ if (perdeu > 0 && (perdeu += dt) > 5) { perdeu = -1; UI.recarregar(); } return; } if (real > 24 && real < 200) lentos++; if (real < 200 && modo !== 'menu') calma.jogo += real; if (lento !== calma.antes) { rt.v.length = 0; rt.folga = max(rt.folga, 20); } else if (real < 200) ritmo(real, lento ? 33.4 : 16.7); calma.antes = lento;
  if (placar) placar(real); if (++nq === 90) { if (window.GRAFICO && GRAFICO.rico) { /* quem cuida é ritmo() */ } else if (lentos > 40 && !(window.GRAFICO && S.grafico)) { if (pr > .95) { pr = max(.9, pr - .3); ren.setPixelRatio(pr); tamanho(); } else if (ren.shadowMap.autoUpdate) ren.shadowMap.autoUpdate = false; else if (sol.shadow.mapSize.x > 1024) { sol.shadow.mapSize.set(1024, 1024); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } } } lentos = nq = 0; }
  const cortou = corte; step(dt); olhaCalma(real, n); if (modo === 'menu' && n - menuT < 62) return; menuT = n; /* atrás do menu, 15 quadros por segundo bastam */
  { /* a sombra é refeita quadro sim, quadro não: metade do trabalho, sem diferença visível */ const G = window.GRAFICO && GRAFICO.rico; if (G) { if (cortou) corte0_ = 0; const m = corte0_++ > 3; ren.shadowMap.autoUpdate = !m; if (m) ren.shadowMap.needsUpdate = (sq_ = !sq_); } else if (!ren.shadowMap.autoUpdate) ren.shadowMap.needsUpdate = (nq & 1) === 0; } desenhar(); }
// ---------------------------------------------------------------- ganchos de teste
self.__g = { trocaEspaco, step, render: desenhar, J, S, info: ren.info, sc, cam, mundo, npcs, vagas, pastos, vet, agir, juntar, entrar: entrarGruta, sair: sairGruta, porta, cenas: { cenaDescida, cenaPraca, cenaTam, cenaCoruja, cenaLontra, cenaPonte, cenaFinal, cenaVesper, cenaEcoante, abertura },
  get mode() { return modo; }, get flag() { return S.flag; }, get R() { return R; }, get pontos() { return pontos; }, set graca(v) { graca = v; }, pos: () => [px, pz], go: (x, z, y) => { porta(x, z, y); chegou(1); },
  intro: window.INTRO,
  casa: { entrar: entrarCasa, sair: () => sairCasa(), nivel: n => cenaNivel(n), conta, get aberta() { return casa; }, get fila() { return filaB.length; } },
  marcar: f => { S.flag = f; aplicarFlag(); montarPontos(); chefes(); lampOff(f !== 'fim'); UI.objetivo(1); }, clima: n => { climaAlvo = CLIMAS[n]; clima(1); },
  estado: () => ({ modo, casa: casa && casa.id, lascas: S.vila.lascas, nivel: J.nivelVila(), visto: nivelVisto(), flag: S.flag, r: R.nome, regiao, x: px, z: pz, yaw, perto: perto && perto.rotulo(), lv: S.lv, hp: S.membros.map(m => m.id + ':' + m.hp).join(' '), luzes: S.luzes.length, baus: S.baus.length, obst: S.obst.length, alvo: alvo() }),
  livre: (x, z) => !R.bloqueado(x, z) && !R.col.some(c => hypot(c.x - x, c.z - z) < c.r + .36),
  lutar: o => { modoDe('luta'); return BATALHA.lutar(o).then(r => { modoDe('andar'); return r; }); }, anel: q => BATALHA.anel(q), luta: () => BATALHA.estado() };
requestAnimationFrame(laco_);
}
})();

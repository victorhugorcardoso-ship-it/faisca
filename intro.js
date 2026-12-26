/* Faísca: abertura. Toque para começar -> cenas em 3D -> crédito de direção -> título.
   Tudo anda por INTRO.passo(dt), chamado pelo laço do jogo: nada depende de setTimeout. As marcas de tempo seguem a música do título
   (72 bpm, compasso de 3,333 s): o motivo toca em 1,67, o acorde em 10, o piano entra em 13,33.
   window.INTRO = { criar(J), passo(dt), pular(), encerra(), rever(), ativo, estado, centro } */
window.INTRO = (() => {
'use strict';
const $ = i => document.getElementById(i), { sin, cos, min, max, PI, atan2 } = Math, CHAVE = 'faisca_intro';
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// cortes: vila 0 a 8,33 | Dalva 8,33 a 13,33 | mata, ponte e torre, 1,67 cada | escuro 18,33 a 22,5 | crédito 3,7
const T_VILA = 8.333, T_DALVA = 13.333, T_MATA = 15, T_PONTE = 16.667, T_TORRE = 18.333, T_FIM = 22.5, T_SINAL = 20, T_CRED = 3.7, PISCAS = [[0, .13], [.3, .13], [.6, 1.1]];
let J, T, M, A, est = 'fora', t = 0, c = 0, cena = -1, montado = false, luzes = [], orbe = null, longe = null, grupo = null, curva = null, saiu = false, feitos = 0, dalva = null, guard = null, fios = [];
const centro = [0, 0], p = { x: 0, y: 0, z: 0 }; let pv = null, qv = null, alvoO = null;
const vista = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch (e) { return !!SALVO.tem; } }, marcaVista = () => { try { localStorage.setItem(CHAVE, '1'); } catch (e) {} };

// ---------------------------------------------------------------- telas
function criar(J_) {
  J = J_; T = J.T; M = J.mundo; A = J.palcoIntro; pv = J.V(); qv = J.V(); alvoO = J.V(); $('titulo').hidden = true; const e = $('intro'); e.className = 'pronto'; $('intpula').hidden = false; est = 'pronto';
  e.addEventListener('pointerdown', ev => { if (ev.target.closest('#intpula')) return; ev.preventDefault(); if (est === 'pronto') comecar(); });
  $('inttoque').onclick = ev => { if (ev.detail === 0 && est === 'pronto') comecar(); }; $('intpula').onclick = () => { J.ligaSom(); pular(); }; $('verab').onclick = () => rever();
  addEventListener('keydown', ev => { if (est === 'fora' || ev.repeat) return; if (ev.key === 'Escape') { J.ligaSom(); pular(); } else if (est === 'pronto' && (ev.key === 'Enter' || ev.key === ' ') && document.activeElement !== $('intpula')) { ev.preventDefault(); comecar(); } }); }
function comecar() { J.ligaSom(); if (vista()) credito(); else cenas(); }
function rever() { if (est !== 'fora' || J.qualModo() !== 'titulo') return; J.ligaSom(); $('titulo').hidden = true; $('intro').hidden = false; $('intpula').hidden = false; cenas(); }
function cenas() { est = 'cenas'; t = 0; cena = -1; feitos = 0; $('intro').className = 'cenas'; veu(1); J.faixa(null); J.faixa('titulo'); monta(); }
function credito() { if (montado) desmonta(); est = 'credito'; c = 0; feitos = 0; $('intro').className = 'credito'; veu(1); $('intcred').style.opacity = 0; brilho(0, 0); }
function fim(quieto) { if (est === 'fora') return; if (montado) desmonta(); est = 'fora'; marcaVista(); $('intpula').hidden = $('intro').hidden = true; $('intro').style.opacity = 1; if (!quieto) mostraTitulo(); }
function mostraTitulo() { $('titulo').hidden = false; $('titulo').style.opacity = 1; J.faixa('titulo'); }
const pular = () => fim(), encerra = () => fim(true); // encerra: quem já mandou jogar não vê o título de novo
const veu = k => { $('intveu').style.opacity = k; }, brilho = (k, e) => { const b = $('intluz').style; b.opacity = k; b.transform = `translate(-50%,-50%) scale(${.35 + e * 6})`; };
const pisca = q => { let k = 0; for (const [i, d] of PISCAS) k = max(k, ss(i - .02, i + .05, q) * (1 - ss(i + d, i + d + (d > 1 ? .5 : .12), q))); return k; };

// ---------------------------------------------------------------- montagem: a noite, os lampiões que se apagam e a luz que corre
function apagador(faz, x, y, z, tam) { // tampa escura por cima de um cristal ou janela que já existe na vila, com o halo que some
  const m = new MUNDO.Molde(); faz(m, MUNDO.G); const o = m.malha(false); o.visible = false; const h = MUNDO.halo('#ffae55', tam, .55); h.position.set(x, y, z); grupo.add(o, h); return { o, h, t: 0, tam }; }
function constroi() {
  grupo = new T.Group(); const y = (a, b) => M.terra(a, b), V = '#2a2348', V2 = '#3d3260';
  const poste = (x, z, r) => { const X = x + cos(r) * .62, Z = z - sin(r) * .62, Y = y(x, z) + 2.15; return apagador((m, G) => { m.em(X, Y, Z, r); m.add(G.cristal, { de: V, ate: V2 }, 0, -.02, 0, .165, .47, .165); }, X, Y + .2, Z, 3.6); };
  const casa = id => { const q = TOWN.casa(id), Y = y(q.x, q.z), [X, Z] = q.px(0, 2.1); return apagador((m, G) => { m.em(q.x, Y, q.z, q.ry, q.s); for (const a of [-1, 1]) { m.add(G.caixa, V, a * 1.188, 1.55, 1.625, .6, .76, .1); m.add(G.caixa, V2, a * 1.188, 1.55, 1.68, .05, .74, .02); m.add(G.caixa, V2, a * 1.188, 1.55, 1.68, .58, .05, .02); m.add(G.caixa, V, a * 1.875, 1.55, 0, .1, .76, .74); m.add(G.caixa, V2, a * 1.93, 1.55, 0, .02, .74, .05); } m.add(G.oct, V, 0, 4.72, 0, .16, .3, .16); if (id === 'padaria') { m.em(0, 0, 0); for (let i = 1; i < 9; i++) { const k = i / 9; m.add(G.oct, V, mix(-55.5, -45.8, k), 4 - sin(k * PI) * .9 - .17, mix(-19.2, -20, k), .11, .18, .11); } } }, X, Y + 1.7, Z, 5); };
  luzes = [[1.667, poste(-48.5, 8.5, 1)], [2.083, casa('roxa')], [2.5, casa('amarela')], [3.333, poste(-35.5, -12.6, PI / 2)], [4.167, casa('bento')], [5, casa('padaria')], [5.417, poste(-43.5, -14.5, 2.4)], [5.833, casa('rosa')], [6.25, poste(-56, -17.5, .6)]].map(([q, l]) => { l.t = q; return l; });
  orbe = new T.Group(); orbe.add(MUNDO.halo('#ffb347', 3.4, .85), MUNDO.halo('#fff4d0', 1.1, 1)); longe = MUNDO.halo('#ffe2a0', 5, 0); grupo.add(orbe, longe);
  // o caminho da luz: do lampião ao fio da trilha, por cima da ponte, até a torre
  const L = M.lampP.position, P = [J.V(L.x, L.y + .4, L.z)]; M.trilhas[0].forEach((q, i) => { if (i > 5 && i % 3 === 0 && q[0] < 57) P.push(J.V(q[0], M.chao(q[0], q[1]) + 2.5 + .4 * sin(i), q[1])); }); P.push(J.V(58, 10, 27), J.V(61, 17, 35), J.V(62, M.torre.position.y + 19.7, 40)); curva = new T.CatmullRomCurve3(P, false, 'centripetal'); }
function monta() {
  if (!grupo) constroi(); montado = true; saiu = false; fios.length = 0; A.entra(); J.sc.add(grupo); M.ponte(true); M.festa(0); guard = []; const some = o => { if (o) { guard.push([o, o.visible]); o.visible = false; } }; if (M.viva) some(M.viva.group); for (const o of M.grupo.children) { if (o.isPoints) some(o); else if (o.material && o.material.uniforms && o.material.uniforms.op) { some(o); fios.push(o); } } some(M.papel && M.papel.g); for (const l of luzes) { l.o.visible = false; l.h.visible = true; l.h.material.opacity = .55; } orbe.visible = longe.visible = false; A.lamp(false); A.clima('noite', 1);
  const [x, z] = M.pontos.lampiao, a = 2.45; dalva = { x: x - sin(a) * 1.75, z: z - cos(a) * 1.75, a, tx: x - sin(a) * 2.85 - cos(a) * .5, tz: z - cos(a) * 2.85 + sin(a) * .5 }; A.poe(dalva.x, dalva.z, a, dalva.tx, dalva.tz, a - .35); centro[0] = -48; centro[1] = -12; J.camera(camera); camera(0); }
function desmonta() { montado = false; if (saiu) return; saiu = true; for (const [o, v] of guard) o.visible = v; for (const o of M.torre.children) o.visible = true; J.sc.remove(grupo); J.camera(null); J.luzE.intensity = 0; A.gesto(false); A.sai(); }

// ---------------------------------------------------------------- cenas
const poeCam = (x, y, z, X, Y, Z) => { J.quer.set(x, max(y, M.chao(x, z) + .5), z); J.olhar.set(X, Y, Z); J.corta(); };
const onde = q => { curva.getPointAt(lim(q), pv); return pv; }, uDe = x => { let a = 0, b = .9; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (onde(m).x < x) a = m; else b = m; } return a; }; let uM = null;
function camera() { // um enquadramento por cena; k: 0 a 1 dentro dela. Movimento reduzido: quadro parado
  const r = J.retratoTela, k0 = q => J.calmo ? .55 : q;
  if (t < T_VILA) { const k = ss(0, 1, k0(t / T_VILA)); poeCam(mix(-52.5, -50.6, k), mix(r ? 11 : 9, r ? 6 : 4.6, k), mix(15, r ? 2.5 : 1.5, k), mix(-50, -49.6, k), mix(r ? .2 : 1.2, r ? 2.2 : 2.6, k), -17); }
  else if (t < T_DALVA) { const k = k0((t - T_VILA) / (T_DALVA - T_VILA)), [x, z] = M.pontos.lampiao, a = dalva.a - mix(1.45, 1.15, k), d = (r ? 6.7 : 5.9) - k * .6, mx = mix(dalva.x, x, r ? .16 : .3), mz = mix(dalva.z, z, r ? .16 : .3), y = M.chao(dalva.x, dalva.z); poeCam(mx + sin(a) * d, y + mix(.85, .7, k), mz + cos(a) * d, mx, y + mix(r ? 1.95 : 1.9, r ? 2.5 : 2.3, ss(.25, 1, k)), mz); }
  else if (t < T_MATA) { const u = mix(uM[0], uM[1], k0((t - T_DALVA) / (T_MATA - T_DALVA))); onde(u); const x = pv.x, y = pv.y, z = pv.z; onde(u - .034); const a = pv.x, b = pv.y, d = pv.z; onde(u + .05); poeCam(a, b + 1.1, d, mix(x, pv.x, .5), mix(y, pv.y, .5) - .1, mix(z, pv.z, .5)); }
  else if (t < T_PONTE) { const k = k0((t - T_MATA) / (T_PONTE - T_MATA)); poeCam(mix(20.4, 23.6, k), 1.25, r ? 19 : 15.5, mix(20, 24, k), r ? 3.2 : 2.5, 5); }
  else if (t < T_TORRE) { const k = k0((t - T_PONTE) / (T_TORRE - T_PONTE)); poeCam(mix(42, 44.5, k), 3.2 + k * .8, mix(17, 19.5, k), 61, mix(r ? 10 : 9, r ? 15 : 13.5, k), 39); }
  else { const k = k0((t - T_TORRE) / (T_FIM - T_TORRE)); poeCam(mix(38, 34.5, k), mix(5.5, 7, k), mix(16, 12, k), 64, r ? 11.5 : 11, 42.5); } }
function entraCena(n) {
  cena = n; const x = [[-48, -12], M.pontos.lampiao, [-10, 4], [22, 5], [56, 28], [56, 28]][n]; centro[0] = x[0]; centro[1] = x[1];
  if (n === 1) A.lamp(true); if (n === 2) { for (const [o] of guard) if (o.isPoints) o.visible = true; orbe.visible = true; for (const o of fios) o.visible = true; }
  if (n === 5) { orbe.visible = false; for (const o of M.torre.children) if (o.isSprite) o.visible = false; if (M.torre.children[1]) M.torre.children[1].visible = false; J.faixa(null); A.clima('apagada', 1); for (const [o] of guard) if (o.isPoints) o.visible = false; longe.visible = true; longe.position.set(98, 15.5, 57); for (const o of fios) o.visible = false; } }
function passoCenas(dt) {
  if (!uM) uM = [uDe(-25), uDe(8), uDe(11), uDe(33), uDe(50), 1]; t += dt; const n = t < T_VILA ? 0 : t < T_DALVA ? 1 : t < T_MATA ? 2 : t < T_PONTE ? 3 : t < T_TORRE ? 4 : 5; if (n !== cena) entraCena(n);
  // passagem entre quadros: corte seco quando a luz corre; véu macio no resto (sempre, no movimento reduzido)
  const bordas = [0, T_VILA, T_DALVA, T_MATA, T_PONTE, T_TORRE, T_FIM]; let v = t < 1.1 ? 1 - ss(.15, 1.1, t) : 0; for (let i = 1; i < 7; i++) { const d = t - bordas[i], w = J.calmo ? .4 : i === 1 ? .45 : i === 6 ? .5 : 0; if (w) v = max(v, 1 - ss(0, w, Math.abs(d))); } veu(v);
  if (n === 0) { for (let i = 0; i < luzes.length; i++) { const l = luzes[i], q = t - l.t; if (q < 0) l.h.material.opacity = .5 + .06 * sin(t * 5 + i * 2); else { if (!l.o.visible && q > .1) { l.o.visible = true; feitos++; } l.h.material.opacity = q < .08 ? .9 : .5 * (1 - ss(.08, .6, q)); if (q > .7) l.h.visible = false; } } A.clima(t > 1.6 ? 'apagada' : 'noite'); if (t > 7.5) A.lamp(true); }
  if (n === 1) { const q = t - 10; A.gesto(q > -1 && q < 1.5); if (q >= 0) { if (feitos < 100) { feitos = 100; A.lamp(false); A.festeja(1); J.som('luz', 5); const L = M.lampP.position; J.FX.estouro(L.x, L.y + .3, L.z, '#ffd27a', 26, 2.6); } const L = M.lampP.position, w = ss(0, .5, q); J.luzE.color.set('#ffb060'); J.luzE.position.set(L.x, L.y - .2, L.z); J.luzE.intensity = w * (2.2 + .3 * sin(t * 6)); M.lampP.userData.halo.scale.setScalar(5 + 3.5 * (1 - ss(0, .8, q)) + ss(2.6, 3.3, q) * 4); if (q > 1.6) A.festeja(0); } }
  if (n >= 2 && n <= 4) { const k = (t - [T_DALVA, T_MATA, T_PONTE][n - 2]) / 1.667, a = uM[(n - 2) * 2], b = uM[(n - 2) * 2 + 1]; onde(J.calmo ? mix(a, b, n === 4 ? .8 : .62) : mix(a, b, n === 4 ? k * k * (3 - 2 * k) : k) + (n === 2 ? .022 : 0)); orbe.position.copy(pv); orbe.scale.setScalar(1 + .12 * sin(t * 23)); J.luzE.color.set('#ffb860'); J.luzE.position.copy(pv); J.luzE.intensity = 3; if (!J.calmo && dt) for (let i = 0; i < 3; i++) J.FX.solta(pv.x + (Math.random() - .5) * .3, pv.y + (Math.random() - .5) * .3, pv.z + (Math.random() - .5) * .3, 0, -.2, 0, i % 3 ? '#ffc45a' : '#fff3cc', .35, .7, .2);
    if (n === 2) M.lampP.userData.halo.scale.setScalar(5); if (n === 4 && k > .93) { orbe.scale.setScalar(1 + (k - .93) * 60); if (feitos < 200) { feitos = 200; J.som('magia'); } } }
  if (n === 5) { const q = t - T_SINAL; if (q >= 0 && feitos < 300) { feitos = 300; J.som('sinal'); } const w = pisca(q); longe.material.opacity = .06 + w * .94; longe.scale.setScalar(3 + w * 6); J.luzE.intensity = 0; }
  if (t >= T_FIM) credito(); }
function passoCredito(dt) { // o nome sozinho; o sinal pisca atrás dele e a luz do longo abre a tela do título
  c += dt; veu(1); const q = c - 1.05, w = pisca(q), abre = ss(2.05, 3.35, c), nome = $('intcred'); if (q >= 0 && feitos < 1) { feitos = 1; J.som('sinal'); }
  nome.style.opacity = ss(.2, .95, c) * (1 - ss(2.9, 3.3, c)); nome.style.letterSpacing = J.calmo ? '' : `${.02 + .03 * (1 - ss(.2, 1.6, c))}em`; const luz = max(w * .85, abre), s = ss(.2, .55, luz); /* contra a luz, o nome vira silhueta */ nome.style.color = `rgb(${mix(255, 46, s) | 0},${mix(243, 20, s) | 0},${mix(220, 8, s) | 0})`; brilho(luz, J.calmo ? (abre > 0 ? 1 : .12) : .12 + w * .05 + abre * abre);
  if (c >= T_CRED) { est = 'abre'; c = 0; nome.style.opacity = 0; mostraTitulo(); $('intro').className = 'abre'; marcaVista(); $('intpula').hidden = true; } }
function passo(dt) {
  if (est === 'cenas') passoCenas(dt); else if (est === 'credito') passoCredito(dt); else if (est === 'abre') { c += dt; $('intro').style.opacity = 1 - ss(0, .7, c); if (c > .7) { est = 'fora'; $('intro').hidden = true; $('intro').style.opacity = 1; } } }
return { criar, passo, pular, encerra, rever, centro, get ativo() { return est !== 'fora'; }, get estado() { return est; }, get tempo() { return est === 'cenas' ? t : c; }, get vista() { return vista(); } };
})();

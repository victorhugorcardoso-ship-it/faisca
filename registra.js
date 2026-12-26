/* Faísca: só na versão do site. Guarda o jogo para abrir sem internet, avisa quando há versão nova e ensina a pôr na Tela de Início.
   A versão nova nunca recarrega o jogo sozinha: ela entra na próxima abertura, ou na hora se a pessoa tocar em Atualizar no título. */
(() => {
'use strict';
const raiz = new URL('./', document.currentScript.src).href; // vale também dentro de capitulo2/
const $ = i => document.getElementById(i), noTitulo = () => { const t = $('titulo'), i = $('intro'); return t && !t.hidden && (!i || i.hidden); };
// dica da Tela de Início: só no Safari do iPhone ou iPad, fora do modo instalado
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
if (ios && !instalado) { const p = document.createElement('p'); p.id = 'instala'; p.textContent = 'Para jogar em tela cheia: toque em Compartilhar e em Adicionar à Tela de Início.'; $('titulo').querySelector('.acoes').append(p); }
if (!('serviceWorker' in navigator)) return;
let pediu = false, avisou = false, espera = null; const barra = document.createElement('div'); barra.id = 'versao'; barra.hidden = true; barra.setAttribute('role', 'status');
const txt = document.createElement('span'), bt = document.createElement('button'); txt.textContent = 'Há uma versão nova.'; bt.textContent = 'Atualizar'; barra.append(txt, bt); document.body.append(barra);
bt.onclick = () => { if (!espera || !noTitulo()) return; pediu = true; bt.disabled = true; bt.textContent = 'Atualizando…'; espera.postMessage({ tipo: 'troca' }); };
navigator.serviceWorker.addEventListener('controllerchange', () => { if (pediu) location.reload(); });
function mostra() { // no título, um botão; no meio do jogo, um aviso curto, uma vez só
  if (!espera) return; const t = noTitulo(); barra.hidden = !t; if (!t && !avisou && window.JOGO && JOGO.qualModo() === 'andar') { avisou = true; UI.aviso('Versão nova pronta', 'Ela entra na próxima vez que você abrir o jogo.', 'luz'); } }
const achou = w => { espera = w; if (!achou.liga) achou.liga = setInterval(mostra, 1000); mostra(); };
navigator.serviceWorker.register(raiz + 'sw.js', { scope: raiz, updateViaCache: 'none' }).then(r => {
  if (r.waiting && navigator.serviceWorker.controller) achou(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) achou(w); }); });
  let ult = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ult > 36e5) { ult = Date.now(); r.update().catch(() => {}); } });
}).catch(() => {});
})();

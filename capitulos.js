/* Faísca: só na versão do site. Passagem entre os capítulos. Cada um tem o seu progresso; o Capítulo 2 só lê o do Capítulo 1. */
(function liga() {
'use strict';
if (!window.JOGO || document.getElementById('play').disabled) return setTimeout(liga, 100); // o jogo ainda está abrindo
const $ = i => document.getElementById(i), dois = document.documentElement.dataset.cap === '2';
const bt = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.onclick = f; return b; }, vai = u => { JOGO.som('toque'); location.href = u; };
const b = bt(dois ? 'Capítulo 1' : 'Capítulo 2: Já vou', () => dois ? vai('../') : JOGO.S.flag === 'fim' ? vai('capitulo2/') : pergunta()); b.id = 'outrocap'; $('novo').after(b);
function pergunta() { // quem ainda não terminou o Capítulo 1 escolhe sabendo
  JOGO.som('toque'); const s = $('sobre'), p = document.createElement('div'), h = document.createElement('h2'), x = document.createElement('p'); p.className = 'pan'; h.textContent = 'Ir para o Capítulo 2?'; x.textContent = 'Ele conta o fim do Capítulo 1 e começa com a equipe no nível 8. O seu progresso no Capítulo 1 fica guardado.';
  p.append(h, x, bt('Voltar', () => { s.hidden = true; JOGO.som('toque'); }, 'pri'), bt('Ir para o Capítulo 2', () => vai('capitulo2/'), 'perigo')); s.textContent = ''; s.append(p); s.hidden = false; }
if (!dois) { const antes = UI.fim; UI.fim = () => { const r = antes(), p = $('sobre').querySelector('.pan'); if (p) p.append(bt('Ir para o Capítulo 2', () => { JOGO.salvar(); vai('capitulo2/'); }, 'perigo')); return r; }; }
})();

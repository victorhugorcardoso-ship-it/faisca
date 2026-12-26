/* Faísca, Capítulo 2: veste a história nova por cima da antiga. O que o roteiro novo não traz (sinal, campo, loja) continua do Capítulo 1. */
(() => {
'use strict';
const A = window.STORY, N = window.STORY_CAP2, mapa = new Set(['chars', 'items', 'moves', 'codex', 'obst', 'formas', 'evoFirst', 'gates', 'regions']);
const flags1 = A.flags.slice(); for (const k in N) A[k] = mapa.has(k) ? Object.assign({}, A[k], N[k]) : k === 'battle' ? Object.assign({}, A.battle, N.battle, { falas: Object.assign({}, A.battle.falas, (N.battle || {}).falas) }) : N[k];
A.flags1 = flags1; A.regions.gruta = 'Gruta do Eco'; A.mudos = Object.assign({}, A.mudos, { lista: [] });
A.campo = Object.assign({}, A.campo, { tamandua: { nome: 'Apagar', dica: 'Tamandurna na frente: ela bebe a luz em volta por uns segundos.' } });
// primeira parte jogável: até a Tamandurna entrar na equipe
A.sidesDepois = A.sides; A.sides = []; A.quests = Object.assign({}, A.quests, { tamandua: { t: 'Passeie e converse. O Varal abre na próxima parte' } });
A.parte = 'tamandua';
})();

/* Faísca: guarda o jogo inteiro no aparelho. Gerado por gera.sh; não edite aqui. */
'use strict';
const VERSAO = '9b628a326e2d', PREFIXO = 'faisca-site-', NOME = PREFIXO + VERSAO; // o endereço é dividido com outros sites: só mexe no que tem este prefixo
const ARQUIVOS = ["./", "balance.js", "battle.js", "casario.js", "cave.js", "creatures.js", "game.js", "grafico.js", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-32.png", "icones/icone-512.png", "icones/icone-recorte-512.png", "intro.js", "manifest.webmanifest", "music.js", "people.js", "registra.js", "save.js", "story.js", "three.LICENSE.txt", "three.min.js", "town.js", "ui.js", "world.js"];
const inteiro = c => new URL(c, self.registration.scope).href;
self.addEventListener('install', e => { e.waitUntil((async () => { const c = await caches.open(NOME); try { await c.addAll(ARQUIVOS.map(a => new Request(inteiro(a), { cache: 'reload' }))); } catch (x) { await caches.delete(NOME); throw x; } })()); }); // tudo ou nada: versão pela metade não entra
self.addEventListener('activate', e => { e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith(PREFIXO) && n !== NOME) await caches.delete(n); await self.clients.claim(); })()); });
self.addEventListener('message', e => { if (e.data && e.data.tipo === 'troca') self.skipWaiting(); });
self.addEventListener('fetch', e => { const q = e.request, u = new URL(q.url), base = new URL(self.registration.scope); if (q.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  e.respondWith((async () => { const c = await caches.open(NOME), pagina = q.mode === 'navigate', r = await c.match(pagina ? inteiro('./') : q, { ignoreSearch: true }); return r || fetch(q); })()); });

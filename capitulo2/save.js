/* Faísca: salvamento. Uma chave só (faisca_c1), sempre protegida: se o navegador negar, o jogo segue sem salvar. */
window.SALVO = (() => {
  const CHAVE = 'faisca_c2';
  const novo = () => ({
    v: 1, flag: null, lv: 8, xp: 0, energia: 60, lead: 'tatu',
    membros: ['tatu', 'coruja', 'lontra'].map(id => ({ id, hp: 9999, bond: 0 })),
    itens: Object.assign({}, window.BALANCE ? BALANCE.kit : { seiva: 2, centelha: 1, orvalho: 1 }),
    luzes: [], baus: [], obst: [], vistas: [], codex: ['tatu', 'coruja', 'lontra', 'ecoante', 'vesper'], conversas: [], evoVistas: [], cenas: [], regioes: [],
    lados: {},                       // missões: 1 aceita, 2 achada, 3 concluída (achada sem pedido = 2 + pediu:false)
    mudos: [],                       // lampiões mudos já acesos com o sinal
    codexPronto: true, embalo: 0, apoio: { ecoante: 0, vesper: 0, ninamba: 0, tracolha: 0 }, escolha: null, escolha2: null /* resposta à Dona Iraci: o Capítulo 3 lê daqui */,
    vila: window.BALANCE && BALANCE.town ? BALANCE.town.novo('inicio') : null, // lascas, compras, mural e cantos (as regras moram em balance.js)
    marcas: [], som: true, veloz: false, grafico: 0 /* 0 automática, 1 leve, 2 média, 3 alta */, q60: true /* 60 quadros; falso são 30 */, tempo: 0, lutas: 0, perfeitos: 0,
    pos: null                        // {r:'fora'|'gruta', x, z, yaw}
  });
  const valido = q => q && q.v === 1 && Array.isArray(q.membros) && q.membros.length && q.lv >= 1;
  // Um salvamento estragado nunca pode impedir o jogo de abrir: cada campo só entra se fizer sentido.
  const num = (x, d, a, b) => typeof x === 'number' && isFinite(x) ? Math.max(a, Math.min(b, x)) : d, obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  function juntar(q) {
    const n = novo(), B = window.BALANCE, F = window.STORY ? STORY.flags : [];
    for (const k in n) {
      const d = n[k], x = q[k]; if (x === undefined || k === 'v') continue;
      if (Array.isArray(d)) { if (k !== 'membros' && Array.isArray(x)) n[k] = [...new Set(x.filter(i => typeof i === 'string'))]; }
      else if (typeof d === 'boolean') n[k] = !!x; else if (typeof d === 'number') n[k] = num(x, d, 0, 1e9);
    }
    if (q.q60 === undefined && q.eco === true) n.q60 = false; n.lv = Math.round(num(q.lv, 1, 1, 60)); n.xp = Math.round(n.xp); n.energia = Math.min(100, n.energia); n.flag = F.includes(q.flag) ? q.flag : null;
    const i = obj(q.itens); for (const k in n.itens) n.itens[k] = Math.round(num(i[k], k in i ? 0 : n.itens[k], 0, 9));
    const a = obj(q.apoio); for (const k in n.apoio) n.apoio[k] = num(a[k], 0, 0, 99);
    const l = obj(q.lados); for (const k in l) if (l[k] && typeof l[k] === 'object') n.lados[k] = l[k];
    const m = []; for (const x of q.membros) if (x && (!B || B.partners[x.id]) && !m.some(y => y.id === x.id)) m.push({ id: x.id, hp: Math.round(num(x.hp, 1, 0, 9999)), bond: num(x.bond, 0, 0, 9999) });
    const falta = (id, f) => { if (!m.some(y => y.id === id) && (!f || F.indexOf(n.flag) >= F.indexOf(f))) m.push({ id, hp: 1, bond: 0 }); }; falta('tatu'); falta('coruja', 'coruja'); falta('lontra', 'lontra'); falta('tamandua', 'tamandua');
    n.membros = m; n.lead = m.some(y => y.id === q.lead) ? q.lead : 'tatu'; n.escolha = [0, 1, 2].includes(q.escolha) ? q.escolha : null; n.escolha2 = [0, 1, 2].includes(q.escolha2) ? q.escolha2 : null;
    if (B && B.town) n.vila = B.town.ler(q.vila, n.flag); // sem vila (salvamento antigo): lascas pelo caminho já andado
    const p = obj(q.pos); n.pos = [p.x, p.z].every(v => typeof v === 'number' && isFinite(v)) ? { r: p.r === 'gruta' ? 'gruta' : 'fora', x: p.x, z: p.z, yaw: num(p.yaw, 0, -1e6, 1e6) } : null;
    return n;
  }
  // quem terminou o Capítulo 1 neste aparelho traz a escolha, o laço, a bolsa e as compras
  function herda(n) { let q = null; try { q = JSON.parse(localStorage.getItem('faisca_c1')); } catch (e) {} if (!valido(q) || q.flag !== 'fim') return n; if ([0, 1, 2].includes(q.escolha)) n.escolha = q.escolha; n.lv = Math.round(num(q.lv, 8, 8, 20)); for (const m of n.membros) { const x = q.membros.find(y => y && y.id === m.id); if (x) m.bond = num(x.bond, 0, 0, 9999); } const i = obj(q.itens); for (const k in n.itens) n.itens[k] = Math.max(n.itens[k], Math.round(num(i[k], 0, 0, 9))); const v = obj(q.vila); if (Array.isArray(v.oficina)) n.vila.oficina = v.oficina.filter(x => typeof x === 'string'); n.vila.lascas = Math.round(num(v.lascas, 0, 0, 99999)); return n; }
  let S = novo(), tem = false;
  function carregar() {
    let q = null;
    try { q = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {}
    if (!valido(q)) { try { q = self.claude?.hot?.data; } catch (e) { q = null; } }
    if (valido(q)) { S = juntar(q); tem = !!S.flag; } if (!tem) herda(S);
    try { if (self.claude?.hot?.snapshot) self.claude.hot.snapshot(() => S); } catch (e) {}
    return S;
  }
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(S)); return true; } catch (e) { return false; } };
  // Recomeçar mantém o mesmo objeto, para quem já guardou a referência.
  function apagar() { const n = novo(); n.som = S.som; n.veloz = S.veloz; n.grafico = S.grafico; n.q60 = S.q60; for (const k in S) delete S[k]; Object.assign(S, herda(n)); tem = false; try { localStorage.removeItem(CHAVE); } catch (e) {} }
  return { carregar, guardar, apagar, get S() { return S; }, get tem() { return tem; } };
})();

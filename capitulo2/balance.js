/* Faísca, Capítulo 1: regras e números de batalha.
   Script clássico, sem DOM. Tudo aqui é função pura: nada guarda estado nem sorteia por fora.
   Integração em três chamadas:
     let b = BALANCE.battle.start({level, energy, members:[{id,hp,bond}], lead:'tatu', bonus, foe:'gotejo', foeLevel:4, radiant, items, support, seed});
     BALANCE.battle.options(b)            -> botões, com ok/why
     ({state:b, events} = BALANCE.battle.play(b, {type, slot, id, ring}));   -> anime os events na ordem
     const f = BALANCE.battle.finish(b);  -> {members (vida, laço, bondUp), energy, items, sparks}
   b.over: 0 segue, 1 venceu, -1 perdeu, 2 fugiu. b.mustSwap: abrir só a escolha de quem entra (não gasta rodada).
   ring: 0, 1 ou 2, vindo de ring.quality(distância, {speed, window: window * (1 + bonus.ring)}). Peça o anel ANTES de chamar play.
   Vitória: winXp -> addXp -> addItems(drops, rewards) -> recover(members, nível, ups, bonus); embalo + 1.
   Derrota: itens gastos na luta voltam, equipe cheia, embalo 0; no chefe, support + 1 e botão "tentar de novo".
   Antes do chefe: recover(members, nível, 1, bonus). Novo parceiro: nível da equipe sobe para joinLevel, se estiver abaixo.
   bonus = teamBonus({fireflies, missions, codex}). Passe sempre o mesmo bonus em maxHp, recover e start.
   O simulador em tests_balance/ usa este mesmo motor, então o que foi medido é o que roda no jogo. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const line = (base, up) => nv => Math.round(base + up * (nv - 1));

  // ---------- tipos: mare > sol > raio > mare
  const BEATS = { mare: 'sol', sol: 'raio', raio: 'mare' };
  const typeMult = (a, d) => BEATS[a] === d ? 1.4 : BEATS[d] === a ? 0.75 : 1;

  // ---------- anel. qualidade: 0 fora do tempo, 1 bom, 2 perfeito
  // speed 1 = 1,15 s de fechamento. window multiplica as folgas good/perfect (distância entre os anéis).
  const ring = {
    mult: [0.85, 1.1, 1.3], seconds: 1.15, good: 0.17, perfect: 0.075,
    duration: r => 1.15 / r.speed,
    quality: (dist, r) => dist < 0.075 * r.window ? 2 : dist < 0.17 * r.window ? 1 : 0
  };

  // ---------- dano: a defesa é uma casca que desconta um valor fixo do golpe, nunca mais de 60% dele.
  // Golpe fraco sofre com casca grossa; golpe forte quase não sente. ring omitido = inimigo (sem anel).
  const SHELL = 0.6;
  function damage({ atk, def, power = 1, mult = 1, ring: q, rand = 0.5 }) {
    const raw = atk * power, through = Math.max(raw * 0.4, raw - def * SHELL);
    const quality = q == null ? 1 : ring.mult[q];
    return Math.max(1, Math.round(through * mult * quality * (0.94 + 0.12 * rand)));
  }

  // ---------- parceiros
  // power: dano/dreno/atordoar = vezes o ataque; cura = fração da vida; escudo = fração do golpe que some.
  const mv = (kind, power, cost, speed, window, type, extra) =>
    Object.assign({ kind, power, cost, ring: { speed, window }, type }, extra);
  const stage = (hp, atk, def, spd, moves) =>
    ({ hp: line(...hp), atk: line(...atk), def: line(...def), spd, moves });

  const partners = {
    tatu: { type: 'sol', joinLevel: 1, stages: [
      stage([84, 9], [18, 2.1], [11, 1.2], 8, [
        mv('dano', 1.75, 24, 0.95, 1, 'sol'), mv('escudo', 0.4, 16, 0.9, 1.1, 'sol', { hits: 1, turns: 2 })]),
      stage([100, 11], [24, 2.8], [14, 1.5], 9, [
        mv('dano', 2, 26, 1, 1, 'sol'), mv('dreno', 1.3, 24, 1, 1, 'sol', { drain: 0.5 })]),
      stage([120, 13], [31, 3.6], [19, 2], 10, [
        mv('dano', 2.4, 30, 1.1, 0.95, 'sol'), mv('dreno', 1.6, 28, 1.05, 1, 'sol', { drain: 0.5 })])
    ], evo: [{ level: 3, cost: 45, turns: 3 }, { level: 8, cost: 70, turns: 3 }] },

    lontra: { type: 'mare', joinLevel: 5, stages: [
      stage([72, 8], [14, 1.6], [8, 1], 11, [
        mv('cura', 0.38, 24, 0.9, 1.15, 'mare', { bench: 0.6 }), mv('escudo', 0.6, 20, 0.95, 1.1, 'mare', { hits: 2, turns: 3 })]),
      stage([86, 10], [19, 2.2], [11, 1.3], 12, [
        mv('dreno', 1.45, 26, 1, 1.05, 'mare', { drain: 0.4 }), mv('escudo', 0.7, 22, 1, 1.05, 'mare', { hits: 2, turns: 3 })]),
      stage([102, 12], [25, 2.9], [14, 1.6], 13, [
        mv('cura', 0.5, 32, 1, 1.05, 'mare', { bench: 0.6 }), mv('dreno', 1.9, 28, 1.05, 1, 'mare', { drain: 0.6 })])
    ], evo: [{ level: 5, cost: 45, turns: 3 }, { level: 8, cost: 70, turns: 3 }] },

    tamandua: { type: 'breu', joinLevel: 8, stages: [ // neutra: 1x contra todos
      stage([78, 8.6], [15, 1.8], [8, 1.1], 11, [
        mv('dreno', 1.35, 26, 1, 1.1, 'breu', { drain: 0.45 }), mv('escudo', 0.62, 20, 0.95, 1.1, 'breu', { hits: 2, turns: 3 })]),
      stage([92, 10.6], [21, 2.4], [11, 1.4], 12, [
        mv('dreno', 1.6, 27, 1, 1.05, 'breu', { drain: 0.5 }), mv('atordoar', 1, 26, 1.1, 1, 'breu')]),
      stage([108, 12.6], [27, 3.1], [14, 1.7], 13, [
        mv('dreno', 2, 29, 1.05, 1, 'breu', { drain: 0.6 }), mv('escudo', 0.8, 26, 1, 1, 'breu', { hits: 3, turns: 3 })])
    ], evo: [{ level: 9, cost: 45, turns: 3 }, { level: 12, cost: 70, turns: 3 }] },

    coruja: { type: 'raio', joinLevel: 2, stages: [
      stage([60, 6.5], [17, 2], [5, 0.7], 16, [
        mv('dano', 1.55, 22, 1.15, 1, 'raio'), mv('atordoar', 0.7, 24, 1.1, 1, 'raio')]),
      stage([72, 8], [22, 2.7], [7, 0.9], 18, [
        mv('dano', 1.7, 24, 1.25, 0.95, 'raio'), mv('atordoar', 1.05, 26, 1.15, 1, 'raio')]),
      stage([86, 9.5], [30, 3.5], [9, 1.1], 20, [
        mv('dano', 2.3, 28, 1.3, 0.95, 'raio'), mv('atordoar', 1.4, 30, 1.2, 1, 'raio')])
    ], evo: [{ level: 3, cost: 45, turns: 3 }, { level: 8, cost: 70, turns: 3 }] }
  };

  const basic = { kind: 'dano', power: 1, cost: 0, energyGain: 10, ring: { speed: 1, window: 1.1 } };
  // Energia é uma só para a equipe toda. start = mínimo garantido ao abrir uma luta comum; boss = valor fixo no chefe.
  const energy = { max: 100, perTurn: 7, start: 45, boss: 40 };
  // Trocar gasta a vez, mas rende energyGain de energia.
  // guard: quem entra pela troca recebe esta fração a menos no golpe daquela rodada.
  const swap = { cost: 0, usesTurn: true, guard: 0.55, energyGain: 10, freeAfterFall: true };
  // Atordoado perde a ação (e o golpe em preparo). Depois resiste por algumas rodadas.
  const stun = { immune: 3, bossImmune: 5 };
  // Responder bem ao golpe avisado deixa o inimigo exposto: o próximo golpe nosso é multiplicado.
  // Ritmo: a mesma técnica do mesmo parceiro duas vezes seguidas fica previsível. O ataque simples não sofre isso.
  const rhythm = { sameTechnique: 0.65 };
  const exposed = { atordoar: 1.8, escudo: 1.9, troca: 1.5, evoluir: 1.7, surpresa: 1.4 };   // surpresa: Tatuzol acertou o bicho antes, no mapa
  // A luz da evolução também segura o golpe daquela rodada: guardar energia para evoluir no aviso é a jogada de ouro.
  const evolution = { guard: 0.6 };
  const bag = { perBattle: 2 };   // itens por luta

  // ---------- inimigos
  // ai(estado): {turno, fase, carregando, desdeAviso, hpFrac, rand}. aviso:true = gasta a vez se preparando;
  // na vez seguinte (carregando) solta moves[1].
  const plan = (gap, chance) => e => e.carregando ? { move: 1, aviso: false }
    : e.desdeAviso >= gap[e.fase || 0] && e.rand < chance ? { move: 1, aviso: true } : { move: 0, aviso: false };
  const foe = (type, hp, atk, def, spd, xp, moves, ai, extra) =>
    Object.assign({ type, hp: line(...hp), atk: line(...atk), def: line(...def), spd, xp, moves, ai }, extra);

  // Ecoante tem ritmo fixo, para aprender a responder; Vésper varia, para cobrar atenção.
  const enemies = {
    mariflux: foe('raio', [62, 16], [18, 3], [5, 0.8], 13, 34,
      [{ kind: 'dano', power: 1, type: 'raio' }, { kind: 'dreno', power: 1.5, type: 'raio', drain: 0.5 }], plan([2], 0.7)),
    gotejo: foe('mare', [56, 9], [18, 2.9], [6, 0.8], 9, 36,
      [{ kind: 'dano', power: 1, type: 'mare' }, { kind: 'cura', power: 0.25, type: 'mare' }],
      e => e.carregando ? { move: 1, aviso: false }
        : e.hpFrac < 0.6 && e.desdeAviso >= 3 ? { move: 1, aviso: true } : { move: 0, aviso: false }),
    brasouro: foe('sol', [50, 8], [17, 2.8], [10, 1.1], 7, 38,
      [{ kind: 'dano', power: 1, type: 'sol' }, { kind: 'dano', power: 2.1, type: 'sol' }], plan([1], 0.75)),
    // Beira-Funda: bichos sem dormir. O grilo é rápido e frágil; a panela é lenta e dura.
    grilampo: foe('raio', [58, 13], [18, 2.8], [5, 0.8], 15, 44,
      [{ kind: 'dano', power: 1, type: 'raio' }, { kind: 'dano', power: 1.9, type: 'raio' }], plan([2], 0.75)),
    panelejo: foe('sol', [56, 10], [17, 2.8], [10, 1.2], 6, 46,
      [{ kind: 'dano', power: 1, type: 'sol' }, { kind: 'dano', power: 2.2, type: 'sol' }], plan([1], 0.7)),
    // Remanso e Boca da Subida: a lesma é mole e demorada; o Tracolha é um muro que pede desculpa.
    lesmalume: foe('mare', [66, 13], [17, 2.8], [6, 0.9], 4, 48,
      [{ kind: 'dano', power: 1, type: 'mare' }, { kind: 'dano', power: 2.1, type: 'mare' }], plan([2], 0.75)),
    tracolha: foe('mare', [160, 25], [27, 3.8], [11, 1], 3, 200,
      [{ kind: 'dano', power: 1, type: 'mare' }, { kind: 'dano', power: 2.8, type: 'mare' }], plan([2, 1], 0.9), { boss: true }),
    ninamba: foe('raio', [165, 28], [27, 4], [9, 1], 10, 170,
      [{ kind: 'dano', power: 1, type: 'raio' }, { kind: 'dreno', power: 2.7, type: 'raio', drain: 0.6 }], plan([2, 1], 0.85), { boss: true }),
    ecoante: foe('mare', [128, 20], [27, 3.7], [8, 1], 6, 130,
      [{ kind: 'dano', power: 1, type: 'mare' }, { kind: 'dreno', power: 3.2, type: 'mare', drain: 0.6 }], plan([2, 1], 1), { boss: true }),
    vesper: foe('sol', [116, 23], [24, 3.6], [9, 1], 14, 130,
      [{ kind: 'dano', power: 1, type: 'sol' }, { kind: 'dreno', power: 3.2, type: 'sol', drain: 0.6 }], plan([1, 1], 0.7), { boss: true })
  };

  // phases: from = fração de vida em que a fase começa; atk = multiplicador do ataque; trait = regra especial.
  const bosses = {
    ecoante: { level: 5, phases: [{ from: 1, atk: 1, trait: 'eco' }, { from: 0.5, atk: 1.2, trait: 'eco' }] },
    vesper: { level: 7, phases: [{ from: 1, atk: 1, trait: null }, { from: 0.5, atk: 1.15, trait: 'brasas' }] },
    ninamba: { level: 9, phases: [{ from: 1, atk: 1, trait: 'sono' }, { from: 0.5, atk: 1.1, trait: 'sono' }] },
    tracolha: { level: 10, phases: [{ from: 1, atk: 1, trait: 'casco' }, { from: 0.5, atk: 1.1, trait: 'casco' }] }
  };
  // Fôlego: vida a mais conforme quantos níveis o chefe está acima do nível de base (0, 1, 2, 3, 4).
  // Só pesa para quem explorou muito, e mantém a luta tensa mesmo com a oficina quase completa.
  const bossBreath = { ecoante: [0, 0, 0.12, 0.15, 0.18], vesper: [0, 0, 0.23, 0.28, 0.31], ninamba: [0, 0, 0.06, 0.1, 0.12], tracolha: [0, 0, 0.06, 0.1, 0.12] };
  const traits = {
    sono: { max: 5, atk: 0.09 },          // técnica atrás de técnica acorda um filhote: cada um acordado dá 9% de ataque à mãe; ataque simples ou escudo põe um para dormir
    casco: { aberto: [2, 1], fechado: [2, 1], corta: 0.4, devolve: 0.35 }, // por fase: rodadas de casco aberto e fechado. Fechado, sofre 40% e devolve 35% do que sofreu (nunca derruba); atordoar abre na hora
    eco: { sameAction: 0.6 },             // ele ouve e decora: repetir qualquer golpe em seguida, até o simples, causa 40% menos
    brasas: { after: 3, hpFrac: 0.1 }     // a partir da 3ª rodada seguida em campo perde 10% da vida; trocar apaga
  };
  // Ajuda após derrota em chefe, somada por tentativa (support = nº de derrotas para aquele chefe).
  const support = { max: 3, deal: 0.16, take: 0.16 };

  const regions = {
    floresta: { level: [1, 3], ids: ['mariflux', 'brasouro'], respawn: 45 },
    gruta: { level: [3, 5], ids: ['gotejo', 'gotejo', 'mariflux'], respawn: 60 },
    corrompida: { level: [5, 7], ids: ['brasouro', 'mariflux', 'gotejo'], respawn: 60 },
    varal: { level: [8, 10], ids: ['grilampo', 'panelejo', 'grilampo'], respawn: 60 },
    remanso: { level: [9, 11], ids: ['lesmalume', 'lesmalume', 'grilampo', 'panelejo'], respawn: 60 }
  };
  const items = {
    // extra = quanto cabe a mais depois do bolso novo (4 achados)
    seiva: { effect: 'vida', value: 0.45, drop: 0.32, max: 5, extra: 2 },
    centelha: { effect: 'energia', value: 40, drop: 0.18, max: 3, extra: 1 },
    orvalho: { effect: 'reanima', value: 0.45, drop: 0.12, max: 2, extra: 1 }
  };
  const kit = { seiva: 2, centelha: 1, orvalho: 1 };

  // ---------- progresso (nível único da equipe)
  const xpFor = nv => nv <= 1 ? 30 : 32 + 11 * nv;     // XP para ir de nv a nv+1
  const xpGain = (id, foeLevel, level) => Math.round(enemies[id].xp * clamp(1 + 0.35 * (foeLevel - level), 0.2, 2));
  function addXp(level, xp, gain) {
    let ups = 0; xp += gain;
    while (xp >= xpFor(level)) { xp -= xpFor(level); level++; ups++; }
    return { level, xp, ups };
  }
  // O chefe acompanha quase toda a diferença de nível: quem explorou chega mais forte pelos reforços, mas ainda sua a camisa; quem foi direto não bate num muro.
  const bossLevel = (id, level) => clamp(bosses[id].level + Math.round((level - bosses[id].level) * 0.85), bosses[id].level - 1, bosses[id].level + 4);
  // Nível de quem aparece no mapa: acompanha a equipe dentro da faixa da região.
  const spawnLevel = (region, level, rand) => clamp(level - (rand < 0.35 ? 1 : 0), ...regions[region].level);
  // ---------- laço: cresce com o uso de cada parceiro, dentro e fora da luta. Pontos ficam em member.bond.
  // steps = pontos para os laços 1 a 5. bonus é por nível de laço e reforça o que cada um já faz bem.
  const affinity = {
    steps: [6, 15, 28, 45, 66],
    gain: { action: 1, maxPerBattle: 6, mapSkill: 3 },   // mapSkill: abrir algo no mapa com a habilidade dele
    bonus: { tatu: { hp: 0.025, def: 0.04 }, lontra: { hp: 0.015, care: 0.035 }, coruja: { atk: 0.02, hp: 0.01 }, tamandua: { hp: 0.02, def: 0.025 } }
  };
  const bondLevel = points => affinity.steps.filter(n => (points || 0) >= n).length;

  // ---------- recompensas de exploração
  // needs = habilidade de mapa que abre o baú; hidden = fora da trilha. Um baú pode trazer mais de um tipo de item.
  const chest = (id, region, bag, extra) => Object.assign({ id, region, items: bag }, extra);
  const rewards = {
    chests: [
      chest('vila1', 'vila', { seiva: 1 }),
      chest('vila2', 'vila', { centelha: 1, orvalho: 1 }, { needs: 'lontra', hidden: true }),
      chest('floresta1', 'floresta', { seiva: 1 }),
      chest('floresta2', 'floresta', { centelha: 1 }, { needs: 'tatu' }),
      chest('floresta3', 'floresta', { seiva: 1, orvalho: 1 }, { needs: 'coruja', hidden: true }),
      chest('gruta1', 'gruta', { seiva: 1 }),
      chest('gruta2', 'gruta', { centelha: 1 }, { needs: 'coruja' }),
      chest('gruta3', 'gruta', { seiva: 2 }, { needs: 'lontra', hidden: true }),
      chest('corrompida1', 'corrompida', { seiva: 1 }),
      chest('corrompida2', 'corrompida', { centelha: 1, seiva: 1 }, { needs: 'tatu' }),
      chest('corrompida3', 'corrompida', { orvalho: 1 }, { hidden: true }),
      chest('torre1', 'torre', { seiva: 1, centelha: 1 }, { hidden: true })
    ],
    chestXp: 4,        // todo baú também rende um pouco de XP: explorar sempre conta
    fireflyXp: 2,
    // Marcos dos 12 vaga-luzes. Valem para sempre, em todas as lutas.
    // A 12ª só aparece depois de Vésper (story.js), então o que muda a luta vem até a 9ª.
    fireflies: [
      { at: 3, items: { seiva: 1 }, bonus: { energy: 10 }, t: 'Toda luta começa com mais 10 de energia.' },
      { at: 6, items: { centelha: 1 }, bonus: { bag: 1 }, t: 'Dá para usar mais 1 item por luta.' },
      { at: 9, items: { seiva: 1 }, bonus: { evoTurns: 1 }, t: 'A evolução dura mais 1 rodada.' },
      { at: 12, items: { orvalho: 1, seiva: 2 }, bonus: { hp: 0.06 }, t: 'A equipe toda ganha 6% de vida.' }
    ],
    leftoverXp: 3,     // cada item que não coube na bolsa vira experiência
    // Achados: um presente dentro de cada baú, mais a lanterna atrás da pedra rachada da gruta (13 ao todo).
    finds: [
      { at: 4, bonus: { pocket: 1 }, t: 'A bolsa ganhou um bolso novo: cabe mais de cada item.' },
      { at: 8, bonus: { atk: 0.03 }, t: 'A equipe toda bate 3% mais forte.' },
      { at: 13, bonus: { hp: 0.05 }, t: 'A equipe toda ganha 5% de vida.' }
    ],
    twin: { bonus: { energy: 15 }, t: 'Duas lanternas: toda luta começa com mais 15 de energia.' },
    // Lampiões mudos: acendem quando a pessoa faz o sinal com o dedo e viram pontos de descanso.
    lamps: { xp: 10, bond: 2, all: 6, bonus: { hp: 0.04 }, t: 'A equipe toda ganha 4% de vida.' },
    // Mesmos ids de STORY.sides.
    missions: {
      laje: { items: { seiva: 3 }, xp: 15, bonus: { hp: 0.04 }, t: 'A equipe toda ganha 4% de vida.' },
      poste: { items: { centelha: 2 }, xp: 20, bonus: { ring: 0.15 }, t: 'O tempo do anel fica 15% mais folgado.' },
      prumo: { items: { orvalho: 1 }, xp: 25, bonus: { atk: 0.04 }, t: 'A equipe toda bate 4% mais forte.' },
      travesseiro: { items: { seiva: 3 }, xp: 40, bonus: { hp: 0.03 }, t: 'A equipe toda ganha 3% de vida.' },
      sino: { items: { orvalho: 1 }, xp: 45, bonus: { energy: 5 }, t: 'Toda luta começa com 5 de energia a mais.' },
      cachorro: { items: { centelha: 2 }, xp: 50, bonus: { atk: 0.03 }, t: 'A equipe toda bate 3% mais forte.' }
    },
    // Códice: completa antes de Vésper; a página dela é o fecho da coleção.
    codex: { needs: ['tatu', 'coruja', 'lontra', 'mariflux', 'gotejo', 'brasouro', 'ecoante'], xp: 25,
      bonus: { exposed: 0.2 }, t: 'Inimigo exposto recebe ainda mais dano.' }
  };
  // Soma tudo que a exploração já rendeu. missions = ids concluídos, ex.: ['laje','poste'].
  // town = {oficina:[ids], pao:id|null, nivel:0..5}: compras e aconchego (ver BALANCE.town). Sem town, tudo fica como antes.
  function teamBonus({ fireflies = 0, missions = [], codex = false, finds = 0, twin = false, lamps = 0, town: vila = null } = {}) {
    const sum = { hp: 0, atk: 0, energy: 0, bag: 0, evoTurns: 0, ring: 0, exposed: 0, pocket: 0 };
    const add = b => { for (const k in b) sum[k] += b[k]; };
    rewards.fireflies.forEach(m => fireflies >= m.at && add(m.bonus));
    missions.forEach(id => add(rewards.missions[id].bonus));
    if (codex) add(rewards.codex.bonus);
    rewards.finds.forEach(m => finds >= m.at && add(m.bonus));
    if (twin) add(rewards.twin.bonus);
    if (lamps >= rewards.lamps.all) add(rewards.lamps.bonus);
    if (vila) { // chaves que já existem somam; as novas (jeito de lutar) vão em sum.vila e o motor lê de lá
      sum.vila = {};
      for (const x of townEffects(vila)) if (x.effect in sum) sum[x.effect] += x.value; else sum.vila[x.effect] = x.value;
    }
    return sum;
  }
  // Reforços finais de um parceiro: laço dele mais os bônus da equipe.
  function boosts(id, bond, bonus = {}) {
    const lv = bondLevel(bond), own = affinity.bonus[id], f = k => 1 + (own[k] || 0) * lv + (bonus[k] || 0);
    return { hp: f('hp'), atk: f('atk'), def: f('def'), care: f('care') };
  }
  const maxHp = (id, level, st = 0, bond = 0, bonus = {}) => Math.round(partners[id].stages[st].hp(level) * boosts(id, bond, bonus).hp);
  const itemMax = (id, pocket) => items[id].max + (pocket ? items[id].extra : 0);
  const addItems = (held, got, pocket = 0) => { // respeita o limite de cada item; leftover = o que não coube
    const out = Object.assign({}, held), leftover = {};
    for (const id in got) { const n = (out[id] || 0) + got[id]; out[id] = Math.min(itemMax(id, pocket), n); if (n > out[id]) leftover[id] = n - out[id]; }
    return { items: out, leftover };
  };

  // ---------- "só mais uma luta"
  // Embalo: vitórias seguidas sem descansar na fonte nem perder rendem mais XP. Arriscar ou descansar é escolha do jogador.
  const streak = { perWin: 0.08, max: 5, mult: n => 1 + 0.08 * Math.min(5, n) };
  // Radiante: inimigo raro que juntou luz demais, brilha de longe no mapa. Mais vida, mais XP e item garantido.
  const radiant = { chance: 0.1, hp: 1.35, atk: 1.08, xp: 2, item: 'centelha' };
  // Brilhos: 1 por vencer sem queda, 1 por não levar golpe avisado em cheio, 1 por acertar perfeito em 1/3 dos anéis.
  const sparks = { xp: 0.08, perfectShare: 1 / 3 };
  const winXp = ({ id, foeLevel, level, sparks: n = 0, streak: run = 0, radiant: big = false }) =>
    Math.round(xpGain(id, foeLevel, level) * (1 + sparks.xp * n) * streak.mult(run) * (big ? radiant.xp : 1));

  // Depois de vencer: cada um recupera parte da vida; quem caiu volta com esse mesmo tanto. Subiu de nível: vida cheia.
  const afterWin = { hpFrac: 0.35, levelUpFull: true };
  const recover = (members, level, ups, bonus) => members.map(m => {
    const top = maxHp(m.id, level, 0, m.bond, bonus);
    return Object.assign({}, m, { hp: ups && afterWin.levelUpFull ? top : Math.min(top, Math.round(m.hp + top * afterWin.hpFrac)) });
  });
  // Sorteia itens de vitória. rands: 3 números de 0 a 1.
  const drops = rands => Object.keys(items).filter((id, i) => rands[i] < items[id].drop);

  // ---------- motor de batalha
  const copy = o => JSON.parse(JSON.stringify(o));
  function roll(s) { // sorteio determinístico guardado no próprio estado
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  const active = s => s.team[s.active];
  const stageOf = m => partners[m.id].stages[m.stage];
  const top = (s, m) => Math.round(stageOf(m).hp(s.level) * m.boost.hp);
  const moveOf = (m, slot) => slot === 'basico' ? Object.assign({ type: partners[m.id].type }, basic) : stageOf(m).moves[slot];
  const phaseOf = s => s.foe.boss ? bosses[s.foe.id].phases[s.foe.phase] : { atk: 1, trait: null };

  function start({ level, energy: en = energy.max, members, bonus = {}, lead, foe: id, foeLevel, radiant: big = false, items: held = {}, support: help = 0, seed = 1, surprise = false }) {
    const e = enemies[id], lv = foeLevel || (bosses[id] ? bossLevel(id, level) : level);
    const max = Math.round(e.hp(lv) * (big ? radiant.hp : 1) * (e.boss ? 1 + bossBreath[id][clamp(lv - bosses[id].level, 0, 4)] : 1));
    const team = members.map(m => ({ id: m.id, hp: m.hp, bond: m.bond || 0, boost: boosts(m.id, m.bond, bonus), acts: 0, stage: 0, evoLeft: 0, evolved: false, field: 0 }));
    const first = team.findIndex(m => m.id === lead && m.hp > 0);   // quem anda na frente no mapa abre a luta
    return {
      level, seed: seed | 0, turn: 1, over: 0, mustSwap: false,
      energy: Math.min(energy.max, (bonus.energy || 0) + (e.boss ? energy.boss : Math.max(energy.start, en))),
      bag: bag.perBattle + (bonus.bag || 0), evoTurns: bonus.evoTurns || 0, exposedBonus: bonus.exposed || 0, ringBonus: 1 + (bonus.ring || 0),
      tally: { rings: 0, perfect: 0, fell: 0, full: 0 },
      team, active: first >= 0 ? first : Math.max(0, team.findIndex(m => m.hp > 0)), items: Object.assign({}, held), help: Math.min(support.max, help),
      shield: null, guard: 0, guardBy: '', last: null, used: 0,
      fx: Object.assign({}, bonus.vila), livre: (bonus.vila || {}).trocaLivre || 0, bis: null,   // efeitos da oficina e do pão
      foe: { id, level: lv, hp: max, max, radiant: big, boss: !!e.boss, phase: 0, acesos: 0, agito: false, casco: false, giro: 0, charging: false, since: e.boss ? 1 : 0, stunned: false, immune: 0, exposed: surprise ? exposed.surpresa : 0 }
    };
  }

  // Lanterna 3: a primeira troca por vontade não gasta a vez, se o inimigo não estiver preparando golpe.
  const freeSwap = s => s.livre > 0 && !s.mustSwap && !s.foe.charging;
  // Lista de ações com ok e, quando não pode, o motivo pronto para mostrar.
  function options(s) {
    const m = active(s), out = [], add = (a, why) => out.push(Object.assign(a, { ok: !why && !s.over, why: why || '' }));
    const fallen = s.mustSwap ? 'Escolha quem entra.' : '';
    add({ type: 'golpe', slot: 'basico', cost: 0 }, fallen);
    stageOf(m).moves.forEach((x, slot) => add({ type: 'golpe', slot, cost: x.cost, kind: x.kind },
      fallen || (s.energy < x.cost ? 'Falta energia: o ataque simples recarrega.' : '')));
    const evo = partners[m.id].evo[m.stage];
    if (evo) add({ type: 'evoluir', cost: evo.cost }, fallen || (s.level < evo.level ? `Libera no nível ${evo.level}.`
      : m.stage === 0 && m.evolved ? 'Já evoluiu nesta luta.'
      : s.energy < evo.cost ? `Evoluir pede ${evo.cost} de energia.` : ''));
    s.team.forEach((x, i) => { if (i !== s.active) add(freeSwap(s) ? { type: 'troca', id: x.id, free: true } : { type: 'troca', id: x.id }, x.hp <= 0 ? 'Está descansando.' : ''); });
    for (const id in items) {
      const base = fallen || (!(s.items[id] > 0) ? 'Acabou.' : s.used >= s.bag ? `Só ${s.bag} itens por luta.` : '');
      if (id === 'orvalho') s.team.forEach(x => { if (x.hp <= 0) add({ type: 'item', item: id, id: x.id }, base); });
      else add({ type: 'item', item: id }, base || (id === 'seiva' ? (m.hp >= top(s, m) ? 'A vida já está cheia.' : '')
        : s.energy >= energy.max ? 'A energia já está cheia.' : ''));
    }
    add({ type: 'fugir' }, fallen || (s.foe.boss ? 'Não dá para fugir daqui.' : ''));
    return out;
  }
  const same = (a, b) => a.type === b.type && (a.type !== 'golpe' || a.slot === b.slot) &&
    (a.type !== 'troca' || a.id === b.id) && (a.type !== 'item' || a.item === b.item && (a.item !== 'orvalho' || a.id === b.id));

  function heal(s, m, amount, ev) {
    const n = Math.min(Math.round(amount), top(s, m) - m.hp);
    if (m.hp > 0 && n > 0) { m.hp += n; ev.push({ t: 'cura', side: 'equipe', id: m.id, amount: n }); }
  }
  function hitFoe(s, m, move, q, key, ev) {
    const f = s.foe, e = enemies[f.id], mult = typeMult(move.type, e.type);
    let extra = 1 + support.deal * s.help;
    const repeat = s.last === key, eco = repeat && phaseOf(s).trait === 'eco';
    const previsivel = eco || repeat && !key.endsWith('basico');
    if (previsivel) extra *= eco ? traits.eco.sameAction : rhythm.sameTechnique;
    const open = f.exposed > 0;
    if (open) { extra *= f.exposed + (f.resto ? 0 : s.exposedBonus); }
    const casca = phaseOf(s).trait === 'casco' && f.casco; if (casca) extra *= traits.casco.corta;
    let conta = 0;
    if (s.fx.contaTres && m.id === 'coruja') { // Corujisco conta os acertos em campo: o terceiro sai mais forte. Repetir o golpe não conta; errar zera.
      conta = m.conta = q ? (m.conta || 0) + !repeat : 0;
      if (conta === 3 && !repeat) { extra *= 1 + s.fx.contaTres; m.conta = 0; }
    }
    if (s.fx.bateMais) extra *= 1 + s.fx.bateMais;
    const n = Math.min(f.hp, damage({ atk: stageOf(m).atk(s.level) * m.boost.atk, def: e.def(f.level), power: move.power, mult: mult * extra, ring: q, rand: roll(s) }));
    f.hp -= n;
    ev.push({ t: 'golpe', side: 'equipe', id: m.id, slot: key.split(':')[1], kind: move.kind, amount: n, mult, ring: q, previsivel, exposto: open, ...(conta && { conta }) });
    if (open) { // Lanterna 2: sobra um clarão para o golpe seguinte
      f.resto = !f.resto && !!s.fx.segundoClarao; f.exposed = f.resto ? 1 + (f.exposed - 1) * s.fx.segundoClarao : 0;
      if (f.resto && f.hp > 0) ev.push({ t: 'exposto', mult: f.exposed, resto: true });
    }
    if (move.drain) heal(s, m, n * move.drain, ev);
    if (casca && f.hp > 0) { // o casco revida sozinho, sem nunca derrubar ninguém
      const v = Math.min(m.hp - 1, Math.round(n * traits.casco.devolve)); if (v > 0) { m.hp -= v; ev.push({ t: 'revide', id: m.id, amount: v }); }
    }
  }

  function playerAct(s, a, ev, free = false) {
    const m = active(s);
    if (a.type === 'troca') {
      s.foe.agito = false; m.field = 0; m.conta = 0; s.active = s.team.findIndex(x => x.id === a.id); active(s).field = 0;
      s.guard = free ? 0 : a.id === 'tatu' && s.fx.entraFirme || swap.guard; s.guardBy = 'troca';
      if (!free) s.energy = Math.min(energy.max, s.energy + swap.energyGain);
      ev.push({ t: 'troca', from: m.id, id: a.id, free }); s.last = null; return;
    }
    if (a.type === 'item') {
      s.foe.agito = false; s.items[a.item]--; s.used++; ev.push({ t: 'item', item: a.item, id: a.id || m.id });
      if (a.item === 'seiva') heal(s, m, top(s, m) * items.seiva.value, ev);
      if (a.item === 'centelha') s.energy = Math.min(energy.max, s.energy + items.centelha.value);
      if (a.item === 'orvalho') { const x = s.team.find(y => y.id === a.id); x.hp = Math.round(top(s, x) * items.orvalho.value); ev.push({ t: 'reanimou', id: x.id, amount: x.hp }); }
      s.last = null; return;
    }
    if (a.type === 'evoluir') {
      const evo = partners[m.id].evo[m.stage], frac = m.hp / top(s, m);
      s.energy -= evo.cost; m.stage++; m.evolved = true; s.guard = evolution.guard; s.guardBy = 'evoluir'; m.evoLeft = evo.turns + s.evoTurns + 1; m.hp = Math.max(1, Math.round(top(s, m) * frac));
      ev.push({ t: 'evolui', id: m.id, stage: m.stage, turns: evo.turns + s.evoTurns }); s.last = null; return;
    }
    const move = moveOf(m, a.slot), q = clamp(a.ring == null ? 1 : a.ring, 0, 2), key = m.id + ':' + a.slot;
    s.tally.rings++; if (q === 2) s.tally.perfect++;
    s.energy = clamp(s.energy - move.cost + (a.slot === 'basico' ? basic.energyGain : 0), 0, energy.max);
    if (q === 2 && s.fx.luzDeVolta) { // Lanterna 1: toque perfeito devolve energia
      const n = Math.min(energy.max - s.energy, s.fx.luzDeVolta); s.energy += n; if (n) ev.push({ t: 'luz', amount: n });
    }
    if (move.kind === 'cura') {
      const n = move.power * ring.mult[q] * m.boost.care;
      ev.push({ t: 'usa', id: m.id, slot: a.slot, kind: 'cura', ring: q });
      s.team.forEach((x, i) => heal(s, x, top(s, x) * n * (i === s.active ? 1 : move.bench), ev));
      if (s.fx.bis && m.id === 'lontra') s.bis = { n: n * s.fx.bis, wait: true };
    } else if (move.kind === 'escudo') {
      s.shield = { cut: clamp(move.power * m.boost.care + [-0.08, 0, 0.08][q], 0, 0.85), hits: move.hits, turns: move.turns };
      ev.push({ t: 'escudo', id: m.id, slot: a.slot, cut: s.shield.cut, hits: move.hits, ring: q });
    } else {
      hitFoe(s, m, move, q, key, ev);
      const f = s.foe;
      if (move.kind === 'atordoar' && f.hp > 0) {
        if (f.immune > 0) ev.push({ t: 'resistiu' });
        else {
          ev.push({ t: 'atordoado', cancelou: f.charging });
          if (f.charging) f.since = 0;
          f.stunned = true; f.resto = false; f.exposed = exposed.atordoar; f.charging = false; if (f.casco) { f.casco = false; f.giro = 0; ev.push({ t: 'casco', fecha: false, susto: true }); } f.immune = f.boss ? stun.bossImmune : stun.immune;
        }
      }
    }
    s.last = key;
    if (phaseOf(s).trait === 'sono' && s.foe.hp > 0) { // Ninambá: dosar as técnicas deixa os filhotes dormirem
      const f = s.foe, calmo = a.slot === 'basico' || move.kind === 'escudo', antes = f.acesos;
      f.acesos = clamp(f.acesos + (calmo ? -1 : f.agito ? 1 : 0), 0, traits.sono.max); f.agito = !calmo;
      if (f.acesos !== antes) ev.push({ t: 'sono', n: f.acesos, subiu: f.acesos > antes });
    }
  }

  function foeAct(s, ev) {
    const f = s.foe, e = enemies[f.id];
    if (f.stunned) { f.stunned = false; ev.push({ t: 'perdeuVez' }); return; }
    const plan = e.ai({ turno: s.turn, fase: f.phase, carregando: f.charging, desdeAviso: f.since, hpFrac: f.hp / f.max, rand: roll(s) });
    if (plan.aviso) { f.charging = true; ev.push({ t: 'aviso', move: plan.move, kind: e.moves[plan.move].kind }); return; }
    const move = e.moves[plan.move], strong = f.charging;
    f.since = strong ? 0 : f.since + 1; f.charging = false;
    if (move.kind === 'cura') {
      const n = Math.min(f.max - f.hp, Math.round(f.max * move.power)); f.hp += n;
      ev.push({ t: 'cura', side: 'inimigo', amount: n }); return;
    }
    const m = active(s), mult = typeMult(move.type, partners[m.id].type);
    let cut = 1 - support.take * s.help;
    if (s.guard) cut *= 1 - s.guard;
    if (s.fx.apanhaMenos) cut *= 1 - s.fx.apanhaMenos;
    let blocked = false;
    if (s.shield) { cut *= 1 - s.shield.cut; blocked = true; if (--s.shield.hits <= 0) s.shield = null; }
    const n = Math.min(m.hp, damage({ atk: e.atk(f.level) * phaseOf(s).atk * (1 + traits.sono.atk * f.acesos) * (f.radiant ? radiant.atk : 1), def: stageOf(m).def(s.level) * m.boost.def, power: move.power, mult: mult * cut, rand: roll(s) }));
    m.hp -= n;
    const drained = move.drain ? Math.min(f.max - f.hp, Math.round(n * move.drain)) : 0;
    f.hp += drained;
    ev.push({ t: 'golpe', side: 'inimigo', drained, id: m.id, move: plan.move, strong, amount: n, mult, blocked, guarded: !!s.guard });
    if (strong && !blocked && !s.guard) s.tally.full++;
    if (strong && m.hp > 0 && (blocked || s.guard)) {
      f.resto = false; f.exposed = blocked ? exposed.escudo : exposed[s.guardBy]; ev.push({ t: 'exposto', mult: f.exposed });
    }
  }

  function checkFoe(s, ev) {
    const f = s.foe;
    if (f.hp <= 0) { f.hp = 0; s.over = 1; ev.push({ t: 'vitoria' }); return; }
    if (!f.boss) return;
    const next = bosses[f.id].phases[f.phase + 1];
    if (next && f.hp / f.max <= next.from) {
      // Virada de fase: larga o que preparava e, na próxima vez dele, já começa a juntar força de novo.
      f.phase++; f.charging = false; f.since = 9; ev.push({ t: 'fase', phase: f.phase, trait: next.trait });
    }
  }
  function checkTeam(s, ev) {
    const m = active(s);
    if (m.hp > 0 || s.over) return;
    m.hp = 0; m.conta = 0; m.stage = 0; m.evoLeft = 0; s.tally.fell++; ev.push({ t: 'caiu', id: m.id });
    if (s.team.every(x => x.hp <= 0)) { s.over = -1; ev.push({ t: 'derrota' }); } else s.mustSwap = true;
  }

  // Uma rodada inteira. Devolve estado novo e a lista de acontecimentos na ordem em que devem ser animados.
  function play(state, action) {
    const pick = options(state).find(o => same(o, action));
    if (!pick || !pick.ok) return { state, events: [{ t: 'invalido', why: pick ? pick.why : 'Ação desconhecida.' }] };
    const s = copy(state), ev = [], f = s.foe;
    if (!s.mustSwap && action.type !== 'fugir') active(s).acts++;
    if (action.type === 'fugir') { s.over = 2; return { state: s, events: [{ t: 'fugiu' }] }; }
    if (s.mustSwap) { playerAct(s, action, ev, true); s.mustSwap = false; return { state: s, events: ev }; }
    if (action.type === 'troca' && freeSwap(s)) { s.livre--; playerAct(s, action, ev, true); return { state: s, events: ev }; }

    const kind = action.type === 'golpe' ? moveOf(active(s), action.slot).kind : 'preparo';
    // Troca, item, evolução, escudo e cura vêm sempre antes. Inimigo que está preparando golpe age por último.
    const first = kind === 'preparo' || kind === 'escudo' || kind === 'cura' || f.charging ||
      stageOf(active(s)).spd >= enemies[f.id].spd;
    if (first) { playerAct(s, action, ev); checkFoe(s, ev); if (!s.over) foeAct(s, ev); checkTeam(s, ev); }
    else { foeAct(s, ev); checkTeam(s, ev); if (!s.over && !s.mustSwap) { playerAct(s, action, ev); checkFoe(s, ev); } }
    if (s.over) return { state: s, events: ev };

    // fim da rodada
    const m = active(s);
    s.guard = 0; m.field++;
    if (s.shield && --s.shield.turns <= 0) { s.shield = null; ev.push({ t: 'escudoAcabou' }); }
    if (f.immune > 0) f.immune--;
    if (phaseOf(s).trait === 'brasas' && !s.mustSwap && m.field >= traits.brasas.after) {
      const n = Math.min(m.hp, Math.round(top(s, m) * traits.brasas.hpFrac));
      m.hp -= n; ev.push({ t: 'brasa', id: m.id, amount: n }); checkTeam(s, ev);
    }
    if (s.bis) { // acessório do Lontrilho: a cura volta, menor, na rodada seguinte, mesmo que ele já tenha saído
      if (s.bis.wait) s.bis.wait = false;
      else { const n = s.bis.n; s.bis = null; ev.push({ t: 'bis', id: 'lontra' }); s.team.forEach((x, i) => heal(s, x, top(s, x) * n * (i === s.active ? 1 : 0.6), ev)); }
    }
    s.team.forEach(x => { // evolução conta as rodadas em campo ou no banco
      if (x.evoLeft && --x.evoLeft <= 0) {
        const frac = x.hp / top(s, x); x.stage = 0; x.hp = x.hp > 0 ? Math.max(1, Math.round(top(s, x) * frac)) : 0;
        ev.push({ t: 'volta', id: x.id });
      }
    });
    if (phaseOf(s).trait === 'casco') { // Tracolha: abre e fecha, sempre avisando antes da vez de quem joga
      const q = traits.casco[f.casco ? 'fechado' : 'aberto'][f.phase]; if (++f.giro >= q) { f.giro = 0; f.casco = !f.casco; ev.push({ t: 'casco', fecha: f.casco }); }
    }
    s.energy = Math.min(energy.max, s.energy + energy.perTurn); s.turn++;
    return { state: s, events: ev };
  }
  // De volta ao mapa: vida na escala do estágio 0, pontos de laço somados (fugir não dá laço) e brilhos ganhos (0 a 3).
  function finish(s) {
    const t = s.tally, won = s.over === 1;
    return {
      members: s.team.map(m => {
        const got = s.over === 2 ? 0 : Math.min(affinity.gain.maxPerBattle, m.acts * affinity.gain.action);
        return { id: m.id, hp: Math.round(m.hp / top(s, m) * partners[m.id].stages[0].hp(s.level) * m.boost.hp), bond: m.bond + got,
          bondUp: bondLevel(m.bond + got) - bondLevel(m.bond) };
      }),
      energy: s.energy, items: s.items,
      sparks: won ? +!t.fell + +!t.full + +(t.rings > 0 && t.perfect / t.rings >= sparks.perfectShare) : 0
    };
  }

  // ================================================================ VILA VIVA
  /* Tudo puro, como o resto. O programador guarda UM objeto novo no salvamento e troca pelo que as funções devolvem:
       S.vila = BALANCE.town.ler(q.vila, flag)   ao carregar: conserta o que estiver estranho; sem vila (salvamento antigo) já vem com lascas pelo progresso
       S.vila = BALANCE.town.novo('inicio')      jogo novo
       S.vila = {lascas, oficina:[], reformas:[], mural:{}, cantos:[], pao, fornada, comprado:{}, ganhas:{}}
     ctx = o que a vila precisa saber do salvamento, montado na hora:
       {flag, lutas:S.lutas, membros:[ids], itens:S.itens, pocket:J.bonus().pocket, missoes:nº concluídas, mudos:S.mudos}
     Em J.bonus passe town: BALANCE.town.paraBonus(S.vila, {flag, missoes, mudos}) a teamBonus (sem pocket, para J.bonus não chamar a si mesmo).
     Os efeitos chegam sozinhos ao motor de batalha.
     Venceu: vitoria(v, luta). Perdeu ou fugiu: nada muda, e o pão continua guardado para a próxima tentativa.
     Eventos novos em play (ignorar também funciona): luz {amount}, bis {id}, exposto com resto:true, golpe com conta 1..3. Troca com free:true em options não gasta a vez. */
  const FLAGS = ['inicio', 'luta1', 'coruja', 'gruta', 'lontra', 'ecoante', 'ponte', 'vesper', 'fim'];
  const at = f => Math.max(0, FLAGS.indexOf(f));

  // ---------- ganhar. Lutar rende bem no começo de cada região e logo rareia: passear paga melhor do que repetir luta.
  const earn = {
    // pagas = vitórias que esta região já pagou. Cada brilho vale 1 lasca; cintilante paga em dobro.
    luta: ({ brilhos = 0, radiante = false, pagas = 0 } = {}) =>
      Math.max(1, Math.round((5 + brilhos) * (radiante ? 2 : 1) * (pagas < 5 ? 1 : pagas < 8 ? 0.5 : 0))),
    chefe: { ecoante: 35, vesper: 60, ninamba: 60, tracolha: 70 },
    bau: { vila1: 6, vila2: 10, floresta1: 6, floresta2: 8, floresta3: 10, gruta1: 6, gruta2: 8, gruta3: 10, toca: 10, corrompida1: 6, corrompida2: 8, corrompida3: 10, torre1: 12 },
    missao: { laje: 18, poste: 20, prumo: 22, travesseiro: 24, sino: 26, cachorro: 28 },
    // Cantos do mapa: cada um rende uma vez só. porRegiao = quantos espalhar.
    canto: { vaso: 3, folhas: 3, pedra: 5, porRegiao: { vila: 5, floresta: 5, gruta: 4, corrompida: 4, torre: 2 } },
    mural: id => muralList[id].reward
  };

  // ---------- padaria
  // stock = quantos por fornada. Fornada nova a cada 3 lutas, junto com o pão do dia.
  const bakery = [{ id: 'seiva', price: 10, stock: 3 }, { id: 'centelha', price: 14, stock: 2 }, { id: 'orvalho', price: 22, stock: 1 }];
  /* Pão do dia: um por fornada, um guardado por vez, vale até vencer a próxima luta.
     Aposta do Seu Nonato: se a equipe cumprir a aposta naquela vitória, ele devolve o preço e mais um pouco. */
  const breads = [
    { id: 'ontem', effect: 'energy', value: 25, price: 12, t: 'A próxima luta começa com mais 25 de energia.',
      aposta: { premio: 20, t: 'Vença com 60 de energia ou mais sobrando.', ok: s => s.energy >= 60 } },
    { id: 'susto', effect: 'bateMais', value: 0.06, price: 12, t: 'A equipe bate 6% mais forte na próxima luta.',
      aposta: { premio: 20, t: 'Vença em até 4 rodadas. Contra chefe, em até 14.', ok: s => s.turn <= (s.foe.boss ? 14 : 4) } },
    { id: 'broa', effect: 'ring', value: 0.25, price: 12, t: 'O tempo do anel fica 25% mais folgado na próxima luta.',
      aposta: { premio: 20, t: 'Acerte 2 toques perfeitos. Contra chefe, 5.', ok: s => s.tally.perfect >= (s.foe.boss ? 5 : 2) } },
    { id: 'tranca', effect: 'apanhaMenos', value: 0.06, price: 12, t: 'A equipe apanha 6% menos na próxima luta.',
      aposta: { premio: 20, t: 'Vença sem ninguém cair e com toda a equipe acima de meia vida.', ok: s => !s.tally.fell && s.team.every(m => m.hp / top(s, m) > 0.5) } },
    { id: 'rosca', effect: 'evoTurns', value: 2, price: 12, t: 'A evolução dura mais 2 rodadas na próxima luta.',
      aposta: { premio: 20, t: 'Vença com um parceiro ainda evoluído.', ok: s => s.team.some(m => m.stage > 0) } }
  ];
  const batch = { fights: 3 };
  const fornada = (lutas = 0) => { const n = Math.floor(lutas / batch.fights); return { n, pao: breads[n % breads.length].id, faltam: batch.fights - lutas % batch.fights }; };

  // ---------- oficina. Cada peça ensina um jeito de lutar; nenhuma aumenta vida, ataque ou defesa.
  const workshop = {
    lan1: { price: 40, effect: 'luzDeVolta', value: 4, needs: {}, t: 'Todo toque perfeito devolve 4 de energia.' },
    lan2: { price: 70, effect: 'segundoClarao', value: 0.3, needs: { oficina: 'lan1' }, t: 'Inimigo exposto continua um pouco exposto por mais um golpe.' },
    lan3: { price: 110, effect: 'trocaLivre', value: 1, needs: { oficina: 'lan2' }, t: 'A primeira troca de cada luta não gasta a vez, se ninguém estiver preparando golpe.' },
    ac_tatu: { price: 75, effect: 'entraFirme', value: 0.7, needs: { membro: 'tatu' }, t: 'Quando Tatuzol entra no lugar de um amigo, segura quase todo o golpe.' },
    ac_coruja: { price: 75, effect: 'contaTres', value: 0.5, needs: { membro: 'coruja' }, t: 'Corujisco conta os acertos sem repetir golpe: o terceiro sai 50% mais forte. Errar ou sair zera a conta.' },
    ac_lontra: { price: 75, effect: 'bis', value: 0.25, needs: { membro: 'lontra' }, t: 'A cura do Lontrilho dá bis: volta menor na rodada seguinte, mesmo que ele já tenha saído.' }
  };
  // Reformas: presente para a vila. Não mudam a luta, sobem o aconchego.
  const reforms = {
    ref1: { price: 30, points: 2, nome: 'Telhas novas', t: 'Tapa as goteiras da rua de cima.' },
    ref2: { price: 45, points: 2, nome: 'Tinta nas portas', t: 'Cada família escolhe a cor da sua.' },
    ref3: { price: 60, points: 2, nome: 'Bancos da praça', t: 'Lugar para sentar e jogar conversa fora.' }
  };

  // ---------- mural. Mesma tabela de STORY (topo da seção Vila Viva). retro: o que já foi feito conta ao aceitar.
  const ask = (kind, target, n, reward, from, extra) => Object.assign({ kind, target, n, reward, from, to: 'fim' }, extra);
  const muralList = {
    m1: ask('achar', 'moinho', 1, 12, 'inicio'),
    m2: ask('lutar', 'mariflux', 3, 18, 'luta1'),
    m3: ask('levar', 'bento', 1, 20, 'luta1', { item: 'seiva' }),
    m4: ask('acender', 'm2', 1, 14, 'luta1', { retro: true }),
    m5: ask('visitar', 'mirante', 1, 12, 'coruja'),
    m6: ask('lutar', 'gotejo', 3, 22, 'lontra'),
    m7: ask('lutar', 'brasouro', 2, 22, 'ponte'),
    m8: ask('visitar', ['padaria', 'repouso', 'oficina'], 3, 30, 'fim'),
    m9: ask('acender', '*', 3, 36, 'fim')            // '*' = qualquer lampião mudo, três diferentes
  };
  const muralOpen = 3;

  // ---------- aconchego
  const cozy = {
    points: { missao: 3, mural: 2, lampiao: 1, reforma: 2 },
    levels: [3, 9, 16, 26, 34], lastFrom: 'fim',     // o nível 5 só chega na flag fim
    perks: [
      { effect: 'desconto', value: 0.2, t: 'Preço de vizinho: tudo na padaria sai 20% mais barato.' },
      { effect: 'embalo', value: 0.5, t: 'Mesa posta: descansar na vila guarda metade do embalo.' },
      { effect: 'presente', value: 1, t: 'Cortesia da casa: a primeira seiva de cada fornada é de graça.' },
      { effect: 'mapaCantos', value: 1, t: 'As crianças contam onde faltam lascas: os cantos aparecem no mapa.' },
      { effect: 'energy', value: 10, t: 'Todos torcem por vocês: toda luta começa com mais 10 de energia.' }
    ]
  };
  const pontos = (v, ctx = {}) => cozy.points.missao * (ctx.missoes || 0) + cozy.points.lampiao * (ctx.mudos || []).length +
    cozy.points.mural * Object.values(v.mural).filter(x => x.ok).length + v.reformas.reduce((a, id) => a + reforms[id].points, 0);
  const nivel = (v, ctx = {}) => Math.min(at(ctx.flag) >= at(cozy.lastFrom) ? 5 : 4, cozy.levels.filter(n => pontos(v, ctx) >= n).length);
  const paraBonus = (v, ctx) => ({ oficina: v.oficina, pao: v.pao, nivel: nivel(v, ctx) });
  function townEffects({ oficina = [], pao = null, nivel: lv = 0 }) {
    return oficina.map(id => workshop[id]).concat(breads.filter(b => b.id === pao), cozy.perks.slice(0, lv).filter(p => p.effect === 'energy')).filter(Boolean);
  }
  // Descansar na vila: devolve o embalo que fica.
  const descansar = (lv, embalo) => lv >= 2 ? Math.floor(embalo * cozy.perks[1].value) : 0;

  // Lascas de quem abre um salvamento antigo: perto da metade do que teria juntado até ali.
  const startBy = [10, 20, 35, 60, 80, 130, 145, 220, 230];
  const novo = flag => ({ lascas: startBy[at(flag)], oficina: [], reformas: [], mural: {}, cantos: [], pao: null, fornada: 0, comprado: {}, ganhas: {} });

  // Salvamento: cada campo só entra se fizer sentido.
  function ler(x, flag) {
    const n = novo(flag); if (!x || typeof x !== 'object' || !Array.isArray(x.oficina)) return n;
    const num = (a, d) => typeof a === 'number' && isFinite(a) ? clamp(Math.round(a), 0, 99999) : d, obj = a => a && typeof a === 'object' ? a : {}, ids = (a, has) => [...new Set(Array.isArray(a) ? a : [])].filter(i => typeof i === 'string' && has(i));
    n.lascas = num(x.lascas, 0); n.fornada = num(x.fornada, 0); n.pao = breads.some(b => b.id === x.pao) ? x.pao : null;
    n.oficina = ids(x.oficina, i => Object.hasOwn(workshop, i)); n.reformas = ids(x.reformas, i => Object.hasOwn(reforms, i)); n.cantos = ids(x.cantos, () => true);
    for (const k of ['comprado', 'ganhas']) for (const i in obj(x[k])) n[k][i] = num(x[k][i], 0);
    for (const i in muralList) { const q = obj(x.mural)[i]; if (q && typeof q === 'object') n.mural[i] = { n: num(q.n, 0), vistos: ids(q.vistos, () => true), ok: !!q.ok }; }
    return n;
  }

  // ---------- comprar
  // Prateleiras com preço de hoje, ok e motivo pronto para mostrar. lugar: padaria ou oficina. resta = quantos ainda há na fornada.
  function loja(v, ctx = {}) {
    const f = fornada(ctx.lutas), lv = nivel(v, ctx), sold = v.fornada === f.n ? v.comprado : {}, out = [];
    const put = (o, why) => { why = why || (v.lascas < o.price ? `Faltam ${o.price - v.lascas} lascas.` : ''); out.push(Object.assign(o, { ok: !why, why })); };
    const off = p => Math.round(p * (lv >= 1 ? 1 - cozy.perks[0].value : 1));
    for (const b of bakery) {
      const n = sold[b.id] || 0, gift = lv >= 3 && b.id === 'seiva' && !n;
      put({ lugar: 'padaria', tipo: 'item', id: b.id, price: gift ? 0 : off(b.price), resta: b.stock - n, presente: gift },
        n >= b.stock ? 'Acabou. Tem mais na próxima fornada.' : ((ctx.itens || {})[b.id] || 0) >= itemMax(b.id, ctx.pocket) ? 'Não cabe mais na bolsa.' : '');
    }
    const p = breads.find(b => b.id === f.pao);
    put({ lugar: 'padaria', tipo: 'pao', id: p.id, price: off(p.price), resta: sold.pao ? 0 : 1, t: p.t, aposta: p.aposta.t, premio: p.aposta.premio },
      sold.pao ? 'O pão de hoje já é seu.' : v.pao ? 'Primeiro usem o pão que está guardado.' : '');
    for (const id in workshop) { const w = workshop[id], n = w.needs;
      put({ lugar: 'oficina', tipo: 'melhoria', id, price: w.price, tem: v.oficina.includes(id), t: w.t },
        v.oficina.includes(id) ? 'Já é de vocês.' : n.oficina && !v.oficina.includes(n.oficina) ? 'Antes vem a melhoria anterior.' : n.membro && !(ctx.membros || []).includes(n.membro) ? 'Ainda não há quem use.' : ''); }
    for (const id in reforms) put({ lugar: 'oficina', tipo: 'reforma', id, price: reforms[id].price, tem: v.reformas.includes(id), nome: reforms[id].nome, t: reforms[id].t }, v.reformas.includes(id) ? 'Já está pronto.' : '');
    return out;
  }
  // Devolve {ok, why, vila, itens}: itens = o que entra na bolsa (some com addItems).
  function comprar(v, ctx, id) {
    const o = loja(v, ctx).find(x => x.id === id);
    if (!o || !o.ok) return { ok: false, why: o ? o.why : 'Não está à venda hoje.', vila: v, itens: {} };
    const n = copy(v), f = fornada(ctx.lutas), itens = {};
    n.lascas -= o.price;
    if (o.lugar === 'padaria') {
      if (n.fornada !== f.n) { n.fornada = f.n; n.comprado = {}; }
      const k = o.tipo === 'pao' ? 'pao' : id; n.comprado[k] = (n.comprado[k] || 0) + 1;
      if (o.tipo === 'pao') n.pao = id; else itens[id] = 1;
    } else (o.tipo === 'reforma' ? n.reformas : n.oficina).push(id);
    return { ok: true, why: '', vila: n, itens };
  }
  const ganhar = (v, n) => Object.assign(copy(v), { lascas: v.lascas + n });   // baús e missões: ganhar(v, earn.bau[id])
  // Canto do mapa (tipo vaso, folhas ou pedra): paga uma vez só por id.
  const canto = (v, id, tipo) => v.cantos.includes(id) ? { vila: v, lascas: 0 } : { vila: Object.assign(ganhar(v, earn.canto[tipo]), { cantos: v.cantos.concat(id) }), lascas: earn.canto[tipo] };

  // ---------- pedidos
  // Até 3 na parede, os primeiros ainda não cumpridos. estado: novo, aceito.
  const mural = (v, flag) => Object.keys(muralList).filter(id => !(v.mural[id] || {}).ok && at(flag) >= at(muralList[id].from) && at(flag) <= at(muralList[id].to))
    .slice(0, muralOpen).map(id => Object.assign({ id, estado: v.mural[id] ? 'aceito' : 'novo', feito: (v.mural[id] || { n: 0 }).n }, muralList[id]));
  const fulfil = (n, id) => { n.mural[id].ok = true; n.lascas += muralList[id].reward; return id; };
  // Devolve {vila, feitos:[ids]}. As lascas do prêmio já entram em vila.
  function aceitar(v, id, ctx = {}) {
    if (!mural(v, ctx.flag).some(m => m.id === id && m.estado === 'novo')) return { vila: v, feitos: [] };
    const n = copy(v); n.mural[id] = { n: 0, vistos: [], ok: false };
    return muralList[id].retro && (ctx.mudos || []).includes(muralList[id].target) ? contar(n, muralList[id].kind, muralList[id].target) : { vila: n, feitos: [] };
  }
  // Avise tudo que acontece: contar(v, 'achar'|'lutar'|'acender'|'visitar'|'levar', alvo). Em 'levar', só chame com o item na bolsa e tire 1 se feitos vier cheio.
  function contar(v, kind, target) {
    const n = copy(v), feitos = [];
    for (const id in n.mural) { const m = muralList[id], q = n.mural[id];
      if (!m || q.ok || m.kind !== kind || !(m.target === '*' || [].concat(m.target).includes(target))) continue;
      if (kind !== 'lutar') { if (q.vistos.includes(target)) continue; q.vistos.push(target); }
      if (++q.n >= m.n) feitos.push(fulfil(n, id)); }
    return { vila: n, feitos };
  }
  // Uma chamada por vitória. luta = {id, regiao, brilhos, radiante, fim: estado final da batalha}. 
  // Devolve {vila, lascas (da luta), aposta (0 ou prêmio do pão), feitos (pedidos do mural)}. Tudo já somado em vila.
  function vitoria(v, luta) {
    const r = contar(v, 'lutar', luta.id), n = r.vila, pagas = n.ganhas[luta.regiao] || 0;
    const lascas = earn.chefe[luta.id] || earn.luta({ brilhos: luta.brilhos, radiante: luta.radiante, pagas });
    if (!earn.chefe[luta.id]) n.ganhas[luta.regiao] = pagas + 1;
    const p = breads.find(b => b.id === n.pao), aposta = p && luta.fim && p.aposta.ok(luta.fim) ? p.aposta.premio : 0;
    n.pao = null; n.lascas += lascas + aposta;
    return { vila: n, lascas, aposta, feitos: r.feitos };
  }
  const town = {
    start: flag => startBy[at(flag)], earn, shop: { padaria: bakery, paes: breads, batch }, workshop, reforms, mural: muralList, aconchego: cozy,
    novo, ler, fornada, pontos, nivel, paraBonus, descansar, loja, comprar, ganhar, canto, pedidos: mural, aceitar, contar, vitoria
  };

  root.BALANCE = {
    typeMult, xpFor, xpGain, winXp, addXp, partners, basic, ring, energy, swap, stun, exposed, rhythm, evolution, bag, enemies, regions, items, kit, bosses,
    traits, support, affinity, bondLevel, rewards, teamBonus, boosts, addItems, itemMax, streak, radiant, sparks,
    afterWin, recover, drops, spawnLevel, bossLevel, maxHp, damage, bossBreath, town,
    battle: { start, options, play, finish }
  };
})(typeof window !== 'undefined' ? window : globalThis);

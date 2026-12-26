if (typeof window === 'undefined') self.window = self; // também roda como Worker, só para calcular os sons
/* Faísca, trilha original. Tudo é sintetizado aqui com WebAudio, sem arquivos externos.

   Uso (window.MUSIC):
     init(audioContext)  chamar dentro de um toque; repetir não tem efeito.
     play(faixa)         titulo vila floresta corrompida gruta batalha chefe final
                         Troca com crossfade; repetir a faixa atual não faz nada.
                         Regiões retomam da seção onde pararam (volta de batalha não recomeça do zero).
     stop()              some em ~0,6 s.
     sting(nome)         vitoria derrota nivel evolucao novoParceiro item (abaixa a música e devolve).
                         Retorna a duração em segundos.
     sfx(nome, n)        toque passo golpe critico magia cura erro abrir
                         bau luz pedra fio agua sinal aviso menu moeda porta
                         luz sobe um tom do motivo a cada chamada (12 degraus). Passe n (1 a 12) para
                         fixar o degrau, por exemplo com o total já salvo.
     setOn(bool)         liga/desliga tudo (música, vinhetas e efeitos).

   O motivo da Faísca: duas notas curtas que sobem, um salto que fica suspenso e um passo de volta
   (graus 2-3-7-6). Dois curtos e um longo: é o sinal de luz da história. Aparece em todas as faixas,
   mudando de grau, de modo e de ritmo; na vila fica escondido, no final volta inteiro.

   Notação das músicas:
     ac       'baixo | vozes de baixo para cima'; ' ; ' divide o compasso em partes iguais.
     mel      'nota:duração' em semicolcheias, compassos separados por '|', r = pausa,
              > acento, ' staccato.
     arp      uma letra por semicolcheia: 0-3 voz do acorde, 4-7 a mesma voz oitava acima,
              b baixo, c acorde inteiro, d duas vozes de cima, . nada.
     bx       baixo por função: R fundamental, 5 quinta, O oitava, a aproximação ao próximo acorde.
     d        percussão, uma letra por semicolcheia: x forte, o médio, - leve, . nada.
     forma    ordem das seções; mais/sem ligam e desligam partes, troca muda o timbre, tr transpõe. */
(function () {
'use strict';

/* ================================================================ utilidades */
const MAX_VOZES = 24, HORIZONTE = 0.6, PULSO = 90;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MODOS = {
  maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], dorico: [0, 2, 3, 5, 7, 9, 10],
  lidio: [0, 2, 4, 6, 7, 9, 11], frigio: [0, 1, 3, 5, 7, 8, 10]
};
const alt = s => s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0;
const pc = s => (PC[s[0]] + alt(s) + 12) % 12;
const midi = s => { const o = parseInt(s.slice(-1), 10); if (!(s[0] in PC) || isNaN(o)) throw new Error('MUSIC: nota inválida ' + s); return PC[s[0]] + alt(s) + 12 * (o + 1); };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const sorte = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const limite = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================================================================ composições
   mix: timbre: [volume, lado, reverberação, eco] */
const MUSICAS = {};

/* ---- Título: ré maior, 72 bpm. O motivo inteiro, sem pressa. ---- */
MUSICAS.titulo = {
  bpm: 72, comp: 16, ganho: 0.67, sala: 'grande', eco: { t: 6, volta: 0.32 },
  mix: { quente: [0.38, 0, .35], cordas: [.30, .1, .4], harpa: [0.57, -.25, .35], piano: [.62, 0, .3], flauta: [.36, .12, .4, .15], vibra: [0.38, .3, .45, .3], baixo: [0.38, 0, .05], perc: [0.89, 0, .3] },
  forma: [['intro'], ['A'], ['B'], ['A2'],
    ['A', { sem: ['arp'], mais: ['arp2'], troca: { piano: 'flauta' } }], ['B', { mais: ['alto'] }], ['A2', { troca: { flauta: 'cordas', vibra: 'piano' } }]],
  secoes: {
    intro: {
      esc: 'D maior',
      ac: ['D2 | F#3 A3 C#4 E4', 'D2 | F#3 A3 B3 D4', 'D2 | G3 B3 D4 F#4', 'A2 | G3 A3 C#4 E4'],
      partes: [
        { i: 'quente', pad: 1, v: .8 },
        { i: 'vibra', mel: "r:8 E5:2 F#5:2 C#6:4 | r:16 | r:8 E5:2 F#5:2 D6:4 | r:4 B5:4 A5:8" },
        { i: 'harpa', arp: '0...1...2...3... | 0...1...2...3... | 0...1...2...3... | 0.1.2.3.4.5.6...', v: .7 }]
    },
    A: {
      esc: 'D maior',
      ac: ['D2 | F#3 A3 C#4 E4', 'B1 | F#3 A3 B3 D4', 'G2 | F#3 A3 B3 D4', 'A2 | E3 A3 B3 D4 ; A2 | E3 A3 C#4 E4',
        'F#2 | E3 A3 C#4 E4', 'B1 | F#3 A3 B3 D4', 'E2 | G3 B3 D4 F#4', 'A2 | G3 A3 D4 E4 ; A2 | G3 A3 C#4 E4'],
      partes: [
        { i: 'piano', k: 'mel', mel: "E4:2 F#4:2 C#5:8> B4:4 | A4:6 B4:2 F#4:8 | E4:2 F#4:2 D5:8> B4:4 | A4:4 B4:2 A4:2 E4:8 | A4:2 B4:2 F#5:8> E5:4 | D5:6 C#5:2 B4:8 | G4:2 B4:2 D5:6 C#5:2 B4:4 | A4:12 r:4" },
        { i: 'quente', pad: 1, v: .75 },
        { i: 'harpa', k: 'arp', arp: '0.1.2.3.2.3.1.2. | 0.1.2.3.2.1.2.3.', v: .7 },
        { i: 'harpa', k: 'arp2', so: 1, arp: '0..1..2..3..4.5. | 0..1..2..3..2.1.', v: .75 },
        { i: 'baixo', bx: 'R:12 5:4 | R:16', v: .8 }]
    },
    B: {
      esc: 'D maior',
      ac: ['G2 | F#3 A3 B3 D4', 'G2 | E3 A3 C#4 E4', 'F#2 | E3 A3 C#4 E4', 'B1 | D3 F#3 A3 D4',
        'E2 | E3 G3 B3 D4', 'G2 | E3 G3 Bb3 D4', 'A2 | F#3 A3 D4', 'A2 | G3 A3 D4 E4 ; A2 | G3 A3 C#4 E4'],
      partes: [
        { i: 'flauta', k: 'mel', mel: "D5:6 E5:2 F#5:8> | E5:6 D5:2 C#5:8 | C#5:4 B4:2 C#5:2 A4:8 | F#4:4 A4:4 D5:8 | B4:2 C#5:2 G5:8> F#5:4 | E5:6 D5:2 Bb4:8 | A4:4 D5:4 E5:4 F#5:4 | E5:12 r:4" },
        { i: 'cordas', pad: 1, v: .8 },
        { i: 'harpa', arp: '0.1.2.3.4.3.2.1. | 0.1.2.3.4.5.4.3.', v: .7 },
        { i: 'vibra', k: 'alto', so: 1, mel: "r:8 B5:4 A5:4 | r:8 A5:4 E5:4 | r:8 E5:4 C#6:4 | r:8 A5:2 F#5:2 B5:4 | r:12 B5:2 G5:2 | r:8 G5:4 Bb5:4 | r:8 A5:4 D6:4 | r:4 B5:4 A5:8", v: .8 },
        { i: 'baixo', bx: 'R:10 5:2 R:4 | R:12 a:4' },
        { i: 'perc', d: { ganza: '....-.......-...', surdo: 'o...............' }, v: .7 }]
    },
    A2: {
      esc: 'D maior',
      ac: ['D2 | F#3 A3 C#4 E4', 'B1 | F#3 A3 B3 D4', 'G2 | F#3 A3 B3 D4', 'A2 | E3 A3 C#4 E4',
        'F#2 | E3 A3 C#4 E4', 'B1 | F#3 A3 B3 D4', 'E2 | G3 B3 D4 F#4', 'A2 | G3 A3 D4 E4 ; A2 | G3 A3 C#4 E4'],
      partes: [
        { i: 'flauta', k: 'mel', mel: "E4:2 F#4:2 C#5:8> B4:4 | A4:4 B4:2 A4:2 F#4:8 | E4:2 F#4:2 D5:8> E5:4 | C#5:4 B4:2 A4:2 E4:8 | A4:2 B4:2 F#5:8> E5:4 | D5:4 C#5:2 D5:2 B4:8 | G4:2 B4:2 D5:4 G5:4 F#5:4 | E5:12 r:4" },
        { i: 'vibra', mel: "r:8 A5:2 F#5:2 E5:4 | r:8 D5:2 F#5:2 A5:4 | r:8 F#5:2 D5:2 A5:4 | r:8 C#5:2 E5:2 A5:4 | r:12 A5:2 C#6:2 | r:8 F#5:2 A5:2 D6:4 | r:8 B5:2 G5:2 A5:4 | r:8 A5:2 D6:2 C#6:4", v: .85 },
        { i: 'cordas', pad: 1, v: .8 },
        { i: 'harpa', arp: '0.1.2.3.4.3.2.1. | 0.1.2.3.2.3.4.5.', v: .7 },
        { i: 'baixo', bx: 'R:10 5:2 R:4 | R:12 a:4' },
        { i: 'perc', d: { ganza: '....-.......-.-.', surdo: 'o.......-.......' }, v: .8 }]
    }
  }
};

/* ---- Vila: sol maior, 88 bpm. Violão sincopado, sanfona, pandeiro e ganzá: a música da saudade.
        O sinal (dois curtos, um longo) abre a melodia de A e pisca na kalimba, baixinho, em B. ---- */
MUSICAS.vila = {
  bpm: 88, comp: 16, ganho: 0.62, sala: 'pequena', gingado: .13, regiao: 1,
  mix: { violao: [.50, -.15, .16], flauta: [.38, .15, .24], clarineta: [.34, .1, .22], kalimba: [0.56, .25, .25], sanfona: [0.33, .2, .26], cordas: [.24, .2, .35], baixo: [.42, 0, .04], perc: [0.69, 0, .12] },
  forma: [['A'], ['B'], ['A2'], ['C'],
    ['A', { troca: { flauta: 'sanfona' }, mais: ['resp'] }], ['B', { troca: { clarineta: 'flauta' }, mais: ['cont'] }], ['A2', { troca: { kalimba: 'violao' }, mais: ['oit'] }], ['C', { troca: { kalimba: 'sanfona', flauta: 'clarineta' } }]],
  secoes: {
    A: {
      esc: 'G maior',
      ac: ['G2 | F#3 B3 D4', 'G#2 | F3 B3 D4', 'A2 | G3 C4 E4', 'D3 | F#3 C4 E4', 'B2 | A3 D4 F#4', 'E3 | G#3 D4 F4', 'A2 | G3 C4 E4 ; C3 | G3 A3 Eb4', 'D3 | G3 C4 E4 ; D3 | F#3 C4 E4'],
      partes: [
        { i: 'flauta', k: 'mel', mel: "A4:1 B4:2 F#5:5> E5:2 D5:4 B4:2 | r:2 B4:2 D5:2 F5:4> E5:2 D5:4 | C5:1 D5:2 G5:5> E5:2 C5:4 A4:2 | r:2 F#4:2 A4:2 C5:4 B4:2 A4:4 | A4:1 B4:2 F#5:5> E5:2 D5:4 A4:2 | r:2 G#4:2 B4:2 D5:4> C5:2 B4:4 | A4:2 C5:2 E5:4 Eb5:4 C5:2 A4:2 | B4:6 A4:2 r:2 D4:2 F#4:2 A4:2" },
        { i: 'violao', arp: 'b..c..c.b..c.c.. | b.c..c..b.c..c.c' },
        { i: 'kalimba', k: 'resp', so: 1, mel: "r:16 | r:12 B5:1 D6:3 | r:16 | r:12 C6:1 A5:3 | r:16 | r:12 B5:1 G#5:3 | r:16 | r:8 E5:2 A5:2 F#5:4", v: .7 },
        { i: 'baixo', bx: 'R:6 5:2 R:6 a:2' },
        { i: 'perc', d: { ganza: 'o--xo--xo--xo-x-', surdo: '-...x...-...x.-.', pandeiro: 'o..-x..-o.-.x..- | o..-x.-.o..-x.o-' } }]
    },
    B: {
      esc: 'G maior',
      ac: ['C3 | G3 B3 E4', 'B2 | F#3 A3 D4', 'A2 | E3 G3 C4', 'G2 | D3 F#3 B3', 'F#2 | E3 A3 C4', 'B2 | D#3 A3 B3', 'E2 | D3 G3 B3', 'A2 | C#3 G3 B3 ; D3 | F#3 C4 D4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "E5:6> D5:2 B4:2 G4:4 B4:2 | D5:6> A4:2 F#4:8 | C5:6> B4:2 G4:2 E4:4 G4:2 | B4:4 r:2 D5:2 G5:4 F#5:4 | E5:4 C5:2 E5:4 A5:2> G5:4 | F#5:6 D#5:2 B4:8 | G5:2 F#5:2 E5:4 D5:2 B4:6 | C#5:4 E5:4 D5:2 C5:2 A4:4" },
        { i: 'violao', arp: 'b..c..c.b.c..c.. | b..c.c..b..c..c.' },
        { i: 'kalimba', mel: "r:16 | r:8 A5:2 A5:2 A5:4 | r:16 | r:16 | r:16 | r:8 B5:2 B5:2 B5:4 | r:16 | r:16", v: .55 },
        { i: 'sanfona', k: 'cont', so: 1, mel: "G4:8 E4:8 | F#4:8 D4:8 | E4:8 C4:8 | D4:8 B3:8 | C4:8 E4:8 | D#4:8 F#4:8 | E4:8 G4:8 | G4:8 F#4:8", v: .7 },
        { i: 'baixo', bx: 'R:6 5:2 O:4 5:2 a:2' },
        { i: 'perc', d: { ganza: 'o--xo--xo--xo-x-', surdo: '-...x...-...x...', aro: 'x..o..x...o.x... | ..o.x..x..o..x..', pandeiro: 'o...x...o...x..-' }, v: .9 }]
    },
    A2: {
      esc: 'G maior',
      ac: ['G2 | F#3 B3 D4', 'G#2 | F3 B3 D4', 'A2 | G3 C4 E4', 'D3 | F#3 C4 E4', 'B2 | A3 D4 F#4', 'E3 | G#3 D4 F4', 'A2 | G3 C4 E4 ; C3 | G3 A3 Eb4', 'D3 | F#3 C4 E4 ; G2 | F#3 B3 D4'],
      partes: [
        { i: 'kalimba', k: 'mel', mel: "A4:1 B4:2 F#5:3> A5:2 E5:2 D5:4 B4:2 | r:2 B4:2 D5:2 F5:3> G5:1 E5:2 D5:4 | C5:1 D5:2 G5:3> B5:2 E5:2 C5:4 A4:2 | r:2 F#4:2 A4:2 C5:2 E5:2 B4:2 A4:4 | A4:1 B4:2 F#5:3> A5:2 E5:2 D5:4 A4:2 | r:2 G#4:2 B4:2 D5:3> F5:1 E5:2 B4:4 | A4:2 C5:2 E5:4 Eb5:4 C5:2 A4:2 | F#4:2 A4:2 D5:2 C5:2 B4:8" },
        { i: 'sanfona', mel: "D4:6 E4:2 F#4:8 | F4:12 D4:4 | E4:6 D4:2 C4:8 | C4:8 E4:8 | D4:6 E4:2 F#4:8 | G#4:8 F4:8 | E4:8 Eb4:8 | E4:8 D4:8", v: .85 },
        { i: 'flauta', k: 'oit', so: 1, mel: "r:16 | r:16 | r:16 | r:8 E5:2 F#5:2 A5:4 | r:16 | r:8 D5:2 E5:2 G#5:4 | r:16 | r:8 D5:2 F#5:2 G5:4", v: .6 },
        { i: 'violao', k: 'levada', arp: 'b.dc..c.b.d..c.. | b.d..c..b.dc..c.', v: .85 },
        { i: 'baixo', bx: 'R:6 5:2 R:4 O:2 a:2' },
        { i: 'perc', d: { ganza: 'o--xo--xo--xo-xo', surdo: '-...x...-...x.-.', pandeiro: 'o..-x..-o.-.x..- | o..-x.-.o..-x.oo', aro: 'x.o..x.o..x.o.x. | .x.o..x.o.x..o..' } }]
    },
    C: {
      esc: 'G maior',
      ac: ['C3 | G3 B3 E4', 'C#3 | G3 B3 E4', 'D3 | G3 B3 D4', 'E3 | G#3 B3 D4', 'A2 | G3 C4 E4', 'D3 | F#3 C4 E4', 'G2 | E3 B3 D4', 'D3 | F#3 C4 D4'],
      partes: [
        { i: 'kalimba', mel: "G5:2 E5:2 r:2 G5:2 r:8 | G5:2 E5:2 r:2 B4:2 r:8 | D5:2 B4:2 r:2 D5:2 r:8 | G#4:2 B4:2 r:2 D5:2 r:8 | A4:1 B4:2 G5:5> r:8 | F#5:4 E5:2 C5:2 r:8 | B4:2 D5:2 E5:4 r:8 | r:4 D4:2 E4:2 F#4:2 A4:2 B4:2 C5:2" },
        { i: 'flauta', mel: "r:8 E5:2 D5:2 B4:4 | r:8 C#5:4 E5:4 | r:8 G5:4 D5:4 | r:8 E5:2 D5:2 B4:4 | r:8 E5:4 C5:4 | r:8 A4:2 C5:2 E5:4 | r:8 D5:8 | r:16", v: .85 },
        { i: 'violao', arp: 'b...c.....c..... | b...c...b.c...c.', v: .85 },
        { i: 'baixo', bx: 'R:8 5:8 | R:6 5:6 a:4', v: .9 },
        { i: 'perc', d: { pandeiro: 'x.-oo.-ox.-oo-x- | x.-oo.-ox-.ox.oo', surdo: '-...x...-...x...', aro: '..x..x....x..x..', conga: 'o..x..o.o..x.oo. | o..x..o...xx.oo.' } }]
    }
  }
};

/* ---- Floresta: fá lídio, 6/8. Curiosa, saltitante, com cores emprestadas. ---- */
MUSICAS.floresta = {
  bpm: 116, comp: 12, ganho: 0.60, sala: 'grande', regiao: 1, eco: { t: 6, volta: .28 },
  mix: { marimba: [0.73, -.2, .22], pizz: [.44, .2, .25], ocarina: [.34, .1, .34, .12], clarineta: [.32, -.1, .3], quente: [0.34, 0, .35], vibra: [0.35, .35, .4, .2], harpa: [0.45, -.3, .35], baixo: [.4, 0, .05], perc: [0.71, 0, .25] },
  forma: [['A'], ['B'], ['A2'], ['C'],
    ['A', { troca: { ocarina: 'clarineta' }, mais: ['eco'] }], ['B', { troca: { clarineta: 'ocarina', marimba: 'pizz' }, mais: ['brilho'] }], ['A2', { troca: { ocarina: 'vibra' } }], ['C', { troca: { clarineta: 'ocarina' } }]],
  secoes: {
    A: {
      esc: 'F lidio',
      ac: ['F2 | A3 C4 E4', 'F2 | G3 B3 D4', 'F2 | A3 C4 E4', 'E2 | G3 B3 D4', 'D2 | F3 C4 E4', 'G2 | F3 B3 D4', 'Bb2 | F3 A3 D4', 'C3 | F3 Bb3 D4'],
      partes: [
        { i: 'ocarina', k: 'mel', mel: "G4:2' A4:2' E5:5> D5:1 C5:2 | B4:4 D5:2 G4:6 | G4:2' A4:2' E5:4> G5:2 E5:2 | D5:4 B4:2 G4:4 r:2 | F4:2' A4:2' E5:5> D5:1 C5:2 | B4:2' C5:2' D5:2' F5:4 D5:2 | C5:2' A4:2' D5:2 C5:2' A4:2' F4:2 | G4:8 r:4" },
        { i: 'marimba', arp: '0..1.2..1.2. | 0..1.2.1.2.1' },
        { i: 'vibra', k: 'eco', so: 1, mel: "r:12 | r:8 G5:2 B5:2 | r:12 | r:8 D5:2 G5:2 | r:12 | r:8 B5:2 D6:2 | r:12 | r:4 G5:2 A5:2 E6:4", v: .8 },
        { i: 'quente', pad: 1, v: .7 },
        { i: 'baixo', bx: 'R:6 5:4 R:2 | R:6 O:4 a:2' },
        { i: 'perc', d: { ganza: 'o.-.-.o.-.-.', madeira: 'x.....o..o.. | x..o....x...' }, v: .8 }]
    },
    B: {
      esc: 'F lidio',
      ac: ['D3 | F3 A3 C4', 'E3 | G3 B3 D4', 'F2 | A3 C4 E4', 'E3 | G3 B3 D4', 'Ab2 | Eb3 G3 C4', 'Bb2 | D3 F3 C4', 'C3 | E3 G3 D4', 'C3 | F3 G3 D4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "r:2 D5:2 C5:2 A4:4 F4:2 | r:2 E5:2 D5:2 B4:4 G4:2 | r:2 F5:2> E5:2 C5:2 A4:2 C5:2 | B4:6 G4:4 r:2 | Eb5:4> C5:2 G4:4 C5:2 | D5:4 Bb4:2 F4:4 Bb4:2 | C5:2 D5:2 G5:4> E5:2 D5:2 | C5:4 D5:2 G4:4 r:2" },
        { i: 'pizz', arp: '0.1.2.0.1.2. | 0.1.2.2.1.0.' },
        { i: 'vibra', k: 'brilho', so: 1, mel: "r:8 F5:2 A5:2 | r:8 G5:2 B5:2 | r:8 A5:2 C6:2 | r:6 D6:2 B5:4 | r:6 G5:2 C6:4 | r:6 F5:2 D6:4 | r:8 G5:2 E6:2 | r:6 D6:2 G5:4", v: .8 },
        { i: 'quente', pad: 1, v: .85 },
        { i: 'baixo', bx: 'R:10 5:2 | R:6 5:6', v: .85 },
        { i: 'perc', d: { ganza: '-...-.-...-.', conga: 'o.....-..o.. | o...-.o.....' }, v: .7 }]
    },
    A2: {
      esc: 'F lidio',
      ac: ['F2 | A3 C4 E4', 'F2 | G3 B3 D4', 'F2 | A3 C4 E4', 'E2 | G3 B3 D4', 'D2 | F3 C4 E4', 'G2 | F3 B3 D4', 'Bb2 | F3 A3 D4', 'C3 | E3 G3 D4'],
      partes: [
        { i: 'ocarina', k: 'mel', mel: "G4:2' A4:2' E5:5> D5:1 C5:2 | B4:4 D5:2 G4:4 B4:2 | G4:2' A4:2' E5:4> G5:2 A5:2 | G5:4 D5:2 B4:4 r:2 | F4:2' A4:2' E5:5> F5:1 E5:2 | D5:2' B4:2' D5:2' G5:4 F5:2 | D5:2' C5:2' A4:2 F4:2' A4:2' D5:2 | C5:8 r:4" },
        { i: 'clarineta', mel: "r:6 C4:6 | D4:6 B3:6 | C4:6 E4:6 | D4:6 G4:4 r:2 | C4:6 A4:6 | F4:6 D4:6 | F4:6 D4:6 | E4:8 r:4", v: .75 },
        { i: 'marimba', arp: '0.12.21.21.1 | 0.12.21.2.4.' },
        { i: 'quente', pad: 1, v: .7 },
        { i: 'baixo', bx: 'R:4 5:2 R:4 5:2 | R:6 O:4 a:2' },
        { i: 'perc', d: { ganza: 'o.-o-.o.-o-.', madeira: 'x.....o..o.. | x..o....x..o', conga: 'o..-..o..o-.' }, v: .85 }]
    },
    C: {
      esc: 'D dorico',
      ac: ['D3 | F3 A3 C4', 'G2 | F3 A3 B3', 'C3 | E3 G3 B3', 'A2 | E3 G3 C4', 'Bb2 | D3 F3 A3', 'G2 | D3 F3 Bb3', 'C3 | D3 F3 Bb3', 'C3 | E3 G3 Bb3'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "A4:2' r:1 A4:1' C5:2 F5:4> E5:2 | D5:2' r:1 B4:1' D5:2 A4:6 | G4:2' r:1 G4:1' B4:2 E5:4> D5:2 | C5:2' r:1 A4:1' C5:2 G4:6 | F4:2 A4:2 D5:2 F5:4 D5:2 | Bb4:2 D5:2 F5:2 G5:4> F5:2 | D5:4 F5:2 Bb4:4 C5:2 | E5:4 D5:2 G4:4 r:2" },
        { i: 'pizz', arp: '0.....2.1... | 0...2...1.2.' },
        { i: 'marimba', arp: '..1.2...2.1. | ..1.2.1...2.', v: .8 },
        { i: 'harpa', arp: '............ | ......0.1.2. | ............ | ....0.1.2.4. | ............ | ......0.1.2. | ............ | 0.1.2.4.5.6.', v: .8 },
        { i: 'baixo', bx: 'R:4 5:2 R:4 a:2', v: .95 },
        { i: 'perc', d: { ganza: 'o.-.o.o.-.o.', madeira: 'x..x..o.o.x. | x..x..o...oo', conga: 'o..o..-.x... | o..o..-.x.o.' }, v: .85 }]
    }
  }
};

/* ---- Corrompida: dó frígio, 7/8. O motivo torto, engasgando. ---- */
MUSICAS.corrompida = {
  bpm: 100, comp: 14, ganho: 0.74, sala: 'grande', regiao: 1, eco: { t: 3, volta: .4 }, sujo: ['quebrado'],
  mix: { quebrado: [.42, .1, .35, .3], frio: [.26, 0, .4], coro: [0.51, -.1, .45], cordas: [0.40, .1, .4], pizz: [0.54, .3, .3, .2], baixao: [0.43, 0, .06], perc: [0.87, 0, .25] },
  forma: [['A'], ['B'], ['C'], ['A', { mais: ['voz'], troca: { quebrado: 'pizz' } }], ['B', { troca: { coro: 'cordas' }, mais: ['cacos'] }], ['C', { mais: ['sub'] }]],
  secoes: {
    A: {
      esc: 'C frigio',
      ac: ['C2 | C3 G3 C4 Eb4', 'C2 | C3 G3 C4 Eb4', 'C2 | C3 F3 Ab3 Db4', 'C2 | C3 F3 Ab3 Db4', 'B1 | Eb3 Ab3 B3 Eb4', 'B1 | Eb3 Ab3 B3 Eb4', 'Db2 | Db3 G3 Bb3 F4', 'G2 | F3 G3 B3 Db4'],
      partes: [
        { i: 'quebrado', k: 'mel', mel: "C5:1 Db5:1 Ab5:6> G5:6 | r:8 Eb5:2 Db5:2 C5:2 | C5:1 Db5:1 Ab5:4> Ab5:1' Ab5:1' F5:6 | r:6 Eb5:2 F5:2 Db5:4 | B4:1 Db5:1 Ab5:6> Eb5:6 | r:8 B4:2 Bb4:2 Ab4:2 | G4:1 Ab4:1 F5:4> F5:1' F5:1' Db5:6 | B4:6 r:8" },
        { i: 'coro', k: 'voz', so: 1, mel: "G4:14 | Eb4:8 G4:6 | F4:14 | Ab4:8 F4:6 | Eb4:14 | Ab4:8 B4:6 | Bb4:14 | G4:8 r:6", v: .8 },
        { i: 'frio', pad: 1 },
        { i: 'baixao', bx: "R:3 R:1 a:2 R:2 r:2 5:2 R:2 | R:2 r:2 R:2 R:1 R:3 O:2 a:2" },
        { i: 'perc', d: { tambor: 'x.....o...o... | x...o.....o..o', estalo: '..-..x.-..-x.. | .-..x...-.x.--', caixaS: '........x..... | ........x....-' } }]
    },
    B: {
      esc: 'F menor',
      ac: ['F2 | F3 Ab3 C4 Eb4', 'Db2 | F3 Ab3 C4 F4', 'Bb1 | F3 Ab3 Db4 F4', 'C2 | E3 G3 Bb3 E4', 'F2 | F3 Ab3 C4 Eb4', 'Eb2 | Eb3 G3 Bb3 Db4', 'Gb2 | F3 Bb3 Db4 F4', 'G2 | F3 Ab3 B3 F4'],
      partes: [
        { i: 'coro', k: 'mel', mel: "C5:6 Bb4:2 Ab4:6 | F4:6 Ab4:2 C5:6 | Db5:6> C5:2 F4:6 | E4:6 G4:4 Bb4:4 | Ab4:2 C5:2 G5:4> F5:6 | Eb5:6 Db5:2 Bb4:6 | F5:6> Db5:2 Bb4:6 | B4:6 Ab4:2 G4:6" },
        { i: 'frio', pad: 1, v: .8 },
        { i: 'pizz', arp: '0.1.2.3.2.1.2. | 0.1.2.3...2.1.' },
        { i: 'quebrado', k: 'cacos', so: 1, mel: "r:14 | r:10 C6:1' Ab5:1' C6:2 | r:14 | r:10 G5:1' Bb5:1' E5:2 | r:14 | r:10 Bb5:1' G5:1' Db6:2 | r:14 | r:8 D6:1' B5:1' Ab5:4", v: .7 },
        { i: 'baixao', bx: 'R:6 5:4 a:4 | R:8 R:2 5:4', v: .9 },
        { i: 'perc', d: { tambor: 'x.........o... | x.....o.......', estalo: '....-.....-... | ......-...--..' }, v: .8 }]
    },
    C: {
      esc: 'C frigio',
      ac: ['C2 | C3 G3 C4 Eb4', 'Db2 | Db3 F3 Ab3 F4', 'C2 | C3 G3 C4 Eb4', 'Bb1 | Bb2 F3 Bb3 Db4', 'Ab1 | C3 Eb3 Ab3 C4', 'Bb1 | Db3 F3 Bb3 Db4', 'Db2 | Db3 F3 Ab3 C4', 'G2 | F3 G3 B3 D4'],
      partes: [
        { i: 'pizz', arp: '0.2.1.3.2.7... | 0.2.1.3...76..' },
        { i: 'cordas', k: 'mel', mel: "r:6 G4:2 Ab4:2 Eb5:4 | Db5:8> C5:2 Ab4:4 | r:6 G4:2 Ab4:2 F5:4 | Eb5:6> Db5:2 Bb4:6 | C5:6 Eb5:2 G5:6 | F5:8> Db5:2 Bb4:4 | Ab4:4 C5:4 F5:6 | D5:6 B4:8" },
        { i: 'quebrado', mel: "Eb6:1' r:1 Eb6:1' r:11 | r:10 F5:1 Ab5:3 | r:14 | F5:1' F5:1' r:12 | r:10 C5:1 Ab5:3 | r:14 | r:12 F5:1' F5:1' | r:8 G5:1' Ab5:1' F6:4", v: .6 },
        { i: 'coro', k: 'sub', so: 1, mel: "Eb4:14 | F4:14 | G4:14 | F4:14 | Eb4:14 | F4:14 | F4:14 | G4:14", v: .7 },
        { i: 'baixao', bx: "R:2 r:4 R:2 r:2 5:2 R:2 | R:3 R:3 r:4 R:2 a:2" },
        { i: 'perc', d: { tambor: 'x.....x...o.o. | x..x......o.oo', caixaS: '....x.....x... | ....x.....x.--', estalo: 'x.-.-..-.-..x. | .-x..-.--...-x' } }]
    }
  }
};

/* ---- Gruta: fá# dórico, 60 bpm. Pingos, eco longo, muito espaço. ---- */
MUSICAS.gruta = {
  bpm: 60, comp: 16, ganho: 0.67, sala: 'caverna', regiao: 1, eco: { t: 3, volta: .45 },
  mix: { vibra: [0.49, .2, .5, .45], vidro: [.32, 0, .5], coro: [0.54, -.1, .55], ocarina: [0.21, 0, .5, .3], harpa: [0.60, -.35, .5, .25], cordas: [0.29, .2, .5], baixo: [.36, 0, .15], perc: [1.00, 0, .6] },
  forma: [['A'], ['B'], ['A2'], ['A', { troca: { vibra: 'harpa' }, mais: ['fundo'] }], ['B', { mais: ['alto'], troca: { ocarina: 'coro' } }]],
  secoes: {
    A: {
      esc: 'F# dorico',
      ac: ['F#2 | A3 C#4 E4 G#4', 'F#2 | A3 B3 D#4 F#4', 'E2 | G#3 B3 D#4 F#4', 'C#2 | G#3 B3 C#4 E4', 'D2 | A3 C#4 F#4', 'C#2 | A3 C#4 E4', 'B1 | A3 B3 E4 F#4', 'C#2 | G#3 B3 C#4 F#4'],
      partes: [
        { i: 'vibra', k: 'mel', mel: "G#5:2 A5:2 E6:12> | r:8 D#6:4 B5:4 | F#5:2 G#5:2 D#6:12> | r:8 C#6:4 G#5:4 | G#5:2 A5:2 F#6:8> E6:4 | C#6:6 B5:2 A5:8 | r:4 F#5:4 A5:4 B5:4 | C#6:12 r:4" },
        { i: 'vidro', pad: 1 },
        { i: 'coro', k: 'fundo', so: 1, mel: "C#4:16 | B3:8 D#4:8 | B3:16 | C#4:8 E4:8 | F#4:16 | E4:8 C#4:8 | B3:16 | C#4:16", v: .7 },
        { i: 'baixo', bx: 'R:16 | R:12 5:4', v: .9 },
        { i: 'perc', d: { gota: '......-......... | ............o... | ..-............. | ..........-..o..', tambor: '-............... | ................' }, v: .8 }]
    },
    B: {
      esc: 'F# menor',
      ac: ['D2 | A3 C#4 F#4', 'E2 | G#3 B3 E4', 'F#2 | A3 C#4 E4 F#4', 'C#2 | G#3 B3 C#4 E4', 'D2 | F#3 A3 C#4 E4', 'B1 | F#3 A3 B3 D4', 'C#2 | F#3 G#3 B3 C#4', 'C#2 | F3 G#3 B3 C#4'],
      partes: [
        { i: 'ocarina', k: 'mel', mel: "F#4:4 A4:4 C#5:8> | B4:6 G#4:2 E4:8 | A4:4 C#5:4 F#5:6> E5:2 | C#5:6 B4:2 G#4:8 | A4:2 B4:2 F#5:8> E5:4 | D5:6 C#5:2 B4:8 | C#5:6 B4:2 G#4:4 F#4:4 | G#4:12 r:4" },
        { i: 'cordas', pad: 1, v: .8 },
        { i: 'harpa', arp: '0..1..2..3..4... | 0..1..2..4..2...', v: .8 },
        { i: 'vibra', k: 'alto', so: 1, mel: "r:12 C#6:2 A5:2 | r:8 E5:2 G#5:2 B5:4 | r:12 A5:2 C#6:2 | r:8 E6:4 C#6:4 | r:12 A5:2 E6:2 | r:8 D6:4 B5:4 | r:16 | r:4 G#5:2 C#6:2 F6:8", v: .7 },
        { i: 'baixo', bx: 'R:12 5:4 | R:16' },
        { i: 'perc', d: { gota: '..............-. | ......-.........', tambor: 'o.........-..... | o...............' }, v: .8 }]
    },
    A2: {
      esc: 'F# dorico',
      ac: ['F#2 | A3 C#4 E4 G#4', 'F#2 | A3 B3 D#4 F#4', 'E2 | G#3 B3 D#4 F#4', 'C#2 | G#3 B3 C#4 E4', 'D2 | A3 C#4 F#4', 'E2 | G#3 B3 E4', 'B1 | A3 B3 E4 F#4', 'C#2 | F3 G#3 B3 C#4'],
      partes: [
        { i: 'coro', k: 'mel', mel: "C#4:4 E4:4 F#4:8 | B4:12 F#4:4 | F#4:4 G#4:4 B4:8> | G#4:12 r:4 | F#4:2 G#4:2 C#5:8> A4:4 | B4:8 G#4:8 | F#4:6 E4:2 F#4:8 | G#4:12 r:4" },
        { i: 'vidro', pad: 1, v: .9 },
        { i: 'harpa', arp: '0...2...4...6... | ....1...3...5...', v: .8 },
        { i: 'vibra', mel: "r:12 G#5:2 E6:2 | r:8 B5:2 F#5:2 D#6:4 | r:12 F#5:2 D#6:2 | r:8 E6:2 C#6:2 G#5:4 | r:12 A5:2 F#6:2 | r:8 E6:2 B5:2 G#5:4 | r:8 B5:2 E6:2 A5:4 | r:4 C#6:4 B5:4 F5:4", v: .75 },
        { i: 'baixo', bx: 'R:10 5:2 R:4 | R:16' },
        { i: 'perc', d: { gota: '..-............. | ..........o..-..', tambor: 'o.....-......... | o...........-.-.' }, v: .9 }]
    }
  }
};

/* ---- Batalha: mi menor, 148 bpm. Violão percutido em levada de baião e solo elétrico. ---- */
MUSICAS.batalha = {
  bpm: 148, comp: 16, ganho: 0.71, sala: 'pequena',
  mix: { solo: [.30, .05, .16, .1], violao: [.42, -.25, .1], cordas: [0.37, .2, .2], metais: [.30, .1, .2], marimba: [0.45, .3, .15], baixao: [0.43, 0, .02], perc: [.62, 0, .1] },
  forma: [['R'], ['A'], ['B'], ['C'], ['A', { mais: ['cont', 'mari'], sem: ['cordas'] }], ['B', { troca: { solo: 'metais' }, mais: ['volta'] }], ['C', { troca: { marimba: 'solo' } }]],
  secoes: {
    R: {
      esc: 'E menor',
      ac: ['E2 | E3 B3 E4 G4', 'E2 | E3 B3 E4 G4', 'C2 | E3 C4 E4 G4', 'D2 | F#3 A3 D4 F#4'],
      partes: [
        { i: 'violao', mel: "E3:2> E3:1 B3:2 E3:1 D4:2> E3:2 B3:1 A3:1 G3:2 F#3:2 | E3:2> E3:1 B3:2 E3:1 D4:2> E3:2 G4:1 F#4:1 D4:2 B3:2 | E3:2> E3:1 B3:2 E3:1 D4:2> E3:2 B3:1 A3:1 G3:2 F#3:2 | D3:2> D3:1 A3:2 D3:1 C4:2> D3:2 A3:1 B3:1 D4:2 F#4:2" },
        { i: 'cordas', pad: 1, v: .7 },
        { i: 'baixao', bx: "R:3 R:3 O:2 R:3 R:3 5:2" },
        { i: 'perc', d: { bumbo: 'x..x..x.x..x..x.', caixa: '................ | ................ | ....x.......x... | ....x.....o.xxxx', ganza: 'x-o-x-o-x-o-x-o-', prato: 'o............... | ................ | ................ | ................' } }]
    },
    A: {
      esc: 'E menor',
      ac: ['E2 | E3 B3 E4 G4', 'E2 | E3 B3 E4 G4', 'C2 | E3 C4 E4 G4', 'D2 | F#3 A3 D4 F#4', 'E2 | E3 B3 E4 G4', 'G2 | D3 B3 D4 G4', 'A2 | E3 A3 C4 E4', 'B1 | D#3 A3 B3 F#4'],
      partes: [
        { i: 'solo', k: 'mel', mel: "F#4:1 G4:1 D5:6> B4:4 G4:2 B4:2 | E5:6> D5:2 B4:4 r:4 | F#4:1 G4:1 E5:6> D5:4 C5:2 G4:2 | A4:6 D5:2 F#5:4> E5:2 D5:2 | B4:1 D5:1 G5:6> F#5:4 E5:2 D5:2 | B4:6 D5:2 G5:4 r:2 F#5:2 | E5:4 C5:2 E5:4 A5:4> G5:2 | F#5:6 D#5:2 B4:6 r:2" },
        { i: 'violao', arp: 'b.db.db.b.db.cd. | b.db.db.bd.b.dbc' },
        { i: 'cordas', k: 'cordas', pad: 1, v: .7 },
        { i: 'cordas', k: 'cont', so: 1, mel: "B4:8 G4:8 | G4:8 B4:8 | G4:8 E4:8 | F#4:8 A4:8 | G4:8 B4:8 | G4:8 B4:8 | C5:8 A4:8 | D#5:8 A4:8", v: .85 },
        { i: 'marimba', k: 'mari', so: 1, arp: '0.1.2.3.2.1.2.3. | 3.2.1.2.3.2.1.0.', v: .8 },
        { i: 'baixao', bx: 'R:3 R:3 O:2 R:3 5:3 a:2 | R:3 R:3 O:2 R:2 O:2 5:2 a:2' },
        { i: 'perc', d: { bumbo: 'x..x..x.x..x..x. | x..x..x.x..x....', caixa: '....x..-....x..- | ....x..-....x-.o', ganza: 'x-o-x-o-x-o-x-o-', prato: 'o............... | ................ | ................ | ................' } }]
    },
    B: {
      esc: 'E menor',
      ac: ['C2 | E3 G3 C4 E4', 'D2 | F#3 A3 D4 F#4', 'B1 | F#3 B3 D4 F#4', 'E2 | G3 B3 E4 G4', 'C2 | G3 C4 E4 G4', 'D2 | A3 D4 F#4 A4', 'A2 | A3 C4 E4 G4', 'B1 | A3 B3 D#4 F#4'],
      partes: [
        { i: 'solo', k: 'mel', mel: "G5:8> E5:4 C5:4 | F#5:8> D5:4 A4:4 | D5:6 F#5:2 B5:4> A5:4 | G5:8 r:2 B4:2 E5:2 G5:2 | E5:4 G5:4 C6:6> B5:2 | A5:6 G5:2 F#5:4 D5:4 | E5:4 C5:2 E5:4 G5:2 A5:4 | B5:6> A5:2 F#5:2 D#5:2 r:4" },
        { i: 'cordas', arp: 'c.....d...c..... | c.....d...c...d.', gate: .8, v: .8 },
        { i: 'cordas', k: 'volta', so: 1, mel: "r:8 C5:2 D5:2 E5:4 | r:8 D5:2 E5:2 F#5:4 | r:8 F#4:2 G4:2 D5:4 | B4:8 r:8 | r:8 G4:2 C5:2 E5:4 | r:8 A4:2 D5:2 F#5:4 | r:8 C5:4 E5:4 | D#5:8 B4:8", v: .7 },
        { i: 'violao', arp: '0.1.2.3.2.1.2.1. | 0.1.2.3.2.3.1.2.', v: .9 },
        { i: 'baixao', bx: 'R:4 R:2 5:2 O:4 5:2 a:2' },
        { i: 'perc', d: { bumbo: 'x.....x.x.x..... | x.....x.x.x...o.', caixa: '....x.......x... | ....x.......x..o', ganza: 'o-x-o-x-o-x-o-x-', surdo: 'x.......o.......', prato: 'x............... | ................ | ................ | ................' } }]
    },
    C: {
      esc: 'E menor',
      ac: ['E2 | E3 B3 E4 G4', 'F2 | F3 C4 F4 A4', 'E2 | E3 B3 E4 G4', 'F2 | F3 C4 F4 A4', 'G2 | G3 B3 D4 G4', 'A2 | A3 C#4 E4 A4', 'C2 | G3 C4 E4 G4', 'B1 | F#3 A3 D#4 F#4'],
      partes: [
        { i: 'marimba', k: 'mel', mel: "E4:2' r:1 E4:1' G4:2 r:2 B4:4> A4:2 G4:2 | F4:2' r:1 F4:1' A4:2 r:2 C5:4> B4:2 A4:2 | E4:2' r:1 G4:1' B4:2 r:2 E5:4> D5:2 B4:2 | C5:2' r:1 A4:1' C5:2 r:2 F5:4> E5:2 C5:2 | D5:4 B4:2 D5:4 G5:6> | E5:4 C#5:2 E5:4 A5:6> | G5:4 E5:2 G5:4 C6:6> | B5:4 A5:4 F#5:4 D#5:4", v: 1.1 },
        { i: 'metais', arp: '................ | ................ | ................ | ................ | c.....c.c....... | c.....c.c....... | c.....c...c..... | c...c...c...c...', gate: .7 },
        { i: 'violao', arp: 'bb.b.bb.bb.bd... | bb.b.bb.bb.bd.d.' },
        { i: 'baixao', bx: "R:2 R:1 R:3 r:2 R:4 5:2 a:2" },
        { i: 'perc', d: { bumbo: 'x..x....x..x....', conga: 'o.xo.xo.o.xo.xxo | o.xo.xo.oxx.oxxx', ganza: '--o---o---o---o-', caixa: '................ | ................ | ................ | ............o.oo | ....x.......x... | ....x.......x..o | ....x.......x... | x.o.x.o.x.oox.xx' } }]
    }
  }
};

/* ---- Chefe: dó menor, 12/8. Metais, coro e tímpanos. ---- */
MUSICAS.chefe = {
  bpm: 156, comp: 24, ganho: 0.76, sala: 'grande',
  mix: { metais: [.40, 0, .26], coro: [0.57, 0, .4], cordas: [.32, .2, .3], ostinato: [0.48, -.25, .22], vibra: [.3, .3, .4], baixao: [0.38, 0, .04], perc: [.62, 0, .22] },
  forma: [['A'], ['B'], ['C'], ['A', { mais: ['coroA'], sem: ['cama'] }], ['B', { troca: { coro: 'metais' }, mais: ['sino'] }], ['C', { mais: ['alto'] }]],
  secoes: {
    A: {
      esc: 'C menor',
      ac: ['C2 | G3 C4 Eb4 G4', 'Ab1 | Ab3 C4 Eb4 Ab4', 'F2 | Ab3 C4 F4 Ab4', 'G2 | G3 B3 D4 G4', 'C2 | G3 C4 Eb4 G4', 'Bb1 | G3 Bb3 Eb4 G4', 'Ab1 | Ab3 C4 Eb4 Ab4', 'G1 | G3 B3 D4 F4'],
      partes: [
        { i: 'metais', k: 'mel', mel: "C4:3 D4:3 Ab4:6> G4:12 | C4:3 Eb4:3 C5:6> Bb4:6 Ab4:6 | Ab4:3 Bb4:3 F5:6> Eb5:6 C5:6 | D5:12 B4:6 G4:6 | C5:3 D5:3 Ab5:6> G5:12 | G5:6 F5:3 Eb5:3 Bb4:12 | C5:6 Eb5:6 Ab5:9> G5:3 | F5:6 D5:6 B4:6 r:6" },
        { i: 'ostinato', arp: '0.1.2.1.2.3.2.1.2.1.2.1. | 0.1.2.3.2.1.2.3.2.1.2.1.', gate: .75 },
        { i: 'cordas', k: 'cama', pad: 1, v: .7 },
        { i: 'coro', k: 'coroA', so: 1, mel: "Eb5:12 D5:12 | Eb5:12 C5:12 | C5:12 Ab4:12 | B4:12 D5:12 | Eb5:12 C5:12 | Bb4:12 G4:12 | Ab4:12 C5:12 | B4:12 D5:6 r:6", v: .85 },
        { i: 'baixao', bx: 'R:6 R:4 R:2 R:6 5:4 a:2' },
        { i: 'perc', d: { timpano: 'x.....o...o.x.....o.o.o. | x.....o...o.x.....x.....', bumbo: 'x...........x...........', caixa: '......x...-.......x.-.-. | ......x...-.......x.x.x.', prato: 'x....................... | ........................ | ........................ | ........................' } }]
    },
    B: {
      esc: 'C menor',
      ac: ['Ab1 | Eb3 Ab3 C4 Eb4', 'Bb1 | F3 Bb3 D4 F4', 'G1 | G3 Bb3 D4 G4', 'C2 | G3 C4 Eb4 G4', 'F2 | Ab3 C4 F4 Ab4', 'F2 | Ab3 Db4 F4 Ab4', 'G1 | G3 C4 D4 G4', 'G1 | G3 B3 D4 F4'],
      partes: [
        { i: 'coro', k: 'mel', mel: "C5:12> Eb5:6 C5:6 | D5:12> F5:6 Bb4:6 | D5:9 C5:3 Bb4:12 | C5:6 D5:6 Eb5:6 G5:6 | Ab5:12> G5:6 F5:6 | F5:12 Eb5:6 Db5:6 | C5:12 D5:12 | B4:12 D5:6 r:6" },
        { i: 'cordas', pad: 1 },
        { i: 'ostinato', arp: '0.....1.....2.....1..... | 0.....1.....2.....3.2.1.', gate: .9, v: .9 },
        { i: 'vibra', k: 'sino', so: 1, mel: "r:12 Eb6:6 Ab5:6 | r:12 D6:6 F5:6 | r:12 Bb5:6 G5:6 | r:12 C6:6 Eb6:6 | r:12 C6:6 Ab5:6 | r:12 Db6:6 F5:6 | r:12 G5:6 C6:6 | r:6 D6:6 B5:12", v: .8 },
        { i: 'baixao', bx: 'R:12 R:6 5:6 | R:12 O:6 a:6' },
        { i: 'perc', d: { timpano: 'x.................o.o.o. | x...........o...........', tambor: '....o.....o.....o.....o.', prato: 'o....................... | ........................ | ........................ | ........................' }, v: .85 }]
    },
    C: {
      esc: 'C menor',
      ac: ['C2 | G3 C4 Eb4 G4', 'B1 | G3 B3 D4 G4', 'Bb1 | G3 C4 Eb4 G4', 'A1 | G3 C4 Eb4 G4', 'Ab1 | Ab3 C4 Eb4 G4', 'F2 | Ab3 C4 D4 F4', 'Db2 | Ab3 Db4 F4 Ab4', 'G1 | G3 B3 D4 G4'],
      partes: [
        { i: 'metais', k: 'mel', mel: "G5:9> F5:3 Eb5:6 D5:6 | D5:9> Eb5:3 D5:6 B4:6 | C5:9> D5:3 Eb5:6 G5:6 | G5:9 Eb5:3 C5:12 | Ab5:9> G5:3 Eb5:6 C5:6 | D5:9 F5:3 Ab5:12> | Ab5:6 F5:6 Db5:12 | B4:6 D5:6 G5:12>" },
        { i: 'coro', mel: "Eb4:12 G4:12 | D4:12 G4:12 | Eb4:12 C5:12 | C5:12 Eb4:12 | Eb4:12 G4:12 | F4:12 C5:12 | F4:12 Ab4:12 | D4:12 B4:12", v: .8 },
        { i: 'cordas', k: 'alto', so: 1, mel: "r:6 G5:3 C6:3 G5:12 | r:6 G5:3 B5:3 G5:12 | r:6 G5:3 C6:3 Bb5:12 | r:6 G5:3 Eb6:3 C6:12 | r:6 G5:3 C6:3 Eb6:12 | r:6 Ab5:3 D6:3 C6:12 | r:6 Ab5:3 Db6:3 F6:12 | r:6 G5:3 B5:3 D6:12", v: .7 },
        { i: 'ostinato', arp: '0.1.2.3.2.1.0.1.2.3.2.1.', gate: .75 },
        { i: 'baixao', bx: 'R:4 R:2 R:4 R:2 R:6 O:6' },
        { i: 'perc', d: { timpano: 'x...o.x...o.x...o.x.o.o.', bumbo: 'x.....x.....x.....x.....', caixa: '......x...........x..... | ......x.....-.-.-.x.x.x.', prato: 'x....................... | ........................ | ........................ | ........................' } }]
    }
  }
};

/* ---- Final: dó maior e depois mi bemol, 80 bpm. O tema volta para casa.
        O sinal volta inteiro: o farol (sino) pisca no clímax e, na coda, duas luzes conversam. ---- */
MUSICAS.final = {
  bpm: 80, comp: 16, ganho: 0.65, sala: 'grande',
  mix: { piano: [.66, 0, .28], quente: [.24, 0, .35], flauta: [.38, .1, .35], cordas: [.32, .15, .38], coro: [0.30, -.1, .45], violao: [0.50, -.25, .22], vibra: [.3, .3, .45], kalimba: [.4, -.35, .6], baixo: [.38, 0, .05], perc: [0.69, 0, .25] },
  forma: [['A'], ['B'],
    ['A', { tr: 3, sem: ['mao', 'bx'], mais: ['canto', 'cello', 'arp', 'bx2', 'pc'] }],
    ['B', { tr: 3, mais: ['contra', 'coro', 'pc', 'farol'] }], ['coda']],
  secoes: {
    A: {
      esc: 'C maior',
      ac: ['C2 | C3 E3 G3 B3', 'A1 | C3 E3 G3 B3', 'F2 | C3 E3 G3 A3', 'G2 | D3 F3 G3 C4 ; G2 | D3 F3 G3 B3', 'E2 | D3 G3 B3 D4', 'A1 | E3 G3 C4 E4', 'D2 | D3 F3 A3 C4', 'G2 | D3 F3 A3 C4 ; G2 | D3 F3 G3 B3'],
      partes: [
        { i: 'piano', k: 'mel', mel: "D4:2 E4:2 B4:8> A4:4 | G4:6 A4:2 E4:8 | D4:2 E4:2 C5:8> A4:4 | G4:4 A4:2 G4:2 D4:8 | G4:2 A4:2 E5:8> D5:4 | C5:6 B4:2 A4:8 | F4:2 A4:2 C5:6 B4:2 A4:4 | G4:12 r:4", v: 1.05 },
        { i: 'piano', k: 'mao', arp: '0...1.2...3...2. | 0...1.2...3.2...', v: .55 },
        { i: 'quente', pad: 1, v: .6 },
        { i: 'flauta', k: 'canto', so: 1, mel: "D5:2 E5:2 B5:8> A5:4 | G5:6 A5:2 E5:8 | D5:2 E5:2 C6:8> A5:4 | G5:4 A5:2 G5:2 D5:8 | G4:2 A4:2 E5:8> D5:4 | C5:6 B4:2 A4:8 | F4:2 A4:2 C5:6 B4:2 A4:4 | G4:4 B4:4 D5:4 G5:4", v: .9 },
        { i: 'cordas', k: 'cello', so: 1, mel: "E4:8 G4:8 | E4:8 B3:8 | A3:8 E4:8 | F4:8 G4:4 F4:4 | G4:8 B4:8 | A4:8 G4:4 E4:4 | F4:8 E4:4 D4:4 | F4:8 G4:8", v: .9 },
        { i: 'violao', k: 'arp', so: 1, arp: '0.1.2.3.4.3.2.1. | 0.1.2.3.2.3.2.1.', v: .9 },
        { i: 'baixo', k: 'bx', bx: 'R:16', v: .7 },
        { i: 'baixo', k: 'bx2', so: 1, bx: 'R:6 R:2 5:4 a:4' },
        { i: 'perc', k: 'pc', so: 1, d: { surdo: 'x.....-.o.......', ganza: '--o---o---o---o-', caixaS: '........-....... | ........-.....--' }, v: .8 }]
    },
    B: {
      esc: 'C maior',
      ac: ['F2 | C3 F3 A3 C4', 'E2 | C3 G3 C4 E4', 'D2 | C3 F3 A3 D4', 'G2 | B2 G3 B3 D4', 'A2 | C3 E3 A3 C4', 'G2 | B2 E3 G3 B3', 'F2 | C3 F3 A3 C4 ; G2 | D3 G3 B3 D4', 'C2 | C3 E3 G3 C4 ; Bb2 | D3 F3 Ab3 C4'],
      partes: [
        { i: 'flauta', k: 'mel', mel: "A4:2 B4:2 E5:8> C5:4 | G4:2 C5:2 G5:8> E5:4 | F5:6 E5:2 D5:4 A4:4 | B4:6 D5:2 G5:8> | A5:6> G5:2 E5:8 | G5:6 E5:2 B4:8 | C5:4 F5:4 E5:2 D5:6 | C5:12 r:4" },
        { i: 'cordas', pad: 1, v: .8 },
        { i: 'cordas', k: 'contra', so: 1, mel: "C5:8 A4:8 | E4:8 C5:8 | A4:8 F4:8 | G4:8 B4:8 | E5:8 C5:8 | B4:8 G4:8 | A4:8 B4:8 | G4:8 F4:8", v: .8 },
        { i: 'coro', k: 'coro', so: 1, mel: "A4:16 | G4:16 | A4:16 | G4:16 | E4:16 | G4:16 | A4:8 B4:8 | G4:16", v: 1 },
        { i: 'violao', arp: '0.1.2.3.4.3.2.1. | 0.1.2.3.2.1.2.3.', v: .85 },
        { i: 'piano', arp: '....7...5....... | ....7.....5.6...', v: .5 },
        { i: 'vibra', k: 'farol', so: 1, mel: "r:16 | G5:2 G5:2 G5:12> | r:16 | G5:2 G5:2 G5:12> | r:16 | G5:2 G5:2 G5:12> | r:16 | G5:2 G5:2 G5:12>", v: 1.1 },
        { i: 'baixo', bx: 'R:6 R:2 5:4 a:4' },
        { i: 'perc', d: { surdo: 'x.....-.o.......', ganza: '--o---o---o---o-', caixaS: '................ | ................ | ................ | ............--oo' }, v: .8 },
        { i: 'perc', k: 'pc', so: 1, d: { caixaS: '....o.......o... | ....o.......o..-', prato: 'o............... | ................ | ................ | ................' }, v: .8 }]
    },
    coda: {
      esc: 'Eb maior',
      ac: ['Ab2 | C3 Eb3 G3 Bb3', 'Eb2 | Bb2 Eb3 G3 D4', 'F2 | C3 Eb3 Ab3 C4', 'Bb2 | D3 F3 Ab3 C4', 'Ab2 | C3 Eb3 G3 Bb3', 'Eb2 | Bb2 Eb3 G3 D4', 'F2 | C3 Eb3 Ab3 C4', 'G2 | D3 F3 A3 C4 ; G2 | D3 F3 G3 B3'],
      partes: [
        { i: 'vibra', mel: "Bb5:2 Bb5:2 Bb5:12> | r:16 | F5:2 G5:2 D6:12> | r:16 | Bb5:2 Bb5:2 Bb5:12> | r:16 | F5:2 G5:2 D6:6> C6:6 | r:8 B5:8", v: 1.1 },
        { i: 'kalimba', mel: "r:16 | G4:2 G4:2 G4:12> | r:16 | C5:2 D5:2 Ab5:8> G5:4 | r:16 | G4:2 G4:2 G4:12> | r:16 | r:16" },
        { i: 'quente', pad: 1, v: .9 },
        { i: 'piano', arp: '0...1.2...3..... | 0...1.2...3...2.', v: .55 },
        { i: 'baixo', bx: 'R:16', v: .7 }]
    }
  }
};

/* ================================================================ vinhetas */
const VINHETAS = {
  vitoria: {
    bpm: 132, comp: 16, ganho: 0.72, sala: 'grande', mix: { metais: [.40, 0, .25], vibra: [.36, .3, .35], violao: [.46, -.2, .15], cordas: [.3, .1, .3], baixo: [.4, 0, .05], perc: [.6, 0, .2] }, forma: [['A']],
    secoes: { A: { esc: 'D maior', ac: ['G2 | G3 B3 D4 F#4 ; A2 | G3 A3 C#4 E4', 'D2 | F#3 A3 D4 E4'], partes: [
      { i: 'metais', mel: "E4:2 F#4:2 C#5:6> B4:2 A4:4 | D5:12> r:4" }, { i: 'vibra', mel: "E5:2 F#5:2 C#6:6 B5:2 A5:4 | D6:4 F#6:8 r:4", v: .9 },
      { i: 'violao', arp: 'b.c.c.c.b.c.c.c. | b.0123..........' }, { i: 'cordas', pad: 1 }, { i: 'baixo', bx: 'R:4 R:4 | R:12 r:4' },
      { i: 'perc', d: { surdo: 'x...x...x...x.x. | x...............', ganza: 'x-o-x-o-x-o-xxxx | ................', prato: '................ | x...............' } }] } }
  },
  derrota: {
    bpm: 72, comp: 16, ganho: 0.8, sala: 'grande', mix: { piano: [.7, 0, .35], cordas: [.34, .1, .4], baixo: [.4, 0, .05] }, forma: [['A']],
    secoes: { A: { esc: 'D menor', ac: ['Bb1 | F3 Bb3 D4 ; A1 | E3 A3 C#4', 'D2 | D3 A3 E4'], partes: [
      { i: 'piano', mel: "E4:2 F4:2 C5:4> A4:2 F4:2 E4:4 | D4:12 r:4" }, { i: 'cordas', pad: 1, v: .9 }, { i: 'baixo', bx: 'R:8 | R:12 r:4' }] } }
  },
  nivel: {
    bpm: 140, comp: 16, ganho: 1.05, sala: 'pequena', mix: { vibra: [.42, .1, .3], kalimba: [.5, -.2, .25], cordas: [.26, 0, .3] }, forma: [['A']],
    secoes: { A: { esc: 'D maior', ac: ['D3 | F#3 A3 D4 E4'], partes: [
      { i: 'kalimba', mel: "A4:1 B4:1 F#5:2> E5:2 A5:2 D6:8" }, { i: 'vibra', mel: "r:6 F#5:2 A5:2 F#6:6", v: .8 }, { i: 'cordas', pad: 1, v: .7 }] } }
  },
  evolucao: {
    bpm: 120, comp: 16, ganho: 0.8, sala: 'grande', mix: { harpa: [.5, -.2, .3], metais: [.36, 0, .28], coro: [.36, 0, .4], vibra: [.38, .3, .4], cordas: [.3, .1, .3], baixao: [.34, 0, .05], perc: [.6, 0, .25] }, forma: [['A']],
    secoes: { A: { esc: 'E maior', ac: ['D3 | F#3 A3 D4 ; E3 | G#3 B3 E4 ; F#3 | A#3 C#4 F#4 ; A3 | C#4 E4 A4', 'B2 | F#3 B3 D#4 F#4', 'B2 | F#3 B3 D#4 F#4'], partes: [
      { i: 'vibra', mel: "E4:1 F#4:1 B4:2 F#4:1 G#4:1 C#5:2 G#4:1 A#4:1 D#5:2 B4:1 C#5:1 G#5:2 | F#5:2 B5:2 D#6:12> | r:16" }, { i: 'metais', mel: "r:16 | B4:2 C#5:2 G#5:6> F#5:6 | F#5:12 r:4" },
      { i: 'harpa', arp: '0.1.0.1.0.1.0.1. | 01230123456745.. | ................', v: .9 }, { i: 'cordas', pad: 1 }, { i: 'coro', mel: "r:16 | D#5:16 | D#5:12 r:4" }, { i: 'baixao', bx: 'R:4 | R:16 | R:12 r:4' },
      { i: 'perc', d: { tambor: 'x...x...x...x.xx | x............... | ................', prato: '................ | x............... | ................', ganza: '----oooo----xxxx | ................ | ................' } }] } }
  },
  novoParceiro: {
    bpm: 96, comp: 16, ganho: 0.72, sala: 'grande', mix: { violao: [.5, -.2, .2], flauta: [.42, .1, .35], cordas: [.3, .1, .35], kalimba: [.5, .3, .3], baixo: [.4, 0, .05], perc: [.5, 0, .2] }, forma: [['A']],
    secoes: { A: { esc: 'D maior', ac: ['G2 | F#3 B3 D4 ; A2 | G3 C#4 E4', 'D2 | F#3 A3 D4 E4'], partes: [
      { i: 'flauta', mel: "E4:2 F#4:2 C#5:6> B4:2 A4:2 C#5:2 | D5:12 r:4" }, { i: 'kalimba', mel: "r:8 E5:2 G5:2 A5:4 | F#5:2 A5:2 E6:4 D6:8", v: .8 }, { i: 'violao', arp: 'b.0.1.2.b.0.1.2. | b.0.1.2.3.......' },
      { i: 'cordas', pad: 1, v: .8 }, { i: 'baixo', bx: 'R:8 | R:12 r:4' }, { i: 'perc', d: { ganza: 'o--xo--xo--xo-x- | ................', surdo: '-...x...-...x... | x...............' } }] } }
  },
  item: {
    bpm: 132, comp: 8, ganho: 0.8, sala: 'pequena', mix: { kalimba: [.62, 0, .3], vibra: [.3, .2, .35] }, forma: [['A']],
    secoes: { A: { esc: 'D maior', ac: ['D3 | F#3 A3 D4'], partes: [{ i: 'kalimba', mel: "A5:1 B5:1 F#6:2> E6:4" }, { i: 'vibra', mel: "r:2 D6:6", v: .7 }] } }
  }
};

/* ================================================================ Capítulo 2 (inserido por poe_musica2.py)
   Só usa amostras que o Capítulo 1 já calcula: nada novo para o Worker e nenhuma sala nova. */

/* ---- Beira-Funda: fá maior, 80 bpm. Janta e novela: clarineta contando o dia, violão embaixo da voz;
        em B a sanfona faz a cena dramática da novela; em C a kalimba pisca o sinal e a clarineta responde da mesa. ---- */
MUSICAS.funda = {
  bpm: 80, comp: 16, ganho: 0.76, sala: 'pequena', gingado: .1, regiao: 1,
  mix: { clarineta: [.36, .1, .24], sanfona: [.32, .15, .28], kalimba: [.54, .25, .28], violao: [.50, -.18, .18], quente: [.30, 0, .3], baixo: [.40, 0, .04], perc: [.52, 0, .14] },
  forma: [['A'], ['B'], ['A', { troca: { clarineta: 'kalimba' }, mais: ['resp'] }], ['C']],
  secoes: {
    A: {
      esc: 'F maior',
      ac: ['F2 | A3 C4 E4', 'D3 | F3 A3 C4', 'G2 | F3 Bb3 D4', 'C3 | F3 Bb3 D4 ; C3 | E3 Bb3 D4', 'A2 | G3 C4 E4', 'D3 | F#3 A3 C4', 'Bb2 | F3 Bb3 D4 ; Bb2 | G3 Db4 F4', 'C3 | F3 A3 D4 ; C3 | E3 Bb3 D4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "G4:2 A4:2 E5:6> D5:2 C5:4 | A4:6 C5:2 F4:8 | F4:2 G4:2 D5:6> C5:2 Bb4:4 | A4:4 G4:4 E4:4 r:4 | G4:2 A4:2 E5:6> D5:2 C5:4 | A4:4 D5:4 C5:2 A4:6 | Bb4:4 D5:4 Db5:4 Bb4:4 | A4:4 G4:8 r:4" },
        { i: 'sanfona', k: 'resp', so: 1, mel: "r:16 | r:8 C5:4 A4:4 | r:16 | r:8 Bb4:4 C5:4 | r:16 | r:8 F#4:4 A4:4 | r:16 | r:8 E4:4 G4:4", v: .7 },
        { i: 'violao', arp: 'b..0..1.b..2..1. | b..1..2.b..0.1..' },
        { i: 'baixo', bx: 'R:10 5:4 a:2' },
        { i: 'perc', d: { ganza: '....-.......-.-.', surdo: 'o.........-.....' } }]
    },
    B: {
      esc: 'D menor',
      ac: ['D3 | F3 A3 D4', 'C#3 | E3 G3 A3', 'C3 | F3 A3 D4', 'B2 | F3 G3 D4', 'Bb2 | F3 A3 D4', 'A2 | F3 A3 C4', 'G2 | F3 Bb3 D4', 'C3 | E3 G3 Bb3'],
      partes: [
        { i: 'sanfona', k: 'mel', mel: "A4:2 D5:2 F5:8> E5:4 | E5:4 C#5:4 A4:8 | A4:2 D5:2 F5:6> G5:2 A5:4 | G5:6 F5:2 D5:8 | D5:2 E5:2 A5:8> G5:4 | F5:6 C5:2 A4:8 | Bb4:4 D5:4 F5:4 D5:4 | E5:4 D5:4 C5:4 r:4" },
        { i: 'quente', pad: 1, v: .7 },
        { i: 'violao', arp: 'b...0.1.2...1... | b...0.1.2.....1.', v: .9 },
        { i: 'baixo', bx: 'R:12 a:4' },
        { i: 'perc', d: { surdo: 'o...............', ganza: '....-.......-...' }, v: .8 }]
    },
    C: {
      esc: 'F maior',
      ac: ['Bb2 | F3 A3 D4', 'C3 | E3 Bb3 D4', 'A2 | G3 C4 E4', 'D3 | F3 A3 C4', 'G2 | F3 Bb3 D4', 'C3 | E3 Bb3 D4', 'F2 | E3 A3 C4', 'C3 | F3 Bb3 D4 ; C3 | E3 Bb3 D4'],
      partes: [
        { i: 'kalimba', mel: "F5:2 F5:2 A5:8> r:4 | r:16 | E5:2 E5:2 G5:8> r:4 | r:16 | D5:2 D5:2 F5:8> r:4 | r:16 | G5:2 A5:2 E6:8> r:4 | r:16" },
        { i: 'clarineta', mel: "r:16 | r:4 D5:4 C5:4 Bb4:4 | r:16 | r:4 C5:4 A4:4 F4:4 | r:16 | r:4 Bb4:4 D5:4 G4:4 | r:8 C5:4 A4:4 | G4:12 r:4", v: .9 },
        { i: 'violao', arp: 'b..0..1.b..2..1. | b..1..2.b.0.1.2.' },
        { i: 'baixo', bx: 'R:10 5:4 a:2' },
        { i: 'perc', d: { ganza: '....-.......-.-.', surdo: 'o.........-.....', aro: '................ | ......-...-.....' } }]
    }
  }
};

/* ---- Varal Suspenso: compasso de três, 72 bpm. Acordes abertos, quase sem terça: não são alegres nem tristes,
        por isso servem ao varal lavado e ao varal escuro. Sinos longe e harpa balançando na corda. ---- */
MUSICAS.varal = {
  bpm: 72, comp: 12, ganho: 0.88, sala: 'grande', regiao: 1, eco: { t: 6, volta: .34 },
  mix: { vibra: [.44, .3, .5, .35], ocarina: [.23, -.1, .42, .12], harpa: [.62, -.3, .38, .1], vidro: [.30, 0, .45], baixo: [.34, 0, .08], perc: [.5, .2, .4] },
  forma: [['A'], ['B'], ['C'], ['A', { mais: ['longe'] }]],
  secoes: {
    A: {
      esc: 'G lidio',
      ac: ['G2 | F#3 A3 D4', 'A2 | E3 A3 D4', 'B2 | F#3 A3 E4', 'D3 | E3 A3 D4', 'E2 | F#3 B3 D4', 'A2 | E3 G3 D4', 'G2 | F#3 A3 D4', 'A2 | E3 B3 D4'],
      partes: [
        { i: 'vibra', mel: "A5:2 B5:2 F#6:8> | r:4 E6:4 D6:4 | A5:2 B5:2 F#6:6> E6:2 | r:4 D6:8 | B5:2 D6:2 F#6:8> | E6:4 B5:8 | A5:2 B5:2 F#6:8> | E6:10 r:2" },
        { i: 'ocarina', k: 'longe', so: 1, mel: "r:12 | A4:6 D5:6 | r:12 | E5:6 A4:6 | r:12 | G4:6 B4:6 | r:12 | B4:4 A4:6 r:2", v: .85 },
        { i: 'vidro', pad: 1, v: .8 },
        { i: 'harpa', arp: '0...1...2... | 0.......1...' },
        { i: 'baixo', bx: 'R:12', v: .8 }]
    },
    B: {
      esc: 'B menor',
      ac: ['B2 | F#3 A3 D4', 'A2 | E3 A3 C#4', 'G2 | F#3 B3 D4', 'F#2 | E3 A3 C#4', 'E2 | G3 B3 D4', 'F#2 | E3 A3 C#4', 'G2 | F#3 B3 D4', 'A2 | E3 A3 D4'],
      partes: [
        { i: 'ocarina', k: 'mel', mel: "F#4:4 B4:2 D5:6> | C#5:6 A4:6 | B4:4 D5:2 F#5:6> | E5:6 C#5:6 | B4:2 D5:2 G5:4> F#5:4 | E5:4 C#5:2 A4:6 | B4:4 D5:4 F#4:4 | A4:9 r:3" },
        { i: 'vidro', mel: "F#4:12 | E4:12 | D4:12 | C#4:12 | D4:12 | E4:12 | F#4:12 | E4:12", v: .9 },
        { i: 'vidro', mel: "A3:12 | A3:12 | F#3:12 | A3:12 | G3:12 | A3:12 | B3:12 | A3:12", v: .7 },
        { i: 'harpa', arp: '0.1.2.4.2.1. | 0.1.2...1...' },
        { i: 'baixo', bx: 'R:10 5:2 | R:12', v: .9 },
        { i: 'perc', d: { ganza: '........-... | ............' } }]
    },
    C: { // só corda e sinos conversando
      esc: 'G lidio',
      ac: ['E2 | F#3 B3 D4', 'G2 | F#3 B3 D4', 'D3 | F#3 A3 E4', 'A2 | E3 B3 D4', 'E2 | F#3 B3 D4', 'G2 | F#3 A3 D4', 'B2 | F#3 A3 E4', 'A2 | E3 G3 D4'],
      partes: [
        { i: 'vibra', mel: "D6:2 D6:2 B5:8> | r:12 | A5:2 A5:2 E6:8> | r:12 | D6:2 D6:2 F#6:8> | r:12 | A5:2 B5:2 F#6:4> E6:4 | r:12" },
        { i: 'harpa', k: 'mel', mel: "r:12 | r:2 B4:2 D5:2 F#5:6> | r:12 | r:2 B4:2 D5:2 E5:6> | r:12 | r:2 A4:2 D5:2 A5:6> | r:12 | G5:4 E5:2 B4:6" },
        { i: 'harpa', arp: '0.....2.....', v: .8 },
        { i: 'vidro', mel: "F#4:12 | D4:12 | E4:12 | D4:12 | F#4:12 | D4:12 | E4:12 | D4:12" },
        { i: 'baixo', bx: 'R:12', v: .8 }]
    }
  }
};

/* ---- Remanso da Luz Velha: si bemol maior, 52 bpm. Quase parado: cama morna, piano que lembra uma frase
        e deixa a água terminar. Sem percussão. ---- */
MUSICAS.remanso = {
  bpm: 52, comp: 16, ganho: 0.78, sala: 'grande', regiao: 1, eco: { t: 4, volta: .3 },
  mix: { piano: [.60, -.05, .42, .1], quente: [.40, 0, .4], vibra: [.32, .3, .5, .25], harpa: [.50, -.25, .45, .2], baixo: [.32, 0, .06] },
  forma: [['A'], ['B'], ['C']],
  secoes: {
    A: {
      esc: 'Bb maior',
      ac: ['Bb2 | F3 A3 D4', 'G2 | F3 Bb3 D4', 'Eb3 | G3 Bb3 D4', 'F2 | G3 C4 Eb4', 'D3 | F3 A3 C4', 'G2 | F3 Bb3 D4', 'C3 | Eb3 G3 Bb3', 'F2 | Eb3 G3 C4'],
      partes: [
        { i: 'piano', mel: "C4:2 D4:2 A4:12> | r:4 G4:4 F4:8 | C4:2 D4:2 Bb4:12> | r:4 A4:4 G4:8 | D4:2 F4:2 C5:12> | r:4 Bb4:4 D4:8 | Eb4:2 G4:2 D5:8> C5:4 | G4:12 r:4" },
        { i: 'quente', pad: 1 },
        { i: 'baixo', bx: 'R:16', v: .8 }]
    },
    B: {
      esc: 'Bb maior',
      ac: ['Eb3 | G3 Bb3 D4', 'D3 | F3 Bb3 D4', 'C3 | Eb3 G3 Bb3 D4', 'Bb2 | D3 F3 C4', 'Ab2 | Eb3 G3 C4', 'G2 | D3 F3 Bb3', 'C3 | Eb3 G3 Bb3', 'F2 | Eb3 A3 C4'],
      partes: [
        { i: 'vibra', mel: "r:4 G5:4 D5:8 | r:8 F5:8 | r:4 D5:4 G5:8 | r:16 | r:4 G5:4 C6:8 | r:8 D6:8 | r:4 Bb5:4 G5:8 | r:16" },
        { i: 'piano', mel: "G4:16 | F4:8 D4:8 | G4:16 | C4:4 D4:12 | C4:2 Eb4:2 G4:12> | F4:8 D4:8 | Eb4:4 G4:4 Bb4:8 | A4:12 r:4", v: .8 },
        { i: 'quente', pad: 1 },
        { i: 'baixo', bx: 'R:16', v: .8 }]
    },
    C: {
      esc: 'Bb maior',
      ac: ['Bb2 | F3 A3 D4', 'Eb3 | G3 Bb3 D4', 'Bb2 | F3 A3 D4', 'F2 | G3 C4 Eb4'],
      partes: [
        { i: 'harpa', mel: "C5:2 D5:2 A5:12> | r:16 | C5:2 D5:2 A5:4> G5:8 | r:16" },
        { i: 'piano', mel: "r:16 | r:4 Bb3:2 D4:2 G4:8 | r:16 | r:4 C4:4 Eb4:8", v: .7 },
        { i: 'quente', pad: 1 },
        { i: 'baixo', bx: 'R:16', v: .8 }]
    }
  }
};

/* ---- Boca da Subida: ré dórico, 84 bpm. O baixo não sai do ré, segurando a água; a harpa só sobe.
        Coro com o motivo esticado; em B o baixo enfim anda, mas a frase termina perguntando. ---- */
MUSICAS.subida = {
  bpm: 84, comp: 16, ganho: 0.90, sala: 'grande', regiao: 1, eco: { t: 6, volta: .3 },
  mix: { coro: [.42, -.05, .42], cordas: [.30, .1, .4], harpa: [.54, -.25, .36, .12], vibra: [.34, .3, .45, .3], quente: [.32, 0, .35], baixo: [.38, 0, .05], perc: [.66, 0, .35] },
  forma: [['A'], ['C'], ['B'], ['A', { mais: ['passos'], troca: { coro: 'cordas' } }]],
  secoes: {
    A: {
      esc: 'D dorico',
      ac: ['D2 | F3 A3 E4', 'D2 | G3 B3 D4', 'D2 | F3 A3 C4', 'D2 | E3 G3 C4', 'D2 | F3 A3 E4', 'D2 | G3 B3 E4', 'Bb2 | F3 A3 D4', 'A2 | E3 A3 D4'],
      partes: [
        { i: 'coro', k: 'mel', mel: "E4:4 F4:4 C5:8> | B4:12 r:4 | E4:4 F4:4 A4:8> | G4:12 r:4 | E4:4 F4:4 C5:8> | B4:8 D5:8 | C5:8 A4:8 | A4:12 r:4" },
        { i: 'quente', pad: 1, v: .7 },
        { i: 'harpa', arp: '0...1...2...4... | 0...1...2...5...' },
        { i: 'baixo', bx: 'R:16', v: .9 },
        { i: 'perc', k: 'passos', so: 1, d: { tambor: 'o.-.............', gota: '..........-..... | ................' }, v: .8 }]
    },
    C: { // a água presa: pingos e sinos
      esc: 'D dorico',
      ac: ['D2 | E3 A3 D4', 'D2 | F3 A3 C4', 'D2 | E3 G3 C4', 'D2 | F3 A3 D4', 'D2 | G3 B3 D4', 'D2 | F3 A3 C4', 'C3 | E3 G3 B3', 'A2 | E3 G3 D4'],
      partes: [
        { i: 'vibra', mel: "r:8 E5:2 F5:2 C6:4> | r:4 A5:12 | r:8 D5:2 E5:2 B5:4> | r:4 A5:12 | r:8 G5:2 A5:2 E6:4> | r:4 C6:12 | r:8 B5:2 G5:2 E5:4 | r:4 D5:12" },
        { i: 'quente', pad: 1, v: .85 },
        { i: 'harpa', arp: '0.......1....... | 0.......2.......', v: .8 },
        { i: 'baixo', bx: 'R:16', v: .8 },
        { i: 'perc', d: { gota: '......-......... | ............-...' }, v: .8 }]
    },
    B: {
      esc: 'D dorico',
      ac: ['F2 | F3 A3 C4', 'G2 | G3 B3 D4', 'A2 | E3 A3 C4', 'C3 | E3 G3 C4', 'D3 | F3 A3 D4', 'G2 | G3 B3 D4', 'Bb2 | F3 A3 D4', 'A2 | E3 A3 D4 ; A2 | E3 G3 C#4'],
      partes: [
        { i: 'cordas', k: 'mel', mel: "A4:4 C5:4 G5:8> | D5:12 r:4 | C5:4 E5:4 B5:8> | G5:12 r:4 | F5:4 E5:4 D5:4 A4:4 | B4:8 D5:8 | C5:4 D5:4 F5:8> | E5:12 r:4" },
        { i: 'coro', mel: "r:16 | G4:8 B4:8 | r:16 | C5:8 G4:8 | r:16 | G4:16 | r:16 | A4:8 G4:8", v: .7 },
        { i: 'harpa', arp: '0..1..2..4..5... | 0..1..2..4......' },
        { i: 'baixo', bx: 'R:12 a:4' },
        { i: 'perc', d: { tambor: 'o.-.............', surdo: '........-.......' }, v: .8 }]
    }
  }
};

/* ---- Ninambá: compasso de três, 104 bpm. Canção de ninar que ninguém deixa terminar.
        O andamento do motor é fixo, então quem acelera é a escrita: em A cada tempo vale 4 semicolcheias, em B vale 3
        e em C vale 2 (o dobro da velocidade). D é o bocejo no meio da correria; E é o desabafo. ---- */
MUSICAS.ninamba = {
  bpm: 104, comp: 12, ganho: 0.97, sala: 'pequena',
  mix: { kalimba: [.62, .1, .25], clarineta: [.38, -.05, .24], vibra: [.40, .3, .35], pizz: [.60, -.2, .22], marimba: [.55, .2, .2], cordas: [.32, .15, .3], harpa: [.5, -.3, .3], baixo: [.46, 0, .04], perc: [.72, 0, .15] },
  forma: [['A'], ['B'], ['C'], ['D'], ['E'], ['A', { troca: { kalimba: 'vibra' }, mais: ['colo'] }], ['B', { troca: { clarineta: 'marimba' } }], ['D']],
  secoes: {
    A: {
      esc: 'G maior',
      ac: ['G2 | G3 B3 D4', 'D3 | F#3 C4 D4', 'G2 | G3 B3 E4', 'D3 | F#3 A3 C4', 'E3 | G3 B3 D4', 'A2 | G3 C4 E4', 'D3 | F#3 A3 C4', 'G2 | G3 B3 D4'],
      partes: [
        { i: 'kalimba', k: 'mel', mel: "A4:2 B4:2 F#5:6> E5:2 | D5:4 C5:2 A4:6 | A4:2 B4:2 G5:6> E5:2 | D5:3 r:2 A4:2 F#4:5 | G4:2 B4:2 F#5:6> E5:2 | E5:4 C5:2 A4:6 | A4:3 r:1 F#4:3 r:1 A4:1 C5:3 | B4:8 r:4" },
        { i: 'cordas', k: 'colo', so: 1, mel: "D4:12 | F#4:12 | E4:12 | C4:12 | B3:12 | C4:12 | F#4:12 | D4:12", v: .8 },
        { i: 'pizz', arp: '....d...d... | ....d...d... | ....d...d... | ....d....d.. | ....d...d... | ....d...d... | ....d.....d. | ....d.......' },
        { i: 'baixo', bx: 'R:8 r:4' },
        { i: 'perc', d: { surdo: 'o...........', ganza: '....-...-...' }, v: .8 }]
    },
    B: { // oito compassos de nove semicolcheias escritos dentro de seis de doze
      esc: 'G menor',
      ac: ['G2 | G3 Bb3 D4 ; G2 | G3 Bb3 D4 ; G2 | G3 Bb3 D4 ; D3 | F#3 A3 C4', 'D3 | F#3 A3 C4 ; D3 | F#3 A3 C4 ; G2 | G3 Bb3 D4 ; G2 | G3 Bb3 D4', 'G2 | G3 Bb3 D4 ; D3 | F#3 A3 C4 ; D3 | F#3 A3 C4 ; D3 | F#3 A3 C4',
        'Eb3 | G3 Bb3 D4 ; Eb3 | G3 Bb3 D4 ; Eb3 | G3 Bb3 D4 ; C3 | G3 C4 Eb4', 'C3 | G3 C4 Eb4 ; C3 | G3 C4 Eb4 ; D3 | F#3 A3 C4 ; D3 | F#3 A3 C4', 'D3 | F#3 A3 C4 ; G2 | G3 Bb3 D4 ; G2 | G3 Bb3 D4 ; G2 | G3 Bb3 D4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "A4:2 Bb4:1 F5:4> Eb5:2 D5:3 | C5:2 A4:4 A4:2 Bb4:1 G5:3> | D5:3 D5:3 A4:2 F#4:4 | G4:2 Bb4:1 F5:4> Eb5:2 Eb5:3 | C5:2 G4:4 A4:2 C5:1 Eb5:3> | D5:3 Bb4:5 r:4" },
        { i: 'pizz', arp: '...d..d..... | d..d.....d.. | d.....d..d.. | ...d..d..... | d..d.....d.. | d.....d..d..' },
        { i: 'baixo', mel: "G2:4 r:5 D3:3 | r:6 G2:4 r:2 | r:3 D3:4 r:5 | Eb3:4 r:5 C3:3 | r:6 D3:4 r:2 | r:3 G2:3 D3:3 G2:3" },
        { i: 'perc', d: { surdo: 'o........o.. | ......o..... | ...o........', ganza: '...-..-..... | -..-.....-.. | -.....-..-..', madeira: '............ | ............ | ............ | ............ | ............ | ......o..o..' } }]
    },
    C: { // todos os filhotes acordados
      esc: 'G menor',
      ac: ['G2 | G3 Bb3 D4 ; F#2 | F#3 A3 D4', 'G2 | G3 Bb3 D4 ; C3 | G3 C4 Eb4', 'G2 | G3 Bb3 D4 ; D3 | F#3 A3 C4', 'Eb3 | G3 Bb3 Eb4 ; F2 | F3 A3 C4', 'C3 | G3 C4 Eb4 ; G2 | G3 Bb3 D4', 'C3 | G3 C4 Eb4 ; D3 | F#3 A3 C4', 'Eb3 | G3 Bb3 Eb4 ; A2 | G3 C4 Eb4', 'D3 | F#3 A3 C4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "A4:1 Bb4:1 F5:3> D5:1 D5:2 A4:2' A4:2' | A4:1 Bb4:1 G5:3> D5:1 Eb5:2 C5:2' G4:2' | A4:1 Bb4:1 F5:3> D5:1 C5:2 A4:2' F#4:2' | G4:1 Bb4:1 Eb5:3> D5:1 C5:2 A4:2 F4:2 | G4:1 C5:1 Eb5:3> D5:1 Bb4:2 G4:2' G4:2' | G4:1 C5:1 G5:3> Eb5:1 D5:2 C5:2 A4:2 | Bb4:2 Eb5:2 G5:2 A5:2 G5:2 Eb5:2 | F#5:2' r:1 D5:2' r:1 C5:2' r:4" },
        { i: 'vibra', mel: "r:12 | r:6 G5:1' C6:1' Eb6:4 | r:12 | r:6 A5:1' C6:1' F5:4 | r:12 | r:6 A5:1' C6:1' D6:4 | r:12 | r:8 A5:1' D6:3", v: .7 },
        { i: 'marimba', arp: '..d.d...d.d. | ..d.d...d.d. | ..d.d...d.d. | ..d.d...d.d. | ..d.d...d.d. | ..d.d...d.d. | ..d.d...d.d. | ..d.........', v: .9 },
        { i: 'baixo', bx: 'R:4 r:2 R:4 r:2' },
        { i: 'perc', d: { surdo: 'o.....o.....', ganza: '..-.-...-.-.', madeira: 'o........... | ......o..o.. | o........... | ........x.o.' } }]
    },
    D: { // tropeça, boceja, pede desculpa
      esc: 'G menor',
      ac: ['C3 | G3 C4 Eb4', 'A2 | G3 C4 Eb4', 'D3 | G3 C4 D4', 'D3 | F#3 C4 D4'],
      partes: [
        { i: 'clarineta', mel: "G4:4 C5:8> | r:2 Eb5:6> C5:4 | D5:9> r:3 | r:6 C5:1' r:2 A4:3" },
        { i: 'cordas', pad: 1, v: .75 },
        { i: 'kalimba', mel: "r:12 | r:12 | r:6 D5:1' D5:1' A5:4 | r:12", v: .7 },
        { i: 'baixo', bx: 'R:12', v: .8 }]
    },
    E: {
      esc: 'G maior',
      ac: ['C3 | G3 B3 E4', 'C3 | G3 A3 Eb4', 'B2 | G3 B3 D4', 'E3 | G#3 B3 D4', 'A2 | G3 C4 E4', 'C3 | G3 A3 Eb4', 'D3 | G3 B3 D4', 'D3 | F#3 C4 D4'],
      partes: [
        { i: 'clarineta', k: 'mel', mel: "E5:6> D5:2 B4:4 | Eb5:8 C5:4 | D5:6 B4:2 G4:4 | D5:6> E5:2 B4:4 | C5:4 E5:4 G5:4> | Eb5:6 C5:6 | B4:4 D5:4 G4:4 | A4:9 r:3" },
        { i: 'cordas', pad: 1, v: .8 },
        { i: 'harpa', arp: '0.1.2.4.2.1. | 0.1.2.4.....' },
        { i: 'baixo', bx: 'R:8 5:4' },
        { i: 'perc', d: { surdo: 'o...........', ganza: '........-...' }, v: .8 }]
    }
  }
};

/* ---- Tracolha: ré menor, 66 bpm. Passo de quem carrega uma porta. Começa só no piano,
        o coro entra em B, e em C o tema abre em ré maior por quatro compassos antes de pesar de novo. ---- */
MUSICAS.tracolha = {
  bpm: 66, comp: 16, ganho: 0.92, sala: 'grande',
  mix: { piano: [.66, -.05, .32], coro: [.46, 0, .42], metais: [.26, .08, .34], cordas: [.32, .15, .38], quente: [.34, 0, .35], harpa: [.46, -.3, .35], baixo: [.46, 0, .05], perc: [.70, 0, .26] },
  forma: [['A'], ['B'], ['C']],
  secoes: {
    A: {
      esc: 'D menor',
      ac: ['D2 | F3 A3 E4', 'Bb1 | F3 A3 D4', 'G2 | F3 Bb3 D4', 'A2 | E3 G3 C#4', 'D2 | F3 A3 E4', 'F2 | F3 A3 C4', 'Bb1 | F3 Bb3 D4', 'A1 | E3 A3 D4 ; A1 | E3 G3 C#4'],
      partes: [
        { i: 'piano', k: 'mel', mel: "E4:2 F4:2 C5:8> Bb4:4 | A4:8 F4:8 | G4:2 Bb4:2 F5:8> D5:4 | E5:12 r:4 | E4:2 F4:2 C5:6> D5:2 E5:4 | F5:8 C5:8 | D5:4 Bb4:4 F4:8 | E4:12 r:4" },
        { i: 'quente', pad: 1, v: .9 },
        { i: 'baixo', bx: 'R:8 R:6 a:2 | R:16' },
        { i: 'perc', d: { tambor: 'o.......-....... | o...............' } }]
    },
    B: {
      esc: 'D menor',
      ac: ['G2 | Bb3 D4 F4', 'C2 | G3 Bb3 E4', 'F2 | F3 A3 C4', 'Bb1 | F3 A3 D4', 'G2 | G3 Bb3 D4', 'E2 | G3 Bb3 D4', 'A1 | E3 A3 D4', 'A1 | E3 G3 C#4'],
      partes: [
        { i: 'coro', k: 'mel', mel: "D5:6> Bb4:2 G4:8 | E4:4 G4:4 C5:8> | A4:6 G4:2 F4:8 | F4:4 A4:4 D5:8> | Bb4:6 A4:2 G4:8 | Bb4:4 D5:4 E5:8> | D5:12 A4:4 | C#5:12 r:4" },
        { i: 'cordas', pad: 1, v: .85 },
        { i: 'harpa', arp: '0...1...2...1... | 0...1...2...4...' },
        { i: 'baixo', bx: 'R:8 R:4 5:4 | R:12 a:4' },
        { i: 'perc', d: { tambor: 'o.......o....... | o.......o.....-.', timpano: '................ | ................ | ................ | ............-.o.' } }]
    },
    C: {
      esc: 'D maior',
      ac: ['D2 | F#3 A3 E4', 'B1 | F#3 A3 D4', 'G2 | F#3 B3 D4', 'A2 | E3 A3 C#4', 'Bb1 | F3 A3 D4', 'C2 | E3 G3 C4', 'D2 | F3 A3 D4', 'A1 | E3 G3 C#4'],
      partes: [
        { i: 'metais', k: 'mel', mel: "E4:2 F#4:2 C#5:8> B4:4 | A4:8 F#4:8 | E4:2 F#4:2 D5:8> B4:4 | C#5:12 r:4 | D5:4 F5:4 A5:8> | G5:6 E5:2 C5:8 | F5:4 D5:4 A4:8 | A4:8 r:8" },
        { i: 'coro', mel: "A4:16 | D5:16 | B4:16 | E5:8 A4:8 | F4:8 D5:8 | E5:16 | D5:16 | C#5:12 r:4", v: .85 },
        { i: 'cordas', pad: 1, v: .9 },
        { i: 'harpa', arp: '0.1.2.4.2.1.2.1. | 0.1.2.4.5.4.2.1. | 0.1.2.4.2.1.2.1. | 0.1.2.4.5.4.2.1. | 0.1.2.4.2.1.2.1. | 0.1.2.4.5.4.2.1. | 0...1...2...1... | 0.......1.......' },
        { i: 'baixo', bx: 'R:8 R:4 5:4 | R:12 a:4' },
        { i: 'perc', d: { timpano: 'x.......o....... | x.......o...-.o. | x.......o....... | x.......o...-.o. | x.......o....... | x.......o...-.o. | o............... | -...............', tambor: '....-.......-... | ....-.......-... | ....-.......-... | ....-.......-... | ....-.......-... | ....-.......-... | ................ | ................' } }]
    }
  }
};

/* ---- "Já vou": a resposta de longe. O sinal do jogo são três notas do motivo; esta é a quarta, que faltava,
        e o passo até o repouso. Dois longos e mais nada. ---- */
VINHETAS.janou = {
  bpm: 66, comp: 16, ganho: 0.56, sala: 'grande', eco: { t: 4, volta: .25 },
  mix: { ocarina: [.42, .1, .5, .25], coro: [.40, -.1, .5], vidro: [.26, 0, .5] }, forma: [['A']],
  secoes: { A: { esc: 'D maior', ac: ['G2 | F#3 A3 D4 ; D3 | F#3 A3 E4'], partes: [
    { i: 'ocarina', mel: "B4:6> r:1 A4:9>" }, { i: 'coro', mel: "B4:6 r:1 A4:9", v: .8 }, { i: 'vidro', pad: 1, v: .8 }] } }
};

/* ================================================================ compilador: texto -> eventos */
const PRIORIDADE = { mel: 9, bx: 7, perc: 5, pad: 4, arp: 3 };
function lerAcorde(txt, tr) {
  const [b, v] = txt.split('|').map(s => s.trim());
  return { b: midi(b) + tr, v: v.split(/\s+/).map(n => midi(n) + tr) };
}
function quinta(ac, esc) { // quinta que combina com o acorde (justa, diminuta ou sexta)
  const pcs = ac.v.map(n => ((n - ac.b) % 12 + 12) % 12);
  for (const q of [7, 6, 8]) if (pcs.includes(q)) return ac.b + q;
  return esc.has((ac.b + 7) % 12) ? ac.b + 7 : ac.b + 12;
}
function compilar(mus, nome) {
  if (mus.pronta) return mus.pronta;
  const passo = 15 / mus.bpm, ev = [], secs = [], rnd = sorte(nome.length * 977 + mus.bpm);
  let t0 = 0; // em semicolcheias
  const erro = (s, p, m) => { throw new Error('MUSIC ' + nome + '/' + s + '/' + p + ': ' + m); };
  for (const [sn, op = {}] of mus.forma) {
    const sec = mus.secoes[sn], tr = op.tr || 0, L = mus.comp, nb = sec.ac.length, total = nb * L;
    const [tomica, modo] = sec.esc.split(' ');
    const esc = new Set(MODOS[modo].map(x => (x + pc(tomica) + tr) % 12));
    const acs = [];
    sec.ac.forEach((c, k) => { const q = c.split(';'); q.forEach((x, j) => acs.push(Object.assign(lerAcorde(x, tr), { t: k * L + j * L / q.length, d: L / q.length }))); });
    const acordeEm = t => { let a = acs[0]; for (const x of acs) if (x.t <= t + 1e-6) a = x; return a; };
    secs.push({ t: t0 * passo, nome: sn });
    const add = (p, tipo, t, d, m, v, ex) => {
      const imp = Math.abs(t % 2 - 1) < 1e-6 ? (mus.gingado || 0) : 0;
      const a = acordeEm(t), ok = tipo === 'perc' || esc.has(m % 12) || a.b % 12 === m % 12 || a.v.some(n => n % 12 === m % 12);
      const i = (op.troca && p.k !== 'levada' && op.troca[p.i]) || p.i; if (!mus.mix[i]) erro(sn, i, 'sem canal no mix');
      ev.push(Object.assign({
        t: (t0 + t + imp) * passo, d: d * passo, i, m, v: v * (p.v || 1) * (.94 + rnd() * .12),
        h: tipo === 'mel' || tipo === 'pad' ? 0 : rnd() * .007, tipo, pr: PRIORIDADE[tipo] - (p.so ? 1 : 0),
        fora: !ok, sec: sn, comp: Math.floor(t / L) + 1
      }, ex));
    };
    for (const p of sec.partes) {
      if (p.so && !(op.mais || []).includes(p.k)) continue;
      if ((op.sem || []).includes(p.k)) continue;
      if (p.mel) {
        const bars = p.mel.split('|'); if (bars.length !== nb) erro(sn, p.i, bars.length + ' compassos, esperado ' + nb);
        bars.forEach((b, k) => {
          let t = k * L;
          for (const tk of b.trim().split(/\s+/)) {
            const [n, r] = tk.split(':'), d = parseInt(r, 10);
            if (n !== 'r') add(p, 'mel', t, d * (r.includes("'") ? .5 : .97), midi(n) + tr, r.includes('>') ? .95 : .78);
            t += d;
          }
          if (t !== (k + 1) * L) erro(sn, p.i, 'compasso ' + (k + 1) + ' soma ' + (t - k * L));
        });
      } else if (p.bx) {
        const bars = p.bx.split('|');
        acs.forEach((a, idx) => {
          const toks = bars[Math.floor(a.t / L) % bars.length].trim().split(/\s+/), prox = acs[(idx + 1) % acs.length];
          let t = 0;
          for (const tk of toks) {
            if (t >= a.d) break;
            const [f, r] = tk.split(':'), d = Math.min(parseInt(r, 10), a.d - t);
            let m = a.b;
            if (f === '5') m = quinta(a, esc);
            else if (f === 'O') m += 12;
            else if (f === 'a') { // aproximação: vizinho do próximo baixo dentro da escala
              if (prox.b === a.b) m = quinta(a, esc);
              else { const s = prox.b > a.b ? -1 : 1; m = prox.b + s; if (!esc.has((m + 12) % 12)) m += s; if (m === a.b) m = quinta(a, esc); }
            }
            while (m < 32) m += 12;
            if (f !== 'r') add(p, 'bx', a.t + t, d * .92, m, t === 0 ? .9 : .74);
            t += d;
          }
        });
      } else if (p.arp) {
        const bars = p.arp.split('|').map(s => s.trim());
        for (const b of bars) if (b.length !== L) erro(sn, p.i, 'arp com ' + b.length + ' passos');
        const on = []; for (let t = 0; t < total; t++) { const c = bars[Math.floor(t / L) % bars.length][t % L]; if (c !== '.') on.push([t, c]); }
        on.forEach(([t, c], k) => {
          const a = acordeEm(t), fim = k + 1 < on.length ? on[k + 1][0] : total, forte = t % (L / 2) === 0 ? .88 : .7;
          const d = p.gate ? Math.min(4, fim - t) * p.gate : Math.min(L / 2, Math.max(2, (fim - t) * 1.6));
          if (c === 'b') add(p, 'arp', t, d, a.b < 40 ? a.b + 12 : a.b, forte);
          else if (c === 'c' || c === 'd') (c === 'd' ? a.v.slice(-2) : a.v).forEach((m, q) => add(p, 'arp', t, d, m, forte * .8, { rasga: q * .009 }));
          else { const n = +c, w = n % 4, u = a.v.length; add(p, 'arp', t, d, a.v[w % u] + (w >= u ? 12 : 0) + (n > 3 ? 12 : 0), forte); }
        });
      } else if (p.pad) { // notas comuns entre acordes ficam ligadas
        let viva = new Map();
        for (const a of acs) {
          const novas = new Map();
          for (const m of a.v) {
            const x = viva.get(m);
            if (x && x.d < L * 3) { x.d += a.d; novas.set(m, x); } else novas.set(m, { t: a.t, d: a.d });
          }
          viva.forEach((x, m) => { if (novas.get(m) !== x) add(p, 'pad', x.t, x.d, m, .75); });
          viva = novas;
        }
        viva.forEach((x, m) => add(p, 'pad', x.t, x.d, m, .75));
      } else if (p.d) {
        for (const k in p.d) {
          const bars = p.d[k].split('|').map(s => s.trim());
          for (const b of bars) if (b.length !== L) erro(sn, k, 'percussão com ' + b.length + ' passos');
          for (let t = 0; t < total; t++) {
            const c = bars[Math.floor(t / L) % bars.length][t % L]; if (c === '.') continue;
            const q = acordeEm(t).b % 12;
            add(p, 'perc', t, 1, k === 'timpano' ? 48 + q - (q > 7 ? 12 : 0) : 60, c === 'x' ? .95 : c === 'o' ? .66 : .36, { som: k });
          }
        }
      }
    }
    t0 += total;
  }
  ev.sort((a, b) => a.t - b.t || b.pr - a.pr);
  return mus.pronta = { ev, dur: t0 * passo, secs, passo };
}

/* ================================================================ síntese dos timbres (amostras geradas) */
const TAX = 44100, TAXL = 32000, TAXP = 22050;
const normal = (x, alvo) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); if (p) for (let i = 0; i < x.length; i++) x[i] *= alvo / p; return x; };
const pontas = (x, a, b) => { for (let i = 0; i < a; i++) x[i] *= i / a; for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b; return x; };

/* corda dedilhada: ruído circulando num laço com filtro e afinação fracionada */
function corda(m, o) {
  const f = hz(m), n = Math.floor(TAX * o.seg), y = new Float32Array(n), r = sorte(m * 31 + 7), s = o.abafo;
  const w0 = 2 * Math.PI * f / TAX, atraso = Math.atan2(s * Math.sin(w0), 1 - s + s * Math.cos(w0)) / w0; // atraso do filtro na fundamental
  const per = TAX / f - atraso, N = Math.floor(per - .3), fr = per - N, ap = (1 - fr) / (1 + fr), g = Math.pow(.001, 1 / (f * o.t60 * Math.pow(220 / f, .35)));
  const ex = new Float32Array(N), buf = new Float32Array(N), pos = Math.max(1, Math.floor(N * o.pos));
  let l = 0; for (let i = 0; i < N; i++) ex[i] = l += (r() * 2 - 1 - l) * o.brilho;
  for (let i = 0; i < N; i++) buf[i] = ex[i] - ex[(i + pos) % N];
  let p = 0, u1 = 0, x1 = 0, y1 = 0;
  for (let i = 0; i < n; i++) {
    const x = buf[p], lp = (1 - s) * x + s * u1; u1 = x;
    const a = ap * lp + x1 - ap * y1; x1 = lp; y1 = a;
    buf[p] = a * g; y[i] = x; p = p + 1 === N ? 0 : p + 1;
  }
  for (const [fc, q, amp] of o.corpo) { // ressonâncias do corpo do instrumento
    const w = 2 * Math.PI * fc / TAX, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    let d1 = 0, d2 = 0; for (let i = 0; i < n; i++) { const x = y[i], v = b0 * x + d1; d1 = -a1 * v + d2; d2 = -b0 * x - a2 * v; y[i] = x + v * amp; }
  }
  return pontas(normal(y, .85), 20, 3000);
}
/* soma de parciais com decaimento próprio (piano, sinos, lâminas) */
function parciais(m, o) {
  const f = hz(m), T = TAXL, n = Math.floor(T * o.seg), y = new Float32Array(n), r = sorte(m * 17 + 3);
  for (const [ra, am, de, bat] of o.lista(m)) for (let k = 0; k < (bat ? 2 : 1); k++) {
    const fr = f * ra * (k ? 1 + bat : 1); if (fr > T * .46) continue;
    const w = 2 * Math.PI * fr / T, dec = Math.exp(-6.9 / (de * T)), c = Math.cos(w) * dec, s = Math.sin(w) * dec, fi = r() * .6;
    let a = Math.sin(fi) * am * (k ? .7 : 1), b = Math.cos(fi) * am * (k ? .7 : 1);
    for (let i = 0; i < n; i++) { y[i] += a; const q = a * c + b * s; b = b * c - a * s; a = q; }
  }
  if (o.batida) { let l = 0; for (let i = 0; i < T * .03; i++) { l += (r() * 2 - 1 - l) * .25; y[i] += l * o.batida * Math.exp(-i / (T * .006)); } }
  return pontas(normal(y, .85), Math.floor(T * (o.ataque || .001)), 2000);
}
/* conjunto (cordas, coro, camas): espectro largo por harmônico e transformada inversa; laço perfeito */
function transformada(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, co = new Float64Array(h), si = new Float64Array(h);
    for (let k = 0; k < h; k++) { co[k] = Math.cos(2 * Math.PI * k / len); si[k] = Math.sin(2 * Math.PI * k / len); }
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h, x = re[b] * co[k] - im[b] * si[k], y = re[b] * si[k] + im[b] * co[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
function conjunto(m, o) {
  const N = 65536, f = hz(m), re = new Float64Array(N), im = new Float64Array(N), r = sorte(m * 101 + 13), bin = TAXP / N;
  for (let h = 1; h * f < TAXP * .46; h++) {
    const fh = f * h, a = o.amp(h, fh); if (a < 1e-4) continue;
    const larg = Math.max(bin * .7, (Math.pow(2, o.cents / 1200) - 1) * fh * .5), i0 = Math.max(1, Math.floor((fh - 3 * larg) / bin)), i1 = Math.min(N / 2 - 1, Math.ceil((fh + 3 * larg) / bin));
    for (let i = i0; i <= i1; i++) {
      const x = (i * bin - fh) / larg, g = a * Math.exp(-x * x) / Math.sqrt(larg), fi = 2 * Math.PI * r();
      re[i] += g * Math.cos(fi); im[i] += g * Math.sin(fi);
    }
  }
  transformada(re, im);
  let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i];
  const k = .2 / Math.sqrt(e / N), y = new Float32Array(N); for (let i = 0; i < N; i++) y[i] = limite(re[i] * k, -1, 1);
  return y;
}
const morro = (f, c, l) => Math.exp(-Math.pow((f - c) / l, 2));

/* tam: distância em semitons entre amostras; at/sol: ataque e soltura; vib: vibrato em cents;
   abre: filtro (início, topo, repouso) em múltiplos da fundamental; cai: queda após o ataque */
const pianoLista = m => { const l = [], B = .00035 * Math.pow(2, (m - 60) / 14), vida = 5.5 * Math.pow(2, -(m - 48) / 22); for (let h = 1; h <= 12; h++) l.push([h * Math.sqrt((1 + B * h * h) / (1 + B)), Math.pow(h, -1.55) * (h === 7 ? .4 : 1), vida / (1 + .35 * (h - 1)), h < 4 ? .0006 : 0]); return l; };
const INS = {
  violao: { taxa: TAX, gera: m => corda(m, { seg: 2, t60: 3.2, abafo: .42, brilho: .5, pos: .19, corpo: [[105, 3, .5], [210, 4, .5], [420, 3, .35]] }), tam: 3, sol: .12 },
  harpa: { taxa: TAX, gera: m => corda(m, { seg: 2.4, t60: 4.5, abafo: .3, brilho: .32, pos: .4, corpo: [[180, 2, .3]] }), tam: 4, sol: .5 },
  pizz: { taxa: TAX, gera: m => corda(m, { seg: .8, t60: .8, abafo: .5, brilho: .3, pos: .3, corpo: [[280, 2, .7], [520, 3, .4]] }), tam: 4, sol: .15 },
  piano: { taxa: TAXL, gera: m => parciais(m, { seg: 3.2, lista: pianoLista, batida: .25, ataque: .004 }), tam: 4, sol: .22, luz: [1100, 4200] },
  vibra: { taxa: TAXL, gera: m => parciais(m, { seg: 2.8, lista: k => { const v = 3.4 * Math.pow(2, -(k - 72) / 30); return [[1, 1, v, .0009], [2.005, .16, v * .5], [3.98, .30, v * .32], [6.8, .05, .12], [9.6, .05, .07]]; }, batida: .06, ataque: .002 }), tam: 5, sol: .6 },
  kalimba: { taxa: TAXL, gera: m => parciais(m, { seg: 1.5, lista: () => [[1, 1, 1.35, .0008], [2, .22, .7], [3.01, .07, .35], [5.4, .16, .12], [8.9, .06, .05]], batida: .22 }), tam: 5, sol: .4 },
  marimba: { taxa: TAXL, gera: m => parciais(m, { seg: .9, lista: k => { const v = .85 * Math.pow(2, -(k - 60) / 30); return [[1, 1, v], [3.95, .42, v * .32], [9.2, .1, .05]]; }, batida: .2 }), tam: 5, sol: .3 },
  cordas: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 26, amp: (h, f) => Math.pow(h, -1.05) * (.5 + morro(f, 500, 350) + .6 * morro(f, 1500, 700) + .3 * morro(f, 3000, 900)) / (1 + Math.pow(f / 4200, 4)) }), tam: 5, at: .22, sol: .45 },
  ostinato: { de: 'cordas', laco: 1, tam: 5, at: .025, sol: .1 },
  coro: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 34, amp: (h, f) => Math.pow(h, -.9) * (.12 + 1.2 * morro(f, 480, 240) + .7 * morro(f, 880, 260) + .22 * morro(f, 2700, 500)) }), tam: 4, at: .28, sol: .5 },
  quente: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 40, amp: (h, f) => Math.pow(h, -1.7) * (h % 2 ? 1 : .7) / (1 + Math.pow(f / 2200, 4)) }), tam: 6, at: .7, sol: 1 },
  vidro: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 48, amp: h => ({ 1: 1, 2: .4, 3: .35, 5: .22, 8: .12, 12: .05 })[h] || 0 }), tam: 6, at: 1.1, sol: 1.4 },
  frio: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 80, amp: (h, f) => Math.pow(h, -1.3) * (h % 3 ? 1 : .15) * (.4 + morro(f, 900, 300)) / (1 + Math.pow(f / 2600, 4)) }), tam: 6, at: .5, sol: .7 },
  metais: { taxa: TAXP, laco: 1, gera: m => conjunto(m, { cents: 14, amp: (h, f) => Math.pow(h, -.55) / (1 + Math.pow(f / 3800, 3)) }), tam: 5, at: .05, sol: .16, abre: [2.2, 7, 4.2] },
  quebrado: { de: 'vibra', tam: 5, sol: .25, bamba: 1 },
  flauta: { onda: [1, .42, .2, .07, .035, .015], at: .06, sol: .12, vib: 11, sopro: .10 },
  ocarina: { onda: [1, .12, .16, .03, .03], at: .045, sol: .1, vib: 9, sopro: .07 },
  clarineta: { onda: [1, .05, .52, .05, .3, .05, .14, .04, .07], at: .04, sol: .1, vib: 6, corte: 3400 },
  sanfona: { onda: [1, .72, .5, .42, .3, .24, .17, .12, .08, .05], dupla: 5, at: .06, sol: .12, corte: 3000 },
  solo: { onda: 'serra', dupla: 8, at: .012, sol: .1, vib: 10, corte: 2900, abre: [1.5, 4.5, 2.6], escorrega: 1 },
  baixo: { onda: [1, .62, .36, .2, .13, .09, .05, .03], at: .008, sol: .07, cai: [.55, .9], abre: [3, 9, 4] },
  baixao: { onda: 'serra', dupla: 6, at: .006, sol: .05, cai: [.7, .35], abre: [3, 11, 5] }
};
const GANHO = { violao: .8, harpa: .75, pizz: .9, piano: .8, vibra: .6, kalimba: .75, marimba: .85, cordas: .75, ostinato: 1, coro: .8, quente: .8, vidro: .7, frio: .8, metais: .8, quebrado: .65, flauta: .5, ocarina: .55, clarineta: .5, sanfona: .4, solo: .34, baixo: .62, baixao: .42 };
const raiz = i => INS[i].de || i;

/* percussão e efeitos: cada um é uma pequena função do tempo.
   tom(y, taxa, f0, f1, queda, duração, volume, início) desliza de f0 a f1; chiado é ruído filtrado. */
function som(seg, fn) { const n = Math.floor(seg * TAX), y = new Float32Array(n); fn(y, TAX); return pontas(normal(y, .9), 8, Math.min(400, n >> 2)); }
const tom = (y, T, f0, f1, queda, tau, amp, ini = 0, at = .0015) => { let fi = 0; for (let i = Math.floor(ini * T), k = 0; i < y.length; i++, k++) { const t = k / T; fi += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / queda)) / T; y[i] += Math.sin(fi) * amp * Math.exp(-t / tau) * Math.min(1, t / at); } };
const chiado = (y, T, lo, hi, tau, amp, ini = 0, sem = 5, at = .0005) => { const r = sorte(sem); let a = 0, b = 0, c = 0; const kh = 1 - Math.exp(-2 * Math.PI * hi / T), kl = 1 - Math.exp(-2 * Math.PI * lo / T); for (let i = Math.floor(ini * T), k = 0; i < y.length; i++, k++) { a += (r() * 2 - 1 - a) * kh; c += (a - c) * kh; b += (c - b) * kl; const t = k / T; y[i] += (c - b) * amp * Math.min(1, t / at) * Math.exp(-t / tau); } };
const sino = (y, T, m, tau, amp, ini) => { const f = hz(m); tom(y, T, f, f, 1, tau, amp, ini); tom(y, T, f * 1.003, f * 1.003, 1, tau, amp * .6, ini); tom(y, T, f * 2, f * 2, 1, tau * .4, amp * .25, ini); tom(y, T, f * 3.98, f * 3.98, 1, tau * .2, amp * .12, ini); };
const PERC = {
  bumbo: [() => som(.35, (y, T) => { tom(y, T, 190, 58, .025, .11, 1); tom(y, T, 420, 130, .014, .05, .6); chiado(y, T, 900, 6000, .008, 1); }), .85],
  surdo: [() => som(.6, (y, T) => { tom(y, T, 120, 82, .03, .2, 1); tom(y, T, 240, 164, .03, .09, .4); chiado(y, T, 300, 1800, .012, .5); }), .8],
  caixa: [() => som(.28, (y, T) => { tom(y, T, 260, 185, .015, .05, .6); chiado(y, T, 1400, 8500, .07, 1.3, 0, 9); }), .66],
  caixaS: [() => som(.4, (y, T) => { tom(y, T, 220, 160, .02, .06, .6); chiado(y, T, 700, 4200, .1, 1.1, 0, 19, .004); }), .5],
  aro: [() => som(.09, (y, T) => { tom(y, T, 1750, 1650, .01, .014, 1); tom(y, T, 820, 800, .01, .012, .7); chiado(y, T, 2500, 9000, .004, .6); }), .30],
  madeira: [() => som(.14, (y, T) => { tom(y, T, 1010, 960, .01, .03, 1); tom(y, T, 2480, 2400, .01, .012, .35); chiado(y, T, 1500, 6000, .003, .4); }), .34],
  ganza: [() => som(.13, (y, T) => chiado(y, T, 4200, 11000, .032, 1, 0, 3, .012)), .30],
  pandeiro: [() => som(.24, (y, T) => { tom(y, T, 330, 270, .02, .035, .6); const r = sorte(4); for (const f of [4100, 5230, 6470, 7820, 9100]) tom(y, T, f, f, 1, .04 + r() * .03, .12); chiado(y, T, 4500, 11000, .05, .5, 0, 14, .002); }), .40],
  conga: [() => som(.3, (y, T) => { tom(y, T, 340, 292, .015, .09, 1); tom(y, T, 640, 560, .01, .03, .3); chiado(y, T, 900, 5000, .007, .5); }), .45],
  tambor: [() => som(.8, (y, T) => { tom(y, T, 150, 92, .04, .22, 1); tom(y, T, 290, 176, .03, .1, .5); tom(y, T, 420, 300, .02, .05, .25); chiado(y, T, 300, 2500, .02, .7, 0, 21); }), .75],
  timpano: [() => som(1.3, (y, T) => { const f = 130.81; tom(y, T, f * 1.04, f, .03, .4, 1); tom(y, T, f * 1.5, f * 1.5, 1, .3, .5); tom(y, T, f * 2, f * 2, 1, .2, .3); tom(y, T, f * 2.44, f * 2.44, 1, .1, .15); chiado(y, T, 200, 1600, .02, .6); }), .75],
  prato: [() => som(1.6, (y, T) => { chiado(y, T, 3000, 12000, .45, 1, 0, 33, .002); chiado(y, T, 1200, 6000, .12, .6, 0, 34); }), .34],
  estalo: [() => som(.07, (y, T) => { const r = sorte(77); let s = 0; for (let i = 0; i < y.length; i++) { if (i % 9 === 0) s = r() * 2 - 1; y[i] = s * Math.exp(-i / T / .012) * (Math.floor(i / 260) % 2 ? .25 : 1); } }), .26],
  gota: [() => som(.3, (y, T) => { tom(y, T, 700, 1480, .035, .05, 1); tom(y, T, 1500, 2960, .03, .025, .25); }), .42]
};
/* ambiente: voltas longas e baixinhas, emendadas sem clique. O volume de cada uma muda com o lugar */
const TAXA = 22050, volta = (seg, fn) => { const T = TAXA, n = Math.floor(seg * T), x = Math.floor(.6 * T), y = new Float32Array(n + x); fn(y, T); const o = new Float32Array(n); let p = 1e-6; for (let i = 0; i < n; i++) { const k = i / x; o[i] = i < x ? y[i] * Math.sqrt(k) + y[n + i] * Math.sqrt(1 - k) : y[i]; p = Math.max(p, Math.abs(o[i])); } for (let i = 0; i < n; i++) o[i] *= .8 / p; return o; };
const sopro = (y, T, lo, hi, amp, sem, onda) => { const r = sorte(sem); let a = 0, b = 0, c = 0; const kh = 1 - Math.exp(-2 * Math.PI * hi / T), kl = 1 - Math.exp(-2 * Math.PI * lo / T); for (let i = 0; i < y.length; i++) { a += (r() * 2 - 1 - a) * kh; b += (a - b) * kh; c += (b - c) * kl; y[i] += (b - c) * amp * onda(i / T); } };
const AMBIENTE = {
  vento: () => volta(9, (y, T) => { sopro(y, T, 90, 420, 1, 201, t => .55 + .3 * Math.sin(t * .7) + .15 * Math.sin(t * 1.9 + 1)); sopro(y, T, 900, 2600, .22, 202, t => Math.max(0, Math.sin(t * .7 - .6)) ** 2); }),
  grilos: () => volta(7, (y, T) => { const r = sorte(203); for (const [f, passo, amp] of [[4180, .62, 1], [3650, .83, .55], [4700, 1.1, .35]]) for (let t0 = r() * .4; t0 < 7.4; t0 += passo * (.9 + r() * .35)) for (let p = 0; p < 4; p++) { const ini = Math.floor((t0 + p * .042) * T), n = Math.floor(.03 * T); for (let i = 0; i < n && ini + i < y.length; i++) y[ini + i] += Math.sin(2 * Math.PI * f * i / T) * Math.sin(Math.PI * i / n) ** 2 * amp; } }),
  agua: () => volta(6, (y, T) => { sopro(y, T, 300, 1500, 1, 204, t => .8 + .2 * Math.sin(t * 2.3)); sopro(y, T, 1500, 5000, .4, 205, () => 1); const r = sorte(206); for (let k = 0; k < 60; k++) { const f = 380 + r() * 700; tom(y, T, f, f * 1.7, .03, .025, .1, r() * 6.3); } }),
  gotas: () => volta(11, (y, T) => { const r = sorte(207); for (let k = 0; k < 9; k++) { const t0 = .3 + k * 1.15 + r() * .6, f = 900 + r() * 900; for (let e = 0; e < 5; e++) tom(y, T, f, f * 1.5, .02, .03 + e * .012, .9 * Math.pow(.42, e), t0 + e * .19, .003); } sopro(y, T, 60, 260, .5, 208, t => .7 + .3 * Math.sin(t * .57)); })
};
/* quanto de cada um em cada lugar: [vento, grilos, gotas] */
const LUGARES = { vila: [.10, .035, 0], floresta: [.15, .06, 0], corrompida: [.22, 0, 0], torre: [.28, 0, 0], gruta: [.03, 0, .16], casa: [.02, .012, 0], nada: [0, 0, 0] };
let lacos = null, ambAlvo = 'nada', ambAgua = 0;
function ambiente(nome, agua = 0) {
  if (!LUGARES[nome]) nome = 'gruta'; agua = Math.round(Math.max(0, Math.min(1, agua)) * 20) / 20; if (nome === ambAlvo && agua === ambAgua) return; ambAlvo = nome; ambAgua = agua; regula();
}
function regula() { if (!lacos || !ctx) return; const q = LUGARES[ambAlvo], v = { vento: q[0], grilos: q[1], gotas: q[2], agua: ambAgua * .2 }; for (const k in lacos) lacos[k].gain.setTargetAtTime(v[k], ctx.currentTime, .7); }
function ligaAmbiente(k) { if (!ctx) return; lacos = lacos || {}; const s = ctx.createBufferSource(), g = lacos[k] = ctx.createGain(); s.buffer = paraBuffer(feito('a_' + k, AMBIENTE[k]), TAXA); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(G.efeitos); s.start(); regula(); }

/* degraus da vaga-luz: as quatro notas do motivo em ordem crescente, por três oitavas */
const DEGRAUS = [64, 66, 71, 73, 76, 78, 83, 85, 88, 90, 95, 97];
function piscada(y, T, notas, vol = 1, ataque = .012) { // notas de luz: [altura, começo, duração]
  for (const [m, ini, dur] of notas) { const f = hz(m); for (const [h, a] of [[1, 1], [2, .22], [3, .1]]) for (let i = Math.floor(ini * T), k = 0; i < y.length; i++, k++) { const t = k / T, e = Math.min(1, t / ataque) * (t < dur ? 1 - .35 * t / dur : .65 * Math.exp(-(t - dur) / (dur > 1 ? .2 : .045))); y[i] += Math.sin(2 * Math.PI * f * h * t * (1 + (dur > 1 ? .0012 * Math.sin(2 * Math.PI * 4.6 * t) / (4.6 * Math.max(t, .2)) : 0))) * a * e * .5 * vol; } } }
const EFEITOS = {
  toque: [() => som(.1, (y, T) => { tom(y, T, 740, 988, .012, .022, 1); tom(y, T, 1976, 1976, 1, .012, .2); }), .30],
  menu: [() => som(.16, (y, T) => { tom(y, T, 659, 659, 1, .02, .8); tom(y, T, 740, 740, 1, .03, .8, .05); tom(y, T, 1480, 1480, 1, .015, .2, .05); }), .30],
  passo: [() => som(.16, (y, T) => { tom(y, T, 118, 72, .02, .03, .8); chiado(y, T, 220, 1500, .026, .9, 0, 41, .004); chiado(y, T, 900, 3600, .014, .35, .035, 42, .003); }), .30],
  passoGrama: [() => som(.2, (y, T) => { tom(y, T, 105, 68, .02, .025, .45); chiado(y, T, 1100, 5200, .035, .7, 0, 61, .012); chiado(y, T, 2200, 8000, .02, .5, .045, 62, .006); chiado(y, T, 1500, 6000, .012, .3, .09, 63, .003); }), .26],
  passoPedra: [() => som(.16, (y, T) => { tom(y, T, 210, 120, .012, .018, .7); tom(y, T, 1180, 900, .006, .006, .35); chiado(y, T, 700, 4200, .012, .9, 0, 64, .001); chiado(y, T, 1800, 6500, .014, .3, .04, 65, .002); }), .27],
  passoMadeira: [() => som(.2, (y, T) => { tom(y, T, 172, 128, .02, .045, 1); tom(y, T, 385, 330, .015, .02, .45); chiado(y, T, 300, 2200, .012, .6, 0, 66, .001); }), .30],
  golpe: [() => som(.42, (y, T) => { chiado(y, T, 900, 4200, .03, .35, 0, 143, .02); tom(y, T, 230, 52, .035, .13, 1.3, .03); tom(y, T, 520, 120, .02, .04, .7, .03); chiado(y, T, 350, 5200, .035, 1.2, .03, 43); chiado(y, T, 150, 900, .09, .6, .035, 144, .004); }), .72],
  critico: [() => som(1.1, (y, T) => { chiado(y, T, 800, 5000, .05, .4, 0, 145, .04); tom(y, T, 260, 40, .05, .24, 1.4, .05); tom(y, T, 640, 90, .03, .07, .8, .05); chiado(y, T, 400, 8000, .06, 1.3, .05, 44); chiado(y, T, 120, 700, .2, .6, .06, 146, .006); sino(y, T, 83, .22, .3, .08); sino(y, T, 90, .3, .26, .12); }), .74],
  magia: [() => som(.95, (y, T) => { [71, 73, 80, 78, 85].forEach((m, j) => { const f = hz(m); tom(y, T, f * .97, f, .02, .13 + j * .02, .6, j * .07); tom(y, T, f * 2.01, f * 2.01, 1, .06, .2, j * .07); }); chiado(y, T, 3000, 10000, .22, .5, .05, 45, .2); }), .46],
  cura: [() => som(1.1, (y, T) => [69, 71, 78, 76, 81].forEach((m, j) => sino(y, T, m, .24, .6, j * .1))), .42],
  erro: [() => som(.32, (y, T) => { for (const ini of [0, .11]) for (const h of [1, 3, 5]) tom(y, T, (ini ? 208 : 247) * h, (ini ? 196 : 247) * h, .05, .055, 1 / h, ini); }), .36],
  abrir: [() => som(.5, (y, T) => { chiado(y, T, 700, 5200, .1, .6, 0, 46, .06); tom(y, T, 330, 660, .09, .11, .6); sino(y, T, 83, .09, .4, .12); sino(y, T, 88, .13, .4, .18); }), .40],
  /* tampa rangendo, baque de madeira e o motivo brilhando lá de dentro */
  bau: [() => som(1.35, (y, T) => { for (let k = 0; k < 5; k++) tom(y, T, 210 + k * 34, 250 + k * 40, .02, .014, .5, k * .035); chiado(y, T, 400, 2600, .05, .6, .16, 47, .003); tom(y, T, 260, 170, .02, .05, .8, .17); [71, 73, 80, 78, 83].forEach((m, j) => sino(y, T, m, .26, .6, .28 + j * .085)); chiado(y, T, 5000, 11000, .25, .18, .3, 48, .15); }), .42],
  luz: [() => som(1.1, (y, T) => { sino(y, T, 76, .3, 1, 0); sino(y, T, 88, .2, .22, .05); tom(y, T, hz(83), hz(83), 1, .24, .24, .07); chiado(y, T, 5000, 11000, .1, .05, 0, 49, .02); }), .40],
  /* racha, desmorona e assenta */
  pedra: [() => som(.95, (y, T) => { chiado(y, T, 900, 7000, .018, 1.4, 0, 50); tom(y, T, 330, 88, .03, .1, 1); const r = sorte(51); for (let k = 0; k < 14; k++) { const t = .05 + r() * .55; chiado(y, T, 300 + r() * 500, 1800 + r() * 2600, .012 + r() * .03, (1 - t) * 1.1, t, 60 + k, .001); tom(y, T, 260 + r() * 260, 140, .02, .02, .35 * (1 - t), t); } }), .60],
  /* fio de cristal religado: zumbido que sobe e acende */
  fio: [() => som(1, (y, T) => { let fi = 0; for (let i = 0; i < y.length; i++) { const t = i / T, f = 185 * Math.pow(4, Math.min(1, t / .42)), e = Math.min(1, t / .03) * (t < .42 ? .35 + t : Math.max(0, .77 - (t - .42) * 5)); fi += 2 * Math.PI * f / T; y[i] += (Math.sin(fi) + .5 * Math.sin(3 * fi) + .3 * Math.sin(5 * fi)) * e * (.6 + .4 * Math.sin(2 * Math.PI * 38 * t)) * .5; } for (const t of [0, .13, .24, .33]) chiado(y, T, 2500, 9000, .008, .7, t, 80 + t * 100 | 0); sino(y, T, 78, .2, .8, .42); sino(y, T, 85, .24, .7, .46); }), .36],
  agua: [() => som(1.05, (y, T) => { chiado(y, T, 350, 2400, .28, 1, 0, 52, .14); chiado(y, T, 1500, 6000, .16, .4, .1, 53, .1); const r = sorte(54); for (let k = 0; k < 9; k++) { const f = 420 + r() * 700; tom(y, T, f, f * 1.9, .03, .03, .3, .12 + r() * .6); } }), .46],
  /* lascas de luz: caquinhos de vidro que caem desencontrados na palma da mão, com um toque seco de madeira embaixo */
  moeda: [() => som(.7, (y, T) => { const caco = (m, ini, amp) => { const f = hz(m); tom(y, T, f * 1.012, f, .008, .1, amp, ini); tom(y, T, f * 2.76, f * 2.76, 1, .045, amp * .38, ini); tom(y, T, f * 5.4, f * 5.4, 1, .018, amp * .2, ini); }; caco(90, 0, .8); caco(85, .052, .65); caco(88, .088, .45); caco(83, .17, .6); caco(95, .236, .25); tom(y, T, 520, 410, .01, .022, .5, .004); chiado(y, T, 5200, 12000, .05, .14, .01, 56, .004); }), .30],
  /* porta da vila: trinco de madeira, dobradiça preguiçosa e o encosto macio */
  porta: [() => som(.72, (y, T) => { tom(y, T, 690, 540, .01, .016, .8); chiado(y, T, 1200, 5200, .006, .7, 0, 57); tom(y, T, 420, 350, .01, .02, .5, .055); let fi = 0; for (let i = Math.floor(.1 * T), k = 0; i < y.length && k < T * .34; i++, k++) { const t = k / T, f = 172 + 70 * Math.sin(t * 8.5) + 9 * Math.sin(t * 95); fi += 2 * Math.PI * f / T; y[i] += (Math.sin(fi) + .4 * Math.sin(2.02 * fi) + .22 * Math.sin(5 * fi)) * .17 * Math.sin(Math.PI * t / .34) * (.55 + .45 * Math.sin(2 * Math.PI * 27 * t)); } tom(y, T, 150, 96, .03, .06, .9, .46); chiado(y, T, 250, 1500, .025, .5, .46, 58, .003); }), .40],
  /* o sinal da história: dois curtos e um longo, nas três primeiras notas do motivo */
  sinal: [() => som(2.4, (y, T) => piscada(y, T, [[76, 0, .13], [78, .3, .13], [85, .6, 1.1]])), .27],
  /* as mesmas três notas, soltas, para quem faz o sinal com o dedo */
  ponto1: [() => som(.5, (y, T) => piscada(y, T, [[76, 0, .13]])), .27], ponto2: [() => som(.5, (y, T) => piscada(y, T, [[78, 0, .13]])), .27], traco: [() => som(1.9, (y, T) => piscada(y, T, [[85, 0, 1.1]])), .27],
  /* a resposta: o mesmo sinal uma oitava abaixo, longe, com eco de água */
  resposta: [() => som(3.4, (y, T) => { piscada(y, T, [[64, 0, .13], [66, .3, .13], [73, .6, 1.1]], .8, .05); piscada(y, T, [[64, .42, .13], [66, .72, .13], [73, 1.02, 1.1]], .28, .09); piscada(y, T, [[64, .84, .13], [66, 1.14, .13], [73, 1.44, 1.1]], .1, .12); }), .30],
  /* o chefe carrega um golpe forte: duas ondas que sobem */
  aviso: [() => som(.85, (y, T) => { for (const ini of [0, .34]) { let fi = 0; for (let i = Math.floor(ini * T), k = 0; i < y.length && k < T * .42; i++, k++) { const t = k / T, f = 207 * Math.pow(2, t / .3 * .58), e = Math.min(1, t / .02) * Math.pow(Math.max(0, 1 - t / .42), .6); fi += 2 * Math.PI * f / T; y[i] += (Math.sin(fi) + .6 * Math.sin(2 * fi) + .5 * Math.sin(3.02 * fi) + .3 * Math.sin(5 * fi)) * e * .5; } chiado(y, T, 500, 3000, .1, .35, ini, 55, .06); } }), .40]
};

/* ================================================================ motor */
const FUNDO = .3, CEDE = { golpe: .3, critico: .8, magia: .7, cura: .6, bau: 1, fio: .7, agua: .7, pedra: .7, sinal: 1.6, resposta: 2, aviso: .7, porta: .4 }; // volume da trilha; por quantos segundos ela cede a cada efeito
let ctx = null, offline = false, G = null, ligado = true, atual = null, pendente = null, relogio = 0, somem = [], vinheta = null, escondido = false, degrau = 0;
let fila = [], aquecendo = 0;
const vivas = new Set(), cache = new Map(), salas = {}, posicoes = {}, ondas = {}, ultimo = {}, SOLTO = { saindo: false };

const paraBuffer = (y, taxa) => { const b = ctx.createBuffer(1, y.length, taxa); b.getChannelData(0).set(y); return b; };
// os sons são calculados em outro núcleo (este mesmo arquivo, como Worker) e chegam prontos; se não der, a fila antiga cuida
const prontos = new Map(), NO_FUNDO = typeof document === 'undefined'; let oficina = null;
const quais = () => { const l = [], v = new Set(), poe = (id, f) => { if (!v.has(id)) { v.add(id); l.push([id, f]); } }; for (const k in EFEITOS) poe('e_' + k, EFEITOS[k][0]); for (const k in PERC) poe('p_' + k, PERC[k][0]); for (const k in AMBIENTE) poe('a_' + k, AMBIENTE[k]); for (const M of [MUSICAS, VINHETAS]) for (const n in M) for (const e of compilar(M[n], n).ev) if (e.tipo !== 'perc' && !INS[e.i].onda) { const base = raiz(e.i), b = INS[base], k = Math.round(e.m / b.tam) * b.tam; poe(base + k, () => b.gera(k)); } return l; };
if (NO_FUNDO) self.onmessage = () => { for (const [id, f] of quais()) { const y = f(); self.postMessage([id, y], [y.buffer]); } self.postMessage(null); };
else try { oficina = new Worker(document.currentScript.src); oficina.onmessage = e => { if (e.data) cache.has(e.data[0]) || prontos.set(e.data[0], e.data[1]); else { oficina.terminate(); oficina = null; } }; oficina.onerror = () => { oficina = null; }; oficina.postMessage(1); } catch (e) { oficina = null; }
const feito = (id, f) => { const y = prontos.get(id); if (y) { prontos.delete(id); return y; } return f(); };
function amostra(i, m) {
  const base = raiz(i), b = INS[base], k = Math.round(m / b.tam) * b.tam, id = base + k;
  let a = cache.get(id); if (!a) cache.set(id, a = { buf: paraBuffer(feito(id, () => b.gera(k)), b.taxa), k });
  return a;
}
function batida(nome, tab) { const id = (tab === PERC ? 'p_' : 'e_') + nome; let a = cache.get(id); if (!a) cache.set(id, a = { buf: paraBuffer(feito(id, tab[nome][0]), TAX) }); return a; }
const preparar = e => { if (e.tipo === 'perc') batida(e.som, PERC); else if (INS[e.i].onda) onda(e.i); else amostra(e.i, e.m); };
function onda(nome) {
  if (ondas[nome]) return ondas[nome];
  let o = INS[nome].onda; if (o === 'serra') o = Array.from({ length: 24 }, (_, h) => Math.pow(h + 1, -1.05));
  const im = new Float32Array(o.length + 1); o.forEach((v, h) => { im[h + 1] = v; });
  return ondas[nome] = ctx.createPeriodicWave(new Float32Array(o.length + 1), im);
}
function sala(tipo) { // reverberação gerada: reflexões iniciais e cauda que escurece
  if (salas[tipo]) return salas[tipo];
  const gruta = tipo === 'caverna', [seg, brilho] = { pequena: [1.1, .55], grande: [2.3, .5], caverna: [4, .38] }[tipo], T = ctx.sampleRate, n = Math.floor(seg * T), b = ctx.createBuffer(2, n, T);
  for (let c = 0; c < 2; c++) {
    const y = b.getChannelData(c), r = sorte(900 + c * 57 + n), pre = Math.floor(T * (gruta ? .035 : .014)); let l = 0;
    for (let i = pre; i < n; i++) { const u = (i - pre) / (n - pre), k = brilho * (1 - u) * (1 - u) + .04; l += (r() * 2 - 1 - l) * k; y[i] = l * Math.exp(-6.2 * u) / Math.sqrt(k) * Math.min(1, (i - pre) / (T * .008)); }
    for (let q = 0; q < 9; q++) y[pre + Math.floor(r() * T * (gruta ? .16 : .05))] += (r() < .5 ? -1 : 1) * (.9 - q * .07);
  }
  const cv = ctx.createConvolver(); cv.buffer = b; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
  const g = ctx.createGain(); g.gain.value = gruta ? 1.5 : 1.15; hp.connect(cv); cv.connect(g); g.connect(G.comp);
  return salas[tipo] = hp;
}

const acordar = () => { if (ctx && !offline && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } };
function init(ac) {
  if (ctx || !ac) return;
  ctx = ac; offline = typeof ac.startRendering === 'function'; G = {};
  const ga = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  G.musica = ga(1); G.vinhetas = ga(1.5); G.efeitos = ga(1); G.geral = ga(ligado ? 1 : 0);
  const c = G.comp = ctx.createDynamicsCompressor(); c.threshold.value = -15; c.knee.value = 14; c.ratio.value = 3; c.attack.value = .008; c.release.value = .22;
  const grave = ctx.createBiquadFilter(); grave.type = 'highpass'; grave.frequency.value = 42;
  const pre = ga(.5), teto = ctx.createWaveShaper(), N = 2049, cur = new Float32Array(N); // teto suave: linear até 0,7 e nunca passa de 0,93
  for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); cur[i] = Math.sign(x) * (a < .7 ? a : .7 + .23 * Math.tanh((a - .7) / .23)); }
  teto.curve = cur;
  G.musica.connect(c); G.vinhetas.connect(c); G.fundo = ga(FUNDO); const macio = ctx.createBiquadFilter(), brilho = ctx.createBiquadFilter(); macio.type = 'lowpass'; macio.frequency.value = 6200; macio.Q.value = .5; brilho.type = 'highshelf'; brilho.frequency.value = 2300; brilho.gain.value = -5; c.connect(grave); grave.connect(macio); macio.connect(brilho); brilho.connect(G.fundo); G.fundo.connect(G.geral); G.efeitos.connect(G.geral); G.geral.connect(pre); pre.connect(teto); teto.connect(ctx.destination);
  const r = sorte(55), ruido = new Float32Array(TAX); for (let i = 0; i < TAX; i++) ruido[i] = r() * 2 - 1; G.ruido = paraBuffer(ruido, TAX);
  if (!offline) {
    document.addEventListener('visibilitychange', visivel); addEventListener('pageshow', visivel);
    for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, acordar, { passive: true, capture: true });
    escondido = document.hidden; acordar();
  }
  if (pendente) { const p = pendente; pendente = null; play(p); }
  if (!offline) aquecer();
}

/* gera as amostras aos poucos, para nunca travar um quadro por muito tempo */
function aquecer() {
  const visto = new Set();
  fila = [...Object.keys(EFEITOS).map(k => () => batida(k, EFEITOS)), ...Object.keys(AMBIENTE).map(k => () => ligaAmbiente(k))];
  const poe = e => {
    const id = e.tipo === 'perc' ? 'p' + e.som : INS[e.i].onda ? 'o' + e.i : raiz(e.i) + Math.round(e.m / INS[raiz(e.i)].tam);
    if (!visto.has(id)) { visto.add(id); fila.push(() => preparar(e)); }
  };
  const nomes = Object.keys(MUSICAS), pri = atual ? atual.nome : 'titulo';
  for (const n of [pri, ...nomes.filter(x => x !== pri)]) compilar(MUSICAS[n], n).ev.forEach(poe);
  for (const n in VINHETAS) compilar(VINHETAS[n], n).ev.forEach(poe);
  let espera = 0; const anda = () => { if (oficina && espera++ < 75) { aquecendo = setTimeout(anda, 200); return; } oficina = null; const f = fila.shift(); if (!f) { aquecendo = 0; return; } f(); aquecendo = setTimeout(anda, 24); };
  aquecendo = setTimeout(anda, 60);
}

/* uma faixa tocando: barramento próprio, canais por instrumento, eco e oscilador de vibrato */
function abrirFaixa(mus, nome, destino) {
  const f = { mus, nome, c: compilar(mus, nome), i: 0, volta: 0, t0: 0, canais: {}, nos: [], fim: 0, saindo: false, parada: true };
  const guarda = n => { f.nos.push(n); return n; }, ganho = v => { const g = guarda(ctx.createGain()); g.gain.value = v; return g; };
  const lado = p => { const n = guarda(ctx.createStereoPanner()); n.pan.value = p; return n; };
  f.bus = ganho(mus.ganho); f.env = ganho(mus.ganho); f.bus.connect(destino);
  f.duck = ganho(1); f.env.connect(f.duck); f.duck.connect(sala(mus.sala)); // reverberação também abaixa nas vinhetas
  if (mus.eco) { // eco cruzado entre os lados
    const atraso = () => { const d = guarda(ctx.createDelay(2)); d.delayTime.value = mus.eco.t * f.c.passo; return d; };
    const a = atraso(), b = atraso(), v1 = ganho(mus.eco.volta), v2 = ganho(mus.eco.volta), pa = lado(-.55), pb = lado(.55), escuro = guarda(ctx.createBiquadFilter());
    f.eco = ganho(1); escuro.type = 'lowpass'; escuro.frequency.value = 2600;
    f.eco.connect(escuro); escuro.connect(a); a.connect(pa); pa.connect(f.bus); a.connect(v1); v1.connect(b); b.connect(pb); pb.connect(f.bus); b.connect(v2); v2.connect(escuro);
  }
  f.vib = guarda(ctx.createOscillator()); f.vib.frequency.value = 5.2; f.vib.start();
  for (const k in mus.mix) {
    const [g, p, r, e] = mus.mix[k], c = ganho(g * (GANHO[k] || 1)), pn = lado(p); let saida = c;
    if (mus.sujo && mus.sujo.includes(k)) { // timbre quebrado: degraus na onda
      const w = guarda(ctx.createWaveShaper()), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = .55 * x + .45 * Math.round(x * 9) / 9; } w.curve = cv; c.connect(w); saida = w;
    }
    saida.connect(pn); pn.connect(f.bus); const s = ganho(r); pn.connect(s); s.connect(f.env);
    if (e && f.eco) { const q = ganho(e); saida.connect(q); q.connect(f.eco); }
    f.canais[k] = c;
  }
  return f;
}
const desliga = n => { try { n.disconnect(); } catch (e) {} };
const para = (s, t) => { try { s.stop(t); } catch (e) {} };
function matar(v) { vivas.delete(v); for (const s of v.fontes) { s.onended = null; para(s, 0); } v.nos.forEach(desliga); v.nos.length = v.fontes.length = 0; }
function fecharFaixa(f) {
  if (f.morta) return; f.morta = true;
  for (const v of [...vivas]) if (v.f === f) matar(v);
  para(f.vib, 0); f.nos.forEach(desliga); f.nos.length = 0; f.canais = {};
}
function encerrar(v, t) { if (v.ini >= t) { matar(v); return; } v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .012); v.fim = t; for (const s of v.fontes) para(s, t + .08); }

/* respeita o teto de vozes em todo o trecho [t, fim]: cede primeiro quem já está saindo, depois o menos importante e mais antigo */
function cabe(pr, t, fim) {
  for (;;) {
    const L = []; for (const v of vivas) if (v.fim > t && v.ini < fim) L.push(v);
    if (L.length < MAX_VOZES) return true;
    let cheio = null, q = t;
    for (const x of [null, ...L]) { const u = x ? x.ini : t; if (u < t) continue; const s = L.filter(v => v.ini <= u && v.fim > u); if (s.length >= MAX_VOZES) { cheio = s; q = u; break; } }
    if (!cheio) return true;
    const nota = v => (v.f.saindo ? 0 : 1000) + v.pr * 10 + (v.ini - t), pior = cheio.reduce((m, v) => nota(v) < nota(m) ? v : m);
    if (!pior.f.saindo && pior.pr > pr) return false;
    encerrar(pior, q);
  }
}
function registrar(v) {
  vivas.add(v); let falta = v.fontes.length;
  for (const s of v.fontes) s.onended = () => { if (--falta === 0) matar(v); };
}
function tocar(f, e, quando) {
  const ch = f.canais[e.tipo === 'perc' ? 'perc' : e.i], t = quando + e.h + (e.rasga || 0);
  if (!cabe(e.pr, t, t + (e.tipo === 'perc' ? .9 : e.d + INS[e.i].sol))) return;
  const g = ctx.createGain(), v = { f, pr: e.pr, ini: t, fim: 0, g, nos: [g], fontes: [] }; g.connect(ch);
  const no = n => { v.nos.push(n); return n; }, fonte = s => { v.fontes.push(s); return no(s); };
  if (e.tipo === 'perc') {
    const s = fonte(ctx.createBufferSource()), a = batida(e.som, PERC); s.buffer = a.buf; s.playbackRate.value = e.som === 'timpano' ? hz(e.m) / 130.81 : .98 + e.v * .04;
    g.gain.value = e.v * PERC[e.som][1]; s.connect(g); s.start(t); v.fim = t + a.buf.duration * .7 / s.playbackRate.value; registrar(v); return;
  }
  const d = INS[e.i], vol = e.v, fq = hz(e.m), solta = t + Math.max(.05, e.d); let entra = g;
  if (d.abre || d.corte || d.luz) { // filtro que abre no ataque
    const lp = no(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.Q.value = .8; lp.connect(g); entra = lp;
    if (d.luz) lp.frequency.value = d.luz[0] + d.luz[1] * vol * vol;
    else if (d.abre) {
      const [a, b, c] = d.abre, base = limite(fq * c, d.corte ? 1200 : 420, 5200), topo = limite(fq * b * (.6 + vol * .5), 700, 8500);
      lp.frequency.setValueAtTime(limite(fq * a, 200, 4000), t); lp.frequency.setTargetAtTime(topo, t, .018); lp.frequency.setTargetAtTime(base, t + .07, .16);
    } else lp.frequency.value = d.corte;
  }
  if (d.onda) {
    let prof = null;
    if (d.vib && e.d > .28) { prof = no(ctx.createGain()); prof.gain.setValueAtTime(0, t); prof.gain.setValueAtTime(0, t + .16); prof.gain.linearRampToValueAtTime(d.vib, t + .5); f.vib.connect(prof); }
    for (let k = 0; k < (d.dupla ? 2 : 1); k++) {
      const o = fonte(ctx.createOscillator()), ds = d.dupla ? (k ? d.dupla : -d.dupla) : 0; o.setPeriodicWave(onda(e.i)); o.frequency.value = fq;
      if (d.sopro || d.escorrega) { o.detune.setValueAtTime(ds - 28, t); o.detune.setTargetAtTime(ds, t, .018); } else o.detune.value = ds;
      if (prof) prof.connect(o.detune); o.connect(entra);
    }
    if (d.sopro) { // ar no ataque
      const s = fonte(ctx.createBufferSource()), bp = no(ctx.createBiquadFilter()), gs = no(ctx.createGain()); s.buffer = G.ruido; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = Math.min(7000, fq * 3); bp.Q.value = 1.2;
      gs.gain.setValueAtTime(d.sopro * 2.2, t); gs.gain.setTargetAtTime(d.sopro * .5, t + .02, .05); s.connect(bp); bp.connect(gs); gs.connect(g);
    }
  } else {
    const s = fonte(ctx.createBufferSource()), a = amostra(e.i, e.m), raz = Math.pow(2, (e.m - a.k) / 12); s.buffer = a.buf; s.playbackRate.value = raz; s.loop = !!d.laco; s.connect(entra);
    if (d.bamba) { const w = no(ctx.createGain()); w.gain.value = raz * .009; f.vib.connect(w); w.connect(s.playbackRate); }
    if (!d.laco) { // já traz o próprio decaimento; só abafa ao soltar
      g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, solta, d.sol / 3);
      v.fim = Math.min(t + a.buf.duration / raz, solta + d.sol * 1.2); s.start(t); s.stop(solta + d.sol * 2); registrar(v); return;
    }
    v.desl = (e.m * .37 + e.t * .61) % 2.9;
  }
  const at = Math.min(d.at, Math.max(.02, e.d * .5));
  g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(vol, t, at / 3);
  if (d.cai) g.gain.setTargetAtTime(vol * d.cai[0], t + at, d.cai[1]);
  g.gain.setTargetAtTime(0, solta, d.sol / 4); v.fim = solta + d.sol;
  for (const s of v.fontes) { if (v.desl !== undefined) s.start(t, v.desl); else s.start(t); s.stop(solta + d.sol * 1.8); }
  registrar(v);
}

/* agenda o que cai dentro do horizonte; se a página travou, pula o que já passou sem despejar tudo junto */
function pulso() {
  const agora = ctx.currentTime;
  somem = somem.filter(f => { if (agora < f.fim) return true; fecharFaixa(f); return false; });
  if (vinheta && agora > vinheta.fim) { fecharFaixa(vinheta); vinheta = null; }
  const f = atual;
  if (f && !f.parada && (offline || ctx.state === 'running')) {
    const ev = f.c.ev;
    if (agora - (f.t0 + ev[f.i].t) > 1) f.t0 = agora + .06 - ev[f.i].t;
    for (;;) {
      const e = ev[f.i], t = f.t0 + e.t; if (t > agora + HORIZONTE) break;
      if (t > agora - .03) tocar(f, e, Math.max(t, agora + .005));
      if (++f.i >= ev.length) { f.i = 0; f.volta++; f.t0 += f.c.dur; }
    }
  }
  if (!atual && !somem.length && !vinheta) { clearInterval(relogio); relogio = 0; }
}
const ligarRelogio = () => { if (!relogio && !offline) relogio = setInterval(pulso, PULSO); };

function comecar(f, seg) { // começa na seção pedida
  f.i = Math.max(0, f.c.ev.findIndex(e => e.t >= seg - 1e-6));
  { const ate = f.c.ev[f.i].t + .5; for (let i = f.i; i < f.c.ev.length && f.c.ev[i].t < ate; i++) preparar(f.c.ev[i]); } // o resto já vem pronto ou é feito na hora de tocar
  const agora = ctx.currentTime, t = agora + .07, suave = seg > 0 || somem.length > 0; f.t0 = t - seg; f.parada = false;
  for (const b of [f.bus, f.env]) { b.gain.cancelScheduledValues(0); b.gain.setValueAtTime(suave ? 0 : f.mus.ganho, agora); if (suave) b.gain.setTargetAtTime(f.mus.ganho, t, .1); }
  ligarRelogio(); pulso();
}
function posicao(f) { const d = f.c.dur; return (((ctx.currentTime - f.t0) % d) + d) % d; }
function secaoDe(f) { const p = posicao(f) + .05; let s = 0; for (const x of f.c.secs) if (x.t <= p) s = x.t; return s; }
function sumir(f, seg) {
  const t = ctx.currentTime; if (f.mus.regiao) posicoes[f.nome] = { p: f.parada ? f.guarda || 0 : secaoDe(f), t };
  f.saindo = true; f.fim = t + seg;
  for (const b of [f.bus, f.env]) { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, seg / 5); }
  for (const v of [...vivas]) if (v.f === f) { if (v.ini > t + .1) matar(v); else if (v.fim > f.fim) { v.fim = f.fim; for (const s of v.fontes) para(s, f.fim); } }
  somem.push(f); while (somem.length > 2) fecharFaixa(somem.shift());
}
function play(nome) {
  if (!MUSICAS[nome]) return false;
  if (!ctx) { pendente = nome; return true; }
  if (atual && atual.nome === nome) return true;
  if (atual) { if (atual.parada) fecharFaixa(atual); else sumir(atual, .9); }
  const f = atual = abrirFaixa(MUSICAS[nome], nome, G.musica), g = posicoes[nome]; f.duck.gain.value = 1;
  f.guarda = g && ctx.currentTime - g.t < 240 ? g.p : 0;
  if (ligado && !escondido) comecar(f, f.guarda);
  return true;
}
function stop() { pendente = null; if (!atual) return; const f = atual; atual = null; if (f.parada) fecharFaixa(f); else { sumir(f, .6); ligarRelogio(); } }

function congelar() { // para sem perder o lugar
  if (vinheta) { fecharFaixa(vinheta); vinheta = null; }
  somem.forEach(fecharFaixa); somem = [];
  if (atual && !atual.parada) { atual.guarda = secaoDe(atual); atual.parada = true; for (const v of [...vivas]) if (v.f === atual) matar(v); }
  clearInterval(relogio); relogio = 0;
}
function retomar() {
  G.musica.gain.cancelScheduledValues(0); G.musica.gain.value = 1;
  if (atual && atual.parada) { atual.duck.gain.cancelScheduledValues(0); atual.duck.gain.value = 1; comecar(atual, atual.guarda || 0); }
}
function visivel() {
  const h = document.hidden; if (h === escondido) return; escondido = h;
  if (h) congelar(); else if (ligado) { acordar(); retomar(); }
}
function setOn(v) {
  v = !!v; if (v === ligado) return; ligado = v; if (!ctx) return;
  const t = ctx.currentTime; G.geral.gain.cancelScheduledValues(t); G.geral.gain.setTargetAtTime(v ? 1 : 0, t, .02);
  if (!v) setTimeout(() => { if (!ligado) congelar(); }, 120); else if (!escondido) { acordar(); retomar(); }
}
function sting(nome) {
  const m = VINHETAS[nome]; if (!m) return 0; const c = compilar(m, nome); if (!ctx || !ligado || escondido) return c.dur;
  if (vinheta) fecharFaixa(vinheta);
  c.ev.forEach(preparar);
  const f = vinheta = abrirFaixa(m, nome, G.vinhetas), t = ctx.currentTime + .03, curta = nome === 'item' || nome === 'nivel'; f.fim = t + c.dur + 1.5;
  for (const g of [G.musica.gain, atual && atual.duck.gain]) if (g) { g.cancelScheduledValues(t); g.setTargetAtTime(curta ? .4 : .1, t, .04); g.setTargetAtTime(1, t + c.dur * .9, .35); }
  for (const e of c.ev) tocar(f, e, t + e.t);
  ligarRelogio(); return c.dur;
}
function sfx(nome, n) {
  if (nome === 'passo' && typeof n === 'string' && EFEITOS['passo' + n]) nome = 'passo' + n; const pisa = nome.startsWith('passo');
  const d = EFEITOS[nome]; if (!d || !ctx || !ligado || escondido) return;
  const t = ctx.currentTime; if (t - (ultimo[nome] === undefined ? -1 : ultimo[nome]) < .035 || !cabe(8, t, t + .7)) return; ultimo[nome] = t;
  const s = ctx.createBufferSource(), g = ctx.createGain(), a = batida(nome, EFEITOS), varia = pisa ? .14 : nome === 'golpe' || nome === 'pedra' ? .07 : nome === 'moeda' ? .05 : 0;
  let raz = 1 + (Math.random() * 2 - 1) * varia;
  if (nome === 'luz') { degrau = n >= 1 ? (Math.floor(n) - 1) % 12 : degrau % 12; raz = hz(DEGRAUS[degrau]) / hz(76); degrau++; }
  s.buffer = a.buf; s.playbackRate.value = raz; g.gain.value = d[1] * (pisa ? .75 + Math.random() * .35 : 1); s.connect(g); g.connect(G.efeitos);
  const v = { f: SOLTO, pr: 8, ini: t, fim: t + a.buf.duration * .7 / raz, g, nos: [g, s], fontes: [s] }; s.start(); registrar(v);
  if (ambAlvo === 'gruta' && salas.caverna) { const e = ctx.createGain(); e.gain.value = pisa ? .5 : .8; g.connect(e); e.connect(salas.caverna); v.nos.push(e); } // na gruta, tudo ecoa
  if (CEDE[nome] && !vinheta) { const q = G.fundo.gain; q.cancelScheduledValues(t); q.setTargetAtTime(FUNDO * .5, t, .03); q.setTargetAtTime(FUNDO, t + CEDE[nome], .35); }
}

window.MUSIC = {
  init, play, stop, sting, sfx, setOn, ambiente,
  get faixa() { return atual ? atual.nome : null; },
  _t: { // só para testes
    MUSICAS, VINHETAS, INS, PERC, EFEITOS, DEGRAUS, compilar, pulso, hz,
    vozes(t) { let n = 0; for (const v of vivas) if (v.ini <= t && v.fim > t) n++; return n; },
    estado: () => ({ vivas: vivas.size, somem: somem.length, relogio: !!relogio, vinheta: !!vinheta, fila: fila.length, cache: cache.size, volta: atual ? atual.volta : 0, pos: atual && !atual.parada ? posicao(atual) : -1, parada: atual ? atual.parada : null, mem: [...cache.values()].reduce((s, a) => s + a.buf.length * 4, 0) })
  }
};
})();

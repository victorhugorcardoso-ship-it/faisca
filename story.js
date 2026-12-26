/* Faísca, Capítulo 1: roteiro. Só dados, sem DOM.
   Regras para quem integra:
   - flag = último marco CONCLUÍDO. quests[flag] é o objetivo enquanto essa flag é a mais recente.
   - npcs[].byFlag já sai preenchido até "fim" a partir da primeira flag escrita. Sem entrada para a flag atual = NPC ainda não aparece.
   - Em choice, guarde o índice escolhido em vesperDepois: final.porEscolha[índice] toca antes de final.lines.
   - Em battle, {ally} e {foe} são trocados pelos nomes em campo.
   - As descrições de moves seguem os tipos (dano, cura, escudo...) de balance.js, na mesma ordem.
   - Em abertura e final, a linha da lanterna é feita pelo jogador, com o dedo (STORY.sinal).
   - "• • ———" é um sinal de luz (dois curtos, um longo). Se der, pisque a tela ou o lampião no mesmo ritmo. */
(function () {
const L = (who, t) => ({ who, t });
const SINAL = '• • ———';

const STORY = {
  hero: 'Dalva',
  title: 'Faísca',
  chapter: 'Capítulo 1: Dois curtos, um longo',
  tagline: 'A luz da vila está indo embora. Alguém sabe para onde.',

  regions: { vila: 'Beira-Clara', floresta: 'Mata dos Fios', gruta: 'Gruta do Eco', corrompida: 'Mata Torcida', torre: 'Torre' },

  chars: {
    dalva:    { name: 'Dalva', role: 'Acendedora de lampiões. Conserta primeiro, pergunta depois.' },
    tatu:     { name: 'Tatuzol', role: 'Parceiro de Dalva. Calmo, faminto e difícil de enganar.' },
    coruja:   { name: 'Corujisco', role: 'Anota tudo. Tem medo de trovão e não admite.' },
    lontra:   { name: 'Lontrilho', role: 'Cantor da gruta. Conversa com conchas por falta de plateia.' },
    ecoante:  { name: 'Ecoante', role: 'Salamandra cega da gruta. Conhece todos pelo som.' },
    vesper:   { name: 'Vésper', role: 'Guardiã da torre. Muito educada e muito cansada.' },
    cidalia:  { name: 'Dona Cidália', role: 'Acendeu os lampiões da vila antes de Dalva.' },
    nonato:   { name: 'Seu Nonato', role: 'Padeiro de forno frio.' },
    quiteria: { name: 'Quitéria', role: 'Está de mudança. Há semanas.' },
    bento:    { name: 'Bento', role: 'Menino que pisca de volta para as luzes.' },
    anselmo:  { name: 'Seu Anselmo', role: 'Carpinteiro da ponte.' },
    ofelia:   { name: 'Ofélia', role: 'Colhe cogumelos e fala baixo.' },
    gaspar:   { name: 'Gaspar', role: 'Mensageiro da torre.' },
    eco:      { name: 'Eco', role: 'Voz da gruta.' },
    lanterna: { name: 'Lanterna da Dalva', role: 'Sinal de luz.' },
    lampiao:  { name: 'Lampião da praça', role: 'Sinal de luz.' },
    fundo:    { name: 'Lá embaixo', role: 'Sinal de luz.' },
    acima:    { name: 'Rio acima', role: 'Sinal de luz.' }
  },

  scenes: {
    abertura: {
      when: 'Ao tocar em Jogar pela primeira vez, na praça, ao lado da fonte e de um lampião. No fim, marca a flag inicio.',
      lines: [
        L('dalva', 'Tatuzol! Janta!'),
        L('lanterna', SINAL),
        L('tatu', 'Ó, já vi. Dois curtos, um longo. A vila inteira já viu. Tem bolinho?'),
        L('dalva', 'Tem o de ontem.'),
        L('tatu', 'Ontem é bom. Já tá no jeito.'),
        L('lampiao', SINAL),
        L('tatu', 'Dalva. O lampião da praça também tá chamando pra janta.'),
        L('dalva', 'É mau contato. Dá licença, que eu conserto. Pá!'),
        L('tatu', 'Você bateu nele.'),
        L('dalva', 'E parou de piscar.'),
        L('cidalia', 'Parou porque apagou, menina. É a sétima luz esta semana. A Quitéria já está amarrando as malas.'),
        L('dalva', 'Ninguém mais vai embora. Eu vou na torre, conserto o que quebrou e volto antes do sono.'),
        L('cidalia', 'Não seria bom ver primeiro o que é?'),
        L('dalva', 'Vejo enquanto conserto.'),
        L('tatu', 'Eu levo o bolinho.')
      ]
    },

    lutaTutorial: {
      when: 'Ao chegar perto da primeira Mariflux, na beira da vila. Depois das falas começa a luta. Ao vencer, marca luta1.',
      lines: [
        L('dalva', 'Uma Mariflux aqui? Elas nem gostam de vila.'),
        L('tatu', 'Tá tremendo. Eu fico igualzinho com fome.'),
        L('cidalia', 'É falta de luz. A estática acumula e dói. Ela precisa gastar isso em alguém.'),
        L('tatu', 'Alguém sou eu, né?'),
        L('dalva', 'Você tem casca. Rola nela que eu marco o tempo!'),
        L('cidalia', 'Toque quando o anel branco encostar no dourado. Nem antes, nem depois.'),
        L('dalva', 'Antes eu sei fazer.'),
        L('tatu', 'A gente sabe que você sabe.')
      ]
    },

    coruja: {
      when: 'Na floresta, ao chegar perto do Corujisco. Ele se junta no fim (vinheta novoParceiro). Marca coruja.',
      lines: [
        L('coruja', 'Parada. Você está pisando em terça-feira.'),
        L('dalva', 'Em quê?'),
        L('coruja', 'No meu registro. Cada pedra é uma luz que apagou. Você chutou duas.'),
        L('tatu', 'Essa aqui é de comer?'),
        L('coruja', 'Essa é quinta-feira. Devolva.'),
        L('dalva', 'Se você anota, então sabe o que quebrou!'),
        L('coruja', 'Nada quebrou. Defeito não tem horário, e isto tem: uma luz a menos a cada pôr do sol.'),
        L('coruja', 'Há também um pisca-pisca. Dois curtos, um longo. Quarenta noites seguidas.'),
        L('dalva', 'Isso sou eu, chamando ele pra jantar.'),
        L('coruja', 'Ao anoitecer, é você. Quatro minutos depois, não é ninguém que eu conheça.'),
        L('tatu', 'Alguém janta mais tarde.'),
        L('dalva', 'É mau contato! Vem com a gente até a torre que eu te mostro.'),
        L('coruja', 'A luz não some na torre. Some no rio, dentro da Gruta do Eco. Vou com vocês, pelos números.'),
        L('tatu', 'Deu trovão ali atrás. Por isso que você tá debaixo de mim?'),
        L('coruja', 'Estou conferindo a sua altura.')
      ]
    },

    grutaEntrada: {
      when: 'Ao entrar na gruta pela primeira vez. Marca gruta.',
      lines: [
        L('dalva', 'Oi!'),
        L('eco', 'Oi!'),
        L('tatu', 'Eco bom. Caprichado.'),
        L('eco', '…Oi?'),
        L('coruja', 'O segundo veio com ponto de interrogação.'),
        L('dalva', 'Eco faz isso.'),
        L('coruja', 'Não faz.'),
        L('dalva', 'Não dá tempo de bater papo com parede. Olha o fio: a luz da vila entra toda aqui.'),
        L('coruja', 'Entra e não teria por onde sair. O rio acaba nesta gruta, segundo todos os mapas.'),
        L('tatu', 'Quem fez os mapas?'),
        L('coruja', 'Gente da sua vila.'),
        L('dalva', 'Shh. Tem alguém cantando lá no fundo.'),
        L('coruja', 'Cantando é generosidade sua.')
      ]
    },

    lontra: {
      when: 'Dentro da gruta, ao chegar perto do Lontrilho. Ele se junta no fim (vinheta novoParceiro). Marca lontra.',
      lines: [
        L('lontra', 'Plateia! Senta, senta! Pedra seca é mais cara, pedra molhada é cortesia da casa!'),
        L('dalva', 'A gente só quer saber pra onde vai a luz.'),
        L('lontra', 'Pra baixo, ué. Quer concha? Essa é a Marlene. Não tá à venda, mas faz uma proposta.'),
        L('tatu', 'Ela fala?'),
        L('lontra', 'Só comigo, é tímida. Mas cês ouviram a música? O eco daqui faz segunda voz, coisa fina!'),
        L('coruja', 'Eco repete. Não faz segunda voz.'),
        L('lontra', 'Esse faz, chefia! Quando eu esqueço a letra ele até me espera, acredita?'),
        L('dalva', 'Volta. Como assim, pra baixo?'),
        L('lontra', 'No buraco do lago! Só que o Ecoante deitou em cima e não sai nem com pedido de autógrafo.'),
        L('lontra', 'É cego, mas ouve tudo. Um dia ouviu minha barriga lá da outra ponta. Morri de vergonha.'),
        L('tatu', 'Gostei dele.'),
        L('dalva', 'Me leva lá? Eu peço pra ele sair, conserto o fio e pronto.'),
        L('lontra', 'Levo! E fico, se der. Faz um mês que eu só converso com concha. Sem ofensa, Marlene.'),
        L('coruja', 'Registrado: somos quatro. E uma concha.')
      ]
    },

    ecoanteAntes: {
      when: 'Na beira do lago, ao chegar perto do Ecoante. Depois das falas começa a luta de chefe.',
      lines: [
        L('ecoante', 'Quatro. Uma pisa com pressa. Um ronca acordado.'),
        L('tatu', 'É a barriga. Desculpa.'),
        L('dalva', 'A luz da minha vila tá caindo nesse buraco. Você pode sair de cima, por favor?'),
        L('ecoante', 'Escute primeiro. Ali embaixo.'),
        L('dalva', 'Tô escutando cristal zumbir. Isso é fio frouxo. Uma martelada resolve.'),
        L('ecoante', 'Passei anos ouvindo só a mim. Se você fechar isto, volta o silêncio.'),
        L('dalva', 'E se eu não fechar, a minha vila fica vazia.'),
        L('coruja', 'Ele pediu que escutássemos. É um pedido barato, Dalva.'),
        L('dalva', 'Depois eu escuto. Prometo.'),
        L('ecoante', 'Já me falaram desse depois. Parece que nunca chega.'),
        L('lontra', 'Gente, só uma ideia: guarda esse martelo? Ele tem trauma. Eu também tô criando um.'),
        L('dalva', 'É só uma batidinha.'),
        L('ecoante', 'Martelo, não.')
      ]
    },

    ecoanteDepois: {
      when: 'Logo após vencer o Ecoante. No fim some a estática da ponte. Marca ecoante.',
      lines: [
        L('ecoante', 'Chega. Seu martelo caiu na água. Já me sinto melhor.'),
        L('dalva', 'Desculpa. Machucou?'),
        L('ecoante', 'Menos que o barulho. Venha. Ponha a mão no fio.'),
        L('dalva', 'Isso não tá frouxo nem quebrado. É um nó. E muito bem dado.'),
        L('coruja', 'Feito à mão. Eu disse que havia horário.'),
        L('ecoante', 'A guardiã da torre. Vem todo fim de tarde, aperta mais um pouco e manda a luz para baixo.'),
        L('dalva', 'A Vésper? Ela tá roubando a gente?'),
        L('ecoante', 'Ela pede licença antes de entrar.'),
        L('tatu', 'Ladrão educado, então.'),
        L('ecoante', 'Pergunte a ela. E pergunte quem canta.'),
        L('lontra', 'Quem canta sou eu, grandão! Eu e o… Ué. Eu e o eco. Né?'),
        L('ecoante', 'Vou calar o zumbido da ponte para vocês passarem. Pergunte.'),
        L('dalva', 'Tá bom. Eu pergunto.'),
        L('coruja', 'Registrado.')
      ]
    },

    ponte: {
      when: 'Ao pisar na ponte depois do Ecoante, antes da zona corrompida. Marca ponte.',
      lines: [
        L('coruja', 'Daqui se vê a vila. Onze luzes. Ontem eram doze.'),
        L('lontra', 'Que pequenininha! Cabia numa concha. Não em você, Marlene, para de se oferecer.'),
        L('dalva', 'A primeira que apagou foi a da Rute. Ela me chamou e eu falei: amanhã eu vejo.'),
        L('tatu', 'E viu?'),
        L('dalva', 'Vi a casa vazia. Foram embora de madrugada, sem acordar ninguém.'),
        L('tatu', 'Você nunca me contou.'),
        L('dalva', 'Tô contando andando, que rende mais.'),
        L('lontra', 'Ih, e o mato do lado de lá? Tá torcido feito pano de chão!'),
        L('coruja', 'O fio passa por baixo dele. Quem deu o nó puxou com força demais.'),
        L('dalva', 'Tá vendo? Olha o estrago que ela fez.'),
        L('tatu', 'Fez sozinha, pelo jeito. Trabalho desse tamanho.'),
        L('dalva', 'Anda, Tatuzol.')
      ]
    },

    vesperAntes: {
      when: 'Ao chegar perto da Vésper, na porta da torre. Depois das falas começa a luta de chefe.',
      lines: [
        L('vesper', 'Dalva, dos lampiões. Eu esperava alguém da vila. Esperava faz um mês.'),
        L('dalva', 'Como você sabe quem eu sou?'),
        L('vesper', 'Dois curtos, um longo. Vejo da janela toda noite. Sobrou bolinho?'),
        L('tatu', 'Não. Foi uma viagem longa.'),
        L('dalva', 'Foi você que deu o nó no fio. Tem gente largando a própria casa por sua causa!'),
        L('vesper', 'Eu sei. Conto as janelas daqui. Sente-se, por favor. A explicação é comprida.'),
        L('dalva', 'Então não dá tempo.'),
        L('coruja', 'Dalva. A pergunta. Está registrada.'),
        L('vesper', 'Que pergunta? Porque, se você soltar esse nó agora, lá embaixo…'),
        L('dalva', 'Me conta depois! Com a vila acesa você me conta o que quiser!'),
        L('vesper', 'Aí já não adianta. Desculpe, não posso deixar você passar.'),
        L('dalva', 'Tatuzol, comigo.'),
        L('tatu', 'Tô com você. Mas eu queria ter ouvido o resto.')
      ]
    },

    vesperDepois: {
      when: 'Após vencer a Vésper. A torre acende em dourado ANTES da primeira fala; corte a música na quinta. Marca vesper após a escolha.',
      lines: [
        L('lontra', 'Acendeu! Olha o rio, olha a vila, tudo dourado! Tô arrepiado até na concha!'),
        L('coruja', 'Quarenta e três luzes. Todas.'),
        L('dalva', 'Consertei. Tatuzol, eu consertei!'),
        L('lontra', 'Isso pede música! Vou cantar aqui no fio, que vai longe. Lá, lá, lááá…'),
        L('lontra', '…Ué. Cadê a minha segunda voz?'),
        L('vesper', 'Você disse para eu contar depois. É depois.'),
        L('dalva', 'Quem canta, Vésper?'),
        L('vesper', 'Beira-Funda. O rio não acaba na gruta, ele cai. Tem uma vila lá, vivendo da luz que pinga.'),
        L('coruja', 'Não consta em nenhum mapa.'),
        L('vesper', 'Nem eu sabia. Até você chamar seu amigo para jantar e alguém de lá responder.'),
        L('tatu', 'O lampião da praça. Não era defeito. Era oi.'),
        L('dalva', 'Eu bati nele.'),
        L('vesper', 'Comecei a mandar luz para eles. Ninguém veio conversar, e eu torci o fio sozinha. Errei nisso.'),
        L('dalva', 'E agora eu puxei tudo de volta. Como tá lá embaixo?'),
        L('vesper', 'Escuro. Mais do que antes. E o fio só afrouxa de madrugada.')
      ],
      choice: {
        ask: 'Dá para ouvir a festa da vila daqui. O que Dalva diz?',
        options: [
          { t: 'Eu desfaço isso agora.', reply: [
            L('vesper', 'Se puxar quente, arrebenta. Aí não sobra luz para ninguém.'),
            L('dalva', 'Então eu fico do lado até esfriar.'),
            L('tatu', 'Eu fico do lado de você. Sou bom em ficar.')
          ] },
          { t: 'Deixa a vila ter esta noite.', reply: [
            L('vesper', 'Eles merecem. Só não esqueça que lá embaixo também é esta noite.'),
            L('dalva', 'Não vou esquecer.'),
            L('coruja', 'Uma noite. Vou marcar com pedra.')
          ] },
          { t: 'Não sei o que dizer.', reply: [
            L('tatu', 'Ufa. Eu também não.'),
            L('vesper', 'Podemos não saber juntos. Eu estava fazendo isso sozinha.')
          ] }
        ]
      }
    },

    final: {
      when: 'De volta à praça, de madrugada, ao tocar no lampião ao lado da fonte. Música final a partir do sinal de Lá embaixo. Marca fim.',
      porEscolha: [
        [ L('tatu', 'Você tá segurando esse fio há três horas. Ele esfria sozinho, sabia?'),
          L('dalva', 'Sabia. Tô treinando.') ],
        [ L('coruja', 'Uma noite, você disse. Está quase no fim.'),
          L('dalva', 'Eu sei. A Quitéria até dançou com o padeiro.') ],
        [ L('tatu', 'E aí? Já sabe o que dizer?'),
          L('dalva', 'Ainda não. Vou começar perguntando.') ]
      ],
      lines: [
        L('cidalia', 'A vila inteira na festa e você plantada aqui, do lado do lampião.'),
        L('dalva', 'A senhora sabia de Beira-Funda?'),
        L('cidalia', 'Sabia que rasparam a placa. A Vésper quis conversar e eu falei: depois da colheita.'),
        L('tatu', 'Ó. A luz mexeu. O fio afrouxou.'),
        L('dalva', 'Então desce metade. Um lampião sim, um não. A senhora me ajuda a explicar pra vila?'),
        L('cidalia', 'Vão reclamar. Vou buscar umas cadeiras.'),
        L('lanterna', SINAL),
        L('lontra', 'Nada… Vai ver a pessoa saiu de perto. Acontece. Eu saio de perto toda hora.'),
        L('tatu', 'Não vai bater nele?'),
        L('dalva', 'Não. Vou esperar.'),
        L('fundo', SINAL),
        L('coruja', 'Um. Nove. Trinta e dois… Dalva, vou precisar de mais pedras.'),
        L('acima', '——— ———'),
        L('coruja', 'Este não veio de baixo. Veio de rio acima.'),
        L('cidalia', 'Rio acima não mora ninguém. Está em todos os mapas.'),
        L('tatu', 'Quem fez os mapas?')
      ]
    }
  },

  quests: {
    inicio:  { t: 'Ajude a Mariflux agitada na beira da vila' },
    luta1:   { t: 'Siga a trilha para a floresta' },
    coruja:  { t: 'Encontre a entrada da Gruta do Eco' },
    gruta:   { t: 'Descubra quem está cantando na gruta' },
    lontra:  { t: 'Fale com o Ecoante, na beira do lago' },
    ecoante: { t: 'Atravesse a ponte. E lembre da pergunta' },
    ponte:   { t: 'Suba até a torre e encontre Vésper' },
    vesper:  { t: 'Volte ao lampião da praça' },
    fim:     { t: 'Fim do Capítulo 1. Passeie e converse' }
  },

  // Texto curto quando o jogador tenta passar antes da hora.
  gates: {
    floresta: L('tatu', 'A Mariflux ainda tá tremendo ali. Não vou deixar ela assim.'),
    gruta:    L('dalva', 'Uma gruta. Bonita, mas a torre fica pro outro lado. Melhor ver a floresta antes.'),
    lago:     L('coruja', 'A cantoria vem do outro lado. Sugiro começar por ela.'),
    ponte:    L('tatu', 'A ponte tá zumbindo. Pus uma pata e ela dormiu. A pata.'),
    torre:    L('dalva', 'É aqui. Respira. Tá, respirei.')
  },

  npcs: [
    { id: 'cidalia', region: 'vila', byFlag: {
      inicio: ['A Mariflux está ali na beira da vila. Vá com calma. Eu disse calma, Dalva.'],
      luta1: ['Cinquenta anos acendendo lampião e nunca vi noite tão comprida.', 'Bebam da fonte antes de pegar a trilha.'],
      coruja: ['Um Corujisco? Não discuta horário com ele. Perdi uma tarde nisso.'],
      gruta: ['A gruta? O rio acaba ali, não tem nada. Foi assim que me ensinaram.'],
      ecoante: ['Um nó? A Vésper esteve aqui mês passado, querendo conversar sobre o rio.', 'Era época de colheita. Eu disse que depois a gente via.'],
      vesper: ['Que luz bonita! Por que essa cara, menina?'],
      fim: ['Contei para a vila. Três reclamaram, dois choraram e um dormiu na cadeira.', 'A Vésper vem amanhã. Já separei a xícara boa.']
    } },
    { id: 'nonato', region: 'vila', byFlag: {
      inicio: ['Forno frio, massa triste. Isto aqui era para ser um pão.', 'Leve. Segura porta que é uma beleza.'],
      coruja: ['Estou assando com uma vela. Sai um pãozinho por hora. O próximo já tem dono: eu.'],
      lontra: ['Sua lontra quis pagar o pão com uma concha. Depois chorou e pediu a concha de volta.'],
      ponte: ['A vela acabou. Hoje o cardápio é farinha.'],
      vesper: ['O forno acendeu de uma vez e queimou tudo! Nunca fiquei tão feliz com pão queimado!'],
      fim: ['Meia luz, meia fornada. Mesmo assim separei uns pães para descer o rio.', 'Eles comem pão lá, não comem? Agora fiquei nervoso.']
    } },
    { id: 'quiteria', region: 'vila', byFlag: {
      inicio: ['Já embalei os pratos. Só falta decidir para onde eu vou.'],
      coruja: ['Embalei as cadeiras hoje cedo. Desde então estou em pé.'],
      gruta: ['Embalei o lampião sem querer. Procurei por ele duas horas, no escuro.'],
      ecoante: ['A carroça sai amanhã. Eu sei que falei isso ontem.'],
      vesper: ['Desfiz as malas, Dalva! Você me devolveu a minha casa!'],
      fim: ['Dei a luz da varanda para o pessoal de baixo. A da cozinha eu ainda estou pensando.']
    } },
    { id: 'bento', region: 'vila', byFlag: {
      inicio: ['O lampião da praça piscava pra mim. Aí você bateu nele.'],
      luta1: ['Agora quem pisca é a luz da minha janela! Minha mãe diz que é mosquito.'],
      gruta: ['Eu tapo a luz com a mão e ela responde. Mosquito não faz isso.'],
      ponte: ['Ontem eu pisquei boa-noite três vezes. Responderam as três!'],
      vesper: ['Tá tudo aceso e ninguém pisca mais. Acho que você consertou demais.'],
      fim: ['Inventei um sinal novo: curto, longo, curto. Quer dizer cachorro.', 'Eles responderam cachorro!']
    } },
    { id: 'anselmo', region: 'floresta', byFlag: {
      inicio: ['A ponte deu para zumbir. Quem pisa fica com a perna dormente até o jantar.'],
      coruja: ['O zumbido vem pela água, lá dos lados da gruta. Eu faço ponte, não faço milagre.'],
      ecoante: ['Parou de zumbir! Já atravessei três vezes só por gosto.'],
      ponte: ['Cuidado do lado de lá. A mata entortou até as minhas tábuas de reserva.'],
      vesper: ['O rio clareou aqui em cima. Mas a água que desce para a gruta está preta.'],
      fim: ['Me pediram uma ponte para baixo. Isso se chama escada, mas eu faço.']
    } },
    { id: 'ofelia', region: 'gruta', byFlag: {
      gruta: ['Shh. Fale baixo. Os cogumelos não ligam, mas o grandão liga.'],
      lontra: ['Vai levar a lontra? Obrigada. Foi um mês inteiro do mesmo refrão.'],
      ecoante: ['Ele dormiu. Ronca em duas notas. Até que combina.'],
      vesper: ['Escureceu de repente. E ficou quieto. Eu vivia pedindo silêncio, mas não era este.'],
      fim: ['Voltaram a cantar lá embaixo. É o mesmo refrão da lontra. Ela ensinou para eles.']
    } },
    { id: 'gaspar', region: 'corrompida', byFlag: {
      ecoante: ['Mensageiro da torre. Avisos entregues na vila: três. Lidos: nenhum.', 'Um deles virou calço de mesa. Eu vi.'],
      vesper: ['Ela me ditou um aviso para Beira-Funda. Só tem uma palavra. Não vou dizer qual.'],
      fim: ['Leram o meu aviso em voz alta, na praça. Precisei me sentar um pouco.']
    } },
    { id: 'ecoante', region: 'gruta', byFlag: {
      ecoante: ['Ainda não perguntou. Dá para ouvir daqui.'],
      vesper: ['Pararam de cantar. Agora sou só eu de novo.'],
      fim: ['Ouviu? Voltaram. Cantam muito mal. Não conte a eles que eu disse isso.']
    } },
    { id: 'vesper', region: 'torre', byFlag: {
      vesper: ['Vá para casa. Eu fico com o fio até ele esfriar.', 'Diga à Dona Cidália que não guardei mágoa. Guardei uma cópia do aviso.'],
      fim: ['Dormi quatro horas. Tinha esquecido como era.', 'Eu também vi aquele sinal de rio acima. Desta vez, vamos conversar antes.']
    } }
  ],

  signs: [
    { region: 'vila', t: 'Vila de Beira-Clara, irmã de Beira-… (o resto da placa foi raspado)' },
    { region: 'vila', t: 'Da torre: precisamos conversar sobre o rio. Assinado, V. (Alguém escreveu embaixo: depois.)' },
    { region: 'floresta', t: 'Gruta do Eco. Favor não gritar. Se responderem, favor não insistir.' },
    { region: 'floresta', t: 'Ponte do Anselmo. Uma pessoa por vez. Tatu conta como duas.' },
    { region: 'gruta', t: 'Fim do rio. Daqui para baixo não mora ninguém. (Riscaram a palavra "não".)' },
    { region: 'corrompida', t: 'Terceiro aviso: vou baixar a luz da vila aos poucos. Por favor, venham falar comigo. V.' },
    { region: 'torre', t: 'A porta está aberta. Tem chá. V.' }
  ],

  items: {
    seiva:    { name: 'Seiva Morna', desc: 'Recupera vida. Gruda nos dentes, mas ninguém reclama.' },
    centelha: { name: 'Centelha de Bolso', desc: 'Recupera energia. Faz cócegas na mão de quem carrega.' },
    orvalho:  { name: 'Orvalho da Manhã', desc: 'Reanima um parceiro cansado. Melhor que balde de água.' }
  },

  moves: {
    tatu: [
      [['Rolo de Casca', 'Dano forte. Frear é problema dos outros.'], ['Bola Fechada', 'Escudo: segura parte do próximo golpe.']],
      [['Atropelo Âmbar', 'Dano forte. O mesmo rolo, com mais tatu.'], ['Sol das Onze', 'Causa dano e recupera vida. Quase um lanche.']],
      [['Placa sobre Placa', 'Dano enorme, com o peso do casco inteiro.'], ['Verão Inteiro', 'Causa dano e recupera vida no calor guardado.']]
    ],
    lontra: [
      [['Refrão da Maré', 'Cura quem luta e um pouco de quem espera.'], ['Roda de Conchas', 'Escudo: segura boa parte de dois golpes.']],
      [['Correnteza', 'Causa dano e traz vida de volta na água.'], ['Parede de Conchas', 'Escudo forte por dois golpes. A Marlene fica atrás.']],
      [['Bis Geral', 'Cura muito, inclusive quem está no banco.'], ['Onda Comprida', 'Dano forte. Volta trazendo vida.']]
    ],
    coruja: [
      [['Bicada Exata', 'Dano forte, no ponto certo. Ele mediu antes.'], ['Estalo', 'Dano leve que atordoa. Disparado de olhos fechados.']],
      [['Rasante', 'Dano forte, em ângulo reto. Não recomendado.'], ['Trovão Pontual', 'Causa dano e atordoa. Só ele se assusta.']],
      [['Asa de Para-raios', 'Dano enorme, com as penas carregadas.'], ['Céu Fechado', 'Tempestade que atordoa. Ele finge que está calmo.']]
    ],
    mariflux: ['Pó de Estática', 'Sede de Luz'],
    gotejo: ['Pingo Gelado', 'Goteira Mansa'],
    brasouro: ['Cabeçada Quente', 'Casca em Brasa'],
    ecoante: ['Rabo no Lago', 'Grito de Volta'],
    vesper: ['Cinza das Asas', 'Quarto Aviso']
  },

  // Fichas escritas pelo Corujisco.
  codex: {
    tatu: 'Tatuzol. Come a cada duas horas. Entre uma e outra, percebe coisas que eu deixei passar. Irritante.',
    lontra: 'Lontrilho. Falou por onze minutos sem respirar. Tem vinte e seis conchas, todas com nome.',
    coruja: 'Corujisco. Observador excelente. Não tem medo de trovão. Ficha escrita por fonte confiável.',
    mariflux: 'Mariposa de estática. Fica agitada quando falta luz. Depois da luta, voa reto. Antes, não.',
    gotejo: 'Água-viva de estalactite. Pinga no mesmo lugar por anos. Não gosta de quem está nesse lugar.',
    brasouro: 'Besouro de brasa. Aqueceu demais quando o fio foi torcido. Só quer uma pedra fria.',
    ecoante: 'Salamandra cega. Contou meus batimentos e acertou. Guardava a gruta para não perder a companhia.',
    vesper: 'Guardiã da torre. Tem as asas chamuscadas do fio. Mandou três avisos. Eu teria lido.'
  },

  battle: {
    start: ['{foe} apareceu, tremendo sem parar!', '{foe} precisa gastar energia. Em vocês.'],
    startBoss: { ecoante: 'O Ecoante sai da água para proteger o buraco!', vesper: 'Vésper abre as asas chamuscadas e fecha a passagem!' },
    ask: ['O que {ally} faz?'],
    ring: ['Toque quando os anéis se encontrarem!'],
    perfect: ['Na mosca!', 'Em cheio!', 'Tempo perfeito!'],
    good: ['Boa!', 'Pegou!'],
    miss: ['Cedo demais ou tarde demais.', 'Passou da hora.'],
    strong: ['Pegou no ponto fraco!'],
    weak: ['{foe} mal sentiu.'],
    noEnergy: ['Falta energia. O ataque simples recupera.'],
    evolve: ['A luz de {ally} transbordou!'],
    evolveEnd: ['A luz baixou. {ally} volta ao tamanho de sempre.'],
    swap: ['{ally} entra na luta!'],
    warn: ['{foe} está juntando força. Cuidado!'],
    exposed: ['{foe} perdeu o equilíbrio. É agora!'],
    stunned: ['{foe} se atordoou e perdeu a vez.'],
    shield: ['{ally} levantou a proteção.'],
    // Regras especiais dos chefes (traits de balance.js).
    traits: {
      eco: L('ecoante', 'Esse golpe eu já ouvi. Repetido, dói menos.'),
      brasas: L('coruja', 'As brasas grudam em quem demora. Sugiro trocar de parceiro.')
    },
    faint: ['{ally} cansou e precisa descansar.'],
    flee: ['Vocês saíram de fininho.'],
    noFlee: ['Não dá para sair desta.'],
    win: ['{foe} se acalmou e foi embora mais leve.', '{foe} parou de tremer.', 'Passou. {foe} respira fundo e segue o caminho.'],
    winBoss: { ecoante: 'O Ecoante abaixa a cabeça e escuta.', vesper: 'Vésper fecha as asas e solta o fio.' },
    lose: ['Todos cansaram. Vocês acordam ao lado da fonte.', 'Não deu desta vez. A Dona Cidália trouxe cobertor.'],
    levelUp: ['{ally} subiu de nível!'],
    falas: {
      tatu:   { entra: 'Tô indo. Sem correr.', vence: 'Deu fome.', cansa: 'Vou deitar aqui um pouquinho.', evolui: 'Ó. Cresci.' },
      lontra: { entra: 'Meu público me chama!', vence: 'Obrigado, obrigado! Tem bis, hein?', cansa: 'Segura a Marlene pra mim…', evolui: 'Gente, olha o tamanho da minha voz!' },
      coruja: { entra: 'Conforme previsto.', vence: 'Vitória registrada.', cansa: 'Isto não vai para o registro.', evolui: 'Preciso refazer as minhas medidas.' }
    }
  }
};

// Completa as falas dos NPCs: cada flag sem texto repete a anterior.
const ORDEM = ['inicio', 'luta1', 'coruja', 'gruta', 'lontra', 'ecoante', 'ponte', 'vesper', 'fim'];
STORY.flags = ORDEM;
for (const n of STORY.npcs) {
  let ult = null;
  for (const f of ORDEM) { if (n.byFlag[f]) ult = n.byFlag[f]; else if (ult) n.byFlag[f] = ult; }
}

// ===================== EXPLORAÇÃO =====================
/* - precisa: parceiro cuja habilidade abre o caminho. de / ate: primeira e última flag em que aparece (ausente = sem limite).
   - Falas de quem ainda não entrou na equipe nunca aparecem, desde que precisa e de sejam respeitados. */

STORY.formas = {
  tatu: ['Tatuzol', 'Solargo', 'Solaréu'],
  lontra: ['Lontrilho', 'Marulontra', 'Abissontra'],
  coruja: ['Corujisco', 'Trovuja', 'Tempestruja']
};

/* Missões paralelas. pedido -> andamento -> achar (no local) -> conclusao (de volta ao dono).
   Se o jogador achar antes de falar com o dono, toque achar mesmo assim; na conversa, pedido e conclusao em seguida.
   conclusaoFim, quando existe, substitui conclusao nas flags vesper e fim. */
STORY.sides = [
  {
    id: 'laje', nome: 'A laje do forno', dono: 'nonato', region: 'vila', de: 'luta1', precisa: 'tatu', obst: 'pedra',
    objetivo: 'Ache a laje atrás da pedra rachada, na mata',
    volta: 'Leve a laje para o Seu Nonato',
    onde: 'Floresta, fora da trilha, atrás de uma pedra rachada. Laje plana com letras gravadas.',
    recompensa: { seiva: 3 },
    pedido: [
      L('nonato', 'Tem uma laje ótima de forno na mata, atrás de uma pedra rachada. Segura calor a noite toda.'),
      L('tatu', 'Laje quente é pão quente. Aceito.')
    ],
    andamento: [ L('nonato', 'E a laje? A massa está aqui, me olhando.') ],
    achar: [
      L('tatu', 'Achei! Pesa mais que eu.'),
      L('dalva', 'Tem coisa gravada. "Funda". E uma seta pra baixo.'),
      L('tatu', 'Não caiu aqui. Enterraram.')
    ],
    conclusao: [
      L('nonato', 'Funda, com seta para baixo? É instrução de assadeira!'),
      L('dalva', 'Acho que não é receita, seu Nonato.'),
      L('nonato', 'Tudo é receita. Tome, para a viagem.')
    ],
    conclusaoFim: [
      L('nonato', 'Funda, com seta… Dalva, isto é placa de estrada. É o caminho de Beira-Funda!'),
      L('dalva', 'Vamos pôr de volta no lugar?'),
      L('nonato', 'Assim que o pão sair de cima. Tome, para a viagem.')
    ]
  },
  {
    id: 'poste', nome: 'O poste do Bento', dono: 'bento', region: 'vila', de: 'coruja', precisa: 'coruja', obst: 'fio',
    objetivo: 'Religue o fio do poste velho da mata',
    volta: 'Conte ao Bento que o poste acendeu',
    onde: 'Floresta, clareira do poste velho, com um fio de cristal partido no chão. O poste acende depois da terceira fala.',
    recompensa: { centelha: 2 },
    pedido: [
      L('bento', 'O poste velho da mata apagou. O fio partiu e eu não alcanço nem em cima do balde.'),
      L('coruja', 'Fio de cristal só religa com raio. Vou… consultar a minha agenda.')
    ],
    andamento: [ L('bento', 'Já foram lá? O Corujisco tá olhando muito pro chão.') ],
    achar: [
      L('coruja', 'Um momento. Estou contando até dez. Já passei de trinta.'),
      L('dalva', 'Você tem medo de raio?'),
      L('coruja', 'Caiu um na minha árvore. Contei os segundos para não gritar. Nunca mais parei de contar.'),
      L('tatu', 'Acendeu, ó. Quantos segundos deu?'),
      L('coruja', 'Desta vez eu esqueci de contar.')
    ],
    conclusao: [
      L('bento', 'Acendeu! Deu pra ver daqui! Ele ficou com medo?'),
      L('coruja', 'Fiquei.'),
      L('bento', 'Eu também ia ficar. Toma, eu tava guardando pra uma emergência.')
    ]
  },
  {
    id: 'prumo', nome: 'O prumo do Anselmo', dono: 'anselmo', region: 'floresta', de: 'lontra', precisa: 'lontra', obst: 'agua',
    objetivo: 'Busque o prumo no poço fundo, perto da ponte',
    volta: 'Devolva o prumo ao Seu Anselmo',
    onde: 'Margem do rio, no poço de água funda perto da ponte.',
    recompensa: { orvalho: 1 },
    pedido: [
      L('anselmo', 'Joguei meu prumo no poço para medir o fundo. A corda acabou antes do rio.'),
      L('lontra', 'Deixa comigo, chefia! Mergulhar é uma arte. Alguém segura a Marlene!')
    ],
    andamento: [ L('anselmo', 'Sem prumo eu só faço coisa torta. Não olhe para a minha cerca.') ],
    achar: [
      L('lontra', 'Achei o prumo! E achei… ué. Essa concha é a Odete.'),
      L('dalva', 'Mais uma da sua coleção?'),
      L('lontra', 'Da minha irmã. A turma toda desceu o rio, e eu fiquei pra terminar o refrão.'),
      L('tatu', 'Terminou?'),
      L('lontra', 'Falta o final. Vou entregar a Odete e canto pra ela o que já tem.')
    ],
    conclusao: [
      L('anselmo', 'Meu prumo! E o fundo do poço, como é?'),
      L('lontra', 'Não tem! A água vai, vai, e lá longe dá pra ver um clarãozinho.'),
      L('anselmo', 'Rio sem fundo. Hoje eu não durmo. Tome, você mereceu.')
    ]
  }
];

// 12 vaga-luzes: luzinhas soltas do fio. Contador sugerido: STORY.luzes.contador com {n}.
STORY.luzes = {
  nome: 'Vaga-luzes',
  contador: 'Vaga-luzes: {n} de 12',
  lista: [
    { id: 'l1', region: 'vila', onde: 'Dentro do balde virado, atrás da casa de telhado rosa.', fala: L('dalva', 'Luz solta? Ué. Luz mora em fio.') },
    { id: 'l2', region: 'vila', onde: 'Rodando a chaminé da padaria (telhado laranja). Desce quando Dalva chega perto.', fala: L('tatu', 'Veio pelo cheiro do pão. Eu entendo.') },
    { id: 'l3', region: 'vila', precisa: 'tatu', onde: 'Atrás da pedra rachada, no fundo da vila.', fala: L('tatu', 'Tava apertado aí, né? Pronto.') },
    { id: 'l4', region: 'floresta', onde: 'No oco do tronco caído, a poucos passos da trilha.', fala: L('dalva', 'Vem cá. Não, no nariz não!') },
    { id: 'l5', region: 'floresta', de: 'coruja', onde: 'Entre as pedras do registro do Corujisco.', fala: L('coruja', 'Isto não é pedra. E pousou bem no sábado.') },
    { id: 'l6', region: 'floresta', precisa: 'coruja', onde: 'No alto de um poste apagado. Desce quando o fio é ligado.', fala: L('coruja', 'Demorou quinze segundos para descer. Está perdoada.') },
    { id: 'l7', region: 'floresta', precisa: 'lontra', onde: 'Na ilhota do rio, do outro lado da água funda.', fala: L('lontra', 'Boiando de barriga pra cima! Essa tem berço!') },
    { id: 'l8', region: 'gruta', onde: 'Atrás da moita de cogumelos, fora do caminho principal.', fala: L('tatu', 'Achei que era cogumelo. Quase mordi.') },
    { id: 'l9', region: 'gruta', precisa: 'lontra', onde: 'No fundo de uma poça, depois que a água baixa.', fala: L('lontra', 'Marlene, essa é visita. Sem ciúme, hein?') },
    { id: 'l10', region: 'corrompida', onde: 'No galho mais baixo de uma árvore torta, remendada com pano.', fala: L('dalva', 'Tá toda encolhida. Pode vir, eu não aperto.') },
    { id: 'l11', region: 'corrompida', precisa: 'tatu', onde: 'Atrás da pedra rachada, perto do Gaspar.', fala: L('tatu', 'Essa pisca com sono. Vai devagar.') },
    { id: 'l12', region: 'torre', de: 'vesper', onde: 'Na janela da torre, ao lado das duas xícaras.', fala: L('vesper', 'Ela vinha toda noite. Achei que era o cansaço.') }
  ],
  premios: {
    6: { itens: { centelha: 1 }, lines: [
      L('tatu', 'Ó. Elas fizeram fila sozinhas.'),
      L('dalva', 'É uma curva. Parece o rio, só que continua depois da gruta.'),
      L('tatu', 'Falta metade do desenho.')
    ] },
    12: { itens: { orvalho: 1, seiva: 2 }, lines: [
      L('coruja', 'Doze. O desenho fechou. É o rio, em escala correta.'),
      L('dalva', 'Aqui é Beira-Funda. Essa é a nossa praça. E a torre.'),
      L('lontra', 'E aquela lá no alto, sozinha? Se perdeu, coitada?'),
      L('tatu', 'As outras onze tão viradas pra ela.')
    ] }
  }
};

/* Obstáculos. com = parceiro certo presente e de pé; sem = ausente ou cansado; feito = ao examinar de novo.
   Cada item é uma variação (lista de falas): sorteie uma, sem repetir a última. */
STORY.obst = {
  pedra: {
    nome: 'Pedra rachada', parceiro: 'tatu', acao: 'Quebrar',
    com: [
      [ L('tatu', 'Já tá rachada. Eu só termino.') ],
      [ L('dalva', 'Quer o martelo emprestado?'), L('tatu', 'Eu sou o martelo.') ],
      [ L('tatu', 'Licença, pedra.') ]
    ],
    sem: [ [ L('dalva', 'Rachou no meio. Um bom rolo de tatu resolve, mas o meu precisa descansar.') ] ],
    feito: [ [ L('dalva', 'Virou pedrinha. O Corujisco ia adorar.') ] ]
  },
  fio: {
    nome: 'Fio partido', parceiro: 'coruja', acao: 'Religar',
    com: [
      [ L('coruja', 'Afastem-se. Mais. Eu também vou me afastar.') ],
      [ L('coruja', 'Um raio pequeno. Bem pequeno. Quase um pensamento.') ],
      [ L('dalva', 'Eu ia dar um nó.'), L('coruja', 'Eu sei. Por isso vim depressa.') ]
    ],
    sem: [
      [ L('tatu', 'O fio partiu. Lambi uma ponta. Não recomendo.') ],
      [ L('dalva', 'Pra emendar isso eu precisava de um raio. Um raio com boa pontaria.') ]
    ],
    feito: [ [ L('dalva', 'Tá firme. E eu nem precisei bater.') ] ]
  },
  agua: {
    nome: 'Água funda', parceiro: 'lontra', acao: 'Baixar a água',
    com: [
      [ L('lontra', 'Ô, água! Dá uma agachadinha pra gente passar?') ],
      [ L('lontra', 'Essa eu conheço desde pingo! Ó como ela obedece!') ],
      [ L('tatu', 'Tá gelada?'), L('lontra', 'Tá ótima! Quer dizer, tá gelada.') ]
    ],
    sem: [
      [ L('tatu', 'Eu nado igual pedra. Já testei.') ],
      [ L('dalva', 'Não dá pé. Alguém que entende de água ia ajudar bastante.') ]
    ],
    feito: [ [ L('dalva', 'A água baixou e ficou. Educada, ela.') ] ]
  }
};

// Pontos para examinar.
STORY.vistas = [
  { id: 'casaRute', region: 'vila', onde: 'Casa fechada de telhado verde, a mais afastada da praça.', lines: [
    L('dalva', 'A casa da Rute. A cortina torta fui eu que costurei.'),
    L('tatu', 'Ela levou os móveis e deixou a cortina pra você.') ] },
  { id: 'mirante', region: 'vila', onde: 'Morrinho atrás das casas, de frente para a torre.', lines: [
    L('dalva', 'Quando eu era pequena, achava que a torre era um lampião de gigante.'),
    L('tatu', 'E quem acendia? Você de escada?') ] },
  { id: 'arvoreRaio', region: 'floresta', onde: 'Tronco queimado, partido ao meio, com um ninho vazio em cima.', lines: [
    L('dalva', 'Essa árvore levou um raio. Tem um ninho ali, todo arrumadinho.'),
    L('tatu', 'Com pedrinhas em fila. Já sei de quem é.') ] },
  { id: 'maos', region: 'gruta', onde: 'Parede úmida perto do lago, com marcas de mão na altura do chão.', lines: [
    L('dalva', 'Marcas de mão. E começam lá embaixo, dentro do buraco.'),
    L('tatu', 'Então é de quem subiu.') ] },
  { id: 'remendos', region: 'corrompida', onde: 'Fileira de árvores tortas, amarradas com tiras de pano e estacas.', lines: [
    L('dalva', 'Alguém amarrou estaca em cada árvore torta. Uma por uma.'),
    L('tatu', 'E regou. A terra ainda tá molhada.') ] },
  { id: 'janela', region: 'torre', onde: 'Janela baixa da torre, com uma cadeira do lado de dentro.', lines: [
    L('dalva', 'Dá pra ver a nossa praça inteira daqui. Ela só tem uma cadeira.'),
    L('tatu', 'E duas xícaras.') ] }
];

// Conversas enquanto andam. Balão pequeno, sem parar o jogo. Cada uma toca uma vez; intervalo sugerido: 60 s ou mais.
STORY.banter = [
  { id: 'b1', region: 'vila', com: ['tatu', 'coruja'], lines: [
    L('coruja', 'Você reconhece as pessoas pelo cheiro?'), L('tatu', 'Nome eu esqueço. Sopa, não.') ] },
  { id: 'b2', region: 'vila', com: ['tatu', 'lontra'], lines: [
    L('lontra', 'Que praça! E esse palco redondo com água?'), L('tatu', 'É a fonte.') ] },
  { id: 'b3', region: 'vila', com: ['coruja', 'lontra'], lines: [
    L('lontra', 'Quanto será que pagam por um show meu aqui?'), L('coruja', 'Dois pães. Três, se você parar.') ] },
  { id: 'b4', region: 'vila', com: ['tatu', 'coruja'], de: 'fim', lines: [
    L('coruja', 'Um lampião sim, um não. Ficou simétrico.'), L('tatu', 'E dá pra ver estrela. Eu nem sabia que tinha tanta.') ] },
  { id: 'b5', region: 'floresta', com: ['tatu', 'coruja'], lines: [
    L('tatu', 'Você dorme de dia ou de noite?'), L('coruja', 'Entre um trovão e outro. Quer dizer: de dia.') ] },
  { id: 'b6', region: 'floresta', com: ['tatu', 'coruja'], lines: [
    L('coruja', 'Deixamos pegadas. As suas têm migalha dentro.'), L('tatu', 'É pra saber voltar. E pra lanchar na volta.') ] },
  { id: 'b7', region: 'floresta', com: ['tatu', 'lontra'], lines: [
    L('lontra', 'Rolar não dá tontura, não?'), L('tatu', 'Dá. Aí eu rolo de volta pra desfazer.') ] },
  { id: 'b8', region: 'floresta', com: ['coruja', 'lontra'], lines: [
    L('lontra', 'Oi, árvore! Nada. Ô plateia difícil.'), L('coruja', 'Aquela é uma pedra.') ] },
  { id: 'b9', region: 'floresta', com: ['coruja', 'lontra'], lines: [
    L('coruja', 'Você deitou no meu domingo.'), L('lontra', 'E domingo é pra quê, chefia?') ] },
  { id: 'b10', region: 'gruta', com: ['tatu', 'coruja'], lines: [
    L('tatu', 'Aqui dentro a minha barriga ronca em dobro.'), L('coruja', 'O eco só repetiu uma. Foram três suas.') ] },
  { id: 'b11', region: 'gruta', com: ['coruja', 'lontra'], lines: [
    L('coruja', 'A sua última nota derrubou uma estalactite.'), L('lontra', 'Ela se jogou! É fã!') ] },
  { id: 'b12', region: 'gruta', com: ['tatu', 'lontra'], lines: [
    L('tatu', 'Quem dá nome pras conchas?'), L('lontra', 'Elas já vêm com nome. Eu só adivinho. Errei muito com a Marlene.') ] },
  { id: 'b13', region: 'gruta', com: ['tatu', 'lontra'], de: 'vesper', ate: 'vesper', lines: [
    L('lontra', 'Cantei baixinho agora. Ninguém fez a segunda voz.'), L('tatu', 'Canta de novo. Eu ronco junto.') ] },
  { id: 'b14', region: 'corrompida', com: ['coruja', 'lontra'], lines: [
    L('lontra', 'Esse mato me arrepia até o bigode!'), L('coruja', 'Fique perto. É para eu contar melhor. Só por isso.') ] },
  { id: 'b15', region: 'corrompida', com: ['tatu', 'coruja'], lines: [
    L('tatu', 'O chão aqui parece dor de barriga.'), L('coruja', 'Não tenho unidade para isso. Mas concordo.') ] },
  { id: 'b16', region: 'corrompida', com: ['tatu', 'lontra'], lines: [
    L('lontra', 'Se a gente se perder, eu canto e alguém aparece!'), L('tatu', 'Ou foge. Aí a gente vai atrás de quem fugiu.') ] },
  { id: 'b17', region: 'torre', com: ['coruja', 'lontra'], ate: 'ponte', lines: [
    L('lontra', 'Será que ela é brava?'), L('coruja', 'Há um capacho na porta. Os sinais são contraditórios.') ] },
  { id: 'b18', region: 'torre', com: ['tatu', 'coruja'], de: 'vesper', lines: [
    L('coruja', 'Ela me deixou ler os três avisos. Têm até margem.'), L('tatu', 'O meu veio com biscoito.') ] }
];

// Primeira evolução de cada forma (chave = estágio). Toca uma única vez, durante a cena da evolução.
STORY.evoFirst = {
  tatu: {
    1: [ L('tatu', 'Ó. O chão ficou longe.'), L('dalva', 'Tatuzol, você tá enorme! Tá tudo bem aí em cima?') ],
    2: [ L('dalva', 'Dá pra ver você lá da vila, sabia?'), L('tatu', 'Então avisa que eu volto pra janta.') ]
  },
  lontra: {
    1: [ L('lontra', 'Gente! Marlene, olha! Eu tenho ombro!'), L('dalva', 'A Marlene tá sem palavras.') ],
    2: [ L('lontra', 'Ouviu essa nota? Lá do fundo? Era minha!'), L('dalva', 'Ouvi com o pé. O chão cantou junto.') ]
  },
  coruja: {
    1: [ L('coruja', 'Trovejou. Alguém contou quanto tempo levou?'), L('dalva', 'Corujisco… o trovão foi você.') ],
    2: [ L('coruja', 'Uma tempestade inteira, e eu estou no meio dela.'), L('coruja', 'Anote você, Dalva. Estou ocupado gostando.') ]
  }
};

/* Achados: o que há dentro de cada baú (chave = id do baú; toca = pedra rachada da gruta).
   Alguém subiu o rio deixando presentes. Ninguém na equipe sabe disso até o último. */
STORY.achados = {
  nome: 'Achados',
  itens: {
    vila1:       { nome: 'Colher de concha', desc: 'Cabo de madeira, concha de verdade na ponta. Ninguém da vila faz colher assim.', fala: L('tatu', 'Já vem com sopa? Não vem.') },
    vila2:       { nome: 'Convite molhado', desc: 'A tinta escorreu. Dá para ler "venham", "sopa" e "qualquer dia".', fala: L('tatu', 'Qualquer dia é hoje. Eu topo.') },
    floresta1:   { nome: 'Meia de um pé só', desc: 'Tricô azul, ainda úmido. Em algum lugar há um pé com frio.', fala: L('dalva', 'Quem é que guarda meia em baú?') },
    floresta2:   { nome: 'Apito que quase não apita', desc: 'Feito para lugar fechado, onde todo barulho volta.', fala: L('tatu', 'Soprei. Fez "fu". Gostei.') },
    floresta3:   { nome: 'Desenho de criança', desc: 'Uma casa, um peixe e uma lua do tamanho de uma moeda, lá no alto.', fala: L('coruja', 'A lua não é pequena assim. A não ser vista de muito fundo.') },
    gruta1:      { nome: 'Vela de alga', desc: 'Queima verde e cheira a caldo. Já foi acesa e apagada muitas vezes, para durar.', fala: L('dalva', 'Vela? Com tanto cristal em volta?') },
    gruta2:      { nome: 'Caderno de piscadas', desc: 'Páginas e páginas de dois pontos e um risco. Na última: "HOJE RESPONDEU!"', fala: L('coruja', 'Alguém anota mais do que eu. Preciso me sentar.') },
    gruta3:      { nome: 'Concha com nome', desc: 'Por dentro, em letra caprichada: "Odair".', fala: L('lontra', 'Odair! Marlene, senta, cê não vai acreditar!') },
    toca:        { nome: 'Lanterna gêmea', desc: 'Igual à da Dalva, só que gasta do outro lado. De alguém canhoto, que pisca muito.', fala: L('dalva', 'Essa é a minha? Não. A minha tá aqui.') },
    corrompida1: { nome: 'Luva chamuscada', desc: 'Queimada na palma. Quem usou segurou um fio quente por tempo demais.', fala: L('dalva', 'Isso é queimadura de fio. Eu tenho uma igual.') },
    corrompida2: { nome: 'Pião de cristal', desc: 'Gira sem fazer barulho. Tem marca de dente pequeno na ponta.', fala: L('tatu', 'Não fui eu. Dessa vez.') },
    corrompida3: { nome: 'Lata de chá fechada', desc: 'Etiqueta: "Para quando vierem conversar". O pó em cima é de um mês.', fala: L('coruja', 'A letra é a mesma dos avisos.') },
    torre1:      { nome: 'Lista de entregas', desc: 'Uma linha para cada baú, todas riscadas. Embaixo: "Ninguém respondeu. Amanhã tento de novo."', fala: L('dalva', 'Era tudo pra gente. E eu achando que era baú perdido.') }
  },
  completo: [
    L('tatu', 'Treze presentes. E a gente não mandou nenhum.'),
    L('dalva', 'Então a gente leva. Em pessoa.'),
    L('tatu', 'Eu levo o bolinho.')
  ]
};

/* Lampiões mudos: o jogador faz o sinal com o dedo e eles acendem. Antes de vesper alguém responde; em vesper, ninguém; em fim, respondem de novo.
   lines toca logo depois da primeira resposta de cada um. */
STORY.mudos = {
  nome: 'Lampiões mudos',
  lista: [
    { id: 'm1', region: 'vila', lines: [ L('dalva', 'Acendeu. E piscou de volta. Mau contato, claro.'), L('tatu', 'Contato bom, pra mim.') ] },
    { id: 'm2', region: 'floresta', lines: [ L('dalva', 'É o vento mexendo no fio.'), L('tatu', 'Vento educado. Esperou você terminar.') ] },
    { id: 'm3', region: 'floresta', de: 'coruja', lines: [ L('coruja', 'Quatro segundos até a resposta. Exatos.'), L('dalva', 'Coincidência.'), L('coruja', 'Vou abrir uma coluna só para coincidências.') ] },
    { id: 'm4', region: 'gruta', de: 'lontra', lines: [ L('lontra', 'Piscou lá embaixo! Dentro da água! Marlene, cê viu isso?'), L('tatu', 'Vento debaixo da água. Tá ficando difícil, Dalva.'), L('dalva', '…Tá.') ] },
    { id: 'm5', region: 'corrompida', de: 'ecoante', lines: [ L('coruja', 'Há riscos no poste. Quarenta, em fila. Um por noite.'), L('dalva', 'Alguém vinha até aqui só pra piscar.'), L('tatu', 'E esperava. A grama tá amassada de sentar.') ] },
    { id: 'm6', region: 'torre', de: 'vesper', lines: [ L('dalva', 'Nada.'), L('lontra', 'Vai ver tão jantando, ué.'), L('tatu', 'No escuro?') ] }
  ],
  // sinal repetido num lampião já aceso
  responde: [ [ L('tatu', 'Respondeu. De novo.') ], [ L('dalva', 'Esse contato tá é muito bem-educado.') ], [ L('tatu', 'Será que lá também é hora da janta?') ] ],
  silencio: [ [ L('tatu', 'Ninguém.') ], [ L('dalva', 'Eu espero mais um pouco.') ], [ L('tatu', 'Ontem respondiam.') ] ],
  volta: [ [ L('dalva', 'Oi, Beira-Funda.') ], [ L('tatu', 'Avisa que sobrou bolinho.') ], [ L('dalva', 'Respondeu antes de eu soltar o cabo!') ] ],
  completo: 'Seis luzes de pé, da vila até a torre.'
};

// Truque de quem anda na frente: botão pequeno durante o passeio.
STORY.campo = {
  tatu:   { nome: 'Rolar', dica: 'Tatuzol na frente: ele rola e acerta um bicho de longe. A luta começa com o bicho exposto.' },
  coruja: { nome: 'Estalar', dica: 'Corujisco na frente: um estalo deixa tonto todo bicho por perto. Dá para passar ou chegar primeiro.' },
  lontra: { nome: 'Cantar', dica: 'Lontrilho na frente: a cantoria acalma os bichos por um tempo. Ninguém persegue ninguém.' }
};
STORY.battle.surpresa = ['{foe} nem viu de onde veio!', 'Pegou {foe} de surpresa!'];

// Textos do gesto de fazer o sinal com o dedo.
STORY.sinal = {
  chama: 'Chame o Tatuzol para jantar', mudo: 'Faça o sinal', final: 'Chame. Desta vez, para ouvir',
  passos: ['Toque curto', 'Outro toque curto', 'Agora segure'],
  curto: 'Este é curto: toque e solte', longo: 'Este é longo: segure um pouco mais'
};

// ===================== VILA VIVA =====================
/* MURAL (tabela para balance.js e para o programador). Os ids de luta, item e vista são os de sempre.
   id | ação    | alvo                              | qtd | de (flag) | até | quem pede | detalhe
   m1 | achar   | ponto "moinho" (vila)             | 1   | inicio    | fim | quiteria  | folha de papel dobrada, encostada na base do moinho
   m2 | lutar   | mariflux (qualquer região)        | 3   | luta1     | fim | cidalia   |
   m3 | levar   | item seiva, ao npc bento          | 1   | luta1     | fim | bento     | gasta 1 seiva da bolsa ao falar com ele
   m4 | acender | mudos.m2 (lampião da mata)        | 1   | luta1     | fim | anselmo   | já aceso antes do pedido? conta na hora
   m5 | visitar | vistas.mirante (vila)             | 1   | coruja    | fim | cidalia   | olhar de novo vale
   m6 | lutar   | gotejo (gruta e mata torcida)     | 3   | lontra    | fim | ofelia    |
   m7 | lutar   | brasouro (qualquer região)        | 2   | ponte     | fim | gaspar    |
   m8 | visitar | lugares padaria, repouso, oficina | 3   | fim       | fim | vesper    | uma xícara em cada; entrar no lugar basta
   m9 | acender | sinal em 3 "mudos" diferentes     | 3   | fim       | fim | bento     | refazer o sinal em lampião já aceso vale
   Regras: só conta o que for feito depois de aceitar, menos em m4. O objeto de m1 só aparece com o pedido aceito.
   Pedido aceito não vence nem some. "feito" toca ao cumprir (é a resposta de quem pediu, vale em qualquer lugar do mapa).

   PÃES (ids e efeito sugerido, só na próxima luta; os números são de balance.js)
   tranca: apanha menos | susto: bate mais forte | broa: anel mais folgado | ontem: começa com mais energia | rosca: evolução dura mais

   NÍVEIS DO ACONCHEGO (o que town.js acrescenta e a cena cita)
   1 jardineiras de caixote nas janelas | 2 mesa comprida na praça, com cadeiras desencontradas | 3 varal de roupa entre duas casas e fumaça em mais uma chaminé
   4 lampiões de lata pendurados pelas crianças, em alturas diferentes | 5 casa da Rute (telhado verde): lamparina acesa na porta, banco e pão num pano. Só a partir da flag fim. */

/* ACESSÓRIOS (forma sugerida para town.js): ac_tatu babador de couro no peito | ac_lontra bolsinha a tiracolo com uma concha espiando
   ac_coruja abafador de orelha feito de duas rolhas e um arco.

   Para quem integra:
   - lugares[id].entrada[flag] = lista de falas da primeira visita em cada flag (já sai preenchido até "fim").
     Nas outras visitas: uma de "oi", ou uma de "conversa" ainda não ouvida (botão Conversar). Ao sair, uma de "saida".
   - Em conversa, saida e descanso, de / ate limitam a flag, como no resto do arquivo. Cada item tem lines.
   - Quando um nível sobe na flag vesper, a cena pode tocar normalmente. O nível 5 espera a flag fim. */
const nv = (id, nome, ve, lines, de) => Object.assign({ id, nome, ve, lines }, de && { de });

STORY.chars.zilda = { name: 'Dona Zilda', role: 'Foi embora. Voltou para buscar o varal e ficou.' };

STORY.town = {
  moeda: { name: 'Lascas', um: 'lasca', varios: 'lascas', desc: 'Pedacinhos de luz que se soltam do fio. Valem pão, prego e conversa comprida.' },
  aconchego: { nome: 'Aconchego', desc: 'Quanto a vila está com cara de casa.' },

  lugares: {
    padaria: {
      name: 'Padaria Miolo Quente', dono: 'nonato',
      entrada: {
        inicio: [ L('nonato', 'Entra, entra! Cuidado com o degrau, que é pão de anteontem.'), L('tatu', 'O degrau tá ótimo.') ],
        luta1: [ L('nonato', 'Que barulheira lá fora! Levei um susto e a massa também. Olha o tamanho que ela ficou.') ],
        coruja: [
          L('nonato', 'Estou assando na vela. Viro o pão de hora em hora, feito doente.'),
          L('coruja', 'Faltam quatro minutos para virar.'),
          L('nonato', 'Esse seu amigo pode ficar.') ],
        gruta: [ L('nonato', 'A massa não quer crescer. Cantei para ela. Encolheu.') ],
        lontra: [ L('lontra', 'Chefia, cê aceita concha?'), L('nonato', 'De novo, não. Da outra vez eu tive que te consolar.') ],
        ecoante: [ L('nonato', 'Deram um nó no fio? Nó sai com paciência e dedo untado. No pão trançado, pelo menos.') ],
        ponte: [ L('nonato', 'A vela acabou. Terminei estes na chaleira da Dona Cidália. Pão cozido. Finjam que é receita.') ],
        vesper: [
          L('nonato', 'Queimei a fornada inteira! Sente o cheiro! Podem reclamar, eu estava com saudade de reclamação!'),
          L('dalva', '…Cheira bem, seu Nonato.') ],
        fim: [ L('nonato', 'Meia luz, meia fornada. Agora eu corto cada pão em dois.'), L('tatu', 'Qual é a metade maior?') ]
      },
      oi: ['Voltou! Eu falei para o pão que você voltava.', 'Pode apertar para ver se está macio. Só avisa se conseguir.', 'Chegou na hora. A hora de quê eu ainda não sei.'],
      conversa: [
        { id: 'pa1', lines: [ L('tatu', 'Por que esse pão tá de coberta?'), L('nonato', 'Está dormindo. Massa acordada não cresce.'), L('tatu', 'Eu cresço igual.') ] },
        { id: 'pa2', ate: 'ponte', lines: [
          L('nonato', 'A receita da minha bisavó dá sempre o dobro do que a vila come. A velha era ruim de conta.'),
          L('tatu', 'Ou boa de garfo.') ] },
        { id: 'pa3', ate: 'ponte', lines: [
          L('nonato', 'Toda noite sobra mais pão.'),
          L('tatu', 'Sobra é comigo.'),
          L('nonato', 'Eu sei, Tatuzol. Mas eu queria que faltasse.') ] },
        { id: 'pa4', de: 'coruja', ate: 'ponte', lines: [
          L('nonato', 'Esse de casca tostada não está à venda. É o da Rute.'),
          L('dalva', 'Ela foi embora, seu Nonato.'),
          L('nonato', 'Eu sei. A mão é que ainda não sabe.') ] },
        { id: 'pa5', de: 'coruja', lines: [ L('coruja', 'Este pão pesa menos do que diz a etiqueta.'), L('nonato', 'Pesei antes de o Tatuzol ajudar.') ] },
        { id: 'pa6', de: 'lontra', lines: [ L('lontra', 'Se eu cantar pro fermento, ele sobe?'), L('nonato', 'Subiu. Depois fechou a tampa por dentro.') ] },
        { id: 'pa7', de: 'vesper', ate: 'vesper', lines: [
          L('nonato', 'Neste monte de pão preto tem um que eu tostei de propósito. É o da Rute.'),
          L('dalva', 'Como o senhor sabe qual é?'),
          L('nonato', 'É o único que eu fiquei olhando.') ] },
        { id: 'pa8', de: 'fim', lines: [
          L('nonato', 'Fiz a receita da bisavó. Deu o dobro, como sempre. Aí eu parei com a colher no ar.'),
          L('tatu', 'Era pra duas vilas.'),
          L('nonato', 'E eu falando mal da velha esse tempo todo.') ] },
        { id: 'pa9', de: 'fim', lines: [ L('nonato', 'Lá embaixo eles preferem casca ou miolo? Não dormi por causa disso.'), L('dalva', 'A gente pergunta.') ] }
      ],
      saida: [
        { lines: [ L('nonato', 'Não apoia no balcão! Ele também é broa.') ] },
        { lines: [ L('tatu', 'Saí sem fome. Já passa.') ] },
        { ate: 'ponte', lines: [ L('nonato', 'Leva quentinho! Quer dizer, leva.') ] },
        { de: 'fim', lines: [ L('nonato', 'Hoje sobrou pão de propósito. É outra coisa, sobrar de propósito.') ] }
      ],
      compra: ['Boa escolha. Era o meu almoço.', 'Esse é dos bons. Só não olhe por baixo.', 'Embrulhei bem. Para o tatu demorar mais.'],
      comprouPao: ['É para comer antes da luta. Depois, só serve de travesseiro.'],
      semLascas: ['Falta lasca. Eu guardo para você. Pão meu não foge, mal rola.'],
      cheia: [ L('tatu', 'A bolsa não fecha mais. Mas eu posso levar por dentro.') ]
    },

    repouso: {
      name: 'Casa de Repouso Pé pra Cima', dono: 'cidalia',
      entrada: {
        inicio: [ L('cidalia', 'Limpem os pés. Os seis.'), L('tatu', 'Limpei quatro.') ],
        luta1: [ L('cidalia', 'Deite esse tatu antes que ele deite sozinho.'), L('tatu', 'Tarde demais.') ],
        coruja: [ L('cidalia', 'Agora são oito pés. Vou precisar de um capacho maior.'), L('coruja', 'Garras. No meu caso, constam como garras.') ],
        gruta: [ L('cidalia', 'Que cheiro de pedra molhada! Tirem a gruta do cabelo antes de encostar no meu sofá.') ],
        lontra: [ L('cidalia', 'Doze pés e uma poça.'), L('lontra', 'A poça é minha! Pode ficar de lembrança!') ],
        ecoante: [ L('cidalia', 'Lençol limpo em todas as camas. Quando não durmo, eu lavo. Tenho lavado muito.') ],
        ponte: [ L('cidalia', 'Ontem fui contar os lampiões para pegar no sono. Acabaram antes do sono.') ],
        vesper: [ L('cidalia', 'Entrem! Hoje eu tenho lampião para contar até de manhã!'), L('dalva', 'Que bom, dona Cidália.') ],
        fim: [
          L('cidalia', 'Um aceso, um apagado. De noite eu conto todos.'),
          L('dalva', 'Os apagados também?'),
          L('cidalia', 'Os apagados estão acesos. Só que lá embaixo.') ]
      },
      oi: ['Sapato na porta. Assunto, pode entrar com ele.', 'Tem cama, tem coberta e tem sopa. Nessa ordem, Tatuzol.', 'Já de volta? Então foi bem ou foi muito mal.'],
      conversa: [
        { id: 're1', ate: 'ponte', lines: [
          L('dalva', 'E aquela xícara bonita, lá no alto?'),
          L('cidalia', 'É a boa. Para visita.'),
          L('tatu', 'A gente não é visita?'),
          L('cidalia', 'Vocês são prejuízo.') ] },
        { id: 're2', de: 'ecoante', ate: 'ponte', lines: [
          L('tatu', 'A xícara boa nunca sai dali?'),
          L('cidalia', 'Mês passado, quase. Mas eu estava ocupada, e a visita ficou de voltar.') ] },
        { id: 're3', ate: 'ponte', lines: [
          L('cidalia', 'Eu conto lampião até pegar no sono. Cinquenta anos assim.'),
          L('tatu', 'Eu conto bolinho. Nunca cheguei no três.') ] },
        { id: 're4', de: 'coruja', lines: [ L('coruja', 'Este travesseiro tem caroço.'), L('cidalia', 'É lavanda.'), L('coruja', 'Não me parece que faça efei…') ] },
        { id: 're5', de: 'lontra', lines: [ L('lontra', 'Eu só durmo com barulho de água.'), L('cidalia', 'A goteira fica no quarto dois.'), L('lontra', 'Quarto com música! Que luxo!') ] },
        { id: 're6', lines: [ L('dalva', 'Não precisa, eu não tô cansada.'), L('cidalia', 'Você está falando com o cabide, menina.') ] },
        { id: 're7', de: 'vesper', ate: 'vesper', lines: [
          L('cidalia', 'Por que você não para de olhar para o chão?'),
          L('dalva', 'Tô escutando.'),
          L('cidalia', 'Mas não tem barulho nenhum.'),
          L('dalva', 'Pois é.') ] },
        { id: 're8', de: 'fim', lines: [
          L('cidalia', 'Desci a xícara boa. Ela passou um mês me olhando lá de cima.'),
          L('tatu', 'A xícara ou a Vésper?'),
          L('cidalia', 'As duas.') ] }
      ],
      saida: [
        { lines: [ L('cidalia', 'Voltem antes de cansar. Se não der, voltem depois.') ] },
        { lines: [ L('cidalia', 'Levem casaco. Você também, tatu.'), L('tatu', 'Eu sou o casaco.') ] },
        { de: 'coruja', ate: 'ponte', lines: [ L('cidalia', 'Deixei uma vela na janela. Se virem uma luz tremendo, sou eu.') ] },
        { de: 'fim', lines: [ L('cidalia', 'Apague a luz da entrada quando sair. Esta noite é a vez deles.') ] }
      ],
      cura: ['Pronto. Novinhos, com dois ou três remendos.', 'Deitem cinco minutinhos. Eu acordo vocês daqui a uma hora.', 'Sopa, coberta e silêncio. O silêncio é a parte difícil.'],
      semPrecisar: ['Vocês não têm nada. Mas o sofá está aí, e eu também.']
    },

    oficina: {
      name: 'Oficina Quase Reto', dono: 'anselmo',
      entrada: {
        inicio: [
          L('anselmo', 'Vim só buscar prego para a ponte. Já que entrou, segure esta tábua.'),
          L('dalva', 'Ela tá torta.'),
          L('anselmo', 'A tábua está reta. Torta é a oficina.') ],
        coruja: [
          L('anselmo', 'Voltei para buscar o martelo.'),
          L('coruja', 'Está na sua mão.'),
          L('anselmo', 'Então eu voltei para buscar o quê?') ],
        lontra: [ L('lontra', 'Posso batucar nesse caixote?'), L('anselmo', 'Pode. Se quebrar, melhor. É o da Quitéria, e eu não quero terminar.') ],
        ecoante: [ L('anselmo', 'A ponte parou de zumbir! Vim correndo contar para as ferramentas.') ],
        ponte: [ L('anselmo', 'Encomendaram mais dois caixotes de mudança. Estou procurando a madeira bem devagar.') ],
        vesper: [ L('anselmo', 'Cancelaram os caixotes! Todos! Nunca perdi tanta freguesia com tanto gosto!') ],
        fim: [ L('anselmo', 'Fui medir a escada para baixo. Acabou a fita. Emendei com barbante e acabou o barbante.') ]
      },
      oi: ['Pode sentar. Nesse não. Nesse também não.', 'Se ouvir um estalo, saia andando. Sem correr, que piora.', 'Vim buscar uma coisa e já lembro qual é.'],
      conversa: [
        { id: 'of1', ate: 'ponte', lines: [
          L('dalva', 'O caixote da Quitéria não era pra ontem?'),
          L('anselmo', 'Era. Faz três semanas que falta um prego.'),
          L('tatu', 'Tem um balde de prego ali.'),
          L('anselmo', 'Nenhum é o dela.') ] },
        { id: 'of2', de: 'coruja', ate: 'ponte', lines: [
          L('anselmo', 'A Quitéria passa aqui todo dia. Eu digo que o caixote não está pronto.'),
          L('dalva', 'E ela fica brava?'),
          L('anselmo', 'Ela diz "que pena" e puxa uma cadeira.') ] },
        { id: 'of3', lines: [
          L('tatu', 'Essa cadeira só tem três pernas.'),
          L('anselmo', 'É um banquinho.'),
          L('tatu', 'Tem encosto.'),
          L('anselmo', 'É um banquinho ambicioso.') ] },
        { id: 'of4', de: 'coruja', lines: [ L('coruja', 'A estante tem quatro graus de inclinação.'), L('anselmo', 'É para a ferramenta vir até mim.') ] },
        { id: 'of5', de: 'lontra', lines: [ L('lontra', 'Cê faz palco, chefia? Coisa simples. Cortina, escada, uma entrada triunfal.'), L('anselmo', 'Faço um caixote virado.'), L('lontra', 'Fechado!') ] },
        { id: 'of6', de: 'vesper', lines: [
          L('dalva', 'E os caixotes que sobraram?'),
          L('anselmo', 'Um virou banco. A Quitéria sentou para testar. Isso foi ontem.') ] },
        { id: 'of7', de: 'fim', lines: [ L('tatu', 'Você tem medo de altura?'), L('anselmo', 'De altura, não. De fundura eu ainda não sei.') ] }
      ],
      saida: [
        { lines: [ L('anselmo', 'Se cair alguma peça no caminho, não era importante.') ] },
        { lines: [ L('anselmo', 'Essa porta é do armário. A da rua é a outra.') ] },
        { de: 'luta1', lines: [ L('anselmo', 'Já volto para a ponte. Se me encontrarem lá, é porque eu corri.') ] },
        { de: 'fim', lines: [ L('anselmo', 'Quantos degraus vocês acham? Digam um número grande, para eu ir me acostumando.') ] }
      ],
      semLascas: ['Falta lasca. Pode ficar olhando. Só não encoste, que a cola ainda está pensando.'],
      jaTem: ['Essa já está com você. Ficou boa, não ficou? Pode dizer que ficou.']
    }
  },

  paes: {
    tranca: { name: 'Tranca-Porta', desc: 'Duro por fora e, por garantia, por dentro também. Quem come apanha menos na próxima luta.' },
    susto:  { name: 'Pão de Susto', desc: 'Cresceu de repente e ninguém estava pronto. Quem come bate mais forte na próxima luta.' },
    broa:   { name: 'Broa Sem Pressa', desc: 'Passou a noite inteira decidindo assar. Deixa o anel mais folgado na próxima luta.' },
    ontem:  { name: 'Bolinho de Ontem', desc: 'O de hoje ainda não está no ponto. Quem come começa a próxima luta com mais energia.' },
    rosca:  { name: 'Rosca Sem Fim', desc: 'Já procuraram onde ela começa. A evolução dura mais na próxima luta.' }
  },

  oficina: {
    lan1: { name: 'Vidro sem Fuligem', desc: 'A mesma lanterna de sempre. Agora dá para ver o que tem dentro.', entrega: [
      L('anselmo', 'Limpei o vidro.'), L('dalva', 'Só isso?'), L('anselmo', 'Saiu fuligem para encher um balde. Tinha outra lanterna aí embaixo.') ] },
    lan2: { name: 'Pavio Trançado', desc: 'Três fios torcidos num só. Balança, venta, chove, e ele nem pisca.', entrega: [
      L('anselmo', 'Pavio de três fios. Quando um cansa, os outros seguram.'), L('tatu', 'Dá pra fazer isso com linguiça?') ] },
    lan3: { name: 'Refletor de Panela', desc: 'Joga a luz bem mais longe. Ainda cheira um pouco a feijão.', entrega: [
      L('dalva', 'Seu Anselmo, isso é uma tampa de panela.'), L('anselmo', 'Era. Agora a sua luz vai longe e a minha sopa esfria. Achei justo.') ] },
    ac_tatu: { name: 'Babador de Couro', desc: 'Protege o peito do Tatuzol. Do golpe e do molho.', entrega: [
      L('anselmo', 'Couro dobrado. Aguenta cabeçada, pedrada e molho.'), L('tatu', 'O molho eu já testei.') ] },
    ac_lontra: { name: 'Bolsinha da Marlene', desc: 'Só cabe uma concha. As outras vinte e cinco estão sabendo.', entrega: [
      L('lontra', 'Marlene! Cê tem casa própria!'), L('anselmo', 'Fiz com janelinha. Ela me pareceu do tipo que gosta de olhar a rua.') ] },
    ac_coruja: { name: 'Abafador de Rolha', desc: 'Para as orelhas não passarem frio. Trovão não foi mencionado.', entrega: [
      L('anselmo', 'Duas rolhas e um arco. Não se ouve mais nada.'), L('coruja', 'É por causa do frio.'), L('anselmo', 'Claro que é.'), L('coruja', 'O quê?') ] }
  },

  quadro: {
    nome: 'Mural da praça',
    vazio: 'Nenhum papel novo. O Tatuzol já cheirou todos.',
    cheio: 'Três pedidos por vez. O quarto escorrega do prego.',
    aceito: 'Papel no bolso.', cumprido: 'Pedido resolvido'
  },

  mural: {
    m1: { titulo: 'Perdeu-se uma lista', de: 'quiteria', objetivo: 'Ache a lista da Quitéria perto do moinho',
      pedido: [ L('quiteria', 'O vento levou a lista que diz o que tem em cada caixa. Foi para os lados do moinho. Eu já não sei onde eu moro.') ],
      feito: [ L('quiteria', 'Achou! Deixa eu ver. "Caixa nove: a lista."'), L('tatu', 'Então você tinha guardado direitinho.') ] },
    m2: { titulo: 'Batidas na vidraça', de: 'cidalia', objetivo: 'Acalme 3 Mariflux',
      pedido: [ L('cidalia', 'Três Mariflux batem na minha vidraça a noite toda. Cansem as pobrezinhas, que do vidro cuido eu.') ],
      feito: [ L('cidalia', 'Voltaram ontem, as três. Só que pousaram e dormiram. Agora eu deixo a janela encostada.') ] },
    m3: { titulo: 'Plantei um pão', de: 'bento', objetivo: 'Leve 1 Seiva Morna para o Bento',
      pedido: [ L('bento', 'Plantei um pão faz nove dias e ele não nasceu. Acho que falta seiva. Alguém tem?'), L('tatu', 'Nove dias. Eu tinha desenterrado no primeiro.') ],
      feito: [ L('bento', 'Nasceu! Nasceu formiga! Umas duzentas! Eu queria pão, mas tô achando isso muito melhor!') ] },
    m4: { titulo: 'Boa noite, toco', de: 'anselmo', objetivo: 'Acenda o lampião mudo da mata',
      pedido: [ L('anselmo', 'Volto da ponte no escuro. Dei boa-noite para um toco três dias seguidos. Acendam o lampião da mata?') ],
      feito: [ L('anselmo', 'Agora vejo de longe que é um toco. Dei boa-noite assim mesmo. Já somos conhecidos.') ] },
    m5: { titulo: 'Meu joelho não sobe', de: 'cidalia', objetivo: 'Olhe a vila do alto do morrinho',
      pedido: [ L('cidalia', 'Meu joelho não sobe mais o morrinho. Vão lá por mim e contem o que dá para ver.') ],
      feito: [ L('dalva', 'Deu pra ver a senhora na porta, olhando pro morrinho.'), L('cidalia', 'Eu estava tomando ar. E você demorou para acenar.') ] },
    m6: { titulo: 'Goteira que anda', de: 'ofelia', objetivo: 'Acalme 3 Gotejos',
      pedido: [ L('ofelia', 'Três Gotejos pingam dentro do meu cesto. Mudei o cesto de lugar. Eles se mudaram também.') ],
      feito: [ L('ofelia', 'O cesto secou. A sopa ficou sem gosto. Já pus o cesto de volta e pedi desculpas.') ] },
    m7: { titulo: 'Sentaram no correio', de: 'gaspar', objetivo: 'Acalme 2 Brasouros',
      pedido: [ L('gaspar', 'Dois Brasouros sentaram na minha sacola de cartas. Pedi licença. Por escrito.') ],
      feito: [ L('gaspar', 'Dei uma pedra fria para cada um, e eles me devolveram a sacola. As cartas chegaram passadas a ferro.') ] },
    m8: { titulo: 'Procuram-se xícaras', de: 'vesper', objetivo: 'Peça xícaras na padaria, no repouso e na oficina',
      pedido: [ L('vesper', 'Convidei a vila para um chá e só tenho duas xícaras. Alguém pode pedir emprestado por mim? Eu fico sem jeito.'), L('tatu', 'Eu bebo na tampa.') ],
      // toca ao entrar em cada lugar com o pedido aberto, no lugar da entrada
      visita: {
        padaria: [ L('nonato', 'Leva a sem asa. Eu provo massa nela há vinte anos. Diz que o gosto é de casa.') ],
        repouso: [ L('cidalia', 'Leve a boa.'), L('dalva', 'Mas essa não é a da visita?'), L('cidalia', 'Então. Desta vez a visita sou eu.') ],
        oficina: [ L('anselmo', 'Xícara eu não tenho. Tenho esta cadeira. Serve?') ]
      },
      feito: [ L('vesper', 'Pedi xícara e veio também uma cadeira. Agora são duas, uma de frente para a outra.'), L('vesper', 'Passei a tarde experimentando as duas.') ],
      // depois de cumprido, substitui as falas de vistas.janela
      janela: [ L('dalva', 'Agora são duas cadeiras.'), L('tatu', 'E uma tampa. Ela lembrou.') ] },
    m9: { titulo: 'Aula de boa-noite', de: 'bento', objetivo: 'Faça o sinal em 3 lampiões mudos',
      pedido: [ L('bento', 'Minha mãe já acredita que não é mosquito! Mas ela treme e erra o sinal. Faz em três lampiões, pra ela copiar?') ],
      feito: [ L('bento', 'Ela conseguiu! Só que em vez de boa-noite mandou janta. Agora tem gente com fome lá embaixo.'), L('tatu', 'Errou pro lado certo.') ] }
  },

  // Sala da Casa de Repouso. com = quem precisa estar deitado ali.
  descanso: [
    { id: 'de1', com: ['tatu', 'coruja'], de: 'coruja', lines: [ L('coruja', 'Você ronca em intervalos irregulares.'), L('tatu', 'Hoje eu capricho.') ] },
    { id: 'de2', com: ['tatu', 'coruja'], de: 'coruja', lines: [ L('coruja', 'Isso foi trovão?'), L('tatu', 'Foi a minha barriga.'), L('coruja', 'Que ótimo. Digo, que horror.') ] },
    { id: 'de3', com: ['tatu', 'coruja'], de: 'coruja', lines: [ L('coruja', 'A Dalva dorme de botas.'), L('tatu', 'É pra já acordar indo.') ] },
    { id: 'de4', com: ['tatu', 'lontra'], de: 'lontra', lines: [ L('lontra', 'Cê dorme enrolado em bola?'), L('tatu', 'Só quando alguém pede a coberta.'), L('lontra', 'Dá a coberta aí?') ] },
    { id: 'de5', com: ['coruja', 'lontra'], de: 'lontra', lines: [ L('lontra', 'Boa noite, Marlene. Boa noite, Jandira. Boa noite, Cláudio…'), L('coruja', 'Vai cumprimentar as vinte e seis?'), L('lontra', 'Agora cê me fez perder a conta. Boa noite, Marlene…') ] },
    { id: 'de6', com: ['tatu', 'lontra'], de: 'lontra', ate: 'ponte', lines: [ L('lontra', 'Sonhei que o eco me chamava pra cantar com ele.'), L('tatu', 'E você foi?'), L('lontra', 'Acordei bem na hora de entrar.') ] },
    { id: 'de7', com: ['tatu', 'coruja', 'lontra'], de: 'lontra', lines: [ L('lontra', 'O que cês iam ser, se não fossem faísca?'), L('tatu', 'Travesseiro.'), L('coruja', 'Um relógio. Falta pouco.') ] },
    { id: 'de8', com: ['coruja', 'lontra'], de: 'vesper', ate: 'vesper', lines: [ L('coruja', 'Quarenta e três luzes. Conferi duas vezes.'), L('lontra', 'E por que essa cara?'), L('coruja', 'A conta fechou. E eu não gostei.') ] },
    { id: 'de9', com: ['tatu', 'lontra'], de: 'fim', lines: [ L('lontra', 'Cantei na janela e a segunda voz entrou atrasada.'), L('tatu', 'Tava mastigando. Deu pra ouvir.') ] },
    { id: 'de10', com: ['tatu', 'coruja'], de: 'fim', lines: [ L('coruja', 'Acabaram as pedras do meu registro.'), L('tatu', 'Usa migalha.'), L('coruja', 'Migalha some.'), L('tatu', 'Aí a gente põe outra.') ] }
  ],

  // ve = o que precisa estar à vista enquanto a cena toca.
  niveis: [
    nv(1, 'Manjericão na janela', 'Caixotes de mudança viraram jardineiras nas janelas.', [
      L('quiteria', 'Esse caixote na janela era meu.'),
      L('anselmo', 'Era. Agora é manjericão. Precisa regar todo dia.'),
      L('quiteria', 'Todo dia? Mas aí a pessoa não pode ir a lugar nenhum!'),
      L('tatu', 'Pois é.') ]),
    nv(2, 'A mesa comprida', 'Mesa comprida na praça, cercada de cadeiras de alturas diferentes. Um lugar posto e vazio na ponta.', [
      L('nonato', 'Três mesas emendadas. Quem sentar na emenda segura a sopa.'),
      L('quiteria', 'As cadeiras são minhas. Estavam todas embaladas. Eu vim junto com elas.'),
      L('dalva', 'Tem um prato sobrando na ponta.'),
      L('cidalia', 'Não está sobrando. Sempre aparece alguém.') ]),
    nv(3, 'Quem estende lençol, fica', 'Varal com lençóis entre duas casas e fumaça numa chaminé que estava apagada.', [
      L('zilda', 'Voltei! Na casa da minha prima a luz é ótima. Deu para ver cada defeito dela.'),
      L('cidalia', 'Veio só buscar o varal, Zilda?'),
      L('zilda', 'Vim. Aí eu estendi um lençol, para ver se ainda prestava.'),
      L('tatu', 'São nove lençóis.'),
      L('zilda', 'Molhados. Não dá para viajar com lençol molhado.') ]),
    nv(4, 'Cada um na sua altura', 'Lampiões de lata pendurados pelas crianças, cada um numa altura. Um deles quase encosta no chão.', [
      L('bento', 'A gente furou as latas e cada um pendurou a sua até onde alcança!'),
      L('dalva', 'E aquela ali, encostada no chão?'),
      L('tatu', 'Minha. Ilumina os pés. Ninguém pensa nos pés.'),
      L('cidalia', 'Cinquenta anos carregando escada sozinha. Era só ter chamado criança.') ]),
    nv(5, 'A casa de telhado verde', 'Noite. Lamparina acesa na porta da casa da Rute, um banco e um pão embrulhado num pano. A cortina continua torta.', [
      L('dalva', 'Quem acendeu a porta da Rute?'),
      L('cidalia', 'Cada um que passa deixa uma lasca. Ninguém combinou.'),
      L('nonato', 'O pão é o dela. Casca bem tostada.'),
      L('tatu', 'A cortina ainda tá torta. Vai arrumar?'),
      L('dalva', 'Não. Assim ela acha a casa.') ], 'fim')
  ],

  // Ao achar lascas num canto do mapa. cantos serve em qualquer lugar; cantosPor combina com o objeto.
  cantos: [
    'Luz perdida. Agora é achada.',
    'Tinha lasca aqui. E uma aranha, que mandou lembranças.',
    'Alguém guardou isto bem guardado e esqueceu bem esquecido.',
    'Brilhou de leve, como quem não queria incomodar.',
    'Pouca luz, mas honesta.',
    'O Tatuzol jura que viu primeiro.'
  ],
  cantosPor: {
    vaso: ['No fundo do vaso: luz, terra e uma colher.', 'A planta morreu faz tempo. A luz ficou de companhia.', 'Vaso sacudido. Fez barulho de lasca.'],
    folhas: ['Alguém varreu luz para debaixo das folhas.', 'Folha, folha, folha, lasca, folha.', 'Dava para só procurar. Mas pular foi melhor.'],
    pedra: ['Esta pedra estava chocando uma lasca.', 'A pedra brilhava por baixo. Tímida.', 'Embaixo da pedra, um pedaço de luz tirando um cochilo.']
  }
};
for (const id in STORY.town.lugares) {
  const e = STORY.town.lugares[id].entrada; let ult = null;
  for (const f of ORDEM) { if (e[f]) ult = e[f]; else if (ult) e[f] = ult; }
}

window.STORY = STORY;
})();

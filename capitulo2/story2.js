/* Faísca, Capítulo 2: roteiro. Mesmo contrato do Capítulo 1. Só dados, sem DOM.
   - Publica window.STORY_CAP2. Se window.STORY ainda não existir, publica também como window.STORY.
   - flag = último marco CONCLUÍDO, na ordem de STORY.flags. quests[flag] é o objetivo enquanto ela for a mais recente.
   - npcs[].byFlag já sai preenchido da primeira flag escrita em diante. Sem entrada = NPC ainda não aparece.
   - ESCOLHA DO CAPÍTULO 1 (índice salvo em vesperDepois: 0, 1 ou 2; sem save, use 2):
       scenes.marca.porEscolha[i] toca antes de scenes.marca.lines;
       escolhas[i].cenario é o que fica montado na praça até o fim do capítulo; escolhas[i].npcs entram só nesse caminho.
   - A escolha deste capítulo fica em scenes.mesa. Guarde o índice para o Capítulo 3.
   - "• • ———" janta. "——— ———" já vou. "• ——— •" cachorro. Pisque a luz da cena no mesmo ritmo, se der.
   - {ally} e {foe}, em battle, são trocados pelos nomes em campo. Descrições de moves seguem os tipos propostos em ELENCO.md. */
(function () {
const L = (who, t) => ({ who, t });
const JANTA = '• • ———', JAVOU = '——— ———', SOLUCO = '——— ——— •';

const STORY = {
  cap: 2,
  hero: 'Dalva',
  title: 'Faísca',
  chapter: 'Capítulo 2: Já vou',
  tagline: 'Dalva ensaiou um pedido de desculpas. Beira-Funda está ocupada.',

  flags: ['descida', 'praca', 'tamandua', 'varal', 'ninamba', 'janta', 'remanso', 'tracolha', 'fim'],

  regions: { poco: 'Poço da Escada', funda: 'Beira-Funda', varal: 'Varal Suspenso', remanso: 'Remanso da Luz Velha', subida: 'Boca da Subida' },

  chars: {
    dalva:     { name: 'Dalva', role: 'Acendedora de lampiões. Está tentando perguntar primeiro.' },
    tatu:      { name: 'Tatuzol', role: 'Parceiro de Dalva. Em Beira-Funda, é famoso como mala.' },
    coruja:    { name: 'Corujisco', role: 'Anota tudo, com quarenta noites de atraso.' },
    lontra:    { name: 'Lontrilho', role: 'Cantor da gruta. Procura a irmã e o fim do refrão.' },
    tamandua:  { name: 'Tamandurna', role: 'Guarda de Beira-Funda. Ameaça de braços abertos.' },
    ninamba:   { name: 'Ninambá', role: 'Mãe de doze filhotes que não dormem.' },
    tracolha:  { name: 'Tracolha', role: 'Segura uma porta há sessenta anos.' },
    iraci:     { name: 'Dona Iraci', role: 'Põe dois pratos na mesa toda noite.' },
    valdelice: { name: 'Valdelice', role: 'Faz todas as vozes da novela do Paredão.' },
    tuca:      { name: 'Tuca', role: 'Menina que fala com luz e não sabe o que é cachorro.' },
    dinora:    { name: 'Tia Dinorá', role: 'Lontra. Tia do Lontrilho e de quem mais aparecer.' },
    abilio:    { name: 'Seu Abílio', role: 'Vende travesseiro e não dorme.' },
    cosme:     { name: 'Cosme', role: 'Cuida das cordas e dos sinos do Varal.' },
    nair:      { name: 'Nair', role: 'Pescadora de luz velha.' },
    juvenal:   { name: 'Juvenal', role: 'Lanterninha da arquibancada.' },
    anselmo:   { name: 'Seu Anselmo', role: 'Carpinteiro. Agora faz ponte para baixo.' },
    ecoante:   { name: 'Ecoante', role: 'Salamandra cega da gruta.' },
    vesper:    { name: 'Vésper', role: 'Guardiã da torre. Desceu com a lanterna e duas xícaras.' },
    plateia:   { name: 'Plateia', role: 'Beira-Funda inteira, sentada.' },
    odete:     { name: 'Lá do alto', role: 'Uma segunda voz.' },
    lanternaIraci: { name: 'Lanterna da Iraci', role: 'Sinal de luz.' },
    acima:     { name: 'Rio acima', role: 'Sinal de luz.' }
  },

  scenes: {
    descida: {
      when: 'Abertura. Três dias depois do final do Capítulo 1, no lago da gruta, no alto da escada do Anselmo. No fim eles caem no Poço. Marca descida.',
      lines: [
        L('anselmo', 'Ponte para baixo é escada. Esta tem trezentos degraus. Dormi em quatro deles.'),
        L('ecoante', 'Depois me contem como é o rosto deles. Eu só conheço a voz.'),
        L('dalva', 'Ensaiei um pedido de desculpas. Tem três partes e uma pausa.'),
        L('tatu', 'E tem pão. Eu tô cuidando do pão.'),
        L('coruja', 'Eram doze pães. São nove.'),
        L('tatu', 'Tô cuidando de perto.'),
        L('coruja', 'Comecei um dicionário de luz. Tenho janta e cachorro. Você conhece mais algum sinal?'),
        L('dalva', 'Só os meus com a Rute, de janela em janela. Os dela saíam sempre com um soluço no fim.'),
        L('coruja', 'Um soluço?'),
        L('dalva', 'A tampa da lanterna dela era solta e dava um pisquinho a mais. Eu fiquei de consertar.'),
        L('lontra', 'Shh! Cês ouviram? É gente lá embaixo! Muita! Fazendo… ohhh?'),
        L('tatu', 'Ohhh de dor?'),
        L('dalva', 'Coitados. Naquele escuro. Vem, gente, depressa!'),
        L('anselmo', 'Faltam doze degraus! Pulem com convicção!')
      ]
    },

    praca: {
      when: 'Ao sair do Poço: eles entram por trás do Paredão e as sombras aparecem na tela, na frente da plateia lotada.',
      lines: [
        L('valdelice', 'E a Duquesa abre a mala! Ela tira um prato! Será que agora ela fica de vez, ou…'),
        L('plateia', 'Sai da frente!'),
        L('dalva', 'Boa noite. A gente veio pedir descul…'),
        L('plateia', 'Abaixa! Tá tampando a Duquesa!'),
        L('dalva', 'Espera. Aquela ali na parede é a Quitéria?'),
        L('valdelice', 'Gente. Gente! É a Marreta! A vilã do lampião, em pessoa!'),
        L('dalva', 'Vilã?'),
        L('valdelice', 'Toda luz que vocês usam lá em cima escorre pra cá com a imagem dentro. Vem sem som. O som a gente faz.'),
        L('tatu', 'E eu, quem sou?'),
        L('valdelice', 'A mala dela! …A mala fala?'),
        L('dalva', 'Mas vocês não tavam no escuro? A Vésper mandou luz nova quarenta noites, com tanto sacrifício…'),
        L('valdelice', 'Então foi ela! Quarenta noites de parede branca! Ninguém dormiu e ninguém viu a novela!'),
        L('dalva', 'Eu ensaiei uma coisa, mas era pra outra situação.'),
        L('tatu', 'Fala a parte do pão.')
      ]
    },

    marca: {
      when: 'Logo depois de praca, no centro da arquibancada, diante do que a escolha do Capítulo 1 deixou ali (ver escolhas). Marca praca.',
      porEscolha: [
        [ L('valdelice', 'Na noite do breu apareceu essa mão na parede. Ficou três horas ali, sem tremer.'),
          L('valdelice', 'O povo achou o caminho de casa por ela. Só que não saiu mais. Agora toda cena tem uma mão no meio.'),
          L('dalva', 'É a minha. Desculpa. Ou de nada. Não sei qual dos dois.') ],
        [ L('valdelice', 'Na noite do breu foi todo mundo no tato. Quarenta canelas roxas. Com as minhas, quarenta e duas.'),
          L('valdelice', 'De madrugada a parede acendeu e vocês tavam dançando. A gente pendurou bandeirinha e dançou mancando.'),
          L('dalva', 'Fui eu que pedi aquela noite. Nas canelas eu não pensei.') ],
        [ L('vesper', 'Dalva, que bom. Sente-se. Essa xícara é a sua.'),
          L('dalva', 'Vésper? Você desceu até aqui?'),
          L('vesper', 'Eu também não sabia o que dizer. Trouxe a lanterna e fui levando as pessoas para casa.'),
          L('vesper', 'A torre ficou com o Gaspar. Ele tem medo de encostar nas coisas. É o ideal.') ]
      ],
      lines: [
        L('dinora', 'Lontrilho! Você está magro. Cadê a sua irmã?'),
        L('lontra', 'Tia Dinorá! Ué, a Odete não tá com vocês?'),
        L('dinora', 'Na noite do breu a sua música parou. Ela largou o jantar e foi atrás de você.'),
        L('lontra', 'Mas a gente desceu por esse caminho e não cruzou com ninguém.'),
        L('coruja', 'Então ela foi para o outro lado.'),
        L('lontra', 'A segunda voz. Que me esperava quando eu esquecia a letra. Era ela, tia?'),
        L('dinora', 'E quem mais tem essa paciência com você, menino?'),
        L('dalva', 'A senhora sabe por onde a gente começa?'),
        L('dinora', 'Pelo Varal. Mas tem que passar pela guarda, e a guarda anda um azedume.')
      ]
    },

    tamandua: {
      when: 'No portão do Varal. A Tamandurna está em pé, de braços abertos, tapando a passagem. Ela se junta no fim (vinheta novoParceiro). Marca tamandua.',
      lines: [
        L('tamandua', 'Alto. Ninguém passa. Estou de braços abertos e isto é uma ameaça.'),
        L('tatu', 'Parece abraço. Licença.'),
        L('tamandua', 'É ameaça! Solta! …Não, espera. Pronto. Agora solta.'),
        L('dalva', 'A gente procura uma lontra. Passou por aqui na noite do breu?'),
        L('tamandua', 'Passou. No meu turno.'),
        L('lontra', 'É minha irmã! Cê viu pra que lado ela foi?'),
        L('tamandua', 'Eu estava de guarda. Muito de guarda. Próxima pergunta.'),
        L('coruja', 'Isso não respondeu a anterior.'),
        L('tamandua', 'Eu conheço vocês. A Marreta e a mala. A mala é a minha personagem favorita.'),
        L('tatu', 'Eu tenho muitas camadas.'),
        L('tamandua', 'O Varal está claro demais, e lá as coisas só abrem no escuro. Sem mim não dá. Olhem.'),
        L('dalva', 'Você acabou de beber o lampião?'),
        L('tamandua', 'Luz de cozinha. Tem gosto de sopa. Depois eu devolvo.'),
        L('tatu', 'Ela vem com a gente. Decidi.'),
        L('tamandua', 'Vou porque foi no meu turno. E ninguém me abraça em serviço.')
      ]
    },

    varal: {
      when: 'Ao entrar no Varal: hortas, camas e varais pendurados em cordas sobre o abismo. Apresenta o "apagar". Marca varal.',
      lines: [
        L('dalva', 'Que lindo! É tudo pendurado. Horta, cama, galinha…'),
        L('tamandua', 'Embaixo é fundo. A gente pendura o que não quer perder.'),
        L('coruja', 'E por que todas as flores estão fechadas?'),
        L('tamandua', 'Flor de breu. Abre no escuro e segura as pontes. Com essa claridade, não segura nada.'),
        L('dalva', 'Então a gente tem que apagar as luzes.'),
        L('tatu', 'Repete? Acho que entrou água no meu ouvido.'),
        L('dalva', 'Apagar, Tatuzol. Eu sei. Tá doendo em mim também.'),
        L('coruja', 'Escuro completo? Por quantos segundos? É só curiosidade.'),
        L('lontra', 'Canta comigo que passa, chefia!'),
        L('tamandua', 'Baixo! Tem filhote no ninho lá em cima. São quarenta noites sem dormir.'),
        L('lontra', 'Filhote de quem?'),
        L('tamandua', 'Da Ninambá. Mais baixo. Vocês estão pensando muito alto.')
      ]
    },

    ninambaAntes: {
      when: 'No ninho, no alto do Varal. Todos cochicham (letra menor, se der). Depois das falas começa a luta de chefe.',
      lines: [
        L('ninamba', 'Quem acordar o décimo primeiro vai se ver comigo.'),
        L('dalva', 'A gente só queria perguntar…'),
        L('ninamba', 'Shh. Dez dormiram. Faltam dois. Faltam dois há quarenta noites.'),
        L('lontra', 'Eu sei uma de ninar!'),
        L('coruja', 'Não.'),
        L('tamandua', 'Não.'),
        L('tatu', 'Desculpa. Foi a minha barriga.'),
        L('coruja', 'O décimo primeiro acordou. O décimo também. E… sim. Acordaram todos.'),
        L('dalva', 'Foi sem querer! O que a gente pode fazer pra ajudar?'),
        L('ninamba', 'Todo mundo quer ajudar! Já trouxeram chá, sino e um homem com uma flauta!'),
        L('ninamba', 'Eu só preciso bater em alguma coisa.'),
        L('tatu', 'Alguma coisa sou eu, né?')
      ]
    },

    ninambaDepois: {
      when: 'Logo após vencer a Ninambá. A luz do ninho apaga depois da quinta fala e os filhotes dormem um a um. Marca ninamba.',
      lines: [
        L('ninamba', 'Pronto. Passou. Nossa, eu estava precisando.'),
        L('dalva', 'O que faz eles dormirem?'),
        L('ninamba', 'Escuro. Só isso. Todo mundo me traz uma coisa. Ninguém leva nada embora.'),
        L('dalva', 'Tamandurna, você consegue?'),
        L('tamandua', 'Consigo. Luz de quarto. Tem gosto de história comprida.'),
        L('coruja', 'Um dormiu. Três. Sete. Estou contando para dentro.'),
        L('lontra', 'Lá, lá… bem baixinho… lá.'),
        L('ninamba', 'Essa música. Uma lontra passou cantando isso na noite do breu.'),
        L('lontra', 'É a Odete! Foi pra onde?'),
        L('ninamba', 'Shh! Para o Remanso. Disse que tinha alguém respondendo do outro lado.'),
        L('dalva', 'Que outro lado?'),
        L('ninamba', 'Pergunte à Iraci. Ela fala com o outro lado todo dia, na hora da janta.'),
        L('coruja', 'Doze. Dormiram os doze.'),
        L('tatu', 'Treze. A mãe também.'),
        L('tamandua', 'Retirada. Na ponta da pata.')
      ]
    },

    janta: {
      when: 'De volta à praça, ao anoitecer, na janela da Dona Iraci: mesa com dois pratos e uma lanterna. Silêncio na trilha a partir do sinal. Marca janta.',
      lines: [
        L('iraci', 'Chegaram na hora. Só um minuto, que eu vou chamar o meu irmão.'),
        L('lanternaIraci', JANTA),
        L('dalva', 'Esse sinal é meu!'),
        L('iraci', 'Seu? A minha mãe já chamava assim.'),
        L('dalva', 'Mas era pra mim. Eu chamava o Tatuzol e, logo depois, vocês respondiam.'),
        L('iraci', 'Aquele piscado antes do meu? Era você? A gente achava que era eco.'),
        L('coruja', 'Eu anotei quarenta noites. Não me ocorreu perguntar da quadragésima primeira.'),
        L('iraci', 'São sessenta anos, meu filho. O Amaro foi resolver um negócio rio acima. Disse que voltava para a janta.'),
        L('acima', JAVOU),
        L('dalva', 'É ele? O que quer dizer?'),
        L('iraci', 'Já vou.'),
        L('tatu', 'E ele vem?'),
        L('iraci', 'Faz sessenta anos que ele já vem.'),
        L('tatu', 'Eu falei, Dalva. Alguém jantava mais tarde.'),
        L('dalva', 'Então nunca foi pra mim.'),
        L('iraci', 'O sinal, não. Mas a sopa dá para todo mundo. Senta.')
      ]
    },

    remanso: {
      when: 'Ao chegar ao Remanso: lago raso onde a luz usada se deposita, com cenas se mexendo sob a água. Marca remanso.',
      lines: [
        L('nair', 'Olha onde pisa. Aí embaixo é quarta-feira passada.'),
        L('coruja', 'Finalmente, uma pessoa organizada.'),
        L('nair', 'Luz velha afunda. Por cima é coisa nova, no fundo é coisa antiga. Eu pesco.'),
        L('dalva', 'Aquela ali batendo no lampião sou eu.'),
        L('tatu', 'Vendo de fora, foi mais forte.'),
        L('nair', 'A água anda subindo e trazendo cena que eu nunca vi. Esta aqui é antiga.'),
        L('dalva', 'É a nossa praça. Tem gente raspando a placa e olhando pros lados.'),
        L('tatu', 'Não é cara de mau. É cara de quem quebrou o prato e escondeu.'),
        L('coruja', 'E enrolada no mapa há uma tabela. Nomes e dias! Muito bem traçada!'),
        L('coruja', 'Só que, a partir de um dia, ficou tudo em branco. Quem abandona uma tabela assim?'),
        L('nair', 'A lontra também parou nessa cena. Aí ouviu cantoria lá na Boca e saiu nadando.'),
        L('lontra', 'Cantoria de quem?'),
        L('nair', 'Sua, ué. Ela disse: é o meu irmão.'),
        L('lontra', 'Mas eu tava na torre! Cantei no fio, lá no alto de tudo!'),
        L('coruja', 'Cantou no ponto mais alto e foi ouvido no mais fundo. Isso não cabe em mapa nenhum.')
      ]
    },

    tracolhaAntes: {
      when: 'Na Boca da Subida: um arco de pedra tapado por um casco enorme, com água represada em volta. Depois das falas começa a luta de chefe.',
      lines: [
        L('tracolha', 'Ocupado.'),
        L('dalva', 'Oi. Eu sou a Dalva. Passou uma lontra por aqui?'),
        L('tracolha', 'Passou. Por baixo do meu braço. Fez cócega.'),
        L('dalva', 'Me conta o que aconteceu? Pode ser do começo. Eu tenho tempo.'),
        L('tatu', 'Moça, cadê a Dalva que tava aqui?'),
        L('tracolha', 'Eu era deste tamanhinho. O Amaro falou: segura essa porta aberta, que eu já volto. Segurei.'),
        L('tracolha', 'Aí eu cresci.'),
        L('coruja', 'Você segurou a porta até virar a tampa.'),
        L('tracolha', 'Percebi há uns vinte anos. Fiquei sem jeito de comentar.'),
        L('dalva', 'A água não passa e a vila tá enchendo. Você quer sair daí?'),
        L('tracolha', 'Quero, mas entalei. Só no tranco. E casco revida sozinho, já peço desculpa.'),
        L('dalva', 'Tem certeza? Se quiser pensar até amanhã, a gente espera.'),
        L('tracolha', 'Minha filha, eu pensei sessenta anos. Pode bater.'),
        L('tamandua', 'Com licença, então. Isto é uma ameaça.')
      ]
    },

    tracolhaDepois: {
      when: 'Logo após vencer o Tracolha: ele se solta, a água represada corre para o arco e sobe, formando uma cachoeira para cima. Marca tracolha.',
      lines: [
        L('tracolha', 'Ploc! Ai, que alívio! Eu tenho pernas! Olha, são quatro!'),
        L('dalva', 'Gente. A água tá subindo.'),
        L('coruja', 'Naturalmente. Nós desentupimos.'),
        L('dalva', 'Não. Subindo. Pra cima.'),
        L('coruja', '…Uma cachoeira ao contrário. Com licença, vou me sentar.'),
        L('tatu', 'O caminho de rio acima é aqui embaixo?'),
        L('coruja', 'Então o rio não acaba. Também não começa. Ele dá a volta.'),
        L('tracolha', 'O Amaro dizia isso. Eu achava que era poesia.'),
        L('lontra', 'Odete! Ô, Odeteee! Lá, lá, lááá…'),
        L('odete', 'Lá, lá, lááá… lá!'),
        L('lontra', 'É ela! Tá lá em cima! E esperou eu respirar!'),
        L('lontra', 'E fez um final pro refrão. Ficou melhor que o meu. Que raiva!'),
        L('tracolha', 'O Amaro disse mais uma coisa: não solta tudo de uma vez, que pesa lá em cima.'),
        L('dalva', 'Então você consegue ficar de lado? Metade passa, até a gente perguntar pra ele.'),
        L('tracolha', 'De lado eu fico. Meio ocupado.')
      ]
    },

    mesa: {
      when: 'De volta à casa da Dona Iraci, mesa cheia. Guarde o índice da escolha para o Capítulo 3. A cena final vem em seguida.',
      lines: [
        L('iraci', 'Sessenta anos segurando a porta, coitado. É a cara do Amaro: pede um favor e some.'),
        L('valdelice', 'Marreta, a arquibancada votou. Essa metade de luz nova a gente não quer.'),
        L('dalva', 'Não querem?'),
        L('valdelice', 'Queremos um terço, de tarde, pra horta. Nunca na hora da novela. E a luz usada, inteira.'),
        L('dalva', 'E eu achando que era só cortar no meio.'),
        L('tamandua', 'Achou com quem?'),
        L('dalva', 'Sozinha. Vou levar isso pra minha vila. Vem comigo explicar, Valdelice?'),
        L('valdelice', 'Eu, conhecer a Duquesa? Mas eu não tenho nem roupa!'),
        L('tatu', 'Dona Iraci, a senhora nunca foi atrás dele?'),
        L('iraci', 'Subi até a gruta, uma vez. Bati na pedra e chamei. Lá de cima disseram: é só o eco.'),
        L('iraci', 'Não quero que me tragam ele puxado. Quero saber o que é que ele tanto faz.'),
        L('iraci', 'Você vai subir, não vai?')
      ],
      choice: {
        ask: 'Dona Iraci parou com a concha no ar. O que Dalva responde?',
        options: [
          { t: 'Vou. Amanhã cedo.', reply: [
            L('iraci', 'Com dia e hora. Já é mais do que ele me deu.'),
            L('coruja', 'Anotado. Amanhã, cedo. Agora é oficial.')
          ] },
          { t: 'Vou, mas não prometo trazer ele.', reply: [
            L('iraci', 'Ainda bem. Promessa eu já tenho uma, e ela não lava um prato.'),
            L('tatu', 'A gente volta e conta tudo. Até a parte chata.')
          ] },
          { t: 'A senhora não quer vir?', reply: [
            L('iraci', 'Eu? Com este joelho? …Ninguém nunca me perguntou.'),
            L('tatu', 'Eu levo a senhora. Todo mundo já acha que eu sou mala mesmo.'),
            L('iraci', 'Vou dormir em cima disso. Deixa a minha bota perto da porta.')
          ] }
        ]
      }
    },

    final: {
      when: 'Logo após mesa, na janela da Dona Iraci. Corte a música na sexta fala. Depois da última, tela escura, um pisquinho e o título. Marca fim.',
      lines: [
        L('iraci', 'Deixa eu chamar. Hoje tenho novidade para ele.'),
        L('lanternaIraci', JANTA),
        L('tatu', 'Tá demorando.'),
        L('iraci', 'Ele demora. É de família.'),
        L('acima', SOLUCO),
        L('tatu', 'Já vou. Igual ontem.'),
        L('iraci', 'Não. Esse não é o Amaro.'),
        L('coruja', 'Há um curto sobrando no fim. É outra mão.'),
        L('lontra', 'É a Odete?'),
        L('tamandua', 'Lontra não carrega lanterna.'),
        L('acima', SOLUCO),
        L('dalva', 'Isso não é sinal. É a tampa solta.'),
        L('tatu', 'Que tampa?'),
        L('dalva', 'A da lanterna da Rute. Eu fiquei de consertar.')
      ]
    }
  },

  quests: {
    descida:  { t: 'Siga o barulho e ache Beira-Funda' },
    praca:    { t: 'Fale com a guarda no portão do Varal' },
    tamandua: { t: 'Entre no Varal Suspenso' },
    varal:    { t: 'Apague as luzes e suba até o ninho' },
    ninamba:  { t: 'Volte à praça na hora da janta' },
    janta:    { t: 'Procure a Odete no Remanso' },
    remanso:  { t: 'Siga a cantoria até a Boca da Subida' },
    tracolha: { t: 'Leve a notícia para a Dona Iraci' },
    fim:      { t: 'Fim do Capítulo 2. Passeie e converse' }
  },

  // Ao continuar um jogo salvo: a Valdelice conta o que houve, do jeito dela. Mostre a da flag atual ou a anterior mais próxima.
  resumo: {
    praca:    L('valdelice', 'No capítulo anterior: a Marreta cai do céu com a mala e interrompe a melhor cena do mês!'),
    tamandua: L('valdelice', 'No capítulo anterior: a guarda, durona, resiste ao abraço! Por quase dois segundos!'),
    varal:    L('valdelice', 'No capítulo anterior: a Marreta, que vive de acender, vai ter que apagar! Que papel!'),
    ninamba:  L('valdelice', 'No capítulo anterior: uma mãe, doze filhotes e uma barriga que ronca na hora errada!'),
    janta:    L('valdelice', 'No capítulo anterior: não era com ela! Eu avisei que essa Marreta se achava!'),
    remanso:  L('valdelice', 'No capítulo anterior: a lontra ouviu quem não podia estar lá! Eu roí a arquibancada!'),
    tracolha: L('valdelice', 'No capítulo anterior: a porta tinha pernas! Ninguém esperava, nem a porta!'),
    fim:      L('valdelice', 'No capítulo anterior: uma tampa solta! Sim, uma tampa! Confia em mim, é forte!')
  },

  gates: {
    varal:   L('tamandua', 'Alto. Primeiro fala comigo. De frente.'),
    remanso: L('coruja', 'Sem perguntar antes, não. Da última vez saiu caro.'),
    subida:  L('nair', 'Por aí é fundo. Venha pela beirada, que tem só uns três anos de luz.'),
    ninho:   L('tamandua', 'A ponte está fechada. A flor só abre no escuro. Eu cuido disso.')
  },

  npcs: [
    { id: 'valdelice', region: 'funda', byFlag: {
      praca: ['Faço a voz da Duquesa, do Fantasma e do vento. O vento é o mais difícil.', 'O Fantasma é aquele moço todo branco que mora com o fogo.'],
      tamandua: ['O Fantasma faz pão? De farinha? Não me conte mais nada. Estragou o personagem.'],
      ninamba: ['Hoje só veio metade da parede. A Duquesa brigou dez minutos com um cotovelo.'],
      janta: ['Naquela madrugada a vila toda piscou junto. A gente achou que era o Amaro chegando.'],
      tracolha: ['A parede clareou! Só falta aparecer vocês… Ah, é. Vocês estão aqui.'],
      fim: ['Vou conhecer a Duquesa. Fiz a mala, desfiz, fiz de novo.', 'Agora eu entendo aquela mulher.']
    } },
    { id: 'iraci', region: 'funda', byFlag: {
      praca: ['Não repare nos dois pratos. Um é do meu irmão. Ele já vem.'],
      tamandua: ['A guarda foi junto? Levem um casaco para ela. Ela não pede.'],
      ninamba: ['Está quase na hora. Lavem as mãos. As patas também.'],
      janta: ['O pisca dele anda fraco. Antes clareava a cozinha inteira.', 'E, quando ele pisca fraco, a água sobe no meu quintal.'],
      tracolha: ['A água baixou! Achei três colheres e um vizinho.'],
      fim: ['Hoje pus quatro pratos. Nunca se sabe quem já vem.']
    } },
    { id: 'tuca', region: 'funda', byFlag: {
      praca: ['Um dia gritaram oi no buraco. Eu respondi: oi? E a pessoa foi embora!', 'Quem faz uma coisa dessas?'],
      ninamba: ['O menino da janela pisca bem. Só demora para responder. Acho que ele janta.'],
      janta: ['Sei mais sinal que a Dona Iraci. Sei até um palavrão. É longo, longo, longo.'],
      tracolha: ['A cachoeira sobe! Joguei uma pedra e ela não voltou. Quero a minha pedra.'],
      fim: ['Vou visitar o menino da janela. Combinei por luz. Ele respondeu cachorro. Acho que é sim.']
    } },
    { id: 'dinora', region: 'funda', byFlag: {
      praca: ['Mande o meu sobrinho pôr um cachecol. A mim ele não escuta desde filhote.'],
      tamandua: ['A Odete foi sem jantar. Estou calma. Já arrumei a casa quatro vezes.'],
      janta: ['O Remanso é raso. Raso para lontra. Para tatu, eu não sei. Tatu boia?'],
      tracolha: ['Fez um final para o refrão? Essa menina sempre teve ouvido. E ele sempre teve boca.'],
      fim: ['A turma está ensaiando o final novo. Estamos péssimos. Tomara que ela ouça.']
    } },
    { id: 'abilio', region: 'funda', byFlag: {
      praca: ['Olha o travesseiro! Quarenta noites sem dormir: é o meu depoimento, não a propaganda.', 'E caiu um martelo do céu na minha barraca. É seu? Foi o que eu pensei.'],
      ninamba: ['Os doze dormiram? Lá se foram os meus melhores clientes.'],
      janta: ['Dormi vinte minutos! Sonhei que vendia travesseiro.'],
      tracolha: ['A água levou metade do estoque. Boiaram muito bem. Vou pôr isso no cartaz.'],
      fim: ['Vendi a cama sem querer. Eu estava em cima dela. Dormi na casa do cliente.']
    } },
    { id: 'cosme', region: 'varal', byFlag: {
      varal: ['Um toque, passa um. Dois toques, não passa ninguém. Três toques, já caiu.'],
      ninamba: ['Embrulhei todos os sinos em pano, por causa dos filhotes. Agora só eu sei que sou pontual.'],
      janta: ['As cordas estão frouxas. Sobe umidade de lá de baixo. Não gosto de água que sobe.'],
      tracolha: ['Retiro o que eu disse. Água que sobe é muito bonita.'],
      fim: ['Chegou um vento novo, vindo da Subida. Tem cheiro de meio-dia. Aqui nunca teve isso.']
    } },
    { id: 'nair', region: 'remanso', byFlag: {
      remanso: ['Pesquei uma terça-feira inteira hoje. Era sem graça. Devolvi.'],
      tracolha: ['A água baixou e apareceu o fundo. Trinta anos pescando e eu nunca tinha visto.'],
      fim: ['Achei outro pedaço daquela tabela. São três colunas. Beira-Clara, Beira-Funda e…', 'Beira alguma coisa. A água comeu o resto.']
    } },
    { id: 'anselmo', region: 'poco', byFlag: {
      descida: ['Tinha chão? Que bom! Eu não tinha certeza.'],
      praca: ['Chamaram a minha escada de efeito especial. Fiquei sem saber se cobro mais.'],
      ninamba: ['Pediram degrau que não ranja, por causa de uns filhotes. Estou lixando com meia.'],
      tracolha: ['A água está subindo pela parede de lá. Eu não vi nada. Eu faço escada.'],
      fim: ['Escada para uma cachoeira que sobe. É só eu ficar parado no degrau?']
    } },
    { id: 'ninamba', region: 'varal', byFlag: {
      ninamba: ['Shh.'],
      janta: ['Dormiram cinco horas. Eu passei as cinco olhando, de tão desconfiada.'],
      tracolha: ['Vai cair água aí embaixo? Vai subir? Tanto faz. Desde que seja em silêncio.'],
      fim: ['O décimo primeiro sorriu para mim. Ou era gases. Vou contar que sorriu.']
    } },
    { id: 'tracolha', region: 'subida', byFlag: {
      tracolha: ['Estou de lado. Metade passa, metade espera. É bom sentir a barriga de novo.'],
      fim: ['Aprendi a andar para trás. Para a frente fica para a semana que vem.', 'Se virem o Amaro, digam que eu segurei.']
    } }
  ],

  // O que a escolha do fim do Capítulo 1 deixou em Beira-Funda. Um presente cada, entregue pelo NPC na primeira conversa.
  escolhas: [
    {
      id: 'mao', resposta: 'Eu desfaço isso agora.',
      cenario: 'Marca enorme e dourada de uma mão no meio do Paredão. As cenas passam por trás dela. Do dedo indicador sai uma trilha de luz no chão até as casas.',
      custo: 'O fio esquentou de tanto ficar preso na mão: a marca não sai, e dois lampiões da praça estão queimados.',
      presente: { centelha: 1 },
      npcs: [ { id: 'juvenal', region: 'funda', byFlag: {
        praca: ['Fui para casa seguindo o dedão. Tome. Não sei quanto custa um dedão.'],
        ninamba: ['Ontem a Duquesa pendurou a roupa no dedo mindinho. A plateia veio abaixo.'],
        tracolha: ['Tentamos lavar a mão da parede. Ela ficou mais limpa e mais no meio.'],
        fim: ['Votamos. A mão fica. Já tem até fã.']
      } } ]
    },
    {
      id: 'festa', resposta: 'Deixa a vila ter esta noite.',
      cenario: 'Bandeirinhas de retalho cruzando a praça toda, copiadas da festa de Beira-Clara. Metade dos moradores com pano amarrado na canela.',
      custo: 'O breu durou a noite inteira: bancos virados, um corrimão quebrado e muita gente mancando.',
      presente: { seiva: 2 },
      npcs: [ { id: 'juvenal', region: 'funda', byFlag: {
        praca: ['Bati a canela em nove bancos. Eu mesmo arrumei os bancos. Tome, sobrou da festa.'],
        ninamba: ['Aprendi a dança de vocês pela parede. Por que todo mundo ergue o braço esquerdo?'],
        tracolha: ['Era para segurar o chapéu? A dança toda? Agora já ensinei para todo mundo.'],
        fim: ['Não vamos tirar as bandeirinhas. Vamos pôr lanterna na barra dos bancos.']
      } } ]
    },
    {
      id: 'vesper', resposta: 'Não sei o que dizer.',
      cenario: 'Vésper sentada na arquibancada, com a lanterna, um bule e uma fila de gente esperando chá. As luzes da vila oscilam de vez em quando.',
      custo: 'Sem a guardiã na torre, a luz vem aos trancos. De tempos em tempos o Paredão pisca e a plateia reclama.',
      presente: { orvalho: 1 },
      npcs: [ { id: 'vesper', region: 'funda', byFlag: {
        praca: ['O chá é de flor de breu. Tem gosto de travesseiro. Leve um pouco para depois.'],
        ninamba: ['Pedi desculpas pela parede branca. Aceitaram, mas me fizeram contar quarenta capítulos.'],
        janta: ['Vi uma luz da minha janela e decidi sozinha o que ela dizia. Era um jantar.'],
        tracolha: ['Sessenta anos olhando o rio lá do alto. Ninguém me contou que ele dava a volta.'],
        fim: ['A Dona Iraci me convidou para jantar. Eu não soube o que responder e disse: já vou.', 'Aí ela me olhou. E eu fui.']
      } } ]
    }
  ],

  signs: [
    { region: 'poco', t: 'Clara, com uma seta para cima. (A placa está brilhando. Alguém passa pano nela.)' },
    { region: 'funda', t: 'Da torre: Desculpem. V. (A lápis, embaixo: do quê? Ah, foi você? Entra, tem sopa.)' },
    { region: 'funda', t: 'Achado: um martelo. Caiu do céu. O dono que se explique.' },
    { region: 'funda', t: 'Arquibancada. Proibido contar o final. Até porque ninguém sabe.' },
    { region: 'varal', t: 'SILÊNCIO. (Escreveram por cima: não precisa gritar.)' },
    { region: 'remanso', t: 'Pesca de luz velha. Favor devolver as sextas-feiras.' },
    { region: 'subida', t: 'Segura a porta para mim. Já volto. A.' }
  ],

  codex: {
    tatu: 'Tatuzol, reavaliado. Disse a verdade sobre o sinal no primeiro dia, uma vez só, e foi procurar bolinho.',
    lontra: 'Lontrilho, reavaliado. Hoje ficou quatro minutos calado. Contei duas vezes. Prefiro quando ele fala.',
    coruja: 'Corujisco. Começou a anotar tarde demais e tirou conclusões. Observador bom. Eu tinha escrito excelente.',
    tamandua: 'Tamandurna. Bebe luz e guarda na cauda. Os braços abertos são ameaça. Fui ameaçado duas vezes. Gostei.',
    lesmalume: 'Lesma de luz usada. As costas mostram a última coisa que viu. Agora mostram a minha cara. Eu pisco assim?',
    panelejo: 'Caranguejo que mora em panela. Bate a tampa quando não dorme. Já jantaram em cima dele sem saber.',
    grilampo: 'Grilo elétrico. Cantava uma nota por noite. Com a parede branca, canta todas. Ele também está cansado.',
    ninamba: 'Mãe de doze. Não é brava: está acordada. Contei os filhotes com ela. Ela acertou de olhos fechados.',
    tracolha: 'Quelônio de porta. Cumpriu um pedido por sessenta anos e pediu desculpa por ter crescido.'
  }
};

// ===================== EXPLORAÇÃO =====================
// precisa, de e ate valem como no Capítulo 1. Tatuzol, Corujisco e Lontrilho estão na equipe desde o começo; Tamandurna, a partir da flag tamandua.

STORY.sides = [
  {
    id: 'cachorro', nome: 'O que é cachorro', dono: 'tuca', region: 'funda', de: 'praca', precisa: 'lontra', obst: 'agua',
    objetivo: 'Pesque uma cena com cachorro no Remanso',
    volta: 'Mostre o cachorro para a Tuca',
    onde: 'Remanso, no poço mais fundo da margem. Cena acesa sob a água: um cachorro na frente de uma janela.',
    recompensa: { centelha: 2 },
    pedido: [
      L('tuca', 'O menino da janela me mandou cachorro. Eu respondi cachorro. Mas o que é cachorro?'),
      L('lontra', 'É tipo uma lontra, só que obedece!'),
      L('tuca', 'Isso não existe.')
    ],
    andamento: [ L('tuca', 'Enquanto isso eu imaginei um. Tem seis patas e mora no teto. Tá certo?') ],
    achar: [
      L('lontra', 'Peguei! Tá molhado, mas cachorro molhado é assim mesmo!'),
      L('dalva', 'Olha atrás dele. É o Bento na janela, e a Rute ensinando ele a tapar a luz.'),
      L('coruja', 'A lanterna dela pisca uma vez a mais.'),
      L('dalva', 'Eu nem sabia que ela conversava com o Bento.')
    ],
    conclusao: [
      L('tuca', 'É só isso? Cadê o resto das patas?'),
      L('dalva', 'São quatro mesmo.'),
      L('tuca', 'Coitado. Gostei dele. Toma, é pra você não subir de mão vazia.')
    ]
  },
  {
    id: 'travesseiro', nome: 'Recheio de breu', dono: 'abilio', region: 'funda', de: 'tamandua', precisa: 'tamandua', obst: 'clarao',
    objetivo: 'Colha flor de breu no escuro do Varal',
    volta: 'Leve as flores para o Seu Abílio',
    onde: 'Varal, canteiro suspenso fora do caminho, sob um lampião forte. As flores abrem quando a Tamandurna apaga.',
    recompensa: { seiva: 3 },
    pedido: [
      L('abilio', 'Meu travesseiro perdeu o efeito. Falta flor de breu, colhida no escuro.'),
      L('tamandua', 'Eu apago, vocês colhem. E ninguém comenta que eu ando colhendo flor.')
    ],
    andamento: [ L('abilio', 'Tentei com pena, com palha e com um primo. Nada substitui a flor.') ],
    achar: [
      L('tamandua', 'Apaguei. Não cheirem a azul, que ela derruba.'),
      L('tatu', 'Você cheirou a azul.'),
      L('tamandua', 'Na noite do breu eu dormi. Quarenta noites em claro, apagou tudo e eu dormi em pé.'),
      L('tamandua', 'A Odete passou do meu lado. Acordei com a música já longe.'),
      L('dalva', 'Quem apagou tudo fui eu.'),
      L('tamandua', 'Então foi no nosso turno. Não me abracem. …Tá. Rápido.')
    ],
    conclusao: [
      L('abilio', 'Flor fresca! Este primeiro eu não vendo. É da guarda.'),
      L('tamandua', 'Eu não preciso de travesseiro.'),
      L('abilio', 'Minha senhora, eu conheço olheira. É de graça. E isto é para vocês.')
    ]
  },
  {
    id: 'sino', nome: 'O sino que ninguém ouviu', dono: 'cosme', region: 'varal', de: 'varal', precisa: 'coruja', obst: 'fio',
    objetivo: 'Religue o fio do sino grande, no alto do Varal',
    volta: 'Conte ao Cosme o que o sino respondeu',
    onde: 'Varal, plataforma mais alta: sino antigo coberto de musgo, fio de cristal partido e uma plaquinha. O sino toca depois da segunda fala.',
    recompensa: { orvalho: 1 },
    pedido: [
      L('cosme', 'Lá no alto tem um sino que eu nunca ouvi. O fio partiu antes de eu nascer.'),
      L('cosme', 'É grave, não acorda filhote. Meu avô dizia que se sentia no pé.'),
      L('coruja', 'Um lugar alto, um metal grande e um raio. Claro. Por que não?')
    ],
    andamento: [ L('cosme', 'Se ele tocar, eu largo tudo para escutar. Só espero não estar segurando nada.') ],
    achar: [
      L('coruja', 'Fio ligado. Contei só até quatro.'),
      L('dalva', 'Tem uma plaquinha: troca de turno. Um toque, sobe um e desce outro.'),
      L('tatu', 'Subia pra onde?'),
      L('coruja', 'Silêncio. Tocou aqui… e, muito longe, tocou outro.')
    ],
    conclusao: [
      L('cosme', 'Senti no pé! E veio outro lá de cima, bem fraquinho!'),
      L('dalva', 'Era sino de troca de turno. Você sabe turno de quê?'),
      L('cosme', 'Não. Mas, se é troca, alguém está lá esperando a sua. Tome. Vou tocar todo dia.')
    ]
  }
];

STORY.luzes = {
  nome: 'Vaga-luzes do fundo',
  contador: 'Vaga-luzes: {n} de 12',
  lista: [
    { id: 'f1', region: 'poco', onde: 'Embaixo do último degrau da escada do Anselmo.', fala: L('dalva', 'Essa amorteceu a queda do Tatuzol. Obrigada, viu?') },
    { id: 'f2', region: 'poco', precisa: 'tatu', onde: 'Atrás da pedra rachada, ao lado da placa polida.', fala: L('tatu', 'Bati de leve. Aprendi vendo o contrário.') },
    { id: 'f3', region: 'funda', onde: 'Sentada na última fileira da arquibancada, no meio da plateia.', fala: L('tatu', 'Pagou ingresso e tudo.') },
    { id: 'f4', region: 'funda', onde: 'Dentro de um travesseiro furado, atrás da barraca do Seu Abílio.', fala: L('lontra', 'Ela tava roncando! Ouvi, sim, chefia, em lá menor!') },
    { id: 'f5', region: 'funda', precisa: 'coruja', onde: 'Num poste apagado do beco. Desce quando o fio é religado.', fala: L('coruja', 'Desceu na hora em que eu disse que desceria. Alguém viu?') },
    { id: 'f6', region: 'varal', onde: 'Presa num pregador, entre duas meias.', fala: L('dalva', 'Quem é que põe luz pra secar?') },
    { id: 'f7', region: 'varal', precisa: 'tamandua', onde: 'Dentro de uma flor de breu, que só abre com o lampião apagado.', fala: L('tamandua', 'Essa eu não bebo. Essa é visita.') },
    { id: 'f8', region: 'varal', precisa: 'tamandua', onde: 'No fim de uma ponte de flores que só aparece no escuro.', fala: L('tatu', 'De luz acesa ninguém ia achar você, né?') },
    { id: 'f9', region: 'remanso', onde: 'Boiando numa cena antiga de festa, bem no lugar do balão.', fala: L('lontra', 'Ela tá na festa errada! Essa já acabou faz uns vinte anos!') },
    { id: 'f10', region: 'remanso', precisa: 'lontra', onde: 'Na ilhota do meio, depois de baixar a água.', fala: L('lontra', 'Odete ia dar nome pra essa. Vou guardar a vez dela.') },
    { id: 'f11', region: 'subida', precisa: 'tatu', onde: 'Atrás da pedra rachada, na margem alagada.', fala: L('tatu', 'Molhou? Sacode que passa.') },
    { id: 'f12', region: 'subida', de: 'tracolha', onde: 'No vão onde ficava o casco do Tracolha.', fala: L('coruja', 'Sessenta anos atrás de um casco. E ainda acende.') }
  ],
  premios: {
    6: { itens: { centelha: 1 }, lines: [
      L('tatu', 'Ó. Fizeram uma roda.'),
      L('dalva', 'É roda mesmo. Tem eixo, tem cabo pra segurar. Falta um pedaço.'),
      L('coruja', 'Pelo espaço entre elas, são doze cabos.')
    ] },
    12: { itens: { orvalho: 1, seiva: 2 }, lines: [
      L('coruja', 'Doze cabos. Uma roda para doze pessoas.'),
      L('lontra', 'Ih, tão apagando! Uma, duas… Volta aqui, gente!'),
      L('tatu', 'Ficou uma só. E a roda não parou.'),
      L('dalva', 'Uma pessoa, no lugar de doze?')
    ] }
  }
};

STORY.obst = {
  pedra: {
    nome: 'Pedra rachada', parceiro: 'tatu', acao: 'Quebrar',
    com: [
      [ L('tatu', 'Com licença. A mala vai passar.') ],
      [ L('dalva', 'Precisa de ajuda?'), L('tatu', 'Só de distância.') ],
      [ L('tatu', 'Essa é das duras. Deve ser prima do Tracolha.') ]
    ],
    sem: [ [ L('dalva', 'O martelo resolvia. Mas eu e o martelo estamos dando um tempo.') ] ],
    feito: [ [ L('dalva', 'Sobrou um montinho. Já tem alguém usando de banco.') ] ]
  },
  fio: {
    nome: 'Fio partido', parceiro: 'coruja', acao: 'Religar',
    com: [
      [ L('coruja', 'Vou religar. Quem quiser pode segurar a minha asa. Por segurança. De vocês.') ],
      [ L('coruja', 'Três, dois… Não vou dizer o um.') ],
      [ L('lontra', 'Faz aquele barulhinho, chefia!'), L('coruja', 'É um raio. Tem dignidade. …Tzim.') ]
    ],
    sem: [
      [ L('dalva', 'Precisa de um raio. O nosso tá descansando com as penas em pé.') ]
    ],
    feito: [ [ L('tatu', 'Tá ligado. E dá pra pendurar roupa.') ] ]
  },
  agua: {
    nome: 'Água funda', parceiro: 'lontra', acao: 'Baixar a água',
    com: [
      [ L('lontra', 'Água do fundo é mais velha. Tem que pedir por favor!') ],
      [ L('lontra', 'Desce, desce, desce… Isso! Marlene, aplaude!') ],
      [ L('coruja', 'Qual é a profundidade?'), L('lontra', 'Era muita! Agora é pouca!') ]
    ],
    sem: [
      [ L('tatu', 'Mala não boia. Eu perguntei.') ]
    ],
    feito: [ [ L('dalva', 'Dá pra ver o fundo. Tem uma quinta-feira ali.') ] ]
  },
  clarao: {
    nome: 'Luz forte demais', parceiro: 'tamandua', acao: 'Apagar',
    com: [
      [ L('tamandua', 'Para trás. Vou beber. Essa é luz de escada, arranha a garganta.') ],
      [ L('tamandua', 'Luz de varanda. Tem gosto de fim de tarde. Ninguém fala comigo agora.') ],
      [ L('dalva', 'Apagar ainda me dá um aperto.'), L('tamandua', 'Olhe para a flor, não para o lampião.') ]
    ],
    sem: [
      [ L('dalva', 'Tem um botão de flor fechadinho aqui. Parece que tá esperando apagar.') ],
      [ L('tatu', 'Soprei. Não é desse tipo de luz.') ]
    ],
    feito: [ [ L('tatu', 'No escuro tinha mais coisa do que no claro.') ] ]
  }
};

STORY.vistas = [
  { id: 'corda', region: 'poco', onde: 'Ponta de corda pendurada no ar, a um palmo do chão.', lines: [
    L('dalva', 'É a corda que o Anselmo usou pra medir o rio. Faltava um palmo.'),
    L('tatu', 'Não conta pra ele. Ele tá feliz com o mistério.') ] },
  { id: 'ganchos', region: 'funda', onde: 'Porta da casa da Dona Iraci, com dois ganchos de casaco.', lines: [
    L('dalva', 'Dois ganchos. Um tá gasto de tanto casaco. O outro tá novinho.'),
    L('tatu', 'Mas sem poeira.') ] },
  { id: 'bastidor', region: 'funda', onde: 'Parte de trás do Paredão, coberta de anotações a giz.', lines: [
    L('dalva', 'São anotações da novela. "Marreta: má? Ou só com pressa?"'),
    L('tatu', 'Riscaram o má.') ] },
  { id: 'cobertor', region: 'varal', onde: 'Cobertor grande estendido na corda mais baixa.', lines: [
    L('dalva', 'Um cobertor com nove nomes bordados e três espaços em branco.'),
    L('tatu', 'Acabou a linha. Ou a mãe.') ] },
  { id: 'janelaRute', region: 'remanso', onde: 'Cena recente sob a água rasa: uma janela iluminada em Beira-Clara.', lines: [
    L('dalva', 'É a Rute na janela, me chamando com a lanterna. Eu não vi isso.'),
    L('tatu', 'A sua luz tava apagada. Você já tinha dito: amanhã.') ] },
  { id: 'riscos', region: 'subida', de: 'tracolha', onde: 'Lateral do arco de pedra, com dezenas de riscos na vertical.', lines: [
    L('dalva', 'Um risco por ano, com a altura do Tracolha. Ele ia medindo.'),
    L('tatu', 'Os últimos tão embaixo do braço. Não dava pra erguer a pata.') ] }
];

STORY.banter = [
  { id: 'c1', region: 'poco', com: ['tatu', 'coruja'], lines: [
    L('coruja', 'Trezentos degraus. O sétimo estava torto.'), L('tatu', 'Eu desci rolando. Pra mim foi um só.') ] },
  { id: 'c2', region: 'poco', com: ['tatu', 'lontra'], de: 'praca', lines: [
    L('lontra', 'Cê acredita que me chamaram de figurante?'), L('tatu', 'Eu sou bagagem. Não reclama.') ] },
  { id: 'c3', region: 'funda', com: ['tatu', 'tamandua'], lines: [
    L('tamandua', 'Na novela, o que tem dentro de você?'), L('tatu', 'Bolinho. Na vida real também.') ] },
  { id: 'c4', region: 'funda', com: ['coruja', 'lontra'], ate: 'remanso', lines: [
    L('lontra', 'Se a Odete fosse concha, eu já tinha achado.'), L('coruja', 'Conchas não vão atrás da gente. Ela foi. Isso ajuda a busca.') ] },
  { id: 'c5', region: 'funda', com: ['coruja', 'tamandua'], lines: [
    L('tamandua', 'Você dorme de dia. Como fica de guarda?'), L('coruja', 'Mal. Mas anoto quem me acordou.') ] },
  { id: 'c6', region: 'funda', com: ['lontra', 'tamandua'], lines: [
    L('lontra', 'Quer ouvir a minha imitação de vento?'), L('tamandua', 'A Valdelice já faz. Você faz melhor. Não conte que eu disse.') ] },
  { id: 'c7', region: 'varal', com: ['tatu', 'tamandua'], lines: [
    L('tatu', 'Luz de padaria tem gosto de pão?'), L('tamandua', 'Tem. Mas não enche. Isso é o mais triste do meu trabalho.') ] },
  { id: 'c8', region: 'varal', com: ['coruja', 'tamandua'], lines: [
    L('coruja', 'Está escuro. Não consigo ler o que escrevi.'), L('tamandua', 'Então descanse. Eu fico olhando o escuro por você.') ] },
  { id: 'c9', region: 'varal', com: ['tatu', 'coruja'], lines: [
    L('tatu', 'Se esta corda arrebentar, eu viro bola.'), L('coruja', 'E isso ajudaria em quê?') ] },
  { id: 'c10', region: 'varal', com: ['tatu', 'lontra'], de: 'ninamba', lines: [
    L('lontra', 'Tô… falando… baixinho… Tá me matando.'), L('tatu', 'Tá indo bem. Falta só a cidade inteira.') ] },
  { id: 'c11', region: 'varal', com: ['lontra', 'tamandua'], ate: 'varal', lines: [
    L('tamandua', 'Sua irmã canta muito alto?'), L('lontra', 'Menos que eu! Todo mundo canta menos que eu!') ] },
  { id: 'c12', region: 'remanso', com: ['coruja', 'tamandua'], lines: [
    L('coruja', 'Aqui o tempo está arquivado por profundidade. Eu moraria neste lago.'), L('tamandua', 'Você não sabe nadar.') ] },
  { id: 'c13', region: 'remanso', com: ['tatu', 'lontra'], lines: [
    L('tatu', 'Tem um almoço boiando ali. De domingo.'), L('lontra', 'Não lambe! É só imagem! …Lambeu.') ] },
  { id: 'c14', region: 'remanso', com: ['lontra', 'tamandua'], ate: 'remanso', lines: [
    L('lontra', 'Ela sempre nadou melhor que eu. Tá tudo bem. Né?'), L('tamandua', 'Está. E, se não estiver, eu abro os braços.') ] },
  { id: 'c15', region: 'remanso', com: ['tatu', 'coruja'], lines: [
    L('coruja', 'Você sabia do jantar desde o começo. Por que não insistiu?'), L('tatu', 'Falei uma vez. Achei que uma dava.') ] },
  { id: 'c16', region: 'subida', com: ['coruja', 'lontra'], de: 'tracolha', lines: [
    L('coruja', 'Água sobe, som sobe. Só falta chover de baixo.'), L('lontra', 'Tá chovendo de baixo, chefia. Olha a sua barriga.') ] },
  { id: 'c17', region: 'subida', com: ['tatu', 'tamandua'], de: 'tracolha', lines: [
    L('tamandua', 'Ele segurou a porta sessenta anos. Eu não aguentei quarenta noites.'), L('tatu', 'Ele tava entalado. Você tava em pé.') ] },
  { id: 'c18', region: 'subida', com: ['lontra', 'tamandua'], de: 'tracolha', lines: [
    L('lontra', 'O final dela tem uma nota que eu não alcanço!'), L('tamandua', 'Talvez seja para dois.') ] }
];

// ===================== HERDADO DO CAPÍTULO 1 =====================
// Cópia idêntica, para este arquivo funcionar sozinho. O verificador acusa se o Capítulo 1 mudar.
STORY.items = {
  seiva: {name: 'Seiva Morna', desc: 'Recupera vida. Gruda nos dentes, mas ninguém reclama.'},
  centelha: {name: 'Centelha de Bolso', desc: 'Recupera energia. Faz cócegas na mão de quem carrega.'},
  orvalho: {name: 'Orvalho da Manhã', desc: 'Reanima um parceiro cansado. Melhor que balde de água.'}
};
STORY.formas = {tatu: ['Tatuzol', 'Solargo', 'Solaréu'], lontra: ['Lontrilho', 'Marulontra', 'Abissontra'], coruja: ['Corujisco', 'Trovuja', 'Tempestruja']};
STORY.moves = {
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
  ]
};
STORY.evoFirst = {
  tatu: {
    1: [
      L('tatu', 'Ó. O chão ficou longe.'),
      L('dalva', 'Tatuzol, você tá enorme! Tá tudo bem aí em cima?')
    ],
    2: [
      L('dalva', 'Dá pra ver você lá da vila, sabia?'),
      L('tatu', 'Então avisa que eu volto pra janta.')
    ]
  },
  lontra: {
    1: [
      L('lontra', 'Gente! Marlene, olha! Eu tenho ombro!'),
      L('dalva', 'A Marlene tá sem palavras.')
    ],
    2: [
      L('lontra', 'Ouviu essa nota? Lá do fundo? Era minha!'),
      L('dalva', 'Ouvi com o pé. O chão cantou junto.')
    ]
  },
  coruja: {
    1: [
      L('coruja', 'Trovejou. Alguém contou quanto tempo levou?'),
      L('dalva', 'Corujisco… o trovão foi você.')
    ],
    2: [
      L('coruja', 'Uma tempestade inteira, e eu estou no meio dela.'),
      L('coruja', 'Anote você, Dalva. Estou ocupado gostando.')
    ]
  }
};
STORY.battle = {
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
  faint: ['{ally} cansou e precisa descansar.'],
  flee: ['Vocês saíram de fininho.'],
  noFlee: ['Não dá para sair desta.'],
  levelUp: ['{ally} subiu de nível!'],
  falas: {
    tatu: {entra: 'Tô indo. Sem correr.', vence: 'Deu fome.', cansa: 'Vou deitar aqui um pouquinho.', evolui: 'Ó. Cresci.'},
    lontra: {
      entra: 'Meu público me chama!',
      vence: 'Obrigado, obrigado! Tem bis, hein?',
      cansa: 'Segura a Marlene pra mim…',
      evolui: 'Gente, olha o tamanho da minha voz!'
    },
    coruja: {entra: 'Conforme previsto.', vence: 'Vitória registrada.', cansa: 'Isto não vai para o registro.', evolui: 'Preciso refazer as minhas medidas.'}
  }
};

// ===================== NOVO NA BATALHA =====================
STORY.formas.tamandua = ['Tamandurna', 'Noitandeira', 'Abrassombra'];

STORY.moves.tamandua = [
  [['Gole de Luz', 'Causa dano e recupera vida. Luz de luta é apimentada.'], ['Braços Abertos', 'Escudo: segura parte do próximo golpe. É uma ameaça.']],
  [['Gole Comprido', 'Causa dano e recupera vida. Sem parar para respirar.'], ['Cauda-Cortina', 'Causa dano e atordoa. Fecha a noite na cara do alvo.']],
  [['Noite Cheia', 'Dano enorme, e ela recupera vida. Devolve de uma vez a luz que bebeu.'], ['Abraço em Serviço', 'Escudo: segura boa parte dos próximos golpes. Ninguém escapa e poucos querem.']]
];
Object.assign(STORY.moves, {
  lesmalume: ['Rastro Grudento', 'Cena Repetida'],
  panelejo: ['Tampada', 'Fervura'],
  grilampo: ['Cri Elétrico', 'Noite em Claro'],
  ninamba: ['Rabo de Berço', 'Colo Apertado'],
  tracolha: ['Empurra-Porta', 'Sessenta Anos']
});

STORY.evoFirst.tamandua = {
  1: [ L('tamandua', 'A minha cauda ficou estrelada. Isso ainda assusta?'), L('dalva', 'Assusta. De tão bonita.') ],
  2: [ L('tamandua', 'Agora, sim, é uma ameaça. Olhem o tamanho destes braços.'), L('tatu', 'Cabe todo mundo.') ]
};

Object.assign(STORY.battle, {
  start: ['{foe} apareceu, com cara de quem não dorme!', '{foe} pulou de susto. Em cima de vocês.'],
  startBoss: { ninamba: 'A Ninambá prende os filhotes nas costas e arregaça as mangas que não tem!', tracolha: 'O casco do Tracolha treme. Lá dentro, alguém diz: desculpa, tá?' },
  winBoss: { ninamba: 'A Ninambá respira fundo. Os filhotes batem palma.', tracolha: 'O arco range, o casco gira e o Tracolha se solta!' },
  win: ['{foe} bocejou e foi embora.', '{foe} parou de tremer e se encolheu para dormir.', 'Passou. {foe} pisca devagar e segue o caminho.'],
  lose: ['Vocês acordam na arquibancada, com cobertor. Alguém guardou os lugares.', 'Não deu desta vez. A plateia pede para repetir a cena.'],
  traits: {
    sono: L('tamandua', 'Baixo! Técnica atrás de técnica acorda mais um filhote, e ela fica pior.'),
    casco: L('tracolha', 'Cuidado, agora ele revida! Espera eu abrir. Pronto, pode vir!')
  }
});
STORY.battle.falas.tamandua = { entra: 'Isto é uma ameaça.', vence: 'Eu avisei.', cansa: 'Não estou dormindo. Estou de olhos fechados.', evolui: 'Afastem-se. Ou cheguem perto. Decidam.' };

// Completa as falas dos NPCs: cada flag sem texto repete a anterior.
const encher = lista => { for (const n of lista) { let ult = null; for (const f of STORY.flags) { if (n.byFlag[f]) ult = n.byFlag[f]; else if (ult) n.byFlag[f] = ult; } } };
encher(STORY.npcs);
STORY.escolhas.forEach(e => encher(e.npcs));

window.STORY_CAP2 = STORY;
if (!window.STORY) window.STORY = STORY;
})();

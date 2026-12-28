import { gameIds, type GameDefinition, type GameId } from './types';

export const gameRegistry: GameDefinition[] = [
  {
    id: 'mimica',
    name: 'Mímica',
    shortName: 'Mímica',
    description: 'Times ou jogadores tentam adivinhar termos antes do cronômetro acabar.',
    icon: 'body-outline',
    emoji: '',
    color: '#2563EB',
    gradient: ['#2563EB', '#0891B2'],
    estimatedMinutes: 15,
    minPlayers: 2,
    maxPlayers: 24,
    setupRoute: '/mimica',
    playRoute: '/mimica',
    onlineRoute: '/online-game',
    status: 'ready',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    onlineProtocolVersion: 1,
    rules: [
      'Escolha jogar por times ou individualmente.',
      'Selecione categorias, dificuldades, duração, rodadas e meta de pontos.',
      'Durante o turno, quem representa não pode falar nem apontar letras.',
      'Acertos somam 1, 2 ou 3 pontos conforme a dificuldade. Pulos não somam pontos.',
      'A partida termina ao atingir a meta ou ao concluir as rodadas configuradas.'
    ],
    config: {
      teams: true,
      players: true,
      categories: true,
      difficulties: true,
      duration: true,
      scoreTarget: true,
      rounds: true
    }
  },
  {
    id: 'contato',
    name: 'Contato',
    shortName: 'Contato',
    description: 'Descubra a palavra secreta usando categorias, pistas e sintonia entre jogadores.',
    icon: 'chatbubbles-outline',
    emoji: '',
    color: '#DB2777',
    gradient: ['#DB2777', '#F97316'],
    estimatedMinutes: 5,
    minPlayers: 3,
    setupRoute: '/setup',
    playRoute: '/contato',
    onlineRoute: '/online-game',
    status: 'ready',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    onlineProtocolVersion: 1,
    rules: [
      'Um jogador é o mestre e recebe uma palavra secreta. Ele revela só a primeira letra.',
      'Os outros pensam em palavras que começam com as letras reveladas e dão uma pista em voz alta (ex.: "late e abana o rabo?").',
      'Quem achar que sabe a resposta da pista grita "Contato!" e os dois falam a palavra juntos, contando até 3.',
      'O mestre tenta adivinhar a resposta da pista antes. Se não conseguir e os dois falarem a mesma palavra, ele revela a próxima letra.',
      'O grupo vence quando descobre a palavra secreta. Quem descobrir vira o próximo mestre.'
    ],
    config: {
      players: true
    }
  },
  {
    id: 'nota',
    name: 'Adivinhe a Nota',
    shortName: 'Nota',
    description: 'Duplas tentam descobrir uma nota secreta de 0 a 10 usando pistas criativas.',
    icon: 'speedometer-outline',
    emoji: '',
    color: '#D97706',
    gradient: ['#D97706', '#FACC15'],
    estimatedMinutes: 10,
    minPlayers: 4,
    maxPlayers: 22,
    setupRoute: '/setup',
    playRoute: '/adivinhe-nota',
    onlineRoute: '/online-game',
    status: 'ready',
    section: 'votacao',
    supportsLocal: true,
    supportsOnline: true,
    onlineProtocolVersion: 1,
    rules: [
      'O jogo é pensado para duplas.',
      'Um jogador recebe uma nota secreta de 0 a 10.',
      'O parceiro tenta descobrir a nota usando exemplos, comparações e perguntas divertidas.',
      'A cada rodada, os papéis dentro da dupla se alternam.',
      'O app registra acertos e mostra um resumo final.'
    ],
    config: {
      players: true,
      rounds: true
    },
    validatePlayers: (players) => (players.length % 2 !== 0 ? 'Adivinhe a Nota precisa de um número par de jogadores.' : undefined)
  },
  {
    id: 'impostor',
    name: 'Impostor',
    shortName: 'Impostor',
    description: 'Uma pessoa recebe só uma dica ou uma palavra diferente. Descubram quem é!',
    icon: 'eye-off-outline',
    emoji: '',
    color: '#0891B2',
    gradient: ['#0891B2', '#2563EB'],
    estimatedMinutes: 10,
    minPlayers: 4,
    setupRoute: '/setup',
    playRoute: '/impostor',
    onlineRoute: '/online-game',
    status: 'ready',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    onlineProtocolVersion: 1,
    rules: [
      'Só uma dica: o impostor vê apenas a categoria. Palavra parecida: uma pessoa recebe uma palavra diferente sem saber.',
      'Cada pessoa fala pistas, frases ou comentários sobre a palavra.',
      'Quem sabe a palavra precisa ajudar sem entregar demais.',
      'No modo de palavra parecida, até você pode ser o impostor. Preste atenção nas pistas.',
      'No final, o grupo vota e o app revela se acertaram.'
    ],
    config: {
      players: true
    }
  },
  {
    id: 'frase',
    name: 'Frase Cortada',
    shortName: 'Frase',
    description: 'Jogadores montam pistas em frases de uma palavra por vez para ajudar o adivinhador.',
    icon: 'cut-outline',
    emoji: '',
    color: '#7C3AED',
    gradient: ['#7C3AED', '#DB2777'],
    estimatedMinutes: 5,
    minPlayers: 3,
    setupRoute: '/setup',
    playRoute: '/frase-cortada',
    onlineRoute: '/online-game',
    status: 'ready',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    onlineProtocolVersion: 1,
    rules: [
      'Todos conhecem uma palavra, exceto quem vai adivinhar.',
      'Os jogadores que sabem a palavra montam frases juntos, uma palavra por vez.',
      'A frase deve ajudar sem revelar diretamente a resposta.',
      'O app indica quem começa cada pista. Depois, sigam em roda. Quem travar pode passar a vez.',
      'Se ninguém conhecer a palavra, toque em "Pular palavra" e siga para a próxima.',
      'O app controla o tempo, a palavra atual e a pontuação do turno.'
    ],
    config: {
      players: true,
      duration: true
    }
  },
  {
    id: 'mais-provavel',
    name: 'Quem é Mais Provável?',
    shortName: 'Mais Provável',
    description: 'Quem combina mais com a pergunta? Apontem no três ou votem em segredo.',
    icon: 'hand-left-outline',
    emoji: '',
    color: '#E11D48',
    gradient: ['#E11D48', '#F59E0B'],
    estimatedMinutes: 10,
    minPlayers: 3,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/mais-provavel',
    status: 'beta',
    section: 'votacao',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Leiam a pergunta. Se alguém preferir, pulem antes de votar, sem perder a rodada.',
      'Na votação secreta, o celular passa de mão em mão e cada um vota em alguém (não vale votar em si mesmo).',
      'Na revelação aparece quem o grupo escolheu. Quem votou com a maioria ganha 1 ponto.',
      'No Aponta no 3, apontem juntos depois da contagem. Sem placar. Quem quiser conta o motivo.',
      'Escolha categorias e número de rodadas antes de começar.'
    ],
    config: {
      players: true,
      categories: true,
      rounds: true
    }
  },
  {
    id: 'jogo-da-nota',
    name: 'Sintonia da Galera',
    shortName: 'Sintonia da Galera',
    description: 'Todo mundo dá nota de 0 a 10 para o mesmo tema. Acerte a média do grupo ou a nota de um amigo.',
    icon: 'star-half-outline',
    emoji: '',
    color: '#CA8A04',
    gradient: ['#CA8A04', '#F97316'],
    estimatedMinutes: 10,
    minPlayers: 3,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/jogo-da-nota',
    status: 'beta',
    section: 'votacao',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'O app mostra um tema, como "pizza com abacaxi".',
      'Média do grupo: cada um dá uma nota em segredo, passando o celular. Quem ficar a até 1 ponto da média ganha 1 ponto. Quem chegar mais perto ganha mais 1.',
      'Adivinhe a nota do amigo: um jogador dá a nota e os outros tentam acertar. Exato vale 3 pontos, errar por 1 vale 1.',
      'A vez de ser o amigo da rodada passa por todos.',
      'Sintonia da dupla: notas iguais valem 3 pontos para a dupla. Com 1 de diferença, a dupla ganha 1 ponto.'
    ],
    config: {
      players: true,
      categories: true,
      rounds: true
    }
  },
  {
    id: 'desafios',
    name: 'Quiz da Galera',
    shortName: 'Quiz da Galera',
    description: 'Quiz em grupo por categoria: verdadeiro ou falso, qual não combina, frases famosas e quem falta.',
    icon: 'trophy-outline',
    emoji: '',
    color: '#0D9488',
    gradient: ['#0D9488', '#2563EB'],
    estimatedMinutes: 10,
    minPlayers: 2,
    maxPlayers: 20,
    setupRoute: '/setup',
    playRoute: '/desafios',
    status: 'beta',
    section: 'desafios',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Escolha categorias, tipos de pergunta, quantidade e tempo.',
      'O celular mostra a pergunta e todo mundo responde em voz alta (ou anota no papel).',
      'Toque em "Revelar resposta" e marque quem acertou: cada acerto vale 1 ponto.',
      'Em "Quem falta?", decorem a lista antes que ela suma.'
    ],
    config: {
      players: true,
      categories: true,
      rounds: true,
      duration: true
    }
  },
  {
    id: 'ranking',
    name: 'Ranking Impossível',
    shortName: 'Ranking',
    description: 'Ordene cinco itens por um critério ou descubra o top 5 da galera.',
    icon: 'podium-outline',
    emoji: '',
    color: '#4F46E5',
    gradient: ['#4F46E5', '#0EA5E9'],
    estimatedMinutes: 10,
    minPlayers: 2,
    maxPlayers: 12,
    setupRoute: '/setup',
    playRoute: '/ranking',
    status: 'beta',
    section: 'desafios',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'No clássico, o app mostra um critério e cinco itens embaralhados. No Ranking da Galera, ordenem por preferência.',
      'Cada jogador, em segredo e passando o celular, toca nos itens na ordem que acha certa.',
      'No clássico, cada item na posição certa vale 1 ponto. Acertar tudo vale mais 2.',
      'Na Galera, a menor posição média vence. Cada par na mesma ordem da turma vale 1 ponto. Empates pontuam para todos. Com dois votos, somem os pares em que vocês concordaram.'
    ],
    config: {
      players: true,
      categories: true,
      rounds: true
    }
  },
  {
    id: 'mega-resenha',
    name: 'Mega Resenha',
    shortName: 'Resenha',
    description: 'Times contra o relógio: um explica, o time adivinha. Modos Livre, Palavra Proibida e Descreva em 5.',
    icon: 'chatbubbles-outline',
    emoji: '',
    color: '#EA580C',
    gradient: ['#EA580C', '#DB2777'],
    estimatedMinutes: 15,
    minPlayers: 4,
    maxPlayers: 24,
    setupRoute: '/setup',
    playRoute: '/mega-resenha',
    status: 'beta',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'O app sorteia os times. Em cada turno, uma pessoa do time explica as palavras e o resto do time tenta acertar.',
      'Acertou vale 1 ponto para o time. Pular é livre ou custa 1 ponto, conforme a configuração.',
      'Palavra Proibida: o cartão traz 4 palavras que não podem ser ditas. Quem falar perde 1 ponto.',
      'Descreva em 5: no máximo cinco palavras de dica por cartão.',
      'Ganha o time com mais pontos depois de todos os turnos.'
    ],
    config: {
      players: true,
      teams: true,
      duration: true,
      rounds: true
    }
  },
  {
    id: 'quem-sou-eu',
    name: 'Quem Sou Eu?',
    shortName: 'Quem Sou Eu',
    description: 'Celular na testa: descubra quem você é fazendo perguntas de sim ou não.',
    icon: 'help-circle-outline',
    emoji: '',
    color: '#9333EA',
    gradient: ['#9333EA', '#EC4899'],
    estimatedMinutes: 10,
    minPlayers: 3,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/quem-sou-eu',
    status: 'beta',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Na sua vez, segure o celular na testa com a tela virada para o grupo, sem olhar.',
      'Antes da primeira pergunta, o grupo pode pular um nome desconhecido. Depois, faça perguntas de sim ou não.',
      'O grupo responde e conta as perguntas no app.',
      'Acertou com até 10 perguntas vale 3 pontos, até 20 vale 2, mais que isso vale 1. Tempo esgotado ou desistência vale 0.'
    ],
    config: {
      players: true,
      categories: true,
      duration: true,
      rounds: true
    }
  },
  {
    id: 'batalha',
    name: 'Batalha de Categorias',
    shortName: 'Batalha',
    description: 'Uma letra, várias categorias: escreva antes de alguém gritar Stop!',
    icon: 'grid-outline',
    emoji: '',
    color: '#16A34A',
    gradient: ['#16A34A', '#0D9488'],
    estimatedMinutes: 15,
    minPlayers: 2,
    maxPlayers: 20,
    setupRoute: '/setup',
    playRoute: '/batalha',
    status: 'beta',
    section: 'escrita',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Cada jogador precisa de papel e caneta (ou das notas do próprio celular).',
      'No leve, joguem com letras comuns e temas do cotidiano. As categorias circulam antes de repetir.',
      'Escreva uma resposta por categoria começando com a letra. Quem terminar grita "Stop!".',
      'Na correção, resposta só sua vale 10, repetida vale 5 e em branco ou inválida vale 0. O grupo decide o que vale.'
    ],
    config: {
      players: true,
      rounds: true,
      duration: true
    }
  },
  {
    id: 'mesma-onda',
    name: 'Mesma Onda',
    shortName: 'Mesma Onda',
    description: 'Uma palavra, todo mundo escreve a primeira coisa que vem à cabeça. Pense igual ao grupo!',
    icon: 'pulse-outline',
    emoji: '',
    color: '#0284C7',
    gradient: ['#0284C7', '#7C3AED'],
    estimatedMinutes: 5,
    minPlayers: 3,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/mesma-onda',
    status: 'beta',
    section: 'votacao',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Associe uma palavra ou complete a lacuna, por exemplo “Pão com ___”.',
      'Passando o celular, cada um escreve em segredo a primeira palavra que vier à cabeça.',
      'Você ganha 1 ponto para cada pessoa que escreveu igual a você.',
      'Acentos e maiúsculas não contam. Algumas abreviações, como TV e televisão, valem igual.'
    ],
    config: {
      players: true,
      rounds: true
    }
  },
  {
    id: 'duvido',
    name: 'Desafio do Duvido',
    shortName: 'Duvido',
    description: 'Aposte quantos itens você consegue citar. Alguém duvida? Prove contra o relógio.',
    icon: 'flame-outline',
    emoji: '',
    color: '#DC2626',
    gradient: ['#DC2626', '#F59E0B'],
    estimatedMinutes: 10,
    minPlayers: 3,
    maxPlayers: 12,
    setupRoute: '/setup',
    playRoute: '/duvido',
    status: 'beta',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Escolham um tema ou misturem tudo. A lista só aparece quando a rodada começa.',
      'Se ninguém conhecer o tema, toque em "Pular desafio" antes da primeira aposta. Ninguém perde pontos, rodada ou vez.',
      'Na sua vez, aumente a aposta ("consigo 7") ou duvide de quem apostou por último.',
      'Quando alguém duvida, quem apostou tem pouco tempo para citar os itens. O grupo conta.',
      'Cumpriu: quem apostou ganha os pontos da aposta. Falhou: quem duvidou ganha.'
    ],
    config: {
      players: true,
      rounds: true,
      duration: true
    }
  },
  {
    id: 'historia-maluca',
    name: 'História Maluca',
    shortName: 'História',
    description: 'Cada um escreve uma frase vendo só a anterior. No fim, leiam a história inteira.',
    icon: 'book-outline',
    emoji: '',
    color: '#B45309',
    gradient: ['#B45309', '#DB2777'],
    estimatedMinutes: 5,
    minPlayers: 3,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/historia-maluca',
    status: 'beta',
    section: 'escrita',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'O app dá o começo da história.',
      'Passando o celular, cada pessoa vê só a última frase e escreve a próxima.',
      'No final, a história completa aparece para ser lida em voz alta.',
      'Leiam em voz alta, uma frase por vez, ou revelem tudo de uma vez. Escolham juntos a frase mais engraçada.'
    ],
    config: {
      players: true,
      rounds: true
    }
  },
  {
    id: 'imagem-misteriosa',
    name: 'Filmes em Emojis',
    shortName: 'Filmes em Emojis',
    description: 'Emojis que contam um filme ou uma série. Adivinhe com o mínimo de dicas.',
    icon: 'film-outline',
    emoji: '',
    color: '#7C3AED',
    gradient: ['#7C3AED', '#2563EB'],
    estimatedMinutes: 10,
    minPlayers: 2,
    maxPlayers: 20,
    setupRoute: '/setup',
    playRoute: '/imagem-misteriosa',
    status: 'beta',
    section: 'desafios',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Joguem solo, em duplas ou em trios. A vez passa de um para o outro.',
      'Na sua vez, toque em "Mostrar emojis" e adivinhe o filme ou a série. Digite o chute e o app confere, ou escolha um apresentador para validar as respostas faladas.',
      'Sem dica vale 3 pontos, com 1 dica vale 2, com mais dicas vale 1.',
      'Com apresentador, são necessários pelo menos 2 competidores além de quem apresenta. Só ele consulta a resposta e confere os chutes, inclusive no roubo.',
      'Pode tentar de novo até o tempo acabar. Ao digitar, acento, pontuação e erro pequeno de digitação não contam.',
      'Se o tempo acabar ou passar a vez, quem souber primeiro rouba e ganha 1 ponto.'
    ],
    config: {
      players: true,
      rounds: true,
      duration: true
    }
  },
  {
    id: 'complete-a-musica',
    name: 'Adivinhe a Música',
    shortName: 'Música',
    description: 'Jogue com as músicas do app (em emojis ou 5 segundos de som por gênero e época) ou com a playlist de vocês no Deezer.',
    icon: 'musical-notes-outline',
    emoji: '',
    color: '#DB2777',
    gradient: ['#DB2777', '#F59E0B'],
    estimatedMinutes: 10,
    minPlayers: 2,
    maxPlayers: 20,
    setupRoute: '/setup',
    playRoute: '/complete-a-musica',
    status: 'beta',
    section: 'desafios',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Joguem solo, em duplas ou em trios. A vez passa de um para o outro.',
      'Modo emojis: os emojis contam uma música e o gênero aparece como dica. Digite o nome e o app confere, ou jogue falando com um apresentador que consulta a resposta (e não pontua). Sem dica vale 3, com dicas vale menos. Se passar a vez ou o tempo acabar, os outros podem roubar.',
      'Com apresentador, são necessários dois competidores além de quem apresenta. O apresentador confere os palpites e o roubo, em segredo.',
      'Modo som (precisa de internet): escolha gênero e época. O celular toca 5 segundos e quem está na vez escolhe o nome entre 4 opções.',
      'Modo playlist (precisa de internet): cole o link de uma playlist pública do Deezer e jogue com as músicas de vocês, do mesmo jeito do modo som.',
      'Nos modos com som, acertar ouvindo 1 vez vale 3, 2 vezes vale 2, 3 vezes vale 1.'
    ],
    config: {
      players: true,
      rounds: true,
      duration: true
    }
  },
  {
    id: 'respostas-sem-perguntas',
    name: 'Respostas sem Perguntas',
    shortName: 'Sem Perguntas',
    description: 'Uma pergunta escondida palavra por palavra. Abra uma, chute a resposta e ganhe mais pontos quanto antes acertar.',
    icon: 'help-circle-outline',
    emoji: '',
    color: '#0E8A6A',
    gradient: ['#0E8A6A', '#2563EB'],
    estimatedMinutes: 10,
    minPlayers: 2,
    maxPlayers: 16,
    setupRoute: '/setup',
    playRoute: '/respostas-sem-perguntas',
    status: 'beta',
    section: 'desafios',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'O app esconde uma pergunta: cada palavra vira um quadradinho numerado. A pontuação (vírgula, interrogação) aparece.',
      'Na sua vez, toque num número para abrir uma palavra e chute a resposta da pergunta.',
      'Ative as pegadinhas se quiser. Acertar vale de 1 a 5 pela proporção ainda escondida. Errou, passa a vez.',
      'Com apresentador, ele vê a resposta, confere o chute falado e não joga. Sem apresentador, o chute é digitado e o app confere.',
      'Cada rodada começa com um jogador diferente. A última rodada vale o dobro.',
      'Opcional: chutar sem abrir palavra vale mais, mas errar tira 3 pontos.'
    ],
    config: {
      players: true,
      rounds: true
    }
  },
  {
    id: 'monte-personagem',
    name: 'Monte o Personagem',
    shortName: 'Monte o Personagem',
    description: 'A roleta sorteia nomes do universo escolhido e você decide em qual atributo cada um entra. Quem montar o mais forte vence.',
    icon: 'body-outline',
    emoji: '',
    color: '#EA580C',
    gradient: ['#EA580C', '#DC2626'],
    estimatedMinutes: 10,
    minPlayers: 1,
    maxPlayers: 12,
    setupRoute: '/setup',
    playRoute: '/monte-personagem',
    status: 'beta',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Escolha entre animes, heróis, mitologia grega e animais. Em um celular, cada lado escolhe um atributo e passa a vez.',
      'Na sua vez, gire a roleta: sai um personagem e você escolhe em qual atributo ele entra (Força, Habilidade, QI, Velocidade ou Durabilidade).',
      'Cada atributo recebe um personagem só, e depois de escolhido não dá para trocar. Em time, os membros revezam quem escolhe.',
      'Se combinarem, dá para descartar o sorteado e girar de novo algumas vezes na partida.',
      'Com os 5 atributos preenchidos, cada personagem vale a nota dele naquele atributo (1 a 10). Maior soma vence.',
      'Online, todo mundo gira e escolhe ao mesmo tempo, cada um no seu celular. No fim tem o confronto, atributo por atributo.'
    ],
    config: {
      players: true,
      teams: true
    }
  },
  {
    id: 'monte-time',
    name: 'Monte seu Time',
    shortName: 'Monte seu Time',
    description: 'Sorteie o técnico, escolha a formação e monte o time na roleta com craques atuais e lendas. Depois os times se enfrentam.',
    icon: 'football-outline',
    emoji: '',
    color: '#16A34A',
    gradient: ['#16A34A', '#0F766E'],
    estimatedMinutes: 15,
    minPlayers: 1,
    maxPlayers: 12,
    setupRoute: '/setup',
    playRoute: '/monte-time',
    status: 'beta',
    section: 'festa',
    supportsLocal: true,
    supportsOnline: true,
    rules: [
      'Escolham elenco e formato. No voto coletivo, todos votam numa vaga da mesma seleção. Nos outros formatos, cada um sorteia um técnico e escolhe a formação. Jogando na formação favorita do técnico, o time ganha +2 de nota geral.',
      'Na sua vez, gire a roleta: sai um jogador com posição e nota geral, e você escolhe em qual vaga do campo ele entra. Na modalidade Trocas, o primeiro técnico pode propor uma troca antes da partida. O outro precisa aceitar.',
      'Fora da posição dele, o jogador perde nota. Goleiro na linha (ou jogador de linha no gol) cai para 30.',
      'No Mesmo sorteio, todos recebem os mesmos atletas. Esse formato e o voto coletivo não têm pulos. No Orçamento, são 21 créditos para 11 atletas.',
      'No modo mistério, as notas só aparecem no fim. Em partidas entre técnicos, dá para salvar as últimas dez classificações no aparelho.',
      'Solo: no fim você vê a nota geral do seu time e pode disputar uma copa de 16 times contra a IA, com fase de grupos e mata-mata. Com 2 jogadores, os times fazem uma partida (empate vai para os pênaltis). Com 3 ou mais, vira um campeonato de pontos corridos.'
    ],
    config: {
      players: true
    }
  },
];

export const gameSections: Array<{ id: GameDefinition['section']; title: string; description: string }> = [
  { id: 'festa', title: 'Festa', description: 'Mímica, papéis secretos, explicar e adivinhar.' },
  { id: 'votacao', title: 'Votação e opinião', description: 'Todo mundo responde e o grupo compara.' },
  { id: 'desafios', title: 'Desafios', description: 'Quiz e conhecimento por categoria.' },
  { id: 'escrita', title: 'Escrita', description: 'Papel, caneta e criatividade.' }
];

export function getGameById(id?: string | string[]) {
  const value = Array.isArray(id) ? id[0] : id;
  return gameRegistry.find((game) => game.id === value) ?? gameRegistry[0];
}

export function getGameRoute(id: GameId) {
  return getGameById(id).playRoute;
}

export function getOnlineGames() {
  return gameRegistry.filter((game) => game.supportsOnline);
}

export function isGameId(id: unknown): id is GameId {
  return typeof id === 'string' && (gameIds as readonly string[]).includes(id);
}

export function normalizeGameId(id?: string): GameId {
  if (id === 'online-note') return 'nota';
  if (isGameId(id)) return id;
  return 'nota';
}

/** Returns an error message if this player list can't start the game, otherwise undefined. */
export function validateGamePlayers(game: GameDefinition, players: string[]): string | undefined {
  if (players.length < game.minPlayers) return `${game.name} precisa de pelo menos ${game.minPlayers} jogadores.`;
  if (game.maxPlayers && players.length > game.maxPlayers) return `${game.name} aceita no máximo ${game.maxPlayers} jogadores.`;
  const unique = new Set(players.map((player) => player.trim().toLowerCase()));
  if (unique.size !== players.length) return 'Use nomes diferentes para cada jogador antes de continuar.';
  return game.validatePlayers?.(players);
}

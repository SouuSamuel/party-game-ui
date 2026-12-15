/**
 * "Novidades" shown with the update notice. Add an entry at the TOP every time you publish.
 * Keep each item short; the app shows only the newest entry.
 */
export const changelog: Array<{ title: string; items: string[] }> = [
  {
    title: 'Efeitos sonoros',
    items: [
      'O app ganhou sons novos no estilo arcade, feitos só para o GroupGames.',
      'Sons de acerto, erro, revelação, vez de passar o celular e vitória no placar final.',
      'O relógio faz tique-taque nos últimos 5 segundos e avisa quando o tempo acaba.',
      'Em Configurações, ligue ou desligue os sons e escolha o volume: baixo, médio ou alto.'
    ]
  },
  {
    title: 'Logo e abertura novas',
    items: [
      'O GroupGames ganhou logo: o Dadinho.',
      'Abertura animada na cor de destaque que você escolheu.',
      'Na primeira vez, uma apresentação mostra os jogos. Para rever, vá em Configurações.',
      'O ícone novo na tela do celular chega na próxima versão instalada do app.'
    ]
  },
  {
    title: 'Jogar online',
    items: [
      'Todos os jogos agora funcionam online: cada um joga no próprio celular.',
      'Crie uma sala, passe o código e o anfitrião escolhe o jogo.',
      'Votos, notas e segredos aparecem só no celular de quem está na vez.',
      'Se alguém sair, dá para jogar no lugar dele; se o anfitrião sumir, outro assume.',
      'No Complete a Música (som), o trecho toca em todos os celulares.'
    ]
  },
  {
    title: 'Visual novo',
    items: [
      'App todo de cara nova: fundo escuro, fontes novas e uma cor de destaque.',
      'Cada jogo ganhou a sua própria ilustração.',
      'Início com o jogo do dia e barra de navegação embaixo.',
      'Tela de jogos com busca e filtro por categoria.',
      'Em Configurações, escolha a cor de destaque: Limão, Neon, Calmo ou Festa.'
    ]
  },
  {
    title: 'Aviso de atualização',
    items: [
      'Agora o app avisa quando chega uma atualização, com a data dela.',
      'A data da versão instalada aparece em Configurações.',
      'Imagem Misteriosa: filmes e séries em emojis.',
      'Complete a Música: modo emojis e modo som (5 segundos, por gênero e época).'
    ]
  }
];

/**
 * "Novidades" shown with the update notice. Add an entry at the TOP every time you publish.
 * Keep each item short; the app shows only the newest entry.
 */
export const changelog: Array<{ title: string; items: string[] }> = [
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

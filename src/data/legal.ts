/**
 * Privacy policy, terms of use and licenses shown in Ajustes.
 * The same text is published in docs/privacidade.md and docs/termos.md (public link for the stores).
 * When anything here changes, update LEGAL_UPDATED_AT and both docs.
 */

export const LEGAL_CONTACT = {
  name: 'Samuel Jesus',
  email: 'samueljgn08@gmail.com',
};

export const LEGAL_UPDATED_AT = '16 de dezembro de 2026';

export type LegalSection = { title: string; paragraphs: string[] };

export type LegalDocument = { id: 'privacidade' | 'termos'; title: string; intro: string; sections: LegalSection[] };

export const privacyPolicy: LegalDocument = {
  id: 'privacidade',
  title: 'Política de Privacidade',
  intro: `O GroupGames é um app gratuito de jogos para jogar com amigos. Ele não tem cadastro, senha, anúncios nem rastreamento. Esta política explica os poucos dados que o app usa, para quê e por quanto tempo, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).`,
  sections: [
    {
      title: 'Quem é o responsável',
      paragraphs: [
        `O responsável pelos dados (controlador) é ${LEGAL_CONTACT.name}, desenvolvedor do GroupGames. Para qualquer dúvida ou pedido sobre seus dados, escreva para ${LEGAL_CONTACT.email}.`,
      ],
    },
    {
      title: 'Dados que ficam só no seu celular',
      paragraphs: [
        'Nomes dos jogadores que você digita, playlists do Deezer usadas recentemente, a última sala online, a cor de destaque escolhida, as preferências de som e se você já viu a apresentação e as novidades.',
        'Esses dados nunca saem do aparelho. Você pode apagar tudo em Ajustes > Apagar dados deste aparelho, ou desinstalando o app.',
      ],
    },
    {
      title: 'Dados do modo online',
      paragraphs: [
        'Ao criar ou entrar numa sala online, o app usa o Firebase (Google) para guardar: o apelido que você digitou, um identificador anônimo gerado pelo Firebase (sem nome, e-mail ou telefone), o estado da partida e o horário em que você esteve na sala.',
        'Esses dados ficam visíveis para quem está na mesma sala e servem só para a partida funcionar entre os celulares.',
        'As salas são temporárias: cada sala e tudo o que está nela é apagado automaticamente cerca de 1 dia depois da última atividade (pode levar até mais 1 dia para a exclusão ser concluída).',
      ],
    },
    {
      title: 'Serviços de terceiros',
      paragraphs: [
        'Firebase, do Google: salas online e login anônimo. Recebe também o endereço IP e dados técnicos do aparelho, como qualquer serviço de internet.',
        'Deezer: os jogos de música buscam trechos de 30 segundos e playlists na API pública do Deezer, sem login. O Deezer recebe o endereço IP e a playlist ou o gênero pedidos.',
        'AniList e jsDelivr: no Monte o Personagem, as imagens dos personagens são baixadas desses servidores na hora em que aparecem. Eles recebem o endereço IP e qual imagem foi pedida.',
        'Wikimedia: no Monte seu Time, as fotos dos jogadores e técnicos são baixadas dos servidores da Wikimedia na hora em que aparecem. Eles recebem o endereço IP e qual foto foi pedida.',
        'Expo (EAS Update): entrega as atualizações do app. Recebe o endereço IP e dados técnicos do aparelho, como versão do app e do sistema.',
        'Esses serviços podem guardar os dados em servidores fora do Brasil, com as proteções previstas nos seus próprios termos e políticas.',
      ],
    },
    {
      title: 'Para que usamos e com qual base legal',
      paragraphs: [
        'Usamos os dados apenas para fazer os jogos funcionarem: montar a sala online, tocar os trechos de música e atualizar o app. A base legal é a execução do serviço que você pediu ao usar o app e o legítimo interesse em mantê-lo funcionando e seguro (LGPD, art. 7º, incisos V e IX).',
        'Não vendemos dados, não usamos para publicidade e não criamos perfis.',
      ],
    },
    {
      title: 'Seus direitos',
      paragraphs: [
        `Você pode pedir a confirmação, o acesso, a correção ou a exclusão dos seus dados, e tirar dúvidas, pelo e-mail ${LEGAL_CONTACT.email}. Como o modo online não pede nome real nem contato, para encontrar uma sala informe o código dela e o apelido usado.`,
        'Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
      ],
    },
    {
      title: 'Crianças e adolescentes',
      paragraphs: ['O app não pede dados pessoais de ninguém. Menores de 18 anos devem usar o modo online com o conhecimento de um responsável.'],
    },
    {
      title: 'Segurança e incidentes',
      paragraphs: [
        'Toda comunicação usa conexão criptografada (HTTPS). As regras do banco online não deixam listar as salas: só entra quem tem o código, e só quem está na sala pode alterá-la. Se acontecer um incidente que possa trazer risco a alguém, avisaremos as pessoas afetadas e a ANPD.',
      ],
    },
    {
      title: 'Mudanças nesta política',
      paragraphs: [`Se esta política mudar, a nova versão aparece no app e em "Ver novidades". Última atualização: ${LEGAL_UPDATED_AT}.`],
    },
  ],
};

export const termsOfUse: LegalDocument = {
  id: 'termos',
  title: 'Termos de Uso',
  intro: 'Ao usar o GroupGames você concorda com estes termos. Eles são curtos de propósito.',
  sections: [
    {
      title: 'O que é o app',
      paragraphs: [
        `O GroupGames é um app gratuito de jogos para festas e encontros com amigos, oferecido por ${LEGAL_CONTACT.name} (contato: ${LEGAL_CONTACT.email}). Não há compras, assinaturas nem anúncios.`,
      ],
    },
    {
      title: 'Uso com bom senso',
      paragraphs: [
        'Os jogos são para diversão. Desafios, perguntas e prendas são brincadeiras: ninguém é obrigado a fazer algo que não queira, que seja perigoso, ilegal ou que constranja alguém.',
        'Não use apelidos ofensivos ou que se passem por outra pessoa no modo online. Os apelidos ficam visíveis para quem está na sala.',
      ],
    },
    {
      title: 'Modo online',
      paragraphs: [
        'O modo online precisa de internet e funciona no melhor esforço: salas podem cair, e partidas e salas são apagadas automaticamente depois de cerca de 1 dia. Não tente interferir em salas de outras pessoas nem sobrecarregar o serviço.',
      ],
    },
    {
      title: 'Personagens',
      paragraphs: [
        'Os nomes e as imagens dos personagens do Monte o Personagem pertencem aos seus criadores e editoras. O app não é ligado a eles; as imagens vêm do AniList (animes) e da base pública superhero-api (super-heróis) e só servem para identificar cada personagem. As notas de cada atributo são opinião do app, feitas para a brincadeira.',
        'No Monte seu Time, os nomes de jogadores e técnicos aparecem só para identificar cada um. O app não é ligado a eles, a clubes, seleções, ligas ou jogos oficiais. As fotos vêm da Wikimedia Commons, publicadas pelos autores sob licenças livres (créditos em commons.wikimedia.org). Os overalls são opinião do app, criados para a brincadeira, e não vêm de nenhum jogo oficial.',
      ],
    },
    {
      title: 'Músicas',
      paragraphs: [
        'Os trechos de músicas vêm da API pública do Deezer e pertencem aos seus titulares. O app só toca prévias curtas e mostra de onde elas vêm; para ouvir a música inteira, use o Deezer.',
      ],
    },
    {
      title: 'Conteúdo e marca',
      paragraphs: [
        'Os jogos, textos, artes, sons e a marca GroupGames são do desenvolvedor, exceto as bibliotecas e fontes de código aberto listadas em Licenças, que seguem suas próprias licenças.',
      ],
    },
    {
      title: 'Sem garantias',
      paragraphs: [
        'O app é oferecido como está, de graça. Trabalhamos para que funcione bem, mas não garantimos que estará sempre disponível ou sem erros. Na medida permitida pela lei, o desenvolvedor não responde por danos causados pelo uso dos jogos ou por atitudes dos participantes.',
      ],
    },
    {
      title: 'Privacidade',
      paragraphs: ['O uso de dados está explicado na Política de Privacidade, disponível em Ajustes.'],
    },
    {
      title: 'Mudanças e lei aplicável',
      paragraphs: [
        `Estes termos podem mudar; a nova versão aparece no app. Valem as leis do Brasil, incluindo o Código de Defesa do Consumidor. Última atualização: ${LEGAL_UPDATED_AT}.`,
      ],
    },
  ],
};

export type LicenseEntry = { name: string; license: string; use: string };

/** Third-party pieces shipped in the app. Keep in sync with package.json dependencies. */
export const licenses: LicenseEntry[] = [
  { name: 'React e React Native', license: 'MIT', use: 'Base do app' },
  { name: 'Expo (Router, Updates, AV, Haptics, SQLite, Font e outros)', license: 'MIT', use: 'Telas, atualizações, som e vibração' },
  { name: 'Firebase JavaScript SDK', license: 'Apache 2.0', use: 'Modo online' },
  { name: 'React Native Reanimated, Worklets, Gesture Handler, Screens, Safe Area Context', license: 'MIT', use: 'Animações e navegação' },
  { name: 'Async Storage', license: 'MIT', use: 'Preferências no aparelho' },
  { name: 'Ionicons (via @expo/vector-icons)', license: 'MIT', use: 'Ícones' },
  { name: 'Space Grotesk', license: 'SIL Open Font License 1.1', use: 'Fonte dos títulos' },
  { name: 'Inter', license: 'SIL Open Font License 1.1', use: 'Fonte dos textos' },
  { name: 'AniList', license: 'Termos de uso do AniList', use: 'Imagens dos personagens de anime no Monte o Personagem' },
  { name: 'akabab/superhero-api (via jsDelivr)', license: 'MIT (código); imagens dos seus titulares', use: 'Imagens dos super-heróis no Monte o Personagem' },
  { name: 'Wikimedia Commons', license: 'CC BY-SA e outras licenças livres (créditos de cada foto no Commons)', use: 'Fotos dos jogadores e técnicos no Monte seu Time' },
  { name: 'Deezer API', license: 'Termos de uso da API do Deezer', use: 'Trechos de 30 s e playlists nos jogos de música' },
];

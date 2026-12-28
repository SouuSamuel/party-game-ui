/** Topics for "Jogo da Nota": everyone gives a 0 to 10 grade. */
export type RatingCategoryId = 'comida' | 'telas' | 'musica' | 'vida' | 'polemicas';

export const ratingCategories: Array<{ id: RatingCategoryId; name: string; description: string }> = [
  { id: 'comida', name: 'Comida', description: 'Pratos, combinações e manias à mesa.' },
  { id: 'telas', name: 'Filmes, séries e games', description: 'O que a gente assiste e joga.' },
  { id: 'musica', name: 'Música', description: 'Gêneros, hábitos e momentos musicais.' },
  { id: 'vida', name: 'Vida e rolê', description: 'Hábitos, programas e situações do dia a dia.' },
  { id: 'polemicas', name: 'Polêmicas leves', description: 'Assuntos que dividem o grupo (sem brigar).' }
];

const topics: Record<RatingCategoryId, string[]> = {
  comida: [
    'Pizza com abacaxi', 'Feijoada no verão', 'Café sem açúcar', 'Coxinha de padaria', 'Sushi com cream cheese', 'Brigadeiro de colher',
    'Pão de queijo requentado', 'Açaí com granola', 'Miojo depois da balada', 'Comida de avião', 'Arroz com ovo frito', 'Salada no churrasco',
    'Pastel de feira', 'Pipoca doce', 'Chocolate amargo', 'Uva-passa no arroz', 'Jiló', 'Lasanha de domingo', 'Cuscuz no café da manhã',
    'Hambúrguer artesanal de 50 reais', 'Comida fria no dia seguinte', 'Coentro', 'Panetone com frutas', 'Tapioca', 'Batata frita com maionese',
    "Batata frita no sorvete",
    "Pizza de ontem no café da manhã",
    "Dividir a última coxinha",
    "Pipoca meio doce, meio salgada",
    "Bolo gelado no papel alumínio",
    "Rodízio só de sobremesa"
  ],
  telas: [
    'Filmes de super-herói', 'Novela das nove', 'Reality show', 'Maratonar uma série inteira num dia', 'Filme de terror no cinema',
    'Filme dublado', 'Animes', 'Desenhos da infância hoje em dia', 'Comédia romântica', 'Documentário de crime', 'Jogos de celular',
    'Jogar videogame com amigos online', 'Ver spoiler antes de assistir', 'Final de série que todo mundo odiou', 'Filme com mais de três horas',
    'Remake de filme clássico', 'Série com temporada de 6 episódios', 'Assistir a mesma série pela quinta vez', 'Jogos de terror',
    'Filme nacional de comédia', 'Ver trailer até o fim', 'Cena pós-créditos', 'Jogos de futebol no videogame', 'Musical no cinema', 'Desenho com música chiclete',
    "Ver filme ruim só pra comentar",
    "Assistir ao último episódio juntos",
    "Rever a mesma série todo ano",
    "Maratona de vídeos de bichos",
    "Cinema com intervalo",
    "Dublar um vídeo da turma"
  ],
  musica: [
    'Sertanejo', 'Funk', 'Pagode de churrasco', 'Rock dos anos 80', 'K-pop', 'Música eletrônica', 'MPB', 'Forró de festa junina',
    'Música clássica para estudar', 'Trap', 'Gospel', 'Karaokê', 'Show em estádio', 'Música no último volume no carro', 'Playlist aleatória',
    'Cantor de barzinho', 'Música de academia', 'Áudio de música cantada no grupo', 'Axé', 'Música de abertura de novela', 'Show de banda cover',
    'Ouvir a mesma música 50 vezes seguidas', 'Pisadinha', 'Rap nacional', 'Música internacional sem entender a letra',
    "Karaokê sem saber a letra",
    "Playlist coletiva na viagem",
    "Solo de flauta na escola",
    "Parabéns com segunda voz",
    "Dançar sem música",
    "Aprender o instrumento favorito de alguém"
  ],
  vida: [
    'Acordar às 6 da manhã', 'Segunda-feira', 'Dormir de meia', 'Academia às 5 da manhã', 'Praia lotada no feriado', 'Acampar',
    'Festa surpresa', 'Viajar de ônibus por 12 horas', 'Chuva no fim de semana', 'Cochilo depois do almoço', 'Trabalhar de casa',
    'Mandar áudio', 'Ligação sem avisar', 'Fila de banco', 'Churrasco de família', 'Amigo secreto', 'Ir ao cinema sozinho',
    'Banho gelado', 'Calor de 40 graus', 'Frio de 10 graus', 'Arrumar a casa no sábado', 'Planejar viagem com planilha',
    'Chegar cedo nos compromissos', 'Pagar a conta dividida no centavo', 'Fazer aniversário',
    "Amigo que guarda lugar",
    "Excursão com chuva",
    "Chegar primeiro na festa",
    "Viajar sem roteiro",
    "Receber carta escrita à mão",
    "Jogar até o sol nascer"
  ],
  polemicas: [
    'Biscoito ou bolacha: chamar de biscoito', 'Colocar ketchup na pizza', 'Tomar banho à noite em vez de manhã', 'Bater palma quando o avião pousa',
    'Responder mensagem só com emoji', 'Deixar o celular no silencioso sempre', 'Usar meia com sandália', 'Ver filme legendado',
    'Contar spoiler de propósito', 'Torcer para dois times', 'Colocar açúcar no suco natural', 'Comer pizza com garfo e faca',
    'Dar match e não conversar', 'Sair do grupo da família', 'Chegar atrasado na moda', 'Escovar os dentes antes do café',
    'Andar descalço em casa', 'Ar-condicionado no 17', 'Fazer fila de madrugada para lançamento', 'Comer o recheio do biscoito primeiro',
    "Avisar que está chegando antes de sair",
    "Responder só com figurinha",
    "Votar no próprio desenho",
    "Dar spoiler de jogo antigo",
    "Fazer surpresa pra quem odeia surpresa",
    "Pedir um pedaço depois de recusar o lanche"
  ]
};

export type RatingTopic = { id: string; category: RatingCategoryId; text: string };

export const ratingTopics: RatingTopic[] = ratingCategories.flatMap((category) =>
  topics[category.id].map((text, index) => ({ id: `${category.id}-${index + 1}`, category: category.id, text }))
);

export function topicsForCategories(categories: readonly RatingCategoryId[]) {
  const selected = new Set(categories.length > 0 ? categories : ratingCategories.map((category) => category.id));
  return ratingTopics.filter((topic) => selected.has(topic.category));
}

import type { CharadesCategory, CharadesDifficulty, CharadesTerm } from './types';

export const CHARADES_CONTENT_VERSION = 3;

export const difficultyPoints: Record<CharadesDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

export const difficultyLabels: Record<CharadesDifficulty, string> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
};

export const charadesCategories: CharadesCategory[] = [
  { id: 'acoes', name: 'Ações do dia a dia', icon: 'hand-left-outline', description: 'Coisas que todo mundo já fez (ou já passou).' },
  { id: 'profissoes', name: 'Profissões', icon: 'briefcase-outline', description: 'Trabalhos fáceis de reconhecer pelos gestos.' },
  { id: 'animais', name: 'Animais', icon: 'paw-outline', description: 'Bichos conhecidos, selvagens e domésticos.' },
  { id: 'objetos', name: 'Objetos', icon: 'cube-outline', description: 'Coisas de casa, do bolso e do dia a dia.' },
  { id: 'lugares', name: 'Lugares e eventos', icon: 'location-outline', description: 'Onde a gente vai e o que acontece lá.' },
  { id: 'comidas', name: 'Comidas e bebidas', icon: 'restaurant-outline', description: 'Pratos, doces, lanches e bebidas.' },
  { id: 'esportes', name: 'Esportes e brincadeiras', icon: 'trophy-outline', description: 'Modalidades esportivas e brincadeiras de infância.' },
  { id: 'filmes', name: 'Filmes', icon: 'film-outline', description: 'Títulos populares do cinema.' },
  { id: 'series', name: 'Séries, novelas e TV', icon: 'tv-outline', description: 'Séries, novelas, desenhos e programas de TV.' },
  { id: 'personagens', name: 'Personagens', icon: 'sparkles-outline', description: 'Heróis, vilões, desenhos e contos de fada.' },
  { id: 'famosos', name: 'Famosos', icon: 'star-outline', description: 'Artistas, apresentadores e personalidades.' },
  { id: 'musica', name: 'Música', icon: 'musical-notes-outline', description: 'Instrumentos, músicas e bandas.' },
  { id: 'futebol', name: 'Futebol', icon: 'football-outline', description: 'Lances, craques e times.' },
  { id: 'expressoes', name: 'Expressões populares', icon: 'chatbubble-ellipses-outline', description: 'Ditados e expressões para encenar.' },
];

// Cada termo tem dificuldade definida à mão:
// Fácil = um gesto óbvio; Médio = precisa de 2 ou 3 gestos; Difícil = título longo, abstrato ou expressão.
const termsByCategory: Record<string, Record<CharadesDifficulty, string[]>> = {
  "acoes": {
    easy: ["escovar os dentes", "tomar banho", "dormir", "dirigir", "nadar", "dançar", "chorar", "rir", "beber água", "ler um livro", "escrever uma carta", "cozinhar", "varrer o chão", "lavar louça", "pentear o cabelo", "tirar uma foto", "falar ao telefone", "abrir a porta", "pular corda", "andar de bicicleta", "bocejar", "espirrar", "abraçar", "bater palmas", "acenar tchau", "cantar no chuveiro", "assobiar", "chutar uma bola", "comer sopa", "subir escada", "calçar uma bota", "carregar uma mala", "tocar a campainha", "tocar violino", "abrir um pote", "tirar o sapato", "fritar um ovo", "pular uma poça", "subir numa árvore", "descascar uma banana", "limpar o vidro", "limpar os óculos", "pintar as unhas", "tomar uma injeção", "passar batom"],
    medium: ["trocar fralda", "tirar selfie", "pescar", "passar roupa", "fazer a barba", "se maquiar", "amarrar o sapato", "trocar pneu", "pintar a parede", "regar as plantas", "jogar videogame", "mexer no celular", "digitar no computador", "estender roupa no varal", "passear com o cachorro", "pedir carona", "fazer flexão", "meditar", "surfar", "tocar violão", "encher balão", "abrir um presente", "assoprar as velas", "montar uma barraca", "mergulhar", "dar banho no cachorro", "fazer tatuagem", "levar o lixo para fora", "ordenhar uma vaca", "lavar o carro", "dobrar um guarda-chuva", "apontar o lápis", "estourar uma bexiga", "torcer uma toalha", "mexer uma panela pesada", "desenrolar o fone", "vestir uma calça apertada", "embrulhar presente", "fazer trança", "apertar um parafuso", "fazer um avião de papel", "trocar uma lâmpada", "passar fio dental", "soprar bolhas de sabão", "dobrar uma camiseta", "testar um perfume", "medir a febre", "passar protetor solar", "bater um bolo", "cortar uma cebola", "usar um binóculo", "trancar a porta", "pentear a franja", "afiar uma faca", "lustrar sapato", "sacar dinheiro", "limpar o ouvido", "carimbar um papel"],
    hard: ["perder o ônibus", "ter um pesadelo", "esquecer a senha", "pisar em um Lego", "ficar preso no elevador", "tomar choque", "levar uma picada de abelha", "procurar o controle remoto", "acordar atrasado", "cair da cadeira", "queimar a língua", "ficar sem bateria", "levar um fora", "ganhar na loteria", "perder a chave de casa", "desentupir a pia", "montar um móvel", "sair de fininho", "dormir no cinema", "ficar com soluço", "esperar na fila do banco", "fazer check-in no aeroporto", "tirar uma farpa", "contar moedas", "passar um cartão", "pedir a conta", "procurar sinal", "colocar uma lente", "encher um pneu", "dobrar um lençol de elástico", "apanhar um mosquito", "dar nó na gravata"],
  },
  "profissoes": {
    easy: ["médico", "bombeiro", "policial", "cozinheiro", "professor", "dentista", "cabeleireiro", "pintor", "motorista de ônibus", "garçom", "carteiro", "piloto de avião", "cantor de ópera", "palhaço", "pedreiro", "fotógrafo", "enfermeiro", "mágico", "salva-vidas", "pirata", "bailarino"],
    medium: ["motoboy", "DJ", "padeiro", "mecânico", "jardineiro", "veterinário", "açougueiro", "bailarina", "maestro", "faxineiro", "eletricista", "encanador", "gari", "pescador", "frentista", "segurança de balada", "porteiro", "astronauta", "árbitro", "marinheiro", "caixa de supermercado", "personal trainer", "tatuador", "manicure", "soldado", "chaveiro", "confeiteiro", "coveiro", "pintor de parede", "borracheiro", "costureiro", "instrutor de autoescola", "escultor", "barbeiro", "entregador de pizza", "maquiador", "massagista", "operador de caixa", "malabarista", "sapateiro"],
    hard: ["influencer", "advogado", "juiz", "arqueólogo", "cientista", "psicólogo", "contador", "programador", "corretor de imóveis", "detetive", "guia turístico", "dublê", "ventríloquo", "apicultor", "sommelier", "controlador de tráfego aéreo", "leiloeiro", "meteorologista", "dublador", "ilusionista", "marceneiro", "locutor", "regente de coral", "radialista", "astrônomo", "relojoeiro"],
  },
  "animais": {
    easy: ["cachorro", "gato", "leão", "macaco", "elefante", "cobra", "galinha", "pato", "vaca", "porco", "cavalo", "coelho", "peixe", "passarinho", "sapo", "tubarão", "borboleta", "girafa", "urso", "canguru", "rinoceronte", "coala", "ganso"],
    medium: ["pinguim", "polvo", "preguiça", "tartaruga", "jacaré", "gorila", "coruja", "papagaio", "golfinho", "baleia", "caranguejo", "aranha", "abelha", "mosquito", "morcego", "camelo", "zebra", "foca", "lagarta", "galo", "ovelha", "bode", "minhoca", "avestruz", "pavão", "esquilo", "gaivota", "siri", "caracol", "mico-leão-dourado", "lula", "lesma", "arraia", "peixe-balão", "javali", "grilo", "urubu"],
    hard: ["camaleão", "ornitorrinco", "tamanduá", "flamingo", "pica-pau", "louva-a-deus", "água-viva", "cavalo-marinho", "tatu", "capivara", "beija-flor", "vagalume", "lhama", "castor", "lontra", "hiena", "gambá", "lagosta", "estrela-do-mar", "quati", "garça", "peixe-espada", "suricato", "lagartixa", "maritaca"],
  },
  "objetos": {
    easy: ["celular", "guarda-chuva", "tesoura", "óculos", "relógio", "escova de dente", "chave", "cadeira", "cama", "televisão", "garrafa", "copo", "faca", "martelo", "bola", "mochila", "chapéu", "sapato", "lápis", "vassoura", "rede de descanso", "patinete", "varal", "lupa", "bambolê", "rodo"],
    medium: ["secador de cabelo", "liquidificador", "controle remoto", "microfone", "ventilador", "geladeira", "micro-ondas", "ferro de passar", "aspirador de pó", "binóculo", "lanterna", "câmera fotográfica", "travesseiro", "cadeado", "mangueira", "escada", "patins", "carrinho de bebê", "bumerangue", "ioiô", "pipa", "fone de ouvido", "guarda-roupa", "despertador", "balança", "espremedor de alho", "fita métrica", "cafeteira", "batedeira", "carimbo", "grampeador", "garrafa térmica", "sanduicheira", "saca-rolhas", "abridor de latas", "cofrinho", "chave de roda", "estilingue", "almofada de pescoço", "espelho de bolso", "grampo de cabelo", "peneira", "buzina", "pé de pato", "mola", "boia de braço", "lancheira", "prancha de surfe", "antena"],
    hard: ["GPS", "ventilador de teto", "catraca", "máquina de lavar", "impressora", "caixa eletrônico", "extintor de incêndio", "airbag", "paraquedas", "bússola", "ampulheta", "estetoscópio", "telescópio", "cubo mágico", "pau de selfie", "ratoeira", "semáforo", "crachá", "prendedor de roupa", "filtro de barro", "cata-vento"],
  },
  "lugares": {
    easy: ["praia", "escola", "hospital", "cinema", "piscina", "academia", "restaurante", "banheiro", "cozinha", "supermercado", "parquinho", "zoológico", "aeroporto", "festa de aniversário", "estádio de futebol", "padaria", "shopping", "biblioteca", "farmácia", "igreja", "roda-gigante"],
    medium: ["parque de diversões", "montanha-russa", "circo", "balada", "salão de beleza", "posto de gasolina", "rodoviária", "feira", "fazenda", "camping", "aquário", "ônibus lotado", "metrô", "elevador", "karaokê", "sauna", "pista de patinação", "lava-jato", "praça de alimentação", "autoescola", "festa junina", "casamento", "fila do banco", "feira livre", "festa do pijama", "tobogã", "lavanderia", "aula de balé", "sala de aula", "parque aquático", "sala de espera", "torcida organizada", "sala de cinema", "loja de colchões", "piscina de bolinhas", "show de talentos"],
    hard: ["cartório", "show de rock", "museu", "sala de cirurgia", "casa mal-assombrada", "deserto", "Polo Norte", "Torre Eiffel", "Cristo Redentor", "estação espacial", "submarino", "labirinto", "tribunal", "sala de espera do médico", "escape room", "velório", "Carnaval", "rodízio de pizza", "prova de direção", "estúdio de tatuagem", "festival de música", "formatura", "excursão escolar"],
  },
  "comidas": {
    easy: ["pizza", "hambúrguer", "pipoca", "sorvete", "banana", "melancia", "cachorro-quente", "macarrão", "ovo frito", "pão", "bolo de aniversário", "chocolate", "café", "suco de laranja", "picolé", "algodão-doce", "batata frita", "milho", "maçã", "refrigerante", "pirulito", "milho cozido", "chiclete", "pastel de feira"],
    medium: ["coxinha", "pastel", "brigadeiro", "churrasco", "sushi", "lasanha", "tapioca", "pão de queijo", "açaí", "espetinho", "miojo", "feijoada", "salada", "sopa de legumes", "panqueca", "omelete", "abacaxi", "limão", "coco", "caldo de cana", "pamonha", "cuscuz", "cocada", "pé de moleque", "churros", "taco mexicano", "pão na chapa", "sopa de letrinhas", "suco de caixinha", "limonada", "pipoca doce", "salgadinho", "água de coco", "gelatina", "crepe", "pimenta", "bolo de cenoura", "café quente", "pão de alho"],
    hard: ["acarajé", "moqueca", "strogonoff", "risoto", "fondue", "quentão", "vinho", "caipirinha", "chimarrão", "sanduíche natural", "bolo de rolo", "petit gâteau", "galinhada", "baião de dois", "vatapá", "temaki", "paçoca", "batata palha", "canjica", "rapadura"],
  },
  "esportes": {
    easy: ["futebol", "vôlei", "basquete", "natação", "boxe", "tênis", "corrida", "ciclismo", "surfe", "skate", "judô", "karatê", "pingue-pongue", "boliche", "balé"],
    medium: ["ginástica olímpica", "handebol", "golfe", "esgrima", "hipismo", "remo", "canoagem", "salto em altura", "levantamento de peso", "escalada", "patinação no gelo", "esqui", "snowboard", "beisebol", "rugby", "futebol americano", "jiu-jítsu", "capoeira", "sinuca", "queimada", "pega-pega", "esconde-esconde", "amarelinha", "cabo de guerra", "arremesso de peso"],
    hard: ["polo aquático", "nado sincronizado", "salto com vara", "curling", "triatlo", "maratona", "rapel", "paraquedismo", "kitesurf", "MMA", "hóquei no gelo", "badminton", "críquete", "tiro com arco", "xadrez", "Fórmula 1", "corrida de saco", "dança das cadeiras"],
  },
  "filmes": {
    easy: ["Titanic", "Toy Story", "Frozen", "O Rei Leão", "Shrek", "Procurando Nemo", "Homem-Aranha", "Batman", "Harry Potter", "Star Wars", "Carros", "Os Incríveis", "Minions", "Barbie", "Mulan", "Rocky", "Karatê Kid", "E.T.", "Jurassic Park", "Vingadores"],
    medium: ["Avatar", "Matrix", "Velozes e Furiosos", "Missão Impossível", "Piratas do Caribe", "Divertida Mente", "Up: Altas Aventuras", "Moana", "Coringa", "Pantera Negra", "De Volta para o Futuro", "Esqueceram de Mim", "Tropa de Elite", "Cidade de Deus", "Minha Mãe é uma Peça", "O Auto da Compadecida", "Se Beber, Não Case!", "Gente Grande", "Kung Fu Panda", "Madagascar", "A Era do Gelo", "Click"],
    hard: ["O Poderoso Chefão", "Forrest Gump", "O Senhor dos Anéis", "Interestelar", "A Origem", "O Lobo de Wall Street", "Clube da Luta", "Pulp Fiction", "O Exorcista", "Psicose", "Central do Brasil", "O Diabo Veste Prada", "A Lagoa Azul", "Ghost: Do Outro Lado da Vida", "Uma Linda Mulher", "Oppenheimer", "Duna", "O Show de Truman"],
  },
  "series": {
    easy: ["Chaves", "Friends", "Stranger Things", "Os Simpsons", "Big Brother Brasil", "Round 6", "Chapolin", "Sítio do Picapau Amarelo", "Castelo Rá-Tim-Bum", "A Grande Família", "Malhação", "Dragon Ball", "Todo Mundo Odeia o Chris", "Peppa Pig"],
    medium: ["La Casa de Papel", "Wandinha", "The Office", "Breaking Bad", "Game of Thrones", "The Walking Dead", "Avenida Brasil", "Carrossel", "Rebelde", "Domingão", "Fantástico", "Jornal Nacional", "Escolinha do Professor Raimundo", "Sai de Baixo", "Pantanal", "Lost", "Grey’s Anatomy", "Os Normais", "A Praça é Nossa"],
    hard: ["Black Mirror", "Dark", "The Crown", "The Last of Us", "Sherlock", "Prison Break", "The Big Bang Theory", "Narcos", "O Clone", "Senhora do Destino", "Mulheres Apaixonadas", "Dr. House", "Brooklyn Nine-Nine", "Sintonia", "Cidade Invisível", "Bridgerton"],
  },
  "personagens": {
    easy: ["Mickey Mouse", "Bob Esponja", "Pikachu", "Mario", "Sonic", "Superman", "Mulher-Maravilha", "Hulk", "Homem de Ferro", "Capitão América", "Thor", "Elsa", "Branca de Neve", "Cinderela", "Pinóquio", "Papai Noel", "Saci", "Chapeuzinho Vermelho", "Mônica", "Pato Donald", "Scooby-Doo", "Tarzan", "Pernalonga"],
    medium: ["Darth Vader", "Yoda", "Wolverine", "Hermione", "Rapunzel", "Aladdin", "Peter Pan", "Capitão Gancho", "Gato de Botas", "Buzz Lightyear", "Woody", "Jack Sparrow", "Patrick Estrela", "Lula Molusco", "Goku", "Naruto", "Hello Kitty", "Dora Aventureira", "Cuca", "Emília", "Chucky", "Seu Madruga", "Chiquinha", "Kiko", "Cebolinha"],
    hard: ["Gollum", "Arlequina", "Deadpool", "Edward Mãos de Tesoura", "Freddy Krueger", "Sherlock Holmes", "Indiana Jones", "Groot", "Lara Croft", "Pac-Man", "Gasparzinho", "Zé Colmeia", "Zorro", "Dom Quixote", "Medusa", "Hércules", "Robin Hood", "Jason"],
  },
  "famosos": {
    easy: ["Anitta", "Xuxa", "Silvio Santos", "Michael Jackson", "Elvis Presley", "Charlie Chaplin", "Ayrton Senna", "Usain Bolt", "Ivete Sangalo", "Faustão", "Ana Maria Braga", "Mr. Bean", "Taylor Swift", "Beyoncé", "Gretchen"],
    medium: ["Freddie Mercury", "Madonna", "Lady Gaga", "Bruno Mars", "Shakira", "Roberto Carlos", "Whindersson Nunes", "Tatá Werneck", "Fábio Porchat", "Luciano Huck", "William Bonner", "Bob Marley", "Mike Tyson", "Muhammad Ali", "Rebeca Andrade", "Gusttavo Lima", "Ludmilla", "Leonardo DiCaprio", "Will Smith", "The Rock", "Marilyn Monroe", "Steve Jobs", "Albert Einstein"],
    hard: ["Frida Kahlo", "Pablo Picasso", "Leonardo da Vinci", "Napoleão", "Cleópatra", "Santos Dumont", "Tiradentes", "Dom Pedro I", "Marie Curie", "Elon Musk", "Oprah Winfrey", "Fernanda Montenegro", "Tony Ramos", "Caetano Veloso", "Gilberto Gil", "Tim Maia", "Rita Lee", "Casimiro", "Gisele Bündchen", "Anderson Silva"],
  },
  "musica": {
    easy: ["violão", "guitarra", "bateria", "piano", "flauta", "pandeiro", "Parabéns pra Você", "Atirei o Pau no Gato", "Macarena", "Ilariê", "Evidências", "Baby Shark"],
    medium: ["saxofone", "trompete", "violino", "sanfona", "cavaquinho", "berimbau", "gaita", "harpa", "triângulo", "Garota de Ipanema", "Aquarela", "Thriller", "Ai Se Eu Te Pego", "Despacito", "Asa Branca", "Trem das Onze", "YMCA", "Beatles", "Queen", "Mamonas Assassinas", "Gangnam Style"],
    hard: ["Bohemian Rhapsody", "Billie Jean", "Imagine", "Hotel California", "Smells Like Teen Spirit", "Tempo Perdido", "País Tropical", "Pais e Filhos", "Cheia de Manias", "Legião Urbana", "Charlie Brown Jr.", "Titãs", "Coldplay", "Rolling Stones", "Linkin Park", "violoncelo", "tuba", "xilofone", "Racionais MCs"],
  },
  "futebol": {
    easy: ["gol", "pênalti", "goleiro", "cartão vermelho", "cartão amarelo", "escanteio", "torcida", "Copa do Mundo", "Pelé", "Neymar", "Cristiano Ronaldo", "Lionel Messi", "Flamengo", "Corinthians", "Palmeiras", "Vasco", "São Paulo", "Ronaldinho Gaúcho", "Ronaldo Fenômeno", "apito final"],
    medium: ["gol de bicicleta", "impedimento", "falta", "cabeçada", "drible", "pedalada", "gol contra", "VAR", "Libertadores", "Champions League", "Santos", "Grêmio", "Internacional", "Cruzeiro", "Atlético Mineiro", "Botafogo", "Fluminense", "Bahia", "Vini Jr.", "Marta", "Romário", "Kaká", "Mbappé", "Zico", "Real Madrid", "Barcelona"],
    hard: ["Garrincha", "Zidane", "Maradona", "Haaland", "Rivaldo", "Cafu", "7 a 1", "gol olímpico", "tiro de meta", "disputa de pênaltis", "carrinho", "catimba", "Boca Juniors", "Manchester United", "Liverpool", "PSG", "Bayern de Munique", "Sport", "Fortaleza", "Ceará"],
  },
  "expressoes": {
    easy: ["pagar mico", "chutar o balde", "ficar de olho", "quebrar o gelo", "dar um bolo", "lavar as mãos", "pisar na bola", "ficar de mãos atadas", "ter um parafuso a menos", "torcer o nariz", "morrer de rir", "cair do cavalo", "dar uma mãozinha", "segurar vela", "dor de cotovelo"],
    medium: ["engolir sapo", "enfiar o pé na jaca", "pôr a mão no fogo", "tirar o cavalinho da chuva", "dar com a língua nos dentes", "pulga atrás da orelha", "chorar pitangas", "fazer vista grossa", "falar pelos cotovelos", "pagar o pato", "ter sangue de barata", "encher linguiça", "procurar pelo em ovo", "rodar a baiana", "dar uma de João-sem-braço", "acordar com o pé esquerdo", "comer com os olhos", "pôr as cartas na mesa"],
    hard: ["matar dois coelhos com uma cajadada só", "quem não tem cão caça com gato", "de grão em grão a galinha enche o papo", "água mole em pedra dura tanto bate até que fura", "cavalo dado não se olham os dentes", "em boca fechada não entra mosquito", "casa de ferreiro, espeto de pau", "mais vale um pássaro na mão do que dois voando", "a vaca foi pro brejo", "chutar cachorro morto", "pôr a carroça na frente dos bois", "tirar leite de pedra", "nadar e morrer na praia", "ensinar o padre a rezar missa", "cada macaco no seu galho", "pisar em ovos", "meter os pés pelas mãos", "ficar em cima do muro", "puxar o saco", "ter o rei na barriga", "dar com a cara na porta", "ficar de boca aberta", "matar dois coelhos com uma cajadada", "andar nas nuvens", "colocar a mão no fogo", "tirar o cavalo da chuva", "quebrar um galho", "chorar pelo leite derramado", "ficar com a pulga atrás da orelha", "dar a volta por cima"],
  },
};

export function normalizeTerm(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function makeTerm(categoryId: string, rawTerm: string, difficulty: CharadesDifficulty): CharadesTerm {
  const term = rawTerm.trim();
  return {
    id: `${categoryId}-${normalizeTerm(term).replace(/\s+/g, '-')}`,
    term,
    normalized: normalizeTerm(term),
    categoryId,
    difficulty,
    points: difficultyPoints[difficulty],
    active: true,
    contentVersion: CHARADES_CONTENT_VERSION,
  };
}

export const charadesDuplicateTerms: string[] = [];

export function buildCharadesTerms() {
  const terms: CharadesTerm[] = [];
  const seen = new Set<string>();

  for (const category of charadesCategories) {
    const byDifficulty = termsByCategory[category.id];
    if (!byDifficulty) continue;
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (const candidate of byDifficulty[difficulty]) {
        const normalized = normalizeTerm(candidate);
        if (!normalized) continue;
        if (seen.has(normalized)) {
          charadesDuplicateTerms.push(`${category.id}: ${candidate}`);
          continue;
        }
        seen.add(normalized);
        terms.push(makeTerm(category.id, candidate, difficulty));
      }
    }
  }

  return terms;
}

export const charadesTerms = buildCharadesTerms();

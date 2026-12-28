import type { ChallengeCategoryId } from '../quiz/categories';

/** "Ranking Impossível" sets. Items are listed in the correct order; `detail` is shown on the reveal. */
export type RankingSet = {
  id: string;
  category: ChallengeCategoryId;
  criterion: string;
  items: Array<{ label: string; detail: string }>;
};

type Raw = [ChallengeCategoryId, string, Array<[string, string]>];

const raw: Raw[] = [
  ['ciencia-natureza', 'Do mais perto ao mais longe do Sol', [['Mercúrio', '1º planeta'], ['Vênus', '2º'], ['Terra', '3º'], ['Marte', '4º'], ['Júpiter', '5º']]],
  ['ciencia-natureza', 'Do maior ao menor planeta', [['Júpiter', 'o maior'], ['Saturno', '2º maior'], ['Urano', '3º'], ['Netuno', '4º'], ['Terra', '5º']]],
  ['filmes', 'Do lançamento mais antigo ao mais novo', [['O Rei Leão', '1994'], ['Titanic', '1997'], ['Matrix', '1999'], ['Shrek', '2001'], ['Avatar', '2009']]],
  ['esportes', 'Copas que o Brasil venceu, da mais antiga à mais recente (país-sede)', [['Suécia', '1958'], ['Chile', '1962'], ['México', '1970'], ['Estados Unidos', '1994'], ['Coreia do Sul e Japão', '2002']]],
  ['ciencia-natureza', 'Do animal mais pesado ao mais leve', [['Baleia-azul', 'até ~150 t'], ['Elefante-africano', '~6 t'], ['Girafa', '~1 t'], ['Leão', '~190 kg'], ['Gato', '~4 kg']]],
  ['historia-geo', 'Do maior ao menor país em área', [['Rússia', '~17,1 mi km²'], ['Canadá', '~10 mi km²'], ['Brasil', '~8,5 mi km²'], ['Austrália', '~7,7 mi km²'], ['Índia', '~3,3 mi km²']]],
  ['historia-geo', 'Do maior ao menor estado brasileiro em área', [['Amazonas', '~1,56 mi km²'], ['Pará', '~1,25 mi km²'], ['Mato Grosso', '~0,90 mi km²'], ['Minas Gerais', '~0,59 mi km²'], ['Bahia', '~0,56 mi km²']]],
  ['historia-geo', 'Do país mais populoso ao menos populoso', [['Índia', '~1,4 bilhão'], ['China', '~1,4 bilhão'], ['Estados Unidos', '~340 milhões'], ['Brasil', '~212 milhões'], ['Japão', '~124 milhões']]],
  ['historia-geo', 'Do acontecimento mais antigo ao mais recente', [['Chegada dos portugueses ao Brasil', '1500'], ['Independência do Brasil', '1822'], ['Lei Áurea', '1888'], ['Proclamação da República', '1889'], ['Inauguração de Brasília', '1960']]],
  ['gerais', 'Da invenção mais antiga à mais recente', [['Prensa de Gutenberg', '~1440'], ['Telefone', '1876'], ['Voo do 14-Bis', '1906'], ['Televisão', 'anos 1920'], ['Celular', '1973']]],
  ['historia-geo', 'Da montanha mais alta à mais baixa', [['Everest', '~8.849 m'], ['K2', '~8.611 m'], ['Aconcágua', '~6.961 m'], ['Kilimanjaro', '~5.895 m'], ['Pico da Neblina', '~2.995 m']]],
  ['animes-games', 'Do console mais antigo ao mais novo', [['Atari 2600', '1977'], ['Nintendinho (NES)', '1983'], ['PlayStation', '1994'], ['Xbox', '2001'], ['Nintendo Switch', '2017']]],
  ['ciencia-natureza', 'Do mais rápido ao mais lento', [['Falcão-peregrino (mergulho)', '300+ km/h'], ['Guepardo', '~110 km/h'], ['Ser humano (recorde)', '~44 km/h'], ['Tartaruga-terrestre', '<1 km/h'], ['Caracol', '~0,05 km/h']]],
  ['raciocinio', 'Do menor ao maior número', [['1/2', '0,5'], ['0,6', '0,6'], ['2/3', '≈0,67'], ['0,7', '0,7'], ['3/4', '0,75']]],
  ['gerais', 'Da maior à menor unidade de tempo', [['Século', '100 anos'], ['Década', '10 anos'], ['Ano', '12 meses'], ['Mês', '~30 dias'], ['Semana', '7 dias']]],
  ['raciocinio', 'Da maior à menor unidade de medida', [['Quilômetro', '1.000 m'], ['Metro', '1 m'], ['Centímetro', '0,01 m'], ['Milímetro', '0,001 m'], ['Micrômetro', '0,000001 m']]],
  ['filmes', 'Livros de Harry Potter, do primeiro ao quinto', [['A Pedra Filosofal', '1º'], ['A Câmara Secreta', '2º'], ['O Prisioneiro de Azkaban', '3º'], ['O Cálice de Fogo', '4º'], ['A Ordem da Fênix', '5º']]],
  ['filmes', 'Filmes de Star Wars, do lançamento mais antigo ao mais novo', [['Uma Nova Esperança', '1977'], ['O Império Contra-Ataca', '1980'], ['O Retorno de Jedi', '1983'], ['A Ameaça Fantasma', '1999'], ['O Despertar da Força', '2015']]],
  ['historia-geo', 'Capitais do norte para o sul', [['Boa Vista', 'acima da linha do Equador'], ['Manaus', '~3° S'], ['Brasília', '~16° S'], ['São Paulo', '~23° S'], ['Porto Alegre', '~30° S']]],
  ['historia-geo', 'Do maior ao menor oceano', [['Pacífico', 'o maior'], ['Atlântico', '2º'], ['Índico', '3º'], ['Antártico', '4º'], ['Ártico', 'o menor']]],
  ['historia-geo', 'Do maior ao menor continente em área', [['Ásia', '~44 mi km²'], ['África', '~30 mi km²'], ['América do Norte', '~24 mi km²'], ['América do Sul', '~18 mi km²'], ['Antártida', '~14 mi km²']]],
  ['musica', 'Notas da escala, da primeira à quinta', [['Dó', '1ª'], ['Ré', '2ª'], ['Mi', '3ª'], ['Fá', '4ª'], ['Sol', '5ª']]],
  ['raciocinio', 'Do menor ao maior', [['Mil', '10³'], ['Milhão', '10⁶'], ['Bilhão', '10⁹'], ['Trilhão', '10¹²'], ['Quatrilhão', '10¹⁵']]],
  ['esportes', 'Sedes de Copa do Mundo, da mais antiga à mais recente', [['Coreia do Sul e Japão', '2002'], ['Alemanha', '2006'], ['África do Sul', '2010'], ['Brasil', '2014'], ['Rússia', '2018']]],
  ['filmes', 'Filmes da Marvel, do lançamento mais antigo ao mais novo', [['Homem de Ferro', '2008'], ['Thor', '2011'], ['Os Vingadores', '2012'], ['Guardiões da Galáxia', '2014'], ['Pantera Negra', '2018']]],
  ['ciencia-natureza', 'Do mais quente ao mais frio', [['Superfície do Sol', '~5.500 °C'], ['Lava de vulcão', '~1.000 °C'], ['Água fervendo', '100 °C'], ['Corpo humano', '~36,5 °C'], ['Gelo derretendo', '0 °C']]],
  ['esportes', 'Do esporte com menos ao com mais jogadores por time em jogo', [['Tênis (simples)', '1'], ['Vôlei de praia', '2'], ['Basquete', '5'], ['Vôlei', '6'], ['Futebol', '11']]],
  ['gerais', 'Do mais leve ao mais pesado', [['Pena', 'gramas'], ['Celular', '~200 g'], ['Melancia', '~5 kg'], ['Geladeira', '~70 kg'], ['Carro popular', '~1 t']]],
  ['ciencia-natureza', 'Do mais curto ao mais longo tempo de vida (média)', [['Mosca doméstica', '~1 mês'], ['Hamster', '~2 anos'], ['Cachorro', '~12 anos'], ['Ser humano', '~75 anos'], ['Tartaruga-gigante', '100+ anos']]],
  ["cultura-pop","Da tecnologia mais antiga à mais recente",[["YouTube","2005"],["WhatsApp","2009"],["Instagram","2010"],["Twitch","2011"],["Discord","2015"]]],
  ["musica","Do menor ao maior grupo musical",[["Dueto","2"],["Trio","3"],["Quarteto","4"],["Quinteto","5"],["Sexteto","6"]]],
  ["animes-games","Do console mais antigo ao mais recente (estreia mundial)",[["Game Boy","1989"],["PlayStation","1994"],["Xbox","2001"],["Wii","2006"],["Switch","2017"]]],
  ["raciocinio","Do menor ao maior valor",[["1/8","0,125"],["20%","0,2"],["1/4","0,25"],["0,4","0,4"],["Metade","0,5"]]]
];

export const rankingSets: RankingSet[] = raw.map(([category, criterion, items], index) => ({
  id: `ranking-${index + 1}`,
  category,
  criterion,
  items: items.map(([label, detail]) => ({ label, detail }))
}));

const preferences: string[][] = [
  ["Qual lanche você escolheria primeiro?","Pastel","Pizza","Coxinha","Hambúrguer","Tapioca"],
  ["Qual rolê merece o sábado?","Praia","Cinema","Trilha","Karaokê","Churrasco"],
  ["Qual superpoder você escolheria?","Voar","Teletransporte","Invisibilidade","Parar o tempo","Falar com animais"],
  ["O que faz mais falta na viagem?","Fone","Travesseiro","Internet","Lanche","Câmera"],
  ["O que mais atrapalha uma festa?","Fila","Calor","Som baixo","Chuva","Falta de comida"],
  ["Qual seria o melhor prêmio?","Viagem","Ingressos","Celular","Bicicleta","Um ano de pizza"],
  ["Qual a melhor parte da escola?","Recreio","Excursão","Educação física","Feira cultural","Último sinal"],
  ["Qual sobremesa vence?","Pudim","Açaí","Sorvete","Brownie","Brigadeiro"],
  ["Qual bicho seria o melhor mascote?","Capivara","Gato","Pato","Cachorro","Coelho"],
  ["Onde você passaria as férias?","Sítio","Praia","Cidade grande","Montanha","Parque aquático"],
  ["Qual habilidade você queria dominar?","Dança","Culinária","Desenho","Canto","Mágica"],
  ["Qual gênero ganha a noite?","Comédia","Terror","Aventura","Romance","Suspense"],
  ["O que dá mais vergonha?","Errar o nome","Tropeçar no palco","Acenar para estranho","Mandar áudio errado","Cantar fora do tom"],
  ["Qual competição a turma faria hoje?","Mímica","Dança","Quiz","Videogame","Caça ao tesouro"],
  ["Qual café da manhã você prefere?","Pão de queijo","Frutas","Ovos","Cereal","Bolo"],
  ["Qual invenção você compraria?","Meia que se acha","Mochila sem peso","Cama que arruma sozinha","Fone com bateria infinita","Caneta que corrige"]
];
export const groupSets: RankingSet[] = preferences.map(([criterion, ...labels], i) => ({
  id: "preferences-" + i, category: "gerais", criterion, items: labels.map(label => ({ label, detail: "" }))
}));

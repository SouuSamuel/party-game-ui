/**
 * Characters for "Monte o Personagem". Each one has a rating from 1 to 10 in the five attributes.
 * Ratings are the app's own opinion, made to start discussions. Only names: no official images.
 */
export type BuildUniverse = 'animes' | 'herois';
export type BuildStatId = 'forca' | 'habilidade' | 'qi' | 'velocidade' | 'durabilidade';

export type BuildStat = { id: BuildStatId; name: string; icon: 'barbell-outline' | 'sparkles-outline' | 'bulb-outline' | 'speedometer-outline' | 'shield-outline' };

export const buildStats: readonly BuildStat[] = [
  { id: 'forca', name: 'Força', icon: 'barbell-outline' },
  { id: 'habilidade', name: 'Habilidade', icon: 'sparkles-outline' },
  { id: 'qi', name: 'QI', icon: 'bulb-outline' },
  { id: 'velocidade', name: 'Velocidade', icon: 'speedometer-outline' },
  { id: 'durabilidade', name: 'Durabilidade', icon: 'shield-outline' }
];

export const buildUniverses: readonly { id: BuildUniverse; name: string; description: string }[] = [
  { id: 'animes', name: 'Animes', description: 'Dragon Ball, Naruto, One Piece, Jujutsu, Demon Slayer e muito mais.' },
  { id: 'herois', name: 'Super-heróis', description: 'Vingadores, Liga da Justiça, X-Men e outros.' }
];

export type BuildCharacter = {
  id: string;
  universe: BuildUniverse;
  name: string;
  origin: string;
  stats: Record<BuildStatId, number>;
};

type Row = [id: string, name: string, origin: string, forca: number, habilidade: number, qi: number, velocidade: number, durabilidade: number];

function toCharacters(universe: BuildUniverse, rows: readonly Row[]): BuildCharacter[] {
  return rows.map(([id, name, origin, forca, habilidade, qi, velocidade, durabilidade]) => ({
    id: `${universe}:${id}`,
    universe,
    name,
    origin,
    stats: { forca, habilidade, qi, velocidade, durabilidade }
  }));
}

const animeRows: Row[] = [
  ['goku', 'Goku', 'Dragon Ball', 10, 9, 5, 10, 10],
  ['vegeta', 'Vegeta', 'Dragon Ball', 10, 9, 7, 10, 9],
  ['gohan', 'Gohan', 'Dragon Ball', 9, 8, 8, 9, 9],
  ['piccolo', 'Piccolo', 'Dragon Ball', 8, 8, 8, 8, 8],
  ['freeza', 'Freeza', 'Dragon Ball', 10, 8, 8, 10, 9],
  ['cell', 'Cell', 'Dragon Ball', 9, 9, 8, 9, 9],
  ['majin-boo', 'Majin Boo', 'Dragon Ball', 9, 7, 3, 8, 10],
  ['kuririn', 'Kuririn', 'Dragon Ball', 6, 7, 6, 7, 5],
  ['naruto', 'Naruto', 'Naruto', 9, 9, 5, 9, 9],
  ['sasuke', 'Sasuke', 'Naruto', 9, 10, 8, 9, 8],
  ['kakashi', 'Kakashi', 'Naruto', 7, 10, 9, 8, 6],
  ['itachi', 'Itachi', 'Naruto', 7, 10, 10, 8, 5],
  ['madara', 'Madara', 'Naruto', 10, 10, 9, 9, 9],
  ['gaara', 'Gaara', 'Naruto', 7, 8, 7, 6, 10],
  ['rock-lee', 'Rock Lee', 'Naruto', 7, 8, 5, 9, 7],
  ['luffy', 'Luffy', 'One Piece', 10, 8, 3, 9, 10],
  ['zoro', 'Zoro', 'One Piece', 9, 10, 4, 8, 9],
  ['sanji', 'Sanji', 'One Piece', 8, 9, 7, 9, 8],
  ['nami', 'Nami', 'One Piece', 3, 7, 9, 5, 4],
  ['shanks', 'Shanks', 'One Piece', 9, 10, 8, 9, 9],
  ['barba-branca', 'Barba Branca', 'One Piece', 10, 9, 8, 7, 10],
  ['ichigo', 'Ichigo', 'Bleach', 9, 9, 5, 9, 9],
  ['aizen', 'Aizen', 'Bleach', 9, 10, 10, 9, 9],
  ['kenpachi', 'Kenpachi', 'Bleach', 10, 9, 3, 9, 10],
  ['saitama', 'Saitama', 'One Punch Man', 10, 6, 4, 10, 10],
  ['genos', 'Genos', 'One Punch Man', 8, 7, 7, 9, 7],
  ['tatsumaki', 'Tatsumaki', 'One Punch Man', 9, 10, 7, 8, 6],
  ['all-might', 'All Might', 'My Hero Academia', 10, 8, 7, 10, 9],
  ['deku', 'Deku', 'My Hero Academia', 9, 8, 8, 9, 8],
  ['bakugo', 'Bakugo', 'My Hero Academia', 8, 9, 7, 8, 8],
  ['todoroki', 'Todoroki', 'My Hero Academia', 8, 9, 8, 7, 8],
  ['eren', 'Eren', 'Attack on Titan', 9, 7, 6, 6, 9],
  ['levi', 'Levi', 'Attack on Titan', 8, 10, 8, 10, 6],
  ['mikasa', 'Mikasa', 'Attack on Titan', 8, 9, 7, 9, 7],
  ['armin', 'Armin', 'Attack on Titan', 4, 6, 10, 4, 5],
  ['light', 'Light Yagami', 'Death Note', 2, 8, 10, 3, 3],
  ['l', 'L', 'Death Note', 3, 7, 10, 4, 3],
  ['gon', 'Gon', 'Hunter x Hunter', 8, 8, 4, 9, 8],
  ['killua', 'Killua', 'Hunter x Hunter', 8, 9, 8, 10, 8],
  ['hisoka', 'Hisoka', 'Hunter x Hunter', 8, 10, 9, 9, 8],
  ['meruem', 'Meruem', 'Hunter x Hunter', 10, 10, 10, 9, 10],
  ['tanjiro', 'Tanjiro', 'Demon Slayer', 7, 9, 6, 8, 7],
  ['nezuko', 'Nezuko', 'Demon Slayer', 8, 7, 4, 8, 9],
  ['zenitsu', 'Zenitsu', 'Demon Slayer', 6, 9, 4, 10, 5],
  ['inosuke', 'Inosuke', 'Demon Slayer', 8, 7, 2, 8, 8],
  ['rengoku', 'Rengoku', 'Demon Slayer', 9, 10, 7, 9, 8],
  ['muzan', 'Muzan', 'Demon Slayer', 9, 9, 9, 9, 10],
  ['gojo', 'Gojo', 'Jujutsu Kaisen', 9, 10, 9, 10, 10],
  ['sukuna', 'Sukuna', 'Jujutsu Kaisen', 10, 10, 9, 9, 9],
  ['yuji', 'Yuji Itadori', 'Jujutsu Kaisen', 9, 8, 5, 9, 9],
  ['megumi', 'Megumi', 'Jujutsu Kaisen', 6, 9, 8, 7, 6],
  ['edward', 'Edward Elric', 'Fullmetal Alchemist', 6, 9, 9, 7, 6],
  ['alphonse', 'Alphonse', 'Fullmetal Alchemist', 8, 7, 8, 5, 10],
  ['mustang', 'Roy Mustang', 'Fullmetal Alchemist', 7, 10, 9, 7, 5],
  ['asta', 'Asta', 'Black Clover', 9, 8, 4, 9, 9],
  ['senku', 'Senku', 'Dr. Stone', 2, 7, 10, 3, 3],
  ['lelouch', 'Lelouch', 'Code Geass', 2, 7, 10, 3, 2],
  ['anya', 'Anya', 'Spy x Family', 1, 6, 7, 3, 2],
  ['loid', 'Loid Forger', 'Spy x Family', 7, 10, 10, 8, 6],
  ['yor', 'Yor Forger', 'Spy x Family', 9, 10, 4, 9, 8],
  ['denji', 'Denji', 'Chainsaw Man', 8, 7, 3, 8, 10],
  ['power', 'Power', 'Chainsaw Man', 7, 7, 2, 8, 8],
  ['makima', 'Makima', 'Chainsaw Man', 9, 10, 10, 8, 10],
  ['rimuru', 'Rimuru', 'Tensura', 9, 10, 9, 9, 10],
  ['mob', 'Mob', 'Mob Psycho 100', 10, 8, 6, 6, 6],
  ['kaneki', 'Kaneki', 'Tokyo Ghoul', 8, 9, 8, 9, 9],
  ['natsu', 'Natsu', 'Fairy Tail', 9, 8, 3, 8, 9],
  ['ash', 'Ash', 'Pokémon', 3, 6, 5, 5, 7],
  ['pikachu', 'Pikachu', 'Pokémon', 6, 8, 5, 9, 6],
  ['jotaro', 'Jotaro', 'JoJo', 9, 9, 8, 9, 8],
  ['dio', 'Dio', 'JoJo', 9, 9, 9, 10, 9],
  ['seiya', 'Seiya', 'Cavaleiros do Zodíaco', 8, 7, 5, 8, 9]
];

const heroRows: Row[] = [
  ['superman', 'Superman', 'DC', 10, 8, 8, 10, 10],
  ['batman', 'Batman', 'DC', 6, 10, 10, 7, 6],
  ['mulher-maravilha', 'Mulher-Maravilha', 'DC', 9, 10, 8, 9, 9],
  ['flash', 'Flash', 'DC', 6, 8, 8, 10, 6],
  ['aquaman', 'Aquaman', 'DC', 9, 7, 6, 7, 8],
  ['lanterna-verde', 'Lanterna Verde', 'DC', 8, 9, 7, 8, 8],
  ['ciborgue', 'Ciborgue', 'DC', 8, 8, 9, 6, 9],
  ['shazam', 'Shazam', 'DC', 10, 7, 5, 9, 9],
  ['supergirl', 'Supergirl', 'DC', 10, 8, 7, 10, 9],
  ['asa-noturna', 'Asa Noturna', 'DC', 6, 10, 8, 8, 6],
  ['robin', 'Robin', 'DC', 5, 9, 8, 7, 5],
  ['mulher-gato', 'Mulher-Gato', 'DC', 5, 10, 8, 8, 5],
  ['cacador-de-marte', 'Caçador de Marte', 'DC', 9, 9, 9, 8, 8],
  ['coringa', 'Coringa', 'DC', 3, 8, 10, 4, 5],
  ['arlequina', 'Arlequina', 'DC', 5, 8, 7, 7, 6],
  ['lex-luthor', 'Lex Luthor', 'DC', 4, 7, 10, 4, 5],
  ['darkseid', 'Darkseid', 'DC', 10, 9, 9, 8, 10],
  ['bane', 'Bane', 'DC', 9, 8, 8, 5, 8],
  ['homem-de-ferro', 'Homem de Ferro', 'Marvel', 8, 9, 10, 8, 8],
  ['capitao-america', 'Capitão América', 'Marvel', 7, 10, 8, 7, 7],
  ['thor', 'Thor', 'Marvel', 10, 8, 6, 9, 10],
  ['hulk', 'Hulk', 'Marvel', 10, 4, 3, 7, 10],
  ['mulher-hulk', 'Mulher-Hulk', 'Marvel', 9, 8, 8, 6, 9],
  ['viuva-negra', 'Viúva Negra', 'Marvel', 5, 10, 9, 7, 5],
  ['gaviao-arqueiro', 'Gavião Arqueiro', 'Marvel', 4, 10, 7, 6, 4],
  ['homem-aranha', 'Homem-Aranha', 'Marvel', 8, 9, 9, 9, 7],
  ['miles-morales', 'Miles Morales', 'Marvel', 7, 9, 8, 9, 7],
  ['doutor-estranho', 'Doutor Estranho', 'Marvel', 5, 10, 10, 7, 6],
  ['pantera-negra', 'Pantera Negra', 'Marvel', 7, 10, 9, 8, 8],
  ['capita-marvel', 'Capitã Marvel', 'Marvel', 10, 8, 7, 10, 10],
  ['feiticeira-escarlate', 'Feiticeira Escarlate', 'Marvel', 6, 10, 7, 7, 6],
  ['visao', 'Visão', 'Marvel', 8, 8, 10, 8, 9],
  ['wolverine', 'Wolverine', 'Marvel', 7, 9, 6, 7, 10],
  ['deadpool', 'Deadpool', 'Marvel', 6, 9, 5, 7, 10],
  ['thanos', 'Thanos', 'Marvel', 10, 9, 9, 8, 10],
  ['loki', 'Loki', 'Marvel', 5, 10, 10, 6, 6],
  ['tempestade', 'Tempestade', 'Marvel', 6, 9, 8, 8, 6],
  ['magneto', 'Magneto', 'Marvel', 7, 10, 10, 7, 7],
  ['professor-x', 'Professor X', 'Marvel', 2, 9, 10, 2, 3],
  ['ciclope', 'Ciclope', 'Marvel', 5, 8, 8, 6, 6],
  ['jean-grey', 'Jean Grey', 'Marvel', 8, 10, 9, 8, 8],
  ['groot', 'Groot', 'Marvel', 8, 5, 3, 4, 9],
  ['rocket', 'Rocket', 'Marvel', 3, 9, 10, 6, 4],
  ['star-lord', 'Star-Lord', 'Marvel', 5, 7, 6, 6, 5],
  ['drax', 'Drax', 'Marvel', 8, 6, 2, 5, 9],
  ['gamora', 'Gamora', 'Marvel', 7, 10, 7, 8, 7],
  ['homem-formiga', 'Homem-Formiga', 'Marvel', 6, 8, 8, 7, 6],
  ['vespa', 'Vespa', 'Marvel', 5, 8, 8, 9, 5],
  ['venom', 'Venom', 'Marvel', 9, 7, 5, 8, 9],
  ['coisa', 'Coisa', 'Marvel', 10, 5, 5, 4, 10],
  ['senhor-fantastico', 'Senhor Fantástico', 'Marvel', 4, 8, 10, 5, 8],
  ['tocha-humana', 'Tocha Humana', 'Marvel', 7, 8, 5, 9, 7],
  ['mulher-invisivel', 'Mulher Invisível', 'Marvel', 6, 9, 8, 6, 7],
  ['mercurio', 'Mercúrio', 'Marvel', 6, 7, 5, 10, 5],
  ['demolidor', 'Demolidor', 'Marvel', 6, 10, 8, 7, 6],
  ['justiceiro', 'Justiceiro', 'Marvel', 5, 10, 7, 6, 6],
  ['motoqueiro-fantasma', 'Motoqueiro Fantasma', 'Marvel', 9, 8, 5, 9, 10],
  ['surfista-prateado', 'Surfista Prateado', 'Marvel', 9, 8, 8, 10, 10],
  ['galactus', 'Galactus', 'Marvel', 10, 8, 10, 7, 10],
  ['ultron', 'Ultron', 'Marvel', 9, 9, 10, 8, 9],
  ['ms-marvel', 'Ms. Marvel', 'Marvel', 6, 7, 8, 7, 7],
  ['invencivel', 'Invencível', 'Invencível', 9, 7, 6, 9, 9],
  ['omni-man', 'Omni-Man', 'Invencível', 10, 9, 8, 10, 10],
  ['capitao-patria', 'Capitão Pátria', 'The Boys', 10, 6, 6, 9, 10]
];

export const buildCharacters: readonly BuildCharacter[] = [...toCharacters('animes', animeRows), ...toCharacters('herois', heroRows)];

export function charactersFor(universe: BuildUniverse) {
  return buildCharacters.filter((character) => character.universe === universe);
}

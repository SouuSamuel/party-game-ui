/**
 * Players, coaches and formations for "Monte seu Time".
 * Every overall here is the app's own opinion (made to start discussions), not taken from any official game.
 * Legends are rare on the roulette.
 */
export type Position = 'GOL' | 'ZAG' | 'LD' | 'LE' | 'VOL' | 'MC' | 'MEI' | 'PD' | 'PE' | 'ATA';
export type Sector = 'gol' | 'defesa' | 'meio' | 'ataque';

export const positionNames: Record<Position, string> = {
  GOL: 'Goleiro',
  ZAG: 'Zagueiro',
  LD: 'Lateral direito',
  LE: 'Lateral esquerdo',
  VOL: 'Volante',
  MC: 'Meio-campo',
  MEI: 'Meia',
  PD: 'Ponta direita',
  PE: 'Ponta esquerda',
  ATA: 'Atacante'
};

export const positionSector: Record<Position, Sector> = {
  GOL: 'gol',
  ZAG: 'defesa',
  LD: 'defesa',
  LE: 'defesa',
  VOL: 'meio',
  MC: 'meio',
  MEI: 'meio',
  PD: 'ataque',
  PE: 'ataque',
  ATA: 'ataque'
};

export type FootballPlayer = {
  id: string;
  name: string;
  position: Position;
  overall: number;
  legend: boolean;
};

export type Coach = {
  id: string;
  name: string;
  formation: FormationId;
};

export type FormationId = '4-3-3' | '4-4-2' | '3-5-2' | '4-2-3-1' | '5-3-2';

export type Formation = {
  id: FormationId;
  /** Rows from the attack down to the goalkeeper, each one from left to right. */
  rows: Position[][];
};

export const formations: readonly Formation[] = [
  { id: '4-3-3', rows: [['PE', 'ATA', 'PD'], ['MC', 'VOL', 'MC'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']] },
  { id: '4-4-2', rows: [['ATA', 'ATA'], ['PE', 'MC', 'MC', 'PD'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']] },
  { id: '4-2-3-1', rows: [['ATA'], ['PE', 'MEI', 'PD'], ['VOL', 'VOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']] },
  { id: '3-5-2', rows: [['ATA', 'ATA'], ['LE', 'MC', 'MEI', 'MC', 'LD'], ['ZAG', 'ZAG', 'ZAG'], ['GOL']] },
  { id: '5-3-2', rows: [['ATA', 'ATA'], ['MC', 'VOL', 'MC'], ['LE', 'ZAG', 'ZAG', 'ZAG', 'LD'], ['GOL']] }
];

export function formationById(id: FormationId): Formation {
  return formations.find((formation) => formation.id === id) ?? formations[0];
}

/** The 11 positions of a formation, in a fixed order (slot index = position in this list). */
export function formationSlots(id: FormationId): Position[] {
  return formationById(id).rows.flat();
}

type Row = [id: string, name: string, position: Position, overall: number];

function toPlayers(rows: readonly Row[], legend: boolean): FootballPlayer[] {
  return rows.map(([id, name, position, overall]) => ({ id: `${legend ? 'lenda' : 'atual'}:${id}`, name, position, overall, legend }));
}

const currentRows: Row[] = [
  // Goleiros
  ['alisson', 'Alisson', 'GOL', 89],
  ['courtois', 'Courtois', 'GOL', 89],
  ['donnarumma', 'Donnarumma', 'GOL', 88],
  ['ederson', 'Ederson', 'GOL', 86],
  ['oblak', 'Oblak', 'GOL', 86],
  ['maignan', 'Maignan', 'GOL', 86],
  ['emi-martinez', 'Emiliano Martínez', 'GOL', 85],
  ['ter-stegen', 'Ter Stegen', 'GOL', 84],
  ['diogo-costa', 'Diogo Costa', 'GOL', 85],
  ['raya', 'David Raya', 'GOL', 85],
  ['unai-simon', 'Unai Simón', 'GOL', 83],
  ['bento', 'Bento', 'GOL', 79],
  ['hugo-souza', 'Hugo Souza', 'GOL', 78],
  ['weverton', 'Weverton', 'GOL', 77],
  ['rossi', 'Rossi', 'GOL', 79],
  ['john-victor', 'John Victor', 'GOL', 76],
  // Zagueiros
  ['van-dijk', 'Van Dijk', 'ZAG', 89],
  ['saliba', 'Saliba', 'ZAG', 88],
  ['ruben-dias', 'Rúben Dias', 'ZAG', 87],
  ['gabriel-magalhaes', 'Gabriel Magalhães', 'ZAG', 87],
  ['marquinhos', 'Marquinhos', 'ZAG', 86],
  ['militao', 'Éder Militão', 'ZAG', 85],
  ['rudiger', 'Rüdiger', 'ZAG', 85],
  ['bastoni', 'Bastoni', 'ZAG', 86],
  ['gvardiol', 'Gvardiol', 'ZAG', 85],
  ['araujo', 'Ronald Araújo', 'ZAG', 83],
  ['kim-min-jae', 'Kim Min-jae', 'ZAG', 83],
  ['upamecano', 'Upamecano', 'ZAG', 83],
  ['lisandro', 'Lisandro Martínez', 'ZAG', 83],
  ['konate', 'Konaté', 'ZAG', 84],
  ['bremer', 'Bremer', 'ZAG', 84],
  ['cubarsi', 'Pau Cubarsí', 'ZAG', 84],
  ['huijsen', 'Huijsen', 'ZAG', 82],
  ['beraldo', 'Lucas Beraldo', 'ZAG', 79],
  ['fabricio-bruno', 'Fabrício Bruno', 'ZAG', 78],
  ['leo-ortiz', 'Léo Ortiz', 'ZAG', 79],
  ['gustavo-gomez', 'Gustavo Gómez', 'ZAG', 79],
  ['murillo', 'Murillo', 'ZAG', 78],
  // Laterais direitos
  ['hakimi', 'Hakimi', 'LD', 87],
  ['alexander-arnold', 'Alexander-Arnold', 'LD', 85],
  ['kounde', 'Koundé', 'LD', 85],
  ['frimpong', 'Frimpong', 'LD', 83],
  ['porro', 'Pedro Porro', 'LD', 83],
  ['reece-james', 'Reece James', 'LD', 83],
  ['wesley', 'Wesley', 'LD', 79],
  ['vanderson', 'Vanderson', 'LD', 79],
  ['dodo', 'Dodô', 'LD', 80],
  ['varela', 'Varela', 'LD', 77],
  // Laterais esquerdos
  ['nuno-mendes', 'Nuno Mendes', 'LE', 87],
  ['theo-hernandez', 'Theo Hernández', 'LE', 84],
  ['davies', 'Alphonso Davies', 'LE', 83],
  ['dimarco', 'Dimarco', 'LE', 85],
  ['grimaldo', 'Grimaldo', 'LE', 84],
  ['cucurella', 'Cucurella', 'LE', 83],
  ['balde', 'Balde', 'LE', 81],
  ['mendy', 'Ferland Mendy', 'LE', 81],
  ['arana', 'Guilherme Arana', 'LE', 78],
  ['alex-sandro', 'Alex Sandro', 'LE', 77],
  // Volantes
  ['rodri', 'Rodri', 'VOL', 89],
  ['rice', 'Declan Rice', 'VOL', 88],
  ['kimmich', 'Kimmich', 'VOL', 87],
  ['caicedo', 'Caicedo', 'VOL', 86],
  ['bruno-guimaraes', 'Bruno Guimarães', 'VOL', 86],
  ['tchouameni', 'Tchouaméni', 'VOL', 84],
  ['zubimendi', 'Zubimendi', 'VOL', 84],
  ['casemiro', 'Casemiro', 'VOL', 81],
  ['joao-gomes', 'João Gomes', 'VOL', 81],
  ['palhinha', 'Palhinha', 'VOL', 82],
  ['andre', 'André', 'VOL', 80],
  ['ugarte', 'Ugarte', 'VOL', 80],
  ['fabinho', 'Fabinho', 'VOL', 79],
  ['kante', 'Kanté', 'VOL', 80],
  // Meio-campistas
  ['pedri', 'Pedri', 'MC', 89],
  ['valverde', 'Valverde', 'MC', 88],
  ['vitinha', 'Vitinha', 'MC', 88],
  ['de-jong', 'Frenkie de Jong', 'MC', 85],
  ['barella', 'Barella', 'MC', 86],
  ['mac-allister', 'Mac Allister', 'MC', 86],
  ['joao-neves', 'João Neves', 'MC', 86],
  ['gavi', 'Gavi', 'MC', 83],
  ['camavinga', 'Camavinga', 'MC', 82],
  ['enzo-fernandez', 'Enzo Fernández', 'MC', 84],
  ['modric', 'Modric', 'MC', 83],
  ['szoboszlai', 'Szoboszlai', 'MC', 84],
  ['gundogan', 'Gündogan', 'MC', 81],
  ['bernardo-silva', 'Bernardo Silva', 'MC', 85],
  ['de-paul', 'De Paul', 'MC', 81],
  ['gerson', 'Gerson', 'MC', 81],
  ['joelinton', 'Joelinton', 'MC', 80],
  ['andrey-santos', 'Andrey Santos', 'MC', 79],
  // Meias
  ['bellingham', 'Bellingham', 'MEI', 89],
  ['musiala', 'Musiala', 'MEI', 88],
  ['wirtz', 'Wirtz', 'MEI', 87],
  ['odegaard', 'Ødegaard', 'MEI', 86],
  ['palmer', 'Cole Palmer', 'MEI', 87],
  ['bruno-fernandes', 'Bruno Fernandes', 'MEI', 86],
  ['de-bruyne', 'De Bruyne', 'MEI', 85],
  ['foden', 'Foden', 'MEI', 85],
  ['arda-guler', 'Arda Güler', 'MEI', 83],
  ['neymar', 'Neymar', 'MEI', 82],
  ['paqueta', 'Lucas Paquetá', 'MEI', 82],
  ['arrascaeta', 'Arrascaeta', 'MEI', 82],
  ['veiga', 'Raphael Veiga', 'MEI', 79],
  ['james', 'James Rodríguez', 'MEI', 78],
  // Pontas direitas
  ['yamal', 'Lamine Yamal', 'PD', 90],
  ['dembele', 'Dembélé', 'PD', 89],
  ['salah', 'Salah', 'PD', 88],
  ['raphinha', 'Raphinha', 'PD', 87],
  ['saka', 'Saka', 'PD', 87],
  ['olise', 'Olise', 'PD', 87],
  ['rodrygo', 'Rodrygo', 'PD', 84],
  ['doue', 'Désiré Doué', 'PD', 84],
  ['mbeumo', 'Mbeumo', 'PD', 83],
  ['estevao', 'Estêvão', 'PD', 82],
  ['kudus', 'Kudus', 'PD', 81],
  ['luiz-henrique', 'Luiz Henrique', 'PD', 80],
  ['savinho', 'Savinho', 'PD', 80],
  ['antony', 'Antony', 'PD', 78],
  // Pontas esquerdas
  ['vinicius', 'Vinícius Júnior', 'PE', 90],
  ['kvaratskhelia', 'Kvaratskhelia', 'PE', 88],
  ['luis-diaz', 'Luis Díaz', 'PE', 86],
  ['leao', 'Rafael Leão', 'PE', 85],
  ['nico-williams', 'Nico Williams', 'PE', 85],
  ['doku', 'Doku', 'PE', 83],
  ['son', 'Son Heung-min', 'PE', 83],
  ['martinelli', 'Gabriel Martinelli', 'PE', 82],
  ['sane', 'Sané', 'PE', 82],
  ['rashford', 'Rashford', 'PE', 81],
  ['mitoma', 'Mitoma', 'PE', 81],
  ['grealish', 'Grealish', 'PE', 79],
  ['plata', 'Gonzalo Plata', 'PE', 79],
  ['bruno-henrique', 'Bruno Henrique', 'PE', 77],
  // Atacantes
  ['mbappe', 'Mbappé', 'ATA', 91],
  ['haaland', 'Haaland', 'ATA', 91],
  ['kane', 'Harry Kane', 'ATA', 90],
  ['lautaro', 'Lautaro Martínez', 'ATA', 87],
  ['julian-alvarez', 'Julián Álvarez', 'ATA', 87],
  ['isak', 'Isak', 'ATA', 86],
  ['osimhen', 'Osimhen', 'ATA', 85],
  ['gyokeres', 'Gyökeres', 'ATA', 85],
  ['lewandowski', 'Lewandowski', 'ATA', 84],
  ['thuram', 'Marcus Thuram', 'ATA', 84],
  ['ekitike', 'Ekitike', 'ATA', 83],
  ['vlahovic', 'Vlahović', 'ATA', 82],
  ['watkins', 'Ollie Watkins', 'ATA', 82],
  ['sesko', 'Šeško', 'ATA', 82],
  ['joao-pedro', 'João Pedro', 'ATA', 82],
  ['matheus-cunha', 'Matheus Cunha', 'ATA', 82],
  ['darwin', 'Darwin Núñez', 'ATA', 80],
  ['lukaku', 'Lukaku', 'ATA', 80],
  ['gabriel-jesus', 'Gabriel Jesus', 'ATA', 79],
  ['richarlison', 'Richarlison', 'ATA', 79],
  ['igor-jesus', 'Igor Jesus', 'ATA', 79],
  ['pedro', 'Pedro', 'ATA', 80],
  ['kaio-jorge', 'Kaio Jorge', 'ATA', 79],
  ['vitor-roque', 'Vitor Roque', 'ATA', 79],
  ['yuri-alberto', 'Yuri Alberto', 'ATA', 78],
  ['endrick', 'Endrick', 'ATA', 78],
  ['hulk', 'Hulk', 'ATA', 78],
  ['cano', 'Germán Cano', 'ATA', 76]
];

const legendRows: Row[] = [
  ['yashin', 'Yashin', 'GOL', 94],
  ['buffon', 'Buffon', 'GOL', 93],
  ['casillas', 'Casillas', 'GOL', 92],
  ['neuer', 'Neuer', 'GOL', 92],
  ['marcos', 'Marcos', 'GOL', 89],
  ['beckenbauer', 'Beckenbauer', 'ZAG', 96],
  ['maldini', 'Maldini', 'ZAG', 95],
  ['baresi', 'Baresi', 'ZAG', 94],
  ['cannavaro', 'Cannavaro', 'ZAG', 92],
  ['sergio-ramos', 'Sergio Ramos', 'ZAG', 92],
  ['thiago-silva', 'Thiago Silva', 'ZAG', 91],
  ['lucio', 'Lúcio', 'ZAG', 89],
  ['cafu', 'Cafu', 'LD', 93],
  ['carlos-alberto', 'Carlos Alberto Torres', 'LD', 92],
  ['daniel-alves', 'Daniel Alves', 'LD', 91],
  ['roberto-carlos', 'Roberto Carlos', 'LE', 93],
  ['nilton-santos', 'Nílton Santos', 'LE', 92],
  ['marcelo', 'Marcelo', 'LE', 90],
  ['busquets', 'Busquets', 'VOL', 90],
  ['dunga', 'Dunga', 'VOL', 89],
  ['makelele', 'Makélélé', 'VOL', 89],
  ['xavi', 'Xavi', 'MC', 93],
  ['iniesta', 'Iniesta', 'MC', 93],
  ['pirlo', 'Pirlo', 'MC', 92],
  ['kroos', 'Kroos', 'MC', 91],
  ['falcao', 'Falcão', 'MC', 91],
  ['gerrard', 'Gerrard', 'MC', 90],
  ['maradona', 'Maradona', 'MEI', 97],
  ['zidane', 'Zidane', 'MEI', 96],
  ['zico', 'Zico', 'MEI', 95],
  ['ronaldinho', 'Ronaldinho', 'MEI', 94],
  ['platini', 'Platini', 'MEI', 93],
  ['kaka', 'Kaká', 'MEI', 92],
  ['socrates', 'Sócrates', 'MEI', 91],
  ['messi', 'Messi', 'PD', 96],
  ['garrincha', 'Garrincha', 'PD', 95],
  ['figo', 'Figo', 'PD', 91],
  ['robben', 'Robben', 'PD', 90],
  ['cristiano-ronaldo', 'Cristiano Ronaldo', 'PE', 95],
  ['rivaldo', 'Rivaldo', 'PE', 92],
  ['ribery', 'Ribéry', 'PE', 89],
  ['pele', 'Pelé', 'ATA', 98],
  ['ronaldo', 'Ronaldo Fenômeno', 'ATA', 96],
  ['cruyff', 'Cruyff', 'ATA', 95],
  ['romario', 'Romário', 'ATA', 94],
  ['van-basten', 'Van Basten', 'ATA', 93],
  ['eusebio', 'Eusébio', 'ATA', 93],
  ['gerd-muller', 'Gerd Müller', 'ATA', 93],
  ['henry', 'Thierry Henry', 'ATA', 92]
];

export const footballPlayers: readonly FootballPlayer[] = [...toPlayers(currentRows, false), ...toPlayers(legendRows, true)];

type CoachRow = [id: string, name: string, formation: FormationId];

const coachRows: CoachRow[] = [
  ['guardiola', 'Pep Guardiola', '4-3-3'],
  ['ancelotti', 'Carlo Ancelotti', '4-4-2'],
  ['klopp', 'Jürgen Klopp', '4-3-3'],
  ['mourinho', 'José Mourinho', '4-2-3-1'],
  ['simeone', 'Diego Simeone', '4-4-2'],
  ['conte', 'Antonio Conte', '3-5-2'],
  ['inzaghi', 'Simone Inzaghi', '3-5-2'],
  ['luis-enrique', 'Luis Enrique', '4-3-3'],
  ['arteta', 'Mikel Arteta', '4-3-3'],
  ['xabi-alonso', 'Xabi Alonso', '3-5-2'],
  ['zidane-tecnico', 'Zinedine Zidane', '4-3-3'],
  ['ferguson', 'Alex Ferguson', '4-4-2'],
  ['sacchi', 'Arrigo Sacchi', '4-4-2'],
  ['felipao', 'Felipão', '3-5-2'],
  ['tite', 'Tite', '4-3-3'],
  ['tele', 'Telê Santana', '4-4-2'],
  ['zagallo', 'Zagallo', '4-3-3'],
  ['abel', 'Abel Ferreira', '3-5-2'],
  ['filipe-luis', 'Filipe Luís', '4-2-3-1'],
  ['jorge-jesus', 'Jorge Jesus', '4-4-2'],
  ['renato', 'Renato Gaúcho', '4-2-3-1'],
  ['diniz', 'Fernando Diniz', '4-2-3-1'],
  ['flick', 'Hansi Flick', '4-2-3-1'],
  ['tuchel', 'Thomas Tuchel', '4-2-3-1'],
  ['scaloni', 'Lionel Scaloni', '4-4-2'],
  ['deschamps', 'Didier Deschamps', '4-2-3-1'],
  ['bielsa', 'Marcelo Bielsa', '4-3-3'],
  ['van-gaal', 'Louis van Gaal', '5-3-2'],
  ['rehhagel', 'Otto Rehhagel', '5-3-2'],
  ['muricy', 'Muricy Ramalho', '3-5-2']
];

export const coaches: readonly Coach[] = coachRows.map(([id, name, formation]) => ({ id: `tecnico:${id}`, name, formation }));

/** Bonus on the team overall when the formation is the coach's favourite. */
export const COACH_FORMATION_BONUS = 2;
/** Chance weight of a legend on the roulette, compared with 1 for a current player. */
export const LEGEND_WEIGHT = 0.2;

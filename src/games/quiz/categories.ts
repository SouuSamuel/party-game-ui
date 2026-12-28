/** Content categories shared by the "Desafios" area and other quiz-like games. */
export type ChallengeCategoryId =
  | 'esportes'
  | 'musica'
  | 'filmes'
  | 'animes-games'
  | 'cultura-pop'
  | 'gerais'
  | 'historia-geo'
  | 'ciencia-natureza'
  | 'tecnologia'
  | 'sabores'
  | 'raciocinio';

export const challengeCategories: Array<{ id: ChallengeCategoryId; name: string; icon: string }> = [
  { id: 'esportes', name: 'Esportes', icon: 'football-outline' },
  { id: 'musica', name: 'Música', icon: 'musical-notes-outline' },
  { id: 'filmes', name: 'Filmes e séries', icon: 'film-outline' },
  { id: 'animes-games', name: 'Animes e games', icon: 'game-controller-outline' },
  { id: 'cultura-pop', name: 'Cultura pop e internet', icon: 'sparkles-outline' },
  { id: 'gerais', name: 'Conhecimentos gerais', icon: 'bulb-outline' },
  { id: 'historia-geo', name: 'História e geografia', icon: 'earth-outline' },
  { id: 'ciencia-natureza', name: 'Ciência e natureza', icon: 'leaf-outline' },
  { id: 'tecnologia', name: 'Tecnologia', icon: 'hardware-chip-outline' },
  { id: 'sabores', name: 'Comidas e bebidas', icon: 'restaurant-outline' },
  { id: 'raciocinio', name: 'Raciocínio', icon: 'extension-puzzle-outline' }
];

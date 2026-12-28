import { gameRegistry, isGameId, validateGamePlayers } from './registry';
import type { GameDefinition, GameId } from './types';

export type PlayerFilter = number | null;
export type PlayMode = 'local' | 'online';
export const MAX_ONLINE_PLAYERS = 12;
export const RECENT_LIMIT = 5;
export const DISCOVERY_KEY = '@groupgames:discovery-v1';

export function fitsPlayers(game: GameDefinition, count: PlayerFilter, mode: PlayMode = 'local'): boolean {
  if (game.status === 'planned' || !(mode === 'local' ? game.supportsLocal : game.supportsOnline)) return false;
  if (count === null) return true;
  if (!Number.isSafeInteger(count) || count < 1 || (mode === 'online' && count > MAX_ONLINE_PLAYERS)) return false;
  if (count < game.minPlayers || (game.maxPlayers !== undefined && count > game.maxPlayers)) return false;
  // Only the registry's actual player constraints, not the saved roster or a particular submode.
  return !validateGamePlayers(game, Array.from({ length: count }, (_, i) => 'Jogador ' + (i + 1)));
}

export type DiscoveryData = { favorites: GameId[]; recent: GameId[] };
export const EMPTY_DISCOVERY: DiscoveryData = { favorites: [], recent: [] };
export type DiscoveryAction = { type: 'favorite' | 'played'; id: GameId } | { type: 'clear' };
function cleanIds(value: unknown, limit = gameRegistry.length): GameId[] {
  return Array.isArray(value) ? [...new Set(value.filter(isGameId))].slice(0, limit) : [];
}
export function decodeDiscovery(raw: string | null): DiscoveryData {
  try {
    const value = raw ? JSON.parse(raw) : null;
    return { favorites: cleanIds(value?.favorites), recent: cleanIds(value?.recent, RECENT_LIMIT) };
  } catch { return EMPTY_DISCOVERY; }
}
export function updateDiscovery(data: DiscoveryData, action: DiscoveryAction): DiscoveryData {
  if (action.type === 'clear') return EMPTY_DISCOVERY;
  if (action.type === 'favorite') {
    return { ...data, favorites: data.favorites.includes(action.id) ? data.favorites.filter(id => id !== action.id) : [...data.favorites, action.id] };
  }
  if (data.recent[0] === action.id) return data;
  return { ...data, recent: [action.id, ...data.recent.filter(id => id !== action.id)].slice(0, RECENT_LIMIT) };
}

// Internal affinities by game mechanics; no new visible categories.
const affinities: Record<GameId, readonly GameId[]> = {
  mimica: ['mega-resenha', 'quem-sou-eu', 'frase'],
  contato: ['frase', 'mega-resenha', 'respostas-sem-perguntas'],
  nota: ['jogo-da-nota', 'mesma-onda', 'ranking'],
  impostor: ['quem-sou-eu', 'mais-provavel', 'contato'],
  frase: ['mega-resenha', 'mimica', 'contato'],
  'mais-provavel': ['jogo-da-nota', 'mesma-onda', 'ranking'],
  'jogo-da-nota': ['mesma-onda', 'ranking', 'mais-provavel', 'nota'],
  desafios: ['duvido', 'ranking', 'imagem-misteriosa'],
  ranking: ['jogo-da-nota', 'desafios', 'mais-provavel'],
  'mega-resenha': ['mimica', 'frase', 'quem-sou-eu'],
  'quem-sou-eu': ['mimica', 'impostor', 'mega-resenha'],
  batalha: ['duvido', 'mesma-onda', 'desafios'],
  'mesma-onda': ['jogo-da-nota', 'mais-provavel', 'batalha'],
  duvido: ['batalha', 'desafios', 'ranking'],
  'historia-maluca': ['frase', 'mesma-onda', 'contato'],
  'imagem-misteriosa': ['complete-a-musica', 'respostas-sem-perguntas', 'desafios'],
  'complete-a-musica': ['imagem-misteriosa', 'desafios', 'respostas-sem-perguntas'],
  'respostas-sem-perguntas': ['imagem-misteriosa', 'contato', 'desafios'],
  'monte-personagem': ['monte-time', 'ranking', 'desafios'],
  'monte-time': ['monte-personagem', 'ranking', 'desafios'],
};

export function similarGames(id: GameId, count: PlayerFilter, mode: PlayMode = 'local', filter: PlayerFilter = null): GameDefinition[] {
  const source = gameRegistry.find(game => game.id === id);
  if (!source) return [];
  // An explicit filter overrides the previous group size for local discovery only.
  const target = mode === 'local' ? filter ?? count : count;
  const preferences = affinities[id];
  return gameRegistry
    .filter(game => game.id !== id && fitsPlayers(game, target, mode) && (mode !== 'online' || fitsPlayers(game, filter, mode)))
    .map(game => ({ game, score: (preferences.includes(game.id) ? 100 - preferences.indexOf(game.id) * 10 : 0)
      + (affinities[game.id].includes(id) ? 5 : 0) + (game.section === source.section ? 2 : 0) }))
    .sort((a,b) => b.score - a.score)
    .slice(0, 3).map(entry => entry.game);
}

export function featuredGame(games: GameDefinition[], day: number): GameDefinition | undefined {
  return games.length ? games[((day % games.length) + games.length) % games.length] : undefined;
}

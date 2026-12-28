import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { shuffleWith, type GameModule } from '../engine/types';
import { battleCategories, battleLetters } from './content';

/**
 * "Batalha de Categorias": a letter and a list of categories; everyone writes on paper.
 * Scoring on the phone: unique valid answer = 10, repeated = 5, blank or invalid = 0.
 */
export type BattleConfig = { simple?: boolean; rounds: number; categoriesPerRound: number; seconds: number };
export type BattlePhase = 'intro' | 'writing' | 'scoring' | 'reveal' | 'final';
export type BattleRound = { letter: string; categories: string[]; reserve?: string[] };
export type BattleTally = { unique: number; repeated: number };

export type BattleState = {
  config: BattleConfig;
  players: string[];
  rounds: BattleRound[];
  round: number;
  phase: BattlePhase;
  endsAt?: number;
  gained: Record<string, number>;
  ledger: ScoreLedger;
};

export type BattleAction = { type: 'SKIP_CATEGORY'; round: number; category: string } | { type: 'START'; now: number } | { type: 'STOP' } | { type: 'SCORE'; tallies: Record<string, BattleTally> } | { type: 'NEXT' };

export const BATTLE_MIN_PLAYERS = 2;
export const UNIQUE_POINTS = 10;
export const REPEATED_POINTS = 5;

export function tallyPoints(tally: BattleTally) {
  return Math.max(0, tally.unique) * UNIQUE_POINTS + Math.max(0, tally.repeated) * REPEATED_POINTS;
}

export const battleModule: GameModule<BattleState, BattleAction, BattleConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const letters = shuffleWith(config.simple ? battleLetters.filter(letter => 'ABCFMPRSTL'.includes(letter)) : battleLetters, random);
    const count = Math.max(1, Math.min(config.rounds, letters.length));
    const perRound = Math.max(3, Math.min(config.categoriesPerRound, battleCategories.length));
    const pool = config.simple ? battleCategories.filter(category => !/anime|herói|cantor|futebol|país|instrumento|flor|filme|jogo eletrônico|celebridade|cor$|cidade|personagem/i.test(category)) : battleCategories;
    const deck = shuffleWith(pool, random);
    const rounds = letters.slice(0, count).map((letter, round) => {
      const categories = Array.from({ length: Math.min(perRound, deck.length) }, (_, i) => deck[(round * perRound + i) % deck.length]);
      return { letter, categories, reserve: deck.filter(category => !categories.includes(category)) };
    });
    return { config: { ...config, rounds: count, categoriesPerRound: perRound }, players: [...players], rounds, round: 0, phase: 'intro', gained: {}, ledger: [] };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CATEGORY': {
        const current = state.rounds[state.round];
        if (state.phase !== 'intro' || action.round !== state.round || !current.reserve?.length) return state;
        const index = current.categories.indexOf(action.category);
        if (index < 0) return state;
        const [replacement, ...reserve] = current.reserve;
        const categories = [...current.categories]; categories[index] = replacement;
        const rounds = [...state.rounds]; rounds[state.round] = { ...current, categories, reserve };
        return { ...state, rounds };
      }
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'writing', endsAt: state.config.seconds > 0 ? action.now + state.config.seconds * 1000 : undefined } : state;
      case 'STOP':
        return state.phase === 'writing' ? { ...state, phase: 'scoring', endsAt: undefined } : state;
      case 'SCORE': {
        if (state.phase !== 'scoring') return state;
        const max = state.rounds[state.round].categories.length;
        const gained: Record<string, number> = {};
        for (const player of state.players) {
          const tally = action.tallies[player] ?? { unique: 0, repeated: 0 };
          const unique = Math.min(max, Math.max(0, tally.unique));
          const repeated = Math.min(max - unique, Math.max(0, tally.repeated));
          gained[player] = tallyPoints({ unique, repeated });
        }
        const ledger = addScores(
          state.ledger,
          state.players.filter((player) => gained[player] > 0).map((player) => ({ key: `r${state.round}:${player}`, playerId: player, points: gained[player] }))
        );
        return { ...state, gained, ledger, phase: 'reveal' };
      }
      case 'NEXT': {
        if (state.phase !== 'reveal') return state;
        const round = state.round + 1;
        if (round >= state.rounds.length) return { ...state, phase: 'final' };
        return { ...state, round, phase: 'intro', gained: {} };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final'
};

export function battleRanking(state: BattleState) {
  return ranking(state.ledger, state.players);
}

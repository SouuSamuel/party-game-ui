import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, shuffleWith, type GameModule } from '../engine/types';
import type { SoundTrack } from './deezer';

/**
 * "Adivinhe a Música", sound mode: the phone plays 5 seconds of a song and the player, pair or
 * trio of the turn picks the title among 4 options. Right after 1 listen = 3 points,
 * after 2 = 2, after 3 = 1. Wrong = 0.
 */
export type SoundConfig = { turnsEach: number; tracks: SoundTrack[]; label: string };
export type SoundPhase = 'listen' | 'answer' | 'final';
export type SoundRound = { track: SoundTrack; options: string[]; startMs: number };

export type SoundState = Reserve<SoundRound> & {
  config: Omit<SoundConfig, 'tracks'>;
  players: string[];
  rounds: SoundRound[];
  index: number;
  listens: number;
  phase: SoundPhase;
  chosen?: string;
  gained: number;
  ledger: ScoreLedger;
};

export type SoundAction = NeutralSkip | { type: 'PLAYED'; id?: string } | { type: 'CHOOSE'; option: string } | { type: 'NEXT' };

export const SOUND_MIN_PLAYERS = 2;
export const SNIPPET_MS = 5000;
export const MAX_LISTENS = 3;
const OPTION_COUNT = 4;
/** Previews are 30 s; start somewhere in the first 20 s so the 5 s always fit. */
const MAX_START_MS = 20000;

export function listenPoints(listens: number) {
  return Math.max(1, 4 - Math.max(1, listens));
}

export function soundTurn(state: Pick<SoundState, 'players' | 'index'>) {
  return state.players[state.index % state.players.length];
}

export const soundModule: GameModule<SoundState, SoundAction, SoundConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const turnsEach = Math.max(1, Math.min(10, config.turnsEach));
    const count = Math.max(1, Math.min(players.length * turnsEach, config.tracks.length));
    const deck = plannedDeck(config.tracks, count, random, options.excludeContentIds); const picked = [...deck.items, ...deck.reserve];
    const rounds = picked.map((track) => {
      const wrong = shuffleWith(
        config.tracks.filter((other) => other.title.toLowerCase() !== track.title.toLowerCase()).map((other) => other.title),
        random
      ).filter((title, index, list) => list.findIndex((item) => item.toLowerCase() === title.toLowerCase()) === index);
      return { track, options: shuffleWith([track.title, ...wrong.slice(0, OPTION_COUNT - 1)], random), startMs: Math.floor(random() * MAX_START_MS) };
    });
    return { config: { turnsEach, label: config.label }, players: [...players], rounds: rounds.slice(0,count), reserve: rounds.slice(count), skipped: [], index: 0, listens: 0, phase: 'listen', gained: 0, ledger: [] };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CONTENT': {
        if (state.phase !== 'listen') return state;
        const next = replaceContent(state.rounds, state.index, state, action.id, item => item.track.id);
        return next ? { ...state, rounds: next.items, reserve: next.reserve, skipped: next.skipped, listens: 0 } : state;
      }
      case 'PLAYED':
        return state.phase === 'listen' && (!action.id || state.rounds[state.index]?.track.id === action.id) && state.listens < MAX_LISTENS ? { ...state, listens: state.listens + 1 } : state;
      case 'CHOOSE': {
        const round = state.rounds[state.index];
        if (state.phase !== 'listen' || state.listens === 0 || !round.options.includes(action.option)) return state;
        const right = action.option === round.track.title;
        const gained = right ? listenPoints(state.listens) : 0;
        const ledger = right ? addScore(state.ledger, { key: `s${state.index}`, playerId: soundTurn(state), points: gained }) : state.ledger;
        return { ...state, phase: 'answer', chosen: action.option, gained, ledger };
      }
      case 'NEXT': {
        if (state.phase !== 'answer') return state;
        const index = state.index + 1;
        if (index >= state.rounds.length) return { ...state, phase: 'final' };
        return { ...state, index, listens: 0, phase: 'listen', chosen: undefined, gained: 0 };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) => (state.phase === 'listen' ? { actors: [soundTurn(state)] } : undefined),
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.rounds.map((round) => round.track.id)]
};

export function soundRanking(state: SoundState) {
  return ranking(state.ledger, state.players);
}

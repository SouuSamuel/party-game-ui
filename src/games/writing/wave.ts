import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { waveWords } from './content';

/**
 * "Mesma Onda": the phone shows a word; each player writes, in secret, the first word that comes to mind.
 * Each player scores 1 point for every other player who wrote the same word (accents and case ignored).
 */
export type WaveConfig = { rounds: number };
export type WavePhase = 'intro' | 'handoff' | 'write' | 'reveal' | 'final';

export type WaveState = {
  config: WaveConfig;
  players: string[];
  prompts: Array<{ id: string; word: string }>;
  round: number;
  phase: WavePhase;
  turn: number;
  answers: Record<string, string>;
  gained: Record<string, number>;
  ledger: ScoreLedger;
};

export type WaveAction = { type: 'START' } | { type: 'READY' } | { type: 'ANSWER'; text: string } | { type: 'NEXT' };

export const WAVE_MIN_PLAYERS = 3;

export function normalizeAnswer(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Groups players by normalized answer, biggest group first. */
export function groupAnswers(answers: Record<string, string>) {
  const groups = new Map<string, { text: string; players: string[] }>();
  for (const [player, text] of Object.entries(answers)) {
    const key = normalizeAnswer(text);
    if (!key) continue;
    const group = groups.get(key) ?? { text: text.trim(), players: [] };
    group.players.push(player);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.players.length - a.players.length);
}

const allPrompts = waveWords.map((word, index) => ({ id: `wave-${index + 1}`, word }));

export const waveModule: GameModule<WaveState, WaveAction, WaveConfig> = {
  createInitialState(config, players, options = {}) {
    const count = Math.max(1, Math.min(config.rounds, allPrompts.length));
    return {
      config: { rounds: count },
      players: [...players],
      prompts: drawItems(allPrompts, count, options.random, options.excludeContentIds),
      round: 0,
      phase: 'intro',
      turn: 0,
      answers: {},
      gained: {},
      ledger: []
    };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'handoff', turn: 0, answers: {} } : state;
      case 'READY':
        return state.phase === 'handoff' ? { ...state, phase: 'write' } : state;
      case 'ANSWER': {
        const player = state.players[state.turn];
        if (state.phase !== 'write' || !player || !normalizeAnswer(action.text)) return state;
        const answers = { ...state.answers, [player]: action.text.trim().slice(0, 40) };
        const turn = state.turn + 1;
        if (turn < state.players.length) return { ...state, answers, turn, phase: 'handoff' };
        const gained: Record<string, number> = {};
        for (const group of groupAnswers(answers)) for (const name of group.players) gained[name] = group.players.length - 1;
        const ledger = addScores(
          state.ledger,
          Object.entries(gained)
            .filter(([, points]) => points > 0)
            .map(([name, points]) => ({ key: `r${state.round}:${name}`, playerId: name, points }))
        );
        return { ...state, answers, gained, ledger, phase: 'reveal' };
      }
      case 'NEXT': {
        if (state.phase !== 'reveal') return state;
        const round = state.round + 1;
        if (round >= state.prompts.length) return { ...state, phase: 'final' };
        return { ...state, round, phase: 'intro', turn: 0, answers: {}, gained: {} };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  usedContentIds: (state) => state.prompts.map((prompt) => prompt.id)
};

export function waveRanking(state: WaveState) {
  return ranking(state.ledger, state.players);
}

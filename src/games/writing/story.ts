import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { drawItems, type GameModule } from '../engine/types';
import { storyOpeners } from './content';

/**
 * "História Maluca": the phone passes around; each player sees only the last sentence and writes the next one.
 * At the end the whole story is revealed to be read out loud. No score.
 */
export type StoryConfig = { laps: number };
export type StoryPhase = 'intro' | 'handoff' | 'write' | 'final';

export type StoryState = Reserve<{ id: string; text: string }> & {
  config: StoryConfig;
  players: string[];
  opener: { id: string; text: string };
  lines: Array<{ author: string; text: string }>;
  turn: number;
  totalTurns: number;
  phase: StoryPhase;
};

export type StoryAction = NeutralSkip | { type: 'START' } | { type: 'READY' } | { type: 'WRITE'; text: string };

export const STORY_MIN_PLAYERS = 3;

const allOpeners = storyOpeners.map((text, index) => ({ id: `story-${index + 1}`, text }));

export function storyAuthor(state: Pick<StoryState, 'players' | 'turn'>) {
  return state.players[state.turn % state.players.length];
}

export function lastLine(state: StoryState) {
  return state.lines.length > 0 ? state.lines[state.lines.length - 1].text : state.opener.text;
}

export const storyModule: GameModule<StoryState, StoryAction, StoryConfig> = {
  createInitialState(config, players, options = {}) {
    const laps = Math.max(1, Math.min(4, config.laps));
    const deck = plannedDeck(allOpeners, 1, options.random, options.excludeContentIds); const [opener] = deck.items;
    return { config: { laps }, players: [...players], opener, reserve: deck.reserve, skipped: [], lines: [], turn: 0, totalTurns: players.length * laps, phase: 'intro' };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CONTENT': {
        if (state.phase !== 'intro') return state;
        const next = replaceContent([state.opener], 0, state, action.id, item => item.id);
        return next ? { ...state, opener: next.items[0], reserve: next.reserve, skipped: next.skipped } : state;
      }
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'handoff' } : state;
      case 'READY':
        return state.phase === 'handoff' ? { ...state, phase: 'write' } : state;
      case 'WRITE': {
        const text = action.text.trim().slice(0, 200);
        if (state.phase !== 'write' || !text) return state;
        const lines = [...state.lines, { author: storyAuthor(state), text }];
        const turn = state.turn + 1;
        return { ...state, lines, turn, phase: turn >= state.totalTurns ? 'final' : 'handoff' };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) =>
    state.phase === 'handoff' || state.phase === 'write'
      ? { actors: [storyAuthor(state)], hiddenFrom: 'non-actors', waitText: 'A história só aparece no final.' }
      : undefined,
  usedContentIds: (state) => [...(state.skipped ?? []), state.opener.id]
};

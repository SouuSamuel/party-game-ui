import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { interleaveTeams, teamName, validTeams } from '../engine/teams';
import { waveWords } from './content';

/**
 * "Mesma Onda": the phone shows a word; each player writes, in secret, the first word that comes to mind.
 * Each player scores 1 point for every other player who wrote the same word (accents and case ignored).
 *
 * Pairs mode: the goal is to think like your partner. A pair that wrote the same word scores 3
 * (in a trio, 3 for each extra member in the biggest matching group).
 */
export type WaveConfig = { rounds: number; teams?: string[][] };
export type WavePhase = 'intro' | 'handoff' | 'write' | 'reveal' | 'final';

export type WaveState = Reserve<{ id: string; word: string }> & {
  config: WaveConfig;
  players: string[];
  /** Pairs mode only. */
  teams?: string[][];
  prompts: Array<{ id: string; word: string }>;
  round: number;
  phase: WavePhase;
  turn: number;
  answers: Record<string, string>;
  gained: Record<string, number>;
  ledger: ScoreLedger;
};

export type WaveAction = NeutralSkip | { type: 'START' } | { type: 'READY' } | { type: 'ANSWER'; text: string } | { type: 'NEXT' };

export const WAVE_MIN_PLAYERS = 3;
export const PAIR_MATCH_POINTS = 3;

export function normalizeAnswer(text: string) {
  const key = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const equivalents: Record<string, string> = { tv: "televisao", smartphone: "celular", pc: "computador", refri: "refrigerante", whats: "whatsapp", zap: "whatsapp", "wi fi": "wifi", "video game": "videogame" };
  return Object.prototype.hasOwnProperty.call(equivalents, key) ? equivalents[key] : key;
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
    const teams = validTeams(config.teams, players);
    const deck = plannedDeck(allPrompts, count, options.random, options.excludeContentIds);
    return {
      config: { rounds: count, teams },
      players: teams ? interleaveTeams(teams) : [...players],
      teams,
      prompts: deck.items, reserve: deck.reserve, skipped: deck.skipped,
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
      case 'SKIP_CONTENT': {
        if (!(state.phase === 'intro')) return state;
        const next = replaceContent(state.prompts, state.round, state, action.id, item => item.id);
        return next ? { ...state, prompts: next.items, reserve: next.reserve, skipped: next.skipped } : state;
      }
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
        const gained = scoreWave(answers, state.teams);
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
  turn: (state) =>
    (state.phase === 'handoff' || state.phase === 'write') && state.players[state.turn]
      ? { actors: [state.players[state.turn]], hiddenFrom: 'non-actors', waitText: 'Cada um escreve em segredo.' }
      : undefined,
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.prompts.map((prompt) => prompt.id)]
};

/** Points per scoring unit: players in solo, pair names in pairs mode. */
export function scoreWave(answers: Record<string, string>, teams?: readonly (readonly string[])[]) {
  const gained: Record<string, number> = {};
  if (teams) {
    for (const team of teams) {
      const teamAnswers = Object.fromEntries(team.filter((member) => answers[member] !== undefined).map((member) => [member, answers[member]]));
      const biggest = groupAnswers(teamAnswers)[0]?.players.length ?? 0;
      gained[teamName(team)] = Math.max(0, biggest - 1) * PAIR_MATCH_POINTS;
    }
    return gained;
  }
  for (const group of groupAnswers(answers)) for (const name of group.players) gained[name] = group.players.length - 1;
  return gained;
}

export function waveScoreIds(state: Pick<WaveState, 'players' | 'teams'>) {
  return state.teams ? state.teams.map(teamName) : state.players;
}

export function waveRanking(state: WaveState) {
  return ranking(state.ledger, waveScoreIds(state));
}

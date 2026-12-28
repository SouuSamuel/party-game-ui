import test from 'node:test';
import { rankingModule } from '../src/games/ranking/state';
import { doubtModule } from '../src/games/writing/doubt';
import { doubtCategories, doubtChallenges, doubtTopics } from '../src/games/writing/content';
import { battleModule } from '../src/games/writing/battle';
import { normalizeAnswer } from '../src/games/writing/wave';
import { mostLikelyModule } from '../src/games/most-likely/state';
import { whoAmIModule, currentIdentity } from '../src/games/who-am-i/state';
import { hiddenQuestionModule, hiddenQuestions, currentValue } from '../src/games/hidden-question/state';
import { songEmojiModule } from '../src/games/music/state';
import { buildTeamModule, teamPools, balance, currentTeam, emptySlots, roster } from '../src/games/build-team/state';
import { wordPairs } from '../src/games/impostor/pairs';

function check(value: unknown, message: string) {
  if (!value) throw Error(message);
}
const names = ['Ana', 'Bia', 'Caio'];

test('group ranking respects ties and gives two participants shared agreement points', () => {
  const asc = [0, 1, 2, 3, 4], desc = [...asc].reverse();
  for (const orders of [[asc, asc, desc], [asc, desc], [asc, asc]]) {
    let state = rankingModule.createInitialState({ rounds: 1, group: true, categories: [] }, names.slice(0, orders.length));
    state = rankingModule.applyAction(state, { type: 'START' });
    for (const order of orders) {
      state = rankingModule.applyAction(state, { type: 'READY' });
      state = rankingModule.applyAction(state, { type: 'SUBMIT', order });
    }
    check(state.gained.Ana === (orders[1] === asc ? 10 : 0), 'unexpected agreement');
    if (orders.length === 3) check(state.gained.Caio === 0, 'reversed order');
    else check(state.gained.Ana === state.gained.Bia, 'shared score');
  }
});

test('every doubt theme has distinct challenges and replacements in the same theme', () => {
  check(new Set(doubtChallenges).size === doubtChallenges.length, 'duplicate challenge');
  for (const topic of doubtCategories) {
    let s = doubtModule.createInitialState({ topic, rounds: 10, seconds: 30 }, names);
    const first = s.challenges[0].id;
    s = doubtModule.applyAction(s, { type: 'SKIP_CHALLENGE', challengeId: first });
    check(s.challenges.length === 10 && s.challenges[0].id !== first, topic);
    check([...s.challenges, ...(s.reserveChallenges ?? [])].every(c => doubtTopics[doubtChallenges.indexOf(c.text)] === topic), topic);
  }
  check(wordPairs.every(([a,b]) => a !== b), 'secret pairs');
});

test('skips preserve the current participant, scoring and number of turns', () => {
  const s = whoAmIModule.createInitialState({ seconds: 60, turnsPerPlayer: 1, categories: ['Animal'] }, names);
  const playing = whoAmIModule.applyAction(s, { type: 'START', now: 1 });
  const skipped = whoAmIModule.applyAction(playing, { type: 'SKIP', now: 2, id: currentIdentity(playing).id });
  check(currentIdentity(playing).id !== currentIdentity(skipped).id && skipped.turn === 0 && !skipped.ledger.length, 'identity');
  const q = mostLikelyModule.createInitialState({ rounds: 6, categories: [], mode: 'quick' }, names);
  const next = mostLikelyModule.applyAction(q, { type: 'SKIP', id: q.prompts[q.round].id });
  check(next.round === 0 && q.prompts[0].id !== next.prompts[0].id && next.prompts.length === 6, 'question');
});

test('trick switch, proportional scores and music filters work for full groups', () => {
  check(hiddenQuestions.some(q => q.trick), 'missing tricks');
  const s = hiddenQuestionModule.createInitialState({ mode: 'typed', rotations: 3, earlyGuess: true, tricks: false, proportional: true }, names);
  check(s.items.every(q => !q.trick) && currentValue(s) === 5, 'standard questions');
  const m = songEmojiModule.createInitialState({ turnsEach: 5, seconds: 30, filters: ['Gênero: Gospel'] }, names);
  check(m.items.length === 15 && m.items.every(i => i.opening === 'Gênero: Gospel'), 'gospel');
  const battle = battleModule.createInitialState({ rounds: 5, categoriesPerRound: 5, seconds: 60, simple: true }, names);
  check(new Set(battle.rounds.flatMap(r => r.categories)).size === 25, 'variety');
  check(normalizeAnswer('TV') === normalizeAnswer('Televisão'), 'wave');
});

test('team variants finish across rosters, simultaneous draws match and spending stays within budget', () => {
  for (const pool of teamPools) for (const variant of ['Clássico','Mesmo sorteio','Trocas','Orçamento','Voto coletivo']) {
    const voters = variant === 'Voto coletivo' ? names : undefined;
    let s = buildTeamModule.createInitialState({ pool, variant, voters, rerolls: 2 }, voters ? names.slice(0,1) : names, { random: () => 0.314 });
    const step = (action: Parameters<typeof buildTeamModule.applyAction>[1]) => { s = buildTeamModule.applyAction(s, action); };
    for (const team of s.players) {
      step({ type: 'SPIN_COACH' });
      step({ type: 'FORMATION', formation: s.teams[team].coach!.formation });
    }
    for (let i = 0; i < 11; i++) {
      const drawn = new Set();
      for (const team of s.players) {
        step({ type: 'SPIN' });
        check(team === currentTeam(s) && s.current, variant + pool);
        drawn.add(s.current!.id);
        if (variant !== 'Orçamento') check(roster(pool).some(p => p.id === s.current?.id), 'pool');
        const slot = emptySlots(s.teams[team])[0];
        for (let j = 0; j < (voters?.length ?? 1); j++) step({ type: 'PLACE', slot });
        if (variant === 'Orçamento') check(balance(s.teams[team]) >= 0, 'budget');
      }
      if (variant === 'Mesmo sorteio') check(drawn.size === 1, 'same player');
    }
    check(s.phase === 'lineups', variant);
    if (variant === 'Trocas' && pool === 'Todos') {
      const old = s.teams.Ana.lineup[0]?.id;
      step({ type: 'OFFER', from: 'Ana', to: 'Bia', give: 0, take: 0 });
      step({ type: 'RESPOND', accept: true });
      check(s.teams.Bia.lineup[0]?.id === old && s.tradeDone, 'trade');
    }
  }
});

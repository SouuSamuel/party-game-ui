import { MatchCelebration } from './game';
import { SimilarGames } from './SimilarGames';
import { usePlayedGame } from '../hooks/useDiscovery';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAnonymousIdentity } from '../config/firebase';
import { AppButton, AppHeader, AppScreen, Card, Chip, EmptyState, ScorePill, TimerBadge } from '../components/ui';
import { createActionId } from '../games/online/types';
import { normalizeGameId } from '../games/registry';
import { getOnlineRoomService } from '../online/firebase';
import type { OnlineGameAction, OnlineRoomSnapshot } from '../online/types';
import { fonts, spacing, typography, useAppTheme } from '../styles/theme';

type NoteState = {
  stage: 'reveal' | 'guess' | 'roundResult' | 'gameOver';
  round: number;
  roundsCount: number;
  pairs: Array<[string, string]>;
  revealedByPair: Record<number, boolean>;
  guesses: Record<number, number>;
  results: Array<{ pairs: Array<{ pairIndex: number; note: number; guess: number; correct: boolean }> }>;
  scores: Record<string, number>;
  winnerUids: string[];
};

type NotePrivate = { notesByPair?: Record<number, number> };

type CharadesState = {
  stage: 'ROUND_READY' | 'ACTIVE_ROUND' | 'ROUND_SUMMARY' | 'GAME_OVER';
  participants: Array<{ uid: string; name: string; score: number }>;
  activeParticipantIndex: number;
  currentRound: number;
  timeLeft: number;
  endsAt?: number;
  turnItems: Array<{ term: string; points: number; result: 'correct' | 'skipped' }>;
  turnScore: number;
  winnerUids: string[];
  message?: string;
};

type CharadesPrivate = { currentTerm?: { term: string; points: number; difficulty: string } };

type ImpostorState = {
  stage: 'settings' | 'reveal' | 'discussion' | 'vote' | 'result';
  players: Array<{ uid: string; name: string }>;
  generation?: number;
  hintEnabled: boolean;
  currentRevealIndex: number;
  votesByVoter: Record<string, string>;
  result?: { impostorName: string; word: string; voteLeaders: string[]; crowdFoundImpostor: boolean };
};

type ImpostorPrivate = { generation?: number; pairedWord?: string; role?: 'impostor' | 'civilian'; word?: string; hint?: string };

type ContactState = {
  stage: 'selectMaster' | 'control' | 'finished';
  players: Array<{ uid: string; name: string }>;
  masterUid?: string;
  maskedWord: string;
  answer?: string;
};

type ContactPrivate = { secretWord?: string };

type PhraseState = {
  stage: 'setup' | 'playing' | 'finished';
  players: Array<{ uid: string; name: string }>;
  guesserUid?: string;
  clockOwnerUid?: string;
  timeLimit: number;
  timeLeft: number;
  endsAt?: number;
  score: number;
  skipped?: number;
  correctWords: string[];
};

type PhrasePrivate = { currentWord?: { category: string; word: string } };

function asRecord(value: unknown) {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function playerName(snapshot: OnlineRoomSnapshot | undefined, uid: string) {
  return snapshot?.participants.find((participant) => participant.uid === uid)?.name ?? 'Jogador';
}

/** The running timer of Mímica or Frase Cortada, if any, and whether this phone owns it. */
function timedTurn(snapshot: OnlineRoomSnapshot | undefined, uid: string) {
  const gameState = snapshot?.room.gameState;
  const none = { running: false, ownsClock: false, endsAt: undefined as number | undefined, timeLeft: 0 };
  if (!gameState || !uid) return none;
  const currentGameId = normalizeGameId(String(gameState.gameId));
  if (currentGameId === 'mimica') {
    const state = gameState.publicState as CharadesState;
    const running = state.stage === 'ACTIVE_ROUND';
    return { running, ownsClock: state.participants[state.activeParticipantIndex]?.uid === uid, endsAt: running ? state.endsAt : undefined, timeLeft: state.timeLeft };
  }
  if (currentGameId === 'frase') {
    const state = gameState.publicState as PhraseState;
    const running = state.stage === 'playing';
    return { running, ownsClock: state.clockOwnerUid === uid, endsAt: running ? state.endsAt : undefined, timeLeft: state.timeLeft };
  }
  return none;
}

/** Online mode of the 5 original games (Mímica, Contato, Adivinhe a Nota, Impostor, Frase Cortada). */
export function LegacyOnlineGame() {
  const theme = useAppTheme();
  const params = useLocalSearchParams();
  const roomId = String(params.roomId ?? '');
  const playerNameParam = String(params.playerName ?? '');
  const [uid, setUid] = useState('');
  const [snapshot, setSnapshot] = useState<OnlineRoomSnapshot>();
  const [privateState, setPrivateState] = useState<unknown>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const service = useMemo(() => getOnlineRoomService(), []);
  const isHost = snapshot?.room.hostUid === uid;
  const gameId = normalizeGameId(String(snapshot?.room.gameState?.gameId ?? snapshot?.room.selectedGameId ?? 'nota'));
  const sequence = snapshot?.room.gameState?.sequence ?? 0;
  const secureId = snapshot?.room.gameState?.secureId;
  const publicState = snapshot?.room.gameState?.publicState;
  const stage = asRecord(publicState).stage;
  usePlayedGame(gameId, Boolean(uid && publicState && !['settings','setup','selectMaster'].includes(String(stage))));

  useEffect(() => {
    void getAnonymousIdentity().then((identity) => setUid(identity.uid));
  }, []);

  useEffect(() => {
    if (!roomId) return undefined;
    return service.watchRoom(roomId, setSnapshot);
  }, [roomId, service]);

  useEffect(() => {
    if (!roomId || !uid || !snapshot?.room.gameState) return undefined;
    setPrivateState(undefined);
    return service.watchPrivateState(roomId, uid, setPrivateState, secureId);
  }, [roomId, service, uid, secureId, Boolean(snapshot?.room.gameState)]);

  async function send(type: string, payload?: Record<string, unknown>) {
    if (!uid || busy) return;
    setBusy(true);
    setMessage('');
    const action: OnlineGameAction = { id: createActionId(uid, type), uid, type, payload, expectedSequence: sequence, secureId };
    try {
      const result = await service.sendGameAction(roomId, action);
      if (!result.ok) setMessage(result.message);
    } catch { setMessage('Sem conexão. Tente novamente.'); }
    finally { setBusy(false); }
  }

  // Timed games count down from `endsAt` on every phone. Only the phone that owns the clock tells
  // the room when time is up, so taps never collide with a per-second timer write.
  const timed = timedTurn(snapshot, uid);
  const [now, setNow] = useState(() => Date.now());
  const expiredSentRef = useRef<{ endsAt: number; at: number } | undefined>(undefined);
  useEffect(() => {
    if (!timed.running) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [timed.running]);
  const secondsLeft = timed.endsAt ? Math.max(0, Math.ceil((timed.endsAt - now) / 1000)) : timed.timeLeft;

  useEffect(() => {
    if (!timed.running || !timed.ownsClock || !timed.endsAt || secondsLeft > 0 || busy) return;
    const last = expiredSentRef.current;
    // Retry every 2 s in case the first message did not go through.
    if (last && last.endsAt === timed.endsAt && now - last.at < 2000) return;
    expiredSentRef.current = { endsAt: timed.endsAt, at: now };
    void send('TICK', { expired: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, now, secondsLeft, timed.endsAt, timed.ownsClock, timed.running]);

  if (!snapshot || !snapshot.room.gameState) {
    return (
      <AppScreen>
        <SafeAreaView style={styles.safe}>
          <EmptyState title="Sincronizando partida" description="Buscando estado compartilhado e dados privados." icon="sync-outline" />
        </SafeAreaView>
      </AppScreen>
    );
  }

  function shell(title: string, children: ReactNode) {
    return (
      <AppScreen variant="soft">
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.content}>
            <AppHeader title={title} eyebrow="Online" icon="globe-outline" onBack={() => router.back()} />
            {message ? <Text style={[styles.error, { color: theme.colors.danger }]}>{message}</Text> : null}
            {children}
            {['gameOver','GAME_OVER','result','finished'].includes(String(stage)) ? <>
              <SimilarGames gameId={gameId} playerCount={snapshot?.participants.filter(p => p.status !== 'left').length} onlineMode showBack={false} />
              <AppButton label="Voltar à sala" icon="arrow-back-outline" variant="ghost" onPress={() => router.back()} />
            </> : null}
          </ScrollView>
        </SafeAreaView>
      </AppScreen>
    );
  }

  function renderNote() {
    const state = publicState as NoteState;
    const mine = privateState as NotePrivate | undefined;
    if (state.stage === 'gameOver') {
      return shell('Adivinhe a Nota', (
        <>
          <Card style={styles.center}>
            <Ionicons name="trophy-outline" size={34} color={theme.colors.accent} />
            <Text style={[styles.bigTitle, { color: theme.colors.text }]}>{state.winnerUids.map((winnerUid) => playerName(snapshot, winnerUid)).join(', ')}</Text>
          </Card>
          <ScoreGrid scores={state.scores} snapshot={snapshot} />
        </>
      ));
    }
    if (state.stage === 'reveal') {
      return shell('Notas secretas', (
        <>
          <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>Rodada {state.round} de {state.roundsCount}</Text>
          {state.pairs.map((pair, pairIndex) => {
            const note = mine?.notesByPair?.[pairIndex];
            return (
              <Card key={pairIndex} style={styles.stack}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Dupla {pairIndex + 1}</Text>
                <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>{pair.map((pairUid) => playerName(snapshot, pairUid)).join(' + ')}</Text>
                {note !== undefined && state.revealedByPair[pairIndex] ? <Text style={[styles.secret, { color: theme.colors.text }]}>{note}</Text> : <Text style={[styles.caption, { color: theme.colors.muted }]}>Nota privada</Text>}
                {note !== undefined ? <AppButton label={state.revealedByPair[pairIndex] ? 'Esconder nota' : 'Revelar minha nota'} icon="eye-outline" variant="secondary" disabled={busy} onPress={() => send(state.revealedByPair[pairIndex] ? 'HIDE_NOTE' : 'REVEAL_NOTE', { pairIndex })} /> : null}
              </Card>
            );
          })}
          {isHost ? <AppButton label="Hora de adivinhar" icon="arrow-forward-outline" disabled={busy} onPress={() => send('GO_TO_GUESSES')} /> : <EmptyState title="Aguardando anfitriao" description="O anfitriao avanca para os palpites." />}
        </>
      ));
    }
    if (state.stage === 'guess') {
      return shell('Tentativas', (
        <>
          {state.pairs.map((pair, pairIndex) => (
            <Card key={pairIndex} style={styles.stack}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Dupla {pairIndex + 1}</Text>
              <View style={styles.noteGrid}>
                {Array.from({ length: 11 }, (_, note) => (
                  <Pressable key={note} disabled={busy || !pair.includes(uid)} onPress={() => send('SUBMIT_GUESS', { pairIndex, guess: note })} style={[styles.noteButton, { borderColor: state.guesses[pairIndex] === note ? theme.colors.accent : theme.colors.border, backgroundColor: state.guesses[pairIndex] === note ? theme.colors.accentSoft : theme.colors.surfaceStrong }]}>
                    <Text style={[styles.noteText, { color: theme.colors.text }]}>{note}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          ))}
          {isHost ? <AppButton label="Ver resultado" icon="checkmark-done-outline" disabled={busy} onPress={() => send('FINISH_ROUND')} /> : null}
        </>
      ));
    }
    return shell('Resultado da rodada', (
      <>
        {(state.results[state.results.length - 1]?.pairs ?? []).map((result) => (
          <Card key={result.pairIndex} style={styles.row}>
            <Ionicons name={result.correct ? 'checkmark-circle-outline' : 'close-circle-outline'} size={22} color={result.correct ? theme.colors.accent : theme.colors.danger} />
            <Text style={[styles.body, { color: theme.colors.text }]}>Dupla {result.pairIndex + 1}: nota {result.note}, palpite {result.guess}</Text>
          </Card>
        ))}
        <ScoreGrid scores={state.scores} snapshot={snapshot} />
        {isHost ? <AppButton label={state.round >= state.roundsCount ? 'Finalizar partida' : 'Proxima rodada'} icon="arrow-forward-outline" disabled={busy} onPress={() => send('NEXT_ROUND')} /> : null}
      </>
    ));
  }

  function renderCharades() {
    const state = publicState as CharadesState;
    const mine = privateState as CharadesPrivate | undefined;
    const active = state.participants[state.activeParticipantIndex];
    const isActive = active?.uid === uid;
    return shell('Mimica', (
      <>
        <Card style={styles.center}>
          <Text style={[styles.caption, { color: theme.colors.muted }]}>Vez de</Text>
          <Text style={[styles.bigTitle, { color: theme.colors.text }]}>{active?.name}</Text>
          {state.stage === 'ACTIVE_ROUND' ? <TimerBadge seconds={secondsLeft} urgent={secondsLeft <= 10} /> : null}
        </Card>
        {state.stage === 'ROUND_READY' && isActive ? <AppButton label="Comecar turno" icon="timer-outline" disabled={busy} onPress={() => send('START_TURN')} /> : null}
        {state.stage === 'ACTIVE_ROUND' && isActive ? (
          <>
            <Card style={styles.center}>
              <Text style={[styles.secret, { color: theme.colors.text }]}>{mine?.currentTerm?.term ?? 'Carregando palavra'}</Text>
              <Chip label={`${mine?.currentTerm?.points ?? 0} pts`} selected />
            </Card>
            <AppButton label="Acertou" icon="checkmark-outline" disabled={busy} onPress={() => send('CORRECT')} />
            <AppButton label="Pular" icon="play-skip-forward-outline" variant="secondary" disabled={busy} onPress={() => send('SKIP')} />
            <AppButton label="Encerrar turno" icon="stop-outline" variant="secondary" disabled={busy} onPress={() => send('END_TURN')} />
          </>
        ) : null}
        {state.stage === 'ROUND_SUMMARY' ? (
          <>
            <Card style={styles.stack}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Resumo do turno: {state.turnScore} pts</Text>
              {state.turnItems.map((item) => <Text key={`${item.term}-${item.result}`} style={[styles.caption, { color: theme.colors.mutedStrong }]}>{item.result === 'correct' ? '+' : '0'} {item.term}</Text>)}
            </Card>
            {isActive ? <AppButton label="Proximo turno" icon="arrow-forward-outline" disabled={busy} onPress={() => send('NEXT_TURN')} /> : null}
          </>
        ) : null}
        {state.stage === 'GAME_OVER' ? <Card style={styles.center}><Text style={[styles.bigTitle, { color: theme.colors.text }]}>Fim de jogo</Text></Card> : null}
        <View style={styles.scoreGrid}>{state.participants.map((participant) => <ScorePill key={participant.uid} label={participant.name} value={participant.score} />)}</View>
      </>
    ));
  }

  function renderImpostor() {
    const state = publicState as ImpostorState;
    const card = privateState as ImpostorPrivate | undefined;
    const mine = (card?.generation ?? 0) === (state.generation ?? 0) ? card : undefined;
    return shell('Impostor', (
      <>
        {state.stage === 'settings' && isHost ? (
          <>
            <AppButton label={state.hintEnabled ? 'Só uma dica • toque para trocar' : 'Palavra parecida • toque para trocar'} icon="bulb-outline" variant="secondary" disabled={busy} onPress={() => send('SET_HINT', { enabled: !state.hintEnabled })} />
            <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>{state.hintEnabled ? "O impostor vê só a categoria e sabe o papel dele." : "Uma pessoa recebe uma palavra diferente sem saber. Ninguém vê o próprio papel."}</Text>
            <AppButton label="Começar revelação" icon="eye-outline" disabled={busy} onPress={() => send('START_REVEAL')} />
          </>
        ) : null}
        {state.stage === 'reveal' ? (
          <Card style={styles.center}>
            <Text style={[styles.caption, { color: theme.colors.muted }]}>Revelacao</Text>
            <Text style={[styles.bigTitle, { color: theme.colors.text }]}>{state.players[state.currentRevealIndex]?.name}</Text>
            {state.players[state.currentRevealIndex]?.uid === uid && mine ? (
              <>
                <Text style={[styles.secret, { color: theme.colors.text }]}>{!state.hintEnabled ? mine?.pairedWord : mine?.role === 'impostor' ? 'Você é o impostor' : mine?.word}</Text>
                {mine?.role === 'impostor' && state.hintEnabled ? <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>{mine.hint}</Text> : null}
                <AppButton label="Ja vi meu papel" icon="checkmark-outline" disabled={busy} onPress={() => send('MARK_REVEALED', { generation: state.generation ?? 0 })} />
              </>
            ) : <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>Aguardando este jogador ver o papel.</Text>}
          </Card>
        ) : null}
        {state.stage === 'reveal' && isHost ? <AppButton label="Trocar palavra e redistribuir cartas" icon="refresh-outline" variant="secondary" disabled={busy} onPress={() => send('SWAP_WORD', { generation: state.generation ?? 0 })} /> : null}
        {state.stage === 'discussion' ? <><EmptyState title="Discussao" description="Conversem e observem quem parece estar fingindo." />{isHost ? <AppButton label="Ir para votacao" icon="checkbox-outline" disabled={busy} onPress={() => send('START_VOTE')} /> : null}</> : null}
        {state.stage === 'vote' ? (
          <>
            {secureId ? <Card style={styles.center}><Text style={[styles.body, {color:theme.colors.text}]}>{Object.keys(state.votesByVoter).length} de {state.players.length} votaram</Text><Text style={[styles.caption,{color:theme.colors.mutedStrong}]}>{state.votesByVoter[uid]?'Voto registrado! Aguarde a galera.':'O resultado aparece quando todos votarem.'}</Text></Card> : null}
            {state.players.filter(player => !secureId || player.uid !== uid).map((player) => <AppButton key={player.uid} label={player.name} icon="person-outline" variant="secondary" disabled={busy || Boolean(state.votesByVoter[uid])} onPress={() => send('CAST_VOTE', { targetUid: player.uid })} />)}
            {isHost ? <AppButton label={secureId?'Encerrar se houver ausentes':'Revelar resultado'} icon="eye-outline" variant="secondary" disabled={busy || Boolean(secureId && (Object.keys(state.votesByVoter).length<2 || state.players.some(p=>!state.votesByVoter[p.uid] && snapshot?.participants.some(s=>s.uid===p.uid&&s.status==='online'&&Date.now()-s.lastSeenAt<=45000))))} onPress={() => send('REVEAL_RESULT')} /> : null}
          </>
        ) : null}
        {state.stage === 'result' && state.result ? <><MatchCelebration title={state.result.crowdFoundImpostor ? 'A galera acertou!' : 'O impostor escapou!'} /><Card style={styles.center}><Text style={[styles.body, { color: theme.colors.text }]}>Impostor: {state.result.impostorName}</Text><Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>Palavra: {state.result.word}</Text></Card></> : null}
      </>
    ));
  }

  function renderContact() {
    const state = publicState as ContactState;
    const mine = privateState as ContactPrivate | undefined;
    const isMaster = state.masterUid === uid;
    return shell('Contato', (
      <>
        {state.stage === 'selectMaster' && isHost ? state.players.map((player) => <AppButton key={player.uid} label={player.name} icon="person-outline" variant="secondary" disabled={busy} onPress={() => send('CHOOSE_MASTER', { masterUid: player.uid })} />) : null}
        {state.stage === 'control' ? (
          <Card style={styles.center}>
            <Text style={[styles.caption, { color: theme.colors.muted }]}>Mestre: {playerName(snapshot, state.masterUid ?? '')}</Text>
            {isMaster ? <Text style={[styles.secret, { color: theme.colors.text }]}>{mine?.secretWord}</Text> : <Text style={[styles.secret, { color: theme.colors.text }]}>{state.maskedWord}</Text>}
            {(isMaster || isHost) ? <><AppButton label="Revelar proxima letra" icon="add-outline" disabled={busy} onPress={() => send('REVEAL_NEXT')} /><AppButton label="Mostrar resposta" icon="eye-outline" variant="secondary" disabled={busy} onPress={() => send('SHOW_ANSWER')} /><AppButton label="Nova palavra" icon="refresh-outline" variant="secondary" disabled={busy} onPress={() => send('NEW_WORD')} /></> : null}
          </Card>
        ) : null}
        {state.stage === 'finished' ? <Card style={styles.center}><Text style={[styles.bigTitle, { color: theme.colors.text }]}>{state.answer}</Text>{(isMaster || isHost) ? <AppButton label="Nova palavra" icon="refresh-outline" disabled={busy} onPress={() => send('NEW_WORD')} /> : null}</Card> : null}
      </>
    ));
  }

  function renderPhrase() {
    const state = publicState as PhraseState;
    const mine = privateState as PhrasePrivate | undefined;
    const isGuesser = state.guesserUid === uid;
    const speakers = state.players.filter(p => p.uid !== state.guesserUid);
    const starter = speakers[(state.score + (state.skipped ?? 0)) % speakers.length];
    return shell('Frase Cortada', (
      <>
        {state.stage === 'setup' && isHost ? (
          <>
            {state.players.map((player) => <AppButton key={player.uid} label={`Adivinhador: ${player.name}`} icon="person-outline" variant="secondary" disabled={busy} onPress={() => send('SET_GUESSER', { guesserUid: player.uid })} />)}
            {[60, 120, 180].map((timeLimit) => <AppButton key={timeLimit} label={`${timeLimit / 60} min`} icon="timer-outline" variant="secondary" disabled={busy} onPress={() => send('SET_TIME', { timeLimit })} />)}
            <AppButton label="Comecar" icon="play-outline" disabled={busy || !state.guesserUid} onPress={() => send('START')} />
          </>
        ) : null}
        {state.stage === 'playing' ? (
          <>
            <Card style={styles.center}>
              <TimerBadge seconds={secondsLeft} urgent={secondsLeft <= 10} />
              <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>Adivinhador: {playerName(snapshot, state.guesserUid ?? '')}</Text>
              {isGuesser ? <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>Ouça a frase que o grupo monta, uma palavra por vez.</Text> : <><Text style={[styles.caption, { color: theme.colors.muted }]}>{mine?.currentWord?.category}</Text><Text style={[styles.secret, { color: theme.colors.text }]}>{mine?.currentWord?.word}</Text><Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>{starter?.name} começa. Uma palavra por pessoa, sem dizer a resposta!</Text></>}
            </Card>
            {!isGuesser ? <><AppButton label="Acertou" icon="checkmark-outline" disabled={busy} onPress={() => send('CORRECT')} /><AppButton label="Pular palavra" icon="play-skip-forward-outline" variant="secondary" disabled={busy} onPress={() => send('SKIP')} /><AppButton label="Finalizar" icon="stop-outline" variant="secondary" disabled={busy} onPress={() => send('FINISH')} /></> : null}
          </>
        ) : null}
        <ScorePill label="Acertos" value={state.score} />
        {state.stage === 'finished' ? <Card style={styles.stack}>{state.correctWords.map((word) => <Text key={word} style={[styles.body, { color: theme.colors.text }]}>{word}</Text>)}</Card> : null}
      </>
    ));
  }

  if (gameId === 'mimica') return renderCharades();
  if (gameId === 'impostor') return renderImpostor();
  if (gameId === 'contato') return renderContact();
  if (gameId === 'frase') return renderPhrase();
  return renderNote();
}

function ScoreGrid({ scores, snapshot }: { scores: Record<string, number>; snapshot?: OnlineRoomSnapshot }) {
  return (
    <View style={styles.scoreGrid}>
      {Object.entries(scores).map(([uid, score]) => <ScorePill key={uid} label={playerName(snapshot, uid)} value={score} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  stack: { gap: spacing.sm },
  center: { alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionTitle: { ...typography.h3 },
  caption: { ...typography.caption },
  body: { ...typography.body, fontFamily: fonts.bold },
  bigTitle: { fontSize: 31, fontFamily: fonts.display, textAlign: 'center', letterSpacing: 0 },
  secret: { fontSize: 36, fontFamily: fonts.display, textAlign: 'center', letterSpacing: 0 },
  error: { ...typography.caption, fontFamily: fonts.display, textAlign: 'center' },
  noteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  noteButton: { width: 48, height: 48, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  noteText: { fontSize: 18, fontFamily: fonts.display },
  scoreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

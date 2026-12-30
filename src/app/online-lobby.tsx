import { similarGames } from '../games/discovery';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clipboard, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAnonymousIdentity } from '../config/firebase';
import { AppButton, AppHeader, AppScreen, Card, Chip, EmptyState } from '../components/ui';
import { SkeletonRows } from '../components/motion';
import { getGameById, getOnlineGames, normalizeGameId } from '../games/registry';
import { getOnlineRoomService } from '../online/firebase';
import type { OnlineGameId, OnlineRoomSnapshot } from '../online/types';
import { useRoomPresence } from '../hooks/useRoomPresence';
import { isEngineOnlineGame, isPresent } from '../online/match/sync';
import { awayReason } from '../online/presence';
import { roomInvite } from '../online/model/roomRules';
import { fonts, spacing, typography, useAppTheme } from '../styles/theme';

export default function OnlineLobbyScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams();
  const roomId = String(params.roomId ?? '');
  const code = String(params.code ?? '');
  const playerName = String(params.playerName ?? '');
  const [snapshot, setSnapshot] = useState<OnlineRoomSnapshot>();
  const [uid, setUid] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState('');
  const [retry, setRetry] = useState(0);
  const service = useMemo(() => getOnlineRoomService(), []);
  const onlineGames = useMemo(() => getOnlineGames(), []);

  const isHost = snapshot?.room.hostUid === uid;
  const inMatch = snapshot?.room.status === 'playing' || snapshot?.room.status === 'finished';
  const [lastGameId, setLastGameId] = useState<OnlineGameId>();
  const [now, setNow] = useState(() => Date.now());
  const selectedGameId = normalizeGameId(String(snapshot?.room.selectedGameId ?? 'nota'));
  const selectedGame = getGameById(selectedGameId);
  const activeCount = snapshot?.participants.filter((participant) => participant.status !== 'left').length ?? 0;
  const startError = activeCount < selectedGame.minPlayers
    ? `${selectedGame.name} precisa de pelo menos ${selectedGame.minPlayers} jogadores.`
    : selectedGame.maxPlayers && activeCount > selectedGame.maxPlayers
      ? `${selectedGame.name} aceita até ${selectedGame.maxPlayers} jogadores.`
      : selectedGame.id === 'nota' && activeCount % 2 !== 0
        ? 'Adivinhe a Nota precisa de um número par de jogadores.'
        : '';
  const canStart = !startError;

  useEffect(() => {
    let active = true;
    void getAnonymousIdentity().then(async (identity) => {
      if (!roomId) return;
      const result = await service.reconnect(roomId, playerName);
      if (!active) return;
      if (!result.ok) setMessage(result.message);
      else setUid(identity.uid);
    }).catch(() => { if (active) setMessage('Não foi possível reconectar. Tente novamente.'); });
    return () => { active = false; };
  }, [playerName, roomId, service, retry]);

  useEffect(() => {
    if (!roomId || !uid) return undefined;
    return service.watchRoom(roomId, setSnapshot, setMessage);
  }, [roomId, service, uid, retry]);

  // The lobby stays open under the game, which reports my presence itself: never do it twice.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );
  useRoomPresence(service, focused ? roomId : '', uid, snapshot);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  // Open the game when a match starts (once per match: coming back from the game keeps you here).
  const lastStatus = useRef<string | undefined>(undefined);
  const status = snapshot?.room.status;
  useEffect(() => {
    if (!status || !uid || snapshot?.connection === 'reconnecting') return;
    if (status === 'playing' && lastStatus.current !== 'playing') { setLastGameId(selectedGameId); openGame(); }
    if (status === 'ended') setMessage('Esta sala foi encerrada.');
    lastStatus.current = status;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, uid, snapshot?.connection]);

  async function copyInvite(text: string, feedback: string) {
    try {
      if (Platform.OS === 'web') await navigator.clipboard.writeText(text);
      else Clipboard.setString(text);
      setInviteFeedback(feedback);
    } catch {
      setInviteFeedback('Não consegui copiar. Selecione o código acima para copiar manualmente.');
    }
  }

  async function shareInvite() {
    const invite = roomInvite(snapshot?.room.code ?? code);
    try {
      if (Platform.OS === 'web') {
        if (navigator.share) await navigator.share({ text: invite });
        else await copyInvite(invite, 'Convite copiado! Envie para a galera.');
      } else await Share.share({ message: invite });
    } catch (error) {
      if ((error as { name?: string })?.name !== 'AbortError') await copyInvite(invite, 'Convite copiado! Envie para a galera.');
    }
  }

  function openGame() {
    router.push({ pathname: '/online-game', params: { roomId, playerName } });
  }

  async function selectGame(gameId: OnlineGameId) {
    setBusy(true);
    setMessage('');
    const result = await service.selectGame(roomId, gameId);
    if (!result.ok) setMessage(result.message);
    setBusy(false);
  }

  async function startGame() {
    setBusy(true);
    setMessage('');
    try {
      const result = isEngineOnlineGame(selectedGameId)
        ? await service.startMatch(roomId, selectedGameId)
        : await service.startGame(roomId, selectedGameId, selectedGameId === 'nota' ? { roundsCount: 3 } : undefined);
      if (!result.ok) setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível começar.');
    }
    setBusy(false);
  }

  async function endMatch() {
    setBusy(true);
    setMessage('');
    const result = await service.backToLobby(roomId);
    if (!result.ok) setMessage(result.message);
    setBusy(false);
  }

  async function leaveRoom() {
    await service.leaveRoom(roomId);
    router.replace('/online');
  }

  async function endRoom() {
    setBusy(true);
    const result = await service.endRoom(roomId);
    if (!result.ok) setMessage(result.message);
    setBusy(false);
  }

  if (!snapshot) {
    return (
      <AppScreen>
        <SafeAreaView style={styles.safe}>
          <EmptyState title="Conectando à sala" description="Buscando participantes e estado da sala em tempo real." icon="sync-outline" />
          <Card style={styles.loadingCard}>
            <SkeletonRows rows={4} label="Conectando à sala" />
          </Card>
          {message ? <Text style={[styles.error, { color: theme.colors.danger }]}>{message}</Text> : null}
          <AppButton label="Tentar novamente" variant="secondary" onPress={() => { setMessage(''); setRetry(value => value + 1); }} />
          <AppButton label="Voltar" variant="ghost" onPress={() => router.replace('/online')} />
        </SafeAreaView>
      </AppScreen>
    );
  }

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <AppHeader title="Sala da Galera" eyebrow={`Código ${code || snapshot.room.code}`} icon="globe-outline" onBack={leaveRoom} description="Passe o código para a galera. Cada pessoa joga no próprio celular com internet." />

          <Card style={styles.codeCard}>
            <Text selectable style={[styles.code, { color: theme.colors.text }]}>{snapshot.room.code}</Text>
            <Chip label={isHost ? 'Você é o anfitrião' : 'Aguardando o anfitrião'} selected={isHost} />
            <View style={styles.inviteButtons}>
              <AppButton label="Copiar código" icon="copy-outline" variant="secondary" onPress={() => copyInvite(snapshot.room.code, 'Código copiado!')} />
              <AppButton label="Compartilhar convite" icon="share-social-outline" onPress={shareInvite} />
            </View>
            {inviteFeedback ? <Text accessibilityLiveRegion="polite" style={[styles.caption, { color: theme.colors.mutedStrong }]}>{inviteFeedback}</Text> : null}
            <Chip label={snapshot.connection === 'reconnecting' ? 'Reconectando…' : 'Sala conectada'} selected={snapshot.connection !== 'reconnecting'} />
          </Card>

          <Card style={styles.stack}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Participantes</Text>
            {[...snapshot.participants].sort((a, b) => a.joinedAt - b.joinedAt).map((participant) => {
              const host = participant.uid === snapshot.room.hostUid;
              const present = isPresent(participant, now);
              const away = awayReason(participant) === 'dropped' ? 'Caiu' : 'Ausente';
              return (
                <View key={participant.uid} style={styles.participantRow}>
                  <Ionicons name={host ? 'star-outline' : 'person-outline'} size={20} color={host ? theme.colors.accent : theme.colors.muted} />
                  <Text style={[styles.participantName, { color: theme.colors.text }]}>{participant.uid === uid ? `${participant.name} (você)` : participant.name}</Text>
                  <Chip label={present ? (host ? 'Anfitrião' : 'Online') : away} selected={present} />
                </View>
              );
            })}
          </Card>

          {inMatch ? (
            <Card style={styles.stack}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{`Partida em andamento: ${selectedGame.name}`}</Text>
              <AppButton label="Voltar para a partida" icon="play-outline" onPress={openGame} />
              {isHost ? <AppButton label="Encerrar partida e escolher outro jogo" icon="stop-circle-outline" variant="secondary" disabled={busy} onPress={endMatch} /> : null}
            </Card>
          ) : null}

          {!inMatch && lastGameId ? (
            <Card style={styles.stack}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Que tal jogar também?</Text>
              {similarGames(normalizeGameId(lastGameId), activeCount, 'online').map(game => (
                <AppButton key={game.id} label={game.name} variant={selectedGameId === game.id ? 'primary' : 'secondary'} disabled={!isHost || busy} onPress={() => selectGame(game.id)} />
              ))}
            </Card>
          ) : null}
          {!inMatch ? (
          <Card style={styles.stack}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{isHost ? 'Escolha o jogo' : 'Jogo escolhido'}</Text>
            {onlineGames.map((game) => (
              <Pressable key={game.id} disabled={!isHost || busy} onPress={() => selectGame(game.id)}>
                <View style={[styles.gameRow, selectedGameId === game.id && { borderColor: theme.colors.accent, backgroundColor: theme.colors.accentSoft }]}>
                  <Ionicons name={game.icon} size={22} color={theme.colors.accent} />
                  <View style={styles.flex}>
                    <Text style={[styles.participantName, { color: theme.colors.text }]}>{game.name}</Text>
                    <Text style={[styles.caption, { color: theme.colors.mutedStrong }]}>{game.description}</Text>
                  </View>
                  <Chip label={`${game.minPlayers}–${Math.min(game.maxPlayers ?? snapshot.room.maxParticipants, snapshot.room.maxParticipants)}`} selected={selectedGameId === game.id} />
                </View>
              </Pressable>
            ))}
          </Card>
          ) : null}

          {message ? <Text style={[styles.error, { color: theme.colors.danger }]}>{message}</Text> : null}

          {inMatch ? null : isHost ? (
            <>
              <AppButton label={`Começar ${selectedGame.shortName}`} icon="play-outline" disabled={busy || !canStart} onPress={startGame} />
              {!canStart ? <Text style={[styles.error, { color: theme.colors.mutedStrong }]}>{startError}</Text> : null}
              <AppButton label="Encerrar sala" icon="close-circle-outline" variant="danger" disabled={busy} onPress={endRoom} />
            </>
          ) : (
            <EmptyState title="Aguardando o anfitrião" description="Quando ele começar, o jogo abre sozinho no seu celular." icon="hourglass-outline" />
          )}
          <AppButton label="Sair da sala" icon="exit-outline" variant="secondary" disabled={busy} onPress={leaveRoom} />
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  loadingCard: { marginTop: spacing.md },
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  stack: { gap: spacing.sm },
  codeCard: { alignItems: 'center', gap: spacing.sm },
  inviteButtons: { alignSelf: 'stretch', gap: spacing.xs },
  code: { fontSize: 42, fontFamily: fonts.display, letterSpacing: 0 },
  sectionTitle: { ...typography.h3 },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  participantName: { ...typography.body, flex: 1, fontFamily: fonts.display },
  gameRow: { minHeight: 74, borderWidth: 1, borderColor: 'transparent', borderRadius: 16, padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  caption: { ...typography.caption },
  flex: { flex: 1 },
  error: { ...typography.caption, fontFamily: fonts.display, textAlign: 'center' },
});

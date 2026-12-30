import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppButton, EmptyState, GameScreen } from '../components/ui';
import { LegacyOnlineGame } from '../components/LegacyOnlineGame';
import { PresenceToast } from '../components/PresenceToast';
import { getAnonymousIdentity } from '../config/firebase';
import { normalizeGameId } from '../games/registry';
import { useRoomPresence } from '../hooks/useRoomPresence';
import { getOnlineRoomService } from '../online/firebase';
import { OnlineMatchProvider } from '../online/match/OnlineMatchContext';
import { onlineMatchScreens } from '../online/match/screens';
import { normalizeMatch, sameMatch, type OnlineMatch } from '../online/match/sync';
import type { OnlineRoomSnapshot } from '../online/types';

function backToLobby(roomId: string, playerName: string) {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/online-lobby', params: { roomId, playerName } });
}

export default function OnlineGameScreen() {
  const params = useLocalSearchParams();
  const roomId = String(params.roomId ?? '');
  const playerName = String(params.playerName ?? '');
  const service = useMemo(() => getOnlineRoomService(), []);
  const [uid, setUid] = useState('');
  const [snapshot, setSnapshot] = useState<OnlineRoomSnapshot>();
  const [connectionError, setConnectionError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    void getAnonymousIdentity().then((identity) => setUid(identity.uid)).catch(() => setConnectionError('Não foi possível conectar à sala.'));
  }, [retry]);

  useEffect(() => {
    if (!roomId || !uid) return undefined;
    return service.watchRoom(roomId, (next) => { setSnapshot(next); setConnectionError(''); }, setConnectionError);
  }, [roomId, service, uid, retry]);

  useRoomPresence(service, roomId, uid, snapshot);

  // Presence and heartbeats update the snapshot often; the game screen only re-renders when the match changes.
  const rawMatch = snapshot?.room.match;
  const selectedGameId = snapshot?.room.selectedGameId;
  const matchRef = useRef<OnlineMatch | undefined>(undefined);
  const match = useMemo(() => {
    const next = normalizeMatch(rawMatch, normalizeGameId(String(selectedGameId)));
    if (next && matchRef.current && sameMatch(matchRef.current, next)) return matchRef.current;
    matchRef.current = next;
    return next;
  }, [rawMatch, selectedGameId]);
  const Screen = match ? onlineMatchScreens[match.gameId] : undefined;
  const screen = useMemo(() => (Screen ? <Screen /> : null), [Screen]);

  const status = snapshot?.room.status;
  useEffect(() => {
    // The host ended the match: everyone goes back to the lobby.
    if (status === 'lobby' || status === 'waiting' || status === 'configuring') backToLobby(roomId, playerName);
  }, [playerName, roomId, status]);

  if (!snapshot || !uid || connectionError) {
    return (
      <GameScreen center>
        <EmptyState title={connectionError ? 'Conexão interrompida' : 'Sincronizando partida'} description={connectionError || 'Buscando a partida da sala.'} icon="sync-outline" />
        <AppButton label="Tentar novamente" variant="secondary" onPress={() => { setConnectionError(''); setRetry(value => value + 1); }} />
        <AppButton label="Voltar à sala" variant="ghost" onPress={() => backToLobby(roomId, playerName)} />
      </GameScreen>
    );
  }

  if (snapshot.room.status === 'ended') {
    return (
      <GameScreen center>
        <EmptyState title="Sala encerrada" description="O anfitrião encerrou esta sala." icon="close-circle-outline" />
        <AppButton label="Voltar" icon="arrow-back-outline" variant="secondary" onPress={() => router.replace('/online')} />
      </GameScreen>
    );
  }

  if (match && Screen) {
    const me = snapshot.participants.find((participant) => participant.uid === uid);
    if (!me) return <GameScreen center><EmptyState title="Você não está na sala" description="Volte para entrar novamente com o código." icon="person-outline" /><AppButton label="Voltar" onPress={() => router.replace('/online')} /></GameScreen>;
    return (
      <View style={{ flex: 1 }}>
        <OnlineMatchProvider
          key={`${roomId}-${match.gameId}-${match.instanceId ?? 'legacy'}`}
          roomId={roomId}
          uid={uid}
          myName={me?.name ?? ''}
          isHost={snapshot.room.hostUid === uid}
          match={match}
          participants={snapshot.participants}
          connection={snapshot.connection}
          service={service}
        >
          {screen}
        </OnlineMatchProvider>
        <PresenceToast participants={snapshot.participants} uid={uid} />
      </View>
    );
  }

  if (snapshot.room.gameState) {
    return (
      <View style={{ flex: 1 }}>
        <LegacyOnlineGame key={snapshot.room.gameState.secureId ?? 'legacy'} />
        <PresenceToast participants={snapshot.participants} uid={uid} />
      </View>
    );
  }

  return (
    <GameScreen center>
      <EmptyState title="Sem partida em andamento" description="Volte à sala para escolher um jogo." icon="hourglass-outline" />
      <AppButton label="Voltar à sala" icon="arrow-back-outline" variant="secondary" onPress={() => backToLobby(roomId, playerName)} />
    </GameScreen>
  );
}

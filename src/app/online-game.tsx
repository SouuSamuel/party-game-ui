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

  useEffect(() => {
    void getAnonymousIdentity().then((identity) => setUid(identity.uid));
  }, []);

  useEffect(() => {
    if (!roomId) return undefined;
    return service.watchRoom(roomId, setSnapshot);
  }, [roomId, service]);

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

  if (!snapshot || !uid) {
    return (
      <GameScreen center>
        <EmptyState title="Sincronizando partida" description="Buscando a partida da sala." icon="sync-outline" />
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
    return (
      <View style={{ flex: 1 }}>
        <OnlineMatchProvider
          key={`${roomId}-${match.gameId}`}
          roomId={roomId}
          uid={uid}
          myName={me?.name ?? playerName}
          isHost={snapshot.room.hostUid === uid}
          match={match}
          participants={snapshot.participants}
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
        <LegacyOnlineGame />
        <PresenceToast participants={snapshot.participants} uid={uid} />
      </View>
    );
  }

  return (
    <GameScreen center>
      <EmptyState title="Sem partida em andamento" description="Volte ao lobby para escolher um jogo." icon="hourglass-outline" />
      <AppButton label="Voltar ao lobby" icon="arrow-back-outline" variant="secondary" onPress={() => backToLobby(roomId, playerName)} />
    </GameScreen>
  );
}

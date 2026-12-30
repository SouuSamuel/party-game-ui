import { getGameById, normalizeGameId } from '../../games/registry';
import type { OnlineCommandResult, OnlineGameId, OnlineParticipant, OnlineRoom } from '../types';

export const DEFAULT_MAX_ONLINE_PARTICIPANTS = 12;

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/[IO10]/g, (match) => ({ I: '1', O: '0', '1': '1', '0': '0' }[match] ?? match));
}

export function generateRoomCode(random = Math.random) {
  let code = '';
  for (let index = 0; index < 6; index += 1) {
    code += alphabet[Math.floor(random() * alphabet.length)];
  }
  return code;
}

export function roomInvite(code: string) {
  return `Bora jogar GroupGames! Abra o aplicativo, toque em Online e entre com o código ${normalizeRoomCode(code)}.`;
}

export function canReconnectRoom(room: OnlineRoom | undefined, participant: OnlineParticipant | undefined): OnlineCommandResult {
  if (!room) return { ok: false, code: 'not-found', message: 'Sala não encontrada.' };
  if (room.status === 'ended') return { ok: false, code: 'ended', message: 'Esta sala foi encerrada.' };
  if (!participant || participant.status === 'left') return { ok: false, code: 'not-participant', message: 'Você saiu desta sala. Entre pelo código novamente.' };
  return { ok: true };
}

export function cleanPlayerName(value: string) {
  return value.trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function canJoinRoom(room: OnlineRoom | undefined, participants: OnlineParticipant[], uid: string, name: string): OnlineCommandResult {
  if (!room) return { ok: false, code: 'not-found', message: 'Sala não encontrada. Confira o código e tente novamente.' };
  if (room.status === 'ended' || room.status === 'finished') return { ok: false, code: 'ended', message: 'Esta sala já foi encerrada.' };
  if ((room.status === 'playing' || room.status === 'configuring') && !participants.some((participant) => participant.uid === uid)) {
    return { ok: false, code: 'already-started', message: 'A partida já começou.' };
  }

  const cleanName = cleanPlayerName(name);
  const duplicateName = participants.some((participant) => participant.uid !== uid && participant.status !== 'left' && participant.name.toLowerCase() === cleanName.toLowerCase());
  if (duplicateName) return { ok: false, code: 'duplicate-name', message: 'Já existe um jogador com esse nome na sala.' };

  const activeCount = participants.filter((participant) => participant.status !== 'left').length;
  const alreadyInside = participants.some((participant) => participant.uid === uid);
  if (!alreadyInside && activeCount >= room.maxParticipants) return { ok: false, code: 'full', message: 'Esta sala está cheia.' };
  return { ok: true };
}

export function assertHost(room: OnlineRoom, uid: string): OnlineCommandResult {
  if (room.hostUid !== uid) return { ok: false, code: 'not-host', message: 'Somente o anfitrião pode fazer isso.' };
  return { ok: true };
}

export function canStartGame(room: OnlineRoom, participants: OnlineParticipant[], uid: string, gameId: OnlineGameId): OnlineCommandResult {
  const host = assertHost(room, uid);
  if (!host.ok) return host;
  if (room.status !== 'lobby' && room.status !== 'waiting' && room.status !== 'configuring') {
    return { ok: false, code: 'invalid-state', message: 'A sala ainda não está pronta para uma nova partida.' };
  }

  const game = getGameById(normalizeGameId(gameId));
  if (!game.supportsOnline) return { ok: false, code: 'invalid-action', message: 'Este jogo online ainda não está disponível.' };

  const activeParticipants = participants.filter((participant) => participant.status !== 'left');
  if (activeParticipants.length < game.minPlayers) return { ok: false, code: 'invalid-state', message: `${game.name} online precisa de pelo menos ${game.minPlayers} jogadores.` };
  if (game.maxPlayers && activeParticipants.length > game.maxPlayers) return { ok: false, code: 'invalid-state', message: `${game.name} online aceita no máximo ${game.maxPlayers} jogadores.` };
  return { ok: true };
}

export function chooseNextHost(participants: OnlineParticipant[], leavingUid: string) {
  return participants.find((participant) => participant.uid !== leavingUid && participant.status !== 'left')?.uid;
}

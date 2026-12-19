import { deepEqual, equal } from 'node:assert/strict';
import test from 'node:test';
import { isPresent, nextHostCandidate } from '../src/online/match/sync';
import { awayReason, createPresenceTracker, PRESENCE_GRACE_MS, presenceNotice, withLivePresence, type LivePresence } from '../src/online/presence';
import type { OnlineParticipant } from '../src/online/types';

const now = 1_000_000;
function player(uid: string, extra: Partial<OnlineParticipant> = {}): OnlineParticipant {
  return { uid, name: uid, isHost: false, status: 'online', joinedAt: 1, lastSeenAt: now, ...extra };
}

test('someone who drops turns off only after the grace time', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let live: Record<string, LivePresence> = {};
  const tracker = createPresenceTracker((next) => { live = next; });
  tracker.update(['ana', 'bia']);
  deepEqual(live, { ana: 'on', bia: 'on' });

  tracker.update(['ana']);
  t.mock.timers.tick(PRESENCE_GRACE_MS - 1);
  equal(live.bia, 'on');
  t.mock.timers.tick(1);
  equal(live.bia, 'off');

  tracker.update(['ana', 'bia']);
  equal(live.bia, 'on', 'coming back is instant');
});

test('a quick reconnect is never reported', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let changes = 0;
  const tracker = createPresenceTracker(() => { changes += 1; });
  tracker.update(['ana']);
  tracker.update([]);
  t.mock.timers.tick(PRESENCE_GRACE_MS - 1);
  tracker.update(['ana']);
  t.mock.timers.tick(PRESENCE_GRACE_MS * 2);
  equal(changes, 1);
});

test('reset and dispose cancel pending drops', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let live: Record<string, LivePresence> = {};
  const tracker = createPresenceTracker((next) => { live = next; });
  tracker.update(['ana']);
  tracker.update([]);
  tracker.reset();
  t.mock.timers.tick(PRESENCE_GRACE_MS);
  deepEqual(live, {});
});

test('live presence wins over the heartbeat; without it the heartbeat decides', () => {
  equal(isPresent(player('ana', { live: 'off' }), now), false);
  equal(isPresent(player('ana', { live: 'on', lastSeenAt: 0 }), now), true);
  equal(isPresent(player('ana', { live: 'on', status: 'offline' }), now), false);
  equal(isPresent(player('ana'), now), true);
  equal(isPresent(player('ana', { lastSeenAt: 0 }), now), false);
});

test('when the host drops, the first to join among those connected takes over', () => {
  const room = [player('host', { joinedAt: 0 }), player('ana', { joinedAt: 1 }), player('bia', { joinedAt: 2 })];
  equal(nextHostCandidate(room, 'host', now), undefined);
  equal(nextHostCandidate(withLivePresence(room, { host: 'off', ana: 'on' }), 'host', now), 'ana');
  equal(nextHostCandidate(withLivePresence(room, { host: 'off', ana: 'off' }), 'host', now), 'bia');
});

test('the room hears about others dropping and coming back, never about me', () => {
  const on = [player('ana', { live: 'on' }), player('bia', { live: 'on' })];
  const dropped = [player('ana', { live: 'off' }), player('bia', { live: 'on' })];
  equal(presenceNotice(on, dropped, 'bia'), 'ana caiu da sala.');
  equal(presenceNotice(on, dropped, 'ana'), undefined);
  equal(presenceNotice(dropped, on, 'bia'), 'ana voltou.');
  equal(presenceNotice(on, [player('ana', { status: 'offline' }), on[1]], 'bia'), 'ana saiu do app.');
  equal(presenceNotice([], on, 'x'), undefined);
  equal(awayReason(player('ana', { status: 'offline', live: 'on' })), 'left-app');
  equal(awayReason(player('ana', { status: 'offline', live: 'off' })), 'dropped', 'left the app and then lost the connection');
  equal(awayReason(player('ana', { status: 'left', live: 'off' })), undefined);
});

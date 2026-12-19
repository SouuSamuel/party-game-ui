import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './ui';
import { presenceNotice } from '../online/presence';
import type { OnlineParticipant } from '../online/types';
import { spacing, useAppTheme } from '../styles/theme';

const VISIBLE_MS = 3500;

/** Online: tells who dropped out of the room and who came back. Never blocks touches. */
export function PresenceToast({ participants, uid }: { participants: OnlineParticipant[]; uid: string }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const before = useRef(participants);
  const [text, setText] = useState<string>();

  useEffect(() => {
    const notice = presenceNotice(before.current, participants, uid);
    before.current = participants;
    if (notice) setText(notice);
  }, [participants, uid]);

  useEffect(() => {
    if (!text) return undefined;
    const timer = setTimeout(() => setText(undefined), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  if (!text) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + spacing.sm }]} accessibilityLiveRegion="polite">
      <View style={[styles.pill, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]}>
        <Ionicons name="wifi-outline" size={16} color={colors.accent} />
        <AppText variant="caption">{text}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});

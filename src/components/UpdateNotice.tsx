import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUpdates } from 'expo-updates';
import { AppButton, AppText } from './ui';
import { changelog } from '../data/changelog';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { downloadNewerUpdate, formatUpdateDate, markUpdateSeen, restartWithUpdate, unseenUpdate, type UpdateInfo } from '../utils/updateInfo';

/**
 * Banner on top of every screen:
 * - "App atualizado em <data>" (with the newest changelog entry) the first time a new update runs;
 * - "Atualização de <data> pronta" with a restart button when a newer one was downloaded while open.
 */
export function UpdateNotice() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [applied, setApplied] = useState<UpdateInfo>();
  const [ready, setReady] = useState<Date>();
  const [expanded, setExpanded] = useState(false);
  const [dismissedReady, setDismissedReady] = useState(false);
  const { isUpdatePending, downloadedUpdate } = useUpdates();

  useEffect(() => {
    // The automatic check at launch may download a newer update while the app is open.
    if (isUpdatePending && !dismissedReady) setReady(downloadedUpdate?.createdAt ?? new Date());
  }, [isUpdatePending, downloadedUpdate, dismissedReady]);

  useEffect(() => {
    let alive = true;
    void unseenUpdate().then((update) => alive && setApplied(update));
    void downloadNewerUpdate().then((date) => alive && setReady(date));
    return () => {
      alive = false;
    };
  }, []);

  if (!applied && !ready) return null;

  const close = () => {
    if (applied) void markUpdateSeen(applied.id);
    setApplied(undefined);
    if (ready) setDismissedReady(true);
    setReady(undefined);
  };
  const news = changelog[0];

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + spacing.sm }]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.accent }]}>
        <View style={styles.row}>
          <Ionicons name={ready ? 'cloud-download-outline' : 'sparkles-outline'} size={22} color={colors.accentText} />
          <View style={styles.flex}>
            <AppText variant="subtitle">{ready ? 'Nova atualização pronta' : 'App atualizado'}</AppText>
            <AppText variant="caption">{ready ? `Versão de ${formatUpdateDate(ready)}` : `Versão de ${formatUpdateDate(applied!.createdAt)}`}</AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" hitSlop={12} onPress={close}>
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>
        {ready ? (
          <AppButton label="Reiniciar e atualizar" icon="refresh-outline" onPress={() => void restartWithUpdate()} />
        ) : news ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setExpanded((value) => !value)}>
              <AppText variant="caption" tone="accent">
                {expanded ? 'Esconder novidades' : 'Ver novidades'}
              </AppText>
            </Pressable>
            {expanded ? news.items.map((item) => <AppText key={item} variant="caption">{`• ${item}`}</AppText>) : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 50 },
  card: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm, elevation: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 }
});

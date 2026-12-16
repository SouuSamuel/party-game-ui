import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Easing, Keyboard, Modal, PanResponder, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './ui';
import { PressableScale } from './motion';
import { avatarStack, hasPlayerName, playerColorIndex, rosterSummary } from '../games/players';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { hapticTap } from '../utils/haptics';
import { bouncy, durations } from '../utils/motion';
import { fonts, radii, spacing, useAppTheme, type AppTheme } from '../styles/theme';

/**
 * Player list editing, built so the keyboard never hides anything:
 * the setup screen shows a compact summary, and tapping it opens a sheet
 * with the name field at the top and the names as chips right below it.
 */

function avatarColors(theme: AppTheme) {
  const { colors } = theme;
  return [colors.accent, colors.cyan, colors.pink, colors.amber, colors.violet, colors.blue, colors.success];
}

export function PlayerAvatar({ name, size = 32, ring }: { name: string; size?: number; ring?: string }) {
  const theme = useAppTheme();
  const palette = avatarColors(theme);
  const background = palette[playerColorIndex(name, palette.length)];
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background },
        ring ? { borderWidth: 2, borderColor: ring } : null
      ]}
    >
      <AppText style={{ color: theme.colors.textDark, fontFamily: fonts.display, fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {name.trim()[0]?.toUpperCase() ?? '?'}
      </AppText>
    </View>
  );
}

/** Compact roster card for the setup screen: overlapping avatars, a short summary and "Editar". */
export function PlayerSummary({ players, onPress }: { players: string[]; onPress: () => void }) {
  const theme = useAppTheme();
  const { colors } = theme;
  const { shown, extra } = avatarStack(players);

  if (players.length === 0) {
    return (
      <PressableScale
        onPress={onPress}
        haptic
        accessibilityRole="button"
        accessibilityLabel="Adicionar jogadores"
        style={[styles.emptySummary, { borderColor: colors.borderStrong }]}
      >
        <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="person-add-outline" size={20} color={colors.accentText} />
        </View>
        <View style={styles.flex}>
          <AppText variant="subtitle">Adicionar jogadores</AppText>
          <AppText variant="caption">A lista fica salva para todos os jogos.</AppText>
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${players.length} jogadores: ${players.join(', ')}. Editar lista`}
      style={styles.summary}
    >
      <View style={styles.stack}>
        {shown.map((player, index) => (
          <View key={`${player}-${index}`} style={index > 0 ? styles.stackOverlap : null}>
            <PlayerAvatar name={player} size={34} ring={colors.surface} />
          </View>
        ))}
        {extra > 0 ? (
          <View style={[styles.avatar, styles.stackOverlap, styles.extra, { backgroundColor: colors.surfaceStrong, borderColor: colors.surface }]}>
            <AppText variant="caption" style={{ color: colors.text, fontFamily: fonts.display }}>{`+${extra}`}</AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="caption" style={styles.flex}>
        {rosterSummary(players)}
      </AppText>
      <AppText style={{ color: colors.accentText, fontFamily: fonts.semibold }}>Editar</AppText>
    </PressableScale>
  );
}

/** A name chip that pops in when it is the one just added. */
function NameChip({ name, isNew, onRemove }: { name: string; isNew: boolean; onRemove: () => void }) {
  const theme = useAppTheme();
  const { colors } = theme;
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(isNew && !reduced ? 0.5 : 1)).current;

  useEffect(() => {
    if (isNew && !reduced) Animated.spring(scale, { toValue: 1, useNativeDriver: true, ...bouncy }).start();
    // Pops once, when it first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[styles.chip, { backgroundColor: colors.surfaceStrong, borderColor: colors.border, opacity: scale.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1] }), transform: [{ scale }] }]}>
      <PlayerAvatar name={name} size={26} />
      <AppText style={styles.chipText}>{name}</AppText>
      <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remover ${name}`} style={styles.chipRemove}>
        <Ionicons name="close" size={16} color={colors.muted} />
      </Pressable>
    </Animated.View>
  );
}

type PlayerSheetProps = {
  visible: boolean;
  players: string[];
  onChange: (players: string[]) => void;
  onClose: () => void;
  /** Shown under the title, e.g. "Mínimo de 3 jogadores". */
  hint?: string;
};

/** Bottom sheet for adding and removing names. The field sits at the top, so the keyboard never covers it or the list. */
export function PlayerSheet({ visible, players, onChange, onClose, hint }: PlayerSheetProps) {
  const theme = useAppTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const inputRef = useRef<TextInput>(null);
  const [mounted, setMounted] = useState(visible);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  // Last removal, so it can be undone for a few seconds.
  const [undo, setUndo] = useState<{ players: string[]; text: string } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      setError('');
      setLastAdded(null);
      setConfirmClear(false);
      setUndo(null);
      drag.setValue(0);
      if (reduced) {
        progress.setValue(1);
        setTimeout(() => inputRef.current?.focus(), 50);
      } else {
        Animated.timing(progress, { toValue: 1, duration: durations.morph, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() =>
          inputRef.current?.focus()
        );
      }
    } else if (mounted) {
      Keyboard.dismiss();
      Animated.timing(progress, { toValue: 0, duration: reduced ? 0 : 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Drag the top of the sheet down to close it.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, gesture.dy)),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 110 || gesture.vy > 1.1) onClose();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: true, ...bouncy }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start()
    })
  ).current;

  function add() {
    const clean = name.trim();
    if (!clean) return;
    if (hasPlayerName(players, clean)) {
      setError(`"${clean}" já está na lista.`);
      inputRef.current?.focus();
      return;
    }
    if (players.length >= 30) {
      setError('A lista tem no máximo 30 nomes.');
      return;
    }
    onChange([...players, clean]);
    setLastAdded(clean);
    setName('');
    setError('');
    setConfirmClear(false);
    void hapticTap();
    // Keep the keyboard up so the next name can be typed right away.
    inputRef.current?.focus();
  }

  function offerUndo(previous: string[], text: string) {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ players: previous, text });
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  }

  function undoRemoval() {
    if (!undo) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    onChange(undo.players);
    setUndo(null);
    void hapticTap();
  }

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, []);

  function remove(index: number) {
    offerUndo(players, `${players[index]} saiu da lista`);
    onChange(players.filter((_, itemIndex) => itemIndex !== index));
    setError('');
  }

  function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    offerUndo(players, 'Lista limpa');
    onChange([]);
    setConfirmClear(false);
    inputRef.current?.focus();
  }

  if (!mounted) return null;

  const top = insets.top + spacing.lg;
  const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), drag);
  const canAdd = name.trim().length > 0;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar lista de jogadores" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { top, backgroundColor: colors.backgroundSoft, borderColor: colors.border, transform: [{ translateY }] }]}>
        <View {...pan.panHandlers} style={styles.dragArea}>
          <View style={[styles.grab, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.headerRow}>
            <View style={styles.flex}>
              <AppText variant="subtitle" style={styles.sheetTitle}>Quem vai jogar?</AppText>
              <AppText variant="caption">{hint ? `${players.length} na lista · ${hint}` : `${players.length} na lista`}</AppText>
            </View>
            <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel="Pronto" style={[styles.done, { backgroundColor: colors.accent }]}>
              <AppText style={{ color: colors.onAccent, fontFamily: fonts.display }}>Pronto</AppText>
            </PressableScale>
          </View>
        </View>

        <View style={[styles.field, { backgroundColor: colors.surfaceStrong, borderColor: error ? colors.danger : colors.accent }]}>
          <TextInput
            ref={inputRef}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (error) setError('');
            }}
            placeholder="Nome do jogador"
            placeholderTextColor={colors.muted}
            returnKeyType="done"
            submitBehavior="submit"
            blurOnSubmit={false}
            onSubmitEditing={add}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={24}
            accessibilityLabel="Nome do jogador"
            style={[styles.input, { color: colors.text }]}
          />
          <PressableScale
            onPress={add}
            disabled={!canAdd}
            accessibilityRole="button"
            accessibilityLabel="Adicionar jogador"
            style={[styles.addButton, { backgroundColor: canAdd ? colors.accent : colors.surface }]}
          >
            <Ionicons name="add" size={24} color={canAdd ? colors.onAccent : colors.muted} />
          </PressableScale>
        </View>
        {error ? (
          <AppText variant="caption" tone="danger">
            {error}
          </AppText>
        ) : null}
        {undo ? (
          <View style={[styles.undo, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]} accessibilityLiveRegion="polite">
            <AppText variant="caption" style={[styles.flex, { color: colors.text }]}>
              {undo.text}
            </AppText>
            <Pressable onPress={undoRemoval} accessibilityRole="button" accessibilityLabel="Desfazer" hitSlop={8} style={styles.undoButton}>
              <AppText style={{ color: colors.accentText, fontFamily: fonts.display }}>Desfazer</AppText>
            </Pressable>
          </View>
        ) : null}

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.chips, { paddingBottom: insets.bottom + 320 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {players.length === 0 ? (
            <AppText variant="caption" style={styles.emptyText}>
              Digite um nome e toque em Enter. Dá para adicionar todo mundo em sequência.
            </AppText>
          ) : (
            players.map((player, index) => (
              <NameChip key={player.toLowerCase()} name={player} isNew={player === lastAdded} onRemove={() => remove(index)} />
            ))
          )}
          {players.length > 1 ? (
            <Pressable onPress={clearAll} accessibilityRole="button" hitSlop={8} style={styles.clear}>
              <Ionicons name="trash-outline" size={15} color={confirmClear ? colors.danger : colors.muted} />
              <AppText variant="caption" style={{ color: confirmClear ? colors.danger : colors.muted }}>
                {confirmClear ? 'Toque de novo para apagar todos' : 'Limpar lista'}
              </AppText>
            </Pressable>
          ) : null}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stackOverlap: { marginLeft: -10 },
  extra: { width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
  emptySummary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: radii.md, padding: spacing.sm },
  emptyIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: spacing.md,
    gap: spacing.sm
  },
  dragArea: { paddingTop: spacing.xs, gap: spacing.sm },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sheetTitle: { fontSize: 22, lineHeight: 26 },
  done: { borderRadius: 14, paddingHorizontal: spacing.md, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderWidth: 1.5, borderRadius: radii.md, paddingLeft: spacing.md, paddingRight: 6, minHeight: 58 },
  input: { flex: 1, fontSize: 17, fontFamily: fonts.semibold, minHeight: 52, outlineWidth: 0 },
  addButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radii.pill, paddingLeft: 4, paddingRight: 4, minHeight: 40 },
  chipText: { fontFamily: fonts.semibold, fontSize: 15 },
  chipRemove: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, paddingLeft: spacing.md, paddingRight: 4, minHeight: 48 },
  undoButton: { minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  emptyText: { paddingVertical: spacing.md },
  clear: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: spacing.md }
});

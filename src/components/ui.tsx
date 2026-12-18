import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, radii, spacing, typography, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { KeyboardScroll, useKeyboardReveal } from './KeyboardScroll';
import { FadeInUp, FlipIn, PressableScale, takeFlipIn } from './motion';
import { useReducedMotion } from '../hooks/useReducedMotion';

type IconName = ComponentProps<typeof Ionicons>['name'];

type ScreenProps = {
  children: ReactNode;
  variant?: 'default' | 'soft';
  style?: ViewStyle;
};

export function AppScreen({ children, variant = 'default', style }: ScreenProps) {
  const theme = useAppTheme();
  const backgroundColor = variant === 'default' ? theme.colors.background : theme.colors.backgroundSoft;

  return <View style={[styles.screen, { backgroundColor }, style]}>{children}</View>;
}

type HeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  onBack?: () => void;
  icon?: IconName;
  /** Game artwork shown instead of the icon. */
  art?: ImageSourcePropType;
};

export function AppHeader({ eyebrow, title, description, onBack, icon, art }: HeaderProps) {
  const theme = useAppTheme();
  const { colors } = theme;

  const hasTopBar = !!onBack;
  const badge = art ? (
    <Image source={art} style={hasTopBar ? styles.headerArtSmall : styles.headerArt} accessibilityIgnoresInvertColors />
  ) : icon ? (
    <View style={[hasTopBar ? styles.headerIconSmall : styles.headerIcon, { backgroundColor: colors.accentSoft }]}>
      <Ionicons name={icon} size={hasTopBar ? 18 : 24} color={colors.accentText} />
    </View>
  ) : null;

  // With a back button: a slim bar (back, small art, eyebrow) and the title on its own line below,
  // like the iOS/Android large-title pattern. Without one (tab screens): art beside the text.
  if (hasTopBar) {
    return (
      <View style={styles.headerStack}>
        <View style={styles.headerBar}>
          <PressableScale onPress={onBack} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={6} scaleTo={0.9} style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </PressableScale>
          {badge}
          {eyebrow ? (
            <Text style={[styles.eyebrow, styles.barEyebrow, { color: colors.accentText }]} numberOfLines={1}>
              {eyebrow}
            </Text>
          ) : null}
        </View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        {description ? <Text style={[styles.description, { color: colors.mutedStrong }]}>{description}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.header}>
      {badge}
      <View style={styles.headerText}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: colors.accentText }]}>{eyebrow}</Text> : null}
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        {description ? <Text style={[styles.description, { color: colors.mutedStrong }]}>{description}</Text> : null}
      </View>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
};

export function AppButton({ label, onPress, icon, variant = 'primary', disabled, style }: ButtonProps) {
  const theme = useAppTheme();
  const { colors } = theme;
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const backgroundColor = isPrimary ? colors.accent : isDanger ? colors.dangerSoft : colors.surfaceStrong;
  const textColor = isPrimary ? colors.onAccent : isDanger ? colors.danger : colors.text;
  const borderColor = isPrimary ? colors.accent : isDanger ? colors.dangerSoft : colors.surfaceStrong;

  function handlePress() {
    if (disabled) return;
    onPress?.();
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={handlePress}
      haptic={!disabled}
      scaleTo={0.95}
      style={[
        styles.button,
        { backgroundColor, borderColor },
        variant === 'ghost' && { backgroundColor: 'transparent', borderColor: colors.border },
        disabled && styles.disabled,
        style
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={textColor} /> : null}
      <Text style={[styles.buttonText, { color: textColor }]} numberOfLines={2} maxFontSizeMultiplier={1.5}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useAppTheme();
  return <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, style]}>{children}</View>;
}

export function Chip({ label, selected, icon, onPress }: { label: string; selected?: boolean; icon?: IconName; onPress?: () => void }) {
  const theme = useAppTheme();
  const { colors } = theme;
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={15} color={selected ? colors.accentText : colors.mutedStrong} /> : null}
      <Text style={[styles.chipText, { color: selected ? colors.accentText : colors.text }]}>{label}</Text>
    </>
  );

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: !!selected }}
        accessibilityLabel={label}
        hitSlop={4}
        scaleTo={0.93}
        style={[styles.chip, { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.border }]}
      >
        {content}
      </PressableScale>
    );
  }

  return <View style={[styles.chip, styles.chipStatic, { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.border }]}>{content}</View>;
}

export function EmptyState({ title, description, icon = 'information-circle-outline' }: { title: string; description: string; icon?: IconName }) {
  const theme = useAppTheme();
  return (
    <Card style={styles.emptyState}>
      <Ionicons name={icon} size={28} color={theme.colors.accentText} />
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.emptyDescription, { color: theme.colors.mutedStrong }]}>{description}</Text>
    </Card>
  );
}

export function ScorePill({ label, value }: { label: string; value: string | number }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.scorePill, { backgroundColor: theme.colors.surfaceStrong, borderColor: theme.colors.border }]}>
      <Text style={[styles.scoreLabel, { color: theme.colors.muted }]}>{label}</Text>
      <Text style={[styles.scoreValue, { color: theme.colors.text }]}>{value}</Text>
    </View>
  );
}

export function TimerBadge({ seconds, urgent }: { seconds: number; urgent?: boolean }) {
  const theme = useAppTheme();
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const value = `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
  const pulse = useUrgentPulse(seconds, !!urgent);
  return (
    <Animated.View style={[styles.timer, { backgroundColor: urgent ? theme.colors.dangerSoft : theme.colors.accentSoft, borderColor: urgent ? theme.colors.danger : theme.colors.accent, transform: [{ scale: pulse }] }]}>
      <Ionicons name="timer-outline" size={22} color={urgent ? theme.colors.danger : theme.colors.accent} />
      <Text style={[styles.timerText, { color: urgent ? theme.colors.danger : theme.colors.accent }]}>{value}</Text>
    </Animated.View>
  );
}

/** Scale that gives a short beat every time `seconds` changes while `urgent`. */
export function useUrgentPulse(seconds: number, urgent: boolean) {
  const pulse = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!urgent || reduced || seconds <= 0) return;
    pulse.setValue(1.09);
    Animated.spring(pulse, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 10 }).start();
  }, [pulse, reduced, seconds, urgent]);
  return pulse;
}

type GameScreenProps = {
  children: ReactNode;
  /** Wraps the content in a ScrollView (default true). */
  scroll?: boolean;
  /** Vertically centers the content, for short screens like "pass the phone". */
  center?: boolean;
  /** Keeps the focused text field above the keyboard (see KeyboardScroll). */
  keyboard?: boolean;
  variant?: ScreenProps['variant'];
};

/** Standard page for every screen: themed background, safe area, padding and scroll. */
export function GameScreen({ children, scroll = true, center = false, keyboard = false, variant = 'default' }: GameScreenProps) {
  const contentStyle = [styles.gameContent, center && styles.gameCenter];
  const body = keyboard && scroll ? (
    <KeyboardScroll contentContainerStyle={contentStyle}>{children}</KeyboardScroll>
  ) : scroll ? (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={contentStyle}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentStyle]}>{children}</View>
  );

  // Every new phase of a game mounts a new GameScreen: it rises in, or flips in after "pass the phone".
  const [flip] = useState(takeFlipIn);
  const Enter = flip ? FlipIn : FadeInUp;

  return (
    <AppScreen variant={variant}>
      <SafeAreaView style={styles.flex}>
        <Enter style={styles.flex}>
        {body}
        </Enter>
      </SafeAreaView>
    </AppScreen>
  );
}

type TextVariant = 'eyebrow' | 'display' | 'title' | 'subtitle' | 'body' | 'caption';
type TextTone = 'default' | 'muted' | 'accent' | 'danger' | 'success';

/** Themed text. Use this instead of <Text> with hard-coded colors. */
export function AppText({
  children,
  variant = 'body',
  tone,
  align,
  style,
  numberOfLines
}: {
  children: ReactNode;
  variant?: TextVariant;
  tone?: TextTone;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { colors } = useAppTheme();
  const resolvedTone = tone ?? (variant === 'eyebrow' ? 'accent' : variant === 'body' || variant === 'caption' ? 'muted' : 'default');
  const color = {
    default: colors.text,
    muted: colors.mutedStrong,
    accent: colors.accentText,
    danger: colors.danger,
    success: colors.success
  }[resolvedTone];

  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'display' ? 'header' : undefined}
      maxFontSizeMultiplier={variant === 'title' || variant === 'display' ? 1.4 : variant === 'eyebrow' ? 1.6 : undefined}
      numberOfLines={numberOfLines}
      style={[textVariants[variant], { color }, align ? { textAlign: align } : null, style]}
    >
      {children}
    </Text>
  );
}

/** Themed text input. */
export function TextField(props: TextInputProps) {
  const { colors } = useAppTheme();
  const reveal = useKeyboardReveal();
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      {...props}
      onFocus={(event) => {
        reveal?.();
        props.onFocus?.(event);
      }}
      style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceStrong, borderColor: colors.border }, props.style]}
    />
  );
}

/** A tappable row, e.g. to pick a player. */
export function OptionButton({
  label,
  description,
  icon,
  selected,
  onPress,
  disabled
}: {
  label: string;
  description?: string;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const textColor = colors.text;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      haptic
      scaleTo={0.97}
      onPress={() => {
        void playSoundEffect('select');
        onPress?.();
      }}
      style={[
        styles.option,
        { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.border },
        selected && styles.optionSelected,
        disabled && styles.disabled
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={colors.accentText} /> : null}
      <View style={styles.flex}>
        <Text style={[styles.optionLabel, { color: textColor }]}>{label}</Text>
        {description ? <Text style={[styles.optionDescription, { color: colors.mutedStrong }]}>{description}</Text> : null}
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? colors.accent : colors.borderStrong} />
    </PressableScale>
  );
}

/** Big centered card for a secret word, a score or a result. */
export function HighlightCard({ label, value, tone = 'default', children }: { label?: string; value?: string; tone?: TextTone; children?: ReactNode }) {
  return (
    <Card style={styles.highlight}>
      {label ? (
        <AppText variant="eyebrow" align="center">
          {label}
        </AppText>
      ) : null}
      {value ? (
        <AppText variant="display" tone={tone} align="center">
          {value}
        </AppText>
      ) : null}
      {children}
    </Card>
  );
}

/** A game's own illustration (see src/games/art.ts). 4:3 unless the style sets another size. */
export function GameArt({ source, style, label }: { source: ImageSourcePropType; style?: StyleProp<ViewStyle>; label?: string }) {
  return (
    <View style={[styles.art, style]} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
      <Image source={source} resizeMode="cover" style={styles.artImage} />
    </View>
  );
}

const textVariants = StyleSheet.create({
  eyebrow: { ...typography.eyebrow, marginBottom: 4 },
  display: { fontSize: 38, fontFamily: fonts.display, letterSpacing: -0.8, lineHeight: 44 },
  title: { ...typography.h1 },
  subtitle: { ...typography.h3 },
  body: { ...typography.body },
  caption: { ...typography.caption }
});

const styles = StyleSheet.create({
  flex: {
    flex: 1
  },
  gameContent: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md
  },
  gameCenter: {
    justifyContent: 'center'
  },
  input: {
    minHeight: 56,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontFamily: fonts.semibold
  },
  option: {
    minHeight: 60,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  optionSelected: {
    borderWidth: 1.5
  },
  optionLabel: {
    ...typography.h3
  },
  optionDescription: {
    ...typography.caption,
    marginTop: 2
  },
  highlight: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg
  },
  screen: {
    flex: 1
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerArt: {
    width: 64,
    height: 48,
    borderRadius: 14
  },
  headerStack: {
    gap: spacing.xs,
    marginBottom: spacing.lg
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs
  },
  headerArtSmall: {
    width: 40,
    height: 30,
    borderRadius: 9
  },
  headerIconSmall: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  barEyebrow: {
    flex: 1,
    marginBottom: 0
  },
  headerText: {
    flex: 1
  },
  eyebrow: {
    ...typography.eyebrow,
    marginBottom: 4
  },
  title: {
    ...typography.h1
  },
  description: {
    ...typography.body,
    marginTop: spacing.xs
  },
  button: {
    minHeight: 56,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md
  },
  buttonText: {
    ...typography.button,
    textAlign: 'center',
    flexShrink: 1
  },
  disabled: {
    opacity: 0.48
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md
  },
  chip: {
    minHeight: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  chipStatic: {
    minHeight: 32
  },
  chipText: {
    ...typography.caption,
    fontFamily: fonts.semibold
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg
  },
  emptyTitle: {
    ...typography.h3,
    textAlign: 'center'
  },
  emptyDescription: {
    ...typography.body,
    textAlign: 'center'
  },
  scorePill: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 92
  },
  scoreLabel: {
    ...typography.caption
  },
  scoreValue: {
    ...typography.h2,
    marginTop: 2
  },
  timer: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs
  },
  timerText: {
    fontSize: 28,
    fontFamily: fonts.display,
    letterSpacing: 0
  },
  art: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    overflow: 'hidden'
  },
  artImage: {
    width: '100%',
    height: '100%'
  }
});

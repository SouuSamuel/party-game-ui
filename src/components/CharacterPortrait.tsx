import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { BuildCharacter } from '../games/build-hero/content';
import { buildCharacterImages, SHOW_CHARACTER_IMAGES } from '../games/build-hero/images';
import { bundledBuildPortraits } from './buildHeroPortraits';
import { useAppTheme } from '../styles/theme';
import { AppText } from './ui';

function initials(name: string) {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Prefer bundled portraits, then remote portraits, then initials if unavailable. */
export function CharacterPortrait({ character, size }: { character?: BuildCharacter; size: number }) {
  const { colors } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const local = character ? bundledBuildPortraits[character.id] : undefined;
  const uri = character && SHOW_CHARACTER_IMAGES ? buildCharacterImages[character.id] : undefined;
  const source = local ?? (uri ? { uri } : undefined);
  useEffect(() => setFailed(false), [character?.id, uri]);
  const frame = { width: size, height: size, borderRadius: size * 0.22, borderColor: colors.border, backgroundColor: colors.surfaceStrong };
  if (!character) return <View style={[styles.portrait, frame]} />;
  if (!source || failed) {
    return (
      <View style={[styles.portrait, frame, { backgroundColor: colors.accentSoft }]}>
        <AppText variant={size >= 80 ? 'display' : 'subtitle'} tone="accent">
          {initials(character.name)}
        </AppText>
      </View>
    );
  }
  return <Image key={character.id} source={source} onError={() => setFailed(true)} style={[styles.portrait, frame]} resizeMode="cover" accessibilityLabel={character.name} />;
}

const styles = StyleSheet.create({
  portrait: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }
});

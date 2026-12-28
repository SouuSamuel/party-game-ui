import { useEffect, useMemo, useState } from 'react';
import { useDiscovery } from '../hooks/useDiscovery';
import { PlayerFilterBar } from '../components/PlayerFilterBar';
import { fitsPlayers } from '../games/discovery';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BOTTOM_NAV_SPACE, GameCard } from '../components/home';
import { AppScreen, Chip } from '../components/ui';
import { FadeInUp } from '../components/motion';
import { staggerDelay } from '../utils/motion';
import { gameRegistry, gameSections } from '../games/registry';
import type { GameSection } from '../games/types';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';

const localGames = gameRegistry.filter((game) => game.supportsLocal && game.status !== 'planned');

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export default function ModesScreen() {
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const initialSection = gameSections.some((item) => item.id === params.section) ? (params.section as GameSection) : 'all';
  const [section, setSection] = useState<GameSection | 'all'>(initialSection);
  const [query, setQuery] = useState('');
  const { filter, favorites, recent } = useDiscovery();
  const [collection, setCollection] = useState<'all' | 'favorite' | 'recent'>('all');
  useEffect(() => { setSection(initialSection); setCollection('all'); }, [initialSection]);

  const games = useMemo(() => {
    const search = normalize(query.trim());
    const pool = collection === 'all' ? localGames : (collection === 'favorite' ? favorites : recent).flatMap(id => localGames.filter(game => game.id === id));
    return pool.filter(
      (game) =>
        (section === 'all' || game.section === section) && fitsPlayers(game, filter) &&
        (!search || normalize(`${game.name} ${game.description}`).includes(search))
    );
  }, [query, section, collection, filter, favorites, recent]);

  const rows: Array<typeof games> = [];
  for (let index = 0; index < games.length; index += 2) rows.push(games.slice(index, index + 2));

  return (
    <AppScreen>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            Jogos
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="phone-portrait-outline" size={17} color={colors.accentText} />
            <Text style={[styles.sectionDescription, { color: colors.text, marginTop: 0 }]}>Todos juntos em um celular</Text>
          </View>
          <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={`Buscar entre ${localGames.length} jogos`}
              placeholderTextColor={colors.muted}
              accessibilityLabel="Buscar jogo"
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
            />
            {query ? <Ionicons name="close-circle" size={18} color={colors.muted} onPress={() => setQuery('')} accessibilityLabel="Limpar busca" /> : null}
          </View>

          <PlayerFilterBar />
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
            <Chip label="Catálogo" selected={collection === 'all'} onPress={() => setCollection('all')} />
            <Chip label="Favoritos" selected={collection === 'favorite'} onPress={() => {setCollection('favorite'); setSection('all');}} />
            <Chip label="Últimos jogos" selected={collection === 'recent'} onPress={() => {setCollection('recent'); setSection('all');}} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
            <Chip label="Todos" selected={section === 'all'} onPress={() => setSection('all')} />
            {gameSections.map((item) => (
              <Chip key={item.id} label={item.title} selected={section === item.id} onPress={() => setSection(item.id)} />
            ))}
          </ScrollView>

          {section !== 'all' ? (
            <Text style={[styles.sectionDescription, { color: colors.mutedStrong }]}>{gameSections.find((item) => item.id === section)?.description}</Text>
          ) : null}

          {rows.length === 0 ? (
            <Text style={[styles.empty, { color: colors.muted }]}>{collection === 'favorite' && !favorites.length ? 'Toque no coração de um jogo para salvá-lo aqui.' : collection === 'recent' && !recent.length ? 'Os jogos aparecem aqui assim que você começar uma partida.' : 'Nenhum jogo encontrado. Tente outra busca, categoria ou quantidade de jogadores.'}</Text>
          ) : (
            rows.map((row, rowIndex) => (
              <FadeInUp key={row.map((game) => game.id).join('-')} delay={staggerDelay(rowIndex + 1)} style={styles.row}>
                {row.map((game) => (
                  <GameCard key={game.id} game={game}  />
                ))}
                {row.length === 1 ? <View style={styles.flex} /> : null}
              </FadeInUp>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg - 4, paddingTop: spacing.md, paddingBottom: BOTTOM_NAV_SPACE, gap: spacing.md + 4 },
  title: { fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: radii.md, borderWidth: 1, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15, paddingVertical: 0 },
  bleed: { marginHorizontal: -(spacing.lg - 4) },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.lg - 4 },
  sectionDescription: { fontFamily: fonts.regular, fontSize: 14, marginTop: -6 },
  row: { flexDirection: 'row', gap: 14 },
  empty: { fontFamily: fonts.medium, textAlign: 'center', paddingVertical: spacing.xl }
});

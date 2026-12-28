import { useDiscovery } from '../hooks/useDiscovery';
import { PlayerFilterBar } from '../components/PlayerFilterBar';
import { featuredGame, fitsPlayers } from '../games/discovery';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BOTTOM_NAV_SPACE, GameCard, openGame, playersLabel } from '../components/home';
import { AppScreen, GameArt } from '../components/ui';
import { FadeInUp, PressableScale } from '../components/motion';
import { staggerDelay } from '../utils/motion';
import { BrandMark } from '../components/brand';
import { getGameArt } from '../games/art';
import { gameRegistry, gameSections } from '../games/registry';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';

const localGames = gameRegistry.filter((game) => game.supportsLocal && game.status !== 'planned');

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const { filter, favorites, recent } = useDiscovery();
  const eligible = localGames.filter(game => fitsPlayers(game, filter));
  const featured = featuredGame(eligible, Math.floor(Date.now() / 86_400_000));
  const lists = [
    { title: 'Seus favoritos', ids: favorites },
    { title: 'Últimos jogos', ids: recent },
  ];

  return (
    <AppScreen>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <FadeInUp style={styles.topBar}>
            <View style={styles.brand}>
              <BrandMark size={46} style={styles.logo} />
              <Text style={[styles.brandName, { color: colors.text }]}>GroupGames</Text>
            </View>
            <Pressable
              onPress={() => router.push('/modes')}
              accessibilityRole="button"
              accessibilityLabel="Buscar jogo"
              style={[styles.iconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="search" size={20} color={colors.text} />
            </Pressable>
          </FadeInUp>

          <FadeInUp delay={staggerDelay(1)}>
            <Text style={[styles.kicker, { color: colors.muted }]}>Um celular · Todo mundo junto</Text>
            <Text style={[styles.headline, { color: colors.text }]} accessibilityRole="header">
              Bora jogar{'\n'}com a galera?
            </Text>
          </FadeInUp>

          <PlayerFilterBar />
          {featured ? <FadeInUp delay={staggerDelay(2)}>
          <PressableScale haptic scaleTo={0.97} onPress={() => openGame(featured)} accessibilityRole="button" accessibilityLabel={`Jogo da vez: ${featured.name}. Jogar`} style={styles.hero}>
            <GameArt source={getGameArt(featured.id)} style={styles.heroArt} />
            <LinearGradient colors={['rgba(14,16,21,0)', 'rgba(14,16,21,0.8)', 'rgba(14,16,21,0.97)']} style={styles.heroShade}>
              <Text style={[styles.heroKicker, { color: colors.accent }]}>Jogo da vez</Text>
              <View style={styles.heroRow}>
                <View style={styles.flex}>
                  <Text style={[styles.heroTitle, { color: colors.text }]} numberOfLines={2}>
                    {featured.name}
                  </Text>
                  <Text style={[styles.heroMeta, { color: colors.mutedStrong }]}>{playersLabel(featured)}</Text>
                </View>
                <View style={[styles.playButton, { backgroundColor: colors.accent }]}>
                  <Ionicons name="play" size={16} color={colors.onAccent} />
                  <Text style={[styles.playText, { color: colors.onAccent }]}>Jogar</Text>
                </View>
              </View>
            </LinearGradient>
          </PressableScale>
          </FadeInUp> : <Text style={{color: colors.muted}}>Nenhum jogo compatível. Limpe o filtro para ver todos.</Text>}
          {lists.map(list => {
            const games = list.ids.flatMap(id => eligible.filter(game => game.id === id));
            if (!games.length) return null;
            return <View key={list.title} style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{list.title}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
                {games.map(game => <GameCard key={game.id} game={game} width={156} />)}
              </ScrollView>
            </View>;
          })}

          {gameSections.map((item, sectionIndex) => {
            const games = eligible.filter((game) => game.section === item.id);
            if (games.length === 0) return null;
            return (
              <FadeInUp key={item.id} delay={staggerDelay(4 + sectionIndex)} style={styles.section}>
                <View style={styles.sectionHead}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
                    {item.title}
                  </Text>
                  <Pressable onPress={() => router.push({ pathname: '/modes', params: { section: item.id } })} accessibilityRole="link" hitSlop={10}>
                    <Text style={[styles.seeAll, { color: colors.accent }]}>Ver todos</Text>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
                  {games.map((game, gameIndex) => (
                    <FadeInUp key={game.id} delay={staggerDelay(4 + sectionIndex) + gameIndex * 40} distance={10}>
                      <GameCard game={game} width={156} />
                    </FadeInUp>
                  ))}
                </ScrollView>
              </FadeInUp>
            );
          })}

          <Text style={[styles.credit, { color: colors.muted }]}>Feito por Samuel Nascimento</Text>
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg - 4, paddingTop: spacing.md, paddingBottom: BOTTOM_NAV_SPACE, gap: spacing.lg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { marginLeft: -6, marginRight: -4 },
  brandName: { fontFamily: fonts.display, fontSize: 20, letterSpacing: -0.3 },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.medium, fontSize: 14 },
  headline: { fontFamily: fonts.display, fontSize: 34, lineHeight: 37, letterSpacing: -0.8, marginTop: 6 },
  hero: { borderRadius: 28, overflow: 'hidden' },
  heroArt: { aspectRatio: 16 / 11, borderRadius: 0 },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingBottom: 18, paddingTop: 48 },
  heroKicker: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, marginTop: 4 },
  heroTitle: { fontFamily: fonts.display, fontSize: 26, letterSpacing: -0.4 },
  heroMeta: { fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  playButton: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 20, borderRadius: radii.pill },
  playText: { fontFamily: fonts.bold, fontSize: 15 },
  bleed: { marginHorizontal: -(spacing.lg - 4) },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.lg - 4 },
  sizeBlock: { gap: 12 },
  section: { gap: 14 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { fontFamily: fonts.display, fontSize: 20, letterSpacing: -0.3 },
  seeAll: { fontFamily: fonts.semibold, fontSize: 13 },
  row: { gap: 14, paddingHorizontal: spacing.lg - 4 },
  credit: { textAlign: 'center', fontFamily: fonts.semibold, fontSize: 12, marginTop: spacing.sm }
});

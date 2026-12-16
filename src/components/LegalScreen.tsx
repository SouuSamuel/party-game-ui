import { router } from 'expo-router';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppHeader, AppScreen, AppText, Card } from './ui';
import { spacing } from '../styles/theme';
import { LEGAL_CONTACT, LEGAL_UPDATED_AT, licenses, type LegalDocument } from '../data/legal';

function ContactButton() {
  return (
    <AppButton
      label={`Escrever para ${LEGAL_CONTACT.email}`}
      icon="mail-outline"
      variant="secondary"
      onPress={() => void Linking.openURL(`mailto:${LEGAL_CONTACT.email}?subject=GroupGames`).catch(() => undefined)}
    />
  );
}

/** Reads a legal document (privacy policy or terms) from src/data/legal.ts. */
export function LegalDocumentScreen({ document }: { document: LegalDocument }) {
  return (
    <AppScreen variant="soft">
      <SafeAreaView style={styles.safe}>
        <AppHeader title={document.title} eyebrow={`Atualizado em ${LEGAL_UPDATED_AT}`} onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <AppText>{document.intro}</AppText>
          {document.sections.map((section) => (
            <Card key={section.title} style={styles.card}>
              <AppText variant="subtitle" style={styles.heading}>
                {section.title}
              </AppText>
              {section.paragraphs.map((paragraph) => (
                <AppText key={paragraph}>{paragraph}</AppText>
              ))}
            </Card>
          ))}
          <ContactButton />
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

/** Open-source pieces and content sources used by the app. */
export function LicensesScreen() {
  return (
    <AppScreen variant="soft">
      <SafeAreaView style={styles.safe}>
        <AppHeader title="Licenças" eyebrow="Créditos" onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <AppText>O GroupGames usa estas peças de terceiros. Artes, sons, perguntas e palavras dos jogos são originais do app.</AppText>
          {licenses.map((entry) => (
            <Card key={entry.name} style={styles.card}>
              <AppText variant="subtitle" style={styles.heading}>
                {entry.name}
              </AppText>
              <View style={styles.row}>
                <AppText variant="caption" tone="accent">
                  {entry.license}
                </AppText>
                <AppText variant="caption">{entry.use}</AppText>
              </View>
            </Card>
          ))}
          <AppButton
            label="Ver no Deezer for Developers"
            icon="open-outline"
            variant="secondary"
            onPress={() => void Linking.openURL('https://developers.deezer.com/').catch(() => undefined)}
          />
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { gap: spacing.sm, paddingBottom: spacing.xl * 2 },
  card: { gap: spacing.xs },
  heading: { marginBottom: 2 },
  row: { gap: 2 },
});

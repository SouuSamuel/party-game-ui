import { AppButton, AppText } from './ui';
export function NeutralSkipButton({ label, available, onPress, disabled = false }: { label: string; available: boolean; onPress: () => void; disabled?: boolean }) {
  return <>
    <AppButton label={label} icon="play-skip-forward-outline" variant="secondary" disabled={!available || disabled} onPress={onPress} />
    <AppText variant="caption" align="center">{available ? 'Sem perder pontos ou rodadas.' : 'Sem alternativas neste tema. Altere as regras para ampliar o banco.'}</AppText>
  </>;
}

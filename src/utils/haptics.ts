import * as Haptics from 'expo-haptics';

/** Short vibrations for game feedback. Never throws: feedback must not break a round. */
export async function hapticTap() {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore devices without haptics.
  }
}

export async function hapticSuccess() {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignore devices without haptics.
  }
}

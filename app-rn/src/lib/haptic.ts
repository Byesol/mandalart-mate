import * as Haptics from 'expo-haptics';

export function haptic(kind: 'light' | 'medium' | 'success') {
  const task = kind === 'success' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) :
    Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  task.catch(() => {});
}

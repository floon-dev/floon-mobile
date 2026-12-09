// What the app lets the hand feel, the same everywhere: a light tap for a
// press, a firmer one when something opens under the finger, and success.
// Browsers have none.

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const felt = Platform.OS !== 'web';

/** A button or a choice was pressed. */
export function tap() {
  if (felt) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** A long press opened something. */
export function hold() {
  if (felt) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** Something the user waited for worked. */
export function success() {
  if (felt) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

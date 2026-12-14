// What the app lets the hand feel, the same everywhere: a light tap for a
// press, a firmer one when something opens under the finger, and success.
// Browsers have none.

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const felt = Platform.OS !== 'web';

/** A phone that cannot buzz just does not: nothing the user needs to hear of. */
const unfelt = () => {};

/** A button or a choice was pressed. */
export function tap() {
  if (felt) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(unfelt);
}

/** A long press opened something. */
export function hold() {
  if (felt) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(unfelt);
}

/** Something asks for the user: someone wants to join or write. */
export function notice() {
  if (felt) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(unfelt);
}

/** Something the user waited for worked. */
export function success() {
  if (felt) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(unfelt);
}

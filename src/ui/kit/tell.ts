// Telling the user what went wrong, the same way everywhere: an alert
// titled with what did not happen, and why below it.

import { Alert } from 'react-native';

/** Shows `error` under `title`. */
export function tell(title: string, error: unknown) {
  Alert.alert(title, error instanceof Error ? error.message : String(error));
}

/** Does `act`; if it throws, tells the user under `title`. */
export function attempt(title: string, act: () => void) {
  try {
    act();
  } catch (error) {
    tell(title, error);
  }
}

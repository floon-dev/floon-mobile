// What agents write may hold secrets: the app switcher shows it blurred.

import { Platform } from 'react-native';

/** How much the app switcher blurs the app, from 0 to 1. */
const SWITCHER_BLUR = 1;

/**
 * Blurs the app in iOS's app switcher. Android only hides it by also
 * refusing every screenshot (FLAG_SECURE), which the app does not do.
 */
export function blurInAppSwitcher() {
  if (Platform.OS !== 'ios') return;
  try {
    // Required here, not imported: a build without the native module keeps working.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const capture = require('expo-screen-capture') as typeof import('expo-screen-capture');
    capture.enableAppSwitcherProtectionAsync(SWITCHER_BLUR).catch((error: unknown) => {
      console.warn('Not blurred in the app switcher:', error);
    });
  } catch (error) {
    console.warn('Not blurred in the app switcher:', error);
  }
}

// Loads the app's fonts, each weight on its own so that only the weights
// the theme names are bundled.

import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { useFonts as useLoaded } from 'expo-font';

import { FONTS } from './theme';

const FILES: Record<(typeof FONTS)[keyof typeof FONTS], number> = {
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  JetBrainsMono_400Regular,
};

/** Whether the fonts are ready, or failed and the system's stand in. */
export function useFonts(): boolean {
  const [loaded, error] = useLoaded(FILES);
  return loaded || error !== null;
}

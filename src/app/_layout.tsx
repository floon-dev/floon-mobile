// The app's root: the fonts and the chosen appearance, ready before the
// splash screen goes; the connections to every paired floon; then the main
// screens and the modals above them.

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Linking, LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { connectAll } from '@/floon/actions';
import { loadAppearance } from '@/phone/appearance';
import { encryptNatively } from '@/phone/cipher';
import { loadLaunches } from '@/phone/launches';
import { savedFloons } from '@/phone/saved';
import { COUNTING_NOTICE, isToldOfCounting, PRIVACY, startCounting, toldOfCounting } from '@/phone/stats';
import { useFonts } from '@/ui/kit/fonts';
import { makeStyles } from '@/ui/kit/styles';
import { FONTS, useTheme } from '@/ui/kit/theme';
import { AskBanner } from '@/ui/sharing/ask-banner';

// What floon sends is decrypted natively where the build can.
encryptNatively();

// Legend List's keyboard list hands Reanimated dependencies it ignores on
// native: harmless, but in a debug build the notice covers the composer.
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);

// The splash stays until the fonts are in, so that no text changes its face.
SplashScreen.preventAutoHideAsync();

/** Counts; who used the app before it did is told now, others on the first screen they see. */
async function startStats() {
  const used = (await savedFloons()).length > 0;
  await startCounting(used);
  if (!used || isToldOfCounting()) return;
  Alert.alert('Anonymous counting', `${COUNTING_NOTICE} You can turn it off in Settings, under This phone.`, [
    { text: 'More', onPress: () => void Linking.openURL(PRIVACY) },
    { text: 'OK' },
  ]);
  toldOfCounting();
}

/** Whatever fails to draw, the app says so instead of going white. */
export { CrashView as ErrorBoundary } from '@/ui/kit/crash-view';

export default function Layout() {
  const theme = useTheme();
  // In landscape, the camera at the side: the screens' content keeps clear
  // of it, as their headers do.
  const { left, right } = useSafeAreaInsets();
  const styles = useStyles();
  const fonts = useFonts();
  // The splash also waits for what this phone keeps: the appearance chosen, so
  // the first screen shows in it, and what was last started, to start it again.
  const [kept, setKept] = useState(false);
  useEffect(() => {
    void connectAll();
    void startStats().catch(() => {});
    void Promise.all([loadAppearance(), loadLaunches()]).then(() => setKept(true));
  }, []);
  const ready = fonts && kept;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;
  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navigation = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.primaryInk,
      background: theme.background,
      card: theme.background,
      text: theme.text,
      border: theme.separator,
    },
  };
  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
        {/* Dark icons on the light theme, light on the dark: Android keeps light ones otherwise. */}
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <ThemeProvider value={navigation}>
          <Stack
            screenOptions={{
              headerBackButtonDisplayMode: 'minimal',
              headerShadowVisible: false,
              headerLargeTitleShadowVisible: false,
              headerLargeTitleStyle: { fontFamily: FONTS.roundBold },
              headerTitleStyle: { fontFamily: FONTS.roundBold },
              contentStyle: { paddingLeft: left, paddingRight: right },
            }}
          >
            {/* The agent open and the side panel; what follows comes over them. */}
            <Stack.Screen name="(main)" options={{ headerShown: false, contentStyle: {} }} />
            <Stack.Screen name="pair" options={{ title: 'Add machine', presentation: 'modal' }} />
            <Stack.Screen name="new/[machine]" options={{ title: 'New agent', presentation: 'modal' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="machine/[machine]" options={{ title: '' }} />
            <Stack.Screen name="phone" options={{ title: 'This phone' }} />
          </Stack>
          {/* Who asks to join or write: over whatever shows. */}
          <AskBanner />
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const useStyles = makeStyles((theme) => ({ root: { flex: 1, backgroundColor: theme.background } }));

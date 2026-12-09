import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { loadAppearance } from '@/floon/appearance';
import { connectAll } from '@/floon/connections';
import { useFonts } from '@/ui/fonts';
import { makeStyles } from '@/ui/styles';
import { FONTS, useTheme } from '@/ui/theme';

// The splash stays until the fonts are in, so that no text changes its face.
SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const theme = useTheme();
  const styles = useStyles();
  const fonts = useFonts();
  // The splash also waits for the appearance chosen, so the first screen shows in it.
  const [appearance, setAppearance] = useState(false);
  useEffect(() => {
    void connectAll();
    void loadAppearance().then(() => setAppearance(true));
  }, []);
  const ready = fonts && appearance;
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
          }}
        >
          {/* The agent open and the side panel; what follows comes over them. */}
          <Stack.Screen name="(main)" options={{ headerShown: false }} />
          <Stack.Screen name="pair" options={{ title: 'Add machine', presentation: 'modal' }} />
          <Stack.Screen name="new/[floon]" options={{ title: 'New agent', presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="machine/[floon]" options={{ title: '' }} />
          <Stack.Screen name="phone" options={{ title: 'This phone' }} />
        </Stack>
      </ThemeProvider>
    </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const useStyles = makeStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.background },
}));

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { connectAll } from '@/floon/connections';
import { useFonts } from '@/ui/fonts';
import { FONTS, useTheme } from '@/ui/theme';

// The splash stays until the fonts are in, so that no text changes its face.
SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const theme = useTheme();
  const fonts = useFonts();
  useEffect(connectAll, []);
  useEffect(() => {
    if (fonts) SplashScreen.hideAsync();
  }, [fonts]);
  if (!fonts) return null;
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
    <KeyboardProvider>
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
          <Stack.Screen name="index" options={{ title: 'floon', headerLargeTitleEnabled: true }} />
          <Stack.Screen name="agent/[floon]/[pane]" options={{ title: '' }} />
        </Stack>
      </ThemeProvider>
    </KeyboardProvider>
  );
}

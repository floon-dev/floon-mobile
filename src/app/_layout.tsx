import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { connectAll } from '@/floon/connections';
import { useFonts } from '@/ui/fonts';
import { GearIcon, PlusIcon } from '@/ui/icons';
import { FONTS, space, type Theme, useTheme } from '@/ui/theme';

// The splash stays until the fonts are in, so that no text changes its face.
SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const theme = useTheme();
  const fonts = useFonts();
  useEffect(() => {
    void connectAll();
  }, []);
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
          <Stack.Screen
            name="index"
            options={{ title: 'floon', headerLargeTitleEnabled: true, headerRight: () => <HomeButtons theme={theme} /> }}
          />
          <Stack.Screen name="agent/[floon]/[pane]" options={{ title: '' }} />
          <Stack.Screen name="pair" options={{ title: 'Pair with floon', presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
      </ThemeProvider>
    </KeyboardProvider>
  );
}

/** Pair with another floon; settings. */
function HomeButtons({ theme }: { theme: Theme }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.l, paddingHorizontal: space.xs }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Pair with floon" hitSlop={8} onPress={() => router.push('/pair')}>
        <PlusIcon color={theme.primaryInk} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={8} onPress={() => router.push('/settings')}>
        <GearIcon color={theme.primaryInk} />
      </Pressable>
    </View>
  );
}

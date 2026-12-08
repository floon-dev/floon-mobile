import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { connectAll } from '@/floon/connections';
import { useTheme } from '@/ui/theme';

export default function Layout() {
  const theme = useTheme();
  useEffect(connectAll, []);
  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navigation = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.accent,
      background: theme.background,
      card: theme.background,
      text: theme.text,
      border: theme.separator,
    },
  };
  return (
    <KeyboardProvider>
      <ThemeProvider value={navigation}>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
          <Stack.Screen name="index" options={{ title: 'floon', headerLargeTitleEnabled: true }} />
          <Stack.Screen name="agent/[floon]/[pane]" options={{ title: '' }} />
        </Stack>
      </ThemeProvider>
    </KeyboardProvider>
  );
}

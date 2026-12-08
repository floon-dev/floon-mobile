// The app's design tokens, for light and dark: colors from floon's hues,
// the platform's own system font, a 4-point spacing scale.

import { Platform, useColorScheme } from 'react-native';

import type { ProjectColor, Status } from '@/protocol';

import { HUES, oklch, PROJECT_HUES, TONES } from './color';

function palette(scheme: 'light' | 'dark') {
  const { lightness, chroma } = TONES[scheme];
  const hue = (degrees: number) => oklch(lightness, chroma, degrees);
  const dark = scheme === 'dark';
  return {
    dark,
    background: dark ? '#000000' : '#f2f2f7',
    surface: dark ? '#1c1c1e' : '#ffffff',
    raised: dark ? '#2c2c2e' : '#e9e9ee',
    separator: dark ? '#38383a' : '#d8d8dc',
    text: dark ? '#f5f5f7' : '#1c1c1e',
    secondary: dark ? '#98989f' : '#6c6c72',
    accent: hue(HUES.accent),
    /** Text on accent fills, which are light in dark mode. */
    onAccent: dark ? '#14112a' : '#ffffff',
    success: hue(HUES.success),
    attention: hue(HUES.attention),
    danger: hue(HUES.danger),
    /** Soft fills behind a color's text. */
    accentWash: oklch(dark ? 0.32 : 0.94, 0.05, HUES.accent),
    attentionWash: oklch(dark ? 0.3 : 0.95, 0.05, HUES.attention),
    project: Object.fromEntries(
      Object.entries(PROJECT_HUES).map(([name, degrees]) => [name, hue(degrees)]),
    ) as Record<ProjectColor, string>,
  };
}

const themes = { light: palette('light'), dark: palette('dark') };

export type Theme = ReturnType<typeof palette>;

/** The theme of the system's light or dark appearance. */
export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** The color that says how an agent is doing. */
export function statusColor(theme: Theme, status: Status): string {
  switch (status) {
    case 'needs_input':
      return theme.attention;
    case 'working':
      return theme.accent;
    case 'ready':
      return theme.success;
    default:
      return theme.secondary;
  }
}

/** How an agent is doing, in words. */
export const STATUS_WORDS: Record<Status, string> = {
  needs_input: 'Needs you',
  working: 'Working',
  ready: 'Done',
  running: 'Running',
  idle: 'Idle',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 8, m: 12, l: 18, pill: 999 } as const;

export const type = {
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  callout: { fontSize: 15, lineHeight: 20 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  section: { fontSize: 13, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
} as const;

/** The platform's monospace font. */
export const mono = { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) };

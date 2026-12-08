// The app's design tokens. Two themes, one for each system appearance:
// light is floon's website (warm paper, white cards, the coral balloon),
// dark is floon's terminal (its ink-blue ground and bright status colors).
// Both share the coral for what the user does, and the status hues of
// floon's terminal interface for how the agents are doing.

import type { TextStyle } from 'react-native';
import { useColorScheme } from 'react-native';

import type { ProjectColor, Status } from '@/protocol';

import { HUES, oklch, PROJECT_HUES, TONES } from './color';

/** The balloon's coral, the color of the user's own actions. */
const CORAL = '#FF7A5C';
/** The coral's hue on the OKLCH wheel, for its washes. */
const CORAL_HUE = 35;

/** The colors of floon's terminal window, as the website draws it. */
const TERMINAL = { ground: '#111318', bar: '#15181D', line: '#22262E', dim: '#7C828D', text: '#D5D9DF' };

export interface Theme {
  dark: boolean;
  /** The screen behind everything. */
  background: string;
  /** Cards and grouped rows on the background. */
  surface: string;
  /** Fills inside a surface: secondary buttons, pressed rows, inputs. */
  raised: string;
  separator: string;
  text: string;
  secondary: string;
  /** The user's actions: send, the first answer. */
  primary: string;
  onPrimary: string;
  /** The primary as text and icons on the background. */
  primaryInk: string;
  /** The user's own prompts. */
  prompt: string;
  onPrompt: string;
  /** How agents are doing. */
  working: string;
  needs: string;
  done: string;
  danger: string;
  /** Code and terminal output: always a piece of the terminal. */
  code: { background: string; text: string; dim: string; border: string };
  project: Record<ProjectColor, string>;
}

/** A hue of floon's terminal interface, in the tone of a scheme. */
function tone(scheme: 'light' | 'dark', hue: number): string {
  const { lightness, chroma } = TONES[scheme];
  return oklch(lightness, chroma, hue);
}

function projects(scheme: 'light' | 'dark'): Record<ProjectColor, string> {
  return Object.fromEntries(
    Object.entries(PROJECT_HUES).map(([name, hue]) => [name, tone(scheme, hue)]),
  ) as Record<ProjectColor, string>;
}

const light: Theme = {
  dark: false,
  background: '#F7F5F1',
  surface: '#FFFFFF',
  raised: '#F2EFE9',
  separator: '#E2DDD3',
  text: '#16181D',
  secondary: '#5E636D',
  primary: CORAL,
  onPrimary: '#1A1206',
  primaryInk: '#AD533F',
  prompt: '#FFE6DE',
  onPrompt: '#16181D',
  working: tone('light', HUES.accent),
  needs: '#B87D00',
  done: '#1F8A6B',
  danger: tone('light', HUES.danger),
  code: { background: TERMINAL.bar, text: TERMINAL.text, dim: TERMINAL.dim, border: TERMINAL.bar },
  project: projects('light'),
};

const dark: Theme = {
  dark: true,
  background: TERMINAL.ground,
  surface: '#1A1D23',
  raised: TERMINAL.line,
  separator: '#2A2F38',
  text: '#E8EAED',
  secondary: '#8B919C',
  primary: CORAL,
  onPrimary: '#1A1206',
  primaryInk: '#FF957D',
  prompt: oklch(0.34, 0.07, CORAL_HUE),
  onPrompt: '#FBEDE8',
  working: tone('dark', HUES.accent),
  needs: tone('dark', HUES.attention),
  done: tone('dark', HUES.success),
  danger: tone('dark', HUES.danger),
  code: { background: '#0C0E12', text: TERMINAL.text, dim: TERMINAL.dim, border: TERMINAL.line },
  project: projects('dark'),
};

/** The theme of the system's light or dark appearance. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** The color that says how an agent is doing. */
export function statusColor(theme: Theme, status: Status): string {
  switch (status) {
    case 'needs_input':
      return theme.needs;
    case 'working':
      return theme.working;
    case 'ready':
      return theme.done;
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

/**
 * The fonts the app loads, as on the website: Fredoka, round like the
 * balloon, for headings, and JetBrains Mono for code. Text is in the
 * platform's own font. Each weight of a loaded font is a family of its own.
 */
export const FONTS = {
  round: 'Fredoka_500Medium',
  roundBold: 'Fredoka_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
} as const;

export const type = {
  /** Section headings. */
  heading: { fontFamily: FONTS.roundBold, fontSize: 20, lineHeight: 26 },
  /** What an agent asks. */
  question: { fontFamily: FONTS.round, fontSize: 18, lineHeight: 24 },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  callout: { fontSize: 15, lineHeight: 20 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  code: { fontFamily: FONTS.mono, fontSize: 12.5, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

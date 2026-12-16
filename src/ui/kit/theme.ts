// The app's design tokens. Two themes, one for each system appearance:
// light is floon's website (warm paper, white cards, the coral balloon),
// dark is floon's terminal (its ink-blue ground and bright status colors).
// Both share the coral for what the user does, and the status hues of
// floon's terminal interface for how the agents are doing.

import type { TextStyle } from 'react-native';
import { useColorScheme } from 'react-native';

import { HUES, oklch, PROJECT_HUES, type ProjectHue, TONES } from './color';

/** The balloon's coral, the color of the user's own actions. */
export const CORAL = '#FF7A5C';
/** What is drawn on the coral: the balloon's face, text on prompts. */
export const CORAL_INK = '#1A1206';
/** The coral's hue on the OKLCH wheel, for its washes. */
const CORAL_HUE = 35;

/** The colors of floon's terminal window, as the website draws it. */
const TERMINAL = { ground: '#111318', bar: '#15181D', line: '#22262E', dim: '#7C828D', text: '#D5D9DF' };

/** Diffs show on the terminal's ground in both modes: one set of tints. */
const DIFF = {
  added: 'rgba(63, 185, 80, 0.14)',
  removed: 'rgba(248, 81, 73, 0.14)',
  addedWord: 'rgba(63, 185, 80, 0.4)',
  removedWord: 'rgba(248, 81, 73, 0.4)',
  addedMark: '#56D364',
  removedMark: '#F47067',
};

/** QR codes are the same in both modes. */
const QR = { ink: '#16181D', paper: '#FFFFFF' };

export interface Theme {
  dark: boolean;
  /** The screen behind everything. */
  background: string;
  /** Cards and grouped rows on the background. */
  surface: string;
  /** Fills inside a surface: secondary buttons, pressed rows, inputs. */
  raised: string;
  /** The row chosen or pressed in a list on the background, such as the side panel's. */
  selected: string;
  separator: string;
  text: string;
  secondary: string;
  /** The user's actions: send, the first answer. */
  primary: string;
  onPrimary: string;
  /** Icons on the balloon's coral, such as the send button's: white, as messengers draw them. */
  onPrimaryIcon: string;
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
  /** A diff's lines, on the code's background: added and removed, and their changed words. */
  diff: {
    added: string;
    removed: string;
    addedWord: string;
    removedWord: string;
    addedMark: string;
    removedMark: string;
  };
  /** Code within text: a shade under it that it stands out from. */
  codeSpan: string;
  /** Over the screen behind a side panel. */
  scrim: string;
  /** Under what floats over the screen, as a round button does. */
  shadow: string;
  /** Behind a photo shown whole, and on it: black in both modes, as galleries show them. */
  viewer: string;
  onViewer: string;
  viewerBar: string;
  /** A QR code: dark on white in both modes, as cameras read them best. */
  qr: { ink: string; paper: string };
  /** The color of each project hue. */
  project: Record<ProjectHue, string>;
}

/** A hue of floon's terminal interface, in the tone of a scheme. */
function tone(scheme: 'light' | 'dark', hue: number): string {
  const { lightness, chroma } = TONES[scheme];
  return oklch(lightness, chroma, hue);
}

function projects(scheme: 'light' | 'dark'): Record<ProjectHue, string> {
  return Object.fromEntries(Object.entries(PROJECT_HUES).map(([name, hue]) => [name, tone(scheme, hue)])) as Record<
    ProjectHue,
    string
  >;
}

const light: Theme = {
  dark: false,
  background: '#F7F5F1',
  surface: '#FFFFFF',
  raised: '#F2EFE9',
  selected: '#E9E4DA',
  separator: '#E2DDD3',
  text: '#16181D',
  secondary: '#5E636D',
  primary: CORAL,
  onPrimary: CORAL_INK,
  onPrimaryIcon: '#FFFFFF',
  // The coral, deep enough to read as text on paper (4.8:1), and still the coral.
  primaryInk: oklch(0.55, 0.16, CORAL_HUE),
  // The user's prompts in the balloon's own coral, in the ink the website's buttons have on it.
  prompt: CORAL,
  onPrompt: CORAL_INK,
  working: tone('light', HUES.accent),
  needs: '#B87D00',
  done: '#1F8A6B',
  danger: tone('light', HUES.danger),
  code: { background: TERMINAL.bar, text: TERMINAL.text, dim: TERMINAL.dim, border: TERMINAL.bar },
  diff: DIFF,
  codeSpan: '#EAE5DB',
  scrim: 'rgba(0, 0, 0, 0.25)',
  shadow: 'rgba(22, 24, 29, 0.12)',
  viewer: '#000000',
  onViewer: '#FFFFFF',
  viewerBar: 'rgba(0, 0, 0, 0.45)',
  qr: QR,
  project: projects('light'),
};

const dark: Theme = {
  dark: true,
  background: TERMINAL.ground,
  surface: '#1A1D23',
  raised: TERMINAL.line,
  selected: TERMINAL.line,
  separator: '#2A2F38',
  text: '#E8EAED',
  secondary: '#8B919C',
  primary: CORAL,
  onPrimary: CORAL_INK,
  onPrimaryIcon: '#FFFFFF',
  primaryInk: '#FF957D',
  // The same coral as on light, as messengers keep their bubbles in both modes.
  prompt: CORAL,
  onPrompt: CORAL_INK,
  working: tone('dark', HUES.accent),
  needs: tone('dark', HUES.attention),
  done: tone('dark', HUES.success),
  danger: tone('dark', HUES.danger),
  code: { background: '#0C0E12', text: TERMINAL.text, dim: TERMINAL.dim, border: TERMINAL.line },
  diff: DIFF,
  codeSpan: '#262B34',
  scrim: 'rgba(0, 0, 0, 0.5)',
  shadow: 'rgba(0, 0, 0, 0.4)',
  viewer: '#000000',
  onViewer: '#FFFFFF',
  viewerBar: 'rgba(0, 0, 0, 0.45)',
  qr: QR,
  project: projects('dark'),
};

/** The theme of the system's light or dark appearance. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** How far what is pressed fades: buttons, cards, icons. Rows darken to `raised` instead. */
export const PRESSED_OPACITY = 0.7;

/** How far what cannot be pressed now fades. */
export const DISABLED_OPACITY = 0.4;

/** How far what is sent but not yet taken fades, such as a prompt the agent has yet to take. */
export const WAITING_OPACITY = 0.6;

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
  /** A code to read out and compare. */
  display: { fontFamily: FONTS.mono, fontSize: 44, letterSpacing: 4 },
  /** The app's name, and a screen's first words. */
  largeTitle: { fontFamily: FONTS.roundBold, fontSize: 24, lineHeight: 30 },
  /** Section headings. */
  heading: { fontFamily: FONTS.roundBold, fontSize: 20, lineHeight: 26 },
  /** Headings in replies: under `heading`, over `title`. */
  replyHeading: { fontFamily: FONTS.roundBold, fontSize: 19, lineHeight: 25 },
  /** What an agent asks. */
  question: { fontFamily: FONTS.round, fontSize: 18, lineHeight: 24 },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  callout: { fontSize: 15, lineHeight: 20 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  code: { fontFamily: FONTS.mono, fontSize: 12.5, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

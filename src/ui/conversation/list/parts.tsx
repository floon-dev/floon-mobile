// What the conversation list shows besides its entries: what came before
// above the first, "Working…" under the last, fades under the header and the
// composer, and the button back to the latest.

import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { StatusDot } from '@/ui/agents/status-dot';
import { Button } from '@/ui/kit/button';
import { ArrowDownIcon, ClockIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';
import { WAITS_FOR_AGENT } from '@/ui/words';

import type { EarlierEntries } from './earlier';

/** Above the first row: what came before is being read, could not be, or is only in floon. */
export function EarlierHeader({ earlier }: { earlier: EarlierEntries }) {
  const styles = useStyles();
  const theme = useTheme();
  switch (earlier.state) {
    case 'none':
      return null;
    case 'only-in-floon':
      return <Text style={styles.note}>Earlier entries are only in floon</Text>;
    case 'failed':
      return (
        <View style={styles.earlier}>
          <Text style={styles.note}>The earlier entries were not read</Text>
          <Button title="Try again" kind="plain" onPress={earlier.retry} />
        </View>
      );
    default:
      return (
        <View style={styles.earlier}>
          <ActivityIndicator color={theme.secondary} />
        </View>
      );
  }
}

/** Under the last row while the agent works. */
/**
 * Under the last row: the agent works, or the prompts sent wait for it to take
 * them (`waits`). Both as tall, the text in the same place: one turns into the
 * other without moving what is around it.
 */
export function Working({ waits }: { waits?: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.working} accessibilityLabel={waits ? WAITS_FOR_AGENT : 'Working…'}>
      <View style={styles.workingIcon}>
        {waits ? <ClockIcon color={theme.secondary} size={WORKING_ICON} /> : <StatusDot status="working" size={8} />}
      </View>
      <Text style={styles.workingText}>{waits ? WAITS_FOR_AGENT : 'Working…'}</Text>
    </View>
  );
}

/** How wide the icon before "Working…" is, the clock as the dot: the text starts at the same place. */
const WORKING_ICON = 12;

/** The conversation fades out under the header and the composer instead of ending at a line. */
export function EdgeFade({ edge }: { edge: 'top' | 'bottom' }) {
  const theme = useTheme();
  const styles = useStyles();
  const id = `fade-${edge}`;
  return (
    // Drawn in a unit square stretched to its size: as wide as the list,
    // also once the phone turns (a width of 100% stays as first drawn).
    <Svg
      style={[styles.fade, edge === 'top' ? styles.fadeTop : styles.fadeBottom]}
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1={edge === 'top' ? '1' : '0'} x2="0" y2={edge === 'top' ? '0' : '1'}>
          <Stop offset="0" stopColor={theme.background} stopOpacity={0} />
          <Stop offset="1" stopColor={theme.background} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width="1" height="1" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A round button to the end of the conversation; a dot on it when more came. */
export function JumpToLatest({ fresh, onPress }: { fresh: boolean; onPress(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    // Across the bottom, the button in the middle: only the button takes touches.
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={styles.jump}
      pointerEvents="box-none"
    >
      <View>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={fresh ? 'Go to the latest: there is more' : 'Go to the latest'}
          style={({ pressed }) => [styles.jumpButton, pressed ? styles.pressed : null]}
        >
          <ArrowDownIcon color={theme.text} />
        </Pressable>
        {fresh ? <View style={styles.freshDot} /> : null}
      </View>
    </Animated.View>
  );
}

/** The round button to the latest, across. */
const JUMP_SIZE = 40;

/** How tall the strip above the composer is that holds the button to the latest. */
export const JUMP_AREA = JUMP_SIZE + 2 * space.l;

const useStyles = makeStyles((theme) => ({
  note: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  earlier: { alignItems: 'center', paddingBottom: space.l },
  working: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  workingIcon: { width: WORKING_ICON, height: WORKING_ICON, alignItems: 'center', justifyContent: 'center' },
  workingText: { ...type.footnote, color: theme.secondary },
  fade: { position: 'absolute', left: 0, right: 0, height: space.l },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  jump: { position: 'absolute', left: 0, right: 0, bottom: space.l, alignItems: 'center' },
  // A shadow of its own shape: Android's elevation is drawn from a rougher
  // outline, an octagon that shows while the button fades.
  jumpButton: {
    width: JUMP_SIZE,
    height: JUMP_SIZE,
    borderRadius: JUMP_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.separator,
    boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 6, color: theme.shadow }],
  },
  pressed: { backgroundColor: theme.raised },
  freshDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.primary,
    borderWidth: 2,
    borderColor: theme.background,
  },
}));

// How an agent is doing, as a dot: steady, or breathing while it works.
// The animation runs on the UI thread and never draws React again.

import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { Status } from '@/protocol';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type Theme, type, useTheme } from '@/ui/kit/theme';
import { STATUS_WORDS, statusWords } from '@/ui/words';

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

export function StatusDot({ status, size = 10 }: { status: Status; size?: number }) {
  const theme = useTheme();
  const pulse = useSharedValue(1);
  const working = status === 'working';
  useEffect(() => {
    if (working) {
      pulse.value = withRepeat(withTiming(0.35, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    } else {
      cancelAnimation(pulse);
      pulse.value = withTiming(1, { duration: 150 });
    }
  }, [working, pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: statusColor(theme, status) },
        style,
      ]}
    />
  );
}

/**
 * How an agent is doing at the end of a row, only where it matters: nothing
 * while it is ready, a breathing dot while it works, a badge when it needs you.
 */
export function RowStatus({ status, answers = true }: { status: Status; answers?: boolean }) {
  const styles = useStyles();
  // What waits on someone else is said, not marked.
  if (status === 'needs_input' && !answers) return <Text style={styles.waitsText}>{statusWords(status, answers)}</Text>;
  if (status === 'needs_input') {
    return (
      <View style={styles.needs}>
        <Text style={styles.needsText}>{STATUS_WORDS[status]}</Text>
      </View>
    );
  }
  return status === 'working' ? <StatusDot status={status} size={8} /> : null;
}

const useStyles = makeStyles((theme) => ({
  needs: { paddingHorizontal: space.s, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: theme.needs },
  needsText: { ...type.caption, fontWeight: '600', color: theme.background },
  waitsText: { ...type.caption, color: theme.secondary },
}));

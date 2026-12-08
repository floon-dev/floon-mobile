// How an agent is doing, as a dot: steady, or breathing while it works.
// The animation runs on the UI thread and never draws React again.

import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { Status } from '@/protocol';

import { statusColor, useTheme } from './theme';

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

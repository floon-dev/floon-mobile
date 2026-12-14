// Over every screen, what someone asks of the owner: to join one of their
// sessions or to write in it, the first of them, felt as it comes. Swiped
// up, the banner is put away till someone asks anew: the asks wait in the
// session's People, and what it covered of the header is free again.

import { useEffect, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { type AskShown, useAsks } from '@/floon/hooks';
import { notice } from '@/ui/kit/haptics';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type } from '@/ui/kit/theme';

import { AskCard } from './ask-card';

/** How far the banner is swiped up, or how fast, to put it away. */
const AWAY_AFTER = 40;
const AWAY_FASTER = 600;
/** How long it takes to slide out once let go. */
const SLIDE_OUT = 180;
/** How far a finger moves up or down before it swipes the banner rather than presses in it. */
const SWIPE_FROM = 10;
const SPRING = { damping: 20, stiffness: 200 };

const NONE: ReadonlySet<string> = new Set();

/** Which ask it is, among those of every floon. */
const keyOf = (ask: AskShown) => `${ask.machine}/${ask.id}`;

export function AskBanner() {
  const asks = useAsks();
  // The asks put away: the banner shows again for one that comes after.
  const [away, setAway] = useState(NONE);
  // Felt once for each ask that comes; only the asks waiting are kept.
  const felt = useRef(NONE);
  useEffect(() => {
    const now = new Set(asks.map(keyOf));
    if ([...now].some((key) => !felt.current.has(key))) notice();
    felt.current = now;
  }, [asks]);
  const shown = asks.filter((ask) => !away.has(keyOf(ask)));
  const first = shown[0];
  if (!first) return null;
  return (
    <Banner key={keyOf(first)} ask={first} more={shown.length - 1} onAway={() => setAway(new Set(asks.map(keyOf)))} />
  );
}

function Banner({ ask, more, onAway }: { ask: AskShown; more: number; onAway(): void }) {
  const styles = useStyles();
  const { top, left, right } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const lift = useSharedValue(0);
  const pan = usePanGesture({
    activeOffsetY: [-SWIPE_FROM, SWIPE_FROM],
    onUpdate: (event) => lift.set(Math.min(0, event.translationY)),
    onDeactivate: (event) => {
      if (-lift.get() > AWAY_AFTER || event.velocityY < -AWAY_FASTER) {
        lift.set(withTiming(-height / 2, { duration: SLIDE_OUT }, () => scheduleOnRN(onAway)));
      } else {
        lift.set(withSpring(0, SPRING));
      }
    },
  });
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }));
  return (
    <GestureDetector gesture={pan}>
      {/* The view that fades out is the outermost: one fading out inside a
          parent removed with it crashes Android's drawing. */}
      <Animated.View
        entering={FadeInUp}
        exiting={FadeOutUp}
        style={[styles.place, { top: top + space.s, left: left + space.m, right: right + space.m }]}
        accessibilityActions={[{ name: 'escape', label: 'Put away' }]}
        onAccessibilityAction={(event) => event.nativeEvent.actionName === 'escape' && onAway()}
      >
        <Animated.View style={[styles.banner, lifted]}>
          <AskCard ask={ask} />
          <View style={styles.more}>
            <Text style={styles.moreText}>
              {more > 0 ? `${more} more waiting · Swipe up for later` : 'Swipe up for later'}
            </Text>
          </View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((theme) => ({
  place: { position: 'absolute' },
  banner: {
    borderRadius: radius.l,
    backgroundColor: theme.surface,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  more: { alignItems: 'center', paddingBottom: space.m, marginTop: -space.s },
  moreText: { ...type.footnote, color: theme.secondary },
}));

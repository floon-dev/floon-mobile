// A photo shown whole, as galleries show one: on black, pinched or
// double-tapped to zoom, dragged when zoomed, swiped away when not; with
// Share for saving or sending it on.

import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StatusBar, Text, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useCompetingGestures,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CloseIcon, ShareIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';

/** What is shown: where the photo is on the phone, and its name. */
export interface Shown {
  uri: string;
  name: string;
}

const MAX_ZOOM = 5;
const DOUBLE_TAP_ZOOM = 2.5;
/** How far a photo is swiped, or how fast, to put it away. */
const AWAY_AFTER = 120;
const AWAY_FASTER = 1000;
const SPRING = { damping: 20, stiffness: 200 };

/** Shown while rendered: render it only while a photo is open. */
export function ImageViewer({ shown, onClose }: { shown: Shown; onClose(): void }) {
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Viewer shown={shown} onClose={onClose} />
    </Modal>
  );
}

function Viewer({ shown, onClose }: { shown: Shown; onClose(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [chrome, setChrome] = useState(true);
  const toggleChrome = () => setChrome((shownNow) => !shownNow);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  /** How far it is swiped away, while not zoomed. */
  const away = useSharedValue(0);

  useEffect(() => {
    scale.set(1);
    savedScale.set(1);
    for (const value of [x, y, savedX, savedY, away]) value.set(0);
  }, [shown.uri, scale, savedScale, x, y, savedX, savedY, away]);

  /** Keeps the zoomed photo over the screen: no black beyond its edges. */
  const clamp = (value: number, size: number, zoom: number) => {
    'worklet';
    const room = ((zoom - 1) * size) / 2;
    return Math.min(room, Math.max(-room, value));
  };

  const pinch = usePinchGesture({
    onUpdate: (event) => {
      scale.set(Math.min(MAX_ZOOM, Math.max(0.8, savedScale.get() * event.scale)));
    },
    onDeactivate: () => {
      const zoom = Math.max(1, scale.get());
      savedScale.set(zoom);
      scale.set(withSpring(zoom, SPRING));
      savedX.set(clamp(x.get(), width, zoom));
      savedY.set(clamp(y.get(), height, zoom));
      x.set(withSpring(savedX.get(), SPRING));
      y.set(withSpring(savedY.get(), SPRING));
    },
  });

  const pan = usePanGesture({
    maxPointers: 2,
    onUpdate: (event) => {
      if (savedScale.get() > 1) {
        x.set(clamp(savedX.get() + event.translationX, width, scale.get()));
        y.set(clamp(savedY.get() + event.translationY, height, scale.get()));
      } else {
        away.set(event.translationY);
      }
    },
    onDeactivate: (event) => {
      if (savedScale.get() > 1) {
        savedX.set(x.get());
        savedY.set(y.get());
      } else if (Math.abs(away.get()) > AWAY_AFTER || Math.abs(event.velocityY) > AWAY_FASTER) {
        away.set(
          withTiming(Math.sign(away.get() || event.velocityY) * height, { duration: 180 }, () => scheduleOnRN(onClose)),
        );
      } else {
        away.set(withSpring(0, SPRING));
      }
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onDeactivate: (event) => {
      if (event.canceled) return;
      if (savedScale.get() > 1) {
        savedScale.set(1);
        savedX.set(0);
        savedY.set(0);
      } else {
        // Zooms in on where it was tapped.
        savedScale.set(DOUBLE_TAP_ZOOM);
        savedX.set(clamp((width / 2 - event.x) * (DOUBLE_TAP_ZOOM - 1), width, DOUBLE_TAP_ZOOM));
        savedY.set(clamp((height / 2 - event.y) * (DOUBLE_TAP_ZOOM - 1), height, DOUBLE_TAP_ZOOM));
      }
      scale.set(withSpring(savedScale.get(), SPRING));
      x.set(withSpring(savedX.get(), SPRING));
      y.set(withSpring(savedY.get(), SPRING));
    },
  });

  // One tap shows or hides the bars, as galleries do.
  const tap = useTapGesture({
    onDeactivate: (event) => {
      if (!event.canceled) scheduleOnRN(toggleChrome);
    },
  });

  const gesture = useCompetingGestures(useExclusiveGestures(doubleTap, tap), useSimultaneousGestures(pinch, pan));

  const photo = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() + away.get() }, { scale: scale.get() }],
  }));
  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(away.get()), [0, height / 2], [1, 0.2], 'clamp'),
  }));

  const share = () => {
    Sharing.shareAsync(shown.uri, { dialogTitle: shown.name }).catch(() => {});
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <Animated.View style={[styles.backdrop, backdrop]} />
      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.root, photo]}>
          <Image source={{ uri: shown.uri }} style={styles.root} contentFit="contain" accessibilityLabel={shown.name} />
        </Animated.View>
      </GestureDetector>
      {chrome ? (
        <View style={[styles.bar, { paddingTop: insets.top + space.s }]} pointerEvents="box-none">
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.button}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <CloseIcon color={theme.onViewer} size={22} />
          </Pressable>
          <Text style={styles.name} numberOfLines={1}>
            {shown.name}
          </Text>
          <Pressable
            onPress={share}
            hitSlop={12}
            style={styles.button}
            accessibilityRole="button"
            accessibilityLabel="Share"
          >
            <ShareIcon color={theme.onViewer} size={22} />
          </Pressable>
        </View>
      ) : null}
    </GestureHandlerRootView>
  );
}

const useStyles = makeStyles((theme) => ({
  root: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.viewer },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.m,
    paddingBottom: space.s,
    backgroundColor: theme.viewerBar,
  },
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  name: { ...type.callout, flex: 1, textAlign: 'center', color: theme.onViewer },
}));

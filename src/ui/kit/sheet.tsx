// A sheet from the bottom over a dimmed screen, as both platforms offer
// choices now: a handle, an optional title, and what it holds, scrolling
// when long. Tapping beside it, its close button or going back closes it:
// a long one leaves little beside it. One opened from another has a back
// button instead, which going back presses.

import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon, CloseIcon } from './icons';
import { makeStyles } from './styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from './theme';

interface Props {
  open: boolean;
  title?: string;
  /** Shows a back button beside the title instead, for a sheet opened from another. */
  onBack?(): void;
  onClose(): void;
  children: ReactNode;
}

/** The size of the buttons beside the title, and of the room kept for them across. */
const HEADER_BUTTON = 44;

export function Sheet({ open, title, onBack, onClose, children }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const { bottom, top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onBack ?? onClose}
    >
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <Animated.View
        entering={SlideInDown.duration(220)}
        style={[styles.sheet, { maxHeight: height - top - space.xxl, paddingBottom: bottom + space.l }]}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <Pressable
            onPress={onBack ?? onClose}
            accessibilityRole="button"
            accessibilityLabel={onBack ? 'Back' : 'Close'}
            style={({ pressed }) => [styles.headerButton, pressed ? styles.pressed : null]}
          >
            {onBack ? <BackIcon color={theme.text} size={24} /> : <CloseIcon color={theme.text} size={22} />}
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.headerButton} />
        </View>
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => ({
  scrim: { flex: 1, backgroundColor: theme.scrim },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: radius.l,
    borderTopRightRadius: radius.l,
    paddingTop: space.s,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.separator,
    marginBottom: space.m,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, paddingBottom: space.s },
  headerButton: { width: HEADER_BUTTON, height: HEADER_BUTTON, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...type.heading, color: theme.text, flex: 1, textAlign: 'center' },
  pressed: { opacity: PRESSED_OPACITY },
  content: { paddingHorizontal: space.l, gap: space.s },
}));

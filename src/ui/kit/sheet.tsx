// A sheet from the bottom over a dimmed screen, as both platforms offer
// choices now: a handle, an optional title, and what it holds, scrolling
// when long. Tapping beside it or going back closes it.

import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from './styles';
import { radius, space, type } from './theme';

interface Props {
  open: boolean;
  title?: string;
  onClose(): void;
  children: ReactNode;
}

export function Sheet({ open, title, onClose, children }: Props) {
  const styles = useStyles();
  const { bottom, top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <Animated.View
        entering={SlideInDown.duration(220)}
        style={[styles.sheet, { maxHeight: height - top - space.xxl, paddingBottom: bottom + space.l }]}
      >
        <View style={styles.handle} />
        {title ? <Text style={styles.title}>{title}</Text> : null}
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
  title: { ...type.heading, color: theme.text, paddingHorizontal: space.l, paddingBottom: space.s },
  content: { paddingHorizontal: space.l, gap: space.s },
}));

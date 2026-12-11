// The keyboard under a conversation: what is below the list, the composer,
// floats over its end and rises with the keyboard, and the list leaves room
// for it under its last row, so that the list keeps its size and nothing in
// it moves when the keyboard comes or goes.

import { useKeyboardChatComposerInset, useKeyboardScrollToEnd } from '@legendapp/list/keyboard';
import type { LegendListRef } from '@legendapp/list/react-native';
import { type ComponentRef, createContext, type RefObject, useCallback, useRef } from 'react';
import type { View } from 'react-native';
import { KeyboardController } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * How the keyboard closes once a prompt is sent. Under a conversation, the
 * list closes it, so that it does not move while the keyboard goes; on
 * their own, composers let go of their field.
 */
export const CloseKeyboard = createContext<(() => void) | null>(null);

/** How tall what is below is reckoned before it is measured: the composer, closed. */
const BELOW_HEIGHT = 80;

export function useListKeyboard(list: RefObject<LegendListRef | null>) {
  // What is below the list, measured: the room the list leaves for it.
  const belowRef = useRef<ComponentRef<typeof View>>(null);
  const { contentInsetEndAdjustment, onComposerLayout } = useKeyboardChatComposerInset(
    list,
    // Legend types it as React Native's `View` class, which is a component now: what it needs, `measure`, is there.
    belowRef as unknown as Parameters<typeof useKeyboardChatComposerInset>[1],
    BELOW_HEIGHT,
  );
  // While the list scrolls to its end, the keyboard's own moving of it
  // pauses, so that the two do not fight.
  const { freeze, scrollMessageToEnd } = useKeyboardScrollToEnd({ listRef: list });
  const toEnd = useCallback(
    (closeKeyboard: boolean) => scrollMessageToEnd({ animated: true, closeKeyboard }),
    [scrollMessageToEnd],
  );
  // Once a prompt is sent the keyboard closes, with the list still: the
  // prompt moves to the top once it shows.
  const closeKeyboard = useCallback(() => {
    freeze.set(true);
    void KeyboardController.dismiss().finally(() => freeze.set(false));
  }, [freeze]);
  // Below the composer is the bottom inset, which the keyboard covers.
  const { bottom } = useSafeAreaInsets();
  return { belowRef, onBelowLayout: onComposerLayout, contentInsetEndAdjustment, freeze, toEnd, closeKeyboard, bottom };
}

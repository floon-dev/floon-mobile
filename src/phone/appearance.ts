// Whether the app is light, dark, or follows the system, as the user chose
// in Settings. Kept between starts, and set before the first screen shows,
// so that the app never flashes in the other one.

import { useSyncExternalStore } from 'react';
import { Appearance as System } from 'react-native';

import { load, save } from './storage';

export type Appearance = 'system' | 'light' | 'dark';

const KEY = 'appearance';
const CHOICES: readonly Appearance[] = ['system', 'light', 'dark'];

let chosen: Appearance = 'system';
const listeners = new Set<() => void>();

function apply(appearance: Appearance) {
  chosen = appearance;
  System.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  for (const listener of listeners) listener();
}

/** Reads the choice kept, and applies it. */
export async function loadAppearance(): Promise<void> {
  try {
    const stored = await load(KEY);
    if (stored && (CHOICES as string[]).includes(stored)) apply(stored as Appearance);
  } catch {
    // Unreadable: the system's.
  }
}

/** Chooses `appearance`, and keeps the choice. */
export function chooseAppearance(appearance: Appearance) {
  apply(appearance);
  // Applied now; if it cannot be kept, the app starts in the system's next time.
  save(KEY, appearance).catch(() => {});
}

/** The appearance chosen, for the screen that shows the choice. */
export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => chosen,
  );
}

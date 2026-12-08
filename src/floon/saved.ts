// The floons the app is paired with, kept in the secure store.

import type { FloonAddress } from '@/link/floon-link';

import { load, save } from './storage';

const KEY = 'floons';

/** A paired floon. */
export interface SavedFloon extends FloonAddress {
  /** What floon calls itself, e.g. the computer's name. */
  name: string;
  /** When it was paired, in milliseconds since 1970. */
  paired: number;
}

export async function savedFloons(): Promise<SavedFloon[]> {
  const text = await load(KEY);
  if (!text) return [];
  try {
    return JSON.parse(text) as SavedFloon[];
  } catch {
    return [];
  }
}

/** Keeps `floon`, in place of an earlier pairing with the same floon. */
export async function keepFloon(floon: SavedFloon): Promise<void> {
  const floons = (await savedFloons()).filter((known) => known.key !== floon.key);
  await save(KEY, JSON.stringify([...floons, floon]));
}

export async function forgetFloon(key: string): Promise<void> {
  const floons = (await savedFloons()).filter((known) => known.key !== key);
  await save(KEY, JSON.stringify(floons));
}

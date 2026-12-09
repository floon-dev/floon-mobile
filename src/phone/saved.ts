// The floons the app is paired with, kept in the secure store.

import type { FloonAddress } from '@/link/floon-link';

import { readSaved } from './saved-read';
import { load, save } from './storage';

const KEY = 'floons';

/** A paired floon. */
export interface SavedFloon extends FloonAddress {
  /** What floon calls itself, e.g. the computer's name. */
  name: string;
  /** When it was paired, in milliseconds since 1970. */
  paired: number;
  /** What the user calls it in the app, if not by its name. */
  label?: string;
}

/** The paired floons, those kept whole. */
export async function savedFloons(): Promise<SavedFloon[]> {
  const text = await load(KEY);
  return text ? readSaved(text) : [];
}

/** Keeps `floon`, in place of an earlier pairing with the same floon. */
export async function keepFloon(floon: SavedFloon): Promise<void> {
  const known = await savedFloons();
  // Paired again, it keeps the name the user gave it.
  const label = floon.label ?? known.find((each) => each.key === floon.key)?.label;
  const floons = known.filter((each) => each.key !== floon.key);
  await save(KEY, JSON.stringify([...floons, label ? { ...floon, label } : floon]));
}

export async function forgetFloon(key: string): Promise<void> {
  const floons = (await savedFloons()).filter((known) => known.key !== key);
  await save(KEY, JSON.stringify(floons));
}

/** Gives floon `key` the label `label`, or none when empty; the floon as kept now. */
export async function labelFloon(key: string, label: string): Promise<SavedFloon | undefined> {
  const floons = await savedFloons();
  const floon = floons.find((known) => known.key === key);
  if (!floon) return undefined;
  const { label: _, ...rest } = floon;
  const labelled: SavedFloon = label ? { ...rest, label } : rest;
  await save(KEY, JSON.stringify(floons.map((known) => (known.key === key ? labelled : known))));
  return labelled;
}

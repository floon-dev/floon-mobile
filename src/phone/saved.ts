// The floons the app is paired with, and those whose sessions it joined
// as a guest, kept in the secure store.

import type { FloonAddress } from '@/link/floon-link';
import type { PaneId } from '@/protocol';

import { inTurn } from './in-turn';
import { readSaved } from './saved-read';
import { load, save } from './storage';

const KEY = 'floons';

/** Each change reads the list and writes it whole: one at a time, so that none undoes another. */
const change = inTurn();

/** A paired floon. */
export interface SavedFloon extends FloonAddress {
  /** What floon calls itself, e.g. the computer's name. */
  name: string;
  /** When it was paired, in milliseconds since 1970. */
  paired: number;
  /** What the user calls it in the app, if not by its name. */
  label?: string;
  /** Someone else's floon, whose shared sessions the phone joined. */
  guest?: boolean;
  /** The sessions the user left while that floon was away: it is told once it is back. */
  leaving?: PaneId[];
  /** Whether they were every session shared from it the app knew of: till it is back, it is out of sight. */
  leftAll?: boolean;
}

/** The paired floons, those kept whole. */
export async function savedFloons(): Promise<SavedFloon[]> {
  const text = await load(KEY);
  return text ? readSaved(text) : [];
}

/** Keeps `floon`, in place of an earlier pairing with the same floon. */
export function keepFloon(floon: SavedFloon): Promise<void> {
  return change(async () => {
    const known = await savedFloons();
    // Paired again, it keeps the name the user gave it.
    const before = known.find((each) => each.key === floon.key);
    const label = floon.label ?? before?.label;
    // What is still to leave stays, but where `floon` says what it is.
    const leaving = floon.leaving ?? before?.leaving;
    const leftAll = leaving?.length ? (floon.leftAll ?? before?.leftAll) : undefined;
    const floons = known.filter((each) => each.key !== floon.key);
    const kept = {
      ...floon,
      ...(label ? { label } : {}),
      ...(leaving?.length ? { leaving } : {}),
      ...(leftAll ? { leftAll } : {}),
    };
    await save(KEY, JSON.stringify([...floons, kept]));
  });
}

/** Keeps which sessions of floon `key` the user left while it was away, and whether they were all it shared. */
export function keepLeaving(key: string, leaving: PaneId[], leftAll = false): Promise<void> {
  return change(async () => {
    const floons = await savedFloons();
    const kept = floons.map((known) => {
      if (known.key !== key) return known;
      const { leaving: _, leftAll: __, ...rest } = known;
      return leaving.length > 0 ? { ...rest, leaving, ...(leftAll ? { leftAll } : {}) } : rest;
    });
    await save(KEY, JSON.stringify(kept));
  });
}

/** Forgets floon `key`. */
export function forgetFloon(key: string): Promise<void> {
  return change(async () => {
    const floons = (await savedFloons()).filter((known) => known.key !== key);
    await save(KEY, JSON.stringify(floons));
  });
}

/** Gives floon `key` the label `label`, or none when empty; the floon as kept now. */
export function labelFloon(key: string, label: string): Promise<SavedFloon | undefined> {
  return change(async () => {
    const floons = await savedFloons();
    const floon = floons.find((known) => known.key === key);
    if (!floon) return undefined;
    const { label: _, ...rest } = floon;
    const labelled: SavedFloon = label ? { ...rest, label } : rest;
    await save(KEY, JSON.stringify(floons.map((known) => (known.key === key ? labelled : known))));
    return labelled;
  });
}

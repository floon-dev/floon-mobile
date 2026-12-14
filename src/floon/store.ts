// Every floon the app works with, and what it knows of each. Components
// subscribe to the parts they show, and draw again only when those change.

import { create } from 'zustand';

import type { PaneId, Unshare } from '@/protocol';

import { type FloonState, initialState } from './state';

/** A floon the app works with. */
export interface Floon {
  id: string;
  /** What floon calls itself, e.g. the computer's name. */
  name: string;
  /** Someone else's floon, whose shared sessions the phone joined. */
  guest?: boolean;
  /** The sessions the user left while that floon was away, which it is still to hear of. */
  leaving?: PaneId[];
  /** Whether those were every session it shared that the app knew of: what it shares is not known before it is back. */
  leftAll?: boolean;
  state: FloonState;
}

/** Whether the app shows `floon`: not someone else's whose every session the user left while it was away. */
export function shown(floon: Floon): boolean {
  if (!floon.guest || !floon.leaving?.length) return true;
  const shared = floon.state.shared;
  return shared ? shared.length > 0 : !floon.leftAll;
}

interface Floons {
  floons: Record<string, Floon>;
  /** Whether the paired floons were read from the secure store. */
  loaded: boolean;
  /** Why sessions shared with the user ended, on floons forgotten since: by `endedKey`. */
  ended: Record<string, Unshare>;
}

export const useFloons = create<Floons>(() => ({ floons: {}, loaded: false, ended: {} }));

/** Where `ended` keeps why the session in `pane` on `machine` ended. */
export function endedKey(machine: string, pane: PaneId): string {
  return `${machine}/${pane}`;
}

export function setLoaded() {
  useFloons.setState({ loaded: true });
}

/** Adds a floon, or renames one known; `guest` for someone else's, which it keeps once known. */
export function addFloon(id: string, name: string, guest?: boolean) {
  useFloons.setState(({ floons }) => {
    const known = floons[id];
    const isGuest = guest ?? known?.guest;
    const floon: Floon = {
      id,
      name,
      state: known?.state ?? initialState,
      ...(isGuest ? { guest: true } : {}),
      ...(known?.leaving ? { leaving: known.leaving } : {}),
      ...(known?.leftAll ? { leftAll: true } : {}),
    };
    return { floons: { ...floons, [id]: floon } };
  });
}

/** Keeps which sessions of floon `id` the user left while it was away, and whether they were all it shared. */
export function setLeaving(id: string, leaving: PaneId[], leftAll = false) {
  useFloons.setState(({ floons }) => {
    const floon = floons[id];
    if (!floon) return {};
    const { leaving: _, leftAll: __, ...rest } = floon;
    const left = leaving.length > 0 ? { ...rest, leaving, ...(leftAll ? { leftAll } : {}) } : rest;
    return { floons: { ...floons, [id]: left } };
  });
}

/** Changes what the app knows of floon `id`. */
export function updateFloon(id: string, change: (state: FloonState) => FloonState) {
  useFloons.setState(({ floons }) => {
    const floon = floons[id];
    if (!floon) return {};
    const state = change(floon.state);
    return state === floon.state ? {} : { floons: { ...floons, [id]: { ...floon, state } } };
  });
}

/** Forgets floon `id`; why the sessions shared from it ended stays, for the screens that show them. */
export function removeFloon(id: string) {
  useFloons.setState(({ floons, ended }) => {
    if (!floons[id]) return {};
    const { [id]: gone, ...rest } = floons;
    const why = Object.entries(gone.state.unshared ?? {}).map(([pane, reason]) => [endedKey(id, pane), reason]);
    return { floons: rest, ...(why.length > 0 ? { ended: { ...ended, ...Object.fromEntries(why) } } : {}) };
  });
}

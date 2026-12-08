// Every floon the app works with, and what it knows of each. Components
// subscribe to the parts they show, and draw again only when those change.

import { create } from 'zustand';

import { type FloonState, initialState } from './state';

/** A floon the app works with. */
export interface Floon {
  id: string;
  /** What floon calls itself, e.g. the computer's name. */
  name: string;
  state: FloonState;
}

interface Floons {
  floons: Record<string, Floon>;
}

export const useFloons = create<Floons>(() => ({ floons: {} }));

/** Adds a floon, or renames one known. */
export function addFloon(id: string, name: string) {
  useFloons.setState(({ floons }) => ({
    floons: { ...floons, [id]: { id, name, state: floons[id]?.state ?? initialState } },
  }));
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

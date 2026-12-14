// The sessions a guest left while the floon sharing them was away. They
// are gone for the user at once; the floon is told once it is back, and
// they are forgotten once it shares them no more. Pure, so that it is
// tested in Node.

import type { PaneId } from '@/protocol';

import type { FloonState } from './state';

/** Stands for every session shared, where the app does not know which they are: after a restart, while the floon is away. */
export const EVERY = '*' as PaneId;

/** What a floon's news means for the sessions left while it was away. */
export interface Sorted {
  /** What the app shows: the sessions left gone from it. */
  state: FloonState;
  /** The sessions it still shares, to tell it the user left. */
  tell: PaneId[];
  /** The sessions still to leave. */
  leaving: PaneId[];
}

/**
 * Sorts `leaving` against what the floon sent, which made `after` of
 * `before`. Only what it shares anew says which it let go.
 */
export function sortLeaving(leaving: PaneId[], before: FloonState, after: FloonState): Sorted {
  const unchanged = { state: after, tell: [], leaving };
  if (leaving.length === 0) return unchanged;
  let state = after;
  let still = leaving;
  let tell: PaneId[] = [];
  const left = (pane: PaneId) => leaving.includes(EVERY) || leaving.includes(pane);
  if (after.shared && after.shared !== before.shared) {
    const shared = after.shared;
    // Every one stands for those it shares now.
    still = shared.map((session) => session.pane).filter(left);
    tell = still;
    state = { ...state, shared: shared.filter((session) => !left(session.pane)) };
  }
  // Why a session left ends: the user knows.
  if (after.unshared && after.unshared !== before.unshared && Object.keys(after.unshared).some(left)) {
    const unshared = Object.fromEntries(Object.entries(after.unshared).filter(([pane]) => !left(pane)));
    state = { ...state, unshared };
  }
  return state === after && still === leaving ? unchanged : { state, tell, leaving: still };
}

/**
 * What is still to leave of `leaving` once a join on the same floon is
 * allowed. The floon says which session it let the user in to only in
 * what it shares next, with all the others: `EVERY` would take the one
 * just joined for one left, and swallow it. `EVERY` can only stand for
 * sessions shared before this join, and the app knew none of them by
 * pane, else it would hold their panes: they show again, for the user to
 * leave now that the floon is back. The sessions left by pane stay left.
 */
export function leftBeforeJoin(leaving: PaneId[] | undefined): PaneId[] {
  return (leaving ?? []).filter((pane) => pane !== EVERY);
}

/** `state` with the session in `pane` left: gone from what is shared with the user. */
export function withoutSession(state: FloonState, pane: PaneId): FloonState {
  if (!state.shared?.some((session) => session.pane === pane)) return state;
  return { ...state, shared: state.shared.filter((session) => session.pane !== pane) };
}

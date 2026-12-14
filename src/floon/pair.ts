// Pairing with a floon, or joining a session someone shares from theirs,
// for the app: pairs on the wire, then keeps the floon and connects to it.
// Joined, it waits for the session to show, to open it.

import { type Invite, pairWith, type PairingStage } from '@/link/pairing';
import { deviceHello, deviceIdentity, random } from '@/phone/device';
import { keepFloon, type SavedFloon, savedFloons } from '@/phone/saved';
import type { PaneId } from '@/protocol';

import { connect } from './connections';
import { leftBeforeJoin } from './leaving';
import { setLeaving, useFloons } from './store';

export { type Invite, readInvite } from '@/link/pairing';

/** How pairing goes, for the app; joined, the session shared, once it shows. */
export type Pairing =
  Exclude<PairingStage, { stage: 'allowed' }> | { stage: 'paired'; floon: SavedFloon; pane?: PaneId };

/** How long a session joined may take to show before the app gives up waiting for it. */
const SHOWS_WITHIN = 10_000;

/**
 * Pairs with the floon that invited, or joins the session it shares as
 * `person`; tells `report` how it goes. Returns a function that cancels it.
 */
export function pair(invite: Invite, report: (pairing: Pairing) => void, person?: string): () => void {
  let cancel: (() => void) | null = null;
  let cancelled = false;
  const join = invite.purpose === 'join';
  void Promise.all([deviceIdentity(), savedFloons()]).then(([identity, saved]) => {
    if (cancelled) return;
    // A floon of the user's own: its sessions are already theirs, and a
    // second link to it would take the place of the one there is.
    const own = join ? saved.find((each) => each.key === invite.floon && !each.guest) : undefined;
    if (own) {
      const name = own.label || own.name;
      return report({ stage: 'failed', reason: `${name} is your own machine. Its sessions are in your list.` });
    }
    const hello = deviceHello(join ? person : undefined);
    cancel = pairWith(invite, { identity, hello, random }, (stage) => {
      if (stage.stage !== 'allowed') return report(stage);
      // At once: what the floon shares next has the session joined in it.
      if (join) {
        const floon = useFloons.getState().floons[invite.floon];
        if (floon?.leaving) setLeaving(invite.floon, leftBeforeJoin(floon.leaving));
      }
      void keep(invite, stage.name)
        .then(async (floon) => {
          const before = new Set(sharedPanes(floon.key));
          await connect(floon);
          const pane = floon.guest ? await newShared(floon.key, before) : undefined;
          report({ stage: 'paired', floon, ...(pane ? { pane } : {}) });
        })
        .catch(() => report({ stage: 'failed', reason: 'Let in, but the app could not keep it.' }));
    });
  });
  return () => {
    cancelled = true;
    if (cancel) cancel();
    else report({ stage: 'failed', reason: 'Cancelled.' });
  };
}

/** Keeps the floon that let the phone in: one of the user's own stays so, joined or not. */
async function keep(invite: Invite, name: string): Promise<SavedFloon> {
  const known = (await savedFloons()).find((each) => each.key === invite.floon);
  const guest = invite.purpose === 'join' && (known ? known.guest === true : true);
  const floon: SavedFloon = {
    ...(known?.label ? { label: known.label } : {}),
    key: invite.floon,
    relay: invite.relay,
    name,
    paired: known?.paired ?? Date.now(),
    ...(guest ? { guest } : {}),
    // Joined, the session joined is not taken for one left (`leftBeforeJoin`).
    ...(guest ? { leaving: leftBeforeJoin(known?.leaving), leftAll: false } : {}),
  };
  await keepFloon(floon);
  return floon;
}

/** The panes shared with the user on floon `id`, as the app knows them. */
function sharedPanes(id: string): PaneId[] {
  return useFloons.getState().floons[id]?.state.shared?.map((session) => session.pane) ?? [];
}

/** The first session shared on floon `id` that is not one of `before`, once it shows; `undefined` if it does not. */
function newShared(id: string, before: Set<PaneId>): Promise<PaneId | undefined> {
  return new Promise((resolve) => {
    const find = () => sharedPanes(id).find((pane) => !before.has(pane));
    const settle = (pane: PaneId | undefined) => {
      clearTimeout(timeout);
      stop();
      resolve(pane);
    };
    const timeout = setTimeout(() => settle(undefined), SHOWS_WITHIN);
    const stop = useFloons.subscribe(() => {
      const pane = find();
      if (pane) settle(pane);
    });
    const now = find();
    if (now) settle(now);
  });
}

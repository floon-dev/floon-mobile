// Pairing with a floon, for the app: pairs on the wire, then keeps the
// floon and connects to it.

import { type Invite, pairWith, type PairingStage } from '@/link/pairing';

import { connect } from './connections';
import { deviceHello, deviceIdentity, random } from '@/phone/device';
import { keepFloon, type SavedFloon } from '@/phone/saved';

export { type Invite, readInvite } from '@/link/pairing';

/** How pairing goes, for the app. */
export type Pairing = Exclude<PairingStage, { stage: 'allowed' }> | { stage: 'paired'; floon: SavedFloon };

/** Pairs with the floon that invited; tells `report` how it goes. Returns a function that cancels it. */
export function pair(invite: Invite, report: (pairing: Pairing) => void): () => void {
  let cancel: (() => void) | null = null;
  let cancelled = false;
  void deviceIdentity().then((identity) => {
    if (cancelled) return;
    cancel = pairWith(invite, { identity, hello: deviceHello(), random }, (stage) => {
      if (stage.stage !== 'allowed') return report(stage);
      const floon: SavedFloon = { key: invite.floon, relay: invite.relay, name: stage.name, paired: Date.now() };
      void keepFloon(floon)
        .then(() => connect(floon))
        .then(
          () => report({ stage: 'paired', floon }),
          () => report({ stage: 'failed', reason: 'Paired, but the app could not keep it.' }),
        );
    });
  });
  return () => {
    cancelled = true;
    if (cancel) cancel();
    else report({ stage: 'failed', reason: 'Cancelled.' });
  };
}

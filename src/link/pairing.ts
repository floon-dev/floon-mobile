// Pairing with a floon, or joining a session someone shares, on the wire:
// from the link in the QR code floon shows to floon's decision. The app
// reaches floon through the relay with the invite's token, proves in the
// handshake that it saw the code (its secret is the pre-shared key), and
// waits for floon's user to allow it.

import { fromBase64, fromUtf8, utf8 } from './bytes';
import type { DeviceHello } from './floon-link';
import { type Channel, Handshake, Kind, type Random } from './noise';
import { type Identity, pairingToken, relayAt } from './relay';

/** What an invite lets the phone do: pair as the owner's, or join a shared session. */
export type Purpose = 'pair' | 'join';

/** What the link of a pairing code, or of a shared session, holds. */
export interface Invite {
  purpose: Purpose;
  relay: string;
  /** floon's key, as text. */
  floon: string;
  secret: Uint8Array;
}

/**
 * Reads `https://floon.dev/pair#1.<relay>.<floon key>.<secret>`, as floon's
 * QR code holds it, or the `join` link of a shared session; `null` if the
 * text is not one.
 */
export function readInvite(text: string): Invite | null {
  const [start = '', fragment] = text.trim().split('#');
  const purpose: Purpose = start.replace(/\/+$/, '').endsWith('/join') ? 'join' : 'pair';
  const [version, relay, floon, secret, ...rest] = fragment?.split('.') ?? [];
  if (version !== '1' || rest.length > 0 || !relay || !floon || !secret) return null;
  const relayBytes = fromBase64(relay);
  const secretBytes = fromBase64(secret);
  if (!relayBytes || secretBytes?.length !== 32 || fromBase64(floon)?.length !== 32) return null;
  const address = fromUtf8(relayBytes);
  if (!/^wss?:\/\/[^\s]+$/.test(address)) return null;
  return { purpose, relay: address, floon, secret: secretBytes };
}

/** The most of floon's name the app takes. */
const LONGEST_NAME = 64;

/** How pairing goes. */
export type PairingStage =
  | { stage: 'connecting' }
  /** floon asks its user, showing `code`; `name` is floon's. */
  | { stage: 'compare'; code: string; name: string }
  | { stage: 'allowed'; name: string }
  | { stage: 'failed'; reason: string };

/** Who pairs. */
export interface Pairer {
  identity: Identity;
  hello: DeviceHello;
  random: Random;
}

/** How long floon may take to answer, before the user decides. */
const ANSWER_WITHIN = 20_000;

/** Why pairing or joining failed, in the words of each. */
const FAILED: Record<Purpose, { silent: string; used: string; denied: string }> = {
  pair: {
    silent: 'floon did not answer. Is it running, and the code still shown?',
    used: 'This code was used or is no longer valid. Show a new one in floon.',
    denied: 'Not allowed in floon.',
  },
  join: {
    silent: 'Their machine did not answer. Is it on, with floon running?',
    used: 'This link expired. Ask for a new one.',
    denied: 'Not let in.',
  },
};

/**
 * Pairs `pairer` with the floon that invited; tells `report` how it goes,
 * until it is allowed or failed. Returns a function that cancels it.
 */
export function pairWith(invite: Invite, pairer: Pairer, report: (stage: PairingStage) => void): () => void {
  const floonKey = fromBase64(invite.floon);
  const relay = relayAt(invite.relay, pairer.identity);
  let over = false;
  let handshake: Handshake | null = null;
  let channel: Channel | null = null;
  let name = 'floon';

  const end = (stage: PairingStage) => {
    if (over) return;
    over = true;
    clearTimeout(timeout);
    detach();
    stopErrors();
    report(stage);
  };
  const words = FAILED[invite.purpose];
  const timeout = setTimeout(() => end({ stage: 'failed', reason: words.silent }), ANSWER_WITHIN);

  const stopErrors = relay.onError((code) => {
    if (code === 'invite_unknown') end({ stage: 'failed', reason: words.used });
  });
  const detach = relay.attach(invite.floon, {
    ready: () => relay.pair(invite.floon, pairingToken(invite.secret)),
    online() {
      if (handshake || channel || !floonKey) return;
      const payload = utf8(JSON.stringify(pairer.hello));
      handshake = new Handshake({
        secret: pairer.identity.secret,
        floon: floonKey,
        psk: invite.secret,
        payload,
        random: pairer.random,
      });
      relay.send(invite.floon, handshake.first);
    },
    offline() {
      if (channel || handshake) end({ stage: 'failed', reason: 'floon went offline.' });
    },
    frame(body) {
      try {
        if (body[0] === Kind.accept && handshake) {
          const done = handshake.finish(body.subarray(1));
          handshake = null;
          channel = done.channel;
          const said = (JSON.parse(fromUtf8(done.payload)) as { name?: unknown } | null)?.name;
          if (typeof said === 'string' && said.trim()) name = said.trim().slice(0, LONGEST_NAME);
          // The user decides now, without a hurry.
          clearTimeout(timeout);
          report({ stage: 'compare', code: done.code, name });
        } else if (body[0] === Kind.data && channel) {
          const message = channel.open(body.subarray(1));
          if (!message) return;
          const { pairing } = JSON.parse(fromUtf8(message)) as { pairing?: unknown };
          end(pairing === 'allowed' ? { stage: 'allowed', name } : { stage: 'failed', reason: words.denied });
        }
      } catch {
        end({ stage: 'failed', reason: 'This is not the floon of the code.' });
      }
    },
  });
  report({ stage: 'connecting' });
  return () => end({ stage: 'failed', reason: 'Cancelled.' });
}

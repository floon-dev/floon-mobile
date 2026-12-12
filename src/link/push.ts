// A push notification from floon, sealed to this device's key, so that
// neither the relay nor the push service reads it: floon's key, a key made
// for it alone, and the notification encrypted with ChaCha20-Poly1305, as
// URL-safe Base64. Its key is derived with HKDF-SHA256 from two X25519
// secrets: the one-time key's with the device's, and floon's own with the
// device's. The second shows that floon sent it: the relay, which knows
// the device's key, cannot make it.
//
// floon seals it (`crates/remote/src/push.rs`); both test the same example.

import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { aead } from './aead';
import { concat, fromBase64, toBase64, utf8 } from './bytes';

/** What the key is derived for. */
const CONTEXT = utf8('floon push v1');

/** Every key opens one notification: the nonce is fixed. */
const NONCE = new Uint8Array(12);

const KEY = 32;

/** What floon tells: worked out by floon, shown as it is. */
export interface PushNotification {
  /** The agent's pane, which a tap opens. */
  pane: string;
  attention: 'needs_you' | 'done';
  title: string;
  body: string;
}

/** What `sealed` holds, opened with the device's `secret`: the floon that sent it, by its key, and what it tells; `null` if it is not one for this device. */
export function openPush(secret: Uint8Array, sealed: string): { floon: string; notification: PushNotification } | null {
  const bytes = fromBase64(sealed);
  if (!bytes || bytes.length < 2 * KEY) return null;
  const floon = bytes.subarray(0, KEY);
  const once = bytes.subarray(KEY, 2 * KEY);
  try {
    const secrets = concat(x25519.getSharedSecret(secret, once), x25519.getSharedSecret(secret, floon));
    // A key of low order makes a secret anyone knows: floon makes none of those.
    if (isZero(secrets.subarray(0, KEY)) || isZero(secrets.subarray(KEY))) return null;
    const salt = concat(floon, once, x25519.getPublicKey(secret));
    const key = hkdf(sha256, secrets, salt, CONTEXT, KEY);
    const plain = aead().decrypt(key, NONCE, new Uint8Array(0), bytes.subarray(2 * KEY));
    const notification = JSON.parse(new TextDecoder().decode(plain)) as PushNotification;
    return { floon: toBase64(floon), notification };
  } catch {
    return null;
  }
}

const isZero = (bytes: Uint8Array) => bytes.every((byte) => byte === 0);

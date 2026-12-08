// The encryption between the app and floon, end to end through the relay:
// Noise, as floon's `remote` crate does it (crates/remote/src/noise.rs).
// The app starts, as it knows floon's key from the pairing code:
//
// - to pair, Noise_IKpsk1_25519_ChaChaPoly_BLAKE2s, with the code's secret
//   as the pre-shared key;
// - afterwards, Noise_IK_25519_ChaChaPoly_BLAKE2s.
//
// Each frame's body starts with a byte that says what it is; a message
// longer than one Noise message travels in parts, each starting with a
// byte that says whether more follow.

import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { x25519 } from '@noble/curves/ed25519.js';
import { blake2s } from '@noble/hashes/blake2.js';
import { hmac } from '@noble/hashes/hmac.js';

import { concat, utf8 } from './bytes';

/** Binds both sides' handshakes to this protocol. */
const PROLOGUE = utf8('floon remote v1');

/** What a frame's body is, its first byte. */
export const Kind = { connect: 1, pair: 2, accept: 3, data: 4 } as const;

const MAX_MESSAGE = 65_535;
const TAG = 16;
/** Of a part: what follows the byte that says whether more follow. */
const PART = MAX_MESSAGE - TAG - 1;
/** The longest message, in all its parts. */
const MAX_PLAIN = 16 * 1024 * 1024;

export type Random = (length: number) => Uint8Array;

const hash = (data: Uint8Array) => blake2s(data);
const mac = (key: Uint8Array, data: Uint8Array) => hmac(blake2s, key, data);

/** Noise's HKDF, with BLAKE2s: two or three keys from `ck` and `input`. */
function hkdf(ck: Uint8Array, input: Uint8Array, count: 2 | 3): Uint8Array[] {
  const key = mac(ck, input);
  const first = mac(key, Uint8Array.of(1));
  const second = mac(key, concat(first, Uint8Array.of(2)));
  if (count === 2) return [first, second];
  return [first, second, mac(key, concat(second, Uint8Array.of(3)))];
}

/** ChaCha20-Poly1305's nonce of Noise: 4 zero bytes, then the count, little-endian. */
function nonce(count: number): Uint8Array {
  const bytes = new Uint8Array(12);
  new DataView(bytes.buffer).setBigUint64(4, BigInt(count), true);
  return bytes;
}

/** Encrypts with one key, counting its messages. */
class CipherState {
  private count = 0;

  constructor(private readonly key: Uint8Array | null = null) {}

  get hasKey() {
    return this.key !== null;
  }

  encrypt(ad: Uint8Array, plain: Uint8Array): Uint8Array {
    if (!this.key) return plain;
    return chacha20poly1305(this.key, nonce(this.count++), ad).encrypt(plain);
  }

  /** Throws if the message is not authentic. */
  decrypt(ad: Uint8Array, sealed: Uint8Array): Uint8Array {
    if (!this.key) return sealed;
    return chacha20poly1305(this.key, nonce(this.count++), ad).decrypt(sealed);
  }
}

/** Noise's symmetric state: the chaining key, the hash, the key. */
class SymmetricState {
  private ck: Uint8Array;
  h: Uint8Array;
  private cipher = new CipherState();

  constructor(name: string) {
    const bytes = utf8(name);
    this.h = bytes.length <= 32 ? concat(bytes, new Uint8Array(32 - bytes.length)) : hash(bytes);
    this.ck = this.h;
  }

  mixHash(data: Uint8Array) {
    this.h = hash(concat(this.h, data));
  }

  mixKey(input: Uint8Array) {
    const [ck, key] = hkdf(this.ck, input, 2);
    this.ck = ck;
    this.cipher = new CipherState(key);
  }

  mixKeyAndHash(input: Uint8Array) {
    const [ck, h, key] = hkdf(this.ck, input, 3);
    this.ck = ck;
    this.mixHash(h);
    this.cipher = new CipherState(key);
  }

  encryptAndHash(plain: Uint8Array): Uint8Array {
    const sealed = this.cipher.encrypt(this.h, plain);
    this.mixHash(sealed);
    return sealed;
  }

  decryptAndHash(sealed: Uint8Array): Uint8Array {
    const plain = this.cipher.decrypt(this.h, sealed);
    this.mixHash(sealed);
    return plain;
  }

  /** The keys to send and to receive with, as the one who started. */
  split(): [CipherState, CipherState] {
    const [send, receive] = hkdf(this.ck, new Uint8Array(0), 2);
    return [new CipherState(send), new CipherState(receive)];
  }
}

/** What the app's handshake needs. */
export interface Start {
  /** The app's secret key. */
  secret: Uint8Array;
  /** floon's public key. */
  floon: Uint8Array;
  /** The pairing's secret, to pair. */
  psk?: Uint8Array;
  /** Said in the first message: who the app is. */
  payload: Uint8Array;
  random: Random;
}

/** The app's side of a handshake, its first message written. */
export class Handshake {
  private readonly state: SymmetricState;
  private readonly ephemeral: Uint8Array;
  private readonly secret: Uint8Array;
  private readonly pairing: boolean;
  /** The first frame's body, its kind included. */
  readonly first: Uint8Array;

  constructor({ secret, floon, psk, payload, random }: Start) {
    const pairing = psk !== undefined;
    this.state = new SymmetricState(`Noise_IK${pairing ? 'psk1' : ''}_25519_ChaChaPoly_BLAKE2s`);
    this.secret = secret;
    this.ephemeral = random(32);
    const state = this.state;
    state.mixHash(PROLOGUE);
    state.mixHash(floon);
    // -> e, es, s, ss (, psk)
    const ephemeral = x25519.getPublicKey(this.ephemeral);
    state.mixHash(ephemeral);
    if (pairing) state.mixKey(ephemeral);
    state.mixKey(x25519.getSharedSecret(this.ephemeral, floon));
    const sealedKey = state.encryptAndHash(x25519.getPublicKey(secret));
    state.mixKey(x25519.getSharedSecret(secret, floon));
    if (psk) state.mixKeyAndHash(psk);
    const sealedPayload = state.encryptAndHash(payload);
    this.first = concat(Uint8Array.of(pairing ? Kind.pair : Kind.connect), ephemeral, sealedKey, sealedPayload);
    this.pairing = pairing;
  }

  /**
   * Reads floon's answer (a frame's body after its kind): what floon said,
   * the channel, and the code both sides show. Throws if it is not
   * floon's.
   */
  finish(answer: Uint8Array): { payload: Uint8Array; channel: Channel; code: string } {
    const state = this.state;
    // <- e, ee, se
    const ephemeral = answer.subarray(0, 32);
    state.mixHash(ephemeral);
    if (this.pairing) state.mixKey(ephemeral);
    state.mixKey(x25519.getSharedSecret(this.ephemeral, ephemeral));
    state.mixKey(x25519.getSharedSecret(this.secret, ephemeral));
    const payload = state.decryptAndHash(answer.subarray(32));
    const code = codeOf(state.h);
    const [send, receive] = state.split();
    return { payload, channel: new Channel(send, receive), code };
  }
}

/** Six digits from the handshake, to compare with what floon shows. */
function codeOf(h: Uint8Array): string {
  const number = new DataView(h.buffer, h.byteOffset).getUint32(0) % 1_000_000;
  const digits = number.toString().padStart(6, '0');
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

/** An open channel: seals messages into frames, opens frames into messages. */
export class Channel {
  private parts: Uint8Array[] = [];
  private length = 0;

  constructor(
    private readonly sending: CipherState,
    private readonly receiving: CipherState,
  ) {}

  /** The frames' bodies, kinds included, that carry `message`. */
  seal(message: Uint8Array): Uint8Array[] {
    const count = Math.max(1, Math.ceil(message.length / PART));
    const frames: Uint8Array[] = [];
    for (let index = 0; index < count; index++) {
      const part = message.subarray(index * PART, (index + 1) * PART);
      const plain = concat(Uint8Array.of(index + 1 < count ? 1 : 0), part);
      frames.push(concat(Uint8Array.of(Kind.data), this.sending.encrypt(new Uint8Array(0), plain)));
    }
    return frames;
  }

  /**
   * Opens a part (a frame's body after its kind): the whole message once
   * its last part came. Throws if a part is not authentic.
   */
  open(part: Uint8Array): Uint8Array | null {
    const plain = this.receiving.decrypt(new Uint8Array(0), part);
    if (plain.length === 0) throw new Error('empty part');
    this.length += plain.length - 1;
    if (this.length > MAX_PLAIN) throw new Error('message too long');
    this.parts.push(plain.subarray(1));
    if (plain[0] !== 0) return null;
    const message = concat(...this.parts);
    this.parts = [];
    this.length = 0;
    return message;
  }
}

/** A secret key's public half. */
export const publicKey = (secret: Uint8Array) => x25519.getPublicKey(secret);

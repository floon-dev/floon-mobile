// ChaCha20-Poly1305, the cipher of every frame. In JavaScript it is slow
// (about 2 MB/s in a debug build), so the app hands the link a native one
// when it has one: any with the API of Node's `crypto`, which the tests
// check against the JavaScript one.

import { chacha20poly1305 } from '@noble/ciphers/chacha.js';

import { concat } from './bytes';

const TAG = 16;

/** Encrypts and decrypts one message with a key and a nonce of 12 bytes. */
export interface Aead {
  encrypt(key: Uint8Array, nonce: Uint8Array, ad: Uint8Array, plain: Uint8Array): Uint8Array;
  /** Throws if the message is not authentic. */
  decrypt(key: Uint8Array, nonce: Uint8Array, ad: Uint8Array, sealed: Uint8Array): Uint8Array;
}

/** In JavaScript: works everywhere. */
export const javascriptAead: Aead = {
  encrypt: (key, nonce, ad, plain) => chacha20poly1305(key, nonce, ad).encrypt(plain),
  decrypt: (key, nonce, ad, sealed) => chacha20poly1305(key, nonce, ad).decrypt(sealed),
};

interface Cipher {
  setAAD(ad: Uint8Array): unknown;
  update(data: Uint8Array): Uint8Array;
  final(): Uint8Array;
}

/** What of Node's `crypto` ChaCha20-Poly1305 takes. */
export interface CipherModule {
  createCipheriv(
    algorithm: 'chacha20-poly1305',
    key: Uint8Array,
    iv: Uint8Array,
    options: { authTagLength: number },
  ): Cipher & { getAuthTag(): Uint8Array };
  createDecipheriv(
    algorithm: 'chacha20-poly1305',
    key: Uint8Array,
    iv: Uint8Array,
    options: { authTagLength: number },
  ): Cipher & { setAuthTag(tag: Uint8Array): unknown };
}

/** With a module that has the API of Node's `crypto`: Node's own, or a native one in the app. */
export function moduleAead(crypto: CipherModule): Aead {
  return {
    encrypt(key, nonce, ad, plain) {
      const cipher = crypto.createCipheriv('chacha20-poly1305', key, nonce, { authTagLength: TAG });
      cipher.setAAD(ad);
      return concat(cipher.update(plain), cipher.final(), cipher.getAuthTag());
    },
    decrypt(key, nonce, ad, sealed) {
      if (sealed.length < TAG) throw new Error('The message is too short to be authentic');
      const decipher = crypto.createDecipheriv('chacha20-poly1305', key, nonce, { authTagLength: TAG });
      decipher.setAAD(ad);
      decipher.setAuthTag(sealed.subarray(sealed.length - TAG));
      return concat(decipher.update(sealed.subarray(0, sealed.length - TAG)), decipher.final());
    },
  };
}

let used: Aead = javascriptAead;

/** Has every link encrypt with `aead` from now on: the app's native one. */
export function setAead(aead: Aead) {
  used = aead;
}

/** The cipher links encrypt with. */
export function aead(): Aead {
  return used;
}

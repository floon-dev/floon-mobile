// The phone's own ChaCha20-Poly1305, in native code through OpenSSL: the
// JavaScript one decrypts what floon sends far slower.

import { type CipherModule, javascriptAead, moduleAead, setAead } from '@/link/aead';

/**
 * Has the links encrypt natively, once a message sealed natively opens in
 * JavaScript and back; else, say in a build without the module, they keep
 * the JavaScript cipher.
 */
export function encryptNatively() {
  try {
    // Required here, not imported: a build without the native module keeps working.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const crypto = require('react-native-quick-crypto').default as CipherModule;
    const native = moduleAead(crypto);
    const key = new Uint8Array(32).fill(7);
    const nonce = new Uint8Array(12).fill(1);
    const ad = Uint8Array.of(1, 2, 3);
    const plain = Uint8Array.of(4, 5, 6, 7);
    const sealed = native.encrypt(key, nonce, ad, plain);
    const opened = javascriptAead.decrypt(key, nonce, ad, sealed);
    const back = native.decrypt(key, nonce, ad, javascriptAead.encrypt(key, nonce, ad, plain));
    if (opened.join() !== plain.join() || back.join() !== plain.join()) throw new Error('The native cipher disagrees');
    setAead(native);
  } catch (error) {
    console.warn('Encrypting in JavaScript:', error);
  }
}

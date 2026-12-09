/// <reference types="node" />
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';

import { type CipherModule, javascriptAead, moduleAead } from './aead';

// Node's crypto has the API the app's native one has: what one seals, the other opens.
const native = moduleAead(crypto as unknown as CipherModule);

test('a module with the API of Node crypto seals and opens as the JavaScript cipher does', () => {
  const key = crypto.randomBytes(32);
  const nonce = crypto.randomBytes(12);
  const ad = crypto.randomBytes(32);
  for (const length of [0, 1, 1000, 65_518]) {
    const plain = new Uint8Array(crypto.randomBytes(length));
    const sealed = javascriptAead.encrypt(key, nonce, ad, plain);
    assert.deepEqual(native.encrypt(key, nonce, ad, plain), sealed);
    assert.deepEqual(native.decrypt(key, nonce, ad, sealed), plain);
    assert.deepEqual(javascriptAead.decrypt(key, nonce, ad, native.encrypt(key, nonce, ad, plain)), plain);
  }
});

test('a message changed on the way, or with other data, is not opened', () => {
  const key = crypto.randomBytes(32);
  const nonce = crypto.randomBytes(12);
  const ad = new Uint8Array(4);
  const sealed = native.encrypt(key, nonce, ad, new Uint8Array([1, 2, 3]));
  const changed = sealed.slice();
  changed[0] ^= 1;
  assert.throws(() => native.decrypt(key, nonce, ad, changed));
  assert.throws(() => native.decrypt(key, nonce, new Uint8Array([1]), sealed));
  assert.throws(() => native.decrypt(key, nonce, ad, sealed.subarray(0, 10)));
});

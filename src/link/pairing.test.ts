/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toBase64, utf8 } from './bytes';
import { readInvite } from './pairing';

const relay = toBase64(utf8('wss://relay.floon.dev'));
const floon = toBase64(new Uint8Array(32).fill(9));
const secret = toBase64(new Uint8Array(32).fill(1));

test('the link of floon’s code is read', () => {
  const invite = readInvite(`  https://floon.dev/pair#1.${relay}.${floon}.${secret}\n`);
  assert.deepEqual(invite, { relay: 'wss://relay.floon.dev', floon, secret: new Uint8Array(32).fill(1) });
});

test('other links are not invites', () => {
  for (const text of [
    'https://floon.dev/pair',
    `https://floon.dev/pair#2.${relay}.${floon}.${secret}`,
    `https://floon.dev/pair#1.${relay}.${floon}`,
    `https://floon.dev/pair#1.${relay}.${floon}.${secret}.more`,
    `https://floon.dev/pair#1.${relay}.${floon}.${secret.slice(2)}`,
    `https://floon.dev/pair#1.${toBase64(utf8('https://evil.example'))}.${floon}.${secret}`,
    `https://floon.dev/pair#1.${toBase64(utf8('wss://a b'))}.${floon}.${secret}`,
  ]) {
    assert.equal(readInvite(text), null, text);
  }
});

/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toBase64 } from './bytes';
import { publicKey } from './noise';
import { pairingToken, prove } from './relay';

const filled = (byte: number) => new Uint8Array(32).fill(byte);

// The same values as floon's relay (crates/relay/src/wire.rs).
test('tokens are the relay’s', () => {
  assert.equal(toBase64(pairingToken(filled(1))), 'yUgd6hAziLY8HQkqesgz5WJgoAIZgh9vLqIlAVWjsII');
});

test('proofs are the relay’s', () => {
  const identity = { secret: filled(3), key: publicKey(filled(3)) };
  assert.equal(toBase64(prove(identity, publicKey(filled(5)))), 'LqIYVEycB2vWh_7IRpMVGxD9mWEXMivasc-3cGwuYsU');
});

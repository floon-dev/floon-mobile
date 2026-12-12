/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromBase64, toBase64 } from './bytes';
import { publicKey } from './noise';
import { openPush } from './push';

const secret = (byte: number) => new Uint8Array(32).fill(byte);

/** floon's example (`crates/remote/src/push.rs`): sealed by the floon with secret 1 to the device with secret 2. */
const EXAMPLE =
  'pOCSkrZRwni5dyxWn1-puxPZBrRqtoyd-dwrRAn4ogld_t07a9R_b6KO4V2WnVuw6lN3TUiL2vnfHG4BJLPvIh_S6RED1LfpaBla4k5EPQkwrLHVIZqd0vVAj2KjzPafhjA5nhteRHC-plhDUi8IqqAr7Hgbb57FUNxXKsKkG2drl5jfo6LW26f6BlV1AtPWMKujMBcbfRf6qPtYzlIecKHzB1cB5ZeQ-z0bW1X-DW8eV3VCgAriTJ2P5DxwQhH2RdkRjcBBWPeZ2_j5hK2GjyvJvkOm3hJZZss';

test('the device opens what floon sealed, and knows which floon sent it', () => {
  assert.deepEqual(openPush(secret(2), EXAMPLE), {
    floon: toBase64(publicKey(secret(1))),
    notification: {
      pane: '01JFFQ8V6Z2N0Y3C4D5E6F7G8H',
      attention: 'needs_you',
      title: 'building-floon needs you',
      body: 'floon · Do you want to proceed?',
    },
  });
});

test('another device, or what was changed on the way, opens nothing', () => {
  assert.equal(openPush(secret(4), EXAMPLE), null);
  const changed = EXAMPLE.slice(0, -2) + (EXAMPLE.endsWith('ss') ? 'tt' : 'ss');
  assert.equal(openPush(secret(2), changed), null);
  // Another floon's key in front: the relay cannot pass it off as floon's.
  const bytes = fromBase64(EXAMPLE)!;
  bytes.set(publicKey(secret(5)), 0);
  assert.equal(openPush(secret(2), toBase64(bytes)), null);
  assert.equal(openPush(secret(2), 'not base64!'), null);
  assert.equal(openPush(secret(2), ''), null);
});

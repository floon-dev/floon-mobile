/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toBase64, utf8 } from './bytes';
import { Handshake, Kind, publicKey } from './noise';

const filled = (byte: number) => new Uint8Array(32).fill(byte);
const start = (psk?: Uint8Array) =>
  new Handshake({
    secret: filled(7),
    floon: publicKey(filled(9)),
    psk,
    payload: utf8('hi'),
    random: (n) => new Uint8Array(n).fill(4),
  });

// floon reads this message (crates/remote/src/noise.rs,
// the_apps_first_message_is_read): the app's Noise is floon's.
test('the first message is the one floon reads', () => {
  assert.equal(
    toBase64(start(filled(1)).first),
    'AqwBsiCehjVPuFMje13g9PqxPH_L9DOmHAGTaWF_7PELpujFZR10Ik241FhoZdRy19aacXW13LHI_c052SCHCJaRNOpBt5Edup0ucNAcaF5AXcFK5ZJ_DwIXgRSB0UFMApat',
  );
});

test('a paired device connects, a new one pairs', () => {
  assert.equal(start().first[0], Kind.connect);
  assert.equal(start(filled(1)).first[0], Kind.pair);
  // e, s and its tag, the payload and its tag.
  assert.equal(start().first.length, 1 + 32 + 48 + 2 + 16);
});

test('an answer not from floon is refused', () => {
  const handshake = start();
  assert.throws(() => handshake.finish(new Uint8Array(32 + 16)));
});

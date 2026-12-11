/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromUtf8 } from './bytes';
import { MAX_DATA, Op, readTunnel, Tunnel, tunnelMessage, WINDOW } from './tunnel';

// As floon writes and reads them (crates/remote/src/tunnel.rs,
// messages_are_read_as_written).
test('messages are the ones floon reads', () => {
  const message = tunnelMessage(Op.data, 0x01020304, new TextEncoder().encode('hi'));
  assert.deepEqual([...message], [0, 2, 1, 2, 3, 4, 104, 105]);
  assert.deepEqual(readTunnel(message), { op: Op.data, stream: 0x01020304, payload: message.subarray(6) });
  assert.equal(readTunnel(new Uint8Array([0, 9, 0, 0, 0, 1])), null);
  assert.equal(readTunnel(new TextEncoder().encode('{"hello":{}}')), null);
});

test('a stream opens with the window, sends in parts and hears floon', () => {
  const sent: Uint8Array[] = [];
  const heard: string[] = [];
  const tunnel = new Tunnel((message) => sent.push(message));
  const stream = tunnel.open('01PROJECT', 'KEY', {
    data: (bytes) => heard.push(`data ${fromUtf8(bytes)}`),
    credit: (bytes) => heard.push(`credit ${bytes}`),
    end: () => heard.push('end'),
    reset: () => heard.push('reset'),
  });
  assert.deepEqual(readTunnel(sent[0]!)?.op, Op.open);
  assert.equal(fromUtf8(readTunnel(sent[0]!)!.payload), '01PROJECT KEY');
  assert.deepEqual(heard, [`credit ${WINDOW}`]);

  stream.write(new Uint8Array(MAX_DATA + 1));
  assert.deepEqual(
    sent.slice(1).map((message) => readTunnel(message)!.payload.length),
    [MAX_DATA, 1],
  );

  tunnel.receive(tunnelMessage(Op.data, stream.id, new TextEncoder().encode('ok')));
  tunnel.receive(tunnelMessage(Op.credit, stream.id, new Uint8Array([0, 0, 1, 0])));
  tunnel.receive(tunnelMessage(Op.end, stream.id));
  assert.deepEqual(heard.slice(1), ['data ok', 'credit 256', 'end']);

  // Both ended: the stream is over, and what comes for it goes nowhere.
  stream.end();
  tunnel.receive(tunnelMessage(Op.data, stream.id, new Uint8Array(1)));
  assert.equal(heard.length, 4);
});

test('a lost link resets every stream', () => {
  const tunnel = new Tunnel(() => {});
  const reset: number[] = [];
  const events = (id: number) => ({ data() {}, credit() {}, end() {}, reset: () => reset.push(id) });
  tunnel.open('a', 'KEY', events(1));
  tunnel.open('b', 'KEY', events(2));
  tunnel.lost();
  assert.deepEqual(reset, [1, 2]);
});

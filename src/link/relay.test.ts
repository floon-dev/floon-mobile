/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toBase64 } from './bytes';
import { publicKey } from './noise';
import { hostOf, pairingToken, prove, RelaySocket } from './relay';

const filled = (byte: number) => new Uint8Array(32).fill(byte);

// The same values as floon's relay (crates/relay/src/wire.rs).
test('tokens are the relay’s', () => {
  assert.equal(toBase64(pairingToken(filled(1))), 'yUgd6hAziLY8HQkqesgz5WJgoAIZgh9vLqIlAVWjsII');
});

test('proofs are the relay’s', () => {
  const identity = { secret: filled(3), key: publicKey(filled(3)) };
  const proof = prove(identity, publicKey(filled(5)), 'relay.example');
  assert.equal(toBase64(proof), 'Yam5H3L-bMO285oWalI2UFomj5d5glOhi_CsflFdKNc');
});

// As floon reads them (crates/relay/src/wire.rs).
test('hosts are read as the relay reads them', () => {
  assert.equal(hostOf('wss://Relay.Example/v1'), 'relay.example');
  assert.equal(hostOf('wss://relay.example:443'), 'relay.example');
  assert.equal(hostOf('ws://127.0.0.1:8797/'), '127.0.0.1:8797');
  assert.equal(hostOf('ws://[::1]:8797'), '[::1]:8797');
  assert.equal(hostOf('wss://user@relay.example/v1'), 'relay.example');
});

/** A WebSocket the test plays the relay for. */
class FakeSocket {
  static OPEN = 1;
  static made: FakeSocket[] = [];
  readyState = 1;
  binaryType = '';
  sent: unknown[] = [];
  closed = false;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.made.push(this);
  }
  send(data: unknown) {
    this.sent.push(typeof data === 'string' ? JSON.parse(data) : data);
  }
  close() {
    this.closed = true;
  }
  /** What the relay says. */
  say(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  types() {
    return this.sent.map((message) => (message as { type?: string }).type);
  }
}

test('a connection that stops carrying is noticed and made again', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const original = globalThis.WebSocket;
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  try {
    const identity = { secret: filled(3), key: publicKey(filled(3)) };
    const relay = new RelaySocket('wss://relay.test', identity);
    const heard: string[] = [];
    relay.attach(toBase64(filled(9)), {
      online: () => heard.push('online'),
      offline: () => heard.push('offline'),
      frame: () => {},
    });
    const first = FakeSocket.made.at(-1)!;
    assert.equal(first.url, 'wss://relay.test/v1');
    first.say({ type: 'challenge', relay: toBase64(publicKey(filled(5))) });
    first.say({ type: 'ready' });
    assert.deepEqual(first.types(), ['hello', 'watch']);

    // Asked, the relay answers: all is well.
    context.mock.timers.tick(20_000);
    assert.equal(first.types().at(-1), 'ping');
    first.say({ type: 'pong' });
    context.mock.timers.tick(5_000);
    assert.ok(!first.closed);

    // Asked again, no answer: the connection is gone, and made again.
    context.mock.timers.tick(15_000);
    assert.equal(first.types().filter((type) => type === 'ping').length, 2);
    context.mock.timers.tick(5_000);
    assert.ok(first.closed);
    assert.deepEqual(heard, ['offline']);
    context.mock.timers.tick(2_000);
    assert.notEqual(FakeSocket.made.at(-1), first);

    // Woken while connected, it asks at once.
    const second = FakeSocket.made.at(-1)!;
    second.say({ type: 'challenge', relay: toBase64(publicKey(filled(5))) });
    second.say({ type: 'ready' });
    relay.wake();
    assert.equal(second.types().at(-1), 'ping');
  } finally {
    globalThis.WebSocket = original;
  }
});

test('who attaches to a connection that is ready already hears it is', async () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  const detach: (() => void)[] = [];
  try {
    const identity = { secret: filled(3), key: publicKey(filled(3)) };
    const relay = new RelaySocket('wss://relay.test', identity);
    detach.push(relay.attach(toBase64(filled(9)), { online: () => {}, offline: () => {}, frame: () => {} }));
    const socket = FakeSocket.made.at(-1)!;
    socket.say({ type: 'challenge', relay: toBase64(publicKey(filled(5))) });
    socket.say({ type: 'ready' });

    // As the app pairs with a second floon through the same relay.
    let ready = false;
    const peer = { ready: () => (ready = true), online: () => {}, offline: () => {}, frame: () => {} };
    detach.push(relay.attach(toBase64(filled(8)), peer));
    await Promise.resolve();
    assert.ok(ready);
    assert.equal(FakeSocket.made.at(-1), socket);
  } finally {
    // Detached from every floon, it closes, and its timers stop.
    for (const end of detach) end();
    globalThis.WebSocket = original;
  }
});

test('what a relay sends that cannot be read ends the connection, not the app', () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  const identity = { secret: filled(3), key: publicKey(filled(3)) };
  try {
    for (const data of [
      'not json',
      'null',
      JSON.stringify({ type: 'challenge', relay: toBase64(filled(5).subarray(1)) }),
    ]) {
      const relay = new RelaySocket('wss://relay.test', identity);
      const detach = relay.attach(toBase64(filled(9)), { online: () => {}, offline: () => {}, frame: () => {} });
      const socket = FakeSocket.made.at(-1)!;
      assert.doesNotThrow(() => socket.onmessage?.({ data }));
      assert.ok(socket.closed, data);
      detach();
    }
  } finally {
    globalThis.WebSocket = original;
  }
});

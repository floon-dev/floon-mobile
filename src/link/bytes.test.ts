/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { concat, equal, fromBase64, fromUtf8, toBase64, utf8 } from './bytes';

test('Base64 goes both ways, in every length, as floon writes it', () => {
  for (let length = 0; length < 40; length++) {
    const bytes = Uint8Array.from({ length }, (_, index) => (index * 37 + length) & 255);
    const text = toBase64(bytes);
    assert.doesNotMatch(text, /[=+/]/);
    assert.deepEqual(fromBase64(text), bytes);
  }
  assert.equal(toBase64(Uint8Array.of(251, 255)), '-_8');
});

test('what is not Base64 is refused', () => {
  assert.equal(fromBase64('a'), null);
  assert.equal(fromBase64('ab+c'), null);
  assert.equal(fromBase64('ab c'), null);
});

test('text and bytes', () => {
  assert.equal(fromUtf8(utf8('Grüße 🎈')), 'Grüße 🎈');
  assert.deepEqual(concat(Uint8Array.of(1), Uint8Array.of(), Uint8Array.of(2, 3)), Uint8Array.of(1, 2, 3));
  assert.ok(equal(Uint8Array.of(1, 2), Uint8Array.of(1, 2)));
  assert.ok(!equal(Uint8Array.of(1, 2), Uint8Array.of(1, 3)));
});

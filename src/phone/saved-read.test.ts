import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readSaved } from './saved-read';

const x1 = { key: 'k1', relay: 'wss://relay', name: 'x1', paired: 1 };

test('paired floons are read as kept', () => {
  assert.deepEqual(readSaved(JSON.stringify([x1, { ...x1, key: 'k2', label: 'Work' }])), [
    x1,
    { ...x1, key: 'k2', label: 'Work' },
  ]);
});

test('an entry that does not fit is left out, and the rest still connect', () => {
  const read = readSaved(JSON.stringify([null, { key: 'k0' }, 'x', x1, { ...x1, key: '' }]));
  assert.deepEqual(read, [x1]);
});

test('what is missing but not needed to connect is filled in', () => {
  assert.deepEqual(readSaved(JSON.stringify([{ key: 'k1', relay: 'wss://relay', label: '' }])), [
    { key: 'k1', relay: 'wss://relay', name: 'Machine', paired: 0 },
  ]);
});

test('what cannot be read at all is no floon', () => {
  assert.deepEqual(readSaved('{'), []);
  assert.deepEqual(readSaved('{"key":"k1"}'), []);
});

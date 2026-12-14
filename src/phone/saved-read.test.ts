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

test('a floon joined as a guest stays one', () => {
  assert.deepEqual(
    readSaved(
      JSON.stringify([
        { ...x1, guest: true },
        { ...x1, key: 'k2', guest: 'yes' },
      ]),
    ),
    [
      { ...x1, guest: true },
      { ...x1, key: 'k2' },
    ],
  );
});

test('sessions left while their floon was away stay to leave, and whether they were all', () => {
  const left = { ...x1, guest: true, leaving: ['p1'], leftAll: true };
  assert.deepEqual(readSaved(JSON.stringify([left, { ...left, key: 'k2', leftAll: 'yes' }])), [
    left,
    { ...x1, key: 'k2', guest: true, leaving: ['p1'] },
  ]);
});

test('what cannot be read at all is no floon', () => {
  assert.deepEqual(readSaved('{'), []);
  assert.deepEqual(readSaved('{"key":"k1"}'), []);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SharedSession } from '@/protocol';

import { initialState } from './state';
import { type Floon, shown } from './store';

const session: SharedSession = {
  pane: 'p2',
  label: 'Claude Code',
  status: 'idle',
  project: 'shop',
  color: 'blue',
  guests: [],
  writes: false,
  asked: false,
};
const guest: Floon = { id: 'f', name: 'x1', guest: true, leaving: ['p1'], state: initialState };

test('a floon whose every session was left while it was away is out of sight', () => {
  assert.equal(shown({ ...guest, state: { ...initialState, shared: [] } }), false);
  assert.equal(shown({ ...guest, leftAll: true }), false);
});

test('one with a session still shared shows, also before it is back', () => {
  assert.equal(shown({ ...guest, state: { ...initialState, shared: [session] } }), true);
  assert.equal(shown(guest), true);
  assert.equal(shown({ ...guest, leaving: undefined, state: { ...initialState, shared: [] } }), true);
});

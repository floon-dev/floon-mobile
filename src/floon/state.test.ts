/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ServerMessage } from '@/protocol';

import { initialState, reduce } from './state';

// As docs/protocol.md asks: what the app does not use, it skips.
test('events the app does not use change nothing', () => {
  const state = reduce(initialState, { event: { type: 'git_busy', busy: {} } } as ServerMessage);
  assert.equal(state, initialState);
  const unknown = { event: { type: 'from_a_later_floon', anything: 1 } } as unknown as ServerMessage;
  assert.equal(reduce(initialState, unknown), initialState);
  assert.equal(reduce(initialState, { something: 'else' } as unknown as ServerMessage), initialState);
});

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

test('welcome says what files come with prompts, where any do', () => {
  const welcome = (attachments?: { files: number; bytes: number }) =>
    reduce(initialState, { welcome: { protocol: 1, revision: 1, floon: '0.3.0', attachments } } as ServerMessage);
  assert.deepEqual(welcome({ files: 10, bytes: 1024 }).attachments, { files: 10, bytes: 1024 });
  assert.equal(welcome().attachments, undefined);
});

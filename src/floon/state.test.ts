/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ServerMessage } from '@/protocol';

import { initialState, reduce } from './state';

// As docs/develop/protocol.md asks: what the app does not use, it skips.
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

test('a guest learns the sessions shared with them, and why one ended', () => {
  const sessions = [{ pane: 'p1', label: 'fix' }];
  const shared = reduce(initialState, { event: { type: 'shared', sessions } } as unknown as ServerMessage);
  assert.equal(shared.shared, sessions);
  const ended = reduce(shared, { event: { type: 'unshared', pane: 'p1', why: 'removed' } } as ServerMessage);
  assert.deepEqual(ended.unshared, { p1: 'removed' });
});

const said = (id: string) => ({ id, type: 'reply' as const, text: id });
const told = (ids: string[], full: boolean, earlier = true, session = 's') =>
  ({
    event: {
      type: 'conversation',
      pane: 'p',
      update: { agent: 'claude_code', session, full, entries: ids.map(said), earlier },
    },
  }) as ServerMessage;
const earlier = (ids: string[], more: boolean, session = 's') =>
  ({
    event: { type: 'earlier', request: 1, pane: 'p', session, entries: ids.map(said), earlier: more },
  }) as unknown as ServerMessage;
const shown = (state: typeof initialState) => state.conversations.p;

test('earlier entries come before those shown, and stay while the conversation goes on', () => {
  let state = reduce(initialState, told(['c', 'd'], true));
  state = reduce(state, earlier(['a', 'b'], false));
  assert.deepEqual(
    shown(state)?.entries.map((entry) => entry.id),
    ['a', 'b', 'c', 'd'],
  );
  assert.equal(shown(state)?.earlier, false);
  // Going on: floon says there is more before what it sends, the app read it all.
  state = reduce(state, told(['e'], false));
  assert.deepEqual(
    shown(state)?.entries.map((entry) => entry.id),
    ['a', 'b', 'c', 'd', 'e'],
  );
  assert.equal(shown(state)?.earlier, false);
  // floon starts again from fewer: what the app read before them stays.
  state = reduce(state, told(['d', 'e', 'f'], true));
  assert.deepEqual(
    shown(state)?.entries.map((entry) => entry.id),
    ['a', 'b', 'c', 'd', 'e', 'f'],
  );
  // Another session: only what floon sends.
  state = reduce(state, told(['x'], true, true, 'other'));
  assert.deepEqual(
    shown(state)?.entries.map((entry) => entry.id),
    ['x'],
  );
  assert.equal(shown(state)?.earlier, true);
});

test('earlier entries of another session than the one shown are dropped', () => {
  const state = reduce(initialState, told(['c'], true));
  assert.equal(reduce(state, earlier(['a'], false, 'other')), state);
});

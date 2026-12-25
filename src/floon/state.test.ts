/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Initialized, Notification } from '@/protocol';

import { initialized, initialState, reduce, withEarlier } from './state';

// As docs/develop/protocol.md asks: what the app does not use, it skips.
test('events the app does not use change nothing', () => {
  const state = reduce(initialState, { method: 'git.busy', params: { busy: {} } });
  assert.equal(state, initialState);
  const unknown = { method: 'from.a_later_floon', params: { anything: 1 } } as unknown as Notification;
  assert.equal(reduce(initialState, unknown), initialState);
});

test('floon says what files come with prompts, where any do', () => {
  const floon = { protocol: 3, revision: 0, server: { name: 'floon', version: '0.3.0' }, rights: [] };
  const limits = { files: 10, bytes: 1024 } as Initialized['attachments'];
  assert.deepEqual(initialized(initialState, { ...floon, attachments: limits }).attachments, limits);
  assert.equal(initialized(initialState, floon).attachments, undefined);
});

test('a guest learns the sessions shared with them, and why one ended', () => {
  const sessions = [{ pane: 'p1', label: 'fix' }];
  const shared = reduce(initialState, { method: 'sharing.shared', params: { sessions } } as unknown as Notification);
  assert.equal(shared.shared, sessions);
  const ended = reduce(shared, { method: 'sharing.unshared', params: { pane: 'p1', why: 'removed' } });
  assert.deepEqual(ended.unshared, { p1: 'removed' });
});

const said = (id: string) => ({ id, type: 'reply' as const, text: id });
const told = (ids: string[], full: boolean, earlier = true, session = 's'): Notification => ({
  method: 'agent.conversation',
  params: { pane: 'p', update: { agent: 'claude_code', session, full, entries: ids.map(said), earlier } },
});
const earlier = (state: typeof initialState, ids: string[], more: boolean, session = 's') =>
  withEarlier(state, 'p', session, { entries: ids.map(said), earlier: more });
const shown = (state: typeof initialState) => state.conversations.p;

test('earlier entries come before those shown, and stay while the conversation goes on', () => {
  let state = reduce(initialState, told(['c', 'd'], true));
  state = earlier(state, ['a', 'b'], false);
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
  assert.equal(earlier(state, ['a'], false, 'other'), state);
});

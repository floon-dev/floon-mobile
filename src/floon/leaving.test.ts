/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SharedSession } from '@/protocol';

import { EVERY, leftBeforeJoin, sortLeaving, withoutSession } from './leaving';
import { type FloonState, initialState } from './state';

const session = (pane: string) => ({ pane, label: pane }) as unknown as SharedSession;
const sharing = (...panes: string[]): FloonState => ({ ...initialState, shared: panes.map(session) });

test('a session left while away is gone at once', () => {
  const state = sharing('p1', 'p2');
  assert.deepEqual(
    withoutSession(state, 'p1').shared?.map((s) => s.pane),
    ['p2'],
  );
  assert.equal(withoutSession(state, 'p3'), state);
});

test('nothing to leave, nothing changes', () => {
  const before = sharing('p1');
  const after = sharing('p1');
  const sorted = sortLeaving([], before, after);
  assert.equal(sorted.state, after);
  assert.deepEqual(sorted.tell, []);
});

test('back, the floon still sharing a session left is told, and it stays out of sight', () => {
  const leaving = ['p1'];
  const sorted = sortLeaving(leaving, sharing('p2'), sharing('p1', 'p2'));
  assert.deepEqual(sorted.tell, ['p1']);
  assert.deepEqual(sorted.leaving, leaving);
  assert.deepEqual(
    sorted.state.shared?.map((s) => s.pane),
    ['p2'],
  );
});

test('news other than what is shared tells nothing and keeps what is left', () => {
  const before = sharing('p2');
  const after = { ...before, version: '1.0.0' };
  const sorted = sortLeaving(['p1'], before, after);
  assert.equal(sorted.state, after);
  assert.deepEqual(sorted.tell, []);
  assert.deepEqual(sorted.leaving, ['p1']);
});

test('once the floon shares it no more, it is left, without word of why it ended', () => {
  const before = sharing('p1', 'p2');
  const ended = { ...before, unshared: { p1: 'left' as const } };
  const quiet = sortLeaving(['p1'], before, ended);
  assert.deepEqual(quiet.state.unshared, {});
  const after = { ...ended, shared: [session('p2')] };
  const sorted = sortLeaving(['p1'], ended, after);
  assert.deepEqual(sorted.leaving, []);
  assert.deepEqual(sorted.tell, []);
});

test('every session left, unknown which, stands for those the floon shares once back', () => {
  const back = sharing('p1', 'p2');
  const sorted = sortLeaving([EVERY], initialState, back);
  assert.deepEqual(sorted.tell, ['p1', 'p2']);
  assert.deepEqual(sorted.leaving, ['p1', 'p2']);
  assert.deepEqual(sorted.state.shared, []);
  const done = sortLeaving(sorted.leaving, back, sharing());
  assert.deepEqual(done.leaving, []);
});

test('a session joined after every one was left while away is not taken for one left', () => {
  // Left while away, after a restart: which it shares is not known.
  const leaving = leftBeforeJoin([EVERY]);
  assert.deepEqual(leaving, []);
  // Back, the floon shares the session joined, with those it shared before.
  const sorted = sortLeaving(leaving, initialState, sharing('p1', 'new'));
  assert.deepEqual(
    sorted.state.shared?.map((s) => s.pane),
    ['p1', 'new'],
  );
  assert.deepEqual(sorted.tell, []);
});

test('a join keeps the sessions left by pane left', () => {
  assert.deepEqual(leftBeforeJoin(['p1', EVERY]), ['p1']);
  assert.deepEqual(leftBeforeJoin(undefined), []);
  const sorted = sortLeaving(leftBeforeJoin(['p1']), initialState, sharing('p1', 'new'));
  assert.deepEqual(sorted.tell, ['p1']);
  assert.deepEqual(
    sorted.state.shared?.map((s) => s.pane),
    ['new'],
  );
});

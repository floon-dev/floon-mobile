/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Conversation, Overview, Workspace } from '@/protocol';

import { agentsOfFloon, forgetSelections, machineOf } from './selectors';
import { initialState } from './state';
import type { Floon } from './store';

const workspace = { projects: [] } as unknown as Workspace;
const overview = { projects: [], panes: {}, waiting: [], working: [] } as unknown as Overview;
const floon: Floon = { id: 'x1', name: 'x1', state: { ...initialState, link: 'open', workspace, overview } };
const talking = (conversation: string): Floon => ({
  ...floon,
  state: { ...floon.state, conversations: { p1: { session: conversation } as unknown as Conversation } },
});

test('a machine stays the same object while what lists show of it does', () => {
  const machine = machineOf(floon);
  // A conversation changed: lists show nothing of it.
  assert.equal(machineOf(talking('a')), machine);
  assert.equal(machineOf(talking('b')), machine);
  const offline = machineOf({ ...floon, state: { ...floon.state, link: 'offline' } });
  assert.notEqual(offline, machine);
  assert.equal(offline.link, 'offline');
});

test("a floon's agents stay the same array while what they come from does", () => {
  const agents = agentsOfFloon(floon);
  assert.equal(agentsOfFloon(talking('a')), agents);
  assert.notEqual(agentsOfFloon({ ...floon, state: { ...floon.state, overview: { ...overview } } }), agents);
});

test('a floon forgotten is worked out afresh', () => {
  const machine = machineOf(floon);
  forgetSelections('x1');
  assert.notEqual(machineOf(floon), machine);
});

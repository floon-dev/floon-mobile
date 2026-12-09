/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Activity, Conversation, Overview, Workspace } from '@/protocol';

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

test("a machine stays the same object while an agent's status changes, which lists do not show of it", () => {
  const machine = machineOf(floon);
  const busy = { ...overview, panes: { p1: { status: 'working' } } } as unknown as Overview;
  assert.equal(machineOf({ ...floon, state: { ...floon.state, overview: busy } }), machine);
  const working = { ...busy, working: ['p1'] } as unknown as Overview;
  assert.equal(machineOf({ ...floon, state: { ...floon.state, overview: working } }).working, 1);
});

test("a floon's agents stay the same array while they are the same", () => {
  const agents = agentsOfFloon(floon);
  assert.equal(agentsOfFloon(talking('a')), agents);
  // Its overview sent anew, with the same agents in it.
  assert.equal(agentsOfFloon({ ...floon, state: { ...floon.state, overview: { ...overview } } }), agents);
});

test('a floon forgotten is worked out afresh', () => {
  const machine = machineOf(floon);
  forgetSelections('x1');
  assert.notEqual(machineOf(floon), machine);
});

test('agents that did not change stay the same objects when floon sends what runs anew', () => {
  const running = (state: string) =>
    ({
      panes: {
        p1: { program: 'claude', busy: true, agent: { kind: 'claude_code', state, session: 's1' } },
        p2: { program: 'codex', busy: true, agent: { kind: 'codex', state: 'idle', session: 's2' } },
      },
      branches: {},
    }) as unknown as Activity;
  const shown = {
    projects: [{ id: 'a', name: 'a', color: 'blue', tabs: [{ id: 't', panes: [{ id: 'p1' }, { id: 'p2' }] }] }],
  } as unknown as Workspace;
  const summary = {
    projects: ['a'],
    panes: { p1: { status: 'working', label: 'one' }, p2: { status: 'ready', label: 'two' } },
    waiting: [],
    working: [],
  } as unknown as Overview;
  const one = (activity: Activity): Floon => ({
    id: 'y',
    name: 'y',
    state: { ...initialState, link: 'open', workspace: shown, overview: summary, activity },
  });
  const agents = agentsOfFloon(one(running('working')));
  assert.equal(agents.length, 2);
  // What runs, sent anew as it was: the same array.
  assert.equal(agentsOfFloon(one(running('working'))), agents);
  // One agent changed: a new array, the other agent the same object.
  const changed = agentsOfFloon(one(running('idle')));
  assert.notEqual(changed, agents);
  assert.notEqual(changed[0], agents[0]);
  assert.equal(changed[1], agents[1]);
});

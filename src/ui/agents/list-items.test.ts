import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Agent, Machine } from '@/floon/hooks';

import { agentListItems } from './list-items';

const machine = (id: string, link: Machine['link'] = 'open'): Machine => ({
  id,
  name: id,
  link,
  projects: [],
  working: 0,
  waiting: 0,
  guest: false,
});

function agent(
  machine: string,
  pane: string,
  extra: { project?: string; kind?: string; asks?: boolean; reads?: boolean } = {},
) {
  return {
    machine,
    pane,
    project: { id: extra.project ?? 'p', name: extra.project ?? 'p', color: 'blue' },
    label: pane,
    status: extra.asks ? 'needs_input' : 'ready',
    activity: { kind: extra.kind ?? 'claude', ...(extra.asks ? { question: { id: 'q' } } : {}) },
    answers: !extra.reads,
  } as unknown as Agent;
}

const keys = (items: { key: string }[]) => items.map((item) => item.key);

test('what asks comes first in the overview, and each machine with its agents after', () => {
  const asking = agent('x1', 'a2', { asks: true });
  const items = agentListItems([machine('x1')], [agent('x1', 'a1'), asking], false);
  assert.deepEqual(keys(items), ['needs-you', 'q-x1-a2', 'f-x1', 'a-x1-a1', 'a-x1-a2']);
  assert.equal(items[0].kind === 'heading' && items[0].first, true);
  assert.equal(items[2].kind === 'heading' && items[2].first, false);
});

test('the panel lists no questions', () => {
  const items = agentListItems([machine('x1')], [agent('x1', 'a1', { asks: true })], true);
  assert.deepEqual(keys(items), ['f-x1', 'a-x1-a1']);
});

test('a connected machine without agents says so; one not connected says how it is', () => {
  const items = agentListItems([machine('x1'), machine('x2', 'offline')], [], false);
  assert.deepEqual(keys(items), ['f-x1', 'e-x1', 'f-x2']);
  const offline = items[2];
  assert.ok(offline.kind === 'heading' && offline.note);
});

test("rows say project and agent only where a machine's agents differ in them", () => {
  const items = agentListItems(
    [machine('x1'), machine('x2')],
    [agent('x1', 'a1', { project: 'p1' }), agent('x1', 'a2', { project: 'p2' }), agent('x2', 'b1')],
    true,
  );
  const rows = items.filter((item) => item.kind === 'agent');
  assert.deepEqual(
    rows.map((row) => [row.key, row.project, row.agentKind, row.first, row.last]),
    [
      ['a-x1-a1', true, false, true, false],
      ['a-x1-a2', true, false, false, true],
      ['a-x2-b1', false, false, true, true],
    ],
  );
});

test('rows that did not change stay the same objects', () => {
  const machines = [machine('x1')];
  const first = agentListItems(machines, [agent('x1', 'a1'), agent('x1', 'a2')], true);
  const changed = agent('x1', 'a2', { kind: 'codex' });
  const second = agentListItems(
    machines,
    [first[1].kind === 'agent' ? first[1].agent : agent('x1', 'a1'), changed],
    true,
    first,
  );
  assert.equal(second[0], first[0]);
  assert.notEqual(second[1], first[1], 'its neighbour now differs in agent kind');
  assert.notEqual(second[2], first[2]);
  const third = agentListItems(
    machines,
    [second[1].kind === 'agent' ? second[1].agent : changed, changed],
    true,
    second,
  );
  assert.deepEqual(
    third.map((item, at) => item === second[at]),
    [true, true, true],
  );
});

test("others' sessions come after the user's machines, under a heading of their own, by owner", () => {
  const ana = { ...machine('ana'), guest: true };
  const items = agentListItems([ana, machine('x1')], [agent('ana', 's1'), agent('x1', 'a1')], true);
  assert.deepEqual(keys(items), ['f-x1', 'a-x1-a1', 'shared', 'f-ana', 'a-ana-s1']);
  const owner = items[3];
  assert.ok(owner.kind === 'heading' && owner.role === 'owner');
});

test('what a session shared with a guest who only reads asks is not theirs to answer', () => {
  const ana = { ...machine('ana'), guest: true };
  const reading = agent('ana', 's1', { asks: true, reads: true });
  const writing = agent('ana', 's2', { asks: true });
  const items = agentListItems([ana], [reading, writing], false);
  assert.deepEqual(keys(items), ['needs-you', 'q-ana-s2', 'shared', 'f-ana', 'a-ana-s1', 'a-ana-s2']);
});

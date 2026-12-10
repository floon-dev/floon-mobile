/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Activity, AgentSessions, Overview, Workspace } from '@/protocol';

import { byUse, lastWorkedIn, newPane, panesOf, projectsOf, recentSessions } from './sessions';

const project = (id: string, panes: string[]) =>
  ({
    id,
    name: id,
    root: `/code/${id}`,
    color: 'blue',
    tabs: [{ id: `t-${id}`, layout: {}, panes: panes.map((pane) => ({ id: pane })) }],
  }) as unknown as Workspace['projects'][number];

const workspace = { projects: [project('a', ['p1']), project('b', ['p2', 'p3'])] } as unknown as Workspace;

test('projects come in the order floon shows them', () => {
  const overview = { projects: ['b', 'a'], panes: {} } as unknown as Overview;
  assert.deepEqual(
    projectsOf({ workspace, overview }).map((each) => each.id),
    ['b', 'a'],
  );
  assert.deepEqual(
    projectsOf({ workspace }).map((each) => each.id),
    ['a', 'b'],
  );
  assert.deepEqual(projectsOf({}), []);
});

test('a launch opened the pane that was not there before', () => {
  const before = panesOf({ workspace }, 'b');
  assert.deepEqual([...before], ['p2', 'p3']);
  assert.equal(newPane({ workspace }, 'b', before), undefined);
  const after = { projects: [project('a', ['p1', 'p9']), project('b', ['p2', 'p3', 'p4'])] } as unknown as Workspace;
  assert.equal(newPane({ workspace: after }, 'b', before), 'p4');
});

test('saved sessions say where one is open', () => {
  const sessions = {
    installed: ['claude_code'],
    projects: {
      a: [
        { agent: 'claude_code', id: 's1', title: 'Fix it', cwd: '/code/a', updated: 2, size: 1 },
        { agent: 'codex', id: 's1', title: 'Other agent, same id', cwd: '/code/a', updated: 1, size: 1 },
      ],
    },
  } as unknown as AgentSessions;
  const activity = {
    panes: { p1: { agent: { kind: 'claude_code', session: 's1', state: 'idle' } } },
  } as unknown as Activity;
  const offered = recentSessions({ sessions, activity }, 'a');
  assert.deepEqual(
    offered.map((each) => each.pane),
    ['p1', undefined],
  );
  assert.deepEqual(recentSessions({ sessions, activity }, 'b'), []);

  // As floon starts, a pane holds the session it is about to continue.
  const continuing = {
    projects: [{ id: 'a', tabs: [{ panes: [{ id: 'p7', session: { agent: 'claude_code', id: 's1' } }] }] }],
  } as unknown as Workspace;
  const starting = recentSessions({ sessions, activity: undefined, workspace: continuing }, 'a');
  assert.deepEqual(
    starting.map((each) => each.pane),
    ['p7', undefined],
  );
});

test('the agents started most come first, the rest as floon lists them', () => {
  assert.deepEqual(byUse(['claude_code', 'codex', 'antigravity'], { antigravity: 3, codex: 1 }), [
    'antigravity',
    'codex',
    'claude_code',
  ]);
  assert.deepEqual(byUse(['claude_code', 'codex'], {}), ['claude_code', 'codex']);
});

test("the project worked in lately is chosen, in floon's order", () => {
  const three = [project('a', []), project('b', []), project('c', [])];
  const sessions = {
    installed: [],
    projects: { c: [{ agent: 'codex', id: 's', title: '', cwd: '/', updated: 50 }], b: [{ updated: 10 }] },
  } as unknown as AgentSessions;
  assert.equal(lastWorkedIn(three, sessions)?.id, 'c');
  assert.equal(lastWorkedIn(three, sessions, 'b')?.id, 'b');
  assert.equal(lastWorkedIn(three, undefined)?.id, 'a');
  assert.equal(lastWorkedIn([], sessions), undefined);
});

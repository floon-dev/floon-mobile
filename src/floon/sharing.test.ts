/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Workspace } from '@/protocol';

import { asksShown, sharedPane } from './sharing';
import type { Sharing } from './state';

const workspace = {
  people: [
    { id: 'ana', name: 'Ana' },
    { id: 'bo', name: 'Bo' },
  ],
  projects: [{ tabs: [{ panes: [{ id: 'p1', share: { guests: ['ana', 'bo'], writer: 'bo' } }, { id: 'p2' }] }] }],
} as unknown as Workspace;
const sharing: Sharing = {
  invites: [{ id: 1, pane: 'p2', until: 0, link: 'https://floon.dev/join#1' }],
  asks: [
    { id: 7, pane: 'p1', kind: 'write', person: 'ana' },
    { id: 8, pane: 'p2', kind: 'join', name: 'Cy', device: 'Pixel', platform: 'android', code: '123456' },
  ],
  presence: { online: ['ana'] },
};

test('the guests of a session say who is online and who writes', () => {
  assert.deepEqual(sharedPane(workspace, sharing, 'p1'), {
    guests: [
      { person: 'ana', name: 'Ana', online: true, writes: false },
      { person: 'bo', name: 'Bo', online: false, writes: true },
    ],
    shared: true,
  });
});

test('a session with only an invite open is shared, and one with neither is not', () => {
  const invited = sharedPane(workspace, sharing, 'p2');
  assert.equal(invited.shared, true);
  assert.equal(invited.invite?.id, 1);
  assert.equal(sharedPane(workspace, undefined, 'p2').shared, false);
});

test('asks say who asks, by the name they gave or the one floon knows', () => {
  const asks = asksShown('m', workspace, sharing, (pane) => `label ${pane}`);
  assert.deepEqual(
    asks.map(({ who, label }) => [who, label]),
    [
      ['Ana', 'label p1'],
      ['Cy', 'label p2'],
    ],
  );
});

test('the web app can be shared where the project has one that is on, and the session is shared', () => {
  const project = (enabled: boolean, webApp?: boolean) =>
    ({
      projects: [
        {
          preview: { address: 'http://shop.localhost', enabled },
          tabs: [
            { panes: [{ id: 'p1', share: { guests: ['ana'], ...(webApp ? { web_app: true } : {}) } }, { id: 'p2' }] },
          ],
        },
      ],
    }) as unknown as Workspace;
  assert.equal(sharedPane(project(true), undefined, 'p1').webApp, false);
  assert.equal(sharedPane(project(true, true), undefined, 'p1').webApp, true);
  assert.equal(sharedPane(project(false, true), undefined, 'p1').webApp, undefined);
  assert.equal(sharedPane(project(true), undefined, 'p2').webApp, undefined);
  assert.equal(sharedPane(workspace, sharing, 'p1').webApp, undefined);
});

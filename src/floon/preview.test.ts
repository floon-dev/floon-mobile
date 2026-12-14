/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Preview, SharedSession, Workspace } from '@/protocol';

import { hostOf, previewOf, refusedOrigins, routedHosts, sharedWebAppOf } from './preview';

const shop: Preview = { address: 'http://shop.localhost/admin', also: ['http://localhost:5173'], enabled: true };

test('hosts are read from addresses', () => {
  assert.equal(hostOf('http://Shop.localhost:8000/admin'), 'shop.localhost');
  assert.equal(hostOf('localhost:5173'), 'localhost');
  assert.equal(hostOf('http://[::1]:5173'), '[::1]');
});

test('the project hosts and the computer go to floon', () => {
  assert.deepEqual(routedHosts(shop), ['shop.localhost', 'localhost', '*.localhost', '127.0.0.1', '[::1]']);
  assert.deepEqual(routedHosts({ address: 'http://shop.test' }).slice(0, 2), ['shop.test', 'localhost']);
});

test('a web app shows only where floon opens it and it is on', () => {
  const workspace: Workspace = {
    projects: [{ id: 'p', name: 'shop', root: '/', color: 'blue', tabs: [], preview: shop }],
  };
  assert.equal(previewOf({ workspace, revision: 6 }, 'p'), shop);
  assert.equal(previewOf({ workspace, revision: 5 }, 'p'), undefined);
  const off: Workspace = { projects: [{ ...workspace.projects[0]!, preview: { ...shop, enabled: false } }] };
  assert.equal(previewOf({ workspace: off, revision: 6 }, 'p'), undefined);
});

test('a refused origin, once allowed, is no longer offered', () => {
  const refused = ['http://localhost:8080', 'http://localhost:5173'];
  assert.deepEqual(refusedOrigins(shop, refused), ['http://localhost:8080']);
  const more = { ...shop, also: [...(shop.also ?? []), 'http://localhost:8080'] };
  assert.deepEqual(refusedOrigins(more, refused), []);
});

test('a guest opens the web app the owner shares with their session', () => {
  const webApp = { project: 'p', address: 'http://shop.localhost' };
  const session: SharedSession = {
    pane: 'a',
    label: 'Claude Code',
    status: 'idle',
    project: 'shop',
    color: 'blue',
    guests: [],
    writes: false,
    asked: false,
  };
  assert.deepEqual(sharedWebAppOf({ shared: [{ ...session, web_app: webApp }] }, 'a'), webApp);
  assert.equal(sharedWebAppOf({ shared: [session] }, 'a'), undefined);
  assert.equal(sharedWebAppOf({}, 'a'), undefined);
});

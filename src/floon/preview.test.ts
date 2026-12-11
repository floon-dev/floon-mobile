/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Preview, Workspace } from '@/protocol';

import { allowing, hostOf, previewOf, refusedOrigins, routedHosts } from './preview';

const shop: Preview = { address: 'http://shop.localhost/admin', also: ['http://localhost:5173'], enabled: true };

test('hosts are read from addresses', () => {
  assert.equal(hostOf('http://Shop.localhost:8000/admin'), 'shop.localhost');
  assert.equal(hostOf('localhost:5173'), 'localhost');
  assert.equal(hostOf('http://[::1]:5173'), '[::1]');
});

test('the project hosts and the computer go to floon', () => {
  assert.deepEqual(routedHosts(shop), ['shop.localhost', 'localhost', '*.localhost', '127.0.0.1', '[::1]']);
  assert.deepEqual(routedHosts({ address: 'http://shop.test', enabled: true }).slice(0, 2), ['shop.test', 'localhost']);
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
  const more = allowing(shop, 'http://localhost:8080');
  assert.deepEqual(more.also, ['http://localhost:5173', 'http://localhost:8080']);
  assert.deepEqual(refusedOrigins(more, refused), []);
  assert.equal(allowing(more, 'http://localhost:8080'), more);
});

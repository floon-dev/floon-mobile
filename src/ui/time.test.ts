/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ago } from './time';

test('times are said as people say them', () => {
  assert.equal(ago(1000, 1030), 'just now');
  assert.equal(ago(1000, 1000 + 5 * 60), '5 min ago');
  assert.equal(ago(1000, 1000 + 3 * 3600 + 10), '3 h ago');
  assert.equal(ago(1000, 1000 + 2 * 86_400), '2 d ago');
  assert.equal(ago(2000, 1000), 'just now');
});

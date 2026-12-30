/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SessionWork } from '@/protocol';

import { compact, dollars, lasted, sumOf } from './agent-info';

const tokens = (input: number, cacheRead: number, output: number, cost?: number) => ({
  model: 'm',
  requests: 1,
  input,
  cache_read: cacheRead,
  cache_write: 10,
  cache_write_hour: 0,
  output,
  ...(cost !== undefined && { cost }),
});

test('a session sums up from its first prompt, its waits left out', () => {
  const work: SessionWork = {
    stretches: [
      { began: 1000, ended: 31_000, prompt: 'Go', tokens: [tokens(100, 2000, 50, 40_000)] },
      // Went on after an answer: no new turn. A model without a price.
      { began: 90_000, ended: 100_000, tokens: [tokens(5, 500, 5)] },
    ],
    commits: [],
  };
  assert.deepEqual(sumOf(work), {
    started: 1000,
    worked: 40_000,
    turns: 1,
    input: 125,
    cached: 2500,
    output: 55,
    cost: 40_000,
    priced: true,
    complete: false,
  });
  const begun = sumOf({ stretches: [], begun: { at: 5, prompt: 'Hi' }, commits: [] });
  assert.equal(begun.started, 5);
  assert.equal(sumOf({ stretches: [], commits: [] }).started, undefined);
});

test('counts and times read at a glance', () => {
  assert.equal(compact(950), '950');
  assert.equal(compact(13_485), '13k');
  assert.equal(compact(1_234), '1.2k');
  assert.equal(compact(1_250_000), '1.3M');
  assert.equal(lasted(27_000), '27 s');
  assert.equal(lasted(12 * 60_000), '12 min');
  assert.equal(lasted(65 * 60_000), '1 h 5 min');
  assert.equal(lasted(120 * 60_000), '2 h');
});

test('costs read in dollars and cents', () => {
  assert.deepEqual([0, 5, 40_000, 4_200_000, 1_184_000_000].map(dollars), [
    '$0.00',
    '< $0.01',
    '$0.04',
    '$4.20',
    '$1,184.00',
  ]);
});

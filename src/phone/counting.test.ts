import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type Counted, dayOf, due, NOTHING_COUNTED, readCounted, report } from './counting';

// floon's tests have the same text (`crates/stats/src/report.rs`).
const EXAMPLE =
  '{"app":"android","version":"0.3.0","os":"android","source":"apk","events":[{"name":"installed","count":1},{"name":"opened","value":"day","count":1}]}';

const friday = Date.UTC(2027, 0, 1, 12);
const told: Counted = { off: false, sendsFrom: 0, installed: true };
const values = (counted: Counted, now: number) => due(counted, now).map((event) => event.value ?? event.name);

test('the app and floon write the same', () => {
  const events = due({ ...told, installed: false }, friday).slice(0, 2);
  assert.equal(JSON.stringify(report('0.3.0', events)), EXAMPLE);
});

test('nothing is due before the user was told and had time, nor turned off', () => {
  assert.deepEqual(due(NOTHING_COUNTED, friday), []);
  assert.deepEqual(due({ ...told, sendsFrom: friday + 1 }, friday), []);
  assert.deepEqual(due({ ...told, off: true }, friday), []);
});

test('a day may also begin a week and a month', () => {
  const today = dayOf(friday);
  assert.deepEqual(values(told, friday), ['day', 'week', 'month']);
  assert.deepEqual(values({ ...told, opened: today }, friday), []);
  assert.deepEqual(values({ ...told, opened: today - 1 }, friday), ['day', 'month']);
  assert.deepEqual(values({ ...told, opened: today }, friday + 3 * 24 * 60 * 60 * 1000), ['day', 'week']);
});

test('what was kept is read, and what is broken is as nothing', () => {
  const kept: Counted = { ...told, opened: 20_819 };
  assert.deepEqual(readCounted(JSON.stringify(kept)), kept);
  assert.deepEqual(readCounted('{'), NOTHING_COUNTED);
  assert.deepEqual(readCounted(null), NOTHING_COUNTED);
});

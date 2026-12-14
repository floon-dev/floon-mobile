import assert from 'node:assert/strict';
import { test } from 'node:test';

import { inTurn } from './in-turn';

/** A list kept as storage keeps it: read, and written later. */
function kept() {
  let stored: string[] = [];
  const pause = () => new Promise((resolve) => setTimeout(resolve, 1));
  return {
    read: async () => {
      await pause();
      return stored;
    },
    write: async (list: string[]) => {
      await pause();
      stored = list;
    },
    get: () => stored,
  };
}

test('changes in turn each read what the one before wrote', async () => {
  const list = kept();
  const turn = inTurn();
  const add = (item: string) => turn(async () => list.write([...(await list.read()), item]));
  const drop = (item: string) => turn(async () => list.write((await list.read()).filter((each) => each !== item)));
  await Promise.all([add('a'), add('b'), drop('a'), add('c')]);
  assert.deepEqual(list.get(), ['b', 'c']);
});

test('a change that fails does not stop those after it', async () => {
  const turn = inTurn();
  const failed = turn(() => Promise.reject(new Error('no')));
  await assert.rejects(failed);
  assert.equal(await turn(() => Promise.resolve(1)), 1);
});

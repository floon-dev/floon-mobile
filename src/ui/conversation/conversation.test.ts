/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyConversation, type ConversationUpdate, type Entry } from '@/protocol';

import { conversationItems, type ToolEntry, waitingItems } from './conversation';

const prompt = (id: string): Entry => ({ id, type: 'prompt', text: id });
const reply = (id: string, text = id): Entry => ({ id, type: 'reply', text });
const tool = (id: string, state: ToolEntry['state'] = 'done', name = 'Bash'): Entry =>
  ({ id, type: 'tool', name, summary: id, state }) as Entry;

test('tool calls that went well, one after another, fold into one row', () => {
  const entries = [prompt('p'), tool('a'), tool('b'), tool('c', 'failed'), tool('d'), tool('e', 'running')];
  const items = conversationItems(entries, true);
  assert.deepEqual(
    items.map((item) => item.type + ':' + item.id),
    ['prompt:p', 'tools:tools:a', 'tool:c', 'tool:d', 'tool:e'],
  );
});

test('a tool call that returned images stays on its own row, to show them', () => {
  const shot: Entry = { id: 'shot', type: 'tool', name: 'Read', summary: 'shot.png', state: 'done', images: 1 };
  const items = conversationItems([tool('t1'), shot, tool('t2')], false);
  assert.deepEqual(
    items.map((item) => item.id),
    ['t1', 'shot', 't2'],
  );
});

test('a finished turn ends with all it replied; a turn going on does not', () => {
  const entries = [prompt('p'), reply('r1', 'one'), tool('t'), reply('r2', 'two'), prompt('q'), reply('r3')];
  const working = conversationItems(entries, true);
  assert.deepEqual(
    working.map((item) => item.id),
    ['p', 'r1', 't', 'r2', 'turn-end:r2', 'q', 'r3'],
  );
  const end = working[4];
  assert.equal(end.type === 'turn-end' && end.text, 'one\n\ntwo');
  const done = conversationItems(entries, false);
  assert.equal(done.at(-1)?.id, 'turn-end:r3');
});

test('rows that did not change stay identical', () => {
  const entries = [prompt('p'), tool('a'), tool('b'), reply('r')];
  const first = conversationItems(entries, false);
  const again = conversationItems([...entries], false, first);
  assert.ok(first.every((item, index) => item === again[index]));
  const grown = conversationItems([...entries.slice(0, 3), tool('c'), reply('r')], false, first);
  assert.notEqual(grown[1], first[1]);
});

test('a turn shown as ended stays so when the agent starts working, until more comes', () => {
  const entries = [prompt('p'), reply('r')];
  const ended = conversationItems(entries, false);
  const starting = conversationItems(entries, true, ended);
  assert.deepEqual(starting, ended);
  const next = conversationItems([...entries, prompt('q')], true, starting);
  assert.deepEqual(
    next.map((item) => item.id),
    ['p', 'r', 'turn-end:r', 'q'],
  );
  assert.equal(next[2], ended[2]);
  // Never shown as ended: the turn goes on.
  assert.equal(conversationItems(entries, true).at(-1)?.id, 'r');
});

test('the prompts waiting come with every update, the same list while they do not change', () => {
  const update = (waiting?: Entry[]): ConversationUpdate => ({
    agent: 'claude_code',
    session: 's',
    full: false,
    entries: [],
    earlier: false,
    waiting,
  });
  const first = applyConversation(undefined, update([prompt('w1')]));
  assert.deepEqual(first.waiting, [prompt('w1')]);
  const same = applyConversation(first, update([prompt('w1')]));
  assert.equal(same.waiting, first.waiting);
  // An update without them leaves none waiting: the agent took them.
  assert.deepEqual(applyConversation(same, update()).waiting, []);
});

test('a prompt waiting is a row of its own, kept while it waits', () => {
  const waiting = [prompt('w1'), reply('not a prompt')];
  const items = waitingItems(waiting);
  assert.deepEqual(
    items.map((item) => item.id),
    ['waiting:w1'],
  );
  assert.equal(waitingItems(waiting, items)[0], items[0]);
});

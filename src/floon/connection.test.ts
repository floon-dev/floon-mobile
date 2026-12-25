/// <reference types="node" />
import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import type { LinkEvents, LinkState } from '@/link/link';
import { type ClientMessage, type Method, type Notification, PROTOCOL_VERSION, Refused } from '@/protocol';

import { Connection, type FloonStore } from './connection';
import { initialState } from './state';
import type { Floon } from './store';

/** Ends the connection of the test before: no call waits on. */
let end = () => {};
afterEach(() => end());

/** A connection to a floon that is not there: what the app sends, and a way to answer. */
function connected() {
  const floons: Record<string, Floon> = {};
  const store: FloonStore = {
    add: (id, name) => (floons[id] = { id, name, state: floons[id]?.state ?? initialState }),
    update: (id, change) => {
      if (floons[id]) floons[id] = { ...floons[id], state: change(floons[id].state) };
    },
    get: (id) => floons[id],
  };
  const sent: ClientMessage[] = [];
  let events: LinkEvents | undefined;
  const connection = new Connection(
    'x1',
    'x1',
    (given) => {
      events = given;
      return { send: (message) => sent.push(message), sendTunnel: () => {}, close: () => {} };
    },
    store,
    { name: 'test', version: '1.0.0' },
  );
  end = () => connection.close();
  return {
    connection,
    sent,
    /** What the app sent of `method`. */
    calls: <M extends Method>(method: M) =>
      sent.filter((message): message is Extract<ClientMessage, { method: M }> => message.method === method),
    state: (link: LinkState) => events!.state(link),
    tell: (told: Notification) => events!.message({ jsonrpc: '2.0', ...told }),
    answer: ({ id = null }: { id?: number | null }, result: unknown) => events!.message({ jsonrpc: '2.0', id, result }),
    refuse: ({ id = null }: { id?: number | null }, kind: 'not_found' | 'question_gone', message: string) =>
      events!.message({ jsonrpc: '2.0', id, error: { code: -32004, message, data: { kind } } }),
    floon: () => floons.x1,
  };
}

const LAST = -1;

test('says who it is once the link opens, and asks for all it shows at once', () => {
  const it = connected();
  it.connection.watchConversation('p1');
  assert.equal(it.sent.length, 0);
  it.state('open');
  assert.deepEqual(
    it.sent.map((message) => message.method),
    ['initialize', 'events.subscribe', 'notifications.set', 'agent.watch'],
  );
  const [initialize] = it.calls('initialize');
  assert.deepEqual(initialize?.params, { protocol: PROTOCOL_VERSION, client: { name: 'test', version: '1.0.0' } });
  assert.equal(it.floon().state.link, 'open');
});

test('learns what floon is and what the app may do there', async () => {
  const it = connected();
  it.state('open');
  const server = { name: 'floon', version: '0.2.0' };
  it.answer(it.calls('initialize')[0]!, { protocol: PROTOCOL_VERSION, revision: 0, server, rights: ['sharing'] });
  await Promise.resolve();
  assert.equal(it.floon().state.version, '0.2.0');
  assert.deepEqual(it.floon().state.rights, ['sharing']);
});

test('each answer goes to who asked, whatever their order', async () => {
  const it = connected();
  it.state('open');
  const first = it.connection.call('agent.read_attachment', { file: '1-1/a.txt' });
  const second = it.connection.call('agent.read_attachment', { file: '1-1/b.txt' });
  const [a, b] = it.calls('agent.read_attachment');
  const before = it.floon().state;
  it.answer(b!, { data: 'Yg==' });
  it.answer(a!, { data: 'YQ==' });
  assert.deepEqual(await first, { data: 'YQ==' });
  assert.deepEqual(await second, { data: 'Yg==' });
  assert.equal(it.floon().state, before);
});

test("a call floon refuses fails with floon's words, and says what kind it is", async () => {
  const it = connected();
  it.state('open');
  const answer = it.connection.call('agent.answer', { pane: 'p1', question: 'q1', chosen: [0] });
  it.refuse(it.sent.at(LAST)!, 'question_gone', 'The agent no longer asks this.');
  await assert.rejects(
    answer,
    (error) =>
      error instanceof Refused && error.kind === 'question_gone' && error.message === 'The agent no longer asks this.',
  );
});

test('a tab opened is the pane floon says', async () => {
  const it = connected();
  it.state('open');
  const opened = it.connection.openTab('a', { type: 'agent', agent: 'codex' });
  it.answer(it.sent.at(LAST)!, { project: 'a', tab: 't2', pane: 'p2' });
  assert.equal(await opened, 'p2');
});

test('a call floon does not answer fails after a while', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const it = connected();
    it.state('open');
    const read = it.connection.call('agent.read_attachment', { file: '1-1/slow.txt' });
    mock.timers.tick(60_000);
    await assert.rejects(read, /x1 did not answer\./);
  } finally {
    mock.timers.reset();
  }
});

test('what waits for floon fails at once when the link is lost', async () => {
  const it = connected();
  it.state('open');
  const prompt = it.connection.call('agent.prompt', { pane: 'p1', text: 'hi' });
  it.state('offline');
  await assert.rejects(prompt, /x1 lost the connection\./);
});

test('what floon took stays sent when the link is lost right after', async () => {
  const it = connected();
  it.state('open');
  const prompt = it.connection.call('agent.prompt', { pane: 'p1', text: 'hi' });
  it.answer(it.sent.at(LAST)!, {});
  it.state('offline');
  await prompt;
});

test('the saved sessions are asked for while a screen shows them', () => {
  const it = connected();
  const watching = () =>
    it.calls('events.subscribe').map((message) => message.params.events.includes('agent.sessions'));
  // Watched before the link opened: asked for once it does.
  const stop = it.connection.watchSessions();
  assert.deepEqual(watching(), []);
  it.state('open');
  assert.deepEqual(watching(), [true]);
  const again = it.connection.watchSessions();
  stop();
  assert.deepEqual(watching(), [true], 'still shown elsewhere');
  again();
  assert.deepEqual(watching(), [true, false]);
});

test('earlier entries asked for arrive in the state', async () => {
  const it = connected();
  it.state('open');
  const entry = (id: string) => ({ id, type: 'reply' as const, text: id });
  const update = { agent: 'claude_code' as const, session: 's', full: true, entries: [entry('b')], earlier: true };
  it.tell({ method: 'agent.conversation', params: { pane: 'p', update } });
  const reading = it.connection.readEarlier('p', 's', 'b');
  const asked = it.sent.at(LAST)!;
  assert.deepEqual(asked.params, { pane: 'p', session: 's', before: 'b' });
  it.answer(asked, { entries: [entry('a')], earlier: false });
  await reading;
  assert.deepEqual(
    it.floon().state.conversations.p?.entries.map((each) => each.id),
    ['a', 'b'],
  );
});

test("a shared session's conversation is watched only while its agent runs, and again once it does", () => {
  const it = connected();
  it.state('open');
  const watching = () => it.calls('agent.watch').map((message) => message.params.panes);
  const share = (waiting: boolean) =>
    it.tell({
      method: 'sharing.shared',
      params: {
        sessions: [
          {
            pane: 'p1',
            label: 'a',
            project: 'web',
            color: 'blue',
            status: 'ready',
            guests: [],
            writes: false,
            asked: false,
            ...(waiting ? { waiting_for_agent: true } : {}),
          },
        ],
      },
    });
  share(false);
  const stop = it.connection.watchConversation('p1');
  assert.deepEqual(watching(), [['p1']]);
  // Its agent left, as while the owner's floon starts again: floon would refuse it.
  share(true);
  assert.deepEqual(watching(), [['p1'], []]);
  share(true);
  assert.deepEqual(watching(), [['p1'], []], 'told once');
  share(false);
  assert.deepEqual(watching(), [['p1'], [], ['p1']]);
  stop();
  assert.deepEqual(watching(), [['p1'], [], ['p1'], []]);
});

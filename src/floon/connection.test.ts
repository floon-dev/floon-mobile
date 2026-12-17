/// <reference types="node" />
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type { LinkEvents, LinkState } from '@/link/link';
import { type ClientMessage, PROTOCOL_VERSION, type ServerMessage, type Workspace } from '@/protocol';

import { Connection, type FloonStore } from './connection';
import { initialState } from './state';
import type { Floon } from './store';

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
  const requests = () => sent.flatMap((message) => ('request' in message ? [message.request] : []));
  return {
    connection,
    sent,
    requests,
    state: (link: LinkState) => events!.state(link),
    receive: (message: ServerMessage) => events!.message(message),
    floon: () => floons.x1,
  };
}

test('says hello once the link opens', () => {
  const it = connected();
  assert.equal(it.sent.length, 0);
  it.state('open');
  assert.deepEqual(it.sent[0], {
    hello: { protocol: PROTOCOL_VERSION, client: 'test', version: '1.0.0', sessions_on_request: true },
  });
  assert.equal(it.floon().state.link, 'open');
});

test('a file read goes to who asked for it, never into the state', async () => {
  const it = connected();
  it.state('open');
  const first = it.connection.readAttachment('1-1/a.txt');
  const second = it.connection.readAttachment('1-1/b.txt');
  const [a, b] = it.requests().filter((request) => request.command.type === 'read_attachment');
  const before = it.floon().state;
  it.receive({ event: { type: 'attachment', request: b.id, data: 'Yg==' } } as ServerMessage);
  it.receive({ event: { type: 'attachment', request: a.id, data: 'YQ==' } } as ServerMessage);
  assert.equal(await first, 'YQ==');
  assert.equal(await second, 'Yg==');
  assert.equal(it.floon().state, before);
});

test("a request floon refuses fails with floon's words", async () => {
  const it = connected();
  it.state('open');
  const read = it.connection.readAttachment('1-1/gone.txt');
  const [request] = it.requests().filter((each) => each.command.type === 'read_attachment');
  it.receive({
    event: { type: 'error', code: 'not_found', message: 'That file is gone.', request: request.id },
  } as ServerMessage);
  await assert.rejects(read, /That file is gone\./);
});

test('a tab opened is the pane that appears in the project', async () => {
  const it = connected();
  it.state('open');
  const project = (panes: string[]) =>
    ({
      projects: [{ id: 'a', name: 'a', tabs: [{ id: 't', panes: panes.map((id) => ({ id })) }] }],
    }) as unknown as Workspace;
  it.receive({ event: { type: 'model', workspace: project(['p1']), view: {} } } as ServerMessage);
  const opened = it.connection.openTab('a', { type: 'agent', agent: 'claude' } as never);
  it.receive({ event: { type: 'model', workspace: project(['p1', 'p2']), view: {} } } as ServerMessage);
  assert.equal(await opened, 'p2');
});

test('floon saying nothing of a prompt means it took it; of a file, that it failed', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const it = connected();
    it.state('open');
    const prompt = it.connection.prompt('p1', 'hi');
    const read = it.connection.readAttachment('1-1/slow.txt');
    mock.timers.tick(60_000);
    await prompt;
    await assert.rejects(read, /x1 did not send the file\./);
  } finally {
    mock.timers.reset();
  }
});

test('what waits for floon fails at once when the link is lost, rather than counting as taken', async () => {
  const it = connected();
  it.state('open');
  const prompt = it.connection.prompt('p1', 'hi');
  const answer = it.connection.answer('p1', 'q1', { chosen: [0] });
  it.state('offline');
  await assert.rejects(prompt, /x1 lost the connection\./);
  await assert.rejects(answer, /x1 lost the connection\./);
});

test('what floon took stays sent when the link is lost right after', async () => {
  const it = connected();
  it.state('open');
  const prompt = it.connection.prompt('p1', 'hi');
  const [request] = it.requests().filter((each) => each.command.type === 'prompt');
  it.receive({ event: { type: 'taken', request: request.id } } as ServerMessage);
  it.state('offline');
  await prompt;
});

test('several answers go together, one as before, and a written one beside them', () => {
  const it = connected();
  it.state('open');
  void it.connection.answer('p1', 'q1', { chosen: [0, 2] });
  void it.connection.answer('p1', 'q2', { chosen: [1] });
  void it.connection.answer('p1', 'q3', { chosen: [], written: 'teal' });
  void it.connection.answer('p1', 'q4', { chosen: [1], written: 'mango' });
  const answers = it.requests().filter((each) => each.command.type === 'answer');
  assert.deepEqual(
    answers.map((each) => each.command),
    [
      { type: 'answer', pane: 'p1', question: 'q1', option: 0, chosen: [0, 2] },
      { type: 'answer', pane: 'p1', question: 'q2', option: 1 },
      { type: 'answer', pane: 'p1', question: 'q3', option: 0, own_answer: 'teal' },
      { type: 'answer', pane: 'p1', question: 'q4', option: 1, chosen: [1], own_answer: 'mango' },
    ],
  );
});

test('an answer floon refuses fails with its words', async () => {
  const it = connected();
  it.state('open');
  const answer = it.connection.answer('p1', 'q1', { chosen: [0] });
  const [request] = it.requests().filter((each) => each.command.type === 'answer');
  it.receive({
    event: { type: 'error', code: 'not_found', message: 'That question was answered.', request: request.id },
  } as ServerMessage);
  await assert.rejects(answer, /That question was answered\./);
});

test('the saved sessions are asked for while a screen shows them, of a floon that sends them only then', () => {
  const it = connected();
  it.state('open');
  const watching = () =>
    it.requests().flatMap((each) => (each.command.type === 'watch_sessions' ? [each.command.watch] : []));
  // Watched before floon welcomed the app: asked for once it did.
  const stop = it.connection.watchSessions();
  assert.deepEqual(watching(), []);
  it.receive({ welcome: { protocol: PROTOCOL_VERSION, revision: 2, floon: '0.3.0' } } as ServerMessage);
  assert.deepEqual(watching(), [true]);
  const again = it.connection.watchSessions();
  stop();
  assert.deepEqual(watching(), [true], 'still shown elsewhere');
  again();
  assert.deepEqual(watching(), [true, false]);
});

test('a floon before revision 2, which sends the saved sessions always, is not asked for them', () => {
  const it = connected();
  it.state('open');
  it.receive({ welcome: { protocol: PROTOCOL_VERSION, revision: 1, floon: '0.2.0' } } as ServerMessage);
  it.connection.watchSessions()();
  assert.equal(it.requests().filter((each) => each.command.type === 'watch_sessions').length, 0);
});

test('earlier entries asked for arrive in the state, and the request ends with them', async () => {
  const it = connected();
  it.state('open');
  it.receive({ welcome: { protocol: PROTOCOL_VERSION, revision: 3, floon: '0.3.0' } } as ServerMessage);
  const update = {
    agent: 'claude_code',
    session: 's',
    full: true,
    entries: [{ id: 'b', type: 'reply', text: 'b' }],
    earlier: true,
  };
  it.receive({ event: { type: 'conversation', pane: 'p', update } } as ServerMessage);
  const reading = it.connection.readEarlier('p', 's', 'b');
  const asked = it.requests().at(-1)!;
  assert.deepEqual(asked.command, { type: 'read_earlier', pane: 'p', session: 's', before: 'b' });
  const entries = [{ id: 'a', type: 'reply', text: 'a' }];
  it.receive({
    event: { type: 'earlier', request: asked.id, pane: 'p', session: 's', entries, earlier: false },
  } as ServerMessage);
  await reading;
  assert.deepEqual(
    it.floon().state.conversations.p?.entries.map((entry) => entry.id),
    ['a', 'b'],
  );
});

test("a shared session's conversation is watched only while its agent runs, and again once it does", () => {
  const it = connected();
  it.state('open');
  it.receive({ welcome: { protocol: PROTOCOL_VERSION, revision: 13, floon: '0.1.25' } } as ServerMessage);
  const watching = () =>
    it.requests().flatMap((each) => (each.command.type === 'watch_conversations' ? [each.command.panes] : []));
  const session = (waiting: boolean) =>
    ({
      event: {
        type: 'shared',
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
    }) as unknown as ServerMessage;
  it.receive(session(false));
  const stop = it.connection.watchConversation('p1');
  assert.deepEqual(watching(), [['p1']]);
  // Its agent left, as while the owner's floon starts again: floon would refuse it.
  it.receive(session(true));
  assert.deepEqual(watching(), [['p1'], []]);
  it.receive(session(true));
  assert.deepEqual(watching(), [['p1'], []], 'told once');
  it.receive(session(false));
  assert.deepEqual(watching(), [['p1'], [], ['p1']]);
  stop();
  assert.deepEqual(watching(), [['p1'], [], ['p1'], []]);
});

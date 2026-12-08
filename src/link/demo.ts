// A floon that runs in the app, for building and trying the app before it
// pairs with a real one. It speaks the protocol like floon: the same
// messages, with agents that work, ask and answer on a timer.

import type {
  Activity,
  AgentActivity,
  ClientMessage,
  Command,
  Entry,
  Overview,
  PaneId,
  ServerMessage,
  Status,
  Workspace,
} from '@/protocol';

import type { Connect, LinkEvents } from './link';

interface DemoAgent {
  pane: PaneId;
  label: string;
  activity: AgentActivity;
  entries: Entry[];
}

const now = Date.now();
let ids = 0;
const id = () => `demo-${++ids}`;

const question = {
  id: 'q1',
  text: 'Do you want to proceed?',
  detail: 'Bash command\ncargo test --workspace\nRun the tests of every crate',
  options: ['Yes', "Yes, and don't ask again for cargo test", 'No, and tell Claude what to do differently'],
};

function agents(): DemoAgent[] {
  return [
    {
      pane: 'pane-relay',
      label: 'Relay: routing between keys',
      activity: { kind: 'claude_code', state: 'needs_input', session: 's1', question },
      entries: [
        { id: id(), at: now - 300_000, type: 'prompt', text: 'Write the relay: route messages between floons and devices by their keys.' },
        { id: id(), at: now - 290_000, type: 'reply', text: "I'll start with the routing table, then the WebSocket server." },
        { id: id(), at: now - 280_000, type: 'tool', name: 'Write', summary: 'crates/relay/src/routes.rs', state: 'done' },
        { id: id(), at: now - 200_000, type: 'tool', name: 'Edit', summary: 'crates/relay/src/server.rs', state: 'done' },
        { id: id(), at: now - 60_000, type: 'reply', text: 'The routes are in place. Next I run the tests.' },
        { id: id(), at: now - 50_000, type: 'tool', name: 'Bash', summary: 'cargo test --workspace', state: 'running' },
      ],
    },
    {
      pane: 'pane-app',
      label: 'Home screen polish',
      activity: { kind: 'codex', state: 'working', session: 's2' },
      entries: [
        { id: id(), at: now - 120_000, type: 'prompt', text: 'Make the agent rows show the last thing each agent said.' },
        { id: id(), at: now - 100_000, type: 'tool', name: 'Read', summary: 'src/app/index.tsx', state: 'done' },
        { id: id(), at: now - 20_000, type: 'tool', name: 'Edit', summary: 'src/ui/agent-row.tsx', state: 'running' },
      ],
    },
    {
      pane: 'pane-docs',
      label: 'Website copy',
      activity: { kind: 'claude_code', state: 'idle', session: 's3' },
      entries: [
        { id: id(), at: now - 900_000, type: 'prompt', text: 'Tighten the hero text on the website.' },
        { id: id(), at: now - 880_000, type: 'reply', text: 'Done: the hero now says **The terminal workspace for coding agents.** in one line.' },
      ],
    },
  ];
}

function workspace(list: DemoAgent[]): Workspace {
  const pane = (agent: DemoAgent) => ({ id: agent.pane, cwd: '/home/me/code', name: null });
  const tab = (agent: DemoAgent) => ({
    id: `tab-${agent.pane}`,
    layout: { pane: agent.pane } as Workspace['projects'][number]['tabs'][number]['layout'],
    panes: [pane(agent)],
  });
  return {
    projects: [
      { id: 'p-floon', name: 'floon', root: '/home/me/code/floon', color: 'violet', tabs: list.slice(0, 1).map(tab) },
      { id: 'p-mobile', name: 'floon-mobile', root: '/home/me/code/floon-mobile', color: 'teal', tabs: list.slice(1, 2).map(tab) },
      { id: 'p-site', name: 'website', root: '/home/me/code/website', color: 'amber', tabs: list.slice(2).map(tab) },
    ],
  };
}

const statusOf = (activity: AgentActivity): Status =>
  activity.state === 'idle' ? 'ready' : activity.state;

function overview(list: DemoAgent[]): Overview {
  const panes = Object.fromEntries(
    list.map((agent) => [agent.pane, { status: statusOf(agent.activity), label: agent.label }]),
  );
  return {
    panes,
    tabs: Object.fromEntries(list.map((agent) => [`tab-${agent.pane}`, panes[agent.pane]])),
    waiting: list.filter((agent) => agent.activity.state === 'needs_input').map((agent) => agent.pane),
    working: list.filter((agent) => agent.activity.state === 'working').map((agent) => agent.pane),
    projects: ['p-floon', 'p-mobile', 'p-site'],
    hidden: 0,
  };
}

function activity(list: DemoAgent[]): Activity {
  const panes = Object.fromEntries(
    list.map((agent) => [agent.pane, { program: 'claude', busy: true, agent: agent.activity }]),
  );
  return { panes, branches: {} };
}

/** Connects to the demo floon. */
export const connectDemo: Connect = (events: LinkEvents) => {
  const list = agents();
  let watched = new Set<PaneId>();
  let closed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const send = (message: ServerMessage) => !closed && events.message(message);
  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };
  const publish = () => {
    send({ event: { type: 'activity', activity: activity(list) } });
    send({ event: { type: 'overview', overview: overview(list) } });
  };
  const add = (agent: DemoAgent, entries: Entry[], full = false) => {
    agent.entries = [...agent.entries.filter((e) => !entries.some((n) => n.id === e.id)), ...entries];
    if (!watched.has(agent.pane)) return;
    const { kind, session } = agent.activity;
    const update = { agent: kind, session: session ?? '', full, earlier: false, entries: full ? agent.entries : entries };
    send({ event: { type: 'conversation', pane: agent.pane, update } });
  };
  const setState = (agent: DemoAgent, state: AgentActivity['state']) => {
    agent.activity = { ...agent.activity, state, question: undefined };
    publish();
  };
  // A turn: a tool, then a reply, then done.
  const turn = (agent: DemoAgent, reply: string) => {
    setState(agent, 'working');
    const tool: Entry = { id: id(), at: Date.now(), type: 'tool', name: 'Bash', summary: 'cargo test --workspace', state: 'running' };
    later(700, () => add(agent, [tool]));
    later(2200, () => add(agent, [{ ...tool, state: 'done', output: 'test result: ok. 316 passed; 0 failed' }]));
    later(2800, () => {
      add(agent, [{ id: id(), at: Date.now(), type: 'reply', text: reply }]);
      setState(agent, 'idle');
      send({ event: { type: 'attention', pane: agent.pane, attention: 'done' } });
    });
  };

  const execute = (command: Command) => {
    const agent = 'pane' in command ? list.find((a) => a.pane === command.pane) : undefined;
    switch (command.type) {
      case 'watch_conversations': {
        const panes = new Set(command.panes);
        for (const pane of panes) {
          const found = list.find((a) => a.pane === pane);
          if (!watched.has(pane) && found) {
            watched = new Set([...watched, pane]);
            add(found, [], true);
          }
        }
        watched = panes;
        return;
      }
      case 'prompt':
        if (!agent) return;
        add(agent, [{ id: id(), at: Date.now(), type: 'prompt', text: command.text }]);
        turn(agent, `Done. I took your prompt — “${command.text.slice(0, 60)}” — and the tests pass.`);
        return;
      case 'answer': {
        if (!agent || agent.activity.question?.id !== command.question) {
          send({ event: { type: 'error', code: 'question_gone', message: 'The agent no longer asks this' } });
          return;
        }
        const allowed = command.option < 2;
        const running = agent.entries.findLast((e) => e.type === 'tool' && e.state === 'running');
        if (running) add(agent, [{ ...running, state: allowed ? 'done' : 'denied' } as Entry]);
        if (allowed) turn(agent, 'All 316 tests pass. The relay routes between keys.');
        else setState(agent, 'idle');
        return;
      }
      case 'interrupt':
        if (!agent) return;
        add(agent, [{ id: id(), at: Date.now(), type: 'note', note: 'interrupted' }]);
        setState(agent, 'idle');
        return;
      default:
    }
  };

  const receive = (message: ClientMessage) => {
    if ('hello' in message) {
      send({ welcome: { protocol: message.hello.protocol, revision: 0, floon: 'demo' } });
      send({ event: { type: 'model', workspace: workspace(list), view: {} as never } });
      publish();
    } else if ('request' in message) {
      execute(message.request.command);
    }
  };

  later(300, () => events.state('open'));
  return {
    // As over a network: never within the sender's call.
    send: (message) => later(30, () => receive(message)),
    close: () => {
      closed = true;
      for (const timer of timers) clearTimeout(timer);
      events.state('offline');
    },
  };
};

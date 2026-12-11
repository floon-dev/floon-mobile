// The app's browser on a project's web app: each connection the browser
// opens to the phone's proxy becomes a stream to floon, which serves it.
// Bytes go both ways as far as the other side grants: the proxy reads
// what floon takes, and floon sends what the browser was handed.

import { toBase64 } from '@/link/bytes';
import type { TunnelStream } from '@/link/tunnel';
import { random } from '@/phone/device';
import {
  onProxy,
  proxySupported,
  routeHosts,
  socketAllow,
  socketClose,
  socketEnd,
  socketWrite,
  startProxy,
  stopProxy,
  unrouteHosts,
} from '@/phone/proxy';
import type { ProjectId } from '@/protocol';

import { openConnection } from './connections';

/** A connection of the browser, and how far each side is. */
interface Carried {
  stream: TunnelStream;
  browserEnded: boolean;
  floonEnded: boolean;
  over: boolean;
}

/** The app's browser, open on a web app. */
export interface Browser {
  /**
   * What it proves itself with: the proxy listens on the phone's loopback,
   * where any app on the phone reaches it, and floon serves only requests
   * that carry this key, under any user name. Its web views hand it over
   * when floon asks.
   */
  credential: { username: string; password: string };
  /**
   * Has the browser reach `hosts` through floon, the rest of the web as
   * ever: before it loads anything, and again when they change. The browser
   * stays open meanwhile, and its pages with it.
   */
  route(hosts: string[]): Promise<void>;
  close(): void;
}

const UNSUPPORTED = 'This phone’s browser cannot open web apps through floon. An update of the system may help.';

/** The browser open now, how to shut it: one at a time, as one screen shows it. */
let current: (() => Promise<void>) | null = null;

/**
 * Opening, routing and closing, one after the other: a browser that closes
 * late never stops the proxy of the one opened after it.
 */
let turn: Promise<unknown> = Promise.resolve();

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = turn.then(work, work);
  turn = done.catch(() => undefined);
  return done;
}

/**
 * Opens the browser on `project`'s web app on `machine`, with a new key; it
 * reaches nothing through floon until routed. Rejects if the phone's
 * browser cannot use a proxy.
 */
export function openBrowser(machine: string, project: ProjectId): Promise<Browser> {
  return inTurn(() => open(machine, project));
}

async function open(machine: string, project: ProjectId): Promise<Browser> {
  await current?.();
  if (!proxySupported()) throw new Error(UNSUPPORTED);
  const link = openConnection(machine);
  const key = toBase64(random(32));
  const port = await startProxy();
  const sockets = new Map<number, Carried>();
  const finish = (socket: number, carried: Carried) => {
    if (carried.browserEnded && carried.floonEnded) socketClose(socket);
  };
  const subscriptions = [
    onProxy('onAccept', ({ socket }) => {
      const carried: Carried = {
        stream: link.openStream(project, key, {
          data(bytes) {
            socketWrite(socket, bytes);
            carried.stream.consumed(bytes.length);
          },
          credit: (bytes) => socketAllow(socket, bytes),
          end() {
            carried.floonEnded = true;
            socketEnd(socket);
            finish(socket, carried);
          },
          reset() {
            carried.over = true;
            socketClose(socket);
          },
        }),
        browserEnded: false,
        floonEnded: false,
        over: false,
      };
      sockets.set(socket, carried);
    }),
    onProxy('onData', ({ socket, data }) => sockets.get(socket)?.stream.write(data)),
    onProxy('onEnd', ({ socket }) => {
      const carried = sockets.get(socket);
      if (!carried) return;
      carried.browserEnded = true;
      carried.stream.end();
      finish(socket, carried);
    }),
    onProxy('onClose', ({ socket }) => {
      const carried = sockets.get(socket);
      sockets.delete(socket);
      if (carried && !carried.over && !(carried.browserEnded && carried.floonEnded)) carried.stream.reset();
    }),
  ];
  // Its connections end at once; the proxy stops in turn.
  let gone = false;
  const letGo = () => {
    if (gone) return;
    gone = true;
    for (const subscription of subscriptions) subscription.remove();
    for (const carried of sockets.values()) {
      if (!carried.over && !(carried.browserEnded && carried.floonEnded)) carried.stream.reset();
    }
    sockets.clear();
  };
  const shut = async () => {
    letGo();
    if (current !== shut) return;
    current = null;
    // Nothing listens while no web app shows: no other app on the phone
    // finds the proxy then.
    stopProxy();
    await unrouteHosts();
  };
  current = shut;
  return {
    credential: { username: 'floon', password: key },
    route: (hosts) =>
      inTurn(async () => {
        if (current !== shut) return;
        if (await routeHosts(port, hosts, key)) return;
        // Nothing listens for a browser that cannot reach it.
        await shut();
        throw new Error(UNSUPPORTED);
      }),
    close() {
      letGo();
      void inTurn(shut);
    },
  };
}

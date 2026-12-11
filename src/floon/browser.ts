// The app's browser on a project's web app: each connection the browser
// opens to the phone's proxy becomes a stream to floon, which serves it.
// Bytes go both ways as far as the other side grants: the proxy reads
// what floon takes, and floon sends what the browser was handed.

import { toBase64 } from '@/link/bytes';
import type { TunnelStream } from '@/link/tunnel';
import { random } from '@/phone/device';
import {
  onProxy,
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
  close(): void;
}

/** The browser open now: one at a time, as one screen shows it. */
let current: (() => void) | null = null;

/**
 * Opens the browser on `project`'s web app on `machine`, reaching `hosts`
 * through floon, with a new key. Rejects if the phone's browser cannot use
 * a proxy.
 */
export async function openBrowser(machine: string, project: ProjectId, hosts: string[]): Promise<Browser> {
  const link = openConnection(machine);
  current?.();
  const key = toBase64(random(32));
  const port = await startProxy();
  if (!(await routeHosts(port, hosts, key))) {
    throw new Error('This phone’s browser cannot open web apps through floon. An update of the system may help.');
  }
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
  const close = () => {
    if (current !== close) return;
    current = null;
    for (const subscription of subscriptions) subscription.remove();
    for (const carried of sockets.values()) {
      if (!carried.over && !(carried.browserEnded && carried.floonEnded)) carried.stream.reset();
    }
    sockets.clear();
    // Nothing listens while no web app shows: no other app on the phone
    // finds the proxy then.
    stopProxy();
    void unrouteHosts();
  };
  current = close;
  return { credential: { username: 'floon', password: key }, close };
}

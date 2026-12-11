// The phone's proxy for the app's browser (modules/floon-preview): it
// listens on the loopback, and the app's web views use it for a project's
// hosts. Not there on the web, nor in a build made before it.

import type { EventSubscription } from 'expo';

import native, { type ProxyEvents } from '../../modules/floon-preview';

/** Whether the app's web views can use the proxy on this phone. */
export function proxySupported(): boolean {
  return native?.supported() ?? false;
}

/** The proxy, started: its port. */
export async function startProxy(): Promise<number> {
  if (!native) throw new Error('This app has no browser for web apps.');
  return native.start();
}

/** The proxy, stopped: its connections closed, and nothing listening. */
export function stopProxy(): void {
  native?.stop();
}

/** Has the web views use the proxy at `port` for `hosts`, with `key`; false where the system cannot. */
export async function routeHosts(port: number, hosts: string[], key: string): Promise<boolean> {
  return (await native?.route(port, hosts, key)) ?? false;
}

/** The web views use no proxy again. */
export async function unrouteHosts(): Promise<void> {
  await native?.unroute();
}

/** Calls `listener` with the proxy's events of kind `name`, until removed. */
export function onProxy<Name extends keyof ProxyEvents>(name: Name, listener: ProxyEvents[Name]): EventSubscription {
  if (!native) return { remove() {} };
  return native.addListener(name, listener);
}

export const socketWrite = (socket: number, data: Uint8Array) => native?.write(socket, data);
export const socketEnd = (socket: number) => native?.end(socket);
export const socketClose = (socket: number) => native?.close(socket);
export const socketAllow = (socket: number, bytes: number) => native?.allow(socket, bytes);

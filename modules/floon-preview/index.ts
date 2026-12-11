// A project's web app in the app's browser, through floon: a proxy that
// listens on the phone's loopback, whose connections the app carries to
// floon, and the app's web views set to use it for the project's hosts.
// The bytes go through JavaScript, which encrypts them for floon; each
// socket reads only as much as the app allows, as floon grants it.

import { NativeModule, requireOptionalNativeModule } from 'expo';

/** What the proxy tells the app, about its sockets: one per connection of the browser. */
export type ProxyEvents = {
  /** The browser opened a connection. */
  onAccept(event: { socket: number }): void;
  /** What the browser sent on it. */
  onData(event: { socket: number; data: Uint8Array }): void;
  /** The browser sends no more on it. */
  onEnd(event: { socket: number }): void;
  /** It is closed, either way. */
  onClose(event: { socket: number }): void;
};

declare class FloonPreviewModule extends NativeModule<ProxyEvents> {
  /** Whether the app's web views can be routed here: not with an old Android WebView, nor before iOS 17. */
  supported(): boolean;
  /** Listens on the loopback, once: the port. */
  start(): Promise<number>;
  /** Closes the proxy and its sockets. */
  stop(): void;
  /**
   * Has the app's web views use the proxy at `port` for `hosts` only, the
   * rest of the web as ever, proving themselves with `key` (on iOS; on
   * Android the web view answers floon's 407 with it). False where the
   * system cannot (Android without a recent WebView, iOS before 17).
   */
  route(port: number, hosts: string[], key: string): Promise<boolean>;
  /** The web views use no proxy again. */
  unroute(): Promise<void>;
  write(socket: number, data: Uint8Array): void;
  /** Sends no more on `socket`: the browser reads its end. */
  end(socket: number): void;
  close(socket: number): void;
  /** Lets `socket` read `bytes` more of what the browser sends. */
  allow(socket: number, bytes: number): void;
}

/** The module; null where the app was built without it, and on the web. */
export default requireOptionalNativeModule<FloonPreviewModule>('FloonPreview');

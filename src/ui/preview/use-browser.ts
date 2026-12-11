// The app's browser for a project's web app, for as long as a screen shows
// it: opened with a new key, routed to the hosts that go to floon, and
// closed when the screen goes.

import { useEffect, useState } from 'react';

import { type Browser, openBrowser } from '@/floon/actions';

/** The browser, once it reaches `hosts`; or why it did not open. */
export type BrowserState = { browser: Browser } | { failed: string } | undefined;

/**
 * Opens the browser on `project`'s web app on `machine`. It is given only
 * once it reaches `hosts`: before, a page would reach for the phone
 * itself. When the hosts change, as when a server is allowed, the same
 * browser reaches them, and its page stays.
 */
export function useBrowser(machine: string, project: string, hosts: string[]): BrowserState {
  const [opened, setOpened] = useState<{ browser?: Browser; failed?: string }>();
  const [routedFor, setRoutedFor] = useState<Browser>();
  // The same hosts, however often the project changes.
  const routed = hosts.join(' ');

  useEffect(() => {
    let close: (() => void) | undefined;
    let current = true;
    openBrowser(machine, project).then(
      (browser) => {
        if (current) {
          close = browser.close;
          setOpened({ browser });
        } else {
          browser.close();
        }
      },
      (error: unknown) => current && setOpened({ failed: messageOf(error) }),
    );
    return () => {
      current = false;
      close?.();
    };
  }, [machine, project]);

  const browser = opened?.browser;
  useEffect(() => {
    if (!browser) return;
    let current = true;
    browser.route(routed.split(' ')).then(
      () => current && setRoutedFor(browser),
      (error: unknown) => current && setOpened({ failed: messageOf(error) }),
    );
    return () => {
      current = false;
    };
  }, [browser, routed]);

  if (opened?.failed) return { failed: opened.failed };
  return browser && routedFor === browser ? { browser } : undefined;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

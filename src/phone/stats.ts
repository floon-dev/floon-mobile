// Reports what the app counts (`counting.ts`) to floon's server, in the
// background: nothing waits for it, and what does not arrive is sent the
// next time the app opens. Only in the app as released for Android.

import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { type Counted, dayOf, due, NOTHING_COUNTED, readCounted, report } from './counting';
import { load, save } from './storage';

/** Says what is counted. */
export const PRIVACY = 'https://floon.dev/privacy';

/** What the app says before it counts. */
export const COUNTING_NOTICE = 'floon counts installs and opens, anonymously.';

const KEY = 'counted';
/** For tests, which bring a server of their own. */
const TEST_SERVER = process.env.EXPO_PUBLIC_STATS_URL;
const SERVER = TEST_SERVER ?? 'https://stats.floon.dev';
/** How long the user has to turn counting off, once they were told, before anything is sent. */
const AFTER_TELLING = TEST_SERVER ? 5_000 : 10 * 60 * 1000;
/** Answers after which a report is not sent again: taken, or never will be. */
const SETTLED = [200, 204, 400, 413, 422];

const counts = Platform.OS === 'android' && (TEST_SERVER !== undefined || (!__DEV__ && Device.isDevice));

let counted: Counted = NOTHING_COUNTED;
/** What was kept is read: before, nothing may be written over it. */
let started = false;
let sending = false;
const listeners = new Set<() => void>();

function change(changes: Partial<Counted>) {
  counted = { ...counted, ...changes };
  for (const listener of listeners) listener();
  // If it cannot be kept, the user is told again next time.
  save(KEY, JSON.stringify(counted)).catch(() => {});
}

async function send() {
  const now = Date.now();
  const events = counts ? due(counted, now) : [];
  if (events.length === 0 || sending) return;
  sending = true;
  try {
    const answer = await fetch(`${SERVER}/v1/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report(Constants.expoConfig?.version ?? '0.0.0', events)),
    });
    if (SETTLED.includes(answer.status)) change({ installed: true, opened: dayOf(now) });
  } catch {
    // Without a connection: the next time.
  } finally {
    sending = false;
  }
}

/**
 * Counts from now on. `used` says whether the app was used on this phone
 * before it counted: that install is not new.
 */
export async function startCounting(used: boolean): Promise<void> {
  if (!counts) return;
  const stored = await load(KEY).catch(() => null);
  counted = readCounted(stored);
  started = true;
  if (!stored && used) change({ installed: true });
  for (const listener of listeners) listener();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void send();
  });
  void send();
}

/** Whether the user is still to be told that the app counts. */
export function isToldOfCounting(): boolean {
  return !counts || counted.sendsFrom !== undefined;
}

/** The user sees the notice now. */
export function toldOfCounting() {
  if (!started || isToldOfCounting()) return;
  change({ sendsFrom: Date.now() + AFTER_TELLING });
  setTimeout(() => void send(), AFTER_TELLING);
}

/** Turns counting on or off. */
export function count(on: boolean) {
  change({ off: !on, sendsFrom: counted.sendsFrom ?? Date.now() });
}

/** Whether the app counts; undefined where it never does, and before it is known. */
export function useCounting(): boolean | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (started ? !counted.off : undefined),
  );
}

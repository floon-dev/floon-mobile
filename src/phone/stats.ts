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

/** What the app calls it, on its first screen and in its settings. */
export const COUNTING = 'Anonymous usage counts';

const KEY = 'counted';
/** For tests, which bring a server of their own. */
const TEST_SERVER = process.env.EXPO_PUBLIC_STATS_URL;
const SERVER = TEST_SERVER ?? 'https://stats.floon.dev';
/** How long nothing is sent at first, so that the user can turn it off. */
const AFTER_STARTING = TEST_SERVER ? 5_000 : 30_000;
/** How long the server has to answer: it does at once, or is not there. */
const ANSWERS_WITHIN = 3_000;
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
  // If it cannot be kept, it begins again next time.
  save(KEY, JSON.stringify(counted)).catch(() => {});
}

async function send() {
  const now = Date.now();
  const events = counts ? due(counted, now) : [];
  if (events.length === 0 || sending) return;
  sending = true;
  // Kept as sent before it is: what ends in between is missing, and never there twice.
  const { installed, opened } = counted;
  change({ installed: true, opened: dayOf(now) });
  const abort = new AbortController();
  const late = setTimeout(() => abort.abort(), ANSWERS_WITHIN);
  let settled = false;
  try {
    const answer = await fetch(`${SERVER}/v1/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report(Constants.expoConfig?.version ?? '0.0.0', events)),
      signal: abort.signal,
    });
    settled = SETTLED.includes(answer.status);
  } catch {
    // Without a connection: the next time.
  } finally {
    clearTimeout(late);
    if (!settled) change({ installed, opened });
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
  // What it sends waits a while, whichever screen the app opens with.
  if (counted.sendsFrom === undefined) change({ sendsFrom: Date.now() + AFTER_STARTING });
  for (const listener of listeners) listener();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void send();
  });
  setTimeout(() => void send(), Math.max(0, (counted.sendsFrom ?? 0) - Date.now()));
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

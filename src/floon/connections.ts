// The connections to the floons the app works with: every paired floon,
// and those of other people whose sessions the user joined.

import Constants from 'expo-constants';
import { AppState } from 'react-native';

import { floonLink } from '@/link/floon-link';
import { wakeRelays } from '@/link/relay';
import { deviceHello, deviceIdentity, random } from '@/phone/device';
import { recallAgent } from '@/phone/last-agent';
import { onPushAddress, pushAddress } from '@/phone/notifications';
import { personName } from '@/phone/person';
import { forgetFloon, keepLeaving, labelFloon, type SavedFloon, savedFloons } from '@/phone/saved';
import type { PaneId } from '@/protocol';

import { type Client, Connection, type FloonStore, type NotificationsSaid } from './connection';
import { type Sorted, sortLeaving, withoutSession } from './leaving';
import { forgetSelections } from './selectors';
import { addFloon, removeFloon, setLeaving, setLoaded, updateFloon, useFloons } from './store';

const connections = new Map<string, Connection>();

/** The app's store, as connections keep what they learn in it. */
const store: FloonStore = {
  add: addFloon,
  update: (id, change) => {
    // Only on someone else's floon is there anything to leave, or to end.
    if (!useFloons.getState().floons[id]?.guest) return updateFloon(id, change);
    let sorted: Sorted | undefined;
    updateFloon(id, (before) => {
      const after = change(before);
      sorted = sortLeaving(useFloons.getState().floons[id]?.leaving ?? [], before, after);
      return sorted.state;
    });
    if (sorted) settleLeaving(id, sorted);
    endIfUnshared(id);
  },
  get: (id) => useFloons.getState().floons[id],
};

/**
 * Forgets someone else's floon once none of its sessions is shared with
 * the user any more: it would not let the phone in again.
 */
function endIfUnshared(id: string) {
  const floon = useFloons.getState().floons[id];
  // Once the message that ended it is handled.
  if (floon?.guest && floon.state.shared?.length === 0 && !floon.leaving?.length) {
    queueMicrotask(() => void forget(id));
  }
}

/** The sessions left while away each floon was told of, on the connection open now. */
const toldLeft = new Map<string, Set<PaneId>>();

/** Tells floon `id` of the sessions left while it was away, once a connection, and keeps what is still to leave. */
function settleLeaving(id: string, { state, tell, leaving }: Sorted) {
  const floon = useFloons.getState().floons[id];
  if (!floon) return;
  // Every one becomes those shared, which may be as many; then it only gets shorter.
  if (!samePanes(leaving, floon.leaving ?? [])) {
    setLeaving(id, leaving, floon.leftAll);
    void keepLeaving(id, leaving, floon.leftAll);
  }
  if (state.link !== 'open') return void toldLeft.delete(id);
  const told = toldLeft.get(id) ?? new Set<PaneId>();
  toldLeft.set(id, told);
  for (const pane of tell.filter((each) => !told.has(each))) {
    told.add(pane);
    // Not taken, it is told again on the next connection.
    connections
      .get(id)
      ?.shareCommand({ type: 'leave', pane })
      .catch(() => told.delete(pane));
  }
}

function samePanes(a: PaneId[], b: PaneId[]): boolean {
  return a.length === b.length && a.every((pane, at) => pane === b[at]);
}

/** Leaves the session in `pane` of floon `id` while it is away: gone at once, it is told once it is back. */
export async function leaveLater(id: string, pane: PaneId) {
  const floon = useFloons.getState().floons[id];
  if (!floon) return;
  const leaving = [...(floon.leaving ?? []).filter((each) => each !== pane), pane];
  updateFloon(id, (state) => withoutSession(state, pane));
  // None left to show: out of sight till it is back, after a restart too.
  const leftAll = !useFloons.getState().floons[id]?.state.shared?.length;
  setLeaving(id, leaving, leftAll);
  await keepLeaving(id, leaving, leftAll);
}

/** Who the app is, as it says hello to floon. */
const CLIENT: Client = { name: 'floon-mobile', version: Constants.expoConfig?.version ?? '0.0.0' };

let started = false;

/** What every floon is told of notifications: where they reach the phone, and whether the app is away. */
let notifications: NotificationsSaid = { push: null, away: AppState.currentState === 'background' };

/** Tells every floon of notifications anew, once `change` changed them. */
function notifyAll(change: Partial<NotificationsSaid>) {
  notifications = { ...notifications, ...change };
  for (const each of connections.values()) each.notify(notifications);
}

/** Learns where notifications reach the phone, asking the user the first time: once the app works with a floon. */
let addressed = false;
function addressNotifications() {
  if (addressed) return;
  addressed = true;
  void pushAddress().then((push) => notifyAll({ push }));
  onPushAddress((push) => notifyAll({ push }));
}

/** Connects to every paired floon, once. */
export async function connectAll() {
  if (started) return;
  started = true;
  // The system closes connections of an app in the background; back in
  // front, the app connects again at once.
  AppState.addEventListener('change', (state) => {
    if (state === 'active') wakeRelays();
    // In the background, what floon would show the app becomes a notification.
    const away = state === 'background';
    if (away !== notifications.away) notifyAll({ away });
  });
  const floons = await savedFloons();
  // All show at once, connecting.
  for (const floon of floons) {
    addFloon(floon.key, floon.label || floon.name, floon.guest);
    if (floon.leaving) setLeaving(floon.key, floon.leaving, floon.leftAll);
  }
  setLoaded();
  if (floons.length > 0) addressNotifications();
  // The machine of the agent the app opens with first; then the others, apart,
  // so that their handshakes and first news do not all come with the first screen.
  const last = await recallAgent();
  const first = floons.filter((floon) => floon.key === last?.machine);
  for (const [at, floon] of [...first, ...floons.filter((each) => !first.includes(each))].entries()) {
    if (at > 0) await new Promise((resolve) => setTimeout(resolve, CONNECT_APART));
    // Forgotten meanwhile.
    if (!useFloons.getState().floons[floon.key]) continue;
    await connect(floon);
  }
}

/** How long apart the app connects to its machines as it starts. */
const CONNECT_APART = 100;

/** Connects to `floon`, e.g. once it paired. */
export async function connect(floon: SavedFloon) {
  connections.get(floon.key)?.close();
  const identity = await deviceIdentity();
  // On someone else's floon, the user is a person of their own.
  const hello = deviceHello(floon.guest ? await personName() : undefined);
  addFloon(floon.key, floon.label || floon.name, floon.guest);
  const link = floonLink(floon, identity, hello, random);
  const made = new Connection(floon.key, floon.label || floon.name, link, store, CLIENT);
  made.notify(notifications);
  connections.set(floon.key, made);
  // Just paired, it may be the first.
  addressNotifications();
}

/** Names floon `id` `label` in the app; an empty label gives it floon's own name again. */
export async function rename(id: string, label: string) {
  const saved = await labelFloon(id, label.trim());
  if (saved) addFloon(id, saved.label || saved.name, saved.guest);
}

/** Disconnects from floon `id` and forgets it. */
export async function forget(id: string) {
  connections.get(id)?.close();
  connections.delete(id);
  toldLeft.delete(id);
  removeFloon(id);
  forgetSelections(id);
  await forgetFloon(id);
}

/** The connection to floon `id`. */
export function connection(id: string): Connection | undefined {
  return connections.get(id);
}

/** The connection to floon `id` while it is open; throws, naming the machine, if it is not. */
export function openConnection(id: string): Connection {
  const link = connections.get(id);
  const floon = useFloons.getState().floons[id];
  if (!link || floon?.state.link !== 'open') throw new Error(`${floon?.name ?? 'The machine'} is not connected.`);
  return link;
}

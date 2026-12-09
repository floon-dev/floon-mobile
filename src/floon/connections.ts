// The connections to the floons the app works with: every paired floon.

import Constants from 'expo-constants';
import { AppState } from 'react-native';

import { floonLink } from '@/link/floon-link';
import { wakeRelays } from '@/link/relay';
import { deviceHello, deviceIdentity, random } from '@/phone/device';
import { recallAgent } from '@/phone/last-agent';
import { forgetFloon, labelFloon, type SavedFloon, savedFloons } from '@/phone/saved';

import { type Client, Connection, type FloonStore } from './connection';
import { forgetSelections } from './selectors';
import { addFloon, removeFloon, setLoaded, updateFloon, useFloons } from './store';

const connections = new Map<string, Connection>();

/** The app's store, as connections keep what they learn in it. */
const store: FloonStore = { add: addFloon, update: updateFloon, get: (id) => useFloons.getState().floons[id] };

/** Who the app is, as it says hello to floon. */
const CLIENT: Client = { name: 'floon-mobile', version: Constants.expoConfig?.version ?? '0.0.0' };

let started = false;

/** Connects to every paired floon, once. */
export async function connectAll() {
  if (started) return;
  started = true;
  // The system closes connections of an app in the background; back in
  // front, the app connects again at once.
  AppState.addEventListener('change', (state) => {
    if (state === 'active') wakeRelays();
  });
  const floons = await savedFloons();
  // All show at once, connecting.
  for (const floon of floons) addFloon(floon.key, floon.label || floon.name);
  setLoaded();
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
  const link = floonLink(floon, identity, deviceHello(), random);
  connections.set(floon.key, new Connection(floon.key, floon.label || floon.name, link, store, CLIENT));
}

/** Names floon `id` `label` in the app; an empty label gives it floon's own name again. */
export async function rename(id: string, label: string) {
  const saved = await labelFloon(id, label.trim());
  if (saved) addFloon(id, saved.label || saved.name);
}

/** Disconnects from floon `id` and forgets it. */
export async function forget(id: string) {
  connections.get(id)?.close();
  connections.delete(id);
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

// Notifications while the app is not open: an agent that needs the user,
// or finished a long turn. floon sends them through its relay and the
// phone's push service, sealed to this device's key; a task of the app
// opens and shows each, also when the app does not run. A tap opens the
// agent.
//
// The task is defined as the app's code loads (`index.ts`), before any
// screen: when a notification starts the app in the background, no
// screen ever mounts.

import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { openPush } from '@/link/push';
import type { PushAddress } from '@/protocol';

import { deviceIdentity } from './device';
import type { AgentAddress } from './last-agent';
import { savedFloons } from './saved';

/** Where Android files the notifications of agents. */
const CHANNEL = 'agents';

/** The task that opens and shows what floon sends. */
const TASK = 'floon-notification';

TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data, error }) => {
  if (error || !data) return;
  // While the app is open, floon sends no notifications: one that comes as it opens is old news.
  if (AppState.currentState === 'active') return;
  const sealed = sealedOf(data);
  if (sealed) await show(sealed);
});

if (Platform.OS === 'android') void Notifications.registerTaskAsync(TASK).catch(() => {});

/** The sealed text of a push: the data floon's relay sent, as the task is given it. */
function sealedOf(payload: Notifications.NotificationTaskPayload): string | undefined {
  if (!('data' in payload) || !payload.data || typeof payload.data !== 'object') return undefined;
  const data = payload.data as Record<string, unknown>;
  if (typeof data.sealed === 'string') return data.sealed;
  if (typeof data.dataString === 'string') {
    try {
      const parsed = JSON.parse(data.dataString) as Record<string, unknown> | null;
      if (typeof parsed?.sealed === 'string') return parsed.sealed;
    } catch {
      // Not floon's.
    }
  }
  return undefined;
}

/** Opens what floon sealed and shows it, if it is from a machine this phone is paired with. */
async function show(sealed: string) {
  const { secret } = await deviceIdentity();
  const opened = openPush(secret, sealed);
  if (!opened) return;
  const floons = await savedFloons();
  const floon = floons.find((each) => each.key === opened.floon);
  if (!floon) return;
  const { title, body, pane } = opened.notification;
  // With more than one machine, it says which.
  const where = floons.length > 1 ? [floon.label || floon.name, body].filter(Boolean).join(' · ') : body;
  const agent: AgentAddress = { machine: floon.key, pane };
  await channel();
  await Notifications.scheduleNotificationAsync({
    content: { title, body: where, data: { ...agent } },
    trigger: { channelId: CHANNEL },
  });
}

let made: Promise<unknown> | undefined;

/** The channel of agents' notifications, made once; Android asks for the permission only once there is one. */
function channel(): Promise<unknown> {
  made ??= Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Agents',
    description: 'When an agent needs you, or is done',
    importance: AndroidImportance.HIGH,
  }).catch(() => null);
  return made;
}

/**
 * Where floon reaches this phone with notifications: asks the user the
 * first time; `null` where they are not allowed or the phone has no push
 * service.
 */
export async function pushAddress(): Promise<PushAddress | null> {
  if (Platform.OS !== 'android') return null;
  try {
    await channel();
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return null;
    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === 'string' ? { service: 'fcm', token: token.data } : null;
  } catch {
    // No push service, e.g. without Google's services.
    return null;
  }
}

/** Calls `changed` with the phone's new address when its push service gives it another. */
export function onPushAddress(changed: (push: PushAddress) => void): () => void {
  const subscription = Notifications.addPushTokenListener((token) => {
    if (typeof token.data === 'string') changed({ service: 'fcm', token: token.data });
  });
  return () => subscription.remove();
}

/** The agent of a notification, from what `show` put in it. */
function agentOf(response: Notifications.NotificationResponse | null): AgentAddress | undefined {
  const data = response?.notification.request.content.data;
  return typeof data?.machine === 'string' && typeof data.pane === 'string'
    ? { machine: data.machine, pane: data.pane }
    : undefined;
}

/** The agent of the notification whose tap started the app, once. */
export async function launchedFor(): Promise<AgentAddress | undefined> {
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    await Notifications.clearLastNotificationResponseAsync();
    return agentOf(response);
  } catch {
    return undefined;
  }
}

/** Calls `tapped` with the agent of each notification tapped while the app runs. */
export function onNotificationTap(tapped: (agent: AgentAddress) => void): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const agent = agentOf(response);
    if (agent) tapped(agent);
  });
  return () => subscription.remove();
}

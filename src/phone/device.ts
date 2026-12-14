// This app installation: its key pair, made once and kept in the secure
// store, its name as floon shows it, and the system's randomness.

import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { fromBase64, toBase64 } from '@/link/bytes';
import type { DeviceHello } from '@/link/floon-link';
import { publicKey } from '@/link/noise';
import type { Identity } from '@/link/relay';

import { load, save } from './storage';

const KEY = 'device-key';

/** Random bytes from the system. */
export const random = (length: number) => Crypto.getRandomBytes(length);

let identity: Promise<Identity> | null = null;

/** The app's key pair: the one kept, or a new one, kept from now on. */
export function deviceIdentity(): Promise<Identity> {
  identity ??= (async () => {
    const kept = await load(KEY);
    let secret = kept ? fromBase64(kept) : null;
    if (!secret || secret.length !== 32) {
      secret = random(32);
      await save(KEY, toBase64(secret));
    }
    return { secret, key: publicKey(secret) };
  })();
  return identity;
}

/** The app's public key, as floon shows it: base64. */
export async function devicePublicKey(): Promise<string> {
  return toBase64((await deviceIdentity()).key);
}

/** Who the app is, as floon shows it: "Pixel 9", "Anna's iPhone"; and, joining a session, who its user is. */
export function deviceHello(person?: string): DeviceHello {
  const name = Device.deviceName ?? Device.modelName ?? (Platform.OS === 'web' ? 'A browser' : 'A phone');
  return { name, platform: Platform.OS, ...(person ? { person } : {}) };
}

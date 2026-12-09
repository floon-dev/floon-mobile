// What the app keeps between starts: in the iOS Keychain or the Android
// Keystore, encrypted and for this app alone. In a browser, where the app
// runs only to build and try it, in its local storage.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';

export async function load(key: string): Promise<string | null> {
  if (web) return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function save(key: string, value: string): Promise<void> {
  if (web) return globalThis.localStorage?.setItem(key, value);
  // Readable once the phone was unlocked after it started, so that a
  // notification can be read while it is locked; never in backups.
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function remove(key: string): Promise<void> {
  if (web) return globalThis.localStorage?.removeItem(key);
  await SecureStore.deleteItemAsync(key);
}

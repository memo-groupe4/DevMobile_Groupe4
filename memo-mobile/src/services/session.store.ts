// Jetons de session : Keychain (iOS) / Keystore (Android), jamais en clair dans SQLite.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Session } from '@/api/types';
import type { SessionStore } from '@/api/client';

const KEY = 'memo.session';
let cache: Session | null | undefined;

// SecureStore n'existe pas dans un navigateur (développement web uniquement)
const web = Platform.OS === 'web';

async function read(): Promise<string | null> {
  if (web) return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export const sessionStore: SessionStore = {
  async get() {
    if (cache !== undefined) return cache;
    try {
      const value = await read();
      cache = value ? (JSON.parse(value) as Session) : null;
    } catch {
      cache = null;
    }
    return cache;
  },

  async set(session) {
    cache = session;
    if (web) {
      if (session) globalThis.localStorage?.setItem(KEY, JSON.stringify(session));
      else globalThis.localStorage?.removeItem(KEY);
      return;
    }
    if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session));
    else await SecureStore.deleteItemAsync(KEY);
  }
};

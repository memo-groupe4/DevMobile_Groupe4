// Instance utilisée par l'application (jetons dans le stockage sécurisé du téléphone).
import { createClient } from './client';
import { createMemoApi } from './memo.api';
import { sessionStore } from '@/services/session.store';
import { API_URL } from '@/config';

type Listener = () => void;
const expired = new Set<Listener>();

/** S'abonner à « session expirée » (retour à l'écran de connexion). */
export function onSessionExpired(listener: Listener) {
  expired.add(listener);
  return () => {
    expired.delete(listener);
  };
}

export const client = createClient({
  baseUrl: API_URL,
  store: sessionStore,
  onSessionExpired: () => expired.forEach((l) => l())
});

export const api = createMemoApi(client);
export { ApiError } from './client';

// Client HTTP du backend. Aucune dépendance à React Native : il est aussi exécuté par les tests (Node).
//  - ajoute le jeton d'accès ;
//  - sur un 401, rafraîchit la session (un seul rafraîchissement à la fois) puis rejoue la requête ;
//  - sur un 429 (limite de débit du serveur), patiente puis réessaie.
import type { Session } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface SessionStore {
  get(): Promise<Session | null>;
  set(session: Session | null): Promise<void>;
}

export interface ClientOptions {
  baseUrl: string;
  store: SessionStore;
  fetch?: typeof fetch;
  /** Appelé quand la session ne peut plus être rafraîchie : il faut se reconnecter. */
  onSessionExpired?: () => void;
  sleep?: (ms: number) => Promise<void>;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Faux pour les routes de connexion (pas de jeton, pas de rafraîchissement). */
  auth?: boolean;
  timeoutMs?: number;
};

const MAX_429 = 3;

export function createClient(options: ClientOptions) {
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let refreshing: Promise<Session | null> | null = null;

  async function refresh(): Promise<Session | null> {
    const current = await options.store.get();
    if (!current) return null;
    const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: current.refreshToken }, auth: false }, null);
    if (res.ok) {
      const data = (await res.json()) as Session;
      const session = { accessToken: data.accessToken, refreshToken: data.refreshToken, expiresIn: data.expiresIn };
      await options.store.set(session);
      return session;
    }
    // Seul un refus explicite déconnecte : une panne du serveur ne doit pas fermer la session
    if (res.status === 401 || res.status === 400) {
      await options.store.set(null);
      options.onSessionExpired?.();
      return null;
    }
    throw await toError(res);
  }

  function refreshOnce() {
    refreshing ??= refresh().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
    if (!options.baseUrl) throw new ApiError(0, 'Adresse du serveur non configurée (EXPO_PUBLIC_API_URL).');
    const controller = new AbortController();
    const abort = () => controller.abort();
    opts.signal?.addEventListener('abort', abort);
    // timeoutMs = 0 : pas de limite (flux de réponse)
    const limit = opts.timeoutMs ?? 20000;
    const timer = limit > 0 ? setTimeout(abort, limit) : null;

    const headers: Record<string, string> = { 'X-Client-Type': 'mobile', Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      return await doFetch(options.baseUrl + path, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: controller.signal
      });
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      throw new ApiError(0, 'Serveur injoignable. Vérifiez votre connexion.');
    } finally {
      if (timer) clearTimeout(timer);
      // Avec timeoutMs = 0, l'écoute reste active pour pouvoir couper le flux en cours
      if (limit > 0) opts.signal?.removeEventListener('abort', abort);
    }
  }

  /** Réponse brute (utilisée pour le flux de réponse) ; lève ApiError si le statut n'est pas 2xx. */
  async function raw(path: string, opts: RequestOptions = {}): Promise<Response> {
    const auth = opts.auth ?? true;
    let session = auth ? await options.store.get() : null;
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      const res = await send(path, opts, session?.accessToken ?? null);
      if (res.ok) return res;
      if (res.status === 401 && auth && !refreshed) {
        refreshed = true;
        session = await refreshOnce();
        if (session) continue;
      }
      if (res.status === 429 && auth && attempt < MAX_429) {
        const wait = Number(res.headers.get('retry-after')) || 5 * (attempt + 1);
        await sleep(Math.min(wait, 60) * 1000);
        continue;
      }
      throw await toError(res);
    }
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const res = await raw(path, opts);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return { request, raw, refresh: refreshOnce, baseUrl: options.baseUrl };
}

export type ApiClient = ReturnType<typeof createClient>;

async function toError(res: Response): Promise<ApiError> {
  let message = `Erreur ${res.status}`;
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) message = body.message.join('\n');
    else if (body.message) message = body.message;
  } catch {
    // corps vide ou non JSON : on garde le message générique
  }
  if (res.status === 429) message = 'Trop de requêtes. Réessayez dans une minute.';
  return new ApiError(res.status, message);
}

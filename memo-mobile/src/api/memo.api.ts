// Toutes les routes du backend utilisées par l'application mobile.
import type { ApiClient } from './client';
import { createSseParser } from './sse';
import type {
  DocumentDepose,
  Espace,
  EvenementFlux,
  MotifSignalement,
  Passage,
  Preuve,
  Profil,
  QuestionEnFile,
  Quota,
  ResultatFile,
  ResultatRecherche,
  Session,
  SynchroConversations,
  SynchroDocuments,
  Telechargement
} from './types';

export function createMemoApi(client: ApiClient) {
  const { request } = client;
  return {
    // Connexion
    loginGoogle: (idToken: string) => request<Session>('/auth/google', { method: 'POST', body: { idToken }, auth: false }),
    loginPassword: (email: string, motDePasse: string) =>
      request<Session>('/auth/login', { method: 'POST', body: { email, motDePasse }, auth: false }),
    loginGuest: () => request<Session>('/auth/invite', { method: 'POST', auth: false }),
    logout: (refreshToken: string) => request<void>('/auth/logout', { method: 'POST', body: { refreshToken } }),
    me: () => request<Profil>('/auth/me'),

    // Chat : la réponse arrive en flux d'événements
    async askStream(
      body: { question: string; conversation_id?: string },
      onEvent: (event: EvenementFlux) => void,
      signal?: AbortSignal
    ) {
      const res = await client.raw('/rag/questions/flux', { method: 'POST', body, signal, timeoutMs: 0 });
      const parse = createSseParser(onEvent);
      const reader = res.body?.getReader?.();
      if (!reader) {
        parse(await res.text());
        return;
      }
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parse(decoder.decode(value, { stream: true }));
      }
    },

    // Conversations, preuves, recherche, quota, signalements
    renameConversation: (id: string, titre: string) =>
      request<void>(`/rag/conversations/${id}`, { method: 'PATCH', body: { titre } }),
    deleteConversation: (id: string) => request<void>(`/rag/conversations/${id}`, { method: 'DELETE' }),
    proof: (passageId: string) => request<Preuve>(`/rag/citations/${passageId}`),
    search: (body: { question: string; limite?: number; espace_ids?: string[] }) =>
      request<ResultatRecherche>('/rag/recherche', { method: 'POST', body }),
    quota: () => request<Quota>('/rag/quota/moi'),
    report: (body: { message_id: string; motif: MotifSignalement; commentaire?: string }) =>
      request<unknown>('/signalements', { method: 'POST', body }),

    // Hors ligne
    spaces: () => request<Espace[]>('/sync/espaces'),
    syncDocuments: (body: {
      espace_ids: string[];
      documents_locaux?: { document_id: string; version_id: string }[];
      curseur?: string;
    }) => request<SynchroDocuments>('/sync/documents', { method: 'POST', body }),
    downloadUrls: (version_ids: string[]) =>
      request<Telechargement[]>('/sync/documents/telechargements', { method: 'POST', body: { version_ids } }),
    passages: (versionId: string) =>
      request<{ document_id: string; version_id: string; passages: Passage[] }>(`/sync/versions/${versionId}/passages`),
    syncConversations: (curseur?: string) =>
      request<SynchroConversations>(`/sync/conversations${curseur ? `?curseur=${encodeURIComponent(curseur)}` : ''}`),
    sendQueue: (questions: QuestionEnFile[]) =>
      request<{ resultats: ResultatFile[] }>('/sync/questions', { method: 'POST', body: { questions }, timeoutMs: 120000 }),

    // Suivi d'un document importé (exige « alimenter »)
    document: (id: string) => request<DocumentDepose>(`/documents/${id}`)
  };
}

export type MemoApi = ReturnType<typeof createMemoApi>;

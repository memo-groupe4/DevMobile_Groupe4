// Logique de l'écran de conversation (modèle MVVM : la vue affiche, ce hook décide).
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/api';
import type { Message } from '@/api/types';
import { historyService } from '@/services/history.service';
import { networkService } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { queueService } from '@/services/queue.service';
import { useStored } from '@/services/store';

export interface Pending {
  question: string;
  stage: 'recherche' | 'redaction';
  text: string;
}

export function useChat(initialConversationId?: string) {
  const [conversationId, setConversationId] = useState(initialConversationId);
  const [pending, setPending] = useState<Pending | null>(null);
  const controller = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const conversation = useRef(initialConversationId);

  const { data: messages, reload } = useStored<Message[]>(
    async () => (conversation.current ? historyService.messages(conversation.current) : []),
    [],
    conversationId ?? ''
  );
  const { data: queued } = useStored(
    async () => (await queueService.list()).filter((q) => q.conversation_id === conversation.current),
    [],
    conversationId ?? ''
  );

  const adopt = (id: string) => {
    conversation.current = id;
    setConversationId(id);
  };

  // Quitter l'écran arrête la rédaction côté serveur
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);

  const send = useCallback(async (input: string) => {
    const question = input.trim();
    if (question.length < 3) {
      notify('La question doit contenir au moins 3 caractères.');
      return false;
    }
    if (busy.current) return false;

    if (!(await networkService.isOnline())) {
      const item = await queueService.add(question, conversation.current);
      if (!conversation.current) adopt(item.conversation_id!);
      notify('Hors ligne : question ajoutée à la file d’attente');
      return true;
    }

    busy.current = true;
    const abort = new AbortController();
    controller.current = abort;
    let partial: Message | null = null;
    let text = '';
    let finished = false;
    setPending({ question, stage: 'recherche', text: '' });

    try {
      await api.askStream(
        { question, conversation_id: conversation.current },
        (event) => {
          if (event.type === 'debut') {
            adopt(event.donnees.conversation_id);
            partial = {
              id: event.donnees.message_id,
              conversation_id: event.donnees.conversation_id,
              question,
              reponse: null,
              statut: 'en_cours',
              incomplet: false,
              modele: null,
              citations: [],
              erreur: null,
              avertissement: null,
              documents_requis: [],
              id_client: null,
              duree_ms: null,
              cree_a: new Date().toISOString(),
              termine_a: null
            };
          } else if (event.type === 'etape') {
            setPending((p) => p && { ...p, stage: event.donnees.etape });
          } else if (event.type === 'jeton') {
            text += event.donnees.texte;
            setPending((p) => p && { ...p, text });
          } else if (event.type === 'fin') {
            // Seul « fin » fait foi : le serveur y a vérifié les références
            finished = true;
            partial = event.donnees;
          } else if (event.type === 'erreur') {
            finished = true;
            if (partial) partial = { ...partial, statut: 'erreur', erreur: event.donnees.message };
          }
        },
        abort.signal
      );
    } catch (e) {
      if (!abort.signal.aborted) {
        if (!partial) notify((e as Error).message);
      }
    }

    const result = partial as Message | null;
    if (result) {
      const complete: Message = finished
        ? result
        : abort.signal.aborted || text
          ? { ...result, statut: 'interrompu', incomplet: true, reponse: text || null, erreur: 'Réponse interrompue.' }
          : { ...result, statut: 'erreur', erreur: 'La connexion a été coupée. Réessayez.' };
      await historyService.saveExchange(complete);
    }
    busy.current = false;
    controller.current = null;
    if (mounted.current) {
      await reload();
      setPending(null);
    }
    return !!result;
  }, [reload]);

  const stop = () => controller.current?.abort();

  return { conversationId, messages, queued, pending, send, stop };
}

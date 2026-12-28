// Conversations, messages, réponses enregistrées : copie locale de l'historique du serveur.
import { api } from '@/api';
import type { Conversation, Message } from '@/api/types';
import type { SavedAnswer } from '@/models';
import { dbService } from './db.service';
import { emitChange } from './store';
import { availableOffline } from './library.service';

export const historyService = {
  async saveMessages(messages: Message[]) {
    if (!messages.length) return;
    await dbService.putAll('messages', messages.map((m) => ({ id: m.id, parent: m.conversation_id, data: m })));
  },

  /** Enregistre un échange qui vient d'arriver, sans attendre la prochaine synchronisation. */
  async saveExchange(message: Message) {
    const existing = await dbService.get<Conversation>('conversations', message.conversation_id);
    const conversation: Conversation = {
      id: message.conversation_id,
      titre: existing?.titre ?? message.question.slice(0, 80),
      cree_a: existing?.cree_a ?? message.cree_a,
      mis_a_jour_a: message.termine_a ?? message.cree_a,
      supprimee: false
    };
    await dbService.put('conversations', { id: conversation.id, data: conversation });
    await this.saveMessages([message]);
    emitChange();
  },

  async conversations() {
    const [conversations, messages] = await Promise.all([
      dbService.all<Conversation>('conversations'),
      dbService.all<Message>('messages')
    ]);
    const last = new Map<string, Message>();
    for (const m of messages) {
      const current = last.get(m.conversation_id);
      if (!current || m.cree_a > current.cree_a) last.set(m.conversation_id, m);
    }
    return conversations
      .map((c) => ({ ...c, apercu: last.get(c.id)?.reponse ?? last.get(c.id)?.question ?? '' }))
      .sort((a, b) => b.mis_a_jour_a.localeCompare(a.mis_a_jour_a));
  },

  async messages(conversationId: string) {
    const messages = await dbService.all<Message>('messages', conversationId);
    return messages.sort((a, b) => a.cree_a.localeCompare(b.cree_a));
  },

  async forget(conversationId: string) {
    await dbService.remove('conversations', conversationId);
    await dbService.removeByParent('messages', conversationId);
  },

  /** Suppression demandée par la personne : serveur d'abord, puis le téléphone. */
  async delete(conversationId: string) {
    try {
      await api.deleteConversation(conversationId);
    } catch (e) {
      // 404 : déjà absente du serveur, on peut l'effacer ici
      if ((e as { status?: number }).status !== 404) throw e;
    }
    await this.forget(conversationId);
    emitChange();
  },

  // Réponses enregistrées (sur le téléphone)
  async toggleSaved(message: Message) {
    if (await dbService.get('saved', message.id)) {
      await dbService.remove('saved', message.id);
      emitChange();
      return false;
    }
    await dbService.put('saved', { id: message.id, data: { message, savedAt: new Date().toISOString() } });
    emitChange();
    return true;
  },

  async saved(): Promise<SavedAnswer[]> {
    const rows = await dbService.all<{ message: Message; savedAt: string }>('saved');
    const offline = await availableOffline();
    return rows
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .map(({ message, savedAt }) => ({
        message,
        savedAt,
        // « Disponible hors ligne » seulement si TOUTES les sources sont sur le téléphone
        offline: message.documents_requis.every((d) => offline.has(d.version_id))
      }));
  }
};

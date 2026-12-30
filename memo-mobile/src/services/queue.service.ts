// Questions posées sans réseau. Chacune porte un identifiant unique : la renvoyer ne la traite
// (et ne la compte dans le quota) qu'une seule fois.
import * as Crypto from 'expo-crypto';
import type { QuestionEnFile } from '@/api/types';
import { dbService } from './db.service';
import { emitChange } from './store';

export const queueService = {
  newId: () => Crypto.randomUUID(),

  /** Sans conversation, on en choisit l'identifiant : le serveur la créera avec celui-ci. */
  async add(question: string, conversationId?: string) {
    const item: QuestionEnFile = {
      id_client: Crypto.randomUUID(),
      question,
      conversation_id: conversationId ?? Crypto.randomUUID(),
      pose_a: new Date().toISOString()
    };
    await dbService.put('queue', { id: item.id_client, data: item });
    emitChange();
    return item;
  },

  async list() {
    const items = await dbService.all<QuestionEnFile>('queue');
    return items.sort((a, b) => (a.pose_a ?? '').localeCompare(b.pose_a ?? ''));
  },

  async remove(id: string) {
    await dbService.remove('queue', id);
    emitChange();
  }
};

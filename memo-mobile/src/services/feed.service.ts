// Fil de notifications. Le serveur n'a pas de route de notifications : elles sont déduites de ce que
// la synchronisation découvre (nouveau document, accès retiré, réponse à une question en file).
import * as Crypto from 'expo-crypto';
import { dbService } from './db.service';
import { emitChange, useStored } from './store';
import type { NotificationItem } from '@/models';

export const feedService = {
  async add(item: Omit<NotificationItem, 'id' | 'date' | 'nonLu'>) {
    const notification: NotificationItem = { ...item, id: Crypto.randomUUID(), date: new Date().toISOString(), nonLu: true };
    await dbService.put('notifications', { id: notification.id, data: notification });
    emitChange();
  },

  async list() {
    const items = await dbService.all<NotificationItem>('notifications');
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100);
  },

  async markRead(items: NotificationItem[]) {
    await dbService.putAll('notifications', items.map((n) => ({ id: n.id, data: { ...n, nonLu: false } })));
    emitChange();
  }
};

export function useNotifications() {
  return useStored(() => feedService.list(), []).data;
}

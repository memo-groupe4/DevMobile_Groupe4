// Modèles utilisés par les écrans (les formats du serveur sont dans src/api/types.ts).
import type { DocumentDistant, Message, Passage } from '@/api/types';

export type DocType = 'PDF' | 'Image' | 'Doc';

/** Document du catalogue, avec son état sur ce téléphone. */
export interface DocumentItem extends DocumentDistant {
  espace: string;
  /** Fichier local à la version courante, sinon null. */
  uri: string | null;
  horsLigne: boolean;
}

export type LocalPassage = Passage & { document_id: string; version_id: string; titre: string };

export type NotifType = 'espace' | 'acces' | 'document' | 'reponse' | 'systeme';

export interface NotificationItem {
  id: string;
  type: NotifType;
  titre: string;
  message: string;
  date: string;
  nonLu: boolean;
  documentId?: string;
  conversationId?: string;
}

export interface SavedAnswer {
  message: Message;
  savedAt: string;
  offline: boolean;
}

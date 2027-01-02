export type StatutMessage =
  | 'en_cours'
  | 'termine'
  | 'interrompu'
  | 'sans_preuve'
  | 'refuse_quota'
  | 'erreur';

/** Passage d'un document cité dans une réponse : [1], [2]… */
export interface Citation {
  numero: number;
  passage_id: string;
  titre_document: string;
  numero_version: number | null;
  page: number | null;
  extrait: string | null;
  /** Faux si la source n'est plus accessible à la personne. */
  disponible: boolean;
}

/** Une question et sa réponse. */
export interface MessageChat {
  id: string;
  conversation_id: string;
  question: string;
  reponse: string | null;
  statut: StatutMessage;
  /** Réponse coupée en route : le texte reçu est conservé mais incomplet. */
  incomplet: boolean;
  citations: Citation[];
  erreur: string | null;
  avertissement: string | null;
  cree_a: string;
}

export interface ConversationResume {
  id: string;
  titre: string;
  nb_messages: number;
  mis_a_jour_a: string;
}

export interface ConversationDetail {
  id: string;
  titre: string;
  messages: MessageChat[];
}

export type EtapeReponse = 'recherche' | 'redaction';

/** Événements du flux `POST /rag/questions/flux`. « fin » fait foi : il remplace le texte reçu. */
export type EvenementFlux =
  | { type: 'debut'; donnees: { conversation_id: string; message_id: string } }
  | { type: 'etape'; donnees: { etape: EtapeReponse } }
  | { type: 'jeton'; donnees: { texte: string } }
  | { type: 'fin'; donnees: MessageChat }
  | { type: 'erreur'; donnees: { message: string; message_id: string | null } };

export interface Preuve {
  disponible: boolean;
  raison: 'acces_retire' | 'document_supprime' | 'document_non_publie' | null;
  titre_document: string | null;
  numero_version: number | null;
  version_courante: boolean | null;
  type_mime: string | null;
  page: number | null;
  extrait: string | null;
  /** Lien signé, valable 5 minutes. */
  url: string | null;
}

export interface EtatQuota {
  exempte: boolean;
  illimite: boolean;
  restantes: number | null;
}

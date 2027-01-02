// Formats échangés avec le backend (voir Memo-nestjs-admin-backend/docs/API_Mobile.md).

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface Profil {
  id: string;
  email: string;
  nom: string;
  prenom: string | null;
  ecoleId: string;
  statut: string;
  permissions: string[];
  estAdminPlateforme: boolean;
  ecolesAdministrees: string[];
  /** Session sans compte, limitée aux espaces publics. */
  invite?: boolean;
}

export interface Zone {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface Citation {
  numero: number;
  passage_id: string;
  document_id: string;
  version_id: string;
  espace_id: string;
  titre_document: string;
  numero_version: number | null;
  page: number | null;
  zone: Zone | null;
  extrait: string | null;
  trouve_par: string;
  disponible: boolean;
}

export type StatutMessage = 'en_cours' | 'termine' | 'interrompu' | 'sans_preuve' | 'refuse_quota' | 'erreur';

export interface Message {
  id: string;
  conversation_id: string;
  question: string;
  reponse: string | null;
  statut: StatutMessage;
  incomplet: boolean;
  modele: string | null;
  citations: Citation[];
  erreur: string | null;
  avertissement: string | null;
  documents_requis: { document_id: string; version_id: string }[];
  id_client: string | null;
  duree_ms: number | null;
  cree_a: string;
  termine_a: string | null;
}

export interface Conversation {
  id: string;
  titre: string;
  cree_a: string;
  mis_a_jour_a: string;
  supprimee: boolean;
}

export type EvenementFlux =
  | { type: 'debut'; donnees: { conversation_id: string; message_id: string } }
  | { type: 'etape'; donnees: { etape: 'recherche' | 'redaction' } }
  | { type: 'jeton'; donnees: { texte: string } }
  | { type: 'fin'; donnees: Message }
  | { type: 'erreur'; donnees: { message: string; message_id: string | null } };

export interface Preuve {
  passage_id: string;
  disponible: boolean;
  raison: 'acces_retire' | 'document_supprime' | 'document_non_publie' | null;
  document_id: string;
  version_id: string;
  titre_document: string | null;
  numero_version: number | null;
  version_courante: boolean | null;
  nom_fichier: string | null;
  type_mime: string | null;
  page: number | null;
  zone: Zone | null;
  extrait: string | null;
  url: string | null;
  expire_dans: number | null;
}

export interface PassageTrouve {
  id: string;
  document_id: string;
  version_id: string;
  espace_id: string;
  titre_document: string;
  numero_version: number | null;
  page: number | null;
  zone: Zone | null;
  extrait: string;
  similarite: number | null;
  trouve_par: string;
}

export interface ResultatRecherche {
  statut: 'ok' | 'aucun_espace' | 'preuve_insuffisante';
  message: string | null;
  passages: PassageTrouve[];
}

export interface Quota {
  periode: string;
  exempte: boolean;
  illimite: boolean;
  mode: 'alerte' | 'blocage' | null;
  questions_utilisees: number;
  part: number | null;
  restantes: number | null;
  reinitialisation: string;
}

export type MotifSignalement =
  | 'reponse_fausse'
  | 'source_incorrecte'
  | 'reponse_incomplete'
  | 'document_perime'
  | 'inadaptee'
  | 'autre';

export interface Espace {
  id: string;
  nom: string;
  ecole_id: string;
  ecole_nom: string | null;
  parent_id: string | null;
  origine: 'directe' | 'heritee';
  nb_documents: number;
  taille_octets: number;
}

export interface DocumentDistant {
  document_id: string;
  version_id: string;
  numero_version: number;
  espace_id: string;
  titre: string;
  description: string | null;
  auteur: string | null;
  date_document: string | null;
  tags: string[];
  nom_fichier: string;
  type_mime: string;
  taille_octets: number;
  empreinte_sha256: string;
  mis_a_jour_a: string;
}

export interface SynchroDocuments {
  curseur: string;
  espaces_synchronises: string[];
  espaces_retires: string[];
  a_telecharger: DocumentDistant[];
  a_mettre_a_jour: DocumentDistant[];
  a_supprimer: { document_id: string; raison: string }[];
  taille_a_telecharger: number;
}

export interface Telechargement {
  version_id: string;
  url: string | null;
  expire_dans: number | null;
  refus: string | null;
}

export interface Passage {
  id: string;
  page: number | null;
  position: number;
  zone: Zone | null;
  contenu: string;
  langue: string | null;
}

export interface SynchroConversations {
  curseur: string;
  encore: boolean;
  conversations: Conversation[];
  messages: Message[];
}

export interface QuestionEnFile {
  id_client: string;
  question: string;
  conversation_id?: string;
  pose_a?: string;
}

export interface ResultatFile {
  id_client: string;
  statut_traitement: 'traitee' | 'deja_traitee' | 'a_reessayer' | 'rejetee';
  message: Message | null;
  erreur: string | null;
}

export type EtatTraitement = 'en_attente' | 'ocr' | 'segmentation' | 'indexation' | 'disponible' | 'erreur';

export interface DocumentDepose {
  id: string;
  titre: string;
  version_courante: { id: string; etat: EtatTraitement; derniere_erreur: string | null } | null;
}

export interface StatistiquesEcolesTableau {
  total: number;
  actives: number;
  suspendues: number;
  desactivees: number;
}

export interface StatistiquesUtilisateursTableau {
  total: number;
  actifs: number;
  invites: number;
  suspendus: number;
}

export interface StatistiquesDocumentsTableau {
  total: number;
  disponibles: number;
  en_traitement: number;
  en_erreur: number;
  taille_totale_octets: number;
}

export interface StatistiquesSignalementsTableau {
  total: number;
  nouveau: number;
  en_cours: number;
  traite: number;
  rejete: number;
}

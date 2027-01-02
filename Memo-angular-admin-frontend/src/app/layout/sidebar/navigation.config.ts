export interface NavigationEntry {
  libelle: string;
  route: string;
  section: 'Gestion' | 'Documentation' | 'Modération' | 'Système' | null;
  permission?: string;
  /** Réservé aux administrateurs (école ou plateforme). */
  administrateur?: boolean;
}

export const NAVIGATION_ENTRIES: readonly NavigationEntry[] = [
  { libelle: 'Tableau de bord', route: '/tableau-de-bord', section: null },
  { libelle: 'Écoles', route: '/ecoles', section: 'Gestion', permission: 'gerer_ecoles' },
  { libelle: 'Utilisateurs', route: '/utilisateurs', section: 'Gestion', permission: 'gerer_utilisateurs' },
  {
    libelle: 'Rôles et permissions',
    route: '/roles',
    section: 'Gestion',
    permission: 'gerer_roles',
  },
  {
    libelle: 'Affectations',
    route: '/affectations',
    section: 'Gestion',
    permission: 'gerer_utilisateurs',
  },
  { libelle: 'Espaces documentaires', route: '/espaces-documentaires', section: 'Documentation' },
  { libelle: 'Documents', route: '/documents', section: 'Documentation', permission: 'alimenter' },
  { libelle: 'Chatbot', route: '/chatbot', section: 'Documentation', permission: 'interroger' },
  { libelle: 'Signalements', route: '/signalements', section: 'Modération', administrateur: true },
  { libelle: 'Audit', route: '/audit', section: 'Système', administrateur: true },
];

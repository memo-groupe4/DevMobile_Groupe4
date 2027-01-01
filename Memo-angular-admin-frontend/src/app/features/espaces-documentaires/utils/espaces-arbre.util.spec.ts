import { EspaceDocumentaire } from '../models/espace-documentaire';
import {
  blocageSuppression,
  cheminVers,
  completerStatistiques,
  construireGroupes,
  disposerPlan,
  libelleNoeud,
  ligneeDe,
  parentsPossibles,
  tracerArc,
} from './espaces-arbre.util';

function espace(
  id: string,
  nom: string,
  enfants: EspaceDocumentaire[] = [],
  extra: Partial<EspaceDocumentaire> = {},
): EspaceDocumentaire {
  return {
    id,
    nom,
    enfants,
    ecole_id: 'e1',
    ecole_nom: 'École 1',
    parent_id: null,
    type_id: null,
    role_systeme: null,
    description: null,
    statut: 'actif',
    confidentialite: 'interne',
    ordre: 0,
    nb_sous_espaces: enfants.length,
    nb_documents: 0,
    taille_documents_octets: 0,
    cree_a: '',
    mis_a_jour_a: '',
    ...extra,
  };
}

const SANS_FILTRE = { texte: '', typeId: '', statut: '' } as const;

describe('libelleNoeud', () => {
  it('affiche le nom complet quand il tient', () => {
    expect(libelleNoeud('Public')).toEqual({ lignes: ['Public'], initiales: false });
    expect(libelleNoeud('Infirmerie').lignes).toEqual(['Infirmerie']);
    expect(libelleNoeud('Vie scolaire')).toEqual({ lignes: ['Vie', 'scolaire'], initiales: false });
  });

  it('bascule sur les initiales sinon, sans les mots de liaison', () => {
    expect(libelleNoeud('Salle des professeurs')).toEqual({ lignes: ['SP'], initiales: true });
    expect(libelleNoeud("Conseil d'administration").lignes).toEqual(['CA']);
    expect(libelleNoeud('Administration').lignes).toEqual(['AD']);
    expect(libelleNoeud('Département Terminale 4C').lignes).toEqual(['DT4C']);
  });
});

describe('construireGroupes', () => {
  const arbre = [
    espace('r', 'Public', [espace('a', 'Élèves', [espace('b', 'Classe 4C')]), espace('c', 'RH')]),
    espace('z', 'Public', [], { ecole_id: 'e2', ecole_nom: 'Autre école' }),
  ];

  it('regroupe par école sans filtre', () => {
    const groupes = construireGroupes(arbre, SANS_FILTRE);
    expect(groupes.map((g) => g.ecoleNom)).toEqual(['Autre école', 'École 1']);
  });

  it('garde les ancêtres des résultats et ignore accents et casse', () => {
    const [groupe, ...autres] = construireGroupes(arbre, { ...SANS_FILTRE, texte: 'eleves' });
    expect(autres).toHaveLength(0);
    expect(groupe.racines[0].horsFiltre).toBe(true);
    expect(groupe.racines[0].enfants.map((n) => n.espace.id)).toEqual(['a']);
    expect(groupe.racines[0].enfants[0].horsFiltre).toBe(false);
  });
});

describe('completerStatistiques', () => {
  it('reporte les compteurs de la liste à tous les niveaux', () => {
    const arbre = [espace('r', 'R', [espace('a', 'A')])];
    const complet = completerStatistiques(arbre, [espace('a', 'A', [], { nb_documents: 7 })]);
    expect(cheminVers(complet, 'a').map((e) => e.nb_documents)).toEqual([0, 7]);
  });
});

describe('disposerPlan', () => {
  it('progresse vers la droite, centre les parents et ne superpose aucun nœud', () => {
    const arbre = [
      espace('r', 'R', [espace('a', 'A', [espace('b', 'B'), espace('d', 'D')]), espace('c', 'C')]),
      espace('s', 'S'),
      espace('z', 'Z', [], { ecole_id: 'e2', ecole_nom: 'Autre école' }),
    ];
    const plan = disposerPlan(construireGroupes(arbre, SANS_FILTRE));
    const { noeuds, arcs } = plan;
    const par = new Map(noeuds.map((n) => [n.noeud.espace.id, n]));
    expect(arcs).toHaveLength(4);
    expect(par.get('r')!.x).toBeLessThan(par.get('a')!.x);
    expect(par.get('a')!.x).toBeLessThan(par.get('b')!.x);
    expect(par.get('a')!.y).toBe((par.get('b')!.y + par.get('d')!.y) / 2);
    expect(new Set(noeuds.map((n) => `${n.x}:${n.y}`)).size).toBe(noeuds.length);
    // Les écoles partagent le plan, chacune sous son titre.
    const [autre, ecole1] = plan.titres;
    expect(autre.y).toBeLessThan(par.get('z')!.y);
    expect(par.get('z')!.y).toBeLessThan(ecole1.y);
    expect(Math.max(...noeuds.map((n) => n.y))).toBeLessThan(plan.hauteur);
    expect([...ligneeDe(plan, 'a')].sort()).toEqual(['a', 'b', 'd', 'r']);
  });

  it('trace une droite si les nœuds sont alignés, un arc sinon', () => {
    expect(tracerArc(0, 50, 184, 50)).toBe('M 0 50 H 184');
    expect(tracerArc(0, 0, 184, 50)).toContain(' A ');
  });
});

describe('parentsPossibles', () => {
  const petit = espace('petit', 'Petit');
  const branche = espace('b', 'B', [espace('b1', 'B1', [petit])]);
  const arbre = [
    espace('n1', 'N1', [
      espace('n2', 'N2', [
        espace('n3', 'N3', [espace('n4', 'N4', [espace('n5', 'N5', [espace('n6', 'N6')])])]),
      ]),
      branche,
    ]),
    espace('z', 'Z', [], { ecole_id: 'e2' }),
  ];
  const ids = (deplace?: EspaceDocumentaire) => parentsPossibles(arbre, deplace).map((p) => p.id);

  it("exclut l'espace, ses descendants, les autres écoles et les parents trop profonds", () => {
    expect(ids(branche)).toEqual(['n1', 'n2', 'n3']);
  });

  it('exclut seulement le dernier niveau pour une création, et donne le chemin complet', () => {
    expect(ids()).not.toContain('n6');
    expect(ids()).toContain('n5');
    expect(parentsPossibles(arbre)[1].chemin).toBe('N1 › N2');
    expect(cheminVers(arbre, 'petit').map((e) => e.nom)).toEqual(['N1', 'B', 'B1', 'Petit']);
  });
});

describe('blocageSuppression', () => {
  it('applique les règles du backend', () => {
    expect(blocageSuppression(espace('a', 'A'))).toBeNull();
    expect(blocageSuppression(espace('a', 'A', [espace('b', 'B')]))).toContain('sous-espaces');
    expect(blocageSuppression(espace('a', 'A', [], { nb_documents: 1 }))).toContain('documents');
    expect(blocageSuppression(espace('a', 'A', [], { role_systeme: 'public' }))).toContain(
      'système',
    );
  });
});

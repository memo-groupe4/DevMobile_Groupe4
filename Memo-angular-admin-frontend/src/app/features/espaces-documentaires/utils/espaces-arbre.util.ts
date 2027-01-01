import { EspaceDocumentaire, StatutEspace } from '../models/espace-documentaire';

/** Limite appliquée par le backend : un espace de niveau 6 ne peut pas avoir d'enfant. */
export const PROFONDEUR_MAX = 6;

export interface NoeudEspace {
  espace: EspaceDocumentaire;
  /** Niveau dans l'école, en partant de 1 pour une racine. */
  profondeur: number;
  /** Conservé uniquement pour situer un descendant qui correspond aux filtres. */
  horsFiltre: boolean;
  enfants: NoeudEspace[];
}

export interface GroupeEcole {
  ecoleId: string;
  ecoleNom: string;
  racines: NoeudEspace[];
}

export interface FiltreArbre {
  texte: string;
  typeId: string;
  statut: StatutEspace | '';
}

/** Espace proposé comme parent, avec son chemin complet pour distinguer les homonymes. */
export interface ParentPossible {
  id: string;
  ecoleId: string;
  chemin: string;
}

/**
 * `/arbre` renvoie des compteurs de documents à zéro : on les reprend de la liste paginée.
 */
export function completerStatistiques(
  arbre: readonly EspaceDocumentaire[],
  liste: readonly EspaceDocumentaire[],
): EspaceDocumentaire[] {
  const parId = new Map(liste.map((espace) => [espace.id, espace]));
  const completer = (espace: EspaceDocumentaire): EspaceDocumentaire => {
    const stats = parId.get(espace.id);
    return {
      ...espace,
      nb_documents: stats?.nb_documents ?? espace.nb_documents,
      taille_documents_octets: stats?.taille_documents_octets ?? espace.taille_documents_octets,
      enfants: (espace.enfants ?? []).map(completer),
    };
  };
  return arbre.map(completer);
}

/** Lignée d'un espace, de la racine à l'espace lui-même (vide s'il est introuvable). */
export function cheminVers(arbre: readonly EspaceDocumentaire[], id: string): EspaceDocumentaire[] {
  for (const espace of arbre) {
    if (espace.id === id) return [espace];
    const suite = cheminVers(espace.enfants ?? [], id);
    if (suite.length) return [espace, ...suite];
  }
  return [];
}

/** Nombre de niveaux de la branche portée par l'espace (1 sans enfant). */
function hauteur(espace: EspaceDocumentaire): number {
  return 1 + Math.max(0, ...(espace.enfants ?? []).map(hauteur));
}

/**
 * Parents acceptés par le backend pour un nouvel espace ou, avec `deplace`, pour une branche :
 * même école, ni l'espace ni ses descendants, et profondeur maximale respectée.
 */
export function parentsPossibles(
  arbre: readonly EspaceDocumentaire[],
  deplace?: EspaceDocumentaire,
): ParentPossible[] {
  const niveaux = deplace ? hauteur(deplace) : 1;
  const visiter = (espaces: readonly EspaceDocumentaire[], lignee: string[]): ParentPossible[] =>
    espaces
      .filter(
        (espace) => espace.id !== deplace?.id && lignee.length + 1 + niveaux <= PROFONDEUR_MAX,
      )
      .flatMap((espace) => {
        const noms = [...lignee, espace.nom];
        return [
          { id: espace.id, ecoleId: espace.ecole_id, chemin: noms.join(' › ') },
          ...visiter(espace.enfants ?? [], noms),
        ];
      });
  return visiter(
    deplace ? arbre.filter((racine) => racine.ecole_id === deplace.ecole_id) : arbre,
    [],
  );
}

/** Raison pour laquelle le backend refuserait la suppression, ou `null` si elle est possible. */
export function blocageSuppression(espace: EspaceDocumentaire): string | null {
  if (espace.role_systeme) return 'Un espace système ne peut pas être supprimé.';
  if (espace.nb_sous_espaces > 0) {
    return "Déplacez ou supprimez d'abord les sous-espaces de cet espace.";
  }
  if (espace.nb_documents > 0) return "Videz d'abord cet espace de ses documents.";
  return null;
}

export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Filtre l'arbre en gardant les ancêtres des résultats, puis le regroupe par école. */
export function construireGroupes(
  arbre: readonly EspaceDocumentaire[],
  filtre: FiltreArbre,
): GroupeEcole[] {
  const texte = normaliser(filtre.texte);

  const construire = (espace: EspaceDocumentaire, profondeur: number): NoeudEspace | null => {
    const enfants = (espace.enfants ?? [])
      .map((enfant) => construire(enfant, profondeur + 1))
      .filter((enfant) => enfant !== null);
    const correspond =
      (!texte || normaliser(`${espace.nom} ${espace.description ?? ''}`).includes(texte)) &&
      (!filtre.typeId || espace.type_id === filtre.typeId) &&
      (!filtre.statut || espace.statut === filtre.statut);
    return correspond || enfants.length > 0
      ? { espace, profondeur, horsFiltre: !correspond, enfants }
      : null;
  };

  const groupes = new Map<string, GroupeEcole>();
  for (const racine of arbre) {
    const noeud = construire(racine, 1);
    if (!noeud) continue;
    let groupe = groupes.get(racine.ecole_id);
    if (!groupe) {
      groupe = { ecoleId: racine.ecole_id, ecoleNom: racine.ecole_nom ?? 'École', racines: [] };
      groupes.set(racine.ecole_id, groupe);
    }
    groupe.racines.push(noeud);
  }
  return [...groupes.values()].sort((a, b) => a.ecoleNom.localeCompare(b.ecoleNom, 'fr'));
}

/* ------------------------------- Libellé des nœuds ------------------------------- */

const CARACTERES_PAR_LIGNE = 10;
const LIGNES_MAX = 2;
const MOTS_VIDES = new Set([
  'de',
  'du',
  'des',
  'la',
  'le',
  'les',
  'l',
  'd',
  'et',
  'en',
  'a',
  'au',
  'aux',
]);

export interface LibelleNoeud {
  lignes: string[];
  initiales: boolean;
}

/** Nom complet s'il tient dans le cercle (deux lignes courtes au plus), sinon ses initiales. */
export function libelleNoeud(nom: string): LibelleNoeud {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  const lignes: string[] = [];
  for (const mot of mots) {
    const derniere = lignes.at(-1);
    if (derniere !== undefined && derniere.length + 1 + mot.length <= CARACTERES_PAR_LIGNE) {
      lignes[lignes.length - 1] = `${derniere} ${mot}`;
    } else {
      lignes.push(mot);
    }
  }
  if (lignes.length <= LIGNES_MAX && lignes.every((l) => l.length <= CARACTERES_PAR_LIGNE)) {
    return { lignes, initiales: false };
  }

  const tokens = nom.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const significatifs = tokens.filter((token) => !MOTS_VIDES.has(normaliser(token)));
  const retenus = (significatifs.length ? significatifs : tokens).slice(0, 3);
  const initiales =
    retenus.length === 1
      ? retenus[0].slice(0, 2)
      : // « 4C » ou « 2026 » distinguent deux espaces : on garde les codes courts entiers.
        retenus.map((t) => (/\d/.test(t) && t.length <= 2 ? t : t.charAt(0))).join('');
  return { lignes: [initiales.toUpperCase()], initiales: true };
}

/* ------------------------- Disposition horizontale de l'arbre ------------------------- */

export const RAYON_NOEUD = 34;
export const PAS_COLONNE = 164;
const PAS_LIGNE = 88;
export const MARGE_X = 80;
const MARGE_Y = 56;
/** Place du bouton « + » à droite de la dernière colonne. */
const MARGE_DROITE = 110;
const RAYON_ARC = 82;
/** Hauteur réservée au nom de l'école, au-dessus de ses espaces. */
const HAUTEUR_TITRE = 62;
const ECART_ECOLES = 44;

export interface NoeudPlace {
  noeud: NoeudEspace;
  libelle: LibelleNoeud;
  parentId: string | null;
  x: number;
  y: number;
}

/** Liaison d'un parent vers un enfant, identifiée par l'enfant. */
export interface Arc {
  id: string;
  trace: string;
  inactif: boolean;
}

export interface TitreEcole {
  id: string;
  nom: string;
  x: number;
  y: number;
}

/** Toutes les écoles réunies sur un même plan, l'une sous l'autre. */
export interface Plan {
  noeuds: NoeudPlace[];
  arcs: Arc[];
  titres: TitreEcole[];
  largeur: number;
  hauteur: number;
}

/**
 * Arc en quart d'ellipse : il quitte le parent à la verticale (tronc commun à la fratrie)
 * et arrive sur l'enfant à l'horizontale.
 */
export function tracerArc(px: number, py: number, ex: number, ey: number): string {
  const dy = ey - py;
  if (Math.abs(dy) < 1) return `M ${px} ${py} H ${ex}`;
  const sens = Math.sign(dy);
  const ry = Math.min(Math.abs(dy), RAYON_ARC);
  return `M ${px} ${py} V ${ey - sens * ry} A ${RAYON_ARC} ${ry} 0 0 ${sens > 0 ? 0 : 1} ${px + RAYON_ARC} ${ey} H ${ex}`;
}

/** Racines à gauche, descendants vers la droite ; chaque parent est centré sur ses enfants. */
export function disposerPlan(groupes: readonly GroupeEcole[]): Plan {
  const noeuds: NoeudPlace[] = [];
  const arcs: Arc[] = [];
  const titres: TitreEcole[] = [];
  let colonneMax = 0;
  let prochainY = MARGE_Y;

  const placer = (noeud: NoeudEspace, colonne: number, parentId: string | null): NoeudPlace => {
    colonneMax = Math.max(colonneMax, colonne);
    const place: NoeudPlace = {
      noeud,
      libelle: libelleNoeud(noeud.espace.nom),
      parentId,
      x: MARGE_X + colonne * PAS_COLONNE,
      y: 0,
    };
    noeuds.push(place);
    const enfants = noeud.enfants.map((enfant) => placer(enfant, colonne + 1, noeud.espace.id));
    if (enfants.length) {
      place.y = (enfants[0].y + enfants[enfants.length - 1].y) / 2;
    } else {
      place.y = prochainY;
      prochainY += PAS_LIGNE;
    }
    for (const enfant of enfants) {
      arcs.push({
        id: enfant.noeud.espace.id,
        trace: tracerArc(place.x, place.y, enfant.x, enfant.y),
        inactif: enfant.noeud.espace.statut === 'inactif',
      });
    }
    return place;
  };

  for (const groupe of groupes) {
    titres.push({
      id: groupe.ecoleId,
      nom: groupe.ecoleNom,
      x: MARGE_X - RAYON_NOEUD,
      y: prochainY,
    });
    prochainY += HAUTEUR_TITRE;
    for (const racine of groupe.racines) placer(racine, 0, null);
    prochainY += ECART_ECOLES;
  }

  return {
    noeuds,
    arcs,
    titres,
    largeur: MARGE_X + colonneMax * PAS_COLONNE + MARGE_DROITE,
    hauteur: Math.max(0, prochainY - ECART_ECOLES - PAS_LIGNE) + MARGE_Y,
  };
}

/** Lignée mise en avant au survol : l'espace, ses ancêtres et tous ses descendants. */
export function ligneeDe(plan: Plan, id: string): ReadonlySet<string> {
  const parents = new Map(plan.noeuds.map((place) => [place.noeud.espace.id, place.parentId]));
  const lignee = new Set<string>();
  for (let courant: string | null = id; courant; courant = parents.get(courant) ?? null) {
    lignee.add(courant);
  }
  const ajouterEnfants = (noeud: NoeudEspace): void => {
    lignee.add(noeud.espace.id);
    noeud.enfants.forEach(ajouterEnfants);
  };
  const depart = plan.noeuds.find((place) => place.noeud.espace.id === id);
  if (depart) ajouterEnfants(depart.noeud);
  return lignee;
}

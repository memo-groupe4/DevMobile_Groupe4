import { randomUUID } from 'crypto';
import { PerimetreAppelant } from './perimetre';
import { Permission } from '../enums/permission.enum';

/**
 * Invités de l'application mobile : consultation SANS compte, limitée aux espaces publics.
 *
 * Un invité n'existe pas dans la table des utilisateurs. Son identifiant, tiré au hasard, n'est
 * connu que par son jeton signé. Il est au format UUID version 8, alors que les comptes sont en
 * version 4 (`uuid_generate_v4`) : les deux ne peuvent pas être confondus, et tout le code qui ne
 * reçoit qu'un identifiant (accès, cache, preuves) sait à qui il a affaire.
 */
export function nouvelIdInvite(): string {
  const id = randomUUID();
  return `${id.slice(0, 14)}8${id.slice(15)}`;
}

export function estInvite(utilisateurId: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(utilisateurId);
}

/** « École » des invités, qui ne sont rattachés à aucune : conversations et quota leur sont propres. */
export const ECOLE_INVITES = '00000000-0000-0000-0000-000000000000';

/** L'accès invité est ouvert, sauf si INVITE_ACTIF vaut « false ». */
export function accesInviteActif(valeur: unknown): boolean {
  return valeur !== false && valeur !== 'false';
}

/** Droits d'un invité : poser des questions et relire ses propres conversations, rien d'autre. */
export function perimetreInvite(utilisateurId: string): PerimetreAppelant {
  return {
    utilisateurId,
    ecoleRattachementId: ECOLE_INVITES,
    estAdminPlateforme: false,
    ecolesAdministrees: [],
    permissions: [Permission.CONSULTER_HISTORIQUE, Permission.INTERROGER],
    permissionsParEcole: {},
  };
}

import { NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AffectationsService } from './affectations.service';
import { AffectationRepository } from './repositories/affectation.repository';
import { ProfilUtilisateurPortRegistre } from './services/profil-utilisateur.port';
import { RolesService, UsageRolePortRegistre } from '../roles';
import { EspacesDocumentairesService } from '../espaces-documentaires';
import { PerimetreAppelant } from '../../shared/acces/perimetre';

function perimetre(ecole: string, permission: string): PerimetreAppelant {
  return {
    utilisateurId: 'moi',
    ecoleRattachementId: ecole,
    estAdminPlateforme: false,
    ecolesAdministrees: [],
    permissions: [permission],
    permissionsParEcole: { [ecole]: [permission] },
  };
}

const ligne = (utilisateur_id: string, permission_code: string, role_nom: string) => ({
  utilisateur_id,
  permission_code,
  attribution: { role_nom },
});

function preparer() {
  const repository = {
    lignesActivesSurEspace: vi.fn().mockResolvedValue([
      ligne('u2', 'interroger', 'Élève'),
      ligne('u1', 'interroger', 'Enseignant'),
      ligne('u1', 'alimenter', 'Enseignant'),
      ligne('supprime', 'interroger', 'Élève'),
    ]),
  };
  const espaces = {
    trouverResume: vi.fn(async (id: string) => (id === 'e1' ? { id, ecole_id: 'ecole-a' } : null)),
  };
  const profils = {
    obtenirProfil: vi.fn(async (id: string) => ({
      id,
      nom: id === 'u1' ? 'Abena' : 'Zoa',
      prenom: null,
      supprime: id === 'supprime',
    })),
  };
  return new AffectationsService(
    repository as unknown as AffectationRepository,
    {} as RolesService,
    espaces as unknown as EspacesDocumentairesService,
    profils as unknown as ProfilUtilisateurPortRegistre,
    {} as UsageRolePortRegistre,
    new EventEmitter2(),
  );
}

describe('AffectationsService.listerAccesEspace', () => {
  it('regroupe les droits par personne et ignore les comptes supprimés', async () => {
    const acces = await preparer().listerAccesEspace('e1', perimetre('ecole-a', 'gerer_utilisateurs'));
    expect(acces).toEqual([
      { utilisateur_id: 'u1', nom: 'Abena', prenom: null, roles: ['Enseignant'], permissions: ['interroger', 'alimenter'] },
      { utilisateur_id: 'u2', nom: 'Zoa', prenom: null, roles: ['Élève'], permissions: ['interroger'] },
    ]);
  });

  it('répond 404 hors périmètre, sans la bonne permission ou si l’espace n’existe pas', async () => {
    const service = preparer();
    await expect(service.listerAccesEspace('e1', perimetre('ecole-b', 'gerer_utilisateurs'))).rejects.toThrow(NotFoundException);
    await expect(service.listerAccesEspace('e1', perimetre('ecole-a', 'gerer_espaces'))).rejects.toThrow(NotFoundException);
    await expect(service.listerAccesEspace('x', perimetre('ecole-a', 'gerer_utilisateurs'))).rejects.toThrow(NotFoundException);
  });
});

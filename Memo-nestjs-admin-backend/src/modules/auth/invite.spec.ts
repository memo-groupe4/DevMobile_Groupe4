import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { AccesService } from '../affectations';
import { ModeDepassement } from '../ecoles';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { QuotaService } from '../rag/quota/quota.service';
import { EcolesController } from '../ecoles/controllers/ecoles.controller';
import { DocumentsController } from '../documents/controllers/documents.controller';
import { SyncDocumentsController } from '../documents/controllers/sync-documents.controller';
import { CitationsController } from '../rag/controllers/citations.controller';
import { PermissionGuard } from '../../shared/guards/permission.guard';
import { ECOLE_INVITES, estInvite, nouvelIdInvite, perimetreInvite } from '../../shared/acces/invite';

function preparer(env: Record<string, unknown> = {}) {
  const config = { get: (cle: string) => env[cle] } as unknown as ConfigService;
  const espaces = { idsPublicsActifs: vi.fn().mockResolvedValue(['public-a', 'public-b']) };
  const profils = { obtenirProfil: vi.fn().mockResolvedValue(null) };
  const acces = new AccesService({} as never, profils as never, espaces as never, config);
  const jwt = new JwtService({ secret: 'secret-de-test-assez-long-pour-hs256' });
  const tokens = new TokenService(jwt, config, {} as never, {} as never, {} as never);
  const auth = new AuthService({} as never, {} as never, tokens, {} as never, {} as never, acces, config);
  return { env, acces, tokens, auth, profils };
}

describe('Session invité', () => {
  it('distingue un invité d’un compte', () => {
    for (let i = 0; i < 50; i++) {
      expect(estInvite(nouvelIdInvite())).toBe(true);
      expect(estInvite(randomUUID())).toBe(false);
    }
  });

  it('ouvre une session et renvoie un profil invité limité', async () => {
    const { auth, tokens } = preparer();
    const session = await auth.loginInvite();
    const { sub } = await tokens.verifierAcces(session.accessToken);
    expect(sub).toBe(session.utilisateur.id);
    expect(await auth.me(sub)).toMatchObject({
      invite: true,
      permissions: ['consulter_historique', 'interroger'],
      estAdminPlateforme: false,
      ecolesAdministrees: [],
    });
  });

  it('se rafraîchit en gardant la même identité', async () => {
    const { auth } = preparer();
    const session = await auth.loginInvite();
    expect((await auth.refresh(session.refreshToken)).utilisateur.id).toBe(session.utilisateur.id);
  });

  it('ne confond jamais jeton d’accès et jeton de rafraîchissement', async () => {
    const { auth, tokens } = preparer();
    const session = await auth.loginInvite();
    await expect(tokens.verifierAcces(session.refreshToken)).rejects.toThrow(UnauthorizedException);
    await expect(auth.refresh(session.accessToken)).rejects.toThrow(UnauthorizedException);
    await expect(auth.refresh(await tokens.signerAcces(randomUUID()))).rejects.toThrow(UnauthorizedException);
  });

  it('INVITE_ACTIF=false coupe aussi les sessions déjà ouvertes', async () => {
    const { auth, acces, env } = preparer();
    const session = await auth.loginInvite();
    env.INVITE_ACTIF = false;
    await expect(auth.loginInvite()).rejects.toThrow(ForbiddenException);
    await expect(auth.refresh(session.refreshToken)).rejects.toThrow(UnauthorizedException);
    expect(await acces.resoudre(session.utilisateur.id)).toBeNull();
    expect(await acces.findAccessibleEspaceIds(session.utilisateur.id)).toEqual([]);
  });
});

describe('Droits d’un invité', () => {
  it('ne voit que les espaces publics et ne peut alimenter aucun espace', async () => {
    const { acces } = preparer();
    const id = nouvelIdInvite();
    expect(await acces.findAccessibleEspaceIds(id)).toEqual(['public-a', 'public-b']);
    expect(await acces.peutSurEspace(id, 'alimenter', { id: 'public-a', ecole_id: 'a' })).toBe(false);
  });

  it('n’atteint que les routes permises', async () => {
    const { acces } = preparer();
    const garde = new PermissionGuard(new Reflector(), acces);
    const appeler = (classe: any, methode: string, id = nouvelIdInvite()) =>
      garde.canActivate({
        getHandler: () => classe.prototype[methode],
        getClass: () => classe,
        switchToHttp: () => ({ getRequest: () => ({ user: { id } }) }),
      } as never);

    await expect(appeler(AuthController, 'me')).resolves.toBe(true);
    await expect(appeler(AuthController, 'logout')).resolves.toBe(true);
    await expect(appeler(CitationsController, 'ouvrir')).resolves.toBe(true);
    await expect(appeler(SyncDocumentsController, 'espaces')).resolves.toBe(true);

    for (const methode of Object.getOwnPropertyNames(EcolesController.prototype).filter((m) => m !== 'constructor')) {
      await expect(appeler(EcolesController, methode)).rejects.toThrow(ForbiddenException);
    }
    for (const methode of Object.getOwnPropertyNames(DocumentsController.prototype).filter((m) => m !== 'constructor')) {
      await expect(appeler(DocumentsController, methode)).rejects.toThrow(ForbiddenException);
    }
  });
});

describe('Quota des invités', () => {
  const quota = (utilise: { ecole: number; invite: number }) => {
    const repository = {
      transaction: (travail: (m: unknown) => unknown) => travail({}),
      lireEcole: async () => ({ ecole_id: ECOLE_INVITES, periode: '2027-01', questions: utilise.ecole, quota_reference: 5, part_utilisateur: 2 }),
      lireUtilisateur: async () => ({ ecole_id: ECOLE_INVITES, periode: '2027-01', questions: utilise.invite }),
      initialiserUtilisateur: vi.fn(),
      incrementer: vi.fn(),
      marquerAlertesUtilisateur: vi.fn(),
      marquerAlertesEcole: vi.fn(),
    };
    const ecoles = { findById: vi.fn() };
    const config = { get: (c: string) => ({ INVITE_QUESTIONS_MOIS: 2, INVITE_QUESTIONS_MOIS_TOTAL: 5 })[c] };
    const service = new QuotaService(repository as never, ecoles as never, {} as never, new EventEmitter2(), config as never);
    return { service, repository, ecoles };
  };
  const invite = perimetreInvite(nouvelIdInvite());

  it('compte les questions sans toucher au quota d’une école', async () => {
    const { service, repository, ecoles } = quota({ ecole: 0, invite: 0 });
    expect(await service.reserver(invite)).toMatchObject({ autorisee: true, comptee: true, ecoleId: ECOLE_INVITES });
    expect(repository.incrementer).toHaveBeenCalledOnce();
    expect(ecoles.findById).not.toHaveBeenCalled();
    expect(await service.etat(invite)).toMatchObject({ exempte: false, illimite: false, mode: ModeDepassement.BLOCAGE, restantes: 2 });
  });

  it('bloque par invité, puis pour tous les invités réunis', async () => {
    expect(await quota({ ecole: 2, invite: 2 }).service.reserver(invite)).toMatchObject({ autorisee: false, codeRefus: 'quota_utilisateur' });
    const total = await quota({ ecole: 5, invite: 0 }).service.reserver(invite);
    expect(total).toMatchObject({ autorisee: false, codeRefus: 'quota_ecole' });
    expect(total.motifRefus).toContain('des invités');
  });
});

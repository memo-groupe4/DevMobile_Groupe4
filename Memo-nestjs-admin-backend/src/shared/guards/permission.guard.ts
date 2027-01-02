import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../modules/auth/decorators/public.decorator';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { ACCESSIBLE_INVITE_KEY } from '../decorators/accessible-invite.decorator';
import { estInvite } from '../acces/invite';
import {
  aPermission,
  RESOLVEUR_PERIMETRE,
  ResolveurPerimetre,
} from '../acces/perimetre';

/**
 * Garde global d'autorisation, exécuté après le JwtAuthGuard.
 *
 * 1. Calcule le périmètre de l'appelant à partir de ses affectations et l'attache
 *    à la requête (`request.perimetre`), pour que les services filtrent par école.
 * 2. Refuse un compte devenu inactif (suspendu ou supprimé) même si son jeton
 *    d'accès est encore valide.
 * 3. Vérifie les permissions exigées par `@Permissions(...)` : l'appelant doit les
 *    posséder dans au moins une école. Le filtrage fin par école est fait ensuite
 *    par le service concerné.
 * 4. Un invité n'accède qu'aux routes dont il a la permission, ou marquées `@AccessibleInvite()` :
 *    les routes ouvertes à « tout compte connecté » lui sont fermées par défaut.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(RESOLVEUR_PERIMETRE) private readonly resolveur: ResolveurPerimetre,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const utilisateurId: string | undefined = request.user?.id;
    if (!utilisateurId) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const perimetre = await this.resolveur.resoudre(utilisateurId);
    if (!perimetre) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    request.perimetre = perimetre;

    const requises = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requises || requises.length === 0) {
      const ouverteAuxInvites = this.reflector.getAllAndOverride<boolean>(ACCESSIBLE_INVITE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (estInvite(utilisateurId) && !ouverteAuxInvites) {
        throw new ForbiddenException('Connectez-vous avec un compte pour effectuer cette action.');
      }
      return true;
    }

    const autorise = requises.every((code) => aPermission(perimetre, code));
    if (!autorise) {
      throw new ForbiddenException(
        "Vous n'avez pas les permissions nécessaires pour effectuer cette action.",
      );
    }
    return true;
  }
}

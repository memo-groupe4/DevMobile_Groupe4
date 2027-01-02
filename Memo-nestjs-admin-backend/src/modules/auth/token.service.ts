import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource, EntityManager } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { RefreshToken } from './refresh-token.entity';
import { RefreshTokenRepository } from './refresh-token.repository';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { StatutUtilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { accesInviteActif, estInvite } from '../../shared/acces/invite';

/** Marque un jeton de rafraîchissement d'invité : il ne doit jamais servir de jeton d'accès. */
const USAGE_REFRESH_INVITE = 'refresh_invite';

export interface TokenPayload {
  sub: string;
  usage?: string;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  utilisateur: {
    id: string;
    email: string;
    nom: string;
    ecoleId: string;
  };
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly accessTtl: string;
  private readonly refreshTtlDays: number;
  private readonly rounds: number;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly utilisateursService: UtilisateursService,
  ) {
    this.accessTtl = this.config.get<string>('JWT_ACCESS_TTL') || '15m';
    this.refreshTtlDays = Number(this.config.get<number>('REFRESH_TTL_DAYS')) || 30;
    this.rounds = Number(this.config.get<number>('BCRYPT_ROUNDS')) || 12;
  }

  async signerAcces(utilisateurId: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: utilisateurId },
      { expiresIn: this.accessTtl as any },
    );
  }

  async verifierAcces(token: string): Promise<TokenPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token);
      if (!payload || !payload.sub || payload.usage) {
        throw new UnauthorizedException('Identifiants invalides');
      }
      return { sub: payload.sub };
    } catch {
      throw new UnauthorizedException('Identifiants invalides');
    }
  }

  /**
   * Session d'invité, sans aucune ligne en base : le jeton de rafraîchissement est lui aussi un
   * jeton signé (la table des jetons référence un compte, qu'un invité n'a pas). Il n'est donc pas
   * révocable un par un ; il ne donne accès qu'aux espaces publics, et INVITE_ACTIF les coupe tous.
   */
  async emettreSessionInvite(inviteId: string): Promise<AuthTokensResult> {
    return {
      accessToken: await this.signerAcces(inviteId),
      refreshToken: await this.jwtService.signAsync(
        { sub: inviteId, usage: USAGE_REFRESH_INVITE },
        { expiresIn: `${this.refreshTtlDays}d` as any },
      ),
      expiresIn: 15 * 60,
      utilisateur: { id: inviteId, email: '', nom: 'Invité', ecoleId: '' },
    };
  }

  private async faireTournerInvite(refreshToken: string): Promise<AuthTokensResult> {
    const payload = await this.jwtService.verifyAsync<TokenPayload>(refreshToken).catch(() => null);
    if (
      payload?.usage !== USAGE_REFRESH_INVITE ||
      !estInvite(payload.sub) ||
      !accesInviteActif(this.config.get('INVITE_ACTIF'))
    ) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return this.emettreSessionInvite(payload.sub);
  }

  async emettreRefresh(utilisateurId: string, manager?: EntityManager): Promise<string> {
    const id = randomUUID();
    const secret = randomBytes(32).toString('hex');
    const secretHash = await bcrypt.hash(secret, this.rounds);
    const expireA = new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);

    const tokenData = {
      id,
      utilisateur_id: utilisateurId,
      secret_hash: secretHash,
      expire_a: expireA,
      cree_a: new Date(),
      revoque_a: null,
    };

    if (manager) {
      const entite = manager.create(RefreshToken, tokenData);
      await manager.save(entite);
    } else {
      await this.refreshTokenRepository.creer(tokenData);
    }

    return `${id}.${secret}`;
  }

  async faireTourner(refreshToken: string): Promise<AuthTokensResult> {
    if (!refreshToken || typeof refreshToken !== 'string') {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const parts = refreshToken.split('.');
    // Jeton signé (trois parties) : session d'invité
    if (parts.length === 3) {
      return this.faireTournerInvite(refreshToken);
    }
    if (parts.length !== 2) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const [id, secret] = parts;

    return this.dataSource.transaction(async (manager) => {
      const ligne = await manager.findOne(RefreshToken, { where: { id } });
      if (!ligne) {
        throw new UnauthorizedException('Identifiants invalides');
      }

      const secretValide = await bcrypt.compare(secret, ligne.secret_hash);
      if (!secretValide) {
        throw new UnauthorizedException('Identifiants invalides');
      }

      if (ligne.revoque_a !== null) {
        this.logger.warn(
          `Tentative de réutilisation d'un jeton de rafraîchissement révoqué pour l'utilisateur ${ligne.utilisateur_id}`,
        );
        await manager
          .createQueryBuilder()
          .update(RefreshToken)
          .set({ revoque_a: new Date() })
          .where('utilisateur_id = :uid AND revoque_a IS NULL', {
            uid: ligne.utilisateur_id,
          })
          .execute();

        throw new UnauthorizedException('Identifiants invalides');
      }

      if (new Date() > new Date(ligne.expire_a)) {
        throw new UnauthorizedException('Identifiants invalides');
      }

      const updateResult = await manager
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ revoque_a: new Date() })
        .where('id = :id AND revoque_a IS NULL', { id })
        .execute();

      if ((updateResult.affected ?? 0) === 0) {
        this.logger.warn(
          `Concurrence détectée sur le jeton de rafraîchissement pour l'utilisateur ${ligne.utilisateur_id}`,
        );
        await manager
          .createQueryBuilder()
          .update(RefreshToken)
          .set({ revoque_a: new Date() })
          .where('utilisateur_id = :uid AND revoque_a IS NULL', {
            uid: ligne.utilisateur_id,
          })
          .execute();

        throw new UnauthorizedException('Identifiants invalides');
      }

      const utilisateur = await this.utilisateursService.findById(ligne.utilisateur_id);
      if (!utilisateur || utilisateur.statut !== StatutUtilisateur.ACTIF) {
        throw new UnauthorizedException('Identifiants invalides');
      }

      const nouveauAccessToken = await this.signerAcces(utilisateur.id);
      const nouveauRefreshToken = await this.emettreRefresh(utilisateur.id, manager);

      return {
        accessToken: nouveauAccessToken,
        refreshToken: nouveauRefreshToken,
        expiresIn: 15 * 60,
        utilisateur: {
          id: utilisateur.id,
          email: utilisateur.email,
          nom: utilisateur.nom,
          ecoleId: utilisateur.ecole_id,
        },
      };
    });
  }

  async revoquer(refreshToken: string): Promise<void> {
    if (!refreshToken || typeof refreshToken !== 'string') return;
    const parts = refreshToken.split('.');
    if (parts.length !== 2) return;
    const [id, secret] = parts;

    const ligne = await this.refreshTokenRepository.trouverParId(id);
    if (!ligne) return;

    const secretValide = await bcrypt.compare(secret, ligne.secret_hash);
    if (secretValide) {
      await this.refreshTokenRepository.revoquerSiActif(id);
    }
  }

  async revoquerTous(utilisateurId: string): Promise<void> {
    await this.refreshTokenRepository.revoquerTousPourUtilisateur(utilisateurId);
  }
}

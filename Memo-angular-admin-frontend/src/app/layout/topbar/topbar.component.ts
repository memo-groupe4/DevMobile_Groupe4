import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-topbar',
  template: `
    <header class="topbar" role="banner">
      <div class="topbar-context" aria-label="Espace d’administration">
        <span class="context-mark" aria-hidden="true"></span>
        <span class="context-name">Administration</span>
      </div>

      <div class="topbar-user">
        <div class="user-avatar" aria-hidden="true">{{ initiales() }}</div>
        <div class="user-identity">
          <span class="user-name">{{ nomUtilisateur() }}</span>
          <span class="user-role">{{ roleUtilisateur() }}</span>
        </div>

        <button
          type="button"
          class="btn-logout"
          (click)="deconnecter()"
          aria-label="Se déconnecter"
        >
          Déconnexion
        </button>
      </div>
    </header>
  `,
  styles: `
    :host {
      display: block;
      height: 72px;
      width: 100%;
      flex: 0 0 72px;
    }

    .topbar {
      height: 100%;
      background-color: rgba(255, 255, 255, 0.94);
      border-bottom: 1px solid #e8edf6;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 clamp(1rem, 2.4vw, 2.25rem);
      backdrop-filter: blur(12px);
    }

    .topbar-context {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      color: #8993ab;
      font-size: 0.78rem;
      font-weight: 600;
    }

    .context-mark {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: linear-gradient(135deg, #168bff, #a342ee 58%, #ef4f96);
    }

    .topbar-user {
      display: flex;
      align-items: center;
      gap: 0.7rem;
    }

    .user-avatar {
      display: grid;
      width: 38px;
      height: 38px;
      place-items: center;
      border: 2px solid #fff;
      border-radius: 50%;
      background: linear-gradient(135deg, #177dff, #653be9 72%);
      box-shadow: 0 3px 8px rgba(65, 74, 205, 0.24);
      color: #fff;
      font-size: 0.68rem;
      font-weight: 800;
    }

    .user-identity {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      min-width: 145px;
    }

    .user-name {
      color: #18234c;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .user-role {
      color: #8993ab;
      font-size: 0.62rem;
    }

    .btn-logout {
      margin-left: 0.4rem;
      padding: 0.45rem 0.75rem;
      font-size: 0.75rem;
      background: none;
      border: 1px solid #e2e7f0;
      border-radius: 0.6rem;
      color: #62708f;
      cursor: pointer;
      transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;

      &:hover {
        color: var(--color-danger);
        border-color: var(--color-danger-border);
        background-color: var(--color-danger-bg);
      }
    }

    @media (max-width: 560px) {
      :host {
        height: 62px;
        flex-basis: 62px;
      }

      .user-identity {
        display: none;
      }

      .user-avatar {
        width: 34px;
        height: 34px;
      }

      .btn-logout {
        padding-inline: 0.55rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopbarComponent {
  protected readonly sessionService = inject(SessionService);
  private readonly authService = inject(AuthService);

  protected readonly nomUtilisateur = () => {
    const utilisateur = this.sessionService.utilisateur();
    return utilisateur ? `${utilisateur.prenom ? `${utilisateur.prenom} ` : ''}${utilisateur.nom}` : 'Administrateur';
  };

  protected readonly roleUtilisateur = () =>
    this.sessionService.estAdminPlateforme() ? 'Administrateur de plateforme' : 'Compte connecté';

  protected readonly initiales = () => {
    const utilisateur = this.sessionService.utilisateur();
    if (!utilisateur) return 'ME';
    return `${utilisateur.prenom?.[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toUpperCase();
  };

  protected async deconnecter(): Promise<void> {
    await this.authService.deconnecter();
  }
}

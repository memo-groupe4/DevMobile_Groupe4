import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-topbar',
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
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

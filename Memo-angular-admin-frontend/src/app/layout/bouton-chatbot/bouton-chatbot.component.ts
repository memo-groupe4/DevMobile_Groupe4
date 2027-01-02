import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { SessionService } from '@core/services/session.service';

/**
 * Bouton flottant vers le Chatbot, présent sur toutes les pages du portail. Il s'étend au survol
 * (ou au focus clavier) et disparaît sur la page du Chatbot.
 */
@Component({
  selector: 'app-bouton-chatbot',
  imports: [RouterLink],
  templateUrl: './bouton-chatbot.component.html',
  styleUrl: './bouton-chatbot.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoutonChatbotComponent {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly visible = computed(
    () => this.session.aPermission('interroger') && !/^\/chatbot(?:[/?#]|$)/.test(this.url()),
  );
}

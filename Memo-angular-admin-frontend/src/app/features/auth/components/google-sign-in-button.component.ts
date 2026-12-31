import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { environment } from '@env/environment';
import { GoogleIdentityService } from '../services/google-identity.service';

@Component({
  selector: 'app-google-sign-in-button',
  templateUrl: './google-sign-in-button.component.html',
  styleUrl: './google-sign-in-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoogleSignInButtonComponent implements AfterViewInit {
  readonly idToken = output<string>();

  private readonly googleService = inject(GoogleIdentityService);
  private readonly btnContainer = viewChild<ElementRef<HTMLElement>>('googleBtnContainer');

  readonly scriptEchoue = signal<boolean>(false);
  readonly messageIndisponible = signal<boolean>(false);

  readonly googleClientIdConfigured = signal<boolean>(
    Boolean(environment.googleClientId && environment.googleClientId.trim() !== ''),
  );

  ngAfterViewInit(): void {
    if (!this.googleClientIdConfigured()) {
      return;
    }

    this.googleService
      .charger()
      .then(() => {
        const container = this.btnContainer()?.nativeElement;
        if (!container) return;

        this.googleService.initialiser((response: google.accounts.id.CredentialResponse) => {
          if (response?.credential) {
            this.idToken.emit(response.credential);
          }
        });

        this.googleService.rendreBouton(container);
      })
      .catch(() => {
        this.scriptEchoue.set(true);
      });
  }

  surClicBoutonGoogle(): void {
    if (!this.googleClientIdConfigured() || this.scriptEchoue()) {
      this.messageIndisponible.set(true);
    }
  }
}

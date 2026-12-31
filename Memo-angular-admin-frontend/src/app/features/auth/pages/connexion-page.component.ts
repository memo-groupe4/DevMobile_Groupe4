import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '@core/services/auth.service';
import { urlInterne } from '@core/utils/safe-redirect';
import { GoogleSignInButtonComponent } from '../components/google-sign-in-button.component';

interface ConnexionForm {
  email: FormControl<string>;
  motDePasse: FormControl<string>;
  seSouvenirDeMoi: FormControl<boolean>;
}

@Component({
  selector: 'app-connexion-page',
  imports: [ReactiveFormsModule, GoogleSignInButtonComponent],
  templateUrl: './connexion-page.component.html',
  styleUrl: './connexion-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnexionPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly passwordInput = viewChild<ElementRef<HTMLInputElement>>('passwordInput');
  private readonly errorAlert = viewChild<ElementRef<HTMLElement>>('errorAlert');

  readonly chargement = signal<boolean>(false);
  readonly afficherMotDePasse = signal<boolean>(false);
  readonly messageErreur = signal<string | null>(null);

  readonly form: FormGroup<ConnexionForm> = this.fb.group({
    email: this.fb.control('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    motDePasse: this.fb.control('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    seSouvenirDeMoi: this.fb.control(false, { nonNullable: true }),
  });

  champInvalide(champ: 'email' | 'motDePasse'): boolean {
    const control = this.form.controls[champ];
    return control.invalid && (control.dirty || control.touched);
  }

  basculerAffichageMotDePasse(): void {
    this.afficherMotDePasse.update((v) => !v);
  }

  async soumettre(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.repositionnerFocusSurPremierChampInvalide();
      return;
    }

    this.chargement.set(true);
    this.messageErreur.set(null);

    const { email, motDePasse } = this.form.getRawValue();

    try {
      await this.authService.connecterAdmin(email, motDePasse);
      this.redirigerApresConnexion();
    } catch (err: unknown) {
      this.traiterErreurConnexion(err);
    } finally {
      this.chargement.set(false);
    }
  }

  async connexionGoogle(idToken: string): Promise<void> {
    this.chargement.set(true);
    this.messageErreur.set(null);

    try {
      await this.authService.connecterAvecGoogle(idToken);
      this.redirigerApresConnexion();
    } catch (err: unknown) {
      this.traiterErreurConnexion(err);
    } finally {
      this.chargement.set(false);
    }
  }

  surMotDePasseOublie(event: Event): void {
    event.preventDefault();
    this.messageErreur.set(
      'Pour réinitialiser votre mot de passe, veuillez contacter l’administrateur de votre établissement.',
    );
  }

  surCreerCompte(event: Event): void {
    event.preventDefault();
    this.messageErreur.set(
      'Les comptes sont gérés par les administrateurs scolaires. Veuillez contacter votre administration.',
    );
  }

  private traiterErreurConnexion(err: unknown): void {
    this.form.controls.motDePasse.reset();

    let message =
      'Connexion impossible. Vérifiez vos identifiants ou contactez votre administrateur.';

    if (err instanceof HttpErrorResponse) {
      if (err.status === 429) {
        message = 'Trop de tentatives. Réessayez dans quelques minutes.';
      } else if (err.status === 0) {
        message = 'Le serveur est injoignable. Réessayez plus tard.';
      }
    }

    this.messageErreur.set(message);

    setTimeout(() => {
      const alertEl = this.errorAlert()?.nativeElement;
      if (alertEl) {
        alertEl.focus();
      } else {
        this.repositionnerFocusSurPremierChampInvalide();
      }
    });
  }

  private repositionnerFocusSurPremierChampInvalide(): void {
    if (this.form.controls.email.invalid) {
      this.emailInput()?.nativeElement.focus();
    } else if (this.form.controls.motDePasse.invalid) {
      this.passwordInput()?.nativeElement.focus();
    }
  }

  private redirigerApresConnexion(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const cible = urlInterne(returnUrl, '/tableau-de-bord');
    this.router.navigateByUrl(cible);
  }
}

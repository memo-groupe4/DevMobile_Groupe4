import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { forkJoin } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { SessionService } from '@core/services/session.service';
import { EcoleOption, PermissionCatalogue } from '@core/models/referentiels';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { messageApi } from '@shared/utils/error-message.util';
import { AffectationsApiService } from '../services/affectations-api.service';
import {
  AffectationLigne,
  Attribution,
  EspaceAccessible,
  PersonneResume,
  StatutAffectation,
} from '../models/affectation';
import {
  AttributionFormModalComponent,
  AttributionFormModalData,
} from '../components/attribution-form-modal/attribution-form-modal.component';

interface GroupeEspace {
  espace: string;
  permissions: AffectationLigne[];
}

/**
 * Affectations d'une personne : les rôles qui lui sont attribués, les droits réels qui en
 * découlent (espace × permission) et les espaces qu'elle peut interroger, directs ou hérités.
 */
@Component({
  selector: 'app-affectations-page',
  imports: [FormsModule, DateFormatPipe],
  templateUrl: './affectations-page.component.html',
  styleUrl: './affectations-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AffectationsPageComponent implements OnInit {
  private readonly api = inject(AffectationsApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(Dialog);
  private readonly confirmation = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly recherche = signal('');
  protected readonly personnes = signal<PersonneResume[]>([]);
  protected readonly personne = signal<PersonneResume | null>(null);
  protected readonly attributions = signal<Attribution[]>([]);
  protected readonly espaces = signal<EspaceAccessible[]>([]);
  protected readonly chargement = signal(false);
  protected readonly inclureRevoquees = signal(false);
  protected readonly emailExact = signal('');
  protected readonly erreurEmail = signal<string | null>(null);
  private readonly toutesEcoles = signal<EcoleOption[]>([]);
  private readonly permissions = signal<PermissionCatalogue[]>([]);

  private readonly ecolesGerees = computed(() =>
    this.toutesEcoles().filter((e) => e.statut === 'active' && this.session.peutDansEcole('gerer_utilisateurs', e.id)),
  );

  private minuterie: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    forkJoin({ ecoles: this.referentiels.ecoles(), permissions: this.referentiels.permissions() }).subscribe({
      next: ({ ecoles, permissions }) => {
        this.toutesEcoles.set(ecoles);
        this.permissions.set(permissions);
      },
    });
    this.chercherPersonnes();

    const idDemande = this.route.snapshot.queryParamMap.get('utilisateur');
    if (idDemande) {
      this.api.personne(idDemande).subscribe({ next: (p) => this.choisir(p) });
    }
  }

  protected surRecherche(valeur: string): void {
    this.recherche.set(valeur);
    if (this.minuterie) clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.chercherPersonnes(), 300);
  }

  protected rechercherEmail(): void {
    this.erreurEmail.set(null);
    this.api.rechercherParEmail(this.emailExact()).subscribe({
      next: (p) => {
        this.emailExact.set('');
        this.choisir(p);
      },
      error: (err) => this.erreurEmail.set(messageApi(err)),
    });
  }

  protected choisir(personne: PersonneResume): void {
    this.personne.set(personne);
    this.charger();
  }

  protected basculerRevoquees(): void {
    this.inclureRevoquees.update((v) => !v);
    this.charger();
  }

  protected ouvrirAttribution(): void {
    const personne = this.personne();
    if (!personne) return;
    const ref = this.dialog.open<Attribution | null, AttributionFormModalData>(AttributionFormModalComponent, {
      data: { personne, ecoles: this.ecolesGerees(), permissions: this.permissions() },
    });
    ref.closed.subscribe((attribution) => {
      if (attribution) {
        this.toast.success(`Rôle « ${attribution.role_nom} » attribué.`);
        this.charger();
      }
    });
  }

  protected async revoquer(a: Attribution): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Retirer ce rôle ?',
      message: `Toutes les affectations produites par « ${a.role_nom} » seront révoquées. Elles ne reviendront pas automatiquement.`,
      confirmLabel: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    this.api.revoquer(a.id).subscribe({
      next: () => {
        this.toast.success('Rôle retiré.');
        this.charger();
      },
    });
  }

  protected grouper(lignes: AffectationLigne[]): GroupeEspace[] {
    const groupes = new Map<string, AffectationLigne[]>();
    for (const ligne of lignes) {
      const cle = ligne.espace_nom ?? (ligne.espace_id ? 'Espace supprimé' : 'Toute la plateforme');
      groupes.set(cle, [...(groupes.get(cle) ?? []), ligne]);
    }
    return [...groupes.entries()].map(([espace, permissions]) => ({ espace, permissions }));
  }

  protected libellePermission(code: string): string {
    return this.permissions().find((p) => p.code === code)?.libelle ?? code;
  }

  protected libelleStatut(statut: StatutAffectation): string {
    return { active: 'Active', suspendue: 'Suspendue', revoquee: 'Révoquée', invalidee: 'Invalidée' }[statut];
  }

  protected classeStatut(statut: StatutAffectation): string {
    return {
      active: 'ui-badge-success',
      suspendue: 'ui-badge-warning',
      revoquee: 'ui-badge-neutral',
      invalidee: 'ui-badge-danger',
    }[statut];
  }

  private chercherPersonnes(): void {
    this.api.rechercherPersonnes(this.recherche()).subscribe({
      next: (res) => this.personnes.set(res.data),
    });
  }

  private charger(): void {
    const personne = this.personne();
    if (!personne) return;
    this.chargement.set(true);
    this.api.attributions(personne.id, this.inclureRevoquees()).subscribe({
      next: (attributions) => {
        this.attributions.set(attributions);
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
    // Les espaces accessibles ne sont visibles que pour une personne rattachée à une école gérée
    if (personne.ecole) {
      this.api.espacesAccessibles(personne.id).subscribe({
        next: (espaces) => this.espaces.set(espaces),
        error: () => this.espaces.set([]),
      });
    } else {
      this.espaces.set([]);
    }
  }
}

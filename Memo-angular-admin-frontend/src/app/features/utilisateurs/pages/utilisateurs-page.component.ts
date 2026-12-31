import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { forkJoin } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { SessionService } from '@core/services/session.service';
import { EcoleOption, PermissionCatalogue } from '@core/models/referentiels';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { UtilisateursApiService } from '../services/utilisateurs-api.service';
import {
  StatutUtilisateur,
  Utilisateur,
  UtilisateursStatistiques,
  classeStatutUtilisateur,
  libelleStatutUtilisateur,
} from '../models/utilisateur';
import {
  UtilisateurFormModalComponent,
  UtilisateurFormModalData,
} from '../components/utilisateur-form-modal/utilisateur-form-modal.component';
import { UtilisateurEditModalComponent } from '../components/utilisateur-edit-modal/utilisateur-edit-modal.component';
import {
  ActionDetailUtilisateur,
  UtilisateurDetailModalComponent,
} from '../components/utilisateur-detail-modal/utilisateur-detail-modal.component';

/**
 * Gestion des comptes : liste filtrée et paginée, création avec rôle, modification,
 * suspension, réactivation et suppression logique.
 */
@Component({
  selector: 'app-utilisateurs-page',
  imports: [FormsModule, PaginationComponent, DateFormatPipe],
  templateUrl: './utilisateurs-page.component.html',
  styleUrl: './utilisateurs-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtilisateursPageComponent implements OnInit {
  private readonly api = inject(UtilisateursApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly session = inject(SessionService);
  private readonly dialog = inject(Dialog);
  private readonly confirmation = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly limite = 10;
  protected readonly utilisateurs = signal<Utilisateur[]>([]);
  protected readonly stats = signal<UtilisateursStatistiques | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly recherche = signal('');
  protected readonly filtreEcole = signal('');
  protected readonly filtreStatut = signal<StatutUtilisateur | ''>('');
  private readonly toutesEcoles = signal<EcoleOption[]>([]);
  private readonly permissions = signal<PermissionCatalogue[]>([]);

  /** Écoles où l'utilisateur connecté gère les comptes. */
  protected readonly ecoles = computed(() =>
    this.toutesEcoles().filter((e) => this.session.peutDansEcole('gerer_utilisateurs', e.id)),
  );
  protected readonly moi = computed(() => this.session.utilisateur()?.id ?? null);

  private minuterieRecherche: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    forkJoin({ ecoles: this.referentiels.ecoles(), permissions: this.referentiels.permissions() }).subscribe({
      next: ({ ecoles, permissions }) => {
        this.toutesEcoles.set(ecoles);
        this.permissions.set(permissions);
      },
    });
    this.rafraichir();
  }

  protected rafraichir(): void {
    this.charger();
    this.api.statistiques().subscribe({ next: (s) => this.stats.set(s) });
  }

  protected charger(): void {
    this.chargement.set(true);
    this.api
      .lister({
        page: this.page(),
        limit: this.limite,
        recherche: this.recherche(),
        ecole_id: this.filtreEcole() || undefined,
        statut: this.filtreStatut(),
      })
      .subscribe({
        next: (res) => {
          this.utilisateurs.set(res.data);
          this.total.set(res.total);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  protected surRecherche(valeur: string): void {
    this.recherche.set(valeur);
    if (this.minuterieRecherche) clearTimeout(this.minuterieRecherche);
    this.minuterieRecherche = setTimeout(() => {
      this.page.set(1);
      this.charger();
    }, 350);
  }

  protected filtrerEcole(ecoleId: string): void {
    this.filtreEcole.set(ecoleId);
    this.page.set(1);
    this.charger();
  }

  protected filtrerStatut(statut: StatutUtilisateur | ''): void {
    this.filtreStatut.set(statut);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected libelleStatut(statut: StatutUtilisateur): string {
    return libelleStatutUtilisateur(statut);
  }

  protected classeStatut(statut: StatutUtilisateur): string {
    return classeStatutUtilisateur(statut);
  }

  protected ouvrirCreation(): void {
    const ref = this.dialog.open<Utilisateur | null, UtilisateurFormModalData>(UtilisateurFormModalComponent, {
      data: {
        ecoles: this.ecoles(),
        ecoleParDefaut: this.filtreEcole() || null,
        estAdminPlateforme: this.session.estAdminPlateforme(),
        permissions: this.permissions(),
      },
    });
    ref.closed.subscribe((cree) => {
      if (cree) {
        this.toast.success(`Compte ${cree.email} créé.`);
        this.rafraichir();
      }
    });
  }

  protected ouvrirEdition(utilisateur: Utilisateur): void {
    const ref = this.dialog.open<Utilisateur | null, Utilisateur>(UtilisateurEditModalComponent, { data: utilisateur });
    ref.closed.subscribe((modifie) => {
      if (modifie) {
        this.toast.success('Compte modifié.');
        this.charger();
      }
    });
  }

  protected ouvrirDetail(utilisateur: Utilisateur): void {
    const ref = this.dialog.open<ActionDetailUtilisateur | null, Utilisateur>(UtilisateurDetailModalComponent, {
      data: utilisateur,
    });
    ref.closed.subscribe((action) => {
      if (action === 'modifier') this.ouvrirEdition(utilisateur);
      if (action === 'affectations') {
        void this.router.navigate(['/affectations'], { queryParams: { utilisateur: utilisateur.id } });
      }
    });
  }

  protected async suspendre(u: Utilisateur): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Suspendre le compte ?',
      message: `${u.email} sera déconnecté et ne pourra plus interroger aucun document. Ses rôles sont conservés et seront rétablis à la réactivation.`,
      confirmLabel: 'Suspendre',
      danger: true,
    });
    if (!ok) return;
    this.api.changerStatut(u.id, 'suspendu').subscribe({
      next: () => {
        this.toast.success('Compte suspendu.');
        this.rafraichir();
      },
    });
  }

  protected async reactiver(u: Utilisateur): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Réactiver le compte ?',
      message: `${u.email} retrouvera les rôles qu’il avait au moment de la suspension.`,
      confirmLabel: 'Réactiver',
    });
    if (!ok) return;
    this.api.changerStatut(u.id, 'actif').subscribe({
      next: () => {
        this.toast.success('Compte réactivé.');
        this.rafraichir();
      },
    });
  }

  protected async supprimer(u: Utilisateur): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Supprimer le compte ?',
      message: `${u.email} ne pourra plus se connecter et tous ses droits seront révoqués. L’historique est conservé.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.api.supprimer(u.id).subscribe({
      next: () => {
        this.toast.success('Compte supprimé.');
        this.rafraichir();
      },
    });
  }
}

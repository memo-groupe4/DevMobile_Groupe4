import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dialog } from '@angular/cdk/dialog';
import { forkJoin } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { SessionService } from '@core/services/session.service';
import { EcoleOption, libelleEntree } from '@core/models/referentiels';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { RolesApiService } from '../services/roles-api.service';
import { EntreeRole, PermissionCatalogue, Role, StatutRole } from '../models/role';
import {
  RoleFormModalComponent,
  RoleFormModalData,
} from '../components/role-form-modal/role-form-modal.component';

/**
 * Gestion des rôles (gabarits) : liste filtrée, création, modification, archivage, suppression.
 * Les rôles système sont affichés en lecture seule.
 */
@Component({
  selector: 'app-roles-page',
  imports: [FormsModule, PaginationComponent],
  templateUrl: './roles-page.component.html',
  styleUrl: './roles-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesPageComponent implements OnInit {
  private readonly rolesApi = inject(RolesApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly session = inject(SessionService);
  private readonly dialog = inject(Dialog);
  private readonly confirmation = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly limite = 10;
  protected readonly roles = signal<Role[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly recherche = signal('');
  protected readonly filtreEcole = signal('');
  protected readonly filtreStatut = signal<StatutRole | ''>('');
  protected readonly ecoles = signal<EcoleOption[]>([]);
  private readonly permissions = signal<PermissionCatalogue[]>([]);

  /** Écoles où l'utilisateur peut créer ou modifier des rôles. */
  protected readonly ecolesGerees = computed(() =>
    this.ecoles().filter((e) => this.session.peutDansEcole('gerer_roles', e.id)),
  );

  private minuterieRecherche: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    forkJoin({ ecoles: this.referentiels.ecoles(), permissions: this.referentiels.permissions() }).subscribe({
      next: ({ ecoles, permissions }) => {
        this.ecoles.set(ecoles);
        this.permissions.set(permissions);
      },
    });
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.rolesApi
      .lister({
        page: this.page(),
        limit: this.limite,
        recherche: this.recherche(),
        ecole_id: this.filtreEcole() || undefined,
        statut: this.filtreStatut(),
      })
      .subscribe({
        next: (res) => {
          this.roles.set(res.data);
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

  protected filtrerStatut(statut: StatutRole | ''): void {
    this.filtreStatut.set(statut);
    this.page.set(1);
    this.charger();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.charger();
  }

  protected peutModifier(role: Role): boolean {
    return role.modifiable && this.session.peutDansEcole('gerer_roles', role.ecole_id);
  }

  protected nomEcole(ecoleId: string | null): string {
    if (!ecoleId) return 'Toutes les écoles';
    return this.ecoles().find((e) => e.id === ecoleId)?.nom ?? 'École';
  }

  protected libelle(entree: EntreeRole): string {
    return libelleEntree(entree);
  }

  protected libellePermission(code: string): string {
    return this.permissions().find((p) => p.code === code)?.libelle ?? code;
  }

  protected ouvrirCreation(): void {
    this.ouvrirFormulaire(null);
  }

  protected ouvrirModification(role: Role): void {
    this.ouvrirFormulaire(role);
  }

  protected async changerStatut(role: Role, statut: StatutRole): Promise<void> {
    const archiver = statut === 'archive';
    const ok = await this.confirmation.ask({
      title: archiver ? 'Archiver le rôle ?' : 'Restaurer le rôle ?',
      message: archiver
        ? `« ${role.nom} » ne sera plus proposé pour de nouvelles attributions. Les personnes qui l’ont déjà gardent leurs droits.`
        : `« ${role.nom} » pourra de nouveau être attribué.`,
      confirmLabel: archiver ? 'Archiver' : 'Restaurer',
    });
    if (!ok) return;
    this.rolesApi.changerStatut(role.id, statut).subscribe({
      next: () => {
        this.toast.success(archiver ? 'Rôle archivé.' : 'Rôle restauré.');
        this.charger();
      },
    });
  }

  protected async supprimer(role: Role): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Supprimer le rôle ?',
      message: `« ${role.nom} » sera définitivement supprimé. Ce n’est possible que s’il n’est plus attribué à personne.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.rolesApi.supprimer(role.id).subscribe({
      next: () => {
        this.toast.success('Rôle supprimé.');
        this.charger();
      },
    });
  }

  private ouvrirFormulaire(role: Role | null): void {
    const ref = this.dialog.open<Role | null, RoleFormModalData>(RoleFormModalComponent, {
      data: {
        role,
        ecoles: role ? this.ecoles() : this.ecolesGerees(),
        ecoleParDefaut: this.filtreEcole() || null,
        permissions: this.permissions(),
      },
    });
    ref.closed.subscribe((resultat) => {
      if (resultat) {
        this.toast.success(role ? `Rôle « ${resultat.nom} » modifié.` : `Rôle « ${resultat.nom} » créé.`);
        this.charger();
      }
    });
  }
}

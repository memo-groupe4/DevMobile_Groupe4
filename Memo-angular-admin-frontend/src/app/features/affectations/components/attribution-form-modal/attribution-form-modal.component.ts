import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { forkJoin } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { EcoleOption, EspaceOption, PermissionCatalogue, Role } from '@core/models/referentiels';
import { Permission } from '@core/models/permission';
import { AffectationsApiService } from '../../services/affectations-api.service';
import { Attribution, PersonneResume } from '../../models/affectation';

export interface AttributionFormModalData {
  personne: PersonneResume;
  /** Écoles où l'utilisateur connecté gère les utilisateurs. */
  ecoles: EcoleOption[];
  permissions: PermissionCatalogue[];
}

/**
 * Attribuer un rôle à une personne : l'école où il s'applique, le rôle, l'espace variable
 * éventuel et les permissions retirées pour cette personne seulement.
 */
@Component({
  selector: 'app-attribution-form-modal',
  imports: [FormsModule],
  host: { class: 'ui-modal' },
  templateUrl: './attribution-form-modal.component.html',
  styleUrl: './attribution-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttributionFormModalComponent implements OnInit {
  protected readonly data = inject<AttributionFormModalData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<Attribution | null>>(DialogRef);
  private readonly api = inject(AffectationsApiService);
  private readonly referentiels = inject(ReferentielsApiService);

  private readonly ecoleRattachement = this.data.personne.ecole?.id ?? null;

  protected readonly ecoleId = signal(
    this.ecoleRattachement && this.data.ecoles.some((e) => e.id === this.ecoleRattachement)
      ? this.ecoleRattachement
      : this.data.ecoles.length === 1
        ? this.data.ecoles[0].id
        : '',
  );
  protected readonly roleId = signal('');
  protected readonly espaceId = signal('');
  protected readonly exclues = signal<Permission[]>([]);
  protected readonly roles = signal<Role[]>([]);
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly chargement = signal(false);
  protected readonly enregistrement = signal(false);

  /**
   * Le rôle Administrateur école ne s'applique qu'à l'école de rattachement de la personne :
   * il n'est proposé que si l'école choisie est la sienne.
   */
  protected readonly rolesProposes = computed(() =>
    this.roles().filter((r) => r.code_systeme !== 'admin_ecole' || this.ecoleId() === this.ecoleRattachement),
  );
  protected readonly roleChoisi = computed(() => this.roles().find((r) => r.id === this.roleId()) ?? null);
  protected readonly espacesActifs = computed(() => this.espaces().filter((e) => e.statut === 'actif'));
  protected readonly permissionsDuRole = computed<Permission[]>(() => {
    const role = this.roleChoisi();
    return role ? [...new Set(role.entrees.flatMap((e) => e.permissions))] : [];
  });

  protected readonly erreur = computed<string | null>(() => {
    if (!this.ecoleId()) return 'Choisissez une école.';
    const role = this.roleChoisi();
    if (!role) return 'Choisissez un rôle.';
    if (role.a_espace_variable && !this.espaceId()) return 'Choisissez l’espace.';
    if (this.permissionsDuRole().every((p) => this.exclues().includes(p))) return 'Conservez au moins une permission.';
    return null;
  });

  private readonly libelles = new Map(this.data.permissions.map((p) => [p.code, p.libelle]));

  ngOnInit(): void {
    if (this.ecoleId()) this.charger(this.ecoleId());
  }

  protected changerEcole(ecoleId: string): void {
    this.ecoleId.set(ecoleId);
    this.roleId.set('');
    this.espaceId.set('');
    this.exclues.set([]);
    this.charger(ecoleId);
  }

  protected changerRole(roleId: string): void {
    this.roleId.set(roleId);
    this.espaceId.set('');
    this.exclues.set([]);
  }

  protected basculer(code: Permission): void {
    this.exclues.update((l) => (l.includes(code) ? l.filter((c) => c !== code) : [...l, code]));
  }

  protected libelle(code: string): string {
    return this.libelles.get(code as Permission) ?? code;
  }

  protected enregistrer(): void {
    if (this.erreur() || this.enregistrement()) return;
    this.enregistrement.set(true);
    const role = this.roleChoisi();
    this.api
      .attribuer({
        utilisateur_id: this.data.personne.id,
        role_id: this.roleId(),
        espace_variable_id: role?.a_espace_variable ? this.espaceId() : null,
        permissions_exclues: this.exclues(),
      })
      .subscribe({
        next: (attribution) => this.dialogRef.close(attribution),
        error: () => this.enregistrement.set(false),
      });
  }

  protected fermer(): void {
    this.dialogRef.close(null);
  }

  private charger(ecoleId: string): void {
    this.chargement.set(true);
    forkJoin({
      roles: this.referentiels.rolesAssignables(ecoleId),
      espaces: this.referentiels.espacesDeEcole(ecoleId),
    }).subscribe({
      next: ({ roles, espaces }) => {
        this.roles.set(roles);
        this.espaces.set(espaces);
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }
}

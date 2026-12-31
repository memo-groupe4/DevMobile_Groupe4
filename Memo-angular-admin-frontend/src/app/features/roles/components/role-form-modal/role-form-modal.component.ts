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
import { Observable } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { EcoleOption, EspaceOption } from '@core/models/referentiels';
import { Permission } from '@core/models/permission';
import { RolesApiService } from '../../services/roles-api.service';
import { EntreeRoleForm, PermissionCatalogue, Role } from '../../models/role';

export interface RoleFormModalData {
  role?: Role | null;
  /** Écoles où l'utilisateur peut gérer les rôles. */
  ecoles: EcoleOption[];
  ecoleParDefaut?: string | null;
  permissions: PermissionCatalogue[];
}

interface EntreeEdition {
  cle: number;
  mode_espace: 'fixe' | 'variable';
  espace_id: string;
  permissions: Permission[];
}

let compteurEntrees = 0;

/**
 * Création et modification d'un rôle : nom, école, et ses entrées (un espace fixe ou variable,
 * avec des permissions). La fenêtre enregistre elle-même et ne se ferme qu'en cas de succès.
 */
@Component({
  selector: 'app-role-form-modal',
  imports: [FormsModule],
  host: { class: 'ui-modal ui-modal-large' },
  templateUrl: './role-form-modal.component.html',
  styleUrl: './role-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleFormModalComponent implements OnInit {
  protected readonly data = inject<RoleFormModalData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<Role | null>>(DialogRef);
  private readonly rolesApi = inject(RolesApiService);
  private readonly referentiels = inject(ReferentielsApiService);

  protected readonly estModification = !!this.data.role;
  /** Les permissions de portée plateforme sont réservées à l'Administrateur plateforme. */
  protected readonly permissionsProposees = this.data.permissions.filter((p) => p.portee !== 'plateforme');

  protected readonly nom = signal(this.data.role?.nom ?? '');
  protected readonly description = signal(this.data.role?.description ?? '');
  protected readonly ecoleId = signal(
    this.data.role?.ecole_id ?? this.data.ecoleParDefaut ?? (this.data.ecoles.length === 1 ? this.data.ecoles[0].id : ''),
  );
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly chargementEspaces = signal(false);
  protected readonly enregistrement = signal(false);
  protected readonly entrees = signal<EntreeEdition[]>(this.entreesInitiales());

  protected readonly erreurValidation = computed<string | null>(() => {
    if (!this.nom().trim()) return 'Le nom du rôle est obligatoire.';
    if (!this.ecoleId()) return 'Choisissez l’école du rôle.';
    const entrees = this.entrees();
    if (entrees.length === 0) return 'Ajoutez au moins une entrée.';
    if (entrees.filter((e) => e.mode_espace === 'variable').length > 1) {
      return 'Un rôle ne peut contenir qu’une seule entrée à espace variable.';
    }
    if (entrees.some((e) => e.mode_espace === 'fixe' && !e.espace_id)) {
      return 'Choisissez l’espace de chaque entrée fixe.';
    }
    const fixes = entrees.filter((e) => e.mode_espace === 'fixe').map((e) => e.espace_id);
    if (new Set(fixes).size !== fixes.length) return 'Un même espace ne peut apparaître que dans une entrée.';
    if (entrees.some((e) => e.permissions.length === 0)) return 'Chaque entrée doit avoir au moins une permission.';
    return null;
  });

  ngOnInit(): void {
    if (this.ecoleId()) {
      this.chargerEspaces(this.ecoleId());
    }
  }

  protected changerEcole(ecoleId: string): void {
    this.ecoleId.set(ecoleId);
    // Les espaces fixes appartiennent à l'ancienne école : on les vide
    this.entrees.update((liste) => liste.map((e) => ({ ...e, espace_id: '' })));
    this.chargerEspaces(ecoleId);
  }

  protected ajouterEntree(): void {
    this.entrees.update((liste) => [...liste, this.nouvelleEntree()]);
  }

  protected retirerEntree(cle: number): void {
    this.entrees.update((liste) => liste.filter((e) => e.cle !== cle));
  }

  protected modifierEntree(cle: number, changements: Partial<EntreeEdition>): void {
    this.entrees.update((liste) => liste.map((e) => (e.cle === cle ? { ...e, ...changements } : e)));
  }

  protected basculerPermission(cle: number, code: Permission): void {
    this.entrees.update((liste) =>
      liste.map((e) => {
        if (e.cle !== cle) return e;
        const permissions = e.permissions.includes(code)
          ? e.permissions.filter((p) => p !== code)
          : [...e.permissions, code];
        return { ...e, permissions };
      }),
    );
  }

  protected enregistrer(): void {
    if (this.erreurValidation() || this.enregistrement()) return;
    this.enregistrement.set(true);

    const entrees: EntreeRoleForm[] = this.entrees().map((e) => ({
      mode_espace: e.mode_espace,
      espace_id: e.mode_espace === 'fixe' ? e.espace_id : null,
      permissions: e.permissions,
    }));
    const commun = { nom: this.nom().trim(), description: this.description().trim() || null, entrees };

    const requete: Observable<Role> = this.data.role
      ? this.rolesApi.modifier(this.data.role.id, commun)
      : this.rolesApi.creer({ ...commun, ecole_id: this.ecoleId() });

    requete.subscribe({
      next: (role) => this.dialogRef.close(role),
      // Le message d'erreur est affiché par l'intercepteur ; la fenêtre reste ouverte
      error: () => this.enregistrement.set(false),
    });
  }

  protected fermer(): void {
    this.dialogRef.close(null);
  }

  private chargerEspaces(ecoleId: string): void {
    this.chargementEspaces.set(true);
    this.referentiels.espacesDeEcole(ecoleId).subscribe({
      next: (espaces) => {
        this.espaces.set(espaces);
        this.chargementEspaces.set(false);
      },
      error: () => this.chargementEspaces.set(false),
    });
  }

  private entreesInitiales(): EntreeEdition[] {
    const role = this.data.role;
    if (!role) return [this.nouvelleEntree()];
    return role.entrees
      .filter((e) => e.mode_espace === 'fixe' || e.mode_espace === 'variable')
      .map((e) => ({
        cle: ++compteurEntrees,
        mode_espace: e.mode_espace as 'fixe' | 'variable',
        espace_id: e.espace_id ?? '',
        permissions: [...e.permissions],
      }));
  }

  private nouvelleEntree(): EntreeEdition {
    return { cle: ++compteurEntrees, mode_espace: 'fixe', espace_id: '', permissions: ['interroger'] };
  }
}

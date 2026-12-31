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
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { codeErreurApi, messageApi } from '@shared/utils/error-message.util';
import { UtilisateursApiService } from '../../services/utilisateurs-api.service';
import { CreationUtilisateurForm, Utilisateur } from '../../models/utilisateur';

export interface UtilisateurFormModalData {
  /** Écoles où l'utilisateur connecté peut gérer les comptes. */
  ecoles: EcoleOption[];
  ecoleParDefaut?: string | null;
  estAdminPlateforme: boolean;
  permissions: PermissionCatalogue[];
}

const CODE_HORS_DOMAINE = 'CONFIRMATION_HORS_DOMAINE_REQUISE';

/**
 * Création d'un compte avec son rôle (README Écoles, 6.1) : email, école de rattachement, rôle,
 * espace variable éventuel et permissions retirées. Si l'adresse n'est pas dans le domaine
 * Google de l'école, le serveur refuse et l'administrateur doit confirmer explicitement.
 */
@Component({
  selector: 'app-utilisateur-form-modal',
  imports: [FormsModule],
  host: { class: 'ui-modal' },
  templateUrl: './utilisateur-form-modal.component.html',
  styleUrl: './utilisateur-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtilisateurFormModalComponent implements OnInit {
  protected readonly data = inject<UtilisateurFormModalData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<Utilisateur | null>>(DialogRef);
  private readonly api = inject(UtilisateursApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly confirmation = inject(ConfirmDialogService);

  protected readonly ecolesActives = this.data.ecoles.filter((e) => e.statut === 'active');

  protected readonly email = signal('');
  protected readonly nom = signal('');
  protected readonly prenom = signal('');
  protected readonly ecoleId = signal(
    this.data.ecoleParDefaut && this.ecolesActives.some((e) => e.id === this.data.ecoleParDefaut)
      ? this.data.ecoleParDefaut
      : this.ecolesActives.length === 1
        ? this.ecolesActives[0].id
        : '',
  );
  protected readonly roleId = signal('');
  protected readonly espaceVariableId = signal('');
  protected readonly exclues = signal<Permission[]>([]);
  protected readonly motDePasse = signal('');

  protected readonly roles = signal<Role[]>([]);
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly chargementReferentiels = signal(false);
  protected readonly enregistrement = signal(false);
  protected readonly erreurServeur = signal<string | null>(null);

  protected readonly roleChoisi = computed(() => this.roles().find((r) => r.id === this.roleId()) ?? null);
  protected readonly espacesActifs = computed(() => this.espaces().filter((e) => e.statut === 'actif'));
  protected readonly permissionsDuRole = computed<Permission[]>(() => {
    const role = this.roleChoisi();
    return role ? [...new Set(role.entrees.flatMap((e) => e.permissions))] : [];
  });
  protected readonly motDePassePossible = computed(() => {
    const code = this.roleChoisi()?.code_systeme;
    return this.data.estAdminPlateforme && (code === 'admin_plateforme' || code === 'admin_ecole');
  });

  /** Avertissement affiché dès la saisie ; la décision reste celle du serveur. */
  protected readonly avertissementDomaine = computed<string | null>(() => {
    const email = this.email().trim().toLowerCase();
    const ecole = this.data.ecoles.find((e) => e.id === this.ecoleId());
    if (!email.includes('@') || !ecole || this.motDePasse()) return null;
    const domaine = email.split('@')[1];
    if (!ecole.domaine_google) {
      return 'Cette école n’a pas de domaine Google : la création demandera une confirmation.';
    }
    if (domaine && domaine !== ecole.domaine_google.toLowerCase()) {
      return `Cette adresse n’est pas dans le domaine ${ecole.domaine_google} : une confirmation sera demandée.`;
    }
    return null;
  });

  protected readonly erreurValidation = computed<string | null>(() => {
    const email = this.email().trim();
    if (!email || !/^[^\s@]+@[^\s@]+$/.test(email)) return 'Saisissez une adresse email valide.';
    if (!this.nom().trim()) return 'Le nom est obligatoire.';
    if (!this.ecoleId()) return 'Choisissez l’école de rattachement.';
    const role = this.roleChoisi();
    if (!role) return 'Choisissez un rôle.';
    if (role.a_espace_variable && !this.espaceVariableId()) return 'Choisissez l’espace de la personne.';
    if (this.permissionsDuRole().every((p) => this.exclues().includes(p))) {
      return 'Conservez au moins une permission.';
    }
    const mdp = this.motDePasse();
    if (mdp && mdp.length < 12) return 'Le mot de passe doit contenir au moins 12 caractères.';
    return null;
  });

  private readonly permissionsParCode = new Map(this.data.permissions.map((p) => [p.code, p.libelle]));

  ngOnInit(): void {
    if (this.ecoleId()) this.chargerReferentiels(this.ecoleId());
  }

  protected changerEcole(ecoleId: string): void {
    this.ecoleId.set(ecoleId);
    this.roleId.set('');
    this.espaceVariableId.set('');
    this.exclues.set([]);
    this.chargerReferentiels(ecoleId);
  }

  protected changerRole(roleId: string): void {
    this.roleId.set(roleId);
    this.espaceVariableId.set('');
    this.exclues.set([]);
    this.motDePasse.set('');
  }

  protected basculerExclusion(code: Permission): void {
    this.exclues.update((liste) => (liste.includes(code) ? liste.filter((c) => c !== code) : [...liste, code]));
  }

  protected libellePermission(code: string): string {
    return this.permissionsParCode.get(code as Permission) ?? code;
  }

  protected enregistrer(confirmerHorsDomaine = false): void {
    if (this.erreurValidation() || this.enregistrement()) return;
    this.enregistrement.set(true);
    this.erreurServeur.set(null);

    const role = this.roleChoisi();
    const donnees: CreationUtilisateurForm = {
      email: this.email().trim().toLowerCase(),
      nom: this.nom().trim(),
      prenom: this.prenom().trim() || null,
      ecole_id: this.ecoleId(),
      role_id: this.roleId(),
      espace_variable_id: role?.a_espace_variable ? this.espaceVariableId() : null,
      permissions_exclues: this.exclues(),
      confirmer_hors_domaine: confirmerHorsDomaine || undefined,
      mot_de_passe: this.motDePasse() || undefined,
    };

    this.api.creer(donnees).subscribe({
      next: (utilisateur) => this.dialogRef.close(utilisateur),
      error: async (err: unknown) => {
        this.enregistrement.set(false);
        if (codeErreurApi(err) === CODE_HORS_DOMAINE && !confirmerHorsDomaine) {
          const confirme = await this.confirmation.ask({
            title: 'Adresse hors du domaine de l’école',
            message: `${messageApi(err)} Ce compte pourra se connecter avec Google sans contrôle du domaine. Confirmer la création ?`,
            confirmLabel: 'Confirmer la création',
            cancelLabel: 'Revenir au formulaire',
          });
          if (confirme) this.enregistrer(true);
          return;
        }
        this.erreurServeur.set(messageApi(err));
      },
    });
  }

  protected fermer(): void {
    this.dialogRef.close(null);
  }

  private chargerReferentiels(ecoleId: string): void {
    this.chargementReferentiels.set(true);
    forkJoin({
      roles: this.referentiels.rolesAssignables(ecoleId),
      espaces: this.referentiels.espacesDeEcole(ecoleId),
    }).subscribe({
      next: ({ roles, espaces }) => {
        this.roles.set(roles);
        this.espaces.set(espaces);
        this.chargementReferentiels.set(false);
      },
      error: () => this.chargementReferentiels.set(false),
    });
  }
}

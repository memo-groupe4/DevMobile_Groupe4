import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { UtilisateursApiService } from '../../services/utilisateurs-api.service';
import {
  EspaceAccessible,
  Utilisateur,
  classeStatutUtilisateur,
  libelleStatutUtilisateur,
} from '../../models/utilisateur';

export type ActionDetailUtilisateur = 'modifier' | 'affectations';

/**
 * Fiche d'un compte : informations, rôles attribués et espaces qu'il peut interroger
 * (accès direct ou hérité des espaces parents).
 */
@Component({
  selector: 'app-utilisateur-detail-modal',
  imports: [DateFormatPipe],
  host: { class: 'ui-modal ui-modal-large' },
  templateUrl: './utilisateur-detail-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtilisateurDetailModalComponent implements OnInit {
  protected readonly data = inject<Utilisateur>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ActionDetailUtilisateur | null>>(DialogRef);
  private readonly api = inject(UtilisateursApiService);

  protected readonly espaces = signal<EspaceAccessible[]>([]);
  protected readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.espacesAccessibles(this.data.id).subscribe({
      next: (espaces) => {
        this.espaces.set(espaces);
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }

  protected libelleStatut(): string {
    return libelleStatutUtilisateur(this.data.statut);
  }

  protected classeStatut(): string {
    return classeStatutUtilisateur(this.data.statut);
  }

  protected fermer(action: ActionDetailUtilisateur | null): void {
    this.dialogRef.close(action);
  }
}

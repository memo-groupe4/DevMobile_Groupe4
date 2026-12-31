import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { UtilisateursApiService } from '../../services/utilisateurs-api.service';
import { Utilisateur } from '../../models/utilisateur';

/**
 * Modification d'un compte : seuls le nom et le prénom changent. L'email est lié au compte
 * Google et l'école de rattachement ne change jamais.
 */
@Component({
  selector: 'app-utilisateur-edit-modal',
  imports: [FormsModule],
  host: { class: 'ui-modal' },
  templateUrl: './utilisateur-edit-modal.component.html',
  styleUrl: './utilisateur-edit-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtilisateurEditModalComponent {
  protected readonly data = inject<Utilisateur>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<Utilisateur | null>>(DialogRef);
  private readonly api = inject(UtilisateursApiService);

  protected readonly nom = signal(this.data.nom);
  protected readonly prenom = signal(this.data.prenom ?? '');
  protected readonly enregistrement = signal(false);
  protected readonly valide = computed(() => this.nom().trim().length > 0);

  protected enregistrer(): void {
    if (!this.valide() || this.enregistrement()) return;
    this.enregistrement.set(true);
    this.api.modifier(this.data.id, { nom: this.nom().trim(), prenom: this.prenom().trim() || null }).subscribe({
      next: (u) => this.dialogRef.close(u),
      error: () => this.enregistrement.set(false),
    });
  }

  protected fermer(): void {
    this.dialogRef.close(null);
  }
}

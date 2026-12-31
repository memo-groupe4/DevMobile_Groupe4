import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Ecole, StatutEcole } from '../../models/ecole';

export interface EcoleDetailModalData {
  ecole: Ecole;
}

export type EcoleDetailAction = 'modifier' | 'changer_statut' | null;

export interface EcoleDetailModalResult {
  action: EcoleDetailAction;
  nouveauStatut?: StatutEcole;
}

@Component({
  selector: 'app-ecole-detail-modal',
  imports: [CommonModule],
  templateUrl: './ecole-detail-modal.component.html',
  styleUrl: './ecole-detail-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EcoleDetailModalComponent {
  readonly data = inject<EcoleDetailModalData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<EcoleDetailModalResult | null>);

  get ecole(): Ecole {
    return this.data.ecole;
  }

  obtenirInitiales(nom: string): string {
    if (!nom) return 'EC';
    const words = nom.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  libelleStatut(statut: StatutEcole): string {
    switch (statut) {
      case 'active':
        return 'Active';
      case 'suspendue':
        return 'Suspendue';
      case 'desactivee':
        return 'Désactivée';
    }
  }

  fermer(): void {
    this.dialogRef.close(null);
  }

  modifier(): void {
    this.dialogRef.close({ action: 'modifier' });
  }

  changerStatut(statut: StatutEcole): void {
    this.dialogRef.close({ action: 'changer_statut', nouveauStatut: statut });
  }
}


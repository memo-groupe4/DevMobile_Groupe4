import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { CommonModule } from '@angular/common';
import { EspaceDocumentaire, DeplacerEspaceForm } from '../../models/espace-documentaire';
import { ParentPossible } from '../../utils/espaces-arbre.util';

export interface DeplacerModalData {
  espace: EspaceDocumentaire;
  parentsPossibles: ParentPossible[];
}

@Component({
  selector: 'app-espace-deplacer-modal',
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espace-deplacer-modal.component.html',
  styleUrl: './espace-deplacer-modal.component.scss',
})
export class EspaceDeplacerModalComponent {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(DialogRef<DeplacerEspaceForm | null>);
  readonly data: DeplacerModalData = inject(DIALOG_DATA);

  readonly form: FormGroup = this.fb.group({
    nouveau_parent_id: [this.data.espace.parent_id],
  });

  soumettre(): void {
    this.dialogRef.close(this.form.value);
  }
}


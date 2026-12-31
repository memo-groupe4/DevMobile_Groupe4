import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { CommonModule } from '@angular/common';
import {
  EspaceDocumentaire,
  TypeEspace,
  CreationEspaceForm,
} from '../../models/espace-documentaire';

export interface EspaceModalData {
  titre: string;
  espace?: EspaceDocumentaire | null;
  parentParDefautId?: string | null;
  ecoleId?: string | null;
  ecolesDisponibles: { id: string; nom: string }[];
  espacesParentsDisponibles: { id: string; nom: string }[];
  typesDisponibles: TypeEspace[];
}

@Component({
  selector: 'app-espace-form-modal',
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espace-form-modal.component.html',
  styleUrl: './espace-form-modal.component.scss',
})
export class EspaceFormModalComponent {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(DialogRef<CreationEspaceForm | null>);
  readonly data: EspaceModalData = inject(DIALOG_DATA);

  readonly form: FormGroup = this.fb.group({
    ecole_id: [
      this.data.espace?.ecole_id || this.data.ecoleId || (this.data.ecolesDisponibles[0]?.id || ''),
      [Validators.required],
    ],
    nom: [
      this.data.espace?.nom || '',
      [Validators.required, Validators.maxLength(255)],
    ],
    parent_id: [
      this.data.espace ? this.data.espace.parent_id : (this.data.parentParDefautId || null),
    ],
    type_id: [
      this.data.espace?.type_id || null,
    ],
    confidentialite: [
      this.data.espace?.confidentialite || 'interne',
    ],
    description: [
      this.data.espace?.description || '',
    ],
  });

  champInvalide(champ: string): boolean {
    const c = this.form.get(champ);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  soumettre(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.dialogRef.close(this.form.value);
  }
}


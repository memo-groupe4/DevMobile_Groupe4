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
import { Ecole, CreationEcoleForm, StatutEcole, ModeDepassement } from '../../models/ecole';

export interface EcoleModalData {
  titre: string;
  ecole?: Ecole | null;
  regionsDisponibles: string[];
}

@Component({
  selector: 'app-ecole-form-modal',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './ecole-form-modal.component.html',
  styleUrl: './ecole-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EcoleFormModalComponent {
  readonly data = inject<EcoleModalData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<CreationEcoleForm | null>);
  private readonly fb = inject(FormBuilder);

  protected enregistrementEnCours = false;

  protected form: FormGroup = this.fb.group({
    nom: [this.data.ecole?.nom ?? '', [Validators.required, Validators.maxLength(255)]],
    domaine_google: [this.data.ecole?.domaine_google ?? '', [Validators.maxLength(255)]],
    statut: [this.data.ecole?.statut ?? 'active'],
    region: [this.data.ecole?.region ?? '', [Validators.maxLength(100)]],
    ville: [this.data.ecole?.ville ?? '', [Validators.maxLength(100)]],
    description: [this.data.ecole?.description ?? ''],
    responsables: [
      Array.isArray(this.data.ecole?.responsables)
        ? this.data.ecole?.responsables?.join(', ')
        : (this.data.ecole?.responsables ?? ''),
    ],
    quota_questions_mois: [this.data.ecole?.quota_questions_mois ?? null, [Validators.min(0)]],
    seuil_alerte_pct: [this.data.ecole?.seuil_alerte_pct ?? 80, [Validators.min(1), Validators.max(100)]],
    mode_depassement: [this.data.ecole?.mode_depassement ?? 'alerte'],
  });

  fermer(): void {
    this.dialogRef.close(null);
  }

  soumettre(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.value;
    const respString = val.responsables ? String(val.responsables) : '';
    const respArray = respString
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);

    const payload: CreationEcoleForm = {
      nom: val.nom.trim(),
      domaine_google: val.domaine_google?.trim() || null,
      statut: val.statut as StatutEcole,
      region: val.region?.trim() || null,
      ville: val.ville?.trim() || null,
      description: val.description?.trim() || null,
      responsables: respArray.length > 0 ? respArray : null,
      quota_questions_mois: val.quota_questions_mois ? Number(val.quota_questions_mois) : null,
      seuil_alerte_pct: val.seuil_alerte_pct ? Number(val.seuil_alerte_pct) : 80,
      mode_depassement: val.mode_depassement as ModeDepassement,
    };

    this.dialogRef.close(payload);
  }
}


import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { messageApi } from '@shared/utils/error-message.util';
import {
  CreationEspaceForm,
  EspaceDocumentaire,
  ModificationEspaceForm,
} from '../../models/espace-documentaire';
import { ParentPossible } from '../../utils/espaces-arbre.util';
import { TypeEspaceChampComponent } from '../type-espace-champ/type-espace-champ.component';

export interface EspaceModalData {
  titre: string;
  /** Présent en modification : l'école et le parent ne sont alors pas modifiables. */
  espace?: EspaceDocumentaire;
  parentParDefautId?: string | null;
  ecoleId?: string | null;
  ecolesDisponibles: { id: string; nom: string }[];
  parentsPossibles: ParentPossible[];
  /** Appel à l'API : la fenêtre reste ouverte jusqu'à sa réponse, et conserve la saisie en cas d'erreur. */
  enregistrer: (valeurs: ValeursEspace) => Observable<EspaceDocumentaire>;
}

export type ValeursEspace = CreationEspaceForm | ModificationEspaceForm;

@Component({
  selector: 'app-espace-form-modal',
  imports: [ReactiveFormsModule, TypeEspaceChampComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espace-form-modal.component.html',
  styleUrl: './espace-form-modal.component.scss',
})
export class EspaceFormModalComponent {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject<DialogRef<EspaceDocumentaire>>(DialogRef);
  readonly data: EspaceModalData = inject(DIALOG_DATA);

  readonly form = this.fb.nonNullable.group({
    ecole_id: [
      this.data.espace?.ecole_id || this.data.ecoleId || this.data.ecolesDisponibles[0]?.id || '',
      [Validators.required],
    ],
    nom: [this.data.espace?.nom || '', [Validators.required, Validators.maxLength(255)]],
    parent_id: this.fb.control<string | null>(this.data.parentParDefautId ?? null),
    confidentialite: [this.data.espace?.confidentialite || 'interne'],
    description: [this.data.espace?.description || ''],
  });

  readonly ecoleId = toSignal(this.form.controls.ecole_id.valueChanges, {
    initialValue: this.form.controls.ecole_id.value,
  });
  readonly parents = computed(() =>
    this.data.parentsPossibles.filter((parent) => parent.ecoleId === this.ecoleId()),
  );

  readonly typeInitial = this.data.espace?.type_id
    ? { id: this.data.espace.type_id, nom: this.data.espace.type_nom ?? '' }
    : null;
  readonly typeId = signal<string | null>(this.typeInitial?.id ?? null);
  readonly typeEnAttente = signal(false);
  readonly soumissionTentee = signal(false);
  readonly enregistrement = signal(false);
  readonly erreur = signal<string | null>(null);

  constructor() {
    // Un parent appartient toujours à l'école choisie.
    this.form.controls.ecole_id.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.parent_id.setValue(null));
  }

  champInvalide(champ: string): boolean {
    const c = this.form.get(champ);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  soumettre(): void {
    if (this.enregistrement()) return;
    this.soumissionTentee.set(true);
    if (this.form.invalid || this.typeEnAttente()) {
      this.form.markAllAsTouched();
      return;
    }
    const { ecole_id, parent_id, ...champs } = this.form.getRawValue();
    const communs = { ...champs, type_id: this.typeId() };
    this.erreur.set(null);
    this.basculerEnregistrement(true);
    this.data
      .enregistrer(this.data.espace ? communs : { ...communs, ecole_id, parent_id })
      .subscribe({
        next: (espace) => this.dialogRef.close(espace),
        error: (err: unknown) => {
          this.erreur.set(messageApi(err));
          this.basculerEnregistrement(false);
        },
      });
  }

  /** Pendant l'enregistrement, ni Échap ni un clic à l'extérieur ne ferment la fenêtre. */
  private basculerEnregistrement(enCours: boolean): void {
    this.enregistrement.set(enCours);
    this.dialogRef.disableClose = enCours;
  }
}

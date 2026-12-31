import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ToastService } from '@shared/ui/toast/toast.service';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { SignalementsApiService } from '../../services/signalements-api.service';
import {
  EtatSource,
  LIBELLES_ETAT_SOURCE,
  LIBELLES_MOTIF,
  LIBELLES_STATUT,
  SignalementDetail,
  SourceSignalement,
  StatutSignalement,
  classeStatut,
  nomPersonne,
} from '../../models/signalement';

export interface SignalementDetailModalData {
  id: string;
  ecoleNom: string | null;
}

/** Vrai si le signalement a été modifié (la liste doit être rechargée). */
export type ResultatDetailSignalement = boolean;

/**
 * Détail d'un signalement : la question, la réponse donnée, les sources que l'IA a lues (avec la
 * version utilisée et l'état ACTUEL du document), puis le traitement par l'administrateur.
 */
@Component({
  selector: 'app-signalement-detail-modal',
  imports: [FormsModule, DateFormatPipe],
  host: { class: 'ui-modal ui-modal-large' },
  templateUrl: './signalement-detail-modal.component.html',
  styleUrl: './signalement-detail-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignalementDetailModalComponent implements OnInit {
  protected readonly data = inject<SignalementDetailModalData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ResultatDetailSignalement>>(DialogRef);
  private readonly api = inject(SignalementsApiService);
  private readonly toast = inject(ToastService);

  protected readonly statuts: StatutSignalement[] = ['nouveau', 'en_cours', 'traite', 'rejete'];
  protected readonly detail = signal<SignalementDetail | null>(null);
  protected readonly statut = signal<StatutSignalement>('nouveau');
  protected readonly note = signal('');
  protected readonly occupe = signal(false);
  private modifie = false;

  ngOnInit(): void {
    this.api.trouver(this.data.id).subscribe({
      next: (d) => this.afficher(d),
      error: () => this.dialogRef.close(false),
    });
  }

  protected enregistrer(): void {
    const d = this.detail();
    if (!d || this.occupe()) return;
    const note = this.note().trim();
    const noteChangee = note !== (d.note_traitement ?? '');
    if (this.statut() === d.statut && !noteChangee) {
      this.toast.info('Aucun changement à enregistrer.');
      return;
    }
    this.occupe.set(true);
    this.api.traiter(d.id, this.statut(), noteChangee ? note : undefined).subscribe({
      next: (misAJour) => {
        this.occupe.set(false);
        this.modifie = true;
        this.afficher(misAJour);
        this.toast.success('Signalement mis à jour.');
      },
      error: () => this.occupe.set(false),
    });
  }

  protected ouvrirSource(source: SourceSignalement): void {
    this.occupe.set(true);
    this.api.urlSource(source.document_id, source.version_id).subscribe({
      next: ({ url }) => {
        this.occupe.set(false);
        window.open(source.page ? `${url}#page=${source.page}` : url, '_blank', 'noopener');
      },
      error: () => this.occupe.set(false),
    });
  }

  protected fermer(): void {
    this.dialogRef.close(this.modifie);
  }

  protected libelleMotif(motif: SignalementDetail['motif']): string {
    return LIBELLES_MOTIF[motif] ?? motif;
  }

  protected libelleStatut(statut: StatutSignalement): string {
    return LIBELLES_STATUT[statut] ?? statut;
  }

  protected classe(statut: StatutSignalement): string {
    return classeStatut(statut);
  }

  protected libelleEtat(etat: EtatSource): string {
    return LIBELLES_ETAT_SOURCE[etat] ?? etat;
  }

  protected classeEtat(etat: EtatSource): string {
    return etat === 'disponible' ? 'ui-badge-success' : 'ui-badge-danger';
  }

  protected nom(p: SignalementDetail['auteur'] | null): string {
    return nomPersonne(p);
  }

  private afficher(d: SignalementDetail): void {
    this.detail.set(d);
    this.statut.set(d.statut);
    this.note.set(d.note_traitement ?? '');
  }
}

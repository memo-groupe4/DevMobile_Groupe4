import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Citation, Preuve } from '../../models/chatbot';
import { ChatbotApiService } from '../../services/chatbot-api.service';

const LIBELLES_RAISON: Record<NonNullable<Preuve['raison']>, string> = {
  acces_retire: 'Vous n’avez plus accès à l’espace de ce document.',
  document_supprime: 'Ce document a été supprimé.',
  document_non_publie: 'Ce document n’est plus publié.',
};

/** Source d'une réponse : extrait cité et lien vers le document (droits revérifiés par l'API). */
@Component({
  selector: 'app-source-modal',
  host: { class: 'ui-modal' },
  templateUrl: './source-modal.component.html',
  styleUrl: './source-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceModalComponent implements OnInit {
  protected readonly citation = inject<Citation>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<void>>(DialogRef);
  private readonly api = inject(ChatbotApiService);

  protected readonly preuve = signal<Preuve | null>(null);

  protected readonly lien = computed(() => {
    const p = this.preuve();
    if (!p?.url) return null;
    return p.page && p.type_mime === 'application/pdf' ? `${p.url}#page=${p.page}` : p.url;
  });

  protected readonly raison = computed(() => {
    const raison = this.preuve()?.raison;
    return raison ? LIBELLES_RAISON[raison] : 'Cette source n’est plus disponible.';
  });

  ngOnInit(): void {
    this.api.preuve(this.citation.passage_id).subscribe({
      next: (p) => this.preuve.set(p),
      error: () => this.dialogRef.close(),
    });
  }

  protected fermer(): void {
    this.dialogRef.close();
  }
}

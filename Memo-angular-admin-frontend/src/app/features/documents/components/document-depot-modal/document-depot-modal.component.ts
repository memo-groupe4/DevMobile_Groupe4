import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpEventType } from '@angular/common/http';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Subscription } from 'rxjs';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { EcoleOption, EspaceOption } from '@core/models/referentiels';
import { DocumentsApiService } from '../../services/documents-api.service';
import {
  DocumentItem,
  FORMATS_ACCEPTES,
  StatutPublication,
  TAILLE_MAX_OCTETS,
  formaterTaille,
} from '../../models/document';

export interface DocumentDepotModalData {
  ecoles: EcoleOption[];
  ecoleParDefaut?: string | null;
  espaceParDefaut?: string | null;
}

/**
 * Dépôt d'un document : espace cible, fichier (PDF ou image), métadonnées.
 * Après le dépôt, le document est indexé en tâche de fond : son état passe de « En attente »
 * à « Disponible » dans la liste.
 */
@Component({
  selector: 'app-document-depot-modal',
  imports: [FormsModule],
  host: { class: 'ui-modal' },
  templateUrl: './document-depot-modal.component.html',
  styleUrl: './document-depot-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentDepotModalComponent implements OnInit {
  protected readonly data = inject<DocumentDepotModalData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<DocumentItem | null>>(DialogRef);
  private readonly api = inject(DocumentsApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formats = FORMATS_ACCEPTES;
  protected readonly tailleMax = formaterTaille(TAILLE_MAX_OCTETS);
  protected readonly ecolesActives = this.data.ecoles.filter((e) => e.statut === 'active');

  protected readonly ecoleId = signal(
    this.data.ecoleParDefaut ?? (this.ecolesActives.length === 1 ? this.ecolesActives[0].id : ''),
  );
  protected readonly espaceId = signal(this.data.espaceParDefaut ?? '');
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly chargementEspaces = signal(false);
  protected readonly fichier = signal<File | null>(null);
  protected readonly titre = signal('');
  protected readonly auteur = signal('');
  protected readonly dateDocument = signal('');
  protected readonly tags = signal('');
  protected readonly description = signal('');
  protected readonly publication = signal<StatutPublication>('publie');
  protected readonly envoi = signal(false);
  protected readonly progression = signal(0);
  protected readonly erreur = signal<string | null>(null);

  protected readonly espacesActifs = computed(() => this.espaces().filter((e) => e.statut === 'actif'));
  protected readonly erreurValidation = computed<string | null>(() => {
    if (!this.espaceId()) return 'Choisissez l’espace.';
    const f = this.fichier();
    if (!f) return 'Choisissez un fichier.';
    if (f.size > TAILLE_MAX_OCTETS) return `Fichier trop volumineux (${this.tailleMax} au maximum).`;
    return null;
  });

  private envoiEnCours: Subscription | null = null;

  ngOnInit(): void {
    if (this.ecoleId()) this.chargerEspaces(this.ecoleId());
    this.destroyRef.onDestroy(() => this.envoiEnCours?.unsubscribe());
  }

  protected changerEcole(ecoleId: string): void {
    this.ecoleId.set(ecoleId);
    this.espaceId.set('');
    this.chargerEspaces(ecoleId);
  }

  protected choisirFichier(evenement: Event): void {
    const fichier = (evenement.target as HTMLInputElement).files?.[0] ?? null;
    this.fichier.set(fichier);
    this.erreur.set(null);
    if (fichier && !this.titre().trim()) {
      this.titre.set(fichier.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
  }

  protected taille(octets: number): string {
    return formaterTaille(octets);
  }

  protected deposer(): void {
    const fichier = this.fichier();
    if (this.erreurValidation() || this.envoi() || !fichier) return;
    this.envoi.set(true);
    this.progression.set(0);
    this.erreur.set(null);

    this.envoiEnCours = this.api
      .deposer(fichier, {
        espace_id: this.espaceId(),
        titre: this.titre(),
        auteur: this.auteur(),
        date_document: this.dateDocument() || undefined,
        description: this.description(),
        tags: this.tags()
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0),
        statut_publication: this.publication(),
      })
      .subscribe({
        next: (evenement) => {
          if (evenement.type === HttpEventType.UploadProgress && evenement.total) {
            this.progression.set(Math.round((100 * evenement.loaded) / evenement.total));
          } else if (evenement.type === HttpEventType.Response) {
            this.dialogRef.close(evenement.body);
          }
        },
        // Le message est affiché par l'intercepteur ; la fenêtre reste ouverte
        error: () => this.envoi.set(false),
      });
  }

  protected fermer(): void {
    if (!this.envoi()) this.dialogRef.close(null);
  }

  private chargerEspaces(ecoleId: string): void {
    this.chargementEspaces.set(true);
    this.referentiels.espacesDeEcole(ecoleId).subscribe({
      next: (espaces) => {
        this.espaces.set(espaces);
        this.chargementEspaces.set(false);
      },
      error: () => this.chargementEspaces.set(false),
    });
  }
}

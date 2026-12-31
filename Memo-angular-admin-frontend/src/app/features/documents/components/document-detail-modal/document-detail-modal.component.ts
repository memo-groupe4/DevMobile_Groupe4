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
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { EspaceOption } from '@core/models/referentiels';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { DocumentsApiService } from '../../services/documents-api.service';
import {
  DocumentItem,
  EtatTraitement,
  FORMATS_ACCEPTES,
  LIBELLES_ETAT,
  LIBELLES_PUBLICATION,
  StatutPublication,
  TAILLE_MAX_OCTETS,
  classeEtat,
  estEnTraitement,
  formaterTaille,
} from '../../models/document';

/** Résultat renvoyé à la page : a-t-on modifié ou supprimé le document ? */
export type ResultatDetailDocument = 'modifie' | 'supprime' | null;

/**
 * Fiche d'un document : métadonnées, publication, espace, versions (téléchargement, nouvelle
 * version, état de traitement), relance après erreur et suppression.
 * En lecture seule sans la permission « Alimenter » sur l'espace du document.
 */
@Component({
  selector: 'app-document-detail-modal',
  imports: [FormsModule, DateFormatPipe],
  host: { class: 'ui-modal ui-modal-large' },
  templateUrl: './document-detail-modal.component.html',
  styleUrl: './document-detail-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentDetailModalComponent implements OnInit {
  private readonly donnees = inject<DocumentItem>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ResultatDetailDocument>>(DialogRef);
  private readonly api = inject(DocumentsApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly confirmation = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly formats = FORMATS_ACCEPTES;
  protected readonly document = signal<DocumentItem>(this.donnees);
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly occupe = signal(false);
  protected readonly titre = signal('');
  protected readonly auteur = signal('');
  protected readonly dateDocument = signal('');
  protected readonly tags = signal('');
  protected readonly description = signal('');
  protected readonly nouveauFichier = signal<File | null>(null);
  protected readonly commentaire = signal('');
  protected readonly progression = signal<number | null>(null);

  protected readonly etatCourant = computed<EtatTraitement>(
    () => this.document().version_courante?.etat ?? 'en_attente',
  );

  private modifie = false;
  private minuterie: ReturnType<typeof setTimeout> | null = null;
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.minuterie) clearTimeout(this.minuterie);
      this.minuterie = null;
    });
    this.recharger();
    this.referentiels.espacesDeEcole(this.donnees.ecole.id).subscribe({
      next: (espaces) => this.espaces.set(espaces),
    });
  }

  protected libelleEtat(etat: EtatTraitement): string {
    return LIBELLES_ETAT[etat];
  }

  protected libellePublication(statut: StatutPublication): string {
    return LIBELLES_PUBLICATION[statut];
  }

  protected classe(etat: EtatTraitement): string {
    return classeEtat(etat);
  }

  protected taille(octets: number): string {
    return formaterTaille(octets);
  }

  protected enregistrer(): void {
    this.executer(
      this.api.modifier(this.document().id, {
        titre: this.titre().trim(),
        auteur: this.auteur(),
        date_document: this.dateDocument() || undefined,
        description: this.description(),
        tags: this.tags()
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0),
      }),
      'Informations enregistrées.',
    );
  }

  protected changerPublication(statut: StatutPublication): void {
    this.executer(this.api.changerPublication(this.document().id, statut), 'Publication mise à jour.');
  }

  protected async deplacer(espaceId: string): Promise<void> {
    if (espaceId === this.document().espace.id) return;
    const cible = this.espaces().find((e) => e.id === espaceId);
    const ok = await this.confirmation.ask({
      title: 'Déplacer le document ?',
      message: `Le document sera visible par les personnes qui ont accès à « ${cible?.nom ?? 'cet espace'} », et non plus par celles de « ${this.document().espace.nom} ».`,
      confirmLabel: 'Déplacer',
    });
    if (!ok) {
      // Remet la liste déroulante sur l'espace actuel
      this.document.update((d) => ({ ...d }));
      return;
    }
    this.executer(this.api.deplacer(this.document().id, espaceId), 'Document déplacé.');
  }

  protected reessayer(): void {
    this.executer(this.api.reessayer(this.document().id), 'Traitement relancé.');
  }

  protected choisirVersion(evenement: Event): void {
    const fichier = (evenement.target as HTMLInputElement).files?.[0] ?? null;
    if (fichier && fichier.size > TAILLE_MAX_OCTETS) {
      this.toast.error(`Fichier trop volumineux (${formaterTaille(TAILLE_MAX_OCTETS)} au maximum).`);
      this.nouveauFichier.set(null);
      return;
    }
    this.nouveauFichier.set(fichier);
  }

  protected envoyerVersion(): void {
    const fichier = this.nouveauFichier();
    if (!fichier || this.occupe()) return;
    this.occupe.set(true);
    this.progression.set(0);
    this.api.ajouterVersion(this.document().id, fichier, this.commentaire()).subscribe({
      next: (evenement) => {
        if (evenement.type === HttpEventType.UploadProgress && evenement.total) {
          this.progression.set(Math.round((100 * evenement.loaded) / evenement.total));
        } else if (evenement.type === HttpEventType.Response && evenement.body) {
          this.appliquer(evenement.body);
          this.planifierSiEnTraitement(evenement.body);
          this.nouveauFichier.set(null);
          this.commentaire.set('');
          this.progression.set(null);
          this.occupe.set(false);
          this.toast.success('Nouvelle version déposée : elle va être indexée.');
        }
      },
      error: () => {
        this.progression.set(null);
        this.occupe.set(false);
      },
    });
  }

  protected telecharger(versionId: string): void {
    this.api.urlVersion(this.document().id, versionId).subscribe({
      next: ({ url }) => window.open(url, '_blank', 'noopener'),
    });
  }

  protected async supprimer(): Promise<void> {
    const ok = await this.confirmation.ask({
      title: 'Supprimer le document ?',
      message: `« ${this.document().titre} » ne sera plus interrogeable. Les réponses qui l’ont déjà cité restent dans l’historique, avec la mention « source non disponible ».`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.occupe.set(true);
    this.api.supprimer(this.document().id).subscribe({
      next: () => {
        this.toast.success('Document supprimé.');
        this.dialogRef.close('supprime');
      },
      error: () => this.occupe.set(false),
    });
  }

  protected fermer(): void {
    this.dialogRef.close(this.modifie ? 'modifie' : null);
  }

  /** Recharge le détail (avec toutes les versions) ; se répète tant que le traitement est en cours. */
  private recharger(): void {
    this.api.trouver(this.document().id).subscribe({
      next: (document) => {
        this.appliquer(document, false);
        this.planifierSiEnTraitement(document);
      },
    });
  }

  /** Un seul rafraîchissement programmé à la fois, annulé à la fermeture de la fenêtre. */
  private planifierSiEnTraitement(document: DocumentItem): void {
    if (this.minuterie) clearTimeout(this.minuterie);
    this.minuterie = null;
    if (estEnTraitement(document.version_courante?.etat)) {
      this.minuterie = setTimeout(() => this.recharger(), 5000);
    }
  }

  private appliquer(document: DocumentItem, marquerModifie = true): void {
    this.document.set(document);
    this.titre.set(document.titre);
    this.auteur.set(document.auteur ?? '');
    this.dateDocument.set(document.date_document ?? '');
    this.tags.set(document.tags.join(', '));
    this.description.set(document.description ?? '');
    if (marquerModifie) this.modifie = true;
  }

  private executer(requete: ReturnType<DocumentsApiService['modifier']>, message: string): void {
    this.occupe.set(true);
    requete.subscribe({
      next: (document) => {
        this.appliquer(document);
        this.occupe.set(false);
        this.toast.success(message);
        this.planifierSiEnTraitement(document);
      },
      error: () => {
        this.occupe.set(false);
        this.recharger();
      },
    });
  }
}

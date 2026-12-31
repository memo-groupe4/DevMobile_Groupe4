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
import { Dialog } from '@angular/cdk/dialog';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { SessionService } from '@core/services/session.service';
import { EcoleOption, EspaceOption } from '@core/models/referentiels';
import { ToastService } from '@shared/ui/toast/toast.service';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { DocumentsApiService } from '../services/documents-api.service';
import {
  DocumentItem,
  DocumentsFiltres,
  DocumentsStatistiques,
  EtatTraitement,
  LIBELLES_ETAT,
  LIBELLES_PUBLICATION,
  StatutPublication,
  classeEtat,
  estEnTraitement,
  formaterTaille,
} from '../models/document';
import {
  DocumentDepotModalComponent,
  DocumentDepotModalData,
} from '../components/document-depot-modal/document-depot-modal.component';
import {
  DocumentDetailModalComponent,
  ResultatDetailDocument,
} from '../components/document-detail-modal/document-detail-modal.component';

/** Intervalle de rafraîchissement tant qu'un document est en cours de traitement. */
const RAFRAICHISSEMENT_MS = 5000;

/**
 * Corpus documentaire : dépôt, suivi du traitement (en attente → OCR → segmentation →
 * indexation → disponible), métadonnées, versions, publication.
 */
@Component({
  selector: 'app-documents-page',
  imports: [FormsModule, PaginationComponent, DateFormatPipe],
  templateUrl: './documents-page.component.html',
  styleUrl: './documents-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsPageComponent implements OnInit {
  private readonly api = inject(DocumentsApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly session = inject(SessionService);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limite = 20;
  protected readonly documents = signal<DocumentItem[]>([]);
  protected readonly stats = signal<DocumentsStatistiques | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly ecoles = signal<EcoleOption[]>([]);
  protected readonly espaces = signal<EspaceOption[]>([]);
  protected readonly recherche = signal('');
  protected readonly filtreEcole = signal('');
  protected readonly filtreEspace = signal('');
  protected readonly filtreEtat = signal<DocumentsFiltres['etat']>('');
  protected readonly filtrePublication = signal<StatutPublication | ''>('');

  protected readonly peutDeposer = computed(() => this.session.aPermission('alimenter'));
  /** École utilisée pour le filtre des espaces (la seule, s'il n'y en a qu'une). */
  protected readonly ecoleCourante = computed(
    () => this.filtreEcole() || (this.ecoles().length === 1 ? this.ecoles()[0].id : ''),
  );

  private minuterieRecherche: ReturnType<typeof setTimeout> | null = null;
  private minuterieRafraichissement: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.minuterieRafraichissement) clearTimeout(this.minuterieRafraichissement);
      if (this.minuterieRecherche) clearTimeout(this.minuterieRecherche);
    });
    this.referentiels.ecoles().subscribe({
      next: (ecoles) => {
        this.ecoles.set(ecoles);
        if (ecoles.length === 1) this.chargerEspaces(ecoles[0].id);
      },
    });
    this.rafraichir();
  }

  protected rafraichir(silencieux = false): void {
    if (!silencieux) this.chargement.set(true);
    this.api
      .lister({
        page: this.page(),
        limit: this.limite,
        recherche: this.recherche(),
        ecole_id: this.filtreEcole() || undefined,
        espace_id: this.filtreEspace() || undefined,
        etat: this.filtreEtat(),
        statut_publication: this.filtrePublication(),
      })
      .subscribe({
        next: (res) => {
          this.documents.set(res.data);
          this.total.set(res.total);
          this.chargement.set(false);
          this.planifierRafraichissement();
        },
        error: () => this.chargement.set(false),
      });
    this.api.statistiques().subscribe({ next: (s) => this.stats.set(s) });
  }

  protected surRecherche(valeur: string): void {
    this.recherche.set(valeur);
    if (this.minuterieRecherche) clearTimeout(this.minuterieRecherche);
    this.minuterieRecherche = setTimeout(() => {
      this.page.set(1);
      this.rafraichir();
    }, 350);
  }

  protected filtrerEcole(ecoleId: string): void {
    this.filtreEcole.set(ecoleId);
    this.filtreEspace.set('');
    this.espaces.set([]);
    if (ecoleId) this.chargerEspaces(ecoleId);
    this.page.set(1);
    this.rafraichir();
  }

  protected filtrerEspace(espaceId: string): void {
    this.filtreEspace.set(espaceId);
    this.page.set(1);
    this.rafraichir();
  }

  protected filtrerEtat(etat: DocumentsFiltres['etat']): void {
    this.filtreEtat.set(etat);
    this.page.set(1);
    this.rafraichir();
  }

  protected filtrerPublication(statut: StatutPublication | ''): void {
    this.filtrePublication.set(statut);
    this.page.set(1);
    this.rafraichir();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.rafraichir();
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

  protected enCours(etat: EtatTraitement): boolean {
    return estEnTraitement(etat);
  }

  protected taille(octets: number): string {
    return formaterTaille(octets);
  }

  protected ouvrirDepot(): void {
    const ref = this.dialog.open<DocumentItem | null, DocumentDepotModalData>(DocumentDepotModalComponent, {
      data: {
        ecoles: this.ecoles(),
        ecoleParDefaut: this.ecoleCourante() || null,
        espaceParDefaut: this.filtreEspace() || null,
      },
    });
    ref.closed.subscribe((document) => {
      if (document) {
        this.toast.success(`« ${document.titre} » a été déposé : il va être indexé.`);
        this.rafraichir();
      }
    });
  }

  protected ouvrirDetail(document: DocumentItem): void {
    const ref = this.dialog.open<ResultatDetailDocument, DocumentItem>(DocumentDetailModalComponent, {
      data: document,
    });
    ref.closed.subscribe((resultat) => {
      if (resultat) this.rafraichir(true);
    });
  }

  /** Tant qu'un document de la page est en traitement, la liste se met à jour toute seule. */
  private planifierRafraichissement(): void {
    if (this.minuterieRafraichissement) clearTimeout(this.minuterieRafraichissement);
    this.minuterieRafraichissement = null;
    if (this.documents().some((d) => estEnTraitement(d.version_courante?.etat))) {
      this.minuterieRafraichissement = setTimeout(() => this.rafraichir(true), RAFRAICHISSEMENT_MS);
    }
  }

  private chargerEspaces(ecoleId: string): void {
    this.referentiels.espacesDeEcole(ecoleId).subscribe({
      next: (espaces) => this.espaces.set(espaces),
    });
  }
}

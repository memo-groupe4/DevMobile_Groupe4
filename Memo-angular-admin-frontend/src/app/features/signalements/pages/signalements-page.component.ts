import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dialog } from '@angular/cdk/dialog';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { EcoleOption } from '@core/models/referentiels';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { SignalementsApiService } from '../services/signalements-api.service';
import {
  LIBELLES_MOTIF,
  LIBELLES_STATUT,
  MotifSignalement,
  SignalementResume,
  SignalementsStatistiques,
  StatutSignalement,
  classeStatut,
  nomPersonne,
} from '../models/signalement';
import {
  ResultatDetailSignalement,
  SignalementDetailModalComponent,
  SignalementDetailModalData,
} from '../components/signalement-detail-modal/signalement-detail-modal.component';

/**
 * Supervision des réponses signalées depuis l'application mobile (cahier EF-ET-08, EF-AE-07).
 * L'Administrateur école voit son école ; l'Administrateur plateforme toutes les écoles.
 */
@Component({
  selector: 'app-signalements-page',
  imports: [FormsModule, PaginationComponent, DateFormatPipe],
  templateUrl: './signalements-page.component.html',
  styleUrl: './signalements-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignalementsPageComponent implements OnInit {
  private readonly api = inject(SignalementsApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly dialog = inject(Dialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limite = 20;
  protected readonly statuts: StatutSignalement[] = ['nouveau', 'en_cours', 'traite', 'rejete'];
  protected readonly motifs = Object.keys(LIBELLES_MOTIF) as MotifSignalement[];

  protected readonly signalements = signal<SignalementResume[]>([]);
  protected readonly stats = signal<SignalementsStatistiques | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly ecoles = signal<EcoleOption[]>([]);
  protected readonly recherche = signal('');
  protected readonly filtreEcole = signal('');
  protected readonly filtreStatut = signal<StatutSignalement | ''>('nouveau');
  protected readonly filtreMotif = signal<MotifSignalement | ''>('');

  private readonly nomsEcoles = computed(() => new Map(this.ecoles().map((e) => [e.id, e.nom])));
  private minuterieRecherche: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.minuterieRecherche) clearTimeout(this.minuterieRecherche);
    });
    this.referentiels.ecoles().subscribe({ next: (ecoles) => this.ecoles.set(ecoles) });
    this.rafraichir();
  }

  protected rafraichir(): void {
    this.chargement.set(true);
    this.api
      .lister({
        page: this.page(),
        limit: this.limite,
        statut: this.filtreStatut(),
        motif: this.filtreMotif(),
        ecole_id: this.filtreEcole() || undefined,
        recherche: this.recherche(),
      })
      .subscribe({
        next: (res) => {
          this.signalements.set(res.data);
          this.total.set(res.total);
          this.chargement.set(false);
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

  /** Cliquer sur l'indicateur déjà actif retire le filtre. */
  protected filtrerStatut(statut: StatutSignalement | ''): void {
    this.filtreStatut.set(this.filtreStatut() === statut && statut !== '' ? '' : statut);
    this.page.set(1);
    this.rafraichir();
  }

  protected filtrerMotif(motif: MotifSignalement | ''): void {
    this.filtreMotif.set(motif);
    this.page.set(1);
    this.rafraichir();
  }

  protected filtrerEcole(ecoleId: string): void {
    this.filtreEcole.set(ecoleId);
    this.page.set(1);
    this.rafraichir();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.rafraichir();
  }

  protected ouvrir(s: SignalementResume): void {
    const ref = this.dialog.open<ResultatDetailSignalement, SignalementDetailModalData>(SignalementDetailModalComponent, {
      data: { id: s.id, ecoleNom: this.ecoles().length > 1 ? this.nomEcole(s.ecole_id) : null },
    });
    ref.closed.subscribe((modifie) => {
      if (modifie) this.rafraichir();
    });
  }

  protected libelleMotif(motif: MotifSignalement): string {
    return LIBELLES_MOTIF[motif] ?? motif;
  }

  protected libelleStatut(statut: StatutSignalement): string {
    return LIBELLES_STATUT[statut] ?? statut;
  }

  protected classe(statut: StatutSignalement): string {
    return classeStatut(statut);
  }

  protected nom(p: SignalementResume['auteur']): string {
    return nomPersonne(p);
  }

  protected nomEcole(id: string): string {
    return this.nomsEcoles().get(id) ?? '—';
  }
}

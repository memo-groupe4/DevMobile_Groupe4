import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReferentielsApiService } from '@core/services/referentiels-api.service';
import { SessionService } from '@core/services/session.service';
import { EcoleOption } from '@core/models/referentiels';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { ToastService } from '@shared/ui/toast/toast.service';
import { AuditApiService } from '../services/audit-api.service';
import {
  CategorieAudit,
  EntreeAudit,
  LIBELLES_CATEGORIE,
  LIBELLES_RESULTAT,
  ResultatAudit,
  VerificationAudit,
  classeResultat,
  detailsAffichables,
} from '../models/audit';

/**
 * Journal d'audit (cahier EF-AP-04) : qui a fait quoi, quand, sur quoi.
 * Lecture seule : le journal ne peut être ni modifié ni effacé, et l'administrateur de plateforme
 * peut vérifier qu'aucune entrée n'a été altérée.
 */
@Component({
  selector: 'app-audit-page',
  imports: [FormsModule, PaginationComponent, DateFormatPipe],
  templateUrl: './audit-page.component.html',
  styleUrl: './audit-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditPageComponent implements OnInit {
  private readonly api = inject(AuditApiService);
  private readonly referentiels = inject(ReferentielsApiService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limite = 30;
  protected readonly categories = Object.keys(LIBELLES_CATEGORIE) as CategorieAudit[];

  protected readonly entrees = signal<EntreeAudit[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly chargement = signal(false);
  protected readonly ouverte = signal<string | null>(null);
  protected readonly ecoles = signal<EcoleOption[]>([]);
  protected readonly recherche = signal('');
  protected readonly filtreEcole = signal('');
  protected readonly filtreCategorie = signal<CategorieAudit | ''>('');
  protected readonly filtreResultat = signal<ResultatAudit | ''>('');
  protected readonly dateMin = signal('');
  protected readonly dateMax = signal('');
  protected readonly verification = signal<'repos' | 'en_cours'>('repos');
  protected readonly resultatVerification = signal<VerificationAudit | null>(null);

  protected readonly estAdminPlateforme = this.session.estAdminPlateforme;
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
        categorie: this.filtreCategorie(),
        resultat: this.filtreResultat(),
        ecole_id: this.filtreEcole() || undefined,
        recherche: this.recherche(),
        date_min: this.dateMin() || undefined,
        date_max: this.dateMax() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.entrees.set(res.data);
          this.total.set(res.total);
          this.chargement.set(false);
        },
        error: () => this.chargement.set(false),
      });
  }

  protected surRecherche(valeur: string): void {
    this.recherche.set(valeur);
    if (this.minuterieRecherche) clearTimeout(this.minuterieRecherche);
    this.minuterieRecherche = setTimeout(() => {
      this.page.set(1);
      this.rafraichir();
    }, 350);
  }

  /** Change un filtre, revient à la première page et recharge. */
  protected filtrer<T>(filtre: { set: (v: T) => void }, valeur: T): void {
    filtre.set(valeur);
    this.page.set(1);
    this.rafraichir();
  }

  protected changerPage(page: number): void {
    this.page.set(page);
    this.ouverte.set(null);
    this.rafraichir();
  }

  protected basculer(id: string): void {
    this.ouverte.set(this.ouverte() === id ? null : id);
  }

  protected verifier(): void {
    this.verification.set('en_cours');
    this.api.verifier().subscribe({
      next: (v) => {
        this.verification.set('repos');
        this.resultatVerification.set(v);
        if (v.valide) this.toast.success('Le journal d’audit est intact.');
        else this.toast.warning('Le journal d’audit a été altéré.');
      },
      error: () => this.verification.set('repos'),
    });
  }

  protected details(e: EntreeAudit): { cle: string; valeur: string }[] {
    return detailsAffichables(e.details);
  }

  protected libelleCategorie(c: CategorieAudit): string {
    return LIBELLES_CATEGORIE[c] ?? c;
  }

  protected libelleResultat(r: ResultatAudit): string {
    return LIBELLES_RESULTAT[r] ?? r;
  }

  protected classe(r: ResultatAudit): string {
    return classeResultat(r);
  }

  protected nomEcole(id: string): string {
    return this.nomsEcoles().get(id) ?? '—';
  }
}

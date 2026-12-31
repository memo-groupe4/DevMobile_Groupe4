import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '@core/services/session.service';
import {
  StatistiquesDocumentsTableau,
  StatistiquesEcolesTableau,
  StatistiquesSignalementsTableau,
  StatistiquesUtilisateursTableau,
} from '../models/tableau-de-bord';
import { TableauDeBordApiService } from '../services/tableau-de-bord-api.service';

interface IndicateurTableau {
  label: string;
  valeur: number | string;
  detail: string;
  route: string;
  couleur: string;
}

@Component({
  selector: 'app-tableau-de-bord-page',
  imports: [RouterLink],
  templateUrl: './tableau-de-bord-page.component.html',
  styleUrl: './tableau-de-bord-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableauDeBordPageComponent implements OnInit {
  protected readonly session = inject(SessionService);
  private readonly api = inject(TableauDeBordApiService);

  protected readonly ecoles = signal<StatistiquesEcolesTableau | null>(null);
  protected readonly utilisateurs = signal<StatistiquesUtilisateursTableau | null>(null);
  protected readonly documents = signal<StatistiquesDocumentsTableau | null>(null);
  protected readonly signalements = signal<StatistiquesSignalementsTableau | null>(null);
  protected readonly statistiquesEnErreur = signal(false);
  private readonly statistiquesChargees = signal(0);
  protected readonly dateDuJour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date());
  protected readonly prenom = computed(() => {
    const utilisateur = this.session.utilisateur();
    return utilisateur?.prenom || utilisateur?.nom || 'Admin';
  });

  protected readonly indicateurs = computed<IndicateurTableau[]>(() => {
    const resultat: IndicateurTableau[] = [];
    if (this.session.aPermission('gerer_ecoles')) {
      resultat.push({
        label: 'Écoles',
        valeur: this.ecoles()?.total ?? '—',
        detail: `${this.ecoles()?.actives ?? '—'} actives`,
        route: '/ecoles',
        couleur: 'schools',
      });
    }
    if (this.session.aPermission('gerer_utilisateurs')) {
      resultat.push({
        label: 'Utilisateurs',
        valeur: this.utilisateurs()?.total ?? '—',
        detail: `${this.utilisateurs()?.actifs ?? '—'} comptes actifs`,
        route: '/utilisateurs',
        couleur: 'users',
      });
    }
    if (this.session.aPermission('alimenter')) {
      resultat.push({
        label: 'Documents',
        valeur: this.documents()?.total ?? '—',
        detail: `${this.documents()?.disponibles ?? '—'} disponibles`,
        route: '/documents',
        couleur: 'documents',
      });
    }
    if (this.session.estAdministrateur()) {
      resultat.push({
        label: 'Signalements',
        valeur: this.signalements()?.total ?? '—',
        detail: `${this.signalements()?.nouveau ?? '—'} nouveaux`,
        route: '/signalements',
        couleur: 'reports',
      });
    }
    return resultat;
  });

  protected readonly statsChargement = computed(
    () => this.statistiquesChargees() < this.nombreStatistiquesAttendues(),
  );

  private readonly nombreStatistiquesAttendues = computed(
    () =>
      Number(this.session.aPermission('gerer_ecoles')) +
      Number(this.session.aPermission('gerer_utilisateurs')) +
      Number(this.session.aPermission('alimenter')) +
      Number(this.session.estAdministrateur()),
  );

  protected readonly aDesPointsAttention = computed(
    () =>
      (this.session.aPermission('gerer_ecoles') && (this.ecoles()?.suspendues ?? 0) > 0) ||
      (this.session.aPermission('gerer_utilisateurs') && (this.utilisateurs()?.invites ?? 0) > 0) ||
      (this.session.aPermission('alimenter') && (this.documents()?.en_erreur ?? 0) > 0) ||
      (this.session.estAdministrateur() && (this.signalements()?.nouveau ?? 0) > 0),
  );

  ngOnInit(): void {
    if (this.session.aPermission('gerer_ecoles')) {
      this.api.statistiquesEcoles().subscribe({
        next: (statistiques) => this.ecoles.set(statistiques),
        error: () => {
          this.statistiquesEnErreur.set(true);
          this.marquerStatistiqueChargee();
        },
        complete: () => this.marquerStatistiqueChargee(),
      });
    }
    if (this.session.aPermission('gerer_utilisateurs')) {
      this.api.statistiquesUtilisateurs().subscribe({
        next: (statistiques) => this.utilisateurs.set(statistiques),
        error: () => {
          this.statistiquesEnErreur.set(true);
          this.marquerStatistiqueChargee();
        },
        complete: () => this.marquerStatistiqueChargee(),
      });
    }
    if (this.session.aPermission('alimenter')) {
      this.api.statistiquesDocuments().subscribe({
        next: (statistiques) => this.documents.set(statistiques),
        error: () => {
          this.statistiquesEnErreur.set(true);
          this.marquerStatistiqueChargee();
        },
        complete: () => this.marquerStatistiqueChargee(),
      });
    }
    if (this.session.estAdministrateur()) {
      this.api.statistiquesSignalements().subscribe({
        next: (statistiques) => this.signalements.set(statistiques),
        error: () => {
          this.statistiquesEnErreur.set(true);
          this.marquerStatistiqueChargee();
        },
        complete: () => this.marquerStatistiqueChargee(),
      });
    }
  }

  private marquerStatistiqueChargee(): void {
    this.statistiquesChargees.update((nombre) => nombre + 1);
  }
}

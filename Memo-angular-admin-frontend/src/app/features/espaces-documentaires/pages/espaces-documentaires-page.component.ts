import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dialog, DialogModule } from '@angular/cdk/dialog';
import { Observable, Subscription, filter, forkJoin, tap } from 'rxjs';
import { SessionService } from '@core/services/session.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { EspacesDocumentairesApiService } from '../services/espaces-documentaires-api.service';
import {
  EspaceDocumentaire,
  TypeEspace,
  EspacesStatistiques,
  CreationEspaceForm,
  ModificationEspaceForm,
  DeplacerEspaceForm,
  StatutEspace,
} from '../models/espace-documentaire';
import { EspaceDetailDrawerComponent } from '../components/espace-detail-drawer/espace-detail-drawer.component';
import {
  EspaceFormModalComponent,
  EspaceModalData,
} from '../components/espace-form-modal/espace-form-modal.component';
import {
  EspaceDeplacerModalComponent,
  DeplacerModalData,
} from '../components/espace-deplacer-modal/espace-deplacer-modal.component';
import { EspacesArbreHorizontalComponent } from '../components/espaces-arbre-horizontal/espaces-arbre-horizontal.component';
import { EspacesListeComponent } from '../components/espaces-liste/espaces-liste.component';
import {
  NoeudEspace,
  PROFONDEUR_MAX,
  cheminVers,
  completerStatistiques,
  construireGroupes,
  parentsPossibles,
} from '../utils/espaces-arbre.util';

@Component({
  selector: 'app-espaces-documentaires-page',
  imports: [
    FormsModule,
    DialogModule,
    EspaceDetailDrawerComponent,
    EspacesArbreHorizontalComponent,
    EspacesListeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espaces-documentaires-page.component.html',
  styleUrl: './espaces-documentaires-page.component.scss',
})
export class EspacesDocumentairesPageComponent implements OnInit {
  private readonly apiService = inject(EspacesDocumentairesApiService);
  private readonly dialog = inject(Dialog);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly confirmation = inject(ConfirmDialogService);

  /**
   * Sans `gerer_espaces`, un administrateur voit le catalogue de son école en lecture seule
   * (README Espaces, section 12). Le backend applique la même règle.
   */
  readonly peutGerer = computed(() => this.session.aPermission('gerer_espaces'));

  /** Droit évalué dans l'école de l'espace, comme le fait le backend. */
  readonly peutGererEspace = (espace: EspaceDocumentaire): boolean =>
    this.session.peutDansEcole('gerer_espaces', espace.ecole_id);

  readonly peutAjouterDans = (noeud: NoeudEspace): boolean =>
    noeud.profondeur < PROFONDEUR_MAX && this.peutGererEspace(noeud.espace);

  private verifierDroitGestion(espace?: EspaceDocumentaire): boolean {
    if (espace ? this.peutGererEspace(espace) : this.peutGerer()) return true;
    this.toast.info(
      'Lecture seule : la permission « Gérer les espaces » est nécessaire pour modifier.',
    );
    return false;
  }

  // Signaux d'état
  readonly vueCourante = signal<'arbre' | 'liste'>('arbre');
  readonly chargement = signal<boolean>(false);
  readonly espacesArbre = signal<EspaceDocumentaire[]>([]);
  readonly typesList = signal<TypeEspace[]>([]);
  readonly ecolesList = signal<{ id: string; nom: string }[]>([]);
  readonly stats = signal<EspacesStatistiques | null>(null);

  // Filtres
  readonly rechercheTexte = signal<string>('');
  readonly ecoleFiltreId = signal<string>('');
  readonly typeFiltreId = signal<string>('');
  readonly statutFiltre = signal<StatutEspace | ''>('');

  readonly filtreActif = computed(
    () => !!this.rechercheTexte().trim() || !!this.typeFiltreId() || !!this.statutFiltre(),
  );

  /** Arbre filtré et regroupé par école, partagé par les deux vues. */
  readonly groupes = computed(() =>
    construireGroupes(this.espacesArbre(), {
      texte: this.rechercheTexte(),
      typeId: this.typeFiltreId(),
      statut: this.statutFiltre(),
    }),
  );

  // Tiroir latéral : on garde l'identifiant pour refléter l'arbre à jour après chaque rechargement
  readonly selectionId = signal<string | null>(null);
  readonly cheminSelection = computed(() => {
    const id = this.selectionId();
    return id ? cheminVers(this.espacesArbre(), id) : [];
  });

  private chargementEspaces?: Subscription;

  ngOnInit(): void {
    this.chargerDonnees();
  }

  chargerDonnees(): void {
    this.chargement.set(true);
    const ecoleId = this.ecoleFiltreId() || undefined;

    // Charger statistiques
    this.apiService.getStatistiques(ecoleId).subscribe({
      next: (s) => this.stats.set(s),
    });

    this.chargerTypes();

    // Charger les écoles disponibles
    this.apiService.getEcoles().subscribe({
      next: (res) => {
        this.ecolesList.set(res.data.map((e) => ({ id: e.id, nom: e.nom })));
      },
    });

    // Charger l'arbre, complété par les compteurs de documents de la liste
    this.chargementEspaces?.unsubscribe();
    this.chargementEspaces = forkJoin({
      arbre: this.apiService.getArbre(ecoleId),
      liste: this.apiService.getTousEspaces(ecoleId),
    }).subscribe({
      next: ({ arbre, liste }) => {
        this.espacesArbre.set(completerStatistiques(arbre, liste));
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }

  private chargerTypes(): void {
    this.apiService.getTypes(this.ecoleFiltreId() || undefined).subscribe({
      next: (types) => {
        this.typesList.set(types);
        // Le type filtré peut ne pas exister dans l'école choisie.
        if (!types.some((type) => type.id === this.typeFiltreId())) this.typeFiltreId.set('');
      },
    });
  }

  changerFiltreEcole(ecoleId: string): void {
    this.ecoleFiltreId.set(ecoleId);
    this.chargerDonnees();
  }

  reinitialiserFiltres(): void {
    this.rechercheTexte.set('');
    this.typeFiltreId.set('');
    this.statutFiltre.set('');
    this.ecoleFiltreId.set('');
    this.chargerDonnees();
  }

  selectionnerEspace(espace: EspaceDocumentaire): void {
    this.selectionId.set(espace.id);
  }

  ouvrirModalCreation(parent?: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion(parent)) return;
    // Seules les écoles où la création sera acceptée sont proposées.
    const ecoles = this.ecolesList().filter((ecole) =>
      this.session.peutDansEcole('gerer_espaces', ecole.id),
    );
    const ecoleFiltree = ecoles.find((ecole) => ecole.id === this.ecoleFiltreId())?.id ?? null;
    this.ouvrirFormulaire({
      titre: 'Créer un nouvel espace documentaire',
      parentParDefautId: parent?.id ?? null,
      ecoleId: parent?.ecole_id ?? ecoleFiltree,
      ecolesDisponibles: ecoles,
      parentsPossibles: parentsPossibles(this.espacesArbre()),
      enregistrer: (valeurs) => this.apiService.creerEspace(valeurs as CreationEspaceForm),
    }).subscribe((nouvelEspace) => {
      this.toast.success(`Espace « ${nouvelEspace.nom} » créé.`);
      this.chargerDonnees();
      this.selectionnerEspace(nouvelEspace);
    });
  }

  ouvrirModalModification(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion(espace)) return;
    this.ouvrirFormulaire({
      titre: `Modifier l'espace « ${espace.nom} »`,
      espace,
      ecolesDisponibles: [],
      parentsPossibles: [],
      enregistrer: (valeurs) =>
        this.apiService.modifierEspace(espace.id, valeurs as ModificationEspaceForm),
    }).subscribe(() => this.chargerDonnees());
  }

  private ouvrirFormulaire(data: EspaceModalData): Observable<EspaceDocumentaire> {
    const dialogRef = this.dialog.open<EspaceDocumentaire>(EspaceFormModalComponent, { data });
    return dialogRef.closed.pipe(
      // Un type a pu être ajouté au catalogue même si le formulaire est annulé.
      tap(() => this.chargerTypes()),
      filter((result) => !!result),
    );
  }

  ouvrirModalDeplacement(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion(espace)) return;
    const data: DeplacerModalData = {
      espace,
      parentsPossibles: parentsPossibles(this.espacesArbre(), espace),
    };
    const dialogRef = this.dialog.open<DeplacerEspaceForm>(EspaceDeplacerModalComponent, { data });

    dialogRef.closed.subscribe((result) => {
      if (result) {
        this.apiService.deplacerEspace(espace.id, result).subscribe({
          next: () => this.chargerDonnees(),
        });
      }
    });
  }

  async changerStatutEspace(espace: EspaceDocumentaire): Promise<void> {
    if (!this.verifierDroitGestion(espace)) return;
    const nouveauStatut = espace.statut === 'actif' ? 'inactif' : 'actif';
    if (nouveauStatut === 'inactif') {
      const confirme = await this.confirmation.ask({
        title: 'Désactiver cet espace ?',
        message: `Les documents de « ${espace.nom} » ne pourront plus être interrogés, y compris depuis ses sous-espaces, jusqu'à sa réactivation.`,
        confirmLabel: 'Désactiver',
        danger: true,
      });
      if (!confirme) return;
    }
    this.apiService.changerStatut(espace.id, nouveauStatut).subscribe({
      next: () => this.chargerDonnees(),
    });
  }

  async supprimerEspace(espace: EspaceDocumentaire): Promise<void> {
    if (!this.verifierDroitGestion(espace)) return;
    const confirme = await this.confirmation.ask({
      title: 'Supprimer cet espace ?',
      message: `« ${espace.nom} » sera supprimé définitivement.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!confirme) return;
    this.apiService.supprimerEspace(espace.id).subscribe({
      next: () => {
        if (this.selectionId() === espace.id) {
          this.selectionId.set(null);
        }
        this.chargerDonnees();
      },
    });
  }
}

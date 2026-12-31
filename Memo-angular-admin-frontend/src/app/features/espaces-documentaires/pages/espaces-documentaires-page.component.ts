import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Dialog, DialogModule } from '@angular/cdk/dialog';
import { SessionService } from '@core/services/session.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { EspacesDocumentairesApiService } from '../services/espaces-documentaires-api.service';
import {
  EspaceDocumentaire,
  TypeEspace,
  EspacesStatistiques,
  CreationEspaceForm,
  ModificationEspaceForm,
  DeplacerEspaceForm,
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

interface WeaveColumn {
  type: TypeEspace;
  espaces: EspaceDocumentaire[];
}

@Component({
  selector: 'app-espaces-documentaires-page',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    EspaceDetailDrawerComponent,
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

  /**
   * Sans `gerer_espaces`, un administrateur voit le catalogue de son école en lecture seule
   * (README Espaces, section 12). Le backend applique la même règle.
   */
  readonly peutGerer = computed(() => this.session.aPermission('gerer_espaces'));

  private verifierDroitGestion(): boolean {
    if (this.peutGerer()) return true;
    this.toast.info('Lecture seule : la permission « Gérer les espaces » est nécessaire pour modifier.');
    return false;
  }

  // Signaux d'état
  readonly vueCourante = signal<'arbre' | 'liste'>('arbre');
  readonly chargement = signal<boolean>(false);
  readonly espacesArbre = signal<EspaceDocumentaire[]>([]);
  readonly espacesListe = signal<EspaceDocumentaire[]>([]);
  readonly typesList = signal<TypeEspace[]>([]);
  readonly ecolesList = signal<{ id: string; nom: string }[]>([]);
  readonly stats = signal<EspacesStatistiques | null>(null);

  // Filtres
  readonly rechercheTexte = signal<string>('');
  readonly ecoleFiltreId = signal<string>('');
  readonly typeFiltreId = signal<string>('');

  // Tiroir latéral & Menu contextuel
  readonly espaceSelectionne = signal<EspaceDocumentaire | null>(null);
  readonly menuOuvertId = signal<string | null>(null);

  // Calcul des colonnes Weave à partir de l'arbre et des types
  readonly colonnesWeave = computed<WeaveColumn[]>(() => {
    const types = this.typesList();
    const tousEspaces = this.espacesListe();
    const filtreTexte = this.rechercheTexte().toLowerCase().trim();
    const filtreType = this.typeFiltreId();
    const filtreEcole = this.ecoleFiltreId();

    // Filtre sur la liste des espaces
    const espacesFiltres = tousEspaces.filter((esp) => {
      const matchNom = !filtreTexte || esp.nom.toLowerCase().includes(filtreTexte);
      const matchType = !filtreType || esp.type_id === filtreType;
      const matchEcole = !filtreEcole || esp.ecole_id === filtreEcole;
      return matchNom && matchType && matchEcole;
    });

    if (types.length === 0) {
      return [
        {
          type: { id: 'defaut', nom: 'Espaces', couleur: '#3b82f6' },
          espaces: espacesFiltres,
        },
      ];
    }

    return types
      .filter((t) => !filtreType || t.id === filtreType)
      .map((type) => {
        const espacesDansType = espacesFiltres.filter((e) => e.type_id === type.id);
        return {
          type,
          espaces: espacesDansType,
        };
      })
      .filter((col) => col.espaces.length > 0 || !filtreTexte);
  });

  // Espaces filtrés pour la vue liste tabulaire
  readonly espacesFiltresListe = computed<EspaceDocumentaire[]>(() => {
    const espaces = this.espacesListe();
    const recherche = this.rechercheTexte().toLowerCase().trim();
    const typeId = this.typeFiltreId();
    const ecoleId = this.ecoleFiltreId();

    return espaces.filter((e) => {
      const matchRecherche =
        !recherche ||
        e.nom.toLowerCase().includes(recherche) ||
        (e.description && e.description.toLowerCase().includes(recherche));
      const matchType = !typeId || e.type_id === typeId;
      const matchEcole = !ecoleId || e.ecole_id === ecoleId;
      return matchRecherche && matchType && matchEcole;
    });
  });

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

    // Charger types d'espaces
    this.apiService.getTypes(ecoleId).subscribe({
      next: (types) => this.typesList.set(types),
    });

    // Charger les écoles disponibles
    this.apiService.getEcoles().subscribe({
      next: (res) => {
        this.ecolesList.set(res.data.map((e) => ({ id: e.id, nom: e.nom })));
      },
    });

    // Charger liste
    this.apiService.getEspaces({ page: 1, limit: 100, ecole_id: ecoleId }).subscribe({
      next: (res) => {
        this.espacesListe.set(res.data);
        this.chargement.set(false);
      },
      error: () => this.chargement.set(false),
    });
  }

  changerFiltreEcole(ecoleId: string): void {
    this.ecoleFiltreId.set(ecoleId);
    this.chargerDonnees();
  }

  reinitialiserFiltres(): void {
    this.rechercheTexte.set('');
    this.typeFiltreId.set('');
    this.ecoleFiltreId.set('');
    this.chargerDonnees();
  }

  selectionnerEspace(espace: EspaceDocumentaire): void {
    this.espaceSelectionne.set(espace);
    this.menuOuvertId.set(null);
  }

  toggleMenuContextuel(id: string): void {
    this.menuOuvertId.update((current) => (current === id ? null : id));
  }

  fermerMenu(): void {
    this.menuOuvertId.set(null);
  }

  ouvrirModalCreation(parentParDefautId?: string | null, typeParDefautId?: string | null): void {
    if (!this.verifierDroitGestion()) return;
    const dialogRef = this.dialog.open<CreationEspaceForm>(EspaceFormModalComponent, {
      data: {
        titre: 'Créer un nouvel espace documentaire',
        parentParDefautId,
        ecoleId: this.ecoleFiltreId() || null,
        ecolesDisponibles: this.ecolesList(),
        espacesParentsDisponibles: this.espacesListe().map((e) => ({ id: e.id, nom: e.nom })),
        typesDisponibles: this.typesList(),
      } as EspaceModalData,
    });

    dialogRef.closed.subscribe((result) => {
      if (result) {
        if (typeParDefautId && !result.type_id) {
          result.type_id = typeParDefautId;
        }
        this.apiService.creerEspace(result).subscribe({
          next: (nouvelEspace) => {
            this.chargerDonnees();
            this.selectionnerEspace(nouvelEspace);
          },
        });
      }
    });
  }

  ouvrirModalModification(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion()) return;
    const dialogRef = this.dialog.open<ModificationEspaceForm>(EspaceFormModalComponent, {
      data: {
        titre: `Modifier l'espace « ${espace.nom} »`,
        espace,
        ecolesDisponibles: this.ecolesList(),
        espacesParentsDisponibles: this.espacesListe()
          .filter((e) => e.id !== espace.id)
          .map((e) => ({ id: e.id, nom: e.nom })),
        typesDisponibles: this.typesList(),
      } as EspaceModalData,
    });

    dialogRef.closed.subscribe((result) => {
      if (result) {
        this.apiService.modifierEspace(espace.id, result).subscribe({
          next: (maj) => {
            this.chargerDonnees();
            this.selectionnerEspace(maj);
          },
        });
      }
    });
  }

  ouvrirModalDeplacement(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion()) return;
    const dialogRef = this.dialog.open<DeplacerEspaceForm>(EspaceDeplacerModalComponent, {
      data: {
        espace,
        parentsPossibles: this.espacesListe()
          .filter((e) => e.id !== espace.id && e.ecole_id === espace.ecole_id)
          .map((e) => ({ id: e.id, nom: e.nom })),
      } as DeplacerModalData,
    });

    dialogRef.closed.subscribe((result) => {
      if (result) {
        this.apiService.deplacerEspace(espace.id, result).subscribe({
          next: (maj) => {
            this.chargerDonnees();
            this.selectionnerEspace(maj);
          },
        });
      }
    });
  }

  changerStatutEspace(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion()) return;
    const nouveauStatut = espace.statut === 'actif' ? 'inactif' : 'actif';
    this.apiService.changerStatut(espace.id, nouveauStatut).subscribe({
      next: (maj) => {
        this.chargerDonnees();
        this.selectionnerEspace(maj);
      },
    });
  }

  supprimerEspace(espace: EspaceDocumentaire): void {
    if (!this.verifierDroitGestion()) return;
    if (confirm(`Êtes-vous sûr de vouloir supprimer définitivement l'espace « ${espace.nom} » ?`)) {
      this.apiService.supprimerEspace(espace.id).subscribe({
        next: () => {
          if (this.espaceSelectionne()?.id === espace.id) {
            this.espaceSelectionne.set(null);
          }
          this.chargerDonnees();
        },
      });
    }
  }
}

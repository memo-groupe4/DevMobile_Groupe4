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
import { Dialog } from '@angular/cdk/dialog';
import { EcolesApiService } from '../services/ecoles-api.service';
import {
  CreationEcoleForm,
  Ecole,
  EcolesFiltres,
  EcolesStatistiques,
  StatutEcole,
} from '../models/ecole';
import {
  EcoleFormModalComponent,
  EcoleModalData,
} from '../components/ecole-form-modal/ecole-form-modal.component';
import {
  EcoleDetailModalComponent,
  EcoleDetailModalResult,
} from '../components/ecole-detail-modal/ecole-detail-modal.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';

@Component({
  selector: 'app-ecoles-page',
  imports: [CommonModule, FormsModule],
  templateUrl: './ecoles-page.component.html',
  styleUrl: './ecoles-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EcolesPageComponent implements OnInit {
  private readonly ecolesApi = inject(EcolesApiService);
  private readonly dialog = inject(Dialog);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toastService = inject(ToastService);

  // Signaux d'état
  protected readonly ecoles = signal<Ecole[]>([]);
  protected readonly statistiques = signal<EcolesStatistiques | null>(null);
  protected readonly totalEcoles = signal<number>(0);
  protected readonly pageCourante = signal<number>(1);
  protected readonly limite = signal<number>(9);
  protected readonly totalPages = signal<number>(1);
  protected readonly enChargement = signal<boolean>(false);

  // Signaux de filtres
  protected readonly filtreRecherche = signal<string>('');
  protected readonly filtreStatut = signal<StatutEcole | ''>('');
  protected readonly filtreRegion = signal<string>('');
  protected readonly filtreVille = signal<string>('');

  // Listes pour menus déroulants
  protected readonly regions = signal<string[]>([]);
  protected readonly villes = signal<string[]>([]);

  // Menu contextuel ouvert
  protected readonly menuOuvertId = signal<string | null>(null);

  // Dérivations
  protected readonly totalActives = computed(
    () => this.ecoles().filter((e) => e.statut === 'active').length,
  );
  protected readonly totalSuspendues = computed(
    () => this.ecoles().filter((e) => e.statut === 'suspendue').length,
  );
  protected readonly totalDesactivees = computed(
    () => this.ecoles().filter((e) => e.statut === 'desactivee').length,
  );

  protected readonly pageEcolesDebut = computed(() => {
    if (this.totalEcoles() === 0) return 0;
    return (this.pageCourante() - 1) * this.limite() + 1;
  });

  protected readonly pageEcolesFin = computed(() => {
    return Math.min(this.pageCourante() * this.limite(), this.totalEcoles());
  });

  protected readonly pages = computed(() => {
    const total = this.totalPages();
    const current = this.pageCourante();
    const result: number[] = [];

    for (let i = 1; i <= total; i++) {
      if (i === 1 || i === total || (i >= current - 1 && i <= current + 1)) {
        result.push(i);
      }
    }
    return result;
  });

  ngOnInit(): void {
    this.chargerStatistiques();
    this.chargerRegions();
    this.chargerVilles();
    this.chargerEcoles();

    // Fermeture du menu contextuel au clic extérieur
    window.addEventListener('click', () => {
      if (this.menuOuvertId()) {
        this.menuOuvertId.set(null);
      }
    });
  }

  chargerEcoles(): void {
    this.enChargement.set(true);
    const filtres: EcolesFiltres = {
      page: this.pageCourante(),
      limit: this.limite(),
      recherche: this.filtreRecherche(),
      statut: this.filtreStatut(),
      region: this.filtreRegion(),
      ville: this.filtreVille(),
    };

    this.ecolesApi.getEcoles(filtres).subscribe({
      next: (res) => {
        this.ecoles.set(res.data);
        this.totalEcoles.set(res.total);
        this.totalPages.set(res.totalPages);
        this.enChargement.set(false);
      },
      error: () => {
        this.toastService.error('Erreur lors du chargement des écoles.');
        this.enChargement.set(false);
      },
    });
  }

  chargerStatistiques(): void {
    this.ecolesApi.getStatistiques().subscribe({
      next: (stats) => this.statistiques.set(stats),
    });
  }

  chargerRegions(): void {
    this.ecolesApi.getRegions().subscribe({
      next: (regs) => this.regions.set(regs),
    });
  }

  chargerVilles(region?: string): void {
    this.ecolesApi.getVilles(region).subscribe({
      next: (villes) => this.villes.set(villes),
    });
  }

  surRechercheChange(val: string): void {
    this.filtreRecherche.set(val);
    this.pageCourante.set(1);
    this.chargerEcoles();
  }

  reinitialiserRecherche(): void {
    this.filtreRecherche.set('');
    this.pageCourante.set(1);
    this.chargerEcoles();
  }

  surStatutChange(val: StatutEcole | ''): void {
    this.filtreStatut.set(val);
    this.pageCourante.set(1);
    this.chargerEcoles();
  }

  surRegionChange(val: string): void {
    this.filtreRegion.set(val);
    this.filtreVille.set('');
    this.pageCourante.set(1);
    this.chargerVilles(val);
    this.chargerEcoles();
  }

  surVilleChange(val: string): void {
    this.filtreVille.set(val);
    this.pageCourante.set(1);
    this.chargerEcoles();
  }

  reinitialiserFiltres(): void {
    this.filtreRecherche.set('');
    this.filtreStatut.set('');
    this.filtreRegion.set('');
    this.filtreVille.set('');
    this.pageCourante.set(1);
    this.chargerVilles();
    this.chargerEcoles();
  }

  changerPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.pageCourante.set(page);
      this.chargerEcoles();
    }
  }

  basculerMenu(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.menuOuvertId.update((curr) => (curr === id ? null : id));
  }

  ouvrirModalAjout(): void {
    const dialogRef = this.dialog.open<CreationEcoleForm | null, EcoleModalData>(
      EcoleFormModalComponent,
      {
        data: {
          titre: 'Ajouter une école',
          regionsDisponibles: this.regions(),
        },
      },
    );

    dialogRef.closed.subscribe((result) => {
      if (result) {
        this.ecolesApi.createEcole(result).subscribe({
          next: (nouvelle) => {
            this.toastService.success(`L'école "${nouvelle.nom}" a été créée avec succès.`);
            this.chargerEcoles();
            this.chargerStatistiques();
            this.chargerRegions();
            this.chargerVilles();
          },
          error: (err) => {
            const msg = err?.error?.message || 'Erreur lors de la création de l’école.';
            this.toastService.error(msg);
          },
        });
      }
    });
  }

  ouvrirModalEdition(ecole: Ecole): void {
    this.menuOuvertId.set(null);
    const dialogRef = this.dialog.open<CreationEcoleForm | null, EcoleModalData>(
      EcoleFormModalComponent,
      {
        data: {
          titre: 'Modifier l’école',
          ecole,
          regionsDisponibles: this.regions(),
        },
      },
    );

    dialogRef.closed.subscribe((result) => {
      if (result) {
        this.ecolesApi.updateEcole(ecole.id, result).subscribe({
          next: (modifiee) => {
            this.toastService.success(`L'école "${modifiee.nom}" a été mise à jour.`);
            this.chargerEcoles();
            this.chargerStatistiques();
          },
          error: (err) => {
            const msg = err?.error?.message || 'Erreur lors de la modification de l’école.';
            this.toastService.error(msg);
          },
        });
      }
    });
  }

  ouvrirModalDetail(ecole: Ecole): void {
    this.menuOuvertId.set(null);
    const dialogRef = this.dialog.open<EcoleDetailModalResult | null>(
      EcoleDetailModalComponent,
      {
        data: { ecole },
      },
    );

    dialogRef.closed.subscribe((result) => {
      if (result) {
        if (result.action === 'modifier') {
          this.ouvrirModalEdition(ecole);
        } else if (result.action === 'changer_statut' && result.nouveauStatut) {
          this.confirmerChangementStatut(ecole, result.nouveauStatut);
        }
      }
    });
  }

  async confirmerChangementStatut(ecole: Ecole, nouveauStatut: StatutEcole): Promise<void> {
    this.menuOuvertId.set(null);

    let titre: string;
    let message: string;
    let danger: boolean;

    if (nouveauStatut === 'desactivee') {
      titre = 'Désactiver l’école ?';
      message = `Conformément au cadrage du système, une école désactivée n'est plus interrogeable par ses utilisateurs et ses sessions en cours sont coupées. Ses documents et données restent toutefois conservés. Souhaitez-vous continuer pour "${ecole.nom}" ?`;
      danger = true;
    } else if (nouveauStatut === 'suspendue') {
      titre = 'Suspendre l’école ?';
      message = `Voulez-vous suspendre temporairement l'école "${ecole.nom}" ? Ses accès seront mis en pause.`;
      danger = false;
    } else {
      titre = 'Réactiver l’école ?';
      message = `Voulez-vous réactiver l'école "${ecole.nom}" et rendre à nouveau ses espaces accessibles ?`;
      danger = false;
    }

    const confirme = await this.confirmDialog.ask({
      title: titre,
      message,
      confirmLabel: 'Confirmer',
      cancelLabel: 'Annuler',
      danger,
    });

    if (confirme) {
      this.ecolesApi.changerStatut(ecole.id, nouveauStatut).subscribe({
        next: (miseAJour) => {
          this.toastService.success(
            `Le statut de l'école "${miseAJour.nom}" est maintenant "${this.libelleStatut(nouveauStatut)}".`,
          );
          this.chargerEcoles();
          this.chargerStatistiques();
        },
        error: (err) => {
          const msg = err?.error?.message || 'Erreur lors du changement de statut.';
          this.toastService.error(msg);
        },
      });
    }
  }

  libelleStatut(statut: StatutEcole): string {
    switch (statut) {
      case 'active':
        return 'Active';
      case 'suspendue':
        return 'Suspendue';
      case 'desactivee':
        return 'Désactivée';
    }
  }

  obtenirInitiales(nom: string): string {
    if (!nom) return 'EC';
    const words = nom.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  obtenirCouleurBordure(ecole: Ecole): string {
    switch (ecole.statut) {
      case 'active':
        return '#3b82f6';
      case 'suspendue':
        return '#f43f5e';
      case 'desactivee':
        return '#94a3b8';
    }
  }

  obtenirGradientInitiales(ecole: Ecole): string {
    const palettes = [
      'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
      'linear-gradient(135deg, #065f46 0%, #10b981 100%)',
      'linear-gradient(135deg, #854d0e 0%, #eab308 100%)',
      'linear-gradient(135deg, #4c1d95 0%, #8b5cf6 100%)',
      'linear-gradient(135deg, #0e7490 0%, #06b6d4 100%)',
      'linear-gradient(135deg, #991b1b 0%, #ef4444 100%)',
    ];
    let hash = 0;
    for (let i = 0; i < ecole.nom.length; i++) {
      hash = (hash << 5) - hash + ecole.nom.charCodeAt(i);
      hash |= 0;
    }
    const index = Math.abs(hash) % palettes.length;
    return palettes[index];
  }
}

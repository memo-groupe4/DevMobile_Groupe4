import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { SessionService } from '@core/services/session.service';
import { PermissionLabelPipe } from '@shared/pipes/permission-label.pipe';
import { AccesEspace, EspaceDocumentaire } from '../../models/espace-documentaire';
import { EspacesDocumentairesApiService } from '../../services/espaces-documentaires-api.service';
import { PROFONDEUR_MAX, blocageSuppression } from '../../utils/espaces-arbre.util';

type DrawerTab = 'infos' | 'sous-espaces' | 'acces' | 'documents';

const LIBELLES_CONFIDENTIALITE: Record<string, string> = {
  public: 'Public',
  interne: 'Interne',
  restreint: 'Restreint',
};

@Component({
  selector: 'app-espace-detail-drawer',
  imports: [PermissionLabelPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espace-detail-drawer.component.html',
  styleUrl: './espace-detail-drawer.component.scss',
})
export class EspaceDetailDrawerComponent {
  private readonly api = inject(EspacesDocumentairesApiService);
  private readonly session = inject(SessionService);

  /** Lignée de l'espace affiché, de la racine à l'espace lui-même ; vide si le tiroir est fermé. */
  readonly chemin = input.required<EspaceDocumentaire[]>();

  readonly fermer = output<void>();
  readonly editer = output<EspaceDocumentaire>();
  readonly deplacer = output<EspaceDocumentaire>();
  readonly toggleStatut = output<EspaceDocumentaire>();
  readonly supprimer = output<EspaceDocumentaire>();
  readonly ajouterSousEspace = output<EspaceDocumentaire>();
  readonly selectionnerAutre = output<EspaceDocumentaire>();

  readonly activeTab = signal<DrawerTab>('infos');

  readonly espace = computed(() => this.chemin().at(-1) ?? null);
  readonly ancetres = computed(() => this.chemin().slice(0, -1));
  private readonly espaceId = computed(() => this.espace()?.id);

  // Droits évalués dans l'école de l'espace, comme le fait le backend
  readonly peutGerer = computed(() => this.peut('gerer_espaces'));
  readonly peutVoirAcces = computed(() => this.peut('gerer_utilisateurs'));
  readonly peutOuvrirDocuments = computed(() => this.session.aPermission('alimenter'));
  readonly peutAjouter = computed(() => this.peutGerer() && this.chemin().length < PROFONDEUR_MAX);
  /** Seul l'espace système de l'école suit obligatoirement le statut de l'école. */
  readonly peutChangerStatut = computed(
    () => this.peutGerer() && this.espace()?.role_systeme !== 'ecole',
  );
  readonly blocageSuppression = computed(() => {
    const espace = this.espace();
    return espace ? blocageSuppression(espace) : null;
  });

  // Chargés seulement à l'ouverture de leur onglet
  readonly acces = rxResource({
    params: () =>
      this.activeTab() === 'acces' && this.peutVoirAcces() ? this.espaceId() : undefined,
    stream: ({ params }) => this.api.getAcces(params),
  });
  readonly documents = rxResource({
    params: () => (this.activeTab() === 'documents' ? this.espaceId() : undefined),
    stream: ({ params }) => this.api.getDocuments(params),
  });

  private peut(permission: string): boolean {
    const espace = this.espace();
    return !!espace && this.session.peutDansEcole(permission, espace.ecole_id);
  }

  nomComplet(personne: AccesEspace): string {
    return [personne.prenom, personne.nom].filter(Boolean).join(' ');
  }

  initiales(personne: AccesEspace): string {
    return `${personne.prenom?.charAt(0) ?? ''}${personne.nom.charAt(0)}`.toUpperCase();
  }

  libelleConfidentialite(valeur: string): string {
    return LIBELLES_CONFIDENTIALITE[valeur] ?? valeur;
  }

  formaterTaille(octets?: number): string {
    if (!octets || octets === 0) return '0 Ko';
    if (octets < 1024 * 1024) {
      return `${Math.round(octets / 1024)} Ko`;
    }
    if (octets < 1024 * 1024 * 1024) {
      return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
    }
    return `${(octets / (1024 * 1024 * 1024)).toFixed(1)} Go`;
  }
}

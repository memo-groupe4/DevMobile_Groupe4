import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { EspaceDocumentaire } from '../../models/espace-documentaire';
import { GroupeEcole, NoeudEspace, blocageSuppression } from '../../utils/espaces-arbre.util';

@Component({
  selector: 'app-espaces-liste',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espaces-liste.component.html',
  styleUrl: './espaces-liste.component.scss',
})
export class EspacesListeComponent {
  readonly groupes = input.required<GroupeEcole[]>();
  readonly recherche = input('');
  /** Un filtre actif déplie tout, pour que les résultats soient toujours visibles. */
  readonly filtreActif = input(false);
  readonly selectionId = input<string | null>(null);
  readonly peutGerer = input.required<(espace: EspaceDocumentaire) => boolean>();
  readonly peutAjouter = input.required<(noeud: NoeudEspace) => boolean>();

  readonly rechercheChange = output<string>();
  readonly ouvrir = output<EspaceDocumentaire>();
  readonly ajouter = output<EspaceDocumentaire>();
  readonly modifier = output<EspaceDocumentaire>();
  readonly supprimer = output<EspaceDocumentaire>();

  readonly blocageSuppression = blocageSuppression;

  private readonly replies = signal<ReadonlySet<string>>(new Set());

  estDeplie(id: string): boolean {
    return this.filtreActif() || !this.replies().has(id);
  }

  basculer(id: string): void {
    this.replies.update((actuels) => {
      const suivants = new Set(actuels);
      if (!suivants.delete(id)) suivants.add(id);
      return suivants;
    });
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { EspaceDocumentaire } from '../../models/espace-documentaire';

type DrawerTab = 'infos' | 'sous-espaces' | 'permissions' | 'documents';

@Component({
  selector: 'app-espace-detail-drawer',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espace-detail-drawer.component.html',
  styleUrl: './espace-detail-drawer.component.scss',
})
export class EspaceDetailDrawerComponent {
  @Input() espace: EspaceDocumentaire | null = null;

  @Output() fermer = new EventEmitter<void>();
  @Output() editer = new EventEmitter<EspaceDocumentaire>();
  @Output() deplacer = new EventEmitter<EspaceDocumentaire>();
  @Output() toggleStatut = new EventEmitter<EspaceDocumentaire>();
  @Output() supprimer = new EventEmitter<EspaceDocumentaire>();
  @Output() ajouterSousEspace = new EventEmitter<EspaceDocumentaire>();
  @Output() selectionnerAutre = new EventEmitter<EspaceDocumentaire>();

  readonly activeTab = signal<DrawerTab>('infos');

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

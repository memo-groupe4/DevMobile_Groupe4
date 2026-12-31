import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { SessionService } from '@core/services/session.service';
import { NAVIGATION_ENTRIES } from './navigation.config';

const NAVIGATION_SECTIONS = ['Gestion', 'Documentation', 'Modération', 'Système'] as const;

@Component({
  selector: 'app-sidebar',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, HasPermissionDirective],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  private readonly session = inject(SessionService);

  /** Entrées visibles : les écrans de supervision n'apparaissent qu'aux administrateurs. */
  protected readonly navEntries = computed(() =>
    NAVIGATION_ENTRIES.filter((entry) => !entry.administrateur || this.session.estAdministrateur()),
  );
  protected readonly dashboardEntry = computed(() =>
    this.navEntries().find((entry) => entry.section === null),
  );
  protected readonly navGroups = computed(() =>
    NAVIGATION_SECTIONS.map((name) => ({
      name,
      entries: this.navEntries().filter((entry) => entry.section === name),
    })),
  );
}

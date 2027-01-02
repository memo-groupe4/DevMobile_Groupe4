import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from './sidebar/sidebar.component';
import { TopbarComponent } from './topbar/topbar.component';
import { ToastComponent } from '@shared/ui/toast/toast.component';
import { LoadingOverlayComponent } from '@shared/ui/loading/loading-overlay.component';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    SidebarComponent,
    TopbarComponent,
    ToastComponent,
    LoadingOverlayComponent,
  ],
  template: `
    <a href="#contenu-principal" class="skip-link">Aller au contenu</a>

    <div class="shell-layout">
      <app-sidebar [class.is-collapsed]="sidebarCollapsed()" />

      <div class="shell-main">
        <app-topbar
          [sidebarCollapsed]="sidebarCollapsed()"
          (toggleSidebar)="sidebarCollapsed.update((collapsed) => !collapsed)"
        />

        <main id="contenu-principal" class="shell-content" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    </div>

    <app-toast />
    <app-loading-overlay />
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }

    .shell-layout {
      display: flex;
      min-height: 100vh;
      background-color: var(--color-background);
    }

    .shell-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 100vh;
    }

    .shell-content {
      flex: 1;
      width: 100%;
      max-width: 1800px;
      margin: 0 auto;
      padding: 1.75rem clamp(1rem, 2.6vw, 2.5rem) 2.5rem;
      outline: none;
    }

    @media (max-width: 640px) {
      .shell-content {
        padding: 1.1rem 0.85rem 2rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  protected readonly sidebarCollapsed = signal(false);
}

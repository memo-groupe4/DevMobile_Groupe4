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
  template: `
    <nav class="sidebar-nav" aria-label="Menu principal">
      <div class="sidebar-brand">
        <img
          src="assets/pages_design/memo-logo-exact-trans.png"
          alt=""
          class="brand-logo"
          width="38"
          height="30"
        />
        <span class="brand-title">Mémo</span>
      </div>

      @if (dashboardEntry(); as entry) {
        <ul class="nav-list nav-dashboard">
          <li class="nav-item">
            <a [routerLink]="entry.route" routerLinkActive="active" class="nav-link" [title]="entry.libelle">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="5" rx="1.5" />
                <rect x="14" y="12" width="7" height="9" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
              </svg>
              <span>{{ entry.libelle }}</span>
            </a>
          </li>
        </ul>
      }

      @for (section of navGroups(); track section.name) {
        @if (section.entries.length) {
          <section class="nav-section" [attr.aria-label]="section.name">
            <h2 class="nav-section-title">{{ section.name }}</h2>
            <ul class="nav-list">
              @for (entry of section.entries; track entry.route) {
                @if (entry.permission) {
                  <ng-container *appHasPermission="entry.permission">
                    <li class="nav-item">
                      <a [routerLink]="entry.route" routerLinkActive="active" class="nav-link" [title]="entry.libelle">
                        <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: entry.route }" />
                        <span>{{ entry.libelle }}</span>
                      </a>
                    </li>
                  </ng-container>
                } @else {
                  <li class="nav-item">
                    <a [routerLink]="entry.route" routerLinkActive="active" class="nav-link" [title]="entry.libelle">
                      <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: entry.route }" />
                      <span>{{ entry.libelle }}</span>
                    </a>
                  </li>
                }
              }
            </ul>
          </section>
        }
      }

      <div class="sidebar-footer">
        <img
          src="assets/pages_design/memo-logo-exact-trans.png"
          alt=""
          width="26"
          height="21"
        />
        <div>
          <strong>Mémo</strong>
          <span>Une école mieux connectée.</span>
        </div>
      </div>

      <ng-template #navIcon let-route>
        @switch (route) {
          @case ('/ecoles') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 10 9-7 9 7" />
              <path d="M5 9v11h14V9M9 20v-6h6v6" />
            </svg>
          }
          @case ('/utilisateurs') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="9" cy="8" r="4" />
              <path d="M3 21v-2a6 6 0 0 1 12 0v2M16 4a4 4 0 0 1 0 8m2 3a5 5 0 0 1 3 4v2" />
            </svg>
          }
          @case ('/roles') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          }
          @case ('/affectations') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="9" cy="8" r="3" />
              <circle cx="18" cy="9" r="2.5" />
              <path d="M3 20v-1a6 6 0 0 1 12 0v1m1-5a5 5 0 0 1 5 5" />
            </svg>
          }
          @case ('/espaces-documentaires') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
            </svg>
          }
          @case ('/documents') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <path d="M14 2v6h6M8 13h8m-8 4h8" />
            </svg>
          }
          @case ('/signalements') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 13h4" />
            </svg>
          }
          @case ('/audit') {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
              <path d="M12 8v4m0 4h.01" />
            </svg>
          }
        }
      </ng-template>
    </nav>
  `,
  styles: `
    :host {
      display: block;
      width: var(--sidebar-width);
      min-width: var(--sidebar-width);
      min-height: 100vh;
      background: var(--color-surface);
      border-right: 1px solid #e8edf6;
      position: sticky;
      top: 0;
      align-self: flex-start;
      transition: width 0.2s ease, min-width 0.2s ease;
    }

    :host(.is-collapsed) {
      --sidebar-width: 76px;
    }

    :host(.is-collapsed) .sidebar-brand {
      justify-content: center;
      padding: 0;
    }

    :host(.is-collapsed) .brand-title,
    :host(.is-collapsed) .nav-section-title,
    :host(.is-collapsed) .nav-link span,
    :host(.is-collapsed) .sidebar-footer div {
      display: none;
    }

    :host(.is-collapsed) .nav-list {
      padding: 0 0.55rem;
    }

    :host(.is-collapsed) .nav-link {
      justify-content: center;
      padding: 0.65rem 0;
    }

    :host(.is-collapsed) .sidebar-footer {
      justify-content: center;
      margin-inline: 0.5rem;
      padding: 0.65rem 0.3rem;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    .sidebar-brand {
      height: 72px;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0 1.25rem;
      border-bottom: 1px solid #edf0f7;
    }

    .brand-logo {
      object-fit: contain;
    }

    .brand-title {
      color: #101b46;
      font-size: 1.25rem;
      font-weight: 800;
      letter-spacing: -0.04em;
    }

    .nav-list {
      list-style: none;
      margin: 0;
      padding: 0 0.7rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .nav-dashboard {
      padding-top: 1.1rem;
    }

    .nav-section {
      margin-top: 1.3rem;
    }

    .nav-section-title {
      margin: 0 1rem 0.55rem;
      color: #909bb4;
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.13em;
      text-transform: uppercase;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 40px;
      padding: 0.55rem 0.8rem;
      color: #63708e;
      text-decoration: none;
      font-size: 0.8rem;
      font-weight: 600;
      border-radius: 0.7rem;
      transition: background-color 0.15s ease, color 0.15s ease;

      svg {
        width: 18px;
        height: 18px;
        flex: 0 0 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      &:hover {
        color: #2857c5;
        background-color: #f4f6ff;
      }

      &.active {
        color: #2459d3;
        background: #edf1ff;
        font-weight: 700;
      }
    }

    .sidebar-footer {
      position: relative;
      isolation: isolate;
      display: flex;
      align-items: center;
      gap: 0.55rem;
      margin: auto 0.85rem 1rem;
      padding: 0.85rem 0.7rem;
      overflow: hidden;
      border: 1px solid #e7ecfb;
      border-radius: 0.85rem;
      background: linear-gradient(135deg, #f7f9ff 10%, #fff5fb 100%);

      &::after {
        position: absolute;
        z-index: -1;
        inset: auto 0 0;
        height: 38px;
        background: url('/assets/pages_design/waves/wave-clean.png') center bottom / cover no-repeat;
        content: '';
        opacity: 0.42;
      }

      img {
        flex: 0 0 auto;
        object-fit: contain;
      }

      div {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
      }

      strong {
        color: #18234c;
        font-size: 0.75rem;
      }

      span {
        color: #75809c;
        font-size: 0.625rem;
      }
    }

    @media (max-width: 900px) {
      :host {
        --sidebar-width: 76px;
      }

      :host:not(.is-collapsed) {
        --sidebar-width: 250px;
        position: fixed;
        z-index: 100;
        box-shadow: 8px 0 28px rgba(31, 48, 95, 0.12);
      }

      :host:not(.is-collapsed) .sidebar-brand {
        justify-content: flex-start;
        padding: 0 1.25rem;
      }

      :host:not(.is-collapsed) .brand-title,
      :host:not(.is-collapsed) .nav-link span {
        display: initial;
      }

      :host:not(.is-collapsed) .nav-section-title {
        display: block;
      }

      :host:not(.is-collapsed) .sidebar-footer div {
        display: flex;
      }

      :host:not(.is-collapsed) .nav-list {
        padding: 0 0.7rem;
      }

      :host:not(.is-collapsed) .nav-link {
        justify-content: flex-start;
        padding: 0.55rem 0.8rem;
      }

      :host:not(.is-collapsed) .sidebar-footer {
        justify-content: flex-start;
        margin-inline: 0.85rem;
        padding: 0.85rem 0.7rem;
      }

      :host(.is-collapsed) .sidebar-brand {
        justify-content: center;
        padding: 0;
      }

      :host(.is-collapsed) .brand-title,
      :host(.is-collapsed) .nav-section-title,
      :host(.is-collapsed) .nav-link span,
      :host(.is-collapsed) .sidebar-footer div {
        display: none;
      }

      :host(.is-collapsed) .nav-section {
        margin-top: 1rem;
      }

      :host(.is-collapsed) .nav-list {
        padding: 0 0.55rem;
      }

      :host(.is-collapsed) .nav-link {
        justify-content: center;
        padding: 0.65rem 0;
      }

      :host(.is-collapsed) .nav-link svg {
        width: 20px;
        height: 20px;
      }

      :host(.is-collapsed) .sidebar-footer {
        justify-content: center;
        margin-inline: 0.5rem;
        padding: 0.65rem 0.3rem;
      }
    }

    @media (max-width: 560px) {
      :host(.is-collapsed) {
        --sidebar-width: 58px;
      }

      :host(.is-collapsed) .brand-logo {
        width: 30px;
      }

      :host(.is-collapsed) .nav-list {
        padding-inline: 0.35rem;
      }

      :host(.is-collapsed) .sidebar-footer {
        display: none;
      }

      :host:not(.is-collapsed) {
        --sidebar-width: min(240px, 75vw);
      }
    }
  `,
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

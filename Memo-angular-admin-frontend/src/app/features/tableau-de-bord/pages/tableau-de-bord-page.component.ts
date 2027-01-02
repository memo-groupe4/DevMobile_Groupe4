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
  template: `
    <div
      class="dashboard-workspace"
      [class.attention-collapsed]="!attentionPanelOpen()"
      [class.shortcuts-collapsed]="!shortcutsPanelOpen()"
    >
      <aside class="dashboard-panel attention-panel" [class.is-collapsed]="!attentionPanelOpen()">
        <header class="panel-heading">
          @if (attentionPanelOpen()) {
            <div>
              <span class="eyebrow">SURVEILLANCE</span>
              <h2 id="attention-title">À suivre</h2>
            </div>
          }
          <button
            type="button"
            class="panel-toggle"
            (click)="attentionPanelOpen.update((ouvert) => !ouvert)"
            [attr.aria-expanded]="attentionPanelOpen()"
            [attr.aria-controls]="attentionPanelOpen() ? 'attention-list' : null"
            [attr.aria-label]="attentionPanelOpen() ? 'Replier le panneau de surveillance' : 'Déplier le panneau de surveillance'"
            [title]="attentionPanelOpen() ? 'Replier' : 'Déplier'"
          >
            {{ attentionPanelOpen() ? '‹' : '›' }}
          </button>
        </header>
        @if (attentionPanelOpen()) {
          <ul class="attention-list" id="attention-list" aria-labelledby="attention-title">
            @if (ecoles()?.suspendues; as suspendues) {
              @if (suspendues > 0) {
                <li>
                  <span class="attention-dot dot-school"></span>
                  <span><strong>{{ suspendues }} école{{ suspendues > 1 ? 's' : '' }} suspendue{{ suspendues > 1 ? 's' : '' }}</strong><small>Consultez les établissements concernés.</small></span>
                  <a routerLink="/ecoles" aria-label="Voir les écoles">→</a>
                </li>
              }
            }
            @if (utilisateurs()?.invites; as invites) {
              @if (invites > 0) {
                <li>
                  <span class="attention-dot dot-user"></span>
                  <span><strong>{{ invites }} invitation{{ invites > 1 ? 's' : '' }} en attente</strong><small>Des comptes n’ont pas encore été activés.</small></span>
                  <a routerLink="/utilisateurs" aria-label="Voir les utilisateurs">→</a>
                </li>
              }
            }
            @if (documents()?.en_erreur; as documentsEnErreur) {
              @if (documentsEnErreur > 0) {
                <li>
                  <span class="attention-dot dot-document"></span>
                  <span><strong>{{ documentsEnErreur }} document{{ documentsEnErreur > 1 ? 's' : '' }} en erreur</strong><small>Le traitement de ces fichiers nécessite une vérification.</small></span>
                  <a routerLink="/documents" aria-label="Voir les documents">→</a>
                </li>
              }
            }
            @if (signalements()?.nouveau; as nouveauxSignalements) {
              @if (nouveauxSignalements > 0) {
                <li>
                  <span class="attention-dot dot-report"></span>
                  <span><strong>{{ nouveauxSignalements }} signalement{{ nouveauxSignalements > 1 ? 's' : '' }} à examiner</strong><small>De nouveaux retours attendent une modération.</small></span>
                  <a routerLink="/signalements" aria-label="Voir les signalements">→</a>
                </li>
              }
            }
            @if (statsChargement()) {
              <li class="all-clear">
                <span class="clear-icon loading-icon" aria-hidden="true">…</span>
                <span><strong>Chargement des indicateurs</strong><small>Les données sont en cours de récupération.</small></span>
              </li>
            } @else if (statistiquesEnErreur()) {
              <li class="all-clear">
                <span class="clear-icon error-icon" aria-hidden="true">!</span>
                <span><strong>Indicateurs indisponibles</strong><small>Le chargement a échoué.</small></span>
              </li>
            } @else if (!aDesPointsAttention()) {
              <li class="all-clear">
                <span class="clear-icon" aria-hidden="true">✓</span>
                <span><strong>Tout est à jour</strong><small>Aucun point d’attention dans vos espaces.</small></span>
              </li>
            }
          </ul>
        } @else {
          <span class="collapsed-panel-mark" aria-hidden="true">!</span>
        }
      </aside>

      <main class="dashboard-center">
        <section class="welcome-banner" aria-labelledby="dashboard-title">
          <div class="welcome-copy">
            <span class="eyebrow">ESPACE D’ADMINISTRATION</span>
            <h1 id="dashboard-title">Bonjour {{ prenom() }}, bienvenue sur Mémo</h1>
            <p>Retrouvez en un coup d’œil les indicateurs et les outils de gestion de votre plateforme.</p>
            <span class="welcome-date">{{ dateDuJour }}</span>
          </div>
          <div class="welcome-decoration" aria-hidden="true">
            <img src="assets/pages_design/memo-logo-exact-trans.png" alt="" width="98" height="76" />
          </div>
        </section>

        <section class="stats-grid" aria-label="Indicateurs de la plateforme">
          @for (indicateur of indicateurs(); track indicateur.label) {
            <a class="stat-card" [class]="indicateur.couleur" [routerLink]="indicateur.route">
              <span class="stat-icon" aria-hidden="true">
                @switch (indicateur.couleur) {
                  @case ('schools') {
                    <svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6" /></svg>
                  }
                  @case ('users') {
                    <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4" /><path d="M3 21v-2a6 6 0 0 1 12 0v2m1-14a4 4 0 0 1 0 8m2 1a5 5 0 0 1 3 5" /></svg>
                  }
                  @case ('documents') {
                    <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8m-8 4h8" /></svg>
                  }
                  @default {
                    <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 13h4" /></svg>
                  }
                }
              </span>
              <span class="stat-content">
                <span class="stat-label">{{ indicateur.label }}</span>
                <strong class="stat-value">{{ indicateur.valeur }}</strong>
                <span class="stat-detail">{{ indicateur.detail }}</span>
              </span>
              <span class="stat-arrow" aria-hidden="true">↗</span>
            </a>
          }
        </section>

        <section class="summary-dock" [class.is-collapsed]="!summaryDockOpen()">
          <header class="dock-heading">
            <div>
              <span class="eyebrow">VUE D’ENSEMBLE</span>
              <h2>Résumé de la plateforme</h2>
            </div>
            <button
              type="button"
              class="panel-toggle"
              (click)="summaryDockOpen.update((ouvert) => !ouvert)"
              [attr.aria-expanded]="summaryDockOpen()"
              [attr.aria-controls]="summaryDockOpen() ? 'summary-content' : null"
              [attr.aria-label]="summaryDockOpen() ? 'Réduire le résumé' : 'Déplier le résumé'"
            >
              {{ summaryDockOpen() ? '⌄' : '⌃' }}
            </button>
          </header>
          @if (summaryDockOpen()) {
            <div class="summary-content" id="summary-content">
              @for (indicateur of indicateurs(); track indicateur.label) {
                <a class="summary-item" [routerLink]="indicateur.route">
                  <span class="summary-label">{{ indicateur.label }}</span>
                  <strong>{{ indicateur.valeur }}</strong>
                  <span class="summary-detail">{{ indicateur.detail }}</span>
                </a>
              } @empty {
                <p class="summary-empty">Aucun indicateur n’est disponible pour votre compte.</p>
              }
            </div>
          }
        </section>
      </main>

      <aside class="dashboard-panel shortcuts-panel" [class.is-collapsed]="!shortcutsPanelOpen()">
        <header class="panel-heading">
          @if (shortcutsPanelOpen()) {
            <div>
              <span class="eyebrow">NAVIGATION</span>
              <h2 id="shortcuts-title">Accès rapides</h2>
            </div>
          }
          <button
            type="button"
            class="panel-toggle"
            (click)="shortcutsPanelOpen.update((ouvert) => !ouvert)"
            [attr.aria-expanded]="shortcutsPanelOpen()"
            [attr.aria-controls]="shortcutsPanelOpen() ? 'shortcut-list' : null"
            [attr.aria-label]="shortcutsPanelOpen() ? 'Replier les accès rapides' : 'Déplier les accès rapides'"
            [title]="shortcutsPanelOpen() ? 'Replier' : 'Déplier'"
          >
            {{ shortcutsPanelOpen() ? '›' : '‹' }}
          </button>
        </header>
        @if (shortcutsPanelOpen()) {
          <nav class="shortcut-list" id="shortcut-list" aria-labelledby="shortcuts-title">
            @if (session.aPermission('gerer_ecoles')) {
              <a routerLink="/ecoles"><span class="shortcut-icon schools">⌂</span><span><strong>Gérer les écoles</strong><small>Établissements et statuts</small></span><span class="shortcut-arrow">→</span></a>
            }
            @if (session.aPermission('gerer_utilisateurs')) {
              <a routerLink="/utilisateurs"><span class="shortcut-icon users">♙</span><span><strong>Gérer les utilisateurs</strong><small>Comptes et accès</small></span><span class="shortcut-arrow">→</span></a>
              <a routerLink="/affectations"><span class="shortcut-icon roles">◇</span><span><strong>Gérer les affectations</strong><small>Rôles et permissions</small></span><span class="shortcut-arrow">→</span></a>
            }
            @if (session.aPermission('gerer_roles')) {
              <a routerLink="/roles"><span class="shortcut-icon roles">✳</span><span><strong>Consulter les rôles</strong><small>Permissions par espace</small></span><span class="shortcut-arrow">→</span></a>
            }
            @if (session.aPermission('alimenter')) {
              <a routerLink="/documents"><span class="shortcut-icon documents">▤</span><span><strong>Consulter les documents</strong><small>État du corpus documentaire</small></span><span class="shortcut-arrow">→</span></a>
            }
            @if (session.estAdministrateur()) {
              <a routerLink="/signalements"><span class="shortcut-icon reports">◎</span><span><strong>Examiner les signalements</strong><small>Modération de la plateforme</small></span><span class="shortcut-arrow">→</span></a>
            }
            <a routerLink="/espaces-documentaires"><span class="shortcut-icon documents">▱</span><span><strong>Espaces documentaires</strong><small>Organisation des ressources</small></span><span class="shortcut-arrow">→</span></a>
          </nav>
        } @else {
          <span class="collapsed-panel-mark" aria-hidden="true">↗</span>
        }
      </aside>
    </div>
  `,
  styles: `
    .dashboard-workspace {
      display: grid;
      grid-template-columns: minmax(190px, 0.68fr) minmax(0, 1.7fr) minmax(190px, 0.68fr);
      align-items: stretch;
      gap: 0.9rem;
      max-width: 1440px;
      margin: 0 auto;
    }

    .dashboard-center {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 0.9rem;
    }

    .welcome-banner {
      position: relative;
      isolation: isolate;
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 164px;
      padding: 1.6rem 2rem;
      overflow: hidden;
      border: 1px solid #e5eafb;
      border-radius: 16px;
      background:
        url('/assets/pages_design/waves/wave-clean.png') right bottom / 65% auto no-repeat,
        linear-gradient(112deg, #fff 0%, #f5f7ff 60%, #fff4fa 100%);
    }

    .welcome-copy {
      position: relative;
      z-index: 1;
      max-width: 680px;
    }

    .eyebrow {
      display: block;
      margin-bottom: 0.5rem;
      color: #5466d4;
      font-size: 0.62rem;
      font-weight: 800;
      letter-spacing: 0.13em;
    }

    h1,
    h2,
    p {
      margin: 0;
    }

    h1 {
      color: #14204a;
      font-size: clamp(1.35rem, 2.2vw, 1.8rem);
      font-weight: 800;
      letter-spacing: -0.04em;
      line-height: 1.25;
    }

    .welcome-copy p {
      margin-top: 0.55rem;
      color: #697692;
      font-size: 0.82rem;
    }

    .welcome-date {
      display: inline-block;
      margin-top: 0.8rem;
      color: #929bb0;
      font-size: 0.7rem;
      text-transform: capitalize;
    }

    .welcome-decoration {
      display: grid;
      width: 104px;
      height: 104px;
      flex: 0 0 104px;
      place-items: center;
      margin: 0 5% 0 1rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.55);
      box-shadow: 0 10px 35px rgba(84, 102, 212, 0.12);
      backdrop-filter: blur(8px);

      img {
        object-fit: contain;
      }
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.9rem;
    }

    .stat-card {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-width: 0;
      padding: 1rem;
      border: 1px solid #e8edf5;
      border-radius: 13px;
      background: #fff;
      box-shadow: 0 4px 14px rgba(31, 48, 95, 0.035);
      text-decoration: none;
      transition: transform 0.15s ease, box-shadow 0.15s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(31, 48, 95, 0.08);
      }
    }

    .stat-icon {
      display: grid;
      width: 42px;
      height: 42px;
      flex: 0 0 42px;
      place-items: center;
      border-radius: 50%;
      background: #eef2ff;
      color: #475fe0;

      svg {
        width: 20px;
        height: 20px;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.8;
      }
    }

    .stat-card.users .stat-icon {
      background: #e5f8f1;
      color: #13a77a;
    }

    .stat-card.documents .stat-icon {
      background: #fff0f6;
      color: #dd4b9a;
    }

    .stat-card.reports .stat-icon {
      background: #f2ebff;
      color: #8852dc;
    }

    .stat-content {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .stat-label {
      overflow: hidden;
      color: #73809c;
      font-size: 0.68rem;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .stat-value {
      margin-top: 0.12rem;
      color: #17234b;
      font-size: 1.3rem;
      font-weight: 800;
      line-height: 1.2;
    }

    .stat-detail {
      margin-top: 0.2rem;
      color: #18a77d;
      font-size: 0.63rem;
    }

    .stat-arrow {
      margin-left: auto;
      color: #a2acc1;
      font-size: 0.9rem;
    }

    .dashboard-columns {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(300px, 0.8fr);
      align-items: start;
      gap: 1rem;
    }

    .dashboard-panel {
      min-width: 0;
      padding: 1.2rem;
      border: 1px solid #e8edf5;
      border-radius: 14px;
      background: #fff;
      box-shadow: 0 4px 14px rgba(31, 48, 95, 0.035);
      transition: padding 0.2s ease, width 0.2s ease;
    }

    .panel-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      min-height: 42px;
      margin-bottom: 0.65rem;

      .eyebrow {
        margin-bottom: 0.28rem;
      }
    }

    h2 {
      color: #18234c;
      font-size: 1rem;
      font-weight: 750;
    }

    .panel-icon {
      display: grid;
      width: 30px;
      height: 30px;
      place-items: center;
      border-radius: 50%;
      background: #e8f8f2;
      color: #16a579;
      font-size: 0.8rem;
      font-weight: 800;
    }

    .panel-toggle {
      display: grid;
      width: 30px;
      height: 30px;
      flex: 0 0 30px;
      place-items: center;
      padding: 0;
      border: 1px solid #e9edf5;
      border-radius: 8px;
      background: #fff;
      color: #7885a1;
      font-size: 1.15rem;
      line-height: 1;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;

      &:hover {
        background: #f2f4ff;
        color: #365bd1;
      }

      &:focus-visible {
        outline: 3px solid rgba(37, 99, 235, 0.3);
        outline-offset: 2px;
      }
    }

    .attention-panel,
    .shortcuts-panel {
      min-height: 430px;
      overflow: hidden;
    }

    .attention-panel.is-collapsed,
    .shortcuts-panel.is-collapsed {
      display: flex;
      align-items: center;
      flex-direction: column;
      padding: 0.7rem 0.45rem;
    }

    .attention-panel.is-collapsed .panel-heading,
    .shortcuts-panel.is-collapsed .panel-heading {
      flex-direction: column;
      margin-bottom: 0.25rem;
    }

    .collapsed-panel-mark {
      display: grid;
      width: 30px;
      height: 30px;
      place-items: center;
      margin-top: 0.45rem;
      border-radius: 50%;
      background: #f1f4ff;
      color: #566bd7;
      font-size: 0.8rem;
      font-weight: 800;
    }

    .attention-list,
    .shortcut-list {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .attention-list li,
    .shortcut-list a {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      min-height: 58px;
      border-top: 1px solid #f0f2f7;
    }

    .attention-list li > span:nth-child(2),
    .shortcut-list a > span:nth-child(2) {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 0.22rem;
      min-width: 0;
    }

    .attention-list strong,
    .shortcut-list strong {
      color: #263254;
      font-size: 0.73rem;
      font-weight: 700;
    }

    .attention-list small,
    .shortcut-list small {
      color: #8a94aa;
      font-size: 0.65rem;
    }

    .attention-list a,
    .shortcut-arrow {
      color: #6376d8;
      font-size: 1rem;
      text-decoration: none;
    }

    .attention-dot {
      width: 9px;
      height: 9px;
      flex: 0 0 9px;
      border-radius: 50%;
      background: #6478e8;
    }

    .dot-school { background: #f0a437; }
    .dot-user { background: #8a5de1; }
    .dot-document { background: #e65091; }
    .dot-report { background: #ef774c; }

    .attention-list .all-clear {
      justify-content: flex-start;
      border-top: 0;
    }

    .clear-icon {
      display: grid;
      width: 32px;
      height: 32px;
      flex: 0 0 32px;
      place-items: center;
      border-radius: 50%;
      background: #e8f8f2;
      color: #16a579;
      font-weight: 800;
    }

    .loading-icon {
      background: #eef2ff;
      color: #5266d5;
    }

    .error-icon {
      background: #fff0f0;
      color: #c94747;
    }

    .shortcut-list a {
      color: inherit;
      text-decoration: none;

      &:hover strong {
        color: #315bd1;
      }
    }

    .shortcut-icon {
      display: grid;
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
      place-items: center;
      border-radius: 10px;
      background: #eef2ff;
      color: #4b62d7;
      font-size: 1rem;
      font-weight: 700;
    }

    .shortcut-icon.users { background: #e5f8f1; color: #13a77a; }
    .shortcut-icon.roles { background: #f2ebff; color: #8852dc; }
    .shortcut-icon.documents { background: #fff0f6; color: #dd4b9a; }
    .shortcut-icon.reports { background: #fff4e8; color: #e3912f; }

    .summary-dock {
      position: relative;
      padding: 0.85rem 1rem 1rem;
      border: 1px solid #e2e8f3;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.97);
      box-shadow: 0 8px 26px rgba(38, 52, 98, 0.08);
      backdrop-filter: blur(10px);
    }

    .summary-dock.is-collapsed {
      padding-bottom: 0.85rem;
    }

    .dock-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;

      .eyebrow {
        margin-bottom: 0.2rem;
      }
    }

    .dock-heading h2 {
      color: #18234c;
      font-size: 0.9rem;
      font-weight: 750;
    }

    .summary-content {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 0.65rem;
      margin-top: 0.7rem;
    }

    .summary-item {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 0.18rem;
      padding: 0.55rem 0.65rem;
      border: 1px solid #eef1f7;
      border-radius: 9px;
      background: #fafbfe;
      text-decoration: none;

      &:hover {
        border-color: #d8def6;
        background: #f6f7ff;
      }

      strong {
        color: #17234b;
        font-size: 1rem;
      }
    }

    .summary-label {
      color: #73809c;
      font-size: 0.65rem;
      font-weight: 700;
    }

    .summary-detail {
      color: #18a77d;
      font-size: 0.6rem;
    }

    .summary-empty {
      grid-column: 1 / -1;
      margin: 0;
      color: #8a94aa;
      font-size: 0.72rem;
    }

    @media (max-width: 1050px) {
      .dashboard-workspace {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }

      .dashboard-center {
        grid-column: 1 / -1;
        grid-row: 1;
      }

      .attention-panel,
      .shortcuts-panel {
        min-height: 0;
      }

      .stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 760px) {
      .dashboard-workspace {
        grid-template-columns: 1fr;
      }

      .dashboard-center {
        grid-column: 1;
      }

      .welcome-decoration {
        margin-right: 0;
      }

      .attention-panel.is-collapsed,
      .shortcuts-panel.is-collapsed {
        flex-direction: row;
        justify-content: space-between;
        padding: 0.55rem 0.75rem;
      }

      .attention-panel.is-collapsed .panel-heading,
      .shortcuts-panel.is-collapsed .panel-heading {
        flex-direction: row;
        margin: 0;
      }

      .collapsed-panel-mark {
        display: none;
      }
    }

    @media (max-width: 520px) {
      .welcome-banner {
        min-height: 150px;
        padding: 1.25rem;
      }

      .welcome-decoration {
        position: absolute;
        right: -22px;
        bottom: -18px;
        width: 82px;
        height: 82px;
        opacity: 0.55;
      }

      .welcome-decoration img {
        width: 70px;
      }

      .welcome-copy p {
        max-width: 260px;
        line-height: 1.5;
      }

      .stats-grid {
        gap: 0.6rem;
      }

      .stat-card {
        gap: 0.55rem;
        padding: 0.8rem 0.65rem;
      }

      .stat-icon {
        width: 34px;
        height: 34px;
        flex-basis: 34px;
      }

      .stat-icon svg {
        width: 17px;
        height: 17px;
      }

      .stat-label {
        font-size: 0.62rem;
      }

      .stat-value {
        font-size: 1.1rem;
      }

      .stat-detail {
        font-size: 0.58rem;
      }

      .stat-arrow {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableauDeBordPageComponent implements OnInit {
  protected readonly session = inject(SessionService);
  private readonly api = inject(TableauDeBordApiService);

  protected readonly ecoles = signal<StatistiquesEcolesTableau | null>(null);
  protected readonly utilisateurs = signal<StatistiquesUtilisateursTableau | null>(null);
  protected readonly documents = signal<StatistiquesDocumentsTableau | null>(null);
  protected readonly signalements = signal<StatistiquesSignalementsTableau | null>(null);
  protected readonly attentionPanelOpen = signal(true);
  protected readonly shortcutsPanelOpen = signal(true);
  protected readonly summaryDockOpen = signal(true);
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

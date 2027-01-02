import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SessionService } from '@core/services/session.service';
import { TableauDeBordApiService } from '../services/tableau-de-bord-api.service';
import { TableauDeBordPageComponent } from './tableau-de-bord-page.component';

describe('TableauDeBordPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableauDeBordPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TableauDeBordApiService,
          useValue: {
            statistiquesEcoles: () =>
              of({ total: 8, actives: 7, suspendues: 1, desactivees: 0 }),
            statistiquesUtilisateurs: () =>
              of({ total: 42, actifs: 38, invites: 3, suspendus: 1 }),
            statistiquesDocuments: () =>
              of({ total: 120, disponibles: 115, en_traitement: 4, en_erreur: 1, taille_totale_octets: 0 }),
            statistiquesSignalements: () =>
              of({ total: 2, nouveau: 1, en_cours: 0, traite: 1, rejete: 0 }),
          },
        },
      ],
    }).compileComponents();

    TestBed.inject(SessionService).definirUtilisateur({
      id: 'admin-1',
      email: 'admin@memo.test',
      nom: 'Admin',
      permissions: ['gerer_ecoles', 'gerer_utilisateurs', 'alimenter'],
      estAdminPlateforme: true,
    });
  });

  it('replie puis déplie le panneau de surveillance', () => {
    const fixture = TestBed.createComponent(TableauDeBordPageComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const collapseButton = root.querySelector<HTMLButtonElement>(
      'button[aria-label="Replier le panneau de surveillance"]',
    );
    expect(collapseButton).not.toBeNull();
    expect(root.querySelector('#attention-list')).not.toBeNull();

    collapseButton!.click();
    fixture.detectChanges();
    expect(root.querySelector('#attention-list')).toBeNull();

    root.querySelector<HTMLButtonElement>(
      'button[aria-label="Déplier le panneau de surveillance"]',
    )!.click();
    fixture.detectChanges();
    expect(root.querySelector('#attention-list')).not.toBeNull();
  });

  it('replie les accès rapides et le résumé inférieur sans les supprimer', () => {
    const fixture = TestBed.createComponent(TableauDeBordPageComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#shortcut-list')).not.toBeNull();
    expect(root.querySelector('#summary-content')).not.toBeNull();

    root.querySelector<HTMLButtonElement>(
      'button[aria-label="Replier les accès rapides"]',
    )!.click();
    root.querySelector<HTMLButtonElement>(
      'button[aria-label="Réduire le résumé"]',
    )!.click();
    fixture.detectChanges();

    expect(root.querySelector('#shortcut-list')).toBeNull();
    expect(root.querySelector('#summary-content')).toBeNull();
    expect(root.querySelector('button[aria-label="Déplier les accès rapides"]')).not.toBeNull();
    expect(root.querySelector('button[aria-label="Déplier le résumé"]')).not.toBeNull();
  });
});

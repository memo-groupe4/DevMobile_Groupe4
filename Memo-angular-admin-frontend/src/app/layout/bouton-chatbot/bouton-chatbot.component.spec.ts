import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionService } from '@core/services/session.service';
import { BoutonChatbotComponent } from './bouton-chatbot.component';

@Component({ selector: 'app-hote', imports: [BoutonChatbotComponent], template: '<app-bouton-chatbot />' })
class HoteComponent {}

describe('BoutonChatbotComponent', () => {
  const permissions = signal<string[]>([]);

  const lienSur = async (url: string): Promise<HTMLAnchorElement | null> => {
    const harness = await RouterTestingHarness.create(url);
    return harness.fixture.nativeElement.querySelector('a');
  };

  beforeEach(() => {
    permissions.set(['interroger']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: HoteComponent }]),
        {
          provide: SessionService,
          useValue: { aPermission: (code: string) => permissions().includes(code) },
        },
      ],
    });
  });

  it('mène au chatbot depuis les autres pages', async () => {
    const lien = await lienSur('/documents');
    expect(lien?.getAttribute('href')).toBe('/chatbot');
    expect(lien?.textContent).toContain('Posez une question');
  });

  it('disparaît sur la page du chatbot', async () => {
    expect(await lienSur('/chatbot')).toBeNull();
  });

  it('reste caché sans la permission d’interroger', async () => {
    permissions.set([]);
    expect(await lienSur('/documents')).toBeNull();
  });
});

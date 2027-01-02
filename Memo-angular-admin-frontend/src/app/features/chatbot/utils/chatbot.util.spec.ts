import { lireFlux } from './flux.util';
import { decouperReponse } from './reponse.util';

describe('lireFlux', () => {
  const debut = 'event: debut\ndata: {"conversation_id":"c","message_id":"m"}\n\n';
  const jeton = 'event: jeton\ndata: {"texte":"Bonjour"}\n\n';

  it('attend la fin d’un événement coupé par le réseau', () => {
    const partiel = lireFlux(debut + jeton.slice(0, 20), 0);
    expect(partiel.evenements.map((e) => e.type)).toEqual(['debut']);

    const suite = lireFlux(debut + jeton, partiel.position);
    expect(suite.evenements).toEqual([{ type: 'jeton', donnees: { texte: 'Bonjour' } }]);
    expect(suite.position).toBe((debut + jeton).length);
  });
});

describe('decouperReponse', () => {
  it('sépare le texte, le gras et les renvois aux sources', () => {
    expect(decouperReponse('Le **lundi** [1][2].')).toEqual([
      { type: 'texte', texte: 'Le ' },
      { type: 'gras', texte: 'lundi' },
      { type: 'texte', texte: ' ' },
      { type: 'citation', texte: '[1]', numero: 1 },
      { type: 'citation', texte: '[2]', numero: 2 },
      { type: 'texte', texte: '.' },
    ]);
  });

  it('remplace les puces Markdown', () => {
    expect(decouperReponse('* un\n- deux')[0].texte).toBe('• un\n• deux');
  });
});

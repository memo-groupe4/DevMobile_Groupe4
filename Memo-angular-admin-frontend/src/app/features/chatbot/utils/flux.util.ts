import { EvenementFlux } from '../models/chatbot';

/**
 * Lit les événements complets d'un flux SSE à partir d'une position. Le texte est cumulé : un
 * événement encore incomplet est laissé pour l'appel suivant.
 */
export function lireFlux(
  texte: string,
  depuis: number,
): { evenements: EvenementFlux[]; position: number } {
  const evenements: EvenementFlux[] = [];
  let position = depuis;
  let fin = texte.indexOf('\n\n', position);
  while (fin >= 0) {
    let type = '';
    const donnees: string[] = [];
    for (const ligne of texte.slice(position, fin).split('\n')) {
      if (ligne.startsWith('event:')) type = ligne.slice(6).trim();
      else if (ligne.startsWith('data:')) donnees.push(ligne.slice(5).trimStart());
    }
    if (type && donnees.length) {
      evenements.push({ type, donnees: JSON.parse(donnees.join('\n')) } as EvenementFlux);
    }
    position = fin + 2;
    fin = texte.indexOf('\n\n', position);
  }
  return { evenements, position };
}

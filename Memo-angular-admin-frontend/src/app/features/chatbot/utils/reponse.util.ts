export interface SegmentReponse {
  type: 'texte' | 'gras' | 'citation';
  texte: string;
  /** Numéro de la source, pour une citation. */
  numero?: number;
}

/**
 * Découpe une réponse en texte, passages en gras (**…**) et renvois aux sources ([1]).
 * Les segments sont affichés par interpolation : aucun HTML du modèle n'est interprété.
 */
export function decouperReponse(reponse: string): SegmentReponse[] {
  return reponse
    .replace(/^[ \t]*[*-][ \t]+/gm, '• ')
    .split(/(\*\*[^*\n]+\*\*|\[\d+\])/)
    .filter((partie) => partie !== '')
    .map((partie): SegmentReponse => {
      const citation = /^\[(\d+)\]$/.exec(partie);
      if (citation) return { type: 'citation', texte: partie, numero: Number(citation[1]) };
      if (/^\*\*[^*]+\*\*$/.test(partie)) return { type: 'gras', texte: partie.slice(2, -2) };
      return { type: 'texte', texte: partie };
    });
}

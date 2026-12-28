// Traduction français / anglais. Le français est la langue source : chaque texte sert de clé et
// `en.ts` donne sa version anglaise. Sans dépendance à React Native (le client HTTP l'utilise aussi).
import { EN } from './en';

export type Lang = 'fr' | 'en';
export type Texte = keyof typeof EN;

/** Langue du téléphone : français si le téléphone est en français, anglais sinon. */
export function deviceLang(): Lang {
  return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let lang: Lang = deviceLang();

export const getLang = () => lang;
export function setLang(next: Lang) {
  lang = next;
}

const fill = (text: string, args: readonly unknown[]) =>
  args.length ? text.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)] ?? '')) : text;

/** Texte de l'interface dans la langue affichée ; `{0}`, `{1}`… sont remplacés par les arguments. */
export function tr(fr: Texte, ...args: (string | number)[]): string {
  return fill(lang === 'en' ? EN[fr] : fr, args);
}

// Messages à trous enregistrés ou reçus déjà remplis : on retrouve les valeurs pour les traduire
const MODELES: Texte[] = [
  'Vous avez accès à « {0} ».',
  'L’espace « {0} » n’est plus accessible.',
  '{0} document(s) n’ont pas pu être téléchargés.',
  'Envoi refusé ({0}).',
  'Erreur {0}'
];
const motif = (modele: string) =>
  new RegExp(`^${modele.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+)')}$`);

/**
 * Traduit un message produit ailleurs (services, notifications enregistrées, serveur) au moment
 * de l'afficher. Un texte inconnu est rendu tel quel.
 */
export function tx(text: string): string {
  if (lang === 'fr') return text;
  if (Object.prototype.hasOwnProperty.call(EN, text)) return EN[text as Texte];
  for (const modele of MODELES) {
    const found = motif(modele).exec(text);
    if (found) return fill(EN[modele], found.slice(1));
  }
  return text;
}

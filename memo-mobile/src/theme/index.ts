// Tokens du design system Mémo (identiques au projet Figma)
import type { TextStyle } from 'react-native';

const LIGHT = {
  pInk: '#2F55D4', p600: '#3F6FF0', p500: '#5584FF', p400: '#7A9FFF', p200: '#C9D8FF', p100: '#E6EDFF', p50: '#F3F6FF',
  text: '#1B2150', text2: '#6B7394', text3: '#A0A6BF',
  bg: '#F8F9FD', surface: '#FFFFFF', white: '#FFFFFF', border: '#ECEEF5', track: '#E8ECF5', line: '#D5DAE7',
  segTrack: '#EEF1F8', segOn: '#FFFFFF', switchOff: '#DDE2EE', frame: '#E9ECF5',
  success: '#22B07D', warning: '#F5A524', danger: '#EF4F5F',
  successInk: '#16865F', warningInk: '#B86E00', dangerInk: '#D93848',
  warningSoft: '#FFF6E8', warningLine: '#FBD9A5',
  rose: '#FFECEF', bleu: '#EAF0FF', violet: '#F1EBFF', menthe: '#E6F7F0', orange: '#FFF3E4', cyan: '#E6F8FC', neutre: '#F0F2F7',
  violetInk: '#7A55E0', cyanInk: '#1691B5', roseInk: '#E0475A',
  overlay: 'rgba(27,33,80,0.4)', dark: '#0B0E24', dark2: '#10142E',
  g1: '#22C3F5', g2: '#5584FF', g3: '#9B6BF7', g4: '#F2609B'
};

export type Palette = Record<keyof typeof LIGHT, string>;

// `white` reste blanc dans les deux thèmes (texte sur fond coloré) ; le fond des cartes est `surface`
const DARK: Palette = {
  ...LIGHT,
  pInk: '#A9BFFF', p200: '#34467F', p100: '#253260', p50: '#1A2347',
  text: '#EEF0FA', text2: '#A9B0CC', text3: '#737A99',
  bg: '#0E1124', surface: '#191E37', border: '#2A3050', track: '#2A3050', line: '#3A4166',
  segTrack: '#14182F', segOn: '#323A63', switchOff: '#3A4166', frame: '#070914',
  successInk: '#4FD3A5', warningInk: '#FFC361', dangerInk: '#FF7B88',
  warningSoft: '#33270F', warningLine: '#6B5222',
  rose: '#3A1F2B', bleu: '#1C2A52', violet: '#2A2250', menthe: '#14342C', orange: '#3A2A17', cyan: '#14323D', neutre: '#242943',
  violetInk: '#B9A1FF', cyanInk: '#63C9E6', roseInk: '#FF8696',
  overlay: 'rgba(0,0,0,0.6)'
};

export type Scheme = 'light' | 'dark';

/** Couleurs du thème affiché : l'objet est mis à jour sur place par `applyScheme`. */
export const C: Palette = { ...LIGHT };

let scheme: Scheme = 'light';
let version = 0;

export const isDark = () => scheme === 'dark';

export function applyScheme(next: Scheme) {
  if (next === scheme) return;
  scheme = next;
  version += 1;
  Object.assign(C, next === 'dark' ? DARK : LIGHT);
}

/** Force le recalcul des styles et constantes `themed` (changement de langue). */
export function refreshThemed() {
  version += 1;
}

/**
 * Styles (ou constantes) qui dépendent des couleurs : recalculés à la première lecture après un
 * changement de thème. À utiliser pour tout ce qui lit `C` en dehors d'un composant.
 */
export function themed<T extends object>(build: () => T): T {
  let builtFor = -1;
  let value: T;
  const current = () => {
    if (builtFor !== version) {
      value = build();
      builtFor = version;
    }
    return value;
  };
  return new Proxy({} as T, {
    get: (_, key) => current()[key as keyof T],
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_, key) => {
      const found = Object.getOwnPropertyDescriptor(current(), key);
      return found && { ...found, configurable: true };
    }
  });
}

export const BRAND = [C.g1, C.g2, C.g3, C.g4] as const;

export const FONT = {
  regular: 'PJS-Regular',
  medium: 'PJS-Medium',
  semibold: 'PJS-SemiBold'
} as const;

type W = keyof typeof FONT;
const t = (size: number, lh: number, w: W, ls = 0): TextStyle => ({
  fontFamily: FONT[w], fontSize: size, lineHeight: lh, letterSpacing: (ls / 100) * size
});

export const TYPE = {
  hero: t(52, 58, 'semibold', -2),
  display: t(32, 38, 'semibold', -1),
  h1: t(28, 34, 'semibold', -1),
  brand: t(24, 30, 'semibold', -1),
  h2: t(20, 26, 'semibold', -0.5),
  h3: t(17, 22, 'semibold', -0.5),
  title: t(16, 22, 'semibold', -0.3),
  lead: t(17, 24, 'regular'),
  body: t(15, 22, 'regular'),
  bodyM: t(15, 22, 'medium'),
  caption: t(13, 18, 'regular'),
  captionM: t(13, 18, 'medium'),
  label: t(12, 16, 'medium'),
  tab: t(11, 14, 'medium'),
  micro: t(10, 12, 'semibold', 6),
  chip: t(14, 20, 'medium'),
  button: t(16, 22, 'semibold', -0.2),
  buttonS: t(14, 20, 'semibold')
} as const;
export type TypeName = keyof typeof TYPE;

export const SHADOW = {
  card: '0px 2px 12px rgba(27,33,80,0.06)',
  soft: '0px 1px 4px rgba(27,33,80,0.05)',
  float: '0px 8px 24px rgba(85,132,255,0.25)',
  sheet: '0px -6px 30px rgba(27,33,80,0.12)',
  dialog: '0px 16px 40px rgba(27,33,80,0.18)'
} as const;

export const MARGIN = 20;
export const TAB_SPACE = 112;

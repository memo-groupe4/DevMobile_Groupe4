// Réglages de l'application et espaces choisis pour le hors ligne.
import { dbService } from './db.service';
import { emitChange, useStored } from './store';

export interface Settings {
  wifiOnly: boolean;
  notifDocuments: boolean;
  notifAccess: boolean;
  showExcerpts: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  wifiOnly: false,
  notifDocuments: true,
  notifAccess: true,
  showExcerpts: false
};

/** Choix hors ligne : des espaces entiers, plus des documents ajoutés ou retirés un à un. */
export interface OfflineChoice {
  spaces: string[];
  pinned: { document_id: string; espace_id: string }[];
  excluded: string[];
}

export const EMPTY_CHOICE: OfflineChoice = { spaces: [], pinned: [], excluded: [] };

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await dbService.getValue<Partial<Settings>>('settings')) };
}

export async function setSettings(patch: Partial<Settings>) {
  await dbService.setValue('settings', { ...(await getSettings()), ...patch });
  emitChange();
}

export async function getOfflineChoice(): Promise<OfflineChoice> {
  return { ...EMPTY_CHOICE, ...(await dbService.getValue<OfflineChoice>('offline')) };
}

export async function setOfflineChoice(choice: OfflineChoice) {
  await dbService.setValue('offline', choice);
  emitChange();
}

export type ThemeChoice = 'light' | 'dark' | 'system';

export async function getTheme(): Promise<ThemeChoice> {
  return (await dbService.getValue<ThemeChoice>('theme')) ?? 'light';
}

export async function setTheme(theme: ThemeChoice) {
  await dbService.setValue('theme', theme);
  emitChange();
}

export function useTheme() {
  return useStored<ThemeChoice>(getTheme, 'light');
}

export type LangChoice = 'fr' | 'en' | 'system';

export async function getLanguage(): Promise<LangChoice> {
  return (await dbService.getValue<LangChoice>('lang')) ?? 'system';
}

export async function setLanguage(language: LangChoice) {
  await dbService.setValue('lang', language);
  emitChange();
}

export function useLanguage() {
  return useStored<LangChoice>(getLanguage, 'system');
}

export function useSettings() {
  return useStored(getSettings, DEFAULT_SETTINGS).data;
}

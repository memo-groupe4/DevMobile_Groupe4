// Mise en forme des tailles, dates et types de fichiers.
import type { DocType } from '@/models';
import { getLang, tr } from '@/i18n';

export function formatSize(bytes: number) {
  const en = getLang() === 'en';
  const decimal = (value: number) => (en ? value.toFixed(1) : value.toFixed(1).replace('.', ','));
  if (bytes >= 1024 ** 3) return `${decimal(bytes / 1024 ** 3)} ${en ? 'GB' : 'Go'}`;
  if (bytes >= 1024 ** 2) return `${decimal(bytes / 1024 ** 2)} ${en ? 'MB' : 'Mo'}`;
  return `${Math.max(bytes ? 1 : 0, Math.round(bytes / 1024))} ${en ? 'KB' : 'Ko'}`;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

export function formatTime(iso: string) {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Nombre de jours calendaires écoulés (0 = aujourd'hui). */
export function daysAgo(iso: string) {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((day(new Date()) - day(new Date(iso))) / 86400000);
}

export function formatDay(iso: string) {
  const d = new Date(iso);
  const age = daysAgo(iso);
  if (age === 0) return tr('Aujourd’hui');
  if (age === 1) return tr('Hier');
  return `${two(d.getDate())} ${(getLang() === 'en' ? MONTHS_EN : MONTHS)[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDate(iso: string) {
  return `${formatDay(iso)} • ${formatTime(iso)}`;
}

export function docType(mime: string): DocType {
  if (mime === 'application/pdf') return 'PDF';
  return mime.startsWith('image/') ? 'Image' : 'Doc';
}

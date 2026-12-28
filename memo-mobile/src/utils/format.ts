// Mise en forme des tailles, dates et types de fichiers.
import type { DocType } from '@/models';

export function formatSize(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} Go`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} Mo`;
  return `${Math.max(bytes ? 1 : 0, Math.round(bytes / 1024))} Ko`;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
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
  if (age === 0) return 'Aujourd’hui';
  if (age === 1) return 'Hier';
  return `${two(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDate(iso: string) {
  return `${formatDay(iso)} • ${formatTime(iso)}`;
}

export function docType(mime: string): DocType {
  if (mime === 'application/pdf') return 'PDF';
  return mime.startsWith('image/') ? 'Image' : 'Doc';
}

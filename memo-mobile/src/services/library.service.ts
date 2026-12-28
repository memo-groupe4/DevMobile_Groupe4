// Bibliothèque de documents : catalogue accessible, fichiers téléchargés, recherche hors ligne.
import { api } from '@/api';
import type { DocumentDistant, Espace, Passage } from '@/api/types';
import type { DocumentItem, LocalPassage } from '@/models';
import { dbService, normalize } from './db.service';
import { filesService } from './files.service';
import { getOfflineChoice, setOfflineChoice, type OfflineChoice } from './settings.service';
import { emitChange } from './store';

export type Download = DocumentDistant & { uri: string };

/** Versions présentes sur le téléphone. */
export async function availableOffline() {
  const downloads = await dbService.all<Download>('downloads');
  return new Set(downloads.map((d) => d.version_id));
}

export function isWanted(doc: { document_id: string; espace_id: string }, choice: OfflineChoice) {
  if (choice.excluded.includes(doc.document_id)) return false;
  return choice.spaces.includes(doc.espace_id) || choice.pinned.some((p) => p.document_id === doc.document_id);
}

export const libraryService = {
  async spaces() {
    return (await dbService.getValue<Espace[]>('spaces')) ?? [];
  },

  async documents(): Promise<DocumentItem[]> {
    const [catalogue, downloads, spaces] = await Promise.all([
      dbService.all<DocumentDistant>('catalogue'),
      dbService.all<Download>('downloads'),
      this.spaces()
    ]);
    const local = new Map(downloads.map((d) => [d.document_id, d]));
    const names = new Map(spaces.map((s) => [s.id, s.nom]));
    const known = new Set(catalogue.map((d) => d.document_id));
    // Un document téléchargé reste visible même si le catalogue n'a pas pu être rafraîchi
    const all = [...catalogue, ...downloads.filter((d) => !known.has(d.document_id))];
    return all
      .map((d) => ({
        ...d,
        espace: names.get(d.espace_id) ?? 'Espace',
        uri: local.get(d.document_id)?.version_id === d.version_id ? local.get(d.document_id)!.uri : null,
        horsLigne: local.has(d.document_id)
      }))
      .sort((a, b) => b.mis_a_jour_a.localeCompare(a.mis_a_jour_a));
  },

  async document(documentId: string) {
    return (await this.documents()).find((d) => d.document_id === documentId) ?? null;
  },

  download(documentId: string) {
    return dbService.get<Download>('downloads', documentId);
  },

  /** Enregistre un fichier et son texte (pour la recherche sans réseau). */
  async store(doc: DocumentDistant, url: string) {
    const previous = await this.download(doc.document_id);
    const uri = await filesService.download(url, doc.version_id, doc.nom_fichier, doc.empreinte_sha256);
    const { passages } = await api.passages(doc.version_id);
    await dbService.removeByParent('passages', doc.document_id);
    await dbService.putAll(
      'passages',
      passages.map((p: Passage) => ({
        id: p.id,
        parent: doc.document_id,
        search: normalize(p.contenu),
        data: { ...p, document_id: doc.document_id, version_id: doc.version_id, titre: doc.titre } satisfies LocalPassage
      }))
    );
    await dbService.put('downloads', { id: doc.document_id, data: { ...doc, uri } satisfies Download });
    if (previous && previous.uri !== uri) filesService.remove(previous.uri);
  },

  async erase(documentId: string) {
    const download = await this.download(documentId);
    if (download) filesService.remove(download.uri);
    await dbService.removeByParent('passages', documentId);
    await dbService.remove('downloads', documentId);
  },

  /** Rendre un document disponible hors ligne (téléchargement immédiat). */
  async keepOffline(documentId: string) {
    const doc = await dbService.get<DocumentDistant>('catalogue', documentId);
    if (!doc) throw new Error('Document introuvable.');
    const [ticket] = await api.downloadUrls([doc.version_id]);
    if (!ticket?.url) throw new Error('Ce document n’est plus accessible.');
    await this.store(doc, ticket.url);
    const choice = await getOfflineChoice();
    await setOfflineChoice({
      ...choice,
      excluded: choice.excluded.filter((id) => id !== documentId),
      pinned: choice.spaces.includes(doc.espace_id)
        ? choice.pinned
        : [...choice.pinned.filter((p) => p.document_id !== documentId), { document_id: documentId, espace_id: doc.espace_id }]
    });
  },

  async removeOffline(documentId: string) {
    const download = await this.download(documentId);
    const choice = await getOfflineChoice();
    await this.erase(documentId);
    const inSpace = !!download && choice.spaces.includes(download.espace_id);
    await setOfflineChoice({
      ...choice,
      pinned: choice.pinned.filter((p) => p.document_id !== documentId),
      excluded: inSpace ? [...new Set([...choice.excluded, documentId])] : choice.excluded
    });
    emitChange();
  },

  /** Recherche par mots clés dans les documents téléchargés. */
  searchOffline(query: string) {
    const words = normalize(query).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    return dbService.search<LocalPassage>('passages', words);
  },

  /** Fichier local, ou copie temporaire via une URL signée si le téléphone est en ligne. */
  async openFile(documentId: string, versionId?: string) {
    const local = await this.download(documentId);
    if (local && (!versionId || local.version_id === versionId) && filesService.exists(local.uri)) {
      return { uri: local.uri, type: local.type_mime, title: local.titre, version: local.numero_version };
    }
    const doc = await dbService.get<DocumentDistant>('catalogue', documentId);
    if (!doc || (versionId && doc.version_id !== versionId)) return null;
    const [ticket] = await api.downloadUrls([doc.version_id]);
    if (!ticket?.url) return null;
    const uri = await filesService.downloadTemporary(ticket.url, doc.version_id, doc.nom_fichier);
    return { uri, type: doc.type_mime, title: doc.titre, version: doc.numero_version };
  }
};

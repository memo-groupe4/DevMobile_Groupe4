// Ouvre un document : copie du téléphone si elle existe, sinon URL signée. Quand on vient d'une
// citation, le serveur confirme d'abord que la personne y a toujours accès.
import { useEffect, useState } from 'react';
import { api } from '@/api';
import { filesService } from '@/services/files.service';
import { libraryService } from '@/services/library.service';
import { networkService } from '@/services/network.service';

export type DocumentFile =
  | { status: 'loading' }
  | { status: 'ready'; uri: string; type: string; title: string; version: number | null; outdated: boolean; offline: boolean; excerpt: string | null }
  | { status: 'unavailable'; reason: string };

const REASONS = {
  acces_retire: 'Vous n’avez plus accès à ce document.',
  document_supprime: 'Ce document a été supprimé.',
  document_non_publie: 'Ce document n’est plus publié.'
};

export function useDocumentFile(documentId: string, versionId?: string, passageId?: string) {
  const [file, setFile] = useState<DocumentFile>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const done = (value: DocumentFile) => active && setFile(value);

    const open = async () => {
      const online = await networkService.isOnline();
      // La version demandée fait foi ; sans précision, la version courante du catalogue en ligne
      const current = online && !versionId ? (await libraryService.document(documentId))?.version_id : versionId;

      if (online && passageId) {
        const proof = await api.proof(passageId).catch(() => null);
        if (proof && !proof.disponible) {
          await libraryService.erase(documentId);
          return done({ status: 'unavailable', reason: proof.raison ? REASONS[proof.raison] : 'Source non disponible.' });
        }
        if (proof?.url) {
          const local = await libraryService.download(documentId);
          const sameLocal = local?.version_id === proof.version_id ? await libraryService.openFile(documentId, proof.version_id) : null;
          return done({
            status: 'ready',
            // La visionneuse lit un fichier : on en prend une copie temporaire
            uri: sameLocal?.uri ?? (await filesService.downloadTemporary(proof.url, proof.version_id, proof.nom_fichier ?? '')),
            type: proof.type_mime ?? 'application/pdf',
            title: proof.titre_document ?? 'Document',
            version: proof.numero_version,
            outdated: proof.version_courante === false,
            offline: !!sameLocal,
            excerpt: proof.extrait
          });
        }
      }

      const found = await libraryService.openFile(documentId, current);
      if (!found) {
        return done({
          status: 'unavailable',
          reason: online ? 'Source non disponible : ce document n’est plus accessible.' : 'Ce document n’est pas téléchargé sur ce téléphone.'
        });
      }
      const local = await libraryService.download(documentId);
      done({
        status: 'ready',
        ...found,
        outdated: false,
        offline: local?.uri === found.uri,
        excerpt: null
      });
    };

    setFile({ status: 'loading' });
    open().catch((e: Error) => done({ status: 'unavailable', reason: e.message }));
    return () => {
      active = false;
    };
  }, [documentId, versionId, passageId]);

  return file;
}

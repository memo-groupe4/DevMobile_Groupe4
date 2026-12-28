// Synchronisation au retour du réseau, dans l'ordre conseillé par le contrat d'API (7.6) :
// 1. vider la file d'attente  2. historique  3. espaces et catalogue  4. fichiers hors ligne.
import { useEffect, useState } from 'react';
import { api } from '@/api';
import type { DocumentDistant, Profil, SynchroDocuments } from '@/api/types';
import { dbService } from './db.service';
import { feedService } from './feed.service';
import { historyService } from './history.service';
import { isWanted, libraryService, type Download } from './library.service';
import { networkService } from './network.service';
import { queueService } from './queue.service';
import { filesService } from './files.service';
import { getOfflineChoice, getSettings, setOfflineChoice } from './settings.service';
import { emitChange, subscribe } from './store';

export interface SyncState {
  running: boolean;
  error: string | null;
  lastSync: string | null;
  /** Fichiers restant à télécharger pendant la synchronisation en cours. */
  pending: number;
}

let state: SyncState = { running: false, error: null, lastSync: null, pending: 0 };
let current: Promise<void> | null = null;

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  emitChange();
}

export function useSyncState() {
  const [value, setValue] = useState(state);
  useEffect(() => subscribe(() => setValue(state)), []);
  return value;
}

async function sendQueue() {
  for (;;) {
    const queue = await queueService.list();
    if (!queue.length) return;
    const { resultats } = await api.sendQueue(queue.slice(0, 5));
    for (const r of resultats) {
      if (r.statut_traitement === 'a_reessayer') continue;
      const question = queue.find((q) => q.id_client === r.id_client)?.question ?? '';
      await dbService.remove('queue', r.id_client);
      if (r.message) await historyService.saveExchange(r.message);
      if (r.statut_traitement === 'rejetee') {
        await feedService.add({ type: 'systeme', titre: 'Question non envoyée', message: `${question} — ${r.erreur ?? ''}` });
      } else if (r.message) {
        await feedService.add({
          type: 'reponse',
          titre: r.message.statut === 'refuse_quota' ? 'Question refusée (quota atteint)' : 'Votre réponse est prête',
          message: r.message.question,
          conversationId: r.message.conversation_id
        });
      }
    }
    // Service indisponible : on garde le reste pour la prochaine fois
    if (resultats.some((r) => r.statut_traitement === 'a_reessayer')) return;
  }
}

async function syncHistory() {
  let cursor = (await dbService.getValue<string>('cursor.conversations')) ?? undefined;
  for (;;) {
    const page = await api.syncConversations(cursor);
    await dbService.putAll(
      'conversations',
      page.conversations.filter((c) => !c.supprimee).map((c) => ({ id: c.id, data: c }))
    );
    await historyService.saveMessages(page.messages);
    for (const c of page.conversations.filter((c) => c.supprimee)) await historyService.forget(c.id);
    cursor = page.curseur;
    await dbService.setValue('cursor.conversations', cursor);
    if (!page.encore) return;
  }
}

async function syncCatalogue() {
  const settings = await getSettings();
  const previousSpaces = await libraryService.spaces();
  const spaces = await api.spaces();
  await dbService.setValue('spaces', spaces);

  const firstSync = !(await dbService.getValue('synced.once'));
  const before = await dbService.all<DocumentDistant>('catalogue');
  // Inventaire vide : le serveur renvoie tous les documents accessibles, avec leurs métadonnées
  const all: SynchroDocuments = await api.syncDocuments({ espace_ids: spaces.map((s) => s.id), documents_locaux: [] });
  const catalogue = all.a_telecharger;
  await dbService.clear('catalogue');
  await dbService.putAll('catalogue', catalogue.map((d) => ({ id: d.document_id, data: d })));

  if (firstSync) return;
  if (settings.notifAccess) {
    for (const space of spaces.filter((s) => !previousSpaces.some((p) => p.id === s.id))) {
      await feedService.add({ type: 'espace', titre: 'Nouvel espace accessible', message: `Vous avez accès à « ${space.nom} ».` });
    }
    for (const space of previousSpaces.filter((p) => !spaces.some((s) => s.id === p.id))) {
      await feedService.add({ type: 'acces', titre: 'Accès retiré', message: `L’espace « ${space.nom} » n’est plus accessible.` });
    }
  }
  if (settings.notifDocuments) {
    const known = new Map(before.map((d) => [d.document_id, d.version_id]));
    for (const doc of catalogue) {
      const version = known.get(doc.document_id);
      if (version === doc.version_id) continue;
      await feedService.add({
        type: 'document',
        titre: version ? 'Nouvelle version d’un document' : 'Nouveau document',
        message: doc.titre,
        documentId: doc.document_id
      });
    }
  }
}

async function syncFiles() {
  if (!filesService.supported) return;
  const choice = await getOfflineChoice();
  const downloads = await dbService.all<Download>('downloads');
  const spaceIds = [...new Set([...choice.spaces, ...choice.pinned.map((p) => p.espace_id), ...downloads.map((d) => d.espace_id)])];
  if (!spaceIds.length) return;

  const plan = await api.syncDocuments({
    espace_ids: spaceIds,
    documents_locaux: downloads.map((d) => ({ document_id: d.document_id, version_id: d.version_id })),
    curseur: (await dbService.getValue<string>('cursor.documents')) ?? undefined
  });

  // Effacer d'abord : droit retiré, document supprimé ou dépublié
  for (const removed of plan.a_supprimer) await libraryService.erase(removed.document_id);
  if (plan.espaces_retires.length) {
    await setOfflineChoice({
      ...choice,
      spaces: choice.spaces.filter((id) => !plan.espaces_retires.includes(id)),
      pinned: choice.pinned.filter((p) => !plan.espaces_retires.includes(p.espace_id))
    });
  }
  for (const doc of plan.a_mettre_a_jour) {
    const local = await libraryService.download(doc.document_id);
    if (local) await dbService.put('downloads', { id: doc.document_id, data: { ...doc, uri: local.uri } });
  }

  const wanted = plan.a_telecharger.filter(
    (doc) => isWanted(doc, choice) || downloads.some((d) => d.document_id === doc.document_id)
  );
  const { wifiOnly } = await getSettings();
  if (wanted.length && wifiOnly && !(await networkService.isWifi())) return;

  let remaining = wanted.length;
  let failures = 0;
  setState({ pending: remaining });
  // Les liens ne vivent que 5 minutes : on les demande par petits lots
  for (let i = 0; i < wanted.length; i += 10) {
    const batch = wanted.slice(i, i + 10);
    const tickets = await api.downloadUrls(batch.map((d) => d.version_id));
    for (const doc of batch) {
      const url = tickets.find((t) => t.version_id === doc.version_id)?.url;
      try {
        if (url) await libraryService.store(doc, url);
      } catch (e) {
        failures++;
        console.warn('Téléchargement impossible', doc.titre, e);
      }
      setState({ pending: --remaining });
    }
  }
  // Le curseur n'avance que si tout est arrivé
  if (failures) throw new Error(`${failures} document(s) n’ont pas pu être téléchargés.`);
  await dbService.setValue('cursor.documents', plan.curseur);
}

async function run() {
  if (!(await networkService.isOnline())) return;
  const profile = await dbService.getValue<Profil>('profile');
  if (!profile) return;
  const can = (permission: string) => profile.permissions.includes(permission);

  setState({ running: true, error: null });
  const errors: string[] = [];
  // Chaque étape est indépendante : l'échec de l'une n'empêche pas les suivantes
  const step = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (e) {
      errors.push((e as Error).message);
    }
  };
  if (can('interroger')) await step(sendQueue);
  if (can('consulter_historique')) await step(syncHistory);
  if (can('interroger')) {
    await step(syncCatalogue);
    await step(syncFiles);
  }
  if (!errors.length) await dbService.setValue('synced.once', true);
  setState({
    running: false,
    pending: 0,
    error: errors[0] ?? null,
    lastSync: errors.length ? state.lastSync : new Date().toISOString()
  });
}

/** Lance la synchronisation (une seule à la fois : les appels simultanés attendent la même). */
export function syncNow(): Promise<void> {
  current ??= run().finally(() => {
    current = null;
  });
  return current;
}

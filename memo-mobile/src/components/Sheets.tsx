import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useActionSheet } from '@expo/react-native-action-sheet';
import AppText from './AppText';
import BottomSheetModal from './BottomSheetModal';
import Icon from './Icon';
import { AppButton } from './Buttons';
import { TextArea } from './Inputs';
import { RadioList } from './Selection';
import { FileIcon, StatusPill } from './Status';
import { api, ApiError } from '@/api';
import type { Citation, MotifSignalement } from '@/api/types';
import type { DocumentItem } from '@/models';
import { libraryService } from '@/services/library.service';
import { confirm, notify } from '@/services/notify.service';
import { useStored } from '@/services/store';
import { C, FONT, themed } from '@/theme';

// Fiche de référence : document, version, page et extrait cité
export function ReferenceSheet({ reference, onClose }: { reference: Citation | null; onClose: () => void }) {
  const router = useRouter();
  const { data: download } = useStored(
    async () => (reference ? libraryService.download(reference.document_id) : null),
    null,
    reference?.passage_id ?? ''
  );
  if (!reference) return null;
  const offline = download?.version_id === reference.version_id;

  const open = () => {
    onClose();
    router.navigate({
      pathname: '/viewer/[id]',
      params: {
        id: reference.document_id,
        version: reference.version_id,
        passage: reference.passage_id,
        page: String(reference.page ?? 1),
        zone: reference.zone ? JSON.stringify(reference.zone) : ''
      }
    });
  };

  return (
    <BottomSheetModal visible title={`Référence [${reference.numero}]`} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <FileIcon type="PDF" />
        <View style={{ flex: 1 }}>
          <AppText variant="title">{reference.titre_document}</AppText>
          <AppText variant="caption" color={C.text2}>
            {[reference.numero_version ? `Version ${reference.numero_version}` : null, reference.page ? `Page ${reference.page}` : null]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {!reference.disponible ? <StatusPill type="warning" label="Source non disponible" /> : null}
        {reference.disponible && offline ? <StatusPill type="success" label="Disponible hors ligne" /> : null}
      </View>
      {reference.disponible && reference.extrait ? (
        <>
          <AppText variant="micro" color={C.text3}>EXTRAIT CITÉ</AppText>
          <View style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.p50 }}>
            <View style={{ width: 3, borderRadius: 2, backgroundColor: C.p500 }} />
            <AppText style={{ flex: 1 }}>« {reference.extrait} »</AppText>
          </View>
          <AppButton title={reference.page ? `Ouvrir à la page ${reference.page}` : 'Ouvrir le document'} icon="document-text-outline" onPress={open} />
          <AppButton title="Copier l’extrait" type="secondary" icon="copy-outline" onPress={async () => {
            await Clipboard.setStringAsync(reference.extrait ?? '');
            onClose();
            notify('Extrait copié');
          }} />
        </>
      ) : (
        <AppText color={C.text2}>Ce document n’est plus accessible (droit retiré, document supprimé ou dépublié).</AppText>
      )}
    </BottomSheetModal>
  );
}

const MOTIFS: [MotifSignalement, string][] = [
  ['reponse_fausse', 'La réponse est fausse'],
  ['source_incorrecte', 'La source ne dit pas cela'],
  ['reponse_incomplete', 'Il manque quelque chose'],
  ['document_perime', 'Le document n’est plus à jour'],
  ['inadaptee', 'Contenu inadapté'],
  ['autre', 'Autre (préciser en commentaire)']
];

// Signaler une réponse incorrecte. « messageId » null : la feuille est fermée.
export function ReportSheet({ messageId, onClose }: { messageId: string | null; onClose: () => void }) {
  const [motif, setMotif] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!messageId) return;
    setSending(true);
    try {
      await api.report({ message_id: messageId, motif: MOTIFS[motif][0], commentaire: comment.trim() || undefined });
      notify('Signalement envoyé · merci pour votre retour');
      setComment('');
      onClose();
    } catch (e) {
      const already = e instanceof ApiError && e.status === 409;
      notify(already ? 'Cette réponse est déjà signalée' : (e as Error).message);
      if (already) onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheetModal visible={!!messageId} title="Signaler la réponse" onClose={onClose}>
      <AppText color={C.text2}>Votre retour aide à améliorer la fiabilité de Mémo. Que se passe-t-il ?</AppText>
      <RadioList options={MOTIFS.map(([, label]) => label)} selected={motif} onChange={setMotif} />
      <TextArea value={comment} onChangeText={setComment} placeholder="Précisez le problème (facultatif)…" />
      <AppButton title={sending ? 'Envoi…' : 'Envoyer le signalement'} icon="flag-outline" disabled={sending} onPress={send} />
    </BottomSheetModal>
  );
}

const sheetStyle = themed(() => ({
  textStyle: { fontFamily: FONT.medium, fontSize: 15, color: C.text },
  titleTextStyle: { fontFamily: FONT.semibold, fontSize: 17, color: C.text },
  messageTextStyle: { fontFamily: FONT.regular, fontSize: 13, color: C.text2 },
  containerStyle: { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 8 },
  showSeparators: false
}));

/** Télécharge ou retire un document, avec les messages correspondants. */
export async function toggleOffline(doc: DocumentItem) {
  try {
    if (doc.horsLigne) {
      await libraryService.removeOffline(doc.document_id);
      notify('Document retiré du hors ligne');
    } else {
      notify('Téléchargement en cours…');
      await libraryService.keepOffline(doc.document_id);
      notify('Document disponible hors ligne');
    }
  } catch (e) {
    notify((e as Error).message);
  }
}

// Menu d'actions d'un document (ActionSheet)
export function useDocumentActions() {
  const { showActionSheetWithOptions } = useActionSheet();
  const router = useRouter();
  return (doc: DocumentItem) => {
    const options = ['Ouvrir', 'Détails', doc.horsLigne ? 'Retirer du hors ligne' : 'Rendre disponible hors ligne', 'Annuler'];
    const icons = ['document-text-outline', 'information-circle-outline', 'download-outline', 'close'] as const;
    showActionSheetWithOptions(
      {
        title: doc.titre,
        options,
        cancelButtonIndex: 3,
        icons: icons.map((n) => <Icon key={n} name={n} size={22} color={C.text} />),
        ...sheetStyle
      },
      (selectedIndex?: number) => {
        if (selectedIndex === 0) router.navigate({ pathname: '/viewer/[id]', params: { id: doc.document_id } });
        if (selectedIndex === 1) router.navigate({ pathname: '/details/[id]', params: { id: doc.document_id } });
        if (selectedIndex === 2) toggleOffline(doc);
      }
    );
  };
}

// Choix de la source d'import (fichiers, galerie, appareil photo)
export function useImportActions(onPick: (source: 'fichiers' | 'galerie' | 'camera') => void) {
  const { showActionSheetWithOptions } = useActionSheet();
  return () => {
    const options = ['Fichiers (PDF)', 'Galerie (JPEG, PNG, HEIC)', 'Appareil photo', 'Annuler'];
    const icons = ['folder-outline', 'image-outline', 'camera-outline', 'close'] as const;
    showActionSheetWithOptions(
      {
        title: 'Importer un document',
        message: 'Le document sera analysé (OCR, indexation) puis ajouté à l’espace choisi.',
        options,
        cancelButtonIndex: 3,
        icons: icons.map((n) => <Icon key={n} name={n} size={22} color={C.text} />),
        ...sheetStyle
      },
      (selectedIndex?: number) => {
        if (selectedIndex === 0) onPick('fichiers');
        if (selectedIndex === 1) onPick('galerie');
        if (selectedIndex === 2) onPick('camera');
      }
    );
  };
}

export function confirmDelete(titre: string, message: string, onConfirm: () => void) {
  confirm(titre, message, 'Supprimer', onConfirm);
}

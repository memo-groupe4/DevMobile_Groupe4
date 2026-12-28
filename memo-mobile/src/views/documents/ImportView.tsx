import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Card, Divider } from '@/components/Cards';
import { TextField } from '@/components/Inputs';
import { BackHeader, Screen, SectionLabel } from '@/components/Layout';
import { RadioList } from '@/components/Selection';
import { FileIcon, Note, ProcessingStepper, StatusPill } from '@/components/Status';
import { api } from '@/api';
import type { EtatTraitement } from '@/api/types';
import { libraryService } from '@/services/library.service';
import { notify } from '@/services/notify.service';
import { useStored } from '@/services/store';
import { syncNow } from '@/services/sync.service';
import { uploadDocument } from '@/services/upload.service';
import { C } from '@/theme';
import { tr, tx } from '@/i18n';

/** Étape affichée selon l'état renvoyé par le serveur. */
const STEP: Record<EtatTraitement, number> = { en_attente: 1, ocr: 1, segmentation: 2, indexation: 3, disponible: 5, erreur: 1 };

// Import : choix de l'espace, envoi, puis suivi du traitement (OCR, segmentation, indexation)
export default function ImportView() {
  const router = useRouter();
  const { uri, name = 'document.pdf', mime = 'application/pdf' } = useLocalSearchParams<{ uri?: string; name?: string; mime?: string }>();
  const { data: spaces } = useStored(() => libraryService.spaces(), []);
  const [space, setSpace] = useState(0);
  const [title, setTitle] = useState(name.replace(/\.[^.]+$/, ''));
  const [sending, setSending] = useState(false);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [state, setState] = useState<EtatTraitement>('en_attente');
  const [error, setError] = useState('');
  const isImage = mime.startsWith('image/');
  const finished = state === 'disponible' || state === 'erreur';

  const send = async () => {
    const target = spaces[space];
    if (!uri || !target) return;
    setSending(true);
    setError('');
    try {
      const doc = await uploadDocument({ uri, name, mimeType: mime }, target.id, title.trim() || name);
      setDocumentId(doc.id);
      setState(doc.version_courante?.etat ?? 'en_attente');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  // Suit le traitement fait par le serveur
  useEffect(() => {
    if (!documentId || finished) return;
    const timer = setInterval(async () => {
      try {
        const doc = await api.document(documentId);
        const next = doc.version_courante?.etat ?? 'en_attente';
        setState(next);
        if (next === 'erreur') setError(doc.version_courante?.derniere_erreur ?? tr('Le traitement a échoué.'));
        if (next === 'disponible') {
          notify(tr('Document disponible pour Mémo'));
          syncNow();
        }
      } catch {
        // réseau coupé : on réessaie au prochain tour
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [documentId, finished]);

  return (
    <Screen gap={16} footer={documentId ? <AppButton title={tr('Retour à mes documents')} type="secondary" onPress={() => router.navigate('/documents')} />
      : <AppButton title={sending ? tr('Envoi en cours…') : tr('Envoyer le document')} icon="cloud-upload-outline" disabled={sending || !uri || !spaces.length} onPress={send} />}>
      <BackHeader title={!documentId ? tr('Importer un document') : finished ? tr('Import terminé') : tr('Traitement en cours')} />
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <FileIcon type={isImage ? 'Image' : 'PDF'} />
          <View style={{ flex: 1 }}>
            <AppText variant="title" numberOfLines={1}>{name}</AppText>
            <AppText variant="caption" color={C.text2}>{tr('Espace : {0}', spaces[space]?.nom ?? '—')}</AppText>
          </View>
        </View>
        {documentId ? (
          <>
            {state === 'disponible' ? <StatusPill type="success" label={tr('Disponible pour vos questions')} /> : null}
            <Divider />
            <ProcessingStepper step={STEP[state]} error={state === 'erreur'} />
          </>
        ) : null}
      </Card>
      {error ? <Note icon="alert-circle-outline" warn>{tx(error)}</Note> : null}
      {!documentId ? (
        <>
          <SectionLabel>{tr('Titre')}</SectionLabel>
          <TextField value={title} onChangeText={setTitle} placeholder={tr('Titre du document')} />
          <SectionLabel>{tr('Espace de destination')}</SectionLabel>
          {spaces.length ? <RadioList options={spaces.map((s) => s.nom)} selected={space} onChange={setSpace} />
            : <Note>{tr('Aucun espace accessible. Synchronisez vos données puis réessayez.')}</Note>}
        </>
      ) : (
        <Note>{tr('Vous pouvez quitter cet écran : le traitement continue sur le serveur.')}</Note>
      )}
    </Screen>
  );
}

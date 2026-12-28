import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Card, Divider, Group, ListItem } from '@/components/Cards';
import { BackHeader, Screen } from '@/components/Layout';
import { toggleOffline } from '@/components/Sheets';
import { EmptyState, FileIcon, SpaceBadge } from '@/components/Status';
import { libraryService } from '@/services/library.service';
import { useStored } from '@/services/store';
import { C } from '@/theme';
import { docType, formatDate, formatSize } from '@/utils/format';
import { tr } from '@/i18n';

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, gap: 12 }}>
      <AppText variant="caption" color={C.text2}>{label}</AppText>
      {typeof children === 'string' ? <AppText variant="captionM" style={{ flexShrink: 1 }}>{children}</AppText> : children}
    </View>
  );
}

// Détail d'un document : métadonnées, disponibilité hors ligne
export default function DetailsView() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: doc, loading } = useStored(() => libraryService.document(id), null, id);

  if (!doc) {
    return (
      <Screen gap={16}>
        <BackHeader title={tr('Détails du document')} />
        {!loading ? <EmptyState icon="document-outline" title={tr('Document introuvable')} description={tr('Il n’est plus accessible.')} /> : null}
      </Screen>
    );
  }

  return (
    <Screen gap={16}>
      <BackHeader title={tr('Détails du document')} />
      <Card row>
        <FileIcon type={docType(doc.type_mime)} />
        <View style={{ flex: 1 }}>
          <AppText variant="h3">{doc.titre}</AppText>
          <AppText variant="caption" color={C.text2}>{docType(doc.type_mime)} · {formatSize(doc.taille_octets)}</AppText>
        </View>
      </Card>
      {doc.description ? <Card><AppText color={C.text2}>{doc.description}</AppText></Card> : null}
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <Meta label={tr('Auteur')}>{doc.auteur ?? '—'}</Meta>
        <Divider />
        <Meta label={tr('Mis à jour')}>{formatDate(doc.mis_a_jour_a)}</Meta>
        <Divider />
        <Meta label={tr('Version')}>{`v${doc.numero_version}`}</Meta>
        <Divider />
        <Meta label={tr('Étiquettes')}>{doc.tags.join(', ') || '—'}</Meta>
        <Divider />
        <Meta label={tr('Espace')}><SpaceBadge espace={doc.espace} /></Meta>
      </Card>
      <Group>
        <ListItem title={tr('Disponible hors ligne')} icon="download-outline" description={formatSize(doc.taille_octets)}
          toggle={doc.horsLigne} onToggle={() => toggleOffline(doc)} />
      </Group>
      <AppButton title={tr('Questionner ce document')} icon="chatbubble-ellipses-outline" onPress={() => router.navigate({ pathname: '/chat', params: { q: tr('Que contient le document « {0} » ?', doc.titre) } })} />
      <AppButton title={tr('Ouvrir le document')} type="secondary" icon="document-text-outline" onPress={() => router.navigate({ pathname: '/viewer/[id]', params: { id: doc.document_id } })} />
    </Screen>
  );
}

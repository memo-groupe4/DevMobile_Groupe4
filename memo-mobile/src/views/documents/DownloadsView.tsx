import { useRouter } from 'expo-router';
import { DocumentCard, Group, ListItem } from '@/components/Cards';
import { BackHeader, Screen, SectionLabel } from '@/components/Layout';
import { useDocumentActions } from '@/components/Sheets';
import { EmptyState, StorageMeter } from '@/components/Status';
import { filesService } from '@/services/files.service';
import { libraryService } from '@/services/library.service';
import { queueService } from '@/services/queue.service';
import { getOfflineChoice } from '@/services/settings.service';
import { useStored } from '@/services/store';
import { useSyncState } from '@/services/sync.service';
import { formatDate, formatSize } from '@/utils/format';
import { tr } from '@/i18n';

// Documents disponibles sans connexion
export default function DownloadsView() {
  const router = useRouter();
  const sync = useSyncState();
  const { data: items } = useStored(() => libraryService.documents(), []);
  const { data: choice } = useStored(async () => (await getOfflineChoice()).spaces.length, 0);
  const { data: waiting } = useStored(async () => (await queueService.list()).length, 0);
  const offline = items.filter((d) => d.horsLigne);
  const openActions = useDocumentActions();
  const used = offline.reduce((sum, d) => sum + d.taille_octets, 0);

  return (
    <Screen gap={16}>
      <BackHeader title={tr('Mes Téléchargements')} subtitle={sync.pending ? tr('Téléchargement en cours : {0} restant(s)', sync.pending) : tr('Disponibles sans connexion')} />
      <StorageMeter used={used} free={filesService.freeSpace()} count={offline.length} />
      <Group>
        <ListItem title={tr('Espaces hors ligne')} icon="layers-outline" description={tr('{0} espace(s) sélectionné(s)', choice)} onPress={() => router.navigate('/spaces')} />
        <ListItem title={tr('File d’attente')} icon="file-tray-outline" description={tr('{0} question(s) en attente', waiting)} onPress={() => router.navigate('/queue')} />
      </Group>
      <SectionLabel>{tr('Documents téléchargés · {0}', offline.length)}</SectionLabel>
      {offline.length === 0 ? (
        <EmptyState icon="download-outline" title={tr('Aucun document téléchargé')} description={tr('Choisissez des espaces, ou utilisez le menu d’un document.')} />
      ) : null}
      {offline.map((d) => (
        <DocumentCard key={d.document_id} doc={d} details={`${formatDate(d.mis_a_jour_a)} • ${formatSize(d.taille_octets)}`}
          onPress={() => router.navigate({ pathname: '/viewer/[id]', params: { id: d.document_id } })}
          onMenu={() => openActions(d)} />
      ))}
    </Screen>
  );
}

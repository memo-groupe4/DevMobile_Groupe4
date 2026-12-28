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
      <BackHeader title="Mes Téléchargements" subtitle={sync.pending ? `Téléchargement en cours : ${sync.pending} restant(s)` : 'Disponibles sans connexion'} />
      <StorageMeter used={used} free={filesService.freeSpace()} count={offline.length} />
      <Group>
        <ListItem title="Espaces hors ligne" icon="layers-outline" description={`${choice} espace(s) sélectionné(s)`} onPress={() => router.navigate('/spaces')} />
        <ListItem title="File d’attente" icon="file-tray-outline" description={`${waiting} question(s) en attente`} onPress={() => router.navigate('/queue')} />
      </Group>
      <SectionLabel>{`Documents téléchargés · ${offline.length}`}</SectionLabel>
      {offline.length === 0 ? (
        <EmptyState icon="download-outline" title="Aucun document téléchargé" description="Choisissez des espaces, ou utilisez le menu d’un document." />
      ) : null}
      {offline.map((d) => (
        <DocumentCard key={d.document_id} doc={d} details={`${formatDate(d.mis_a_jour_a)} • ${formatSize(d.taille_octets)}`}
          onPress={() => router.navigate({ pathname: '/viewer/[id]', params: { id: d.document_id } })}
          onMenu={() => openActions(d)} />
      ))}
    </Screen>
  );
}

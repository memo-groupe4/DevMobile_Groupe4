import { View } from 'react-native';
import AppText from '@/components/AppText';
import { AppButton, IconButton } from '@/components/Buttons';
import { Card } from '@/components/Cards';
import { BackHeader, Screen, SectionLabel } from '@/components/Layout';
import { EmptyState, IconTile, Note, OfflineBanner, StatusPill } from '@/components/Status';
import { networkService, useOnline } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { queueService } from '@/services/queue.service';
import { useStored } from '@/services/store';
import { syncNow, useSyncState } from '@/services/sync.service';
import { C } from '@/theme';
import { formatDate } from '@/utils/format';
import { tr } from '@/i18n';

// Questions posées sans connexion, envoyées au retour du réseau
export default function QueueView() {
  const online = useOnline();
  const sync = useSyncState();
  const { data: items } = useStored(() => queueService.list(), []);

  const remove = async (id: string) => {
    await queueService.remove(id);
    notify(tr('Question retirée de la file d’attente'));
  };

  const sendNow = async () => {
    if (!(await networkService.isOnline())) return notify(tr('Toujours hors ligne · nouvel essai automatique'));
    await syncNow();
    const left = (await queueService.list()).length;
    notify(left ? tr('Service indisponible · les questions restent en file') : tr('Questions envoyées · réponses dans l’historique'));
  };

  return (
    <Screen gap={14} footer={items.length ? <AppButton title={sync.running ? tr('Envoi…') : tr('Envoyer maintenant')} type="secondary" icon="refresh-outline" disabled={sync.running} onPress={sendNow} /> : undefined}>
      <BackHeader title={tr('File d’attente')} subtitle={tr(items.length > 1 ? '{0} questions en attente' : '{0} question en attente', items.length)} />
      {!online ? <OfflineBanner /> : null}
      <SectionLabel>{tr('Questions en attente')}</SectionLabel>
      {items.length === 0 ? <EmptyState icon="file-tray-outline" title={tr('Aucune question en attente')} description={tr('Les questions posées sans connexion apparaîtront ici.')} /> : null}
      {items.map((q) => (
        <Card key={q.id_client}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <IconTile icon="time-outline" bg={C.orange} color={C.warningInk} size={40} radius={12} iconSize={20} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="title">{q.question}</AppText>
              <AppText variant="caption" color={C.text2}>{tr('Posée · {0}', q.pose_a ? formatDate(q.pose_a) : '')}</AppText>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <StatusPill type="warning" label={tr('En attente d’envoi')} />
            <View style={{ flex: 1 }} />
            <IconButton icon="trash-outline" variant="clear" size={40} onPress={() => remove(q.id_client)} />
          </View>
        </Card>
      ))}
      <Note>{tr('Les questions partent automatiquement au retour du réseau. Le quota et vos droits sont ceux du moment de l’envoi.')}</Note>
    </Screen>
  );
}

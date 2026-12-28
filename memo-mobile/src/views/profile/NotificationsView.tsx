import { useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { NotificationCard } from '@/components/Cards';
import Icon from '@/components/Icon';
import { AppHeader, PageTitle, Screen } from '@/components/Layout';
import { FilterChips } from '@/components/Selection';
import { EmptyState } from '@/components/Status';
import type { NotificationItem, NotifType } from '@/models';
import { feedService, useNotifications } from '@/services/feed.service';
import { notify } from '@/services/notify.service';
import { syncNow, useSyncState } from '@/services/sync.service';
import { C } from '@/theme';
import { tr } from '@/i18n';

const GROUPES: NotifType[][] = [[], ['reponse', 'systeme'], ['document'], ['espace', 'acces']];

// Notifications : réponses, documents, espaces (déduites de la synchronisation)
export default function NotificationsView() {
  const router = useRouter();
  const items = useNotifications();
  const sync = useSyncState();
  const [filtre, setFiltre] = useState(0);
  const unread = items.filter((n) => n.nonLu).length;
  const shown = filtre === 0 ? items : items.filter((n) => GROUPES[filtre].includes(n.type));

  const open = async (n: NotificationItem) => {
    await feedService.markRead([n]);
    if (n.type === 'reponse' && n.conversationId) router.navigate({ pathname: '/chat', params: { id: n.conversationId } });
    else if (n.type === 'document' && n.documentId) router.navigate({ pathname: '/viewer/[id]', params: { id: n.documentId } });
    else if (n.type === 'espace' || n.type === 'acces') router.navigate('/workspace');
  };

  const count = (i: number) => (i === 0 ? items.length : items.filter((n) => GROUPES[i].includes(n.type)).length);

  return (
    <Screen tabs gap={18} refreshControl={<RefreshControl refreshing={sync.running} onRefresh={syncNow} />}>
      <AppHeader action="time-outline" onAction={() => router.navigate('/history')} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <PageTitle title={tr('Notifications')} subtitle={tr('Restez informé des dernières activités liées à votre compte.')} />
        </View>
        <View style={{ width: 60, height: 56 }}>
          <View style={{ position: 'absolute', left: 8, top: 10 }}><Icon name="notifications" size={42} color={C.p500} /></View>
          {unread > 0 ? (
            <View style={{ position: 'absolute', right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: C.danger, borderWidth: 2, borderColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
              <AppText variant="tab" color={C.white}>{unread}</AppText>
            </View>
          ) : null}
        </View>
      </View>
      <FilterChips
        chips={[{ label: tr('Toutes ({0})', count(0)) }, { label: tr('Réponses ({0})', count(1)), icon: 'chatbubble-ellipses-outline' }, { label: tr('Documents ({0})', count(2)), icon: 'document-text-outline' }, { label: tr('Espaces ({0})', count(3)), icon: 'people-outline' }]}
        selected={filtre}
        onChange={setFiltre}
      />
      {shown.length === 0 ? <EmptyState icon="notifications-outline" title={tr('Aucune notification')} description={tr('Les nouveaux documents et les réponses en attente apparaîtront ici.')} /> : null}
      {shown.map((n) => <NotificationCard key={n.id} notif={n} onPress={() => open(n)} />)}
      {unread > 0 ? (
        <Pressable
          onPress={async () => { await feedService.markRead(items); notify(tr('Toutes les notifications sont lues')); }}
          style={{ height: 48, borderRadius: 100, backgroundColor: C.p50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <AppText variant="buttonS" color={C.pInk}>{tr('Tout marquer comme lu')}</AppText>
          <Icon name="checkmark" size={18} color={C.pInk} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

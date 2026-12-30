import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { Card, ConversationCard } from '@/components/Cards';
import { SearchBar } from '@/components/Inputs';
import { AppHeader, PageTitle, Screen } from '@/components/Layout';
import { confirmDelete } from '@/components/Sheets';
import { FilterChips, Segmented } from '@/components/Selection';
import { EmptyState, IconTile, StatusPill } from '@/components/Status';
import { normalize } from '@/services/db.service';
import { historyService } from '@/services/history.service';
import { networkService } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { useStored } from '@/services/store';
import { syncNow } from '@/services/sync.service';
import { PERMISSIONS, useProfile } from '@/services/auth.service';
import { C } from '@/theme';
import { daysAgo, formatDate } from '@/utils/format';
import { tr, tx } from '@/i18n';

const PERIODES = [{ label: 'Tous' }, { label: 'Aujourd’hui' }, { label: 'Cette semaine' }, { label: 'Ce mois' }];
const MAX_DAYS = [Infinity, 0, 6, 30];

// Historique des conversations et réponses sauvegardées
export default function HistoryView() {
  const router = useRouter();
  const { can } = useProfile();
  const [tab, setTab] = useState(0);
  const [periode, setPeriode] = useState(0);
  const [search, setSearch] = useState('');
  const { data: conversations } = useStored(() => historyService.conversations(), []);
  const { data: saved } = useStored(() => historyService.saved(), []);

  const filtre = (texte: string) => normalize(texte).includes(normalize(search));
  const convs = conversations.filter((c) => filtre(`${c.titre} ${c.apercu}`) && daysAgo(c.mis_a_jour_a) <= MAX_DAYS[periode]);

  const remove = async (ids: string[]) => {
    if (!(await networkService.isOnline())) return notify(tr('La suppression nécessite une connexion'));
    try {
      for (const id of ids) await historyService.delete(id);
      notify(ids.length > 1 ? tr('Historique effacé') : tr('Conversation supprimée'));
    } catch (e) {
      notify((e as Error).message);
    }
    syncNow();
  };

  const clearHistory = () =>
    confirmDelete(tr('Effacer l’historique ?'), tr('Toutes vos conversations seront supprimées de cet appareil et de votre compte.'),
      () => remove(conversations.map((c) => c.id)));

  return (
    <Screen gap={18}>
      <AppHeader action={conversations.length ? 'trash-outline' : undefined} onAction={clearHistory} />
      <PageTitle title={tr('Historique')} subtitle={tr('Retrouvez vos anciennes conversations avec Mémo.')} />
      <SearchBar placeholder={tab === 0 ? tr('Rechercher dans l’historique…') : tr('Rechercher une réponse…')} value={search} onChangeText={setSearch} />
      <Segmented options={[tr('Conversations'), tr('Sauvegardées')]} selected={tab} onChange={setTab} />
      {tab === 0 ? (
        <>
          <FilterChips chips={PERIODES.map((p) => ({ label: tx(p.label) }))} selected={periode} onChange={setPeriode} />
          {!can(PERMISSIONS.history) ? (
            <EmptyState icon="lock-closed-outline" title={tr('Historique non autorisé')} description={tr('Votre rôle ne permet pas de consulter l’historique.')} />
          ) : convs.length === 0 ? (
            <EmptyState icon="chatbubbles-outline" title={tr('Aucune conversation')} description={tr('Posez une question à Mémo depuis l’accueil.')} />
          ) : (
            convs.map((c) => (
              <ConversationCard key={c.id} conv={c}
                onPress={() => router.navigate({ pathname: '/chat', params: { id: c.id } })}
                onLongPress={() => confirmDelete(tr('Supprimer cette conversation ?'), c.titre, () => remove([c.id]))} />
            ))
          )}
        </>
      ) : saved.length === 0 ? (
        <EmptyState icon="bookmark-outline" title={tr('Aucune réponse enregistrée')} description={tr('Enregistrez une réponse pour la retrouver ici.')} />
      ) : (
        saved.filter((s) => filtre(s.message.question)).map((s) => (
          <Card key={s.message.id} onPress={() => router.navigate({ pathname: '/chat', params: { id: s.message.conversation_id } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconTile icon="bookmark-outline" bg={s.offline ? C.bleu : C.orange} color={s.offline ? C.p500 : C.warningInk} size={40} radius={12} iconSize={20} />
              <View style={{ flex: 1 }}>
                <AppText variant="title">{s.message.question}</AppText>
                <AppText variant="caption" color={C.text2}>{tr('Enregistrée · {0}', formatDate(s.savedAt))}</AppText>
              </View>
            </View>
            <AppText variant="caption" color={C.text2} numberOfLines={2}>{tx(s.message.reponse ?? '')}</AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <StatusPill type={s.offline ? 'success' : 'warning'} label={s.offline ? tr('Disponible hors ligne') : tr('Sources à télécharger')} />
              <AppText variant="label" color={C.text3}>{tr(s.message.citations.length > 1 ? '{0} références' : '{0} référence', s.message.citations.length)}</AppText>
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { Card, LastConversationCard, SuggestedQuestion } from '@/components/Cards';
import Icon from '@/components/Icon';
import { ChatInput, SearchBar } from '@/components/Inputs';
import { AppHeader, Screen, SectionLabel } from '@/components/Layout';
import { IconTile, Note, OfflineBanner } from '@/components/Status';
import { api } from '@/api';
import type { Quota } from '@/api/types';
import { PERMISSIONS, useProfile } from '@/services/auth.service';
import { historyService } from '@/services/history.service';
import { useOnline } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { queueService } from '@/services/queue.service';
import { useStored } from '@/services/store';
import { syncNow, useSyncState } from '@/services/sync.service';
import { C } from '@/theme';
import { formatDate, formatDay } from '@/utils/format';

const SUGGESTIONS = [
  { question: 'Quelles sont les dates des examens ?', icone: 'calendar-outline' },
  { question: 'Que dit le règlement intérieur sur les absences ?', icone: 'document-text-outline' },
  { question: 'Quelles sont les procédures d’inscription ?', icone: 'school-outline' }
] as const;

// Accueil : poser une question, reprendre la dernière conversation, questions suggérées.
// Sans connexion, la question est placée dans la file d'attente.
export default function HomeView() {
  const router = useRouter();
  const online = useOnline();
  const { profile, can } = useProfile();
  const sync = useSyncState();
  const [question, setQuestion] = useState('');
  const { data: last } = useStored(async () => (await historyService.conversations())[0] ?? null, null);
  const { data: quota } = useStored<Quota | null>(
    async () => (online ? api.quota().catch(() => null) : null),
    null,
    `${online}`
  );

  const ask = (q: string) => {
    const texte = q.trim();
    if (texte.length < 3) return;
    setQuestion('');
    router.navigate({ pathname: '/chat', params: { q: texte } });
  };

  const queueQuestion = async () => {
    const texte = question.trim();
    if (texte.length < 3) return notify('La question doit contenir au moins 3 caractères.');
    await queueService.add(texte);
    setQuestion('');
    notify('Question ajoutée à la file d’attente');
  };

  const canAsk = can(PERMISSIONS.ask);

  return (
    <Screen tabs gap={22} refreshControl={<RefreshControl refreshing={sync.running} onRefresh={syncNow} />}>
      <AppHeader action="time-outline" onAction={() => router.navigate('/history')} />
      {!online ? <OfflineBanner /> : null}
      {sync.error ? <Note icon="cloud-offline-outline" warn>Synchronisation incomplète : {sync.error}</Note> : null}
      <View style={{ gap: 8 }}>
        <AppText variant="display">Bonjour {profile?.prenom || profile?.nom || ''},</AppText>
        <AppText variant="lead" color={C.text2}>
          {online ? 'Posez une question à Mémo et trouvez rapidement ce que vous cherchez.' : 'Vos contenus téléchargés restent consultables. Vos questions partiront au retour du réseau.'}
        </AppText>
      </View>
      {!canAsk ? (
        <Note icon="lock-closed-outline">Votre rôle ne permet pas encore de poser des questions. Contactez votre établissement.</Note>
      ) : online ? (
        <SearchBar placeholder="Tapez votre question…" value={question} onChangeText={setQuestion} onSubmit={() => ask(question)} withSend />
      ) : (
        <ChatInput value={question} onChangeText={setQuestion} onSend={queueQuestion} offline />
      )}
      {quota && !quota.exempte && !quota.illimite && quota.restantes !== null ? (
        <AppText variant="caption" color={C.text2}>
          {quota.restantes} question{quota.restantes > 1 ? 's' : ''} restante{quota.restantes > 1 ? 's' : ''} ce mois-ci · renouvellement le {formatDay(quota.reinitialisation)}
        </AppText>
      ) : null}
      {!online ? <SectionLabel>Disponible hors ligne</SectionLabel> : null}
      {last ? (
        <LastConversationCard
          question={last.titre}
          date={formatDate(last.mis_a_jour_a)}
          onPress={() => router.navigate({ pathname: '/chat', params: { id: last.id } })}
          onHistory={() => router.navigate('/history')}
        />
      ) : null}
      {online && canAsk ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="sparkles" size={22} color={C.p500} />
            <AppText variant="h3">Questions suggérées</AppText>
          </View>
          {SUGGESTIONS.map((s) => (
            <SuggestedQuestion key={s.question} question={s.question} icon={s.icone} onPress={() => ask(s.question)} />
          ))}
        </View>
      ) : !online ? (
        <View style={{ gap: 10 }}>
          <Card row onPress={() => router.navigate('/downloads')}>
            <IconTile icon="download-outline" size={40} radius={12} iconSize={20} />
            <View style={{ flex: 1 }}>
              <AppText variant="title">Documents hors ligne</AppText>
              <AppText variant="caption" color={C.text2}>Consultables sans connexion</AppText>
            </View>
            <Icon name="chevron-forward" size={18} color={C.text3} />
          </Card>
          <Card row onPress={() => router.navigate('/queue')}>
            <IconTile icon="file-tray-outline" bg={C.orange} color={C.warningInk} size={40} radius={12} iconSize={20} />
            <View style={{ flex: 1 }}>
              <AppText variant="title">File d’attente</AppText>
              <AppText variant="caption" color={C.text2}>Questions à envoyer au retour du réseau</AppText>
            </View>
            <Icon name="chevron-forward" size={18} color={C.text3} />
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { AssistantBubble, NoticeBubble, TypingBubble, UserBubble } from '@/components/Chat';
import { ChatInput } from '@/components/Inputs';
import { BackHeader, Screen } from '@/components/Layout';
import { ReferenceSheet, ReportSheet } from '@/components/Sheets';
import { OfflineBanner, StatusPill } from '@/components/Status';
import type { Citation, Message } from '@/api/types';
import { historyService } from '@/services/history.service';
import { useOnline } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { useSettings } from '@/services/settings.service';
import { useStored } from '@/services/store';
import { C } from '@/theme';
import { formatDay } from '@/utils/format';
import { useChat } from '@/viewmodels/useChat';
import { tr } from '@/i18n';

// Conversation avec l'assistant : réponses sourcées, citations, actions
export default function ChatView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const { q, id } = useLocalSearchParams<{ q?: string; id?: string }>();
  const { messages, queued, pending, send, stop } = useChat(id);
  const [input, setInput] = useState('');
  const [reference, setReference] = useState<Citation | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const { showExcerpts } = useSettings();
  const { data: saved } = useStored(async () => new Set((await historyService.saved()).map((s) => s.message.id)), new Set<string>());
  const listRef = useRef<FlatList<Message>>(null);
  const asked = useRef(false);
  const title = messages[0]?.question ?? pending?.question ?? queued[0]?.question ?? q ?? tr('Nouvelle conversation');

  const submit = async (text: string) => {
    setInput('');
    // Envoi impossible : on rend le texte à la personne
    if (!(await send(text))) setInput(text);
  };

  useEffect(() => {
    if (q && !asked.current) {
      asked.current = true;
      submit(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = async (m: Message) => {
    await Clipboard.setStringAsync(m.reponse ?? '');
    notify(tr('Réponse copiée'));
  };
  const save = async (m: Message) => {
    notify((await historyService.toggleSaved(m)) ? tr('Réponse enregistrée') : tr('Réponse retirée des enregistrements'));
  };
  const share = (m: Message) => {
    const sources = m.citations.map((c) => `[${c.numero}] ${c.titre_document}${c.page ? `, p. ${c.page}` : ''}`).join('\n');
    Share.share({ message: `${m.question}\n\n${m.reponse}\n\n${sources}\n— ${tr('Réponse de Mémo')}` });
  };

  const answer = (m: Message) => {
    if (m.statut === 'en_cours') return <AppText variant="caption" color={C.text2}>{tr('Réponse en préparation…')}</AppText>;
    if (m.statut === 'sans_preuve') {
      return (
        <NoticeBubble title={tr('Preuves insuffisantes')} message={m}>
          <AppButton title={tr('Reformuler')} type="secondary" small icon="pencil-outline" full={false} onPress={() => setInput(m.question)} />
          <AppButton title={tr('Rechercher dans le corpus')} type="secondary" small icon="search-outline" full={false}
            onPress={() => router.navigate({ pathname: '/search', params: { q: m.question } })} />
        </NoticeBubble>
      );
    }
    if (m.statut === 'refuse_quota') return <NoticeBubble title={tr('Quota de questions atteint')} message={m} />;
    if (m.statut === 'erreur' || (m.statut === 'interrompu' && !m.reponse)) {
      return (
        <NoticeBubble title={tr('Réponse non obtenue')} message={m}>
          <AppButton title={tr('Réessayer')} type="secondary" small icon="refresh-outline" full={false} disabled={!!pending} onPress={() => submit(m.question)} />
        </NoticeBubble>
      );
    }
    return (
      <AssistantBubble
        message={m}
        saved={saved.has(m.id)}
        showExcerpts={showExcerpts}
        onReference={setReference}
        onCopy={() => copy(m)}
        onSave={() => save(m)}
        onShare={() => share(m)}
        onReport={() => (online ? setReport(m.id) : notify(tr('Le signalement nécessite une connexion')))}
      />
    );
  };

  return (
    <Screen scroll={false} gap={12} contentStyle={{ paddingBottom: 0 }}>
      <BackHeader title={title} subtitle={tr('Réponses tirées de vos documents autorisés')} />
      {!online ? <OfflineBanner message={tr('Vous êtes hors ligne · vos questions seront envoyées plus tard')} /> : null}
      {/* Android plein écran : la fenêtre n'est plus redimensionnée par le clavier, on compense comme sur iOS */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={insets.top + 8}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item, index }) => (
            <View style={{ gap: 16 }}>
              {index === 0 || formatDay(messages[index - 1].cree_a) !== formatDay(item.cree_a) ? (
                <View style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12, borderRadius: 100, backgroundColor: C.segTrack }}>
                  <AppText variant="label" color={C.text2}>{formatDay(item.cree_a)}</AppText>
                </View>
              ) : null}
              <UserBubble text={item.question} />
              {answer(item)}
            </View>
          )}
          ListFooterComponent={
            <View style={{ gap: 16 }}>
              {queued.map((item) => (
                <View key={item.id_client} style={{ gap: 6, alignItems: 'flex-end' }}>
                  <UserBubble text={item.question} />
                  <StatusPill type="warning" label={tr('En attente de connexion')} style={{ alignSelf: 'flex-end' }} />
                </View>
              ))}
              {pending ? (
                <>
                  <UserBubble text={pending.question} />
                  <TypingBubble stage={pending.stage} text={pending.text} />
                </>
              ) : null}
            </View>
          }
        />
        <View style={{ paddingBottom: 12 }}>
          <ChatInput value={input} onChangeText={setInput} onSend={() => submit(input)} offline={!online} onStop={pending ? stop : undefined} />
        </View>
      </KeyboardAvoidingView>
      <ReferenceSheet reference={reference} onClose={() => setReference(null)} />
      <ReportSheet messageId={report} onClose={() => setReport(null)} />
    </Screen>
  );
}

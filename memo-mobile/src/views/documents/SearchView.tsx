import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { IconButton } from '@/components/Buttons';
import { Card } from '@/components/Cards';
import Icon from '@/components/Icon';
import { SearchBar } from '@/components/Inputs';
import { Screen, SectionLabel } from '@/components/Layout';
import { Segmented } from '@/components/Selection';
import { FileIcon, Note, StatusPill } from '@/components/Status';
import { api } from '@/api';
import type { Zone } from '@/api/types';
import { dbService, normalize } from '@/services/db.service';
import { libraryService } from '@/services/library.service';
import { useOnline } from '@/services/network.service';
import { useStored } from '@/services/store';
import { C } from '@/theme';
import { docType } from '@/utils/format';
import { tr, tx } from '@/i18n';

interface Hit {
  id: string;
  document_id: string;
  version_id: string;
  titre: string;
  page: number | null;
  zone: Zone | null;
  texte: string;
  similarite: number | null;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <AppText numberOfLines={5}>{text}</AppText>;
  const start = Math.max(0, i - 120);
  return (
    <AppText numberOfLines={5}>
      {start > 0 ? '…' : ''}{text.slice(start, i)}
      <AppText variant="title" color={C.pInk}>{text.slice(i, i + q.length)}</AppText>
      {text.slice(i + q.length)}
    </AppText>
  );
}

// Recherche dans les documents : sémantique et par mots clés en ligne (serveur), par mots clés
// dans les documents téléchargés hors ligne
export default function SearchView() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [mode, setMode] = useState(0);
  const [hits, setHits] = useState<Hit[]>([]);
  const [state, setState] = useState<{ loading: boolean; message: string | null; done: boolean }>({ loading: false, message: null, done: false });
  const { data: documents } = useStored(() => libraryService.documents(), []);
  const { data: recent } = useStored(async () => (await dbService.getValue<string[]>('search.recent')) ?? [], []);
  const request = useRef(0);

  const search = async () => {
    const q = query.trim();
    if (q.length < 3) {
      setHits([]);
      setState({ loading: false, message: null, done: false });
      return;
    }
    const current = ++request.current;
    setState({ loading: true, message: null, done: false });
    try {
      let next: Hit[];
      let message: string | null = null;
      if (online) {
        const res = await api.search({ question: q.slice(0, 1000), limite: 15 });
        message = res.message;
        next = res.passages.map((p) => ({ id: p.id, document_id: p.document_id, version_id: p.version_id, titre: p.titre_document, page: p.page, zone: p.zone, texte: p.extrait, similarite: p.similarite }));
      } else {
        const res = await libraryService.searchOffline(q);
        next = res.map((p) => ({ id: p.id, document_id: p.document_id, version_id: p.version_id, titre: p.titre, page: p.page, zone: p.zone, texte: p.contenu, similarite: null }));
      }
      if (current !== request.current) return;
      setHits(next);
      setState({ loading: false, message, done: true });
      await dbService.setValue('search.recent', [q, ...recent.filter((r) => r !== q)].slice(0, 5));
    } catch (e) {
      if (current !== request.current) return;
      setHits([]);
      setState({ loading: false, message: (e as Error).message, done: true });
    }
  };

  // Attend une pause dans la saisie avant d'interroger (limite de débit du serveur)
  useEffect(() => {
    const timer = setTimeout(search, online ? 900 : 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, online]);

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const docs = documents.filter((d) => {
    const hay = normalize(`${d.titre} ${d.auteur ?? ''} ${d.tags.join(' ')}`);
    return words.every((w) => hay.includes(w));
  });

  const open = (h: Hit) =>
    router.navigate({
      pathname: '/viewer/[id]',
      params: { id: h.document_id, version: h.version_id, passage: h.id, page: String(h.page ?? 1), zone: h.zone ? JSON.stringify(h.zone) : '' }
    });

  return (
    <Screen gap={16}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton icon="chevron-back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <SearchBar placeholder={tr('Rechercher dans vos documents…')} value={query} onChangeText={setQuery} autoFocus />
        </View>
      </View>
      <Segmented options={[tr('Passages'), tr('Documents')]} selected={mode} onChange={setMode} />
      {!online ? <Note icon="cloud-offline-outline" warn>{tr('Hors ligne : recherche par mots clés dans les documents téléchargés.')}</Note> : null}
      {mode === 0 ? (
        <>
          {state.loading ? <ActivityIndicator color={C.p500} /> : null}
          {state.done ? <SectionLabel>{tr(hits.length > 1 ? '{0} passages trouvés' : '{0} passage trouvé', hits.length)}</SectionLabel> : null}
          {state.message ? <Note>{tx(state.message)}</Note> : null}
          {hits.map((h) => (
            <Card key={h.id} onPress={() => open(h)} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <FileIcon type="PDF" small />
                <AppText variant="captionM" style={{ flex: 1 }} numberOfLines={1}>{h.titre}</AppText>
                {h.page ? <AppText variant="label" color={C.text3}>p. {h.page}</AppText> : null}
              </View>
              <Highlight text={h.texte} query={query} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {h.similarite !== null ? <StatusPill type="neutral" label={tr('Proximité {0} %', Math.round(h.similarite * 100))} /> : null}
                <View style={{ flex: 1 }} />
                <AppText variant="captionM" color={C.pInk}>{tr('Ouvrir')}</AppText>
                <Icon name="chevron-forward" size={16} color={C.pInk} />
              </View>
            </Card>
          ))}
        </>
      ) : (
        docs.map((d) => (
          <Card key={d.document_id} row onPress={() => router.navigate({ pathname: '/viewer/[id]', params: { id: d.document_id } })}>
            <FileIcon type={docType(d.type_mime)} small />
            <AppText variant="title" style={{ flex: 1 }} numberOfLines={1}>{d.titre}</AppText>
            <Icon name="chevron-forward" size={18} color={C.text3} />
          </Card>
        ))
      )}
      {recent.length ? <SectionLabel>{tr('Recherches récentes')}</SectionLabel> : null}
      {recent.map((r) => (
        <Pressable key={r} onPress={() => setQuery(r)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <Icon name="time-outline" size={18} color={C.text3} />
          <AppText color={C.text2}>{r}</AppText>
        </Pressable>
      ))}
    </Screen>
  );
}

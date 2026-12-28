import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { IconButton } from '@/components/Buttons';
import Icon, { type IconName } from '@/components/Icon';
import { Screen } from '@/components/Layout';
import { toggleOffline, useDocumentActions } from '@/components/Sheets';
import { EmptyState, FileIcon, Note } from '@/components/Status';
import type { Zone } from '@/api/types';
import { libraryService } from '@/services/library.service';
import { useStored } from '@/services/store';
import { C, SHADOW, themed } from '@/theme';
import { docType } from '@/utils/format';
import { useDocumentFile } from '@/viewmodels/useDocumentFile';
import { imageHtml, pdfHtml } from './viewer/html';
import { loadPdfjs, readBase64 } from './viewer/source';
import type { ViewerEvent, ViewerHandle } from './viewer/types';
import ViewerFrame from './viewer/ViewerFrame';
import { tx, tr } from '@/i18n';

const CHUNK = 512 * 1024;

function BarAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.barItem}>
      <Icon name={icon} size={22} color={C.pInk} />
      <AppText variant="tab" center>{label}</AppText>
    </Pressable>
  );
}

function parseZone(value?: string): Zone | null {
  try {
    return value ? (JSON.parse(value) as Zone) : null;
  } catch {
    return null;
  }
}

// Visionneuse de document (PDF ou image) avec la zone citée surlignée
export default function ViewerView() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; version?: string; passage?: string; page?: string; zone?: string }>();
  const file = useDocumentFile(params.id, params.version || undefined, params.passage || undefined);
  const { data: doc } = useStored(() => libraryService.document(params.id), null, params.id);
  const openActions = useDocumentActions();
  const frame = useRef<ViewerHandle>(null);
  const [html, setHtml] = useState('');
  const [page, setPage] = useState({ page: 1, pages: 0 });
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState('');

  const uri = file.status === 'ready' ? file.uri : '';
  const type = file.status === 'ready' ? file.type : '';
  const isImage = type.startsWith('image/');
  // HEIC n'est pas lisible par le moteur web d'Android : on le dit plutôt que d'afficher du vide
  const unsupported = type === 'image/heic';

  useEffect(() => {
    let active = true;
    setHtml('');
    setError('');
    setPage({ page: 1, pages: 0 });
    if (!uri || unsupported) return;
    (isImage ? Promise.resolve(imageHtml()) : loadPdfjs().then(([lib, worker]) => pdfHtml(lib, worker)))
      .then((value) => active && setHtml(value))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [uri, isImage, unsupported]);

  const onEvent = useCallback(
    async (event: ViewerEvent) => {
      if (event.type === 'error') return setError(event.message);
      if (event.type === 'page') return setPage({ page: event.page, pages: event.pages });
      try {
        // La page est prête : envoi du fichier par morceaux, puis affichage
        const data = await readBase64(uri);
        for (let i = 0; i < data.length; i += CHUNK) frame.current?.call('chunk', data.slice(i, i + CHUNK));
        frame.current?.call('open', Number(params.page) || 1, parseZone(params.zone), type);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [uri, type, params.page, params.zone]
  );

  const changeZoom = (value: number) => {
    const next = Math.min(3, Math.max(1, value));
    setZoom(next);
    frame.current?.call('zoom', next);
  };

  const title = file.status === 'ready' ? file.title : (doc?.titre ?? tr('Document'));
  const cited = !!params.passage;

  return (
    <Screen scroll={false} gap={12} footer={file.status === 'ready' && doc ? (
      <View style={styles.bar}>
        <BarAction icon={doc.horsLigne ? 'checkmark-circle-outline' : 'download-outline'} label={doc.horsLigne ? tr('Hors ligne') : tr('Télécharger')} onPress={() => toggleOffline(doc)} />
        <View style={styles.sep} />
        <BarAction icon="information-circle-outline" label={tr('Détails')} onPress={() => router.navigate({ pathname: '/details/[id]', params: { id: doc.document_id } })} />
        <View style={styles.sep} />
        <BarAction icon="chatbubble-ellipses-outline" label={tr('Questionner')} onPress={() => router.navigate({ pathname: '/chat', params: { q: tr('Que contient le document « {0} » ?', doc.titre) } })} />
      </View>
    ) : undefined}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" onPress={() => router.back()} />
        <FileIcon type={docType(type)} small />
        <View style={{ flex: 1 }}>
          <AppText variant="title" numberOfLines={1}>{title}</AppText>
          {file.status === 'ready' ? (
            <AppText variant="caption" color={C.text2}>
              {[file.version ? tr('Version {0}', file.version) : null, file.offline ? tr('Sur ce téléphone') : tr('En ligne')].filter(Boolean).join(' · ')}
            </AppText>
          ) : null}
        </View>
        {doc ? <IconButton icon="ellipsis-horizontal" onPress={() => openActions(doc)} /> : null}
      </View>

      {file.status === 'unavailable' ? (
        <EmptyState icon="alert-circle-outline" title={tr('Source non disponible')} description={tx(file.reason)} />
      ) : (
        <>
          {file.status === 'ready' && file.outdated ? (
            <Note icon="time-outline" warn>{tr('Vous consultez la version citée. Une version plus récente existe.')}</Note>
          ) : null}
          {file.status === 'ready' && cited ? (
            <View style={styles.cited}>
              <Icon name="chatbox-ellipses-outline" size={16} color={C.pInk} />
              <AppText variant="label" color={C.pInk} style={{ flex: 1 }} numberOfLines={3}>
                {tr('Passage cité')}{params.page ? ` · page ${params.page}` : ''}{file.excerpt ? ` : « ${file.excerpt} »` : ''}
              </AppText>
            </View>
          ) : null}
          {unsupported ? (
            <EmptyState icon="image-outline" title={tr('Image HEIC')} description={tr('Ce format ne peut pas être affiché ici.')} />
          ) : null}
          {error ? <Note icon="alert-circle-outline" warn>{tx(error)}</Note> : null}
          {!unsupported ? (
            <>
              <View style={styles.toolbar}>
                {!isImage && page.pages ? (
                  <>
                    <IconButton icon="chevron-back" size={40} onPress={() => frame.current?.call('go', page.page - 1)} />
                    <View style={styles.pagePill}><AppText variant="captionM">{page.page} / {page.pages}</AppText></View>
                    <IconButton icon="chevron-forward" size={40} onPress={() => frame.current?.call('go', page.page + 1)} />
                  </>
                ) : null}
                <View style={{ flex: 1 }} />
                <IconButton icon="remove-outline" size={40} onPress={() => changeZoom(zoom - 0.5)} />
                <IconButton icon="add-outline" size={40} onPress={() => changeZoom(zoom + 0.5)} />
              </View>
              <View style={styles.frame}>
                {html ? <ViewerFrame key={uri} ref={frame} html={html} onEvent={onEvent} /> : null}
                {!error && !page.pages ? <ActivityIndicator color={C.p500} size="large" style={StyleSheet.absoluteFill} /> : null}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pagePill: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 100, backgroundColor: C.frame },
  cited: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.p50 },
  frame: { flex: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: C.frame },
  bar: { flexDirection: 'row', alignItems: 'center', height: 72, paddingHorizontal: 10, borderRadius: 24, backgroundColor: C.surface, boxShadow: SHADOW.card },
  barItem: { flex: 1, alignItems: 'center', gap: 4 },
  sep: { width: 1, height: 32, backgroundColor: C.border }
}));

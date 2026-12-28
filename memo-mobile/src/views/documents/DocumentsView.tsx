import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import AppText from '@/components/AppText';
import BottomSheetModal from '@/components/BottomSheetModal';
import { AppButton, Fab, IconButton } from '@/components/Buttons';
import { DocumentCard } from '@/components/Cards';
import Icon from '@/components/Icon';
import { SearchBar } from '@/components/Inputs';
import { AppHeader, PageTitle, Screen, SectionLabel } from '@/components/Layout';
import { useDocumentActions, useImportActions } from '@/components/Sheets';
import { FilterChips, RadioList } from '@/components/Selection';
import { IconTile } from '@/components/Status';
import type { DocumentItem } from '@/models';
import { PERMISSIONS, useProfile } from '@/services/auth.service';
import { libraryService } from '@/services/library.service';
import { useOnline } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { useStored } from '@/services/store';
import { syncNow, useSyncState } from '@/services/sync.service';
import { mimeFromName } from '@/services/upload.service';
import { C, MARGIN, SHADOW, TAB_SPACE } from '@/theme';
import { daysAgo, docType } from '@/utils/format';
import { tx, tr } from '@/i18n';

const TYPES = [
  { label: 'Tous' }, { label: 'PDF', icon: 'document-text-outline' as const }, { label: 'Images', icon: 'image-outline' as const }
];
const PERIODS = ['Toutes les dates', '7 derniers jours', '30 derniers jours'];
const MAX_DAYS = [Infinity, 6, 29];

// Liste des documents accessibles à l'utilisateur
export default function DocumentsView() {
  const router = useRouter();
  const online = useOnline();
  const sync = useSyncState();
  const { can } = useProfile();
  const { data: items, loading } = useStored(() => libraryService.documents(), []);
  const [type, setType] = useState(0);
  const [filters, setFilters] = useState(false);
  const [space, setSpace] = useState(0);
  const [date, setDate] = useState(0);
  const [offlineOnly, setOfflineOnly] = useState(false);
  const openActions = useDocumentActions();
  const spaces = [tr('Tous les espaces'), ...new Set(items.map((d) => d.espace))];

  const toImport = (uri: string, name: string, mime?: string) =>
    router.navigate({ pathname: '/import', params: { uri, name, mime: mime ?? mimeFromName(name) } });

  const openImport = useImportActions(async (source) => {
    if (!online) return notify(tr('L’import nécessite une connexion'));
    if (source === 'camera') return router.navigate('/scan');
    if (source === 'fichiers') {
      const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
      if (!res.canceled) toImport(res.assets[0].uri, res.assets[0].name, res.assets[0].mimeType);
    } else {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (!res.canceled) {
        const asset = res.assets[0];
        toImport(asset.uri, asset.fileName ?? 'image.jpg', asset.mimeType);
      }
    }
  });

  const docs = items.filter((d) => {
    if (offlineOnly && !d.horsLigne) return false;
    if (space > 0 && d.espace !== spaces[space]) return false;
    if (daysAgo(d.mis_a_jour_a) > MAX_DAYS[date]) return false;
    if (type === 1) return docType(d.type_mime) === 'PDF';
    if (type === 2) return docType(d.type_mime) === 'Image';
    return true;
  });

  const open = (d: DocumentItem) => {
    if (!online && !d.uri) router.navigate('/unavailable');
    else router.navigate({ pathname: '/viewer/[id]', params: { id: d.document_id } });
  };

  return (
    <Screen tabs scroll={false} contentStyle={{ paddingHorizontal: 0, paddingBottom: 0 }}>
      <FlatList
        data={docs}
        keyExtractor={(d) => d.document_id}
        refreshControl={<RefreshControl refreshing={sync.running} onRefresh={syncNow} />}
        contentContainerStyle={{ paddingHorizontal: MARGIN, paddingBottom: TAB_SPACE + 20, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 18, marginBottom: 6 }}>
            <AppHeader
              right={
                <Pressable onPress={() => router.navigate('/downloads')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingLeft: 6, paddingRight: 16, borderRadius: 100, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, boxShadow: SHADOW.card }}>
                  <IconTile icon="download-outline" size={36} iconSize={18} />
                  <AppText variant="label">{tr('Mes\nTéléchargements')}</AppText>
                </Pressable>
              }
            />
            <PageTitle title={tr('Mes Documents')} subtitle={tr('Retrouvez et interrogez vos documents à tout moment.')} />
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <SearchBar placeholder={tr('Rechercher un document…')} onPress={() => router.navigate('/search')} />
              </View>
              <IconButton icon="options-outline" onPress={() => setFilters(true)} />
            </View>
            <FilterChips chips={TYPES.map((c) => ({ ...c, label: tx(c.label) }))} selected={type} onChange={setType} />
          </View>
        }
        ListEmptyComponent={
          <AppText color={C.text2} center>
            {loading || sync.running ? tr('Chargement…') : items.length ? tr('Aucun document pour ce filtre.') : tr('Aucun document accessible pour le moment.')}
          </AppText>
        }
        renderItem={({ item }) => <DocumentCard doc={item} onPress={() => open(item)} onMenu={() => openActions(item)} />}
      />
      {can(PERMISSIONS.upload) ? <Fab onPress={openImport} /> : null}

      <BottomSheetModal visible={filters} title={tr('Filtrer les documents')} onClose={() => setFilters(false)}>
        <SectionLabel>{tr('Espace')}</SectionLabel>
        <RadioList options={spaces} selected={space} onChange={setSpace} />
        <SectionLabel>{tr('Dernière mise à jour')}</SectionLabel>
        <RadioList options={PERIODS.map(tx)} selected={date} onChange={setDate} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.border }}>
          <Icon name="download-outline" size={20} color={C.pInk} />
          <AppText variant="bodyM" style={{ flex: 1 }}>{tr('Uniquement hors ligne')}</AppText>
          <Switch value={offlineOnly} onValueChange={setOfflineOnly} trackColor={{ false: C.switchOff, true: C.p500 }} thumbColor={C.white} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <AppButton title={tr('Réinitialiser')} type="secondary" style={{ flex: 1 }} onPress={() => { setOfflineOnly(false); setDate(0); setSpace(0); setType(0); }} />
          <AppButton title={tr('Appliquer')} style={{ flex: 1 }} onPress={() => setFilters(false)} />
        </View>
      </BottomSheetModal>
    </Screen>
  );
}

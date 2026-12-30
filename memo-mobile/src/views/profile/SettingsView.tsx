import { View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { Group, ListItem } from '@/components/Cards';
import { BackHeader, Screen, SectionLabel } from '@/components/Layout';
import { Segmented } from '@/components/Selection';
import { IconTile } from '@/components/Status';
import { libraryService } from '@/services/library.service';
import { setLanguage, setSettings, setTheme, useLanguage, useSettings, useTheme, type LangChoice, type ThemeChoice } from '@/services/settings.service';
import { useStored } from '@/services/store';
import { syncNow } from '@/services/sync.service';
import { C } from '@/theme';
import { formatSize } from '@/utils/format';
import { tr } from '@/i18n';

const THEMES: ThemeChoice[] = ['light', 'dark', 'system'];
const LANGUAGES: LangChoice[] = ['fr', 'en', 'system'];

// Paramètres de l'application (enregistrés sur le téléphone)
export default function SettingsView() {
  const router = useRouter();
  const settings = useSettings();
  const { data: theme } = useTheme();
  const { data: language } = useLanguage();
  const { data: offline } = useStored(async () => (await libraryService.documents()).filter((d) => d.horsLigne), []);
  const used = offline.reduce((sum, d) => sum + d.taille_octets, 0);

  return (
    <Screen gap={12}>
      <BackHeader title={tr('Paramètres')} />
      <SectionLabel>{tr('Général')}</SectionLabel>
      <Group>
        <View style={{ padding: 16, gap: 12, backgroundColor: C.surface }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconTile icon="sunny-outline" size={40} radius={12} iconSize={20} />
            <AppText variant="bodyM">{tr('Apparence')}</AppText>
          </View>
          <Segmented options={[tr('Clair'), tr('Sombre'), tr('Système')]} selected={THEMES.indexOf(theme)} onChange={(i) => setTheme(THEMES[i])} />
        </View>
        <View style={{ padding: 16, gap: 12, backgroundColor: C.surface }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconTile icon="language-outline" size={40} radius={12} iconSize={20} />
            <AppText variant="bodyM">{tr('Langue')}</AppText>
          </View>
          <Segmented options={['Français', 'English', tr('Système')]} selected={LANGUAGES.indexOf(language)} onChange={(i) => setLanguage(LANGUAGES[i])} />
        </View>
      </Group>
      <SectionLabel>{tr('Hors ligne')}</SectionLabel>
      <Group>
        <ListItem title={tr('Télécharger uniquement en Wi-Fi')} icon="wifi-outline" toggle={settings.wifiOnly}
          onToggle={async (value) => { await setSettings({ wifiOnly: value }); if (!value) syncNow(); }} />
        <ListItem title={tr('Gérer le stockage')} icon="server-outline" description={tr('{0} document(s) · {1}', offline.length, formatSize(used))} onPress={() => router.navigate('/downloads')} />
      </Group>
      <SectionLabel>{tr('Notifications dans l’application')}</SectionLabel>
      <Group>
        <ListItem title={tr('Nouveaux documents')} icon="document-attach-outline" toggle={settings.notifDocuments} onToggle={(value) => setSettings({ notifDocuments: value })} />
        <ListItem title={tr('Changements d’accès')} icon="people-outline" toggle={settings.notifAccess} onToggle={(value) => setSettings({ notifAccess: value })} />
      </Group>
      <SectionLabel>{tr('Assistant')}</SectionLabel>
      <Group>
        <ListItem title={tr('Afficher les extraits sous les réponses')} icon="chatbox-ellipses-outline" toggle={settings.showExcerpts} onToggle={(value) => setSettings({ showExcerpts: value })} />
      </Group>
    </Screen>
  );
}

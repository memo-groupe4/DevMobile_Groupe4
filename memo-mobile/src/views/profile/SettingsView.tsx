import { useRouter } from 'expo-router';
import { Group, ListItem } from '@/components/Cards';
import { BackHeader, Screen, SectionLabel } from '@/components/Layout';
import { libraryService } from '@/services/library.service';
import { setSettings, useSettings } from '@/services/settings.service';
import { useStored } from '@/services/store';
import { syncNow } from '@/services/sync.service';
import { formatSize } from '@/utils/format';

// Paramètres de l'application (enregistrés sur le téléphone)
export default function SettingsView() {
  const router = useRouter();
  const settings = useSettings();
  const { data: offline } = useStored(async () => (await libraryService.documents()).filter((d) => d.horsLigne), []);
  const used = offline.reduce((sum, d) => sum + d.taille_octets, 0);

  return (
    <Screen gap={12}>
      <BackHeader title="Paramètres" />
      <SectionLabel>Hors ligne</SectionLabel>
      <Group>
        <ListItem title="Télécharger uniquement en Wi-Fi" icon="wifi-outline" toggle={settings.wifiOnly}
          onToggle={async (value) => { await setSettings({ wifiOnly: value }); if (!value) syncNow(); }} />
        <ListItem title="Gérer le stockage" icon="server-outline" description={`${offline.length} document(s) · ${formatSize(used)}`} onPress={() => router.navigate('/downloads')} />
      </Group>
      <SectionLabel>Notifications dans l’application</SectionLabel>
      <Group>
        <ListItem title="Nouveaux documents" icon="document-attach-outline" toggle={settings.notifDocuments} onToggle={(value) => setSettings({ notifDocuments: value })} />
        <ListItem title="Changements d’accès" icon="people-outline" toggle={settings.notifAccess} onToggle={(value) => setSettings({ notifAccess: value })} />
      </Group>
      <SectionLabel>Assistant</SectionLabel>
      <Group>
        <ListItem title="Afficher les extraits sous les réponses" icon="chatbox-ellipses-outline" toggle={settings.showExcerpts} onToggle={(value) => setSettings({ showExcerpts: value })} />
      </Group>
    </Screen>
  );
}

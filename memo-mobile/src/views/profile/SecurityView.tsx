import { Share, View } from 'react-native';
import { Image } from 'expo-image';
import AppText from '@/components/AppText';
import { Card, Group, ListItem } from '@/components/Cards';
import { BackHeader, IMAGES, Screen, SectionLabel } from '@/components/Layout';
import { IconTile, Note } from '@/components/Status';
import { authService, useProfile } from '@/services/auth.service';
import { historyService } from '@/services/history.service';
import { confirm, notify } from '@/services/notify.service';
import { syncNow } from '@/services/sync.service';
import { C } from '@/theme';
import { formatDate } from '@/utils/format';

// Confidentialité et sécurité : compte et données
export default function SecurityView() {
  const { profile } = useProfile();

  const exportData = async () => {
    const conversations = await historyService.conversations();
    if (!conversations.length) return notify('Aucune conversation à exporter');
    const blocks = [];
    for (const c of conversations) {
      const messages = await historyService.messages(c.id);
      blocks.push([`## ${c.titre} (${formatDate(c.mis_a_jour_a)})`, ...messages.map((m) => `Q : ${m.question}\nR : ${m.reponse ?? m.erreur ?? ''}`)].join('\n\n'));
    }
    await Share.share({ message: blocks.join('\n\n---\n\n') });
  };

  const clearLocal = () =>
    confirm('Effacer les données locales ?', 'Les documents hors ligne, les réponses enregistrées et les questions en attente de cet appareil seront supprimés. Votre compte et votre historique restent sur le serveur.', 'Effacer', async () => {
      await authService.clearLocalData();
      notify('Données locales effacées');
      syncNow();
    });

  return (
    <Screen gap={12}>
      <BackHeader title="Confidentialité et sécurité" />
      <SectionLabel>Compte</SectionLabel>
      <Card row>
        <Image source={IMAGES.google} style={{ width: 28, height: 28 }} contentFit="contain" />
        <View style={{ flex: 1 }}>
          <AppText variant="title">Compte connecté</AppText>
          <AppText variant="caption" color={C.text2}>{profile?.email}</AppText>
        </View>
        <IconTile icon="checkmark" bg={C.success} color={C.white} size={24} iconSize={14} />
      </Card>
      <SectionLabel>Données</SectionLabel>
      <Group>
        <ListItem title="Exporter mon historique" icon="download-outline" description="Partager vos conversations en texte" onPress={exportData} />
        <ListItem title="Effacer les données locales" icon="backspace-outline" description="Supprime les documents hors ligne de cet appareil" onPress={clearLocal} />
      </Group>
      <Note icon="shield-checkmark-outline">Mémo ne stocke jamais votre mot de passe. La session est gardée dans le coffre chiffré du téléphone, et l’accès aux documents dépend de votre école et de votre rôle.</Note>
    </Screen>
  );
}

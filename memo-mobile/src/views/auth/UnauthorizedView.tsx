import { View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Card } from '@/components/Cards';
import { Screen } from '@/components/Layout';
import { IconTile, StatusPill } from '@/components/Status';
import { C, SHADOW } from '@/theme';
import { tr } from '@/i18n';

// Compte non autorisé, en attente ou suspendu
export default function UnauthorizedView() {
  const router = useRouter();
  return (
    <Screen waves="soft" gap={22} contentStyle={{ alignItems: 'center', paddingTop: 24 }}>
      <View style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: 'rgba(245,165,36,0.16)', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', boxShadow: SHADOW.card }}>
          <IconTile icon="hourglass-outline" bg={C.surface} color={C.warningInk} size={60} iconSize={36} />
        </View>
      </View>
      <StatusPill type="warning" label={tr('Compte non autorisé')} style={{ alignSelf: 'center' }} />
      <View style={{ gap: 8 }}>
        <AppText variant="h2" center>{tr('Votre accès n’est pas encore activé')}</AppText>
        <AppText color={C.text2} center>{tr('Votre établissement n’a pas encore créé ou activé un compte pour cette adresse Google, ou ce compte est suspendu.')}</AppText>
      </View>
      <Card style={{ alignSelf: 'stretch' }}>
        <AppText variant="title">{tr('Que faire ?')}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon="business-outline" size={32} radius={10} iconSize={16} />
          <AppText variant="caption" style={{ flex: 1 }}>{tr('Demandez à votre administration d’activer votre compte.')}</AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon="warning-outline" bg={C.orange} color={C.warningInk} size={32} radius={10} iconSize={16} />
          <AppText variant="caption" style={{ flex: 1 }}>{tr('Compte suspendu ? Seul votre établissement peut le réactiver.')}</AppText>
        </View>
      </Card>
      <View style={{ alignSelf: 'stretch', gap: 10, alignItems: 'center' }}>
        <AppButton title={tr('Réessayer')} icon="refresh-outline" onPress={() => router.replace('/login')} />
        <AppButton title={tr('Contacter mon établissement')} type="ghost" small full={false} onPress={() => router.navigate('/help')} />
      </View>
    </Screen>
  );
}

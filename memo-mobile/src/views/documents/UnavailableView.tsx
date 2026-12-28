import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/Buttons';
import { BackHeader, Screen } from '@/components/Layout';
import { EmptyState, OfflineBanner } from '@/components/Status';
import { tr } from '@/i18n';

// Contenu non téléchargé, consulté sans connexion
export default function UnavailableView() {
  const router = useRouter();
  return (
    <Screen scroll={false} gap={16}
      footer={<>
        <AppButton title={tr('Voir mes téléchargements')} icon="download-outline" onPress={() => router.navigate('/downloads')} />
        <AppButton title={tr('Retour à l’accueil')} type="ghost" onPress={() => router.navigate('/home')} />
      </>}>
      <BackHeader title={tr('Document non téléchargé')} />
      <OfflineBanner />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState icon="cloud-offline-outline" title={tr('Ce contenu n’est pas disponible hors ligne')} description={tr('Téléchargez-le lorsque vous serez connecté pour le consulter sans Internet.')} />
      </View>
    </Screen>
  );
}

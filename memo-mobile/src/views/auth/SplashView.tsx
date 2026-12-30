import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import AppText from '@/components/AppText';
import { Logo, Screen } from '@/components/Layout';
import { authService } from '@/services/auth.service';
import { dbService } from '@/services/db.service';
import { syncNow } from '@/services/sync.service';
import { C } from '@/theme';
import { tr } from '@/i18n';

// Écran de lancement : reprend la session existante, sinon présentation puis connexion
export default function SplashView() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const start = async () => {
      const [connected, seen] = await Promise.all([authService.hasSession(), dbService.getValue('onboarding.seen')]);
      // La présentation n'apparaît qu'une fois
      await new Promise((r) => setTimeout(r, 800));
      // La session a pu être refusée par le serveur pendant l'écran de lancement : on revérifie
      const stillConnected = connected && (await authService.hasSession());
      if (!active) return;
      if (stillConnected) {
        router.replace('/home');
        // Sans réseau, rien ne se passe : les données locales s'affichent
        authService.refreshProfile().then(syncNow).catch(() => syncNow());
      } else {
        router.replace(seen ? '/login' : '/onboarding');
      }
    };
    start();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <Screen waves="login" scroll={false} contentStyle={{ justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Logo size="large" />
      </View>
      <View style={{ alignItems: 'center', gap: 10, paddingBottom: 24 }}>
        <ActivityIndicator color={C.p500} />
        <AppText variant="label" color={C.text3}>{tr('Version {0}', Constants.expoConfig?.version ?? '1.0.0')}</AppText>
      </View>
    </Screen>
  );
}

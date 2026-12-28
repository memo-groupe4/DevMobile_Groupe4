import { useEffect, useState } from 'react';
import { Appearance, AppState, useColorScheme } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { ActionSheetProvider } from '@expo/react-native-action-sheet';
import { onSessionExpired } from '@/api';
import { dbService } from '@/services/db.service';
import { networkService } from '@/services/network.service';
import { notify } from '@/services/notify.service';
import { useLanguage, useTheme } from '@/services/settings.service';
import { syncNow } from '@/services/sync.service';
import { deviceLang, getLang, setLang, tr } from '@/i18n';
import { applyScheme, C, refreshThemed } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    'PJS-Regular': require('../../assets/fonts/PlusJakartaSans_400Regular.ttf'),
    'PJS-Medium': require('../../assets/fonts/PlusJakartaSans_500Medium.ttf'),
    'PJS-SemiBold': require('../../assets/fonts/PlusJakartaSans_600SemiBold.ttf')
  });

  const router = useRouter();

  // Thème choisi dans les paramètres ; « Système » suit le réglage du téléphone
  const { data: theme, loading: themeLoading } = useTheme();
  const system = useColorScheme();
  const scheme = theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : theme;
  applyScheme(scheme);
  // Langue : celle du téléphone par défaut, ou celle choisie dans les paramètres
  const { data: language, loading: languageLoading } = useLanguage();
  const [phone, setPhone] = useState(deviceLang);
  const lang = language === 'system' ? phone : language;
  if (lang !== getLang()) {
    setLang(lang);
    refreshThemed();
  }
  const ready = loaded && !themeLoading && !languageLoading;

  // Les éléments natifs (clavier, boîtes de dialogue) suivent le même thème
  useEffect(() => {
    if (!themeLoading) Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
  }, [theme, themeLoading]);

  useEffect(() => {
    dbService.init();
    // Synchronisation au retour du réseau et à la réouverture de l'application
    const stopNetwork = networkService.onReconnect(syncNow);
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // La langue du téléphone a pu changer pendant que l'application était en arrière-plan
      setPhone(deviceLang());
      syncNow();
    });
    return () => {
      stopNetwork();
      appState.remove();
    };
  }, []);

  useEffect(
    () =>
      onSessionExpired(() => {
        notify(tr('Session expirée : reconnectez-vous'));
        if (router.canDismiss()) router.dismissAll();
        router.replace('/login');
      }),
    [router]
  );

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ActionSheetProvider useCustomActionSheet>
      <Stack key={`${scheme}-${lang}`} screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
        <Stack.Screen name="verification" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </ActionSheetProvider>
  );
}

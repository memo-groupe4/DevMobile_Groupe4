import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import AppText from '@/components/AppText';
import { IconButton } from '@/components/Buttons';
import { Card, Divider, MenuCard } from '@/components/Cards';
import Icon from '@/components/Icon';
import { AppHeader, Screen } from '@/components/Layout';
import { Avatar } from '@/components/Status';
import { authService, displayName, roleLabel, useProfile } from '@/services/auth.service';
import { libraryService } from '@/services/library.service';
import { useStored } from '@/services/store';
import { confirm, notify } from '@/services/notify.service';
import { C } from '@/theme';
import { tr, tx } from '@/i18n';

// Profil de l'utilisateur
export default function ProfileView() {
  const router = useRouter();
  const { profile } = useProfile();
  const { data: spaces } = useStored(() => libraryService.spaces(), []);
  const email = profile?.email ?? '';
  const guest = !!profile?.invite;
  const school = guest ? tr('Espaces publics') : spaces[0]?.ecole_nom ?? tr('Mon établissement');

  const copy = async (value: string) => {
    await Clipboard.setStringAsync(value);
    notify(tr('Copié dans le presse-papiers'));
  };

  const logout = () =>
    confirm(guest ? tr('Quitter le mode invité ?') : tr('Se déconnecter ?'), guest ? tr('Vos conversations d’invité et les documents hors ligne de cet appareil seront définitivement perdus.') : tr('Les documents hors ligne de cet appareil seront retirés. Vous pourrez les retélécharger à votre prochaine connexion.'), guest ? tr('Continuer') : tr('Se déconnecter'), async () => {
      await authService.signOut();
      // Vide la pile : le bouton retour ne doit pas rouvrir un écran de la session fermée
      if (router.canDismiss()) router.dismissAll();
      router.replace('/login');
    });

  return (
    <Screen tabs gap={16}>
      <AppHeader />
      <Card row style={{ padding: 20, gap: 18, borderRadius: 24 }}>
        <Avatar />
        <View style={{ width: 1, height: 76, backgroundColor: C.border }} />
        <View style={{ flex: 1, gap: 6 }}>
          <AppText variant="h2">{guest ? tr('Invité') : displayName(profile)}</AppText>
          <AppText color={C.text2}>{guest ? '' : `${tx(roleLabel(profile))} • `}{tr(spaces.length > 1 ? '{0} espaces' : '{0} espace', spaces.length)}</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 12, borderRadius: 100, backgroundColor: C.p50 }}>
            <Icon name="school-outline" size={16} color={C.pInk} />
            <AppText variant="captionM" color={C.pInk}>{school}</AppText>
          </View>
        </View>
      </Card>
      {guest ? (
        <MenuCard title={tr('Se connecter')} description={tr('Accéder aux documents de votre école')} icon="log-in-outline" onPress={logout} />
      ) : (
      <Card style={{ padding: 18, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="person-outline" size={22} />
          <AppText variant="title">{tr('Informations du compte')}</AppText>
        </View>
        <Divider />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="mail-outline" size={20} color={C.text2} />
          <AppText style={{ flex: 1 }}>{email}</AppText>
          <IconButton icon="copy-outline" variant="clear" size={40} onPress={() => copy(email)} />
        </View>
      </Card>
      )}
      <MenuCard title={tr('Mes écoles et espaces')} description={tr('Votre rôle et vos espaces documentaires')} icon="business-outline" onPress={() => router.navigate('/workspace')} />
      <MenuCard title={tr('Mes Téléchargements')} description={tr('Documents et file d’attente hors ligne')} icon="download-outline" onPress={() => router.navigate('/downloads')} />
      <MenuCard title={tr('Paramètres de l’application')} description={tr('Apparence, langue, hors ligne, notifications')} icon="settings-outline" onPress={() => router.navigate('/settings')} />
      <MenuCard title={tr('Confidentialité et sécurité')} description={tr('Gérer vos données et votre accès')} icon="shield-checkmark-outline" onPress={() => router.navigate('/security')} />
      <MenuCard title={tr('Aide et assistance')} description={tr('Questions fréquentes, nous contacter')} icon="help-circle-outline" onPress={() => router.navigate('/help')} />
      <MenuCard title={tr('À propos de Mémo')} description={tr('Version {0} • Plus d’informations', Constants.expoConfig?.version ?? '1.0.1')} icon="information-circle-outline" onPress={() => router.navigate('/about')} />
      {guest ? null : <MenuCard title={tr('Se déconnecter')} description={tr('Quitter votre compte sur cet appareil')} icon="log-out-outline" danger onPress={logout} />}
    </Screen>
  );
}

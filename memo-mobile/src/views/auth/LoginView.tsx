import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton, GoogleButton } from '@/components/Buttons';
import Icon from '@/components/Icon';
import { TextField } from '@/components/Inputs';
import { Logo, Screen } from '@/components/Layout';
import { Note } from '@/components/Status';
import { ApiError } from '@/api';
import type { Profil } from '@/api/types';
import { authService } from '@/services/auth.service';
import { syncNow } from '@/services/sync.service';
import { C, FONT, themed } from '@/theme';
import { tx, tr } from '@/i18n';

// Connexion avec le compte Google institutionnel (ou e-mail et mot de passe pour les comptes
// qui en ont un, par exemple les administrateurs)
export default function LoginView() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [withPassword, setWithPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Clavier ouvert : on fait défiler pour garder le mot de passe et le bouton visibles
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100));
    return () => shown.remove();
  }, []);

  const connect = async (signIn: () => Promise<Profil | null>, google: boolean) => {
    setLoading(true);
    setError('');
    try {
      if (await signIn()) router.replace('/verification');
    } catch (e) {
      // Compte Google reconnu par Google mais refusé par l'école
      if (google && e instanceof ApiError && e.status === 401) router.replace('/unauthorized');
      else setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loginGuest = async () => {
    setLoading(true);
    setError('');
    try {
      await authService.signInAsGuest();
      router.replace('/home');
      syncNow();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loginPassword = () => {
    if (!email.trim() || !password) return setError(tr('Saisissez votre e-mail et votre mot de passe.'));
    connect(() => authService.signInWithPassword(email, password), false);
  };

  return (
    <Screen waves="login" scroll={false} contentStyle={{ paddingHorizontal: 0, paddingBottom: 0 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ height: 24 }} />
          <Logo size="large" />
          <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 14 }}>
            {error ? <Note icon="alert-circle-outline" warn>{tx(error)}</Note> : null}
            {loading ? <ActivityIndicator color={C.p500} size="large" /> : <GoogleButton onPress={() => connect(authService.signInWithGoogle, true)} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="shield-checkmark-outline" size={16} color={C.text2} />
              <AppText variant="caption" color={C.text2}>{tr('Utilisez votre compte Google institutionnel')}</AppText>
            </View>
            {withPassword ? (
              <>
                <TextField value={email} onChangeText={setEmail} placeholder={tr('Adresse e-mail')} email />
                <TextField value={password} onChangeText={setPassword} placeholder={tr('Mot de passe')} secure onSubmit={loginPassword} />
                <AppButton title={tr('Se connecter')} disabled={loading} onPress={loginPassword} />
              </>
            ) : (
              <AppButton title={tr('Se connecter avec un mot de passe')} type="ghost" small full={false} onPress={() => setWithPassword(true)} />
            )}
            <AppButton title={tr('Continuer en tant qu’invité')} type="secondary" icon="person-outline" disabled={loading} onPress={loginGuest} />
            <AppText variant="caption" color={C.text2} center>{tr('Sans compte : documents publics uniquement')}</AppText>
          </View>
          <AppText variant="caption" color={C.text2} center>
            {tr('En vous connectant, vous acceptez nos')}{'\n'}
            <Link href="/terms" style={styles.link}>{tr('Conditions d’utilisation')}</Link> {tr('et notre')}{' '}
            <Link href="/privacy" style={styles.link}>{tr('Politique de confidentialité')}</Link>.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 40, gap: 24 },
  link: { fontFamily: FONT.medium, color: C.pInk, textDecorationLine: 'underline' }
}));

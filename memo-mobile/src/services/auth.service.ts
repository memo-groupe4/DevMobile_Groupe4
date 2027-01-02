// Connexion (Google, e-mail/mot de passe ou invité), profil et permissions, déconnexion.
import { Platform } from 'react-native';
import { api, ApiError } from '@/api';
import type { Profil, Session } from '@/api/types';
import { GOOGLE_WEB_CLIENT_ID } from '@/config';
import { dbService } from './db.service';
import { filesService } from './files.service';
import { sessionStore } from './session.store';
import { emitChange, useStored } from './store';

// La bibliothèque Google contient du code natif : absente d'Expo Go, on la charge à la demande
function googleSignin() {
  if (Platform.OS === 'web') throw new Error('La connexion Google se fait sur téléphone.');
  if (!GOOGLE_WEB_CLIENT_ID) throw new Error('Connexion Google non configurée (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).');
  try {
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    return GoogleSignin as typeof import('@react-native-google-signin/google-signin').GoogleSignin;
  } catch {
    throw new Error('La connexion Google nécessite une version installée de l’application (pas Expo Go).');
  }
}

export const PERMISSIONS = {
  ask: 'interroger',
  history: 'consulter_historique',
  upload: 'alimenter'
} as const;

export function roleLabel(profile: Profil | null) {
  if (!profile) return '';
  if (profile.invite) return 'Invité';
  if (profile.estAdminPlateforme) return 'Administrateur plateforme';
  if (profile.ecolesAdministrees.length) return 'Administrateur d’école';
  if (profile.permissions.includes(PERMISSIONS.upload)) return 'Contributeur';
  return 'Membre';
}

export function displayName(profile: Profil | null) {
  if (!profile) return '';
  return [profile.prenom, profile.nom].filter(Boolean).join(' ');
}

async function openSession(session: Session) {
  await sessionStore.set({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresIn: session.expiresIn
  });
  try {
    return await authService.refreshProfile();
  } catch (e) {
    await sessionStore.set(null);
    throw e;
  }
}

export const authService = {
  /** Renvoie null si la personne a annulé la fenêtre Google. */
  async signInWithGoogle(): Promise<Profil | null> {
    const google = googleSignin();
    await google.hasPlayServices();
    const result = await google.signIn();
    if (result.type !== 'success') return null;
    const idToken = result.data.idToken;
    if (!idToken) throw new Error('Google n’a pas fourni de jeton. Vérifiez l’identifiant client Web.');
    try {
      return await openSession(await api.loginGoogle(idToken));
    } catch (e) {
      // Compte refusé : on oublie le choix Google pour pouvoir en prendre un autre
      await google.signOut().catch(() => null);
      throw e;
    }
  },

  async signInWithPassword(email: string, password: string) {
    return openSession(await api.loginPassword(email.trim().toLowerCase(), password));
  },

  /** Sans compte : le serveur n'ouvre que les espaces publics. */
  async signInAsGuest() {
    return openSession(await api.loginGuest());
  },

  async refreshProfile() {
    const profile = await api.me();
    const owner = await dbService.getValue<string>('owner');
    // Un autre compte sur ce téléphone ne doit rien voir des données du précédent
    if (owner !== profile.id) await this.wipeLocalData();
    await dbService.setValue('owner', profile.id);
    await dbService.setValue('profile', profile);
    emitChange();
    return profile;
  },

  profile() {
    return dbService.getValue<Profil>('profile');
  },

  async hasSession() {
    return !!(await sessionStore.get());
  },

  async wipeLocalData() {
    // Les préférences de l'appareil (accueil déjà vu, thème, langue) ne sont pas des données du compte
    const seen = await dbService.getValue<boolean>('onboarding.seen');
    const theme = await dbService.getValue<string>('theme');
    const lang = await dbService.getValue<string>('lang');
    filesService.removeAll();
    await dbService.clear();
    if (seen) await dbService.setValue('onboarding.seen', true);
    if (theme) await dbService.setValue('theme', theme);
    if (lang) await dbService.setValue('lang', lang);
    emitChange();
  },

  /** « Effacer les données locales » : tout sauf l'identité de la personne connectée. */
  async clearLocalData() {
    const profile = await this.profile();
    await this.wipeLocalData();
    if (profile) {
      await dbService.setValue('owner', profile.id);
      await dbService.setValue('profile', profile);
    }
    emitChange();
  },

  async signOut() {
    const session = await sessionStore.get();
    if (session) {
      // Hors ligne, la déconnexion doit quand même aboutir sur ce téléphone
      await api.logout(session.refreshToken).catch((e: ApiError) => console.warn('Déconnexion serveur', e.message));
    }
    await sessionStore.set(null);
    if (Platform.OS !== 'web' && GOOGLE_WEB_CLIENT_ID) {
      try {
        await googleSignin().signOut();
      } catch {
        // connexion Google non utilisée ou indisponible
      }
    }
    await this.wipeLocalData();
  }
};

/** Profil connecté (copie locale) et vérification des permissions. */
export function useProfile() {
  const { data: profile } = useStored(() => authService.profile(), null);
  const can = (permission: string) => !!profile?.permissions.includes(permission);
  return { profile, can };
}

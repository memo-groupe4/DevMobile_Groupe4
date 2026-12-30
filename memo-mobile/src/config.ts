// Configuration lue dans l'environnement (fichier .env ou « env » d'eas.json).
// Expo n'expose à l'application que les variables préfixées par EXPO_PUBLIC_.

/** Adresse du backend NestJS, sans « / » final. Ex. : http://10.0.2.2:3000 (émulateur Android). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

/**
 * Identifiant OAuth « Web » créé dans Google Cloud Console. Il doit aussi figurer dans
 * GOOGLE_CLIENT_IDS côté backend, sinon le jeton Google est refusé.
 */
export const GOOGLE_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();

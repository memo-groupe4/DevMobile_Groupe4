# Mémo – Application mobile

Projet ISI 4 – Développement Mobile / Architecture web avancée.
Mémo est un assistant académique basé sur le RAG : l'étudiant pose une question et l'application répond à partir des documents de l'école, en citant ses sources.

Application réalisée avec **Expo SDK 58**, **React Native**, **TypeScript** et **Expo Router**.

## 1. Installation

```bash
npm install
npx expo start
```

- Appuyer sur `a` pour lancer sur un émulateur Android, ou scanner le QR code avec **Expo Go** (version SDK 58).
- Pour tester la caméra et les modules natifs dans les meilleures conditions, on peut utiliser un build de développement :

```bash
eas build -p android --profile development
```

## 2. Structure du projet

```
memo-mobile/
├── app.json              Configuration Expo (nom, icône, splash, permissions)
├── eas.json              Profils de build EAS
├── metro.config.js       Embarque pdf.js comme fichier
├── scripts/              copy-pdfjs.js (lancé après npm install)
├── assets/               Polices, images, pdf.js (généré)
└── src/
    ├── app/              Routes (Expo Router) – uniquement les routes
    ├── views/            Vues : les écrans (auth, chat, documents, profile)
    ├── viewmodels/       Logique des écrans les plus riches (conversation, ouverture d'un document)
    ├── components/       Composants réutilisables (boutons, cartes, champs, bulles…)
    ├── services/         Métier : connexion, documents, historique, synchronisation, base locale
    ├── api/              Client HTTP du backend (sans dépendance à React Native)
    ├── models/           Types TypeScript de l'application
    └── theme/            Couleurs, polices, tailles
```

Organisation MVVM : les **vues** affichent, les **viewmodels** et **services** décident, les **modèles**
décrivent les données. `src/app` ne contient que les routes.

## 3. Mode hors ligne et synchronisation

- Base **SQLite** locale (`src/services/db.service.ts`) ; jetons de session dans le coffre chiffré
  du téléphone (`expo-secure-store`).
- Au retour du réseau, à l'ouverture de l'application et après la connexion, `syncNow()`
  (`src/services/sync.service.ts`) : envoie les questions en attente, met à jour l'historique, les
  espaces et le catalogue, puis télécharge les fichiers choisis et efface ceux dont l'accès a été retiré.
- Hors ligne : historique, réponses enregistrées, documents téléchargés et recherche par mots clés
  dans ces documents. Une réponse n'est marquée « disponible hors ligne » que si toutes ses sources
  sont sur le téléphone.

## 4. Connexion au backend

Le contrat d'API est décrit dans `../Memo-nestjs-admin-backend/docs/API_Mobile.md`.

1. Démarrer le backend (voir son README), **y compris le worker** qui indexe les documents :
   `npm run start:dev` et `npm run start:worker:dev`.
2. Copier `.env.example` en `.env.local` et renseigner l'adresse du backend :

L'URL de base inclut le préfixe `/api` et ne doit pas se terminer par `/`.

| Où tourne l'application | `EXPO_PUBLIC_API_URL` |
|---|---|
| Émulateur Android | `http://10.0.2.2:3000/api` |
| Téléphone sur le même Wi-Fi | `http://<adresse IP du PC>:3000/api` |
| Navigateur (`npm run web`) | `http://localhost:3000/api` (et `CORS_ORIGIN=http://localhost:8081` côté backend) |
| Version publiée | `https://…/api` obligatoire : Android bloque le HTTP dans une version installée |

3. Relancer `npx expo start --clear` après un changement de variable.

Les comptes se créent dans le portail web : une personne inconnue ne peut pas se connecter.

### Mode invité

« Continuer en tant qu’invité » ouvre une session sans compte (`POST /auth/invite`), limitée aux espaces
système « public » des écoles actives. Le backend la règle avec `INVITE_ACTIF`, `INVITE_QUESTIONS_MOIS` et
`INVITE_QUESTIONS_MOIS_TOTAL`.

### Connexion Google

La connexion Google ne fonctionne **pas dans Expo Go** (code natif) : utiliser un build
`development` ou `preview`. Dans la Google Cloud Console :

1. créer un identifiant OAuth **Web** : le mettre dans `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` **et** dans
   `GOOGLE_CLIENT_IDS` du backend ;
2. créer un identifiant OAuth **Android** avec le package `com.sji.Memo` et l'empreinte SHA-1 de la
   clé de signature (`eas credentials`).

Pour les builds EAS, les fichiers `.env.local` ne sont pas envoyés : déclarer les deux variables avec
`eas env:create` (ou un bloc `env` par profil dans `eas.json`).

## 5. Déploiement sur le Play Store avec EAS

### Préparation (une seule fois)

```bash
npm install -g eas-cli
eas login
eas init            # lie le projet à votre compte Expo
```

### Build preview (APK à installer directement sur un téléphone)

```bash
eas build -p android --profile preview
```

### Build production (AAB pour le Play Store)

```bash
eas build -p android --profile production
```

### Build production en APK

```bash
eas build -p android --profile production-apk
```

### Envoi sur le Play Store (piste de test interne)

```bash
eas submit -p android --profile production
```

> Le premier envoi d'un AAB doit être fait manuellement dans la Google Play Console. Les suivants peuvent se faire avec `eas submit`.

### Numéro de version

Avant chaque nouvelle publication, augmenter dans `app.json` :

- `expo.version` (ex : `1.0.1`) – version visible par l'utilisateur ;
- `expo.android.versionCode` (ex : `2`) – doit toujours augmenter pour le Play Store.

## 6. Commandes utiles

| Commande | Rôle |
|---|---|
| `npx expo start` | Lancer le serveur de développement |
| `npm run typecheck` | Vérifier les types TypeScript |
| `npm run lint` | Vérifier le code |
| `npx expo install <paquet>` | Ajouter une dépendance compatible SDK 58 |

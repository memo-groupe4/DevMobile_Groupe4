# Authentification du portail Angular

Le portail d'administration utilise une connexion par adresse e-mail et mot de passe via l'API NestJS.

## Flux d'authentification

- `POST /auth/login` authentifie l'utilisateur et renvoie un jeton d'accès.
- Le jeton d'accès est gardé uniquement en mémoire dans `SessionService`.
- Le jeton de rafraîchissement est conservé dans un cookie `httpOnly` géré par l'API et le navigateur.
- `POST /auth/refresh` restaure la session au démarrage et renouvelle le jeton d'accès.
- `GET /auth/me` charge l'identité et les permissions de l'utilisateur.
- `POST /auth/logout` révoque la session.

Les requêtes d'authentification utilisent `withCredentials: true` et l'en-tête `X-Client-Type: web`.
Le frontend ne lit ni ne stocke le jeton de rafraîchissement.

## Sécurité et navigation

- Ne stocker aucun jeton dans `localStorage`, `sessionStorage`, IndexedDB ou l'URL.
- Ne jamais décoder le jeton côté client pour déterminer les permissions ; l'API est la source d'autorité.
- Protéger les routes par les guards Angular, sans les considérer comme un remplacement des contrôles backend.
- Valider les redirections de retour avec `urlInterne` pour empêcher les redirections vers des sites externes.
- Afficher des messages d'erreur génériques dans le formulaire de connexion et ne jamais journaliser des secrets.
- Partager et sérialiser les rafraîchissements de session pour éviter les demandes concurrentes avec le même cookie.

## Composants principaux

- `src/app/features/auth/pages/connexion-page.component.ts` : formulaire de connexion et gestion des erreurs.
- `src/app/core/services/auth.service.ts` : appels aux endpoints d'authentification.
- `src/app/core/services/session.service.ts` : état de session en mémoire.
- `src/app/core/interceptors/auth.interceptor.ts` : ajout du jeton et rejeu après renouvellement.
- `src/app/core/guards/auth.guard.ts` et `guest.guard.ts` : protection des routes.

## Vérification

Depuis le dossier du frontend :

```bash
npm run build
npm test -- --watch=false
npm run lint
```

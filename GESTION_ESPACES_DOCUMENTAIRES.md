# Gestion des espaces documentaires

## Objet et périmètre

Ce document décrit le comportement observé dans le code du backend NestJS et du frontend Angular, ainsi que leurs principaux écarts. Il sert de contexte technique pour faire évoluer la gestion des espaces.

L’analyse porte sur le code présent dans le dépôt au moment de sa rédaction. Elle ne prend pas les README ou autres documents de conception comme source de vérité.

## Résumé

- Un espace est un objet rattaché à **une école**, éventuellement placé sous un autre espace.
- Un **type d’espace** est une étiquette de classement et d’affichage; il ne confère aucun droit.
- Les accès sont décrits par les **rôles**, puis matérialisés sous forme d’**affectations** par utilisateur, périmètre et permission (le périmètre peut être global, sans espace).
- Seule la permission `interroger` remonte des espaces affectés vers leurs ancêtres pour le filtrage documentaire. Les autres permissions ne sont pas héritées de cette manière.
- Le frontend présente une « vue arborescence », mais il ne consomme pas l’arbre fourni par le backend : il classe une liste limitée par type et ajoute une racine de plateforme fictive.
- Le détail affiche des membres et permissions statiques, et certaines actions proposées dans le formulaire ne sont pas appliquées par le backend.

## 1. Modèle métier implémenté

### 1.1 Espace documentaire

L’entité backend `Espace` comprend notamment :

| Champ | Rôle dans l’implémentation |
|---|---|
| `id` | Identifiant UUID de l’espace. |
| `ecole_id` | École obligatoire de rattachement. |
| `parent_id` | Parent facultatif; `null` signifie racine **de l’arborescence de cette école**. |
| `type_id` | Type facultatif servant au classement. |
| `role_systeme` | Marqueur facultatif d’espace système (`public` ou `ecole`). |
| `nom`, `description` | Informations descriptives. |
| `statut` | `actif` ou `inactif`. |
| `confidentialite` | Valeur enregistrée et renvoyée par l’API; voir la section sur les accès. |
| `ordre` | Ordre utilisé dans le tri backend. |

Un document de référence (`documents_ref`) appartient à un seul `espace_id`. Les nombres de documents et la taille exposés par la liste sont calculés pour les documents rattachés directement à chaque espace, pas pour toute sa descendance.

Sources : [`espace.entity.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/entities/espace.entity.ts), [`document-ref.entity.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/entities/document-ref.entity.ts), [`espace.repository.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/repositories/espace.repository.ts).

### 1.2 Hiérarchie et espaces système

Le backend impose les règles suivantes lors des opérations correspondantes :

- Un parent doit exister et appartenir à la même école que l’espace créé ou déplacé.
- La création vérifie la profondeur du parent; la limite utilisée par le service est de six niveaux.
- Le déplacement interdit de choisir l’espace lui-même ou l’un de ses descendants comme parent, ce qui empêcherait les cycles.
- Les espaces portant `role_systeme` ne peuvent pas être déplacés ni supprimés.
- L’espace système `ecole` ne peut pas être désactivé indépendamment de l’école.
- La suppression d’un espace ordinaire est refusée s’il a des sous-espaces ou des documents.

Nuance sur la profondeur : lors d’un déplacement, le service vérifie la profondeur du nouveau parent, mais ne semble pas recalculer la profondeur finale de tous les descendants du sous-arbre déplacé. La limite ne doit donc pas être présentée comme une garantie vérifiée pour toute la branche après déplacement.

Le backend crée automatiquement, pour chaque école, deux espaces système :

1. `public`, à la racine de l’école;
2. `ecole`, enfant de l’espace `public`.

La création de l’espace `public` déclenche aussi la création d’un rôle « Parent/invité » par le module des rôles. Ces espaces système sont donc des objets réels, rattachés à une école; ce ne sont pas des types d’espace et ils ne constituent pas une racine globale de plateforme.

Sources : [`espaces-documentaires.service.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/espaces-documentaires.service.ts), [`ecole-events.listener.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/listeners/ecole-events.listener.ts), [`roles-events.listener.ts`](./Memo-nestjs-admin-backend/src/modules/roles/listeners/roles-events.listener.ts).

### 1.3 Types d’espace

`TypeEspace` contient un nom, une icône et une couleur facultatives, ainsi qu’un `ecole_id` facultatif :

- `ecole_id = null` : type commun à la plateforme;
- `ecole_id` renseigné : type associé à une école.

La liste demandée pour une école comprend ses types et les types globaux. Le champ `type_id` d’un espace est facultatif; plusieurs espaces peuvent utiliser le même type. Le type sert à catégoriser et présenter les espaces, et peut servir de filtre de liste. Il n’intervient pas dans le calcul des droits.

Le backend expose la lecture du catalogue et sa création. La création demande `gerer_espaces`; la création d’un type sans école est réservée à l’administrateur de plateforme. Le contrôleur ne propose pas de routes de modification ou de suppression des types.

Sources : [`type-espace.entity.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/entities/type-espace.entity.ts), [`type-espace.repository.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/repositories/type-espace.repository.ts), [`type-espace.dto.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/dto/type-espace.dto.ts), [`espaces-documentaires.controller.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/controllers/espaces-documentaires.controller.ts).

### 1.4 Confidentialité et autorisations

Le DTO de création accepte `public`, `interne` ou `restreint`; par défaut, le service enregistre `interne`. Dans les services d’accès examinés, cette valeur est stockée et renvoyée, mais elle ne sert pas de condition d’autorisation. En particulier, `confidentialite = public` ne remplace pas une affectation de permission.

Il faut distinguer :

- `confidentialite`, une propriété de l’espace;
- `role_systeme = public`, qui identifie l’espace système public d’une école;
- les permissions réellement accordées aux utilisateurs par les rôles et affectations.

Les permissions de portée espace comprennent notamment `interroger`, `alimenter` et `consulter_historique`. Les permissions d’administration comprennent entre autres `gerer_espaces`, `gerer_roles` et `gerer_utilisateurs`.

Un rôle définit des entrées associant un périmètre et des permissions. Les modes de périmètre implémentés sont :

- `fixe` : un espace précis;
- `variable` : espace choisi lors de l’attribution du rôle;
- `systeme_ecole` : espace système `ecole` de l’école;
- `aucun` : permission sans espace, de portée plateforme.

Lorsqu’un rôle est attribué, le backend matérialise les droits dans des lignes d’affectation. Le contrôle d’accès consulte ces lignes actives et l’état des espaces, plutôt que de recalculer les droits à partir du rôle à chaque vérification.

**Héritage important :** `interroger` donne accès à l’espace affecté et à ses ancêtres actifs pour le filtre du RAG. Cela permet, sous réserve des droits de l’utilisateur et de l’état actif des espaces et de l’école, de retrouver les documents attachés à un parent depuis un espace descendant. Cet héritage ne signifie pas qu’une affectation au parent donne automatiquement accès à tous ses descendants. Les autres permissions, comme `alimenter`, restent directes.

Sources : [`permission.enum.ts`](./Memo-nestjs-admin-backend/src/shared/enums/permission.enum.ts), [`role-entree.entity.ts`](./Memo-nestjs-admin-backend/src/modules/roles/entities/role-entree.entity.ts), [`affectation.entity.ts`](./Memo-nestjs-admin-backend/src/modules/affectations/entities/affectation.entity.ts), [`acces.service.ts`](./Memo-nestjs-admin-backend/src/modules/affectations/services/acces.service.ts).

## 2. API backend utilisée pour les espaces

Le contrôleur est monté sous `espaces-documentaires` (le frontend ajoute le préfixe configuré dans `environment.apiUrl`, normalement `/api`).

| Opération | Route relative au préfixe API | Comportement notable |
|---|---|---|
| Lister | `GET /espaces-documentaires` | Pagination et filtres `search`, `ecole_id`, `type_id`, `parent_id`, `statut`. |
| Lire un espace | `GET /espaces-documentaires/:id` | Retourne les informations et statistiques locales. |
| Obtenir l’arbre | `GET /espaces-documentaires/arbre` | Renvoie des espaces imbriqués dans `enfants`. |
| Obtenir les ancêtres | `GET /espaces-documentaires/:id/ancetres` | Renvoie la lignée d’ancêtres. |
| Statistiques | `GET /espaces-documentaires/statistiques` | Totaux, espaces racines, sous-espaces, documents et écoles. |
| Lister les types | `GET /espaces-documentaires/types` | Types globaux et, si une école est fournie, ceux de cette école. |
| Créer un type | `POST /espaces-documentaires/types` | Permission `gerer_espaces`; type sans école réservé à l’admin plateforme. |
| Créer un espace | `POST /espaces-documentaires` | Permission `gerer_espaces`; `ecole_id` et nom obligatoires. |
| Modifier un espace | `PUT /espaces-documentaires/:id` | Nom, description, type, confidentialité et statut sont traités par le service. |
| Déplacer | `PATCH /espaces-documentaires/:id/deplacer` | Reçoit `nouveau_parent_id`; `null` détache l’espace vers la racine de son école. |
| Changer le statut | `PATCH /espaces-documentaires/:id/statut` | Reçoit `statut: actif\|inactif`. |
| Supprimer | `DELETE /espaces-documentaires/:id` | Seulement si l’espace est ordinaire, vide et sans enfant. |

Les opérations de lecture des espaces (liste, arbre, statistiques et détail) sont limitées aux écoles visibles par le périmètre de l’appelant. Les écritures sont vérifiées par école avec `gerer_espaces`. La pagination backend accepte jusqu’à 100 éléments par page. À noter : la route de lecture des types ne reçoit pas ce périmètre; avec `ecole_id`, elle filtre sur cette école et les types globaux, et sans filtre elle retourne le catalogue complet.

Point d’attention pour une future vue en arbre : l’endpoint `/arbre` construit bien la relation parent/enfants, mais initialise `nb_documents` et `taille_documents_octets` à zéro. La liste paginée, elle, calcule ces statistiques pour chaque espace.

Sources : [`espaces-documentaires.controller.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/controllers/espaces-documentaires.controller.ts), [`query-espace.dto.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/dto/query-espace.dto.ts), [`pagination.dto.ts`](./Memo-nestjs-admin-backend/src/shared/dto/pagination.dto.ts), [`espaces-documentaires.service.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/espaces-documentaires.service.ts).

## 3. Fonctionnement actuel du frontend

L’écran Angular utilise le service `EspacesDocumentairesApiService`. Au chargement, il demande :

- les statistiques;
- les types correspondant au filtre d’école courant;
- les écoles visibles;
- la première page des espaces, avec `page=1` et `limit=100`.

La recherche textuelle, le filtre par type et le filtre école affichés sur la page sont ensuite appliqués côté navigateur aux espaces déjà chargés. Le service API sait transmettre plusieurs filtres au backend, mais la page ne transmet à `getEspaces` que l’école, la page et la limite.

Le formulaire de création/modification contient l’école, le nom, le parent, le type, la confidentialité et la description. Le tiroir détail présente des onglets d’informations, de sous-espaces, de permissions et de documents.

Sources : [`espaces-documentaires-page.component.ts`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/pages/espaces-documentaires-page.component.ts), [`espaces-documentaires-api.service.ts`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/services/espaces-documentaires-api.service.ts), [`espace-form-modal.component.ts`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/components/espace-form-modal/espace-form-modal.component.ts), [`espace-detail-drawer.component.html`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/components/espace-detail-drawer/espace-detail-drawer.component.html).

## 4. Écarts frontend/backend observés

### 4.1 La « vue arborescence » n’affiche pas l’arbre backend

Le frontend n’appelle pas `getArbre()`, bien que le service API le propose. Il construit `colonnesWeave` à partir de la première page de `espacesListe`, en regroupant les espaces par `type_id`.

Conséquences :

- les colonnes représentent les **types**, pas les relations parent/enfant;
- l’écran affiche une racine « Plateforme Mémo » qui n’est pas un espace fourni par l’API;
- les espaces sans type ne sont pas inclus dans les colonnes dès qu’au moins un type existe;
- les relations parentales réelles ne sont pas rendues comme une hiérarchie;
- le parcours et les choix de parents reposent aussi sur les espaces chargés, non sur la liste complète.

Le backend renvoie les vraies racines par école dans `/arbre`; il n’expose pas une racine globale « Plateforme Mémo » dans l’entité `Espace`.

### 4.2 Liste et recherche limitées à 100 éléments

La page charge seulement `page=1&limit=100`, sans mécanisme de pagination UI. La recherche et les filtres sont locaux et n’agissent donc que sur ces 100 espaces. La liste peut manquer des résultats au-delà de cette page, alors que l’API sait rechercher et filtrer sur l’ensemble des résultats.

Le filtre de statut et celui du parent sont disponibles dans le DTO backend et le service API Angular, mais ne sont pas proposés/transmis par cette page.

### 4.3 Le parent peut être modifié dans le formulaire, mais pas par `PUT`

Le formulaire affiche le champ « Espace parent » aussi bien en création qu’en modification. Lors d’une modification, le résultat est envoyé à `PUT /:id` par `modifierEspace`.

Or le service backend `modifier()` n’applique pas `parent_id`. Le changement de parent doit passer par `PATCH /:id/deplacer`, avec le champ `nouveau_parent_id`. Ainsi, modifier le parent dans le formulaire d’édition ne réalise pas le déplacement demandé.

Le formulaire affiche également l’école en édition, mais le service backend n’applique pas `ecole_id` dans `modifier()`. Le modèle Angular `ModificationEspaceForm` ne déclare d’ailleurs pas ce champ. Le changement d’école n’est pas une opération de déplacement implémentée.

### 4.4 Les types peuvent être sélectionnés, pas administrés dans l’interface

Le frontend charge et permet de choisir un type existant, mais ne propose pas de formulaire de création de type. Le backend a une route `POST /types` protégée par `gerer_espaces`. Le catalogue n’a pas de routes d’édition ou de suppression exposées dans le contrôleur.

Par ailleurs, le backend valide l’existence d’un type par la clé étrangère, mais le service de création d’espace ne vérifie pas que le type choisi est global ou rattaché à la même école. La page peut charger les types selon le filtre d’école courant, alors que le formulaire de création peut laisser choisir une autre école. L’association d’un type d’une autre école n’est donc pas empêchée explicitement par cette logique métier.

### 4.5 Les permissions affichées ne sont pas les permissions réelles

L’onglet « Permissions » du tiroir présente toujours trois cartes codées en dur (`interroger`, `alimenter`, `consulter_historique`). Le composant n’appelle aucune API pour déterminer les affectations réelles. Le texte « Permissions actives accordées via les affectations » donne donc une représentation trompeuse : aucune liste d’utilisateurs, de rôles ou de droits réels n’est affichée.

Dans le backend, l’API des affectations expose les rôles et les lignes d’affectation par utilisateur (`GET /affectations/utilisateurs/:id`) ainsi que les espaces interrogeables directs/hérités. La gestion des rôles et des affectations relève de modules distincts; elle ne se fait pas depuis ce panneau d’espace.

### 4.6 Les membres affichés sont fictifs

La section « Membres associés » contient des noms et rôles écrits en dur dans le HTML (« Marie K. », « Thomas S. », « Awa K. »). Elle n’est pas reliée aux utilisateurs, rôles ou affectations du backend.

### 4.7 Confidentialité présentée comme une autorisation

Le formulaire présente `public` comme « visible aussi des parents et invités », et le tiroir transforme `confidentialite === 'public'` en « Accès public : Oui ». Cette interprétation n’est pas établie par le contrôle d’accès backend : les accès sont déterminés par les affectations et permissions. L’existence d’un espace système `public` et d’un rôle Parent/invité n’implique pas que le champ `confidentialite` accorde lui-même ces droits.

Le texte du frontend doit donc être considéré comme une intention d’interface, pas comme une garantie de sécurité du backend.

### 4.8 Héritage présenté sans ses conditions

Le frontend affirme que les documents du parent sont consultables par tous ses descendants. Le backend n’accorde pas cet accès à tous les utilisateurs indistinctement : il faut une permission `interroger` sur un espace descendant, et l’héritage vers les ancêtres est limité aux espaces actifs et aux écoles actives. Les autres permissions, notamment `alimenter`, ne remontent pas dans l’arbre.

Le sens de l’héritage est important : une affectation `interroger` sur un descendant ouvre l’accès de recherche à ses ancêtres; une affectation au parent ne donne pas automatiquement accès à tous ses descendants.

### 4.9 Actions système présentées de façon incohérente

Le tiroir masque statut et suppression pour tout espace système. En revanche, le menu contextuel de la liste masque seulement la suppression et continue de proposer le changement de statut, la modification et le déplacement.

Le backend refusera le déplacement de tout espace système et la suppression de tout espace système. Il refusera également de désactiver séparément l’espace système `ecole`. La validation côté serveur reste déterminante; l’interface devrait rendre les actions indisponibles selon ces règles, ou afficher clairement le refus.

### 4.10 Permission de gestion non filtrée par école dans l’interface

La page calcule `peutGerer` avec `aPermission('gerer_espaces')`, qui indique que l’utilisateur possède cette permission dans au moins une école. Elle ne vérifie pas `peutDansEcole()` pour l’espace concerné. Un administrateur autorisé dans une école peut donc voir des actions de modification dans une autre école visible en lecture seule; le backend les refusera selon le périmètre de l’espace.

Cette différence n’accorde pas un accès indu, car le backend contrôle les écritures, mais elle produit des actions visibles qui échouent.

Sources principales de ces écarts : [`espaces-documentaires-page.component.ts`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/pages/espaces-documentaires-page.component.ts), [`espaces-documentaires-page.component.html`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/pages/espaces-documentaires-page.component.html), [`espace-detail-drawer.component.html`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/components/espace-detail-drawer/espace-detail-drawer.component.html), [`espace-form-modal.component.html`](./Memo-angular-admin-frontend/src/app/features/espaces-documentaires/components/espace-form-modal/espace-form-modal.component.html), [`session.service.ts`](./Memo-angular-admin-frontend/src/app/core/services/session.service.ts), [`espaces-documentaires.service.ts`](./Memo-nestjs-admin-backend/src/modules/espaces-documentaires/espaces-documentaires.service.ts), [`acces.service.ts`](./Memo-nestjs-admin-backend/src/modules/affectations/services/acces.service.ts).

## 5. Autres limites de présentation à garder en tête

- Le panneau Documents affiche un compteur fourni par l’espace, mais son contenu est un placeholder et renvoie vers le module Documents.
- Le formulaire de déplacement construit ses parents possibles à partir de la liste chargée (au plus 100 espaces), en excluant le même espace et les autres écoles. Il ne retire pas les descendants de la liste; le backend les refuse pour éviter un cycle.
- Le formulaire de création construit aussi ses choix de parents depuis les espaces chargés sans les filtrer sur l’école sélectionnée dans le formulaire. Le backend refusera un parent d’une autre école, mais l’interface peut proposer cette combinaison.
- Le backend fournit les ancêtres via une route dédiée, mais le frontend ne l’utilise pas actuellement.
- La suppression frontend affiche une confirmation générale; les contrôles « aucun enfant », « aucun document » et « espace non système » restent effectués par le backend.
- Le frontend doit continuer à traiter les réponses backend comme source de vérité après chaque écriture, en particulier pour les opérations que le backend peut refuser.

## 6. Base de réalignement recommandée

Pour réaligner l’interface sans confondre classification et autorisation :

1. Alimenter la vue arborescente depuis `GET /espaces-documentaires/arbre`, ou renommer l’écran actuel pour indiquer qu’il s’agit d’un regroupement par type.
2. Ajouter une vraie pagination et transmettre recherche/filtres au backend plutôt que de filtrer seulement la première page.
3. Séparer clairement création/modification d’un espace et déplacement; en édition, masquer ou désactiver parent et école, puis utiliser la route dédiée pour déplacer.
4. Évaluer les actions selon l’école de l’espace avec `peutDansEcole('gerer_espaces', ecole_id)`, tout en conservant les contrôles backend.
5. Remplacer les membres et permissions codés en dur par des données provenant des API d’affectations, ou supprimer ces sections tant qu’elles ne sont pas intégrées.
6. Présenter `confidentialite` comme une métadonnée tant que le backend ne l’applique pas à l’autorisation; réserver l’affichage « accès » aux droits réellement issus des affectations.
7. Afficher l’héritage documentaire avec ses conditions : permission `interroger`, sens descendant vers ancêtres et état actif.
8. Aligner les menus sur les règles des espaces système et afficher les erreurs métier renvoyées par le backend.
9. Ajouter une gestion du catalogue des types si elle est nécessaire; sinon présenter les types comme un catalogue administré ailleurs.

Cette liste décrit les travaux d’alignement possibles; elle ne modifie pas le comportement existant.

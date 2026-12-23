# Plan Flutter — Amani

Date : 6 octobre 2026. Statut : lot 1 en cours — projet `mobile/` créé, accueil branché API.

## Direction retenue

Créer une application mobile Flutter, Android en premier, puis préparer iOS. Conserver Next.js pour le site public, les liens partagés et l'administration. Les deux interfaces utilisent le même backend NestJS et la même base PostgreSQL : un compte et les mêmes données métier sur web et mobile.

Les photos de profil sont une décision produit à reprendre séparément. Elles ne bloquent pas la première version mobile : initiales et avatars déjà disponibles dans l'API suffisent au départ. Ne pas porter automatiquement le stockage navigateur IndexedDB vers Flutter ni décider d'un upload partagé dans ce chantier.

## État de départ vérifié

- `backend/` : modules users, auth, works, events et activity ; routes réutilisables ci-dessous examinées dans les contrôleurs locaux.
- `frontend/` : site Next.js conservé ; charte forêt / bronze, typographies et navigation servent de référence visuelle.
- Projet `mobile/` désormais créé : accueil connecté dans le code, client HTTP, thème, navigation et cinq tests. Événements, Publier et Profil sont encore des écrans d'attente.
- Contrôle du 6 octobre 2026 : Flutter 3.38.4 et Dart 3.10.3 exécutés ; analyse sans problème et cinq tests réussis.
- SDK Android détecté mais Java configuré inexécutable ; aucun appareil Android connecté, aucun APK trouvé. Le lot 1 reste partiel jusqu'au lancement et à la vérification réelle sur Android. Voir [mobile/ETAT-FLUTTER.md](mobile/ETAT-FLUTTER.md).
- Les rappels actuels du web restent locaux ; aucune API de push ou de téléchargement hors ligne trouvée dans les contrôleurs examinés.

## Première version mobile

Quatre entrées principales : Accueil, Événements, Publier, Profil. Un lecteur commun continue de fonctionner pendant la navigation entre écrans.

- Découvrir les nouveautés, la sélection éditoriale et les artistes ; écouter les fichiers audio directs et lire les poèmes sans compte.
- Ouvrir les liens YouTube, Spotify et autres plateformes dans leur application ou navigateur ; ne pas les traiter comme des fichiers audio directs.
- Inscription et connexion email/mot de passe, comptes visiteurs et artistes, affichage des statuts pending/verified/rejected/blocked.
- Profil personnel modifiable et profil public ; secrets et références communautaires jamais affichés publiquement.
- Calendrier des événements et accès à un live après connexion.
- Publication d'un fichier, lien ou texte et annonce d'événement pour un artiste vérifié. L'administration demeure sur le web.
- Interface française au départ, chaînes centralisées pour préparer les traductions communautaires FR/LN/SW. Les traductions LN/SW ne sont pas inventées.

Google Sign-In, notifications push, téléchargements persistants et solution définitive des avatars sont des lots suivants, dépendants de leur configuration et de décisions produit. Les liens externes ne seront pas téléchargeables arbitrairement.

## Architecture proposée

Arborescence du dépôt :

```text
Amani/
  backend/             API commune
  frontend/            web et administration
  mobile/              application Flutter à créer
    lib/
      app/             démarrage, routes, thème, configuration
      core/            client API, session sécurisée, erreurs
      features/
        home/
        works/
        player/
        auth/
        profiles/
        events/
        publishing/
    test/
    integration_test/
```

Séparer vues et modèles de présentation de la couche données : repositories, service HTTP et stockage. Une couche de cas d'usage supplémentaire ne sera ajoutée que si la complexité le justifie. Cette organisation suit les [recommandations Flutter](https://docs.flutter.dev/app-architecture/recommendations).

Choix proposés, à confirmer contre le SDK réellement utilisable au premier lot :

- Navigation : `go_router`.
- État et injection : `ChangeNotifier` et `provider`, suffisants pour le premier périmètre.
- Réseau : package `http`, modèles JSON typés, erreurs uniformes, délai d'attente et nouvelle tentative explicite. Voir le [guide réseau Flutter](https://docs.flutter.dev/cookbook/networking/fetch-data).
- Session : jeton Bearer conservé dans `flutter_secure_storage`, jamais de mot de passe conservé dans les préférences ou logs. Voir la [documentation du package](https://pub.dev/packages/flutter_secure_storage).
- Audio direct : `just_audio`, puis intégration `audio_service` pour le service de lecture et les commandes système. Voir les [packages du mainteneur](https://pub.dev/packages/just_audio) et [audio_service](https://pub.dev/packages/audio_service).

Les versions des dépendances seront fixées après vérification de compatibilité et conservées dans `pubspec.lock`. Aucun secret serveur, notamment JWT_SECRET ou identifiants PostgreSQL/SMTP, ne sera inclus dans l'application mobile.

## API existante à réutiliser

Ces routes sont présentes dans le code ; leur présence ne remplace pas un test intégré sur les environnements mobiles.

- Accueil et contenu : `GET /works`, `/works/featured`, `/works/:id`, `/users/artists`, `/users/:id`.
- Lecture : `GET /uploads/:filename`, `POST /works/:id/play`. La lecture directe doit distinguer MP3/audio, vidéo, texte et liens externes. Ne pas incrémenter le compteur à chaque reconstruction d'un widget.
- Comptes : `POST /users/register`, `/auth/login`, `GET /users/me`, `PATCH /users/me`.
- Récupération : `POST /auth/forgot-password`, `GET /auth/verify-reset-token`, `POST /auth/reset-password`. Indisponibilité SMTP à présenter clairement ; jamais de jeton de récupération affiché publiquement.
- Événements : `GET /events`, `/events/past`, `/events/:id/join` et `POST /events`.
- Publications : `POST /works/upload` (multipart, champ `file`) puis `POST /works`. Si le second appel échoue, ne pas prétendre que l'œuvre est publiée ; conserver un état de reprise explicite. La reprise d'upload par blocs n'existe pas actuellement.

Le serveur reste la source de vérité pour les rôles, la modération et les droits. Une réponse 401 efface la session et propose une reconnexion ; 403 explique le droit ou le statut manquant ; une panne réseau conserve un message de réessai, sans simuler une déconnexion ou un contenu vide.

## Réseau et environnement

- URL API passée par environnement, par exemple `--dart-define=API_BASE_URL=...`, avec valeurs dev/test/production séparées.
- Émulateur Android standard : `http://10.0.2.2:3001` rejoint la machine hôte. Sur téléphone réel, utiliser une URL joignable depuis le téléphone, telle que l'adresse LAN du PC sur le même réseau ou un environnement HTTPS. `localhost` sur le téléphone désigne le téléphone. Voir la [documentation Android des adresses réseau](https://developer.android.com/studio/run/emulator-networking-address).
- Les URLs de médias doivent être joignables aussi. En développement, adapter les URLs localhost uniquement pour la lecture ; garder l'URL originale fournie par l'API dans les données envoyées lors d'une publication, afin de préserver les contrôles d'ownership des uploads.
- Autoriser HTTP seulement dans la configuration Android de développement nécessaire ; HTTPS en release. L'application native ne dépend pas de CORS comme le navigateur, mais n'échappe pas aux règles d'authentification.
- Tests mutatifs et nouvelles fonctionnalités sur une base de développement dédiée. Aucun lancement avec synchronisation automatique du schéma ni migration sur la base existante pendant l'initialisation mobile.

## Lots de réalisation et critères de fin

### Lot 1 — Socle Android et premier parcours public

Travail : contrôler Flutter/Android/Java et l'appareil disponible ; créer `mobile/` ; définir thème et routes ; client API configurable ; brancher l'accueil sur les œuvres et la sélection existantes.

Critère : application démarrée sur un appareil ou émulateur Android, œuvres réellement chargées depuis NestJS, états chargement/vide/erreur distincts, nouvel essai après interruption réseau. Analyse Dart, tests du client et APK de debug réussis. Ni connexion utilisateur ni écrans fictifs présentés comme fonctionnels.

### Lot 2 — Découverte et lecteur principal

Travail : cartes d'œuvres, profil artiste, texte des poèmes, lecteur partagé pour audio direct, pause/reprise/déplacement dans le morceau, ouverture des plateformes externes. Respect du contenu retiré.

Critère : une œuvre audio est écoutée pendant le passage entre écrans ; un poème s'ouvre sans lecteur ; un lien externe ouvre la bonne destination. Les erreurs de média sont visibles et ne bloquent pas la navigation.

### Lot 3 — Comptes et profils

Travail : inscription visiteur/artiste, référence communautaire pour artistes, connexion email, stockage sécurisé du jeton, restauration de session, déconnexion, profil personnel et statuts. Récupération par email si SMTP est opérationnel. Avatars initiaux sans nouvelle politique de partage.

Critère : mêmes comptes sur web et Android ; reconnexion après expiration ; aucune donnée privée dans un profil public ; un artiste en attente comprend pourquoi il ne peut pas publier. Tests de session et d'accès réalisés avec comptes de développement dédiés.

### Lot 4 — Événements et publication

Travail : calendrier, filtres et accès au live après connexion ; formulaires fichier/lien/texte et événement, choix de fichier, validation et retour d'erreur. Bloquer les doubles soumissions ; signaler l'état d'un upload sans promettre une reprise inexistante.

Critère : un visiteur rejoint un live, mais ne publie pas ; un artiste vérifié publie une œuvre et annonce un événement ; un artiste bloqué est refusé côté API. Après échec réseau, aucun faux message de réussite ou doublon automatique.

### Lot 5 — Audio mobile et bêta Android

Travail : lecture en arrière-plan, commandes de notification/écran verrouillé, interruptions par appel ou autre audio, casque débranché, arrêt du lecteur et économie de données. Tester l'application sur un téléphone réel, une connexion lente et une session longue. Préparer un APK de démonstration ; définir identité de l'application et signature avant une publication store.

Critère : lecture contrôlable écran éteint, interruption/reprise cohérente, aucun téléchargement automatique de gros médias, parcours complet validé sur téléphone réel. APK release et procédure de configuration documentés ; pas de publication sur un store incluse sans demande.

### Lots suivants — besoins spécifiques

- Notifications : tokens appareils, service d'envoi mobile, permission au bon moment, rappels serveur. Le canal mobile et le Web Push de la PWA partagent les règles métier, mais pas la même intégration. Les routes nécessaires seront de nouvelles API, pas des routes existantes annoncées.
- Hors ligne : téléchargement volontaire de fichiers autorisés, quotas, suppression, synchronisation et traitement des retraits quand le réseau revient. Une copie déjà téléchargée ne peut pas être immédiatement révoquée sur un appareil hors ligne.
- Google Sign-In : configuration Android/OAuth et validation des audiences attendues par le backend avant activation.
- Traductions : fichiers français, lingala et swahili avec validation communautaire.
- Photos : décision séparée sur visibilité locale/partagée et copie serveur ; préserver l'original sur l'appareil.
- iOS : tests et compilation avec macOS/Xcode, configuration propre et signature. Voir le [guide de livraison iOS Flutter](https://docs.flutter.dev/deployment/ios).

## Ordre des premières actions

1. Vérifier la chaîne Android et identifier l'appareil de test disponible.
2. Créer `mobile/` et un environnement API de développement explicite.
3. Construire l'accueil connecté et valider le lot 1 avant d'étendre les fonctionnalités.

Ce plan ne fixe pas de délai ou de budget avant diagnostic de l'environnement et premier build Android. Il décrit le travail restant, pas une application déjà implémentée.

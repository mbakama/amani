# État Flutter — contrôle du 6 octobre 2026

## Conclusion

Mise à jour après vérification du chemin PyCharm : Flutter pointe désormais vers `E:/pycharm/PyCharm 2026.1.4/jbr`. Ce runtime fonctionne et fournit `javac`, mais sa version est Java 25.0.3, non officiellement supportée pour exécuter Gradle 8.14. Voir la [matrice Gradle](https://docs.gradle.org/current/userguide/compatibility.html). Le build de vérification a été interrompu pendant le téléchargement de Gradle, avant production d'un APK. L'installation JDK 17 annoncée reste à terminer et à vérifier ; une ancienne entrée Oracle JDK 17 dans le registre ne correspond plus à des exécutables utilisables à son emplacement déclaré.

Le lot 1 est partiellement implémenté et les vérifications de code passent. Il n'est pas validé sur Android : chaîne Java bloquée, aucun appareil Android connecté et aucun APK trouvé dans `mobile/build/` lors du contrôle.

## Déjà implémenté

- Projet `mobile/` avec dossiers Android et iOS générés, dépendances et `pubspec.lock`.
- Démarrage Flutter, thème forêt/bronze, navigation à quatre onglets avec go_router.
- Client HTTP avec URL configurable, délai de 20 secondes, décodage JSON et erreurs explicites.
- Modèles d'œuvres et d'artistes ; repository appelant `GET /works` et `GET /works/featured`.
- Accueil : cartes d'œuvres, sélection éditoriale, nouveautés, indicateur de chargement, état vide, erreur, bouton Réessayer et rafraîchissement par glissement.
- Organisation séparant interface, controller et repository ; injection via Provider.

Le branchement API est présent dans le code. Cela ne prouve pas encore que l'application Android charge réellement ces données depuis un téléphone.

## Vérifications effectuées

- `flutter analyze --no-pub` : réussi, aucun problème signalé.
- `flutter test --no-pub --reporter expanded` : 5 tests réussis. Couverture actuelle : décodage d'une œuvre, liste simulée, erreur réseau, erreur HTTP et accueil vide. Les appels API sont simulés dans ces tests.
- `flutter doctor -v` : Flutter 3.38.4 et Dart 3.10.3 opérationnels ; SDK Android détecté dans `E:/Android/Sdk` ; Java configuré inexécutable à l'emplacement indiqué par Flutter.
- Appareils détectés par doctor : Windows, Chrome et Edge ; aucun Android connecté.
- `GET http://localhost:3001/works` : HTTP 200, avec une œuvre au moment du contrôle. Cette vérification est faite depuis Windows, pas depuis Android.
- Recherche des APK dans le dossier de build : aucun trouvé.

Aucune application n'a été lancée sur Android pendant ce contrôle, aucune installation ou modification de la chaîne Android effectuée, aucun code applicatif modifié et aucune donnée métier créée ou changée. Le rendu et le parcours mobile réels restent non vérifiés. Les outils IronBee imposés par la règle locale pour une vérification navigateur ne sont pas disponibles dans cette session ; aucun autre outil navigateur n'a été utilisé pour ce contrôle.

## Non implémenté

- Événements, Publier et Profil : ce sont des `PlaceholderScreen`, pas des fonctions disponibles.
- Détail d'œuvre, profil artiste interactif, lecture du poème et ouverture de liens externes.
- Lecteur audio : aucune dépendance ou logique de lecture trouvée ; les cartes ne déclenchent pas de lecture.
- Inscription, connexion, stockage sécurisé du jeton, restauration de session et édition du profil mobile.
- Accès aux lives, formulaires et upload mobile.
- Audio en arrière-plan, commandes système et traitement des interruptions.
- Notifications, téléchargements hors ligne, traductions et solution définitive des photos.
- Validation iOS : le dossier généré ne constitue pas un build ou un test iOS.

## À régler avant validation du lot 1

1. Corriger la configuration Java de Flutter vers un JDK installé et compatible avec la chaîne Gradle du projet.
2. Démarrer un émulateur ou connecter un téléphone Android.
3. Construire un APK debug et démarrer l'application avec l'URL API adaptée.
4. Vérifier de vraies données dans l'accueil, puis une coupure réseau et le bouton Réessayer sur Android.

## Points à améliorer repérés dans le code

- `Work.listFromJson` retourne une liste vide quand la réponse n'est pas une liste : un format API invalide peut ressembler à une absence de contenu.
- `android:usesCleartextTraffic="true"` est dans le manifeste principal : il s'applique aussi aux builds release, alors que le plan prévoit HTTP seulement en développement.
- La configuration release utilise encore la clé de signature debug. C'est un réglage de scaffolding à remplacer avant une livraison publique.
- Les polices Google sont utilisées sans assets de polices déclarés dans pubspec ; rendre leur disponibilité hors ligne explicite avant le lot audio/bêta.
- Les cinq tests ne couvrent pas encore la sélection éditoriale, un accueil avec contenu, le délai dépassé, le réessai après erreur ou le cycle de vie des requêtes.

Ces points sont des observations de contrôle, pas des corrections appliquées dans cette étape.

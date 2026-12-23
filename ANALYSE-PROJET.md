# Analyse du projet Amani — 6 octobre 2026

> Cette analyse decrit l'etat avant correction. Les corrections implementees et leurs verifications sont documentees dans [CORRECTIONS.md](CORRECTIONS.md).

## Conclusion

Amani possède un socle de MVP cohérent, mais sa mise en production doit attendre la correction de deux problèmes critiques de sécurité et du typage frontend. Analyse du code local, sans modification du code applicatif ni des données métier.

## Architecture et couverture

- API NestJS 10, TypeORM et PostgreSQL, organisée en modules auth, users, works, events et activity.
- Frontend Next.js 14 / React 18, Tailwind et PrimeReact ; configuration PWA, lecteur audio partagé et interfaces publiques et administratives distinctes.
- Comptes visiteurs/artistes/admin ; publication réservée aux artistes vérifiés ou administrateurs ; validation et blocage par administration.
- Œuvres génériques musique/slam/poème, sources fichier/lien/texte ; sélection éditoriale et modération.
- Événements, lien de diffusion réservé aux comptes connectés ; journal administratif.
- Points solides : contrôles d'accès dans le backend, bcrypt pour les mots de passe, contrôle de l'audience Google et de l'email vérifié, liste blanche des champs entrants, réponses événements construites explicitement.

## Corrections prioritaires

### Critique — Réinitialisation sans preuve de possession de l'email

`backend/src/auth/auth.service.ts:66-103` : forgotPassword retourne le jeton et le lien dans la réponse publique, et écrit le lien dans les logs. Avec l'adresse d'un compte à mot de passe, un appelant peut récupérer le jeton puis définir un nouveau mot de passe via reset-password, y compris pour un administrateur. Aucun envoi email n'est nécessaire dans ce flux actuel.

Correction : envoyer le lien uniquement à l'adresse du compte, réponse HTTP générique identique, aucun jeton dans la réponse ni les logs. En attendant l'envoi email, désactiver ce flux publiquement. Ajouter une limitation des tentatives.

### Critique — Données sensibles dans les œuvres publiques

`backend/src/works/works.service.ts:37-64,159-169` : chargement de la relation artist puis retour de l'entité complète. Les colonnes de User ne sont pas exclues de la sélection : passwordHash, passwordResetToken, email et verificationReference sont transmis avec artist. Le filtrage UsersService.toPublic n'est pas appliqué à ces relations.

Vérification : invocation de findAll sur le service compilé, dépôt simulé et données synthétiques ; les quatre champs restent présents. Ce test démontre la sérialisation, sans requête HTTP ni connexion PostgreSQL.

Correction : DTO public explicite pour chaque œuvre et son artiste, sélection SQL limitée et exclusion par défaut des secrets. Réserver les références communautaires aux administrateurs.

### Élevée — Modération contournable via l'API profil

`backend/src/users/users.service.ts:99-106,233-242` : GET /users/:id charge toutes les œuvres et les retourne sans filtre de modération. Une œuvre retirée et son URL restent accessibles dans la réponse API. ProfileView filtre l'affichage public, mais ce filtre navigateur ne protège pas les données.

Vérification : dépôt simulé contenant une œuvre removed ; getPublicProfile conserve cette œuvre. Les fichiers locaux sont également servis publiquement par main.ts, indépendamment du statut de modération.

Correction : filtrer les œuvres publiées côté serveur pour les profils publics, distinguer profil privé et public et décider de la révocation des liens médias retirés.

### Bloquant technique — 12 erreurs TypeScript frontend

`frontend/components/icons/MediaIcons.tsx:56-67` : withSize attend FC<IconProps> fondé sur SVGProps ; les composants @primeicons/react ont un type style incompatible. `npx tsc --noEmit --incremental false` échoue avec 12 TS2345.

Correction : adapter le wrapper aux props réellement exportées par la bibliothèque, puis contrôler TypeScript et le build Next.js complet.

### Élevée, conditionnelle — Secret JWT de secours connu

`backend/src/auth/auth.module.ts:18` et `backend/src/auth/strategies/jwt.strategy.ts:16` utilisent dev-secret-change-me si JWT_SECRET manque. Cette configuration rend les jetons forgeables lorsque le secret est absent. L'existence d'un secret dans l'environnement déployé n'a pas été vérifiée.

Correction : refuser le démarrage sans secret valide en production et valider les variables requises.

### Élevée — Synchronisation automatique du schéma

`backend/src/app.module.ts:30` active synchronize: true sans distinction d'environnement. Un démarrage sur une base de production peut modifier son schéma. Aucune migration TypeORM versionnée trouvée ; le script SQL de réparation des statuts ne constitue pas un système de migrations.

Correction : migrations versionnées, synchronisation limitée au développement, sauvegardes et procédure de restauration vérifiée.

## Robustesse et exploitation

- CreateWorkDto ne vérifie pas la cohérence sourceType/contenu : une œuvre file peut être créée sans fileUrl, link sans externalUrl, text sans textContent. durationSeconds n'a pas de validation numérique ; titres et champs texte ont peu de limites.
- Upload limité à 200 Mo et aux extensions autorisées, mais sans contrôle du contenu réel, quota par utilisateur ou nettoyage des fichiers orphelins. Le stockage dépend du disque local du backend.
- Les listes œuvres/artistes/événements ne sont pas paginées ; la validation JWT charge les œuvres du compte à chaque requête authentifiée, ce qui devient coûteux avec le volume.
- Aucun script de tests dans les deux package.json ni fichiers de tests applicatifs trouvés dans l'inventaire examiné.
- L'accueil remplace les erreurs API par des tableaux vides : une panne peut ressembler à une plateforme sans contenu.
- L'administration réapplique le mot de passe ADMIN_PASSWORD au compte existant à chaque démarrage, via ensureBootstrapAdmin ; une modification du mot de passe dans le profil peut donc être annulée au redémarrage.
- CORS accepte toute origine avec credentials ; restreindre aux domaines attendus avant exposition publique.

## Écarts produit et documentation

- Les rappels événements sont uniquement des IDs en localStorage ; aucune notification réelle ni planification serveur.
- FR/LN/SW annoncé dans le cahier des charges ; aucun socle de traduction trouvé dans le code examiné.
- Un visiteur ne peut pas demander à devenir artiste après inscription.
- La référence communautaire est facultative dans CreateUserDto alors que le cahier des charges la demande pour les artistes.
- Administration événements et traitement structuré des signalements restent à compléter.
- SUITE.md place R2 en priorité ; PROCHAINES-ETAPES.md place les notifications en priorité. Harmoniser ces documents après avoir ajouté la sécurité et la compilation comme prérequis.

## Validation effectuée et limites

- npm run build dans backend : réussi.
- npx tsc --noEmit --incremental false dans frontend : échec, 12 erreurs d'icônes.
- Deux vérifications de services compilés avec données synthétiques : exposition des champs sensibles et maintien d'œuvres retirées confirmés.
- Aucun appel API métier, aucune migration ni démarrage du backend : le bootstrap admin et synchronize pourraient modifier les données au démarrage.
- Pas de vérification visuelle navigateur, de test PWA sur téléphone, de parcours HTTP intégré ou d'audit des dépendances. Le contrôle TypeScript ne remplace pas le build production frontend.

## Ordre de travail proposé

1. Sécuriser reset-password et les réponses publiques ; corriger le filtrage de modération.
2. Réparer le typage frontend et valider le build de production.
3. Sécuriser la configuration de production, les migrations et le bootstrap admin.
4. Valider les contenus, contrôler les uploads et préparer stockage durable, quotas et pagination.
5. Reprendre la feuille de route : notifications, administration événements, transition visiteur/artiste et traductions communautaires.

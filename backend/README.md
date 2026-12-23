# Amani — Backend (NestJS)

## Modules

- `users/` — comptes artistes et visiteurs, verification communautaire
- `works/` — modele generique d'oeuvre (musique / slam / poeme), evolutif
- `events/` — evenements et lives, acces au lien de diffusion reserve aux comptes connectes
- `auth/` — JWT, guards par role (`ArtistGuard`, `AdminGuard`)

## Notes importantes

- Node.js 20 ou plus recent est requis (verification effectuee avec Node 24).
- `synchronize` est desactive par defaut et toujours desactive en production. Pour une base jetable de developpement seulement, `DATABASE_SYNCHRONIZE=true` permet une synchronisation explicite.
- Compte admin : renseigner `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` dans `.env`. Creation uniquement si l'adresse est libre. Un compte admin existant garde son mot de passe ; une adresse d'un compte non admin provoque un refus, sans promotion automatique.

## Configuration de production

`npm run start:prod` impose `NODE_ENV=production`. Configurer avant le demarrage :

- `JWT_SECRET` : secret aleatoire unique d'au moins 32 caracteres, sans valeur de secours. Generation locale : `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- `FRONTEND_URL` : origine HTTPS de l'application.
- `CORS_ORIGINS` : origines HTTPS autorisees, separees par des virgules, sans chemin ni slash final ; a defaut, `FRONTEND_URL` est utilise.
- `API_PUBLIC_URL` : origine publique HTTPS de l'API, necessaire aux URLs des uploads.
- `DATABASE_URL` ou les variables `DATABASE_*`.

Ne pas exposer les anciennes valeurs de secret, les fichiers `.env` ou les identifiants SMTP.

## Reinitialisation par email

Configurer `SMTP_HOST`, `SMTP_PORT` (587 par defaut), `SMTP_FROM`, et si requis `SMTP_USER` / `SMTP_PASSWORD`. TLS est obligatoire : STARTTLS sur 587, TLS direct sur 465. Voir la [documentation SMTP Nodemailer](https://nodemailer.com/smtp).

Sans SMTP ou URL frontend, la demande retourne 503 avec un message clair, quelle que soit l'adresse fournie. Une demande valide retourne seulement un message generique ; le jeton est envoye a l'adresse du compte, jamais dans la reponse HTTP ou les logs. Les anciens jetons emis avant ce correctif sont invalides. Les nouveaux expirent en une heure et sont consommes atomiquement une seule fois.

Les erreurs de livraison sont journalisees sans contenu sensible. La reponse publique reste identique pour une adresse absente, un compte Google ou un compte a mot de passe. Le transport SMTP reel doit etre configure et teste avant ouverture du service ; aucun email reel n'a ete envoye pendant les verifications.

La limitation auth est locale au processus : 20 requetes par IP sur 15 minutes. Une deployment multi-instance doit ajouter une limite partagee au reverse proxy. Les JWT existants ne sont pas revoques par un changement de mot de passe : si l'ancienne API a ete exposee, renouveler le secret JWT pour invalider les anciennes sessions.

## Medias et moderation

Les uploads sont controles par signature de fichier et extension, avec une limite de 200 Mo. Le nouveau controle ne transcode pas et ne remplace pas une analyse antivirus. Un fichier de proprietaire accompagne chaque nouvel upload ; un autre artiste ne peut pas republier cet upload comme son propre fichier local.

`GET /uploads/:filename` ne sert que les fichiers references par une oeuvre FILE publiee. Les fichiers orphelins, signales ou retires ne sont pas servis. Les liens de medias tiers restent sous le controle de leur hebergeur. `Cache-Control: no-store` et la politique PWA evitent de contourner un retrait via le cache de l'application ; une copie deja telechargee ne peut pas etre revoquee.

Le profil public masque email, reference communautaire, identifiant Google et secrets. `/users/me` garde les donnees du titulaire et ses statuts de moderation. Les informations utiles a la validation restent accessibles aux administrateurs authentifies.

## Migrations (aucune execution automatique)

Les scripts CLI utilisent `dist/data-source.js`, avec `synchronize=false` et `migrationsRun=false`.

Pour une **base neuve et vide**, apres verification de la cible et sauvegarde eventuelle :

```sh
npm run build
npm run migration:show
npm run migration:run
```

La migration initiale refuse de s'appliquer si l'une des tables applicatives existe deja. Pour une **base existante**, ne pas appliquer cette baseline : comparer d'abord son schema avec les entites et la migration initiale, sur une copie restauree. Si le schema correspond exactement, la baseline peut etre enregistree comme deja appliquee via `npm run migration:run -- --fake`. Cette commande ecrit l'historique des migrations ; elle ne doit jamais etre executee sans comparaison et sauvegarde prealables. Si le schema differe, preparer une migration d'alignement specifique.

`npm run migration:revert` supprime les tables de cette baseline et leurs donnees : reserve a une base jetable, pas a une base utilisateur. Les migrations n'ont pas ete executees ni validees contre un PostgreSQL reel pendant le correctif.

## Verification du correctif

```sh
npm run build
npm test
```

Les tests utilisent des donnees synthetiques et des repositories simules. Le test HTTP demarre une API isolee sur un port aleatoire, avec de vrais JWT et guards, sans PostgreSQL ni bootstrap admin. Il couvre les reponses publiques, les droits de publication/moderation et les erreurs de validation.

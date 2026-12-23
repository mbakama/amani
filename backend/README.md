# Amani — Backend (NestJS)

## Modules

- `users/` — comptes artistes et visiteurs, verification communautaire
- `works/` — modele generique d'oeuvre (musique / slam / poeme), evolutif
- `events/` — evenements et lives, acces au lien de diffusion reserve aux comptes connectes
- `auth/` — JWT, guards par role (`ArtistGuard`, `AdminGuard`)

## Notes importantes

- Node.js 20 ou plus recent est requis (verification effectuee avec Node 24).
- `synchronize` est desactive par defaut et toujours desactive en production. Pour une base jetable de developpement seulement, `DATABASE_SYNCHRONIZE=true` permet une synchronisation explicite.
- Compte admin : renseigner `ADMIN_PHONE` (et/ou `ADMIN_EMAIL`), `ADMIN_PASSWORD` et `ADMIN_NAME` dans `.env`. Cree au demarrage s'il n'existe pas. Un admin existant garde son mot de passe, sauf avec `ADMIN_RESET_PASSWORD=true` (a retirer ensuite) ; seul un numero manquant est ajoute. Si le numero ou l'email appartient a un compte non admin, l'API refuse de demarrer. Apres un changement de numero de l'admin dans son profil, mettre aussi `ADMIN_PHONE` a jour (ou vider `ADMIN_PASSWORD`) : sinon un second compte admin peut etre cree avec l'ancien numero au redemarrage.

## Connexion par telephone

`POST /auth/login` attend `identifier` (numero) et `password`. Les numeros sont valides puis enregistres au format E.164 ; sans indicatif, ils sont lus comme RDC. Seuls les mobiles de RDC (+243) sont acceptes pour le moment (`src/users/phone.ts`). L'email n'est accepte que pour les anciens comptes qui n'ont pas encore de numero ; une fois le numero ajoute au profil, seul celui-ci fonctionne.

### Verification du numero a l'inscription

1. `POST /users/register/code` avec `phone` envoie un code a 6 chiffres. Reponse : `required`, `phone`, `expiresInSeconds`, `resendInSeconds`.
2. `POST /users/register` avec le champ `code` en plus cree le compte et remplit `phoneVerifiedAt`.

Pour changer ou ajouter un numero depuis le profil, memes regles : `POST /users/me/phone-code` avec le nouveau `phone`, puis `PATCH /users/me` avec `phone` et `code`. L'ancien numero reste actif tant que le code n'est pas accepte.

Un code expire apres 10 minutes, sert une seule fois et accepte 5 essais. Renvoi possible apres 60 secondes (l'ancien code est alors annule), 5 envois par numero et par 24 h, 20 demandes par IP sur 15 minutes. Seul un HMAC du code est enregistre ; changer `JWT_SECRET` annule les codes en cours.

`SMS_PROVIDER` choisit l'envoi :

- vide : aucune verification. L'etape 1 repond `required: false` et l'inscription se fait sans code.
- `log` : developpement seulement, le code s'affiche dans les logs de l'API. L'API refuse de demarrer ainsi en production.

Pour tester sans lire les logs, `SMS_EXPOSE_CODE=true` ajoute le champ `code` a la reponse des deux demandes de code. Desactive par defaut, il exige `SMS_PROVIDER=log` et l'API refuse de demarrer ainsi en production. Ne pas l'activer sur un serveur ouvert au public, meme de test : n'importe qui pourrait valider n'importe quel numero.

Pour brancher un vrai fournisseur : ecrire une classe `SmsSender` et l'ajouter dans `createSmsSender` (`src/phone-verification/sms-sender.ts`).

## Configuration de production

`npm run start:prod` impose `NODE_ENV=production`. Configurer avant le demarrage :

- `JWT_SECRET` : secret aleatoire unique d'au moins 32 caracteres, sans valeur de secours. Generation locale : `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- `FRONTEND_URL` : origine HTTPS de l'application.
- `CORS_ORIGINS` : origines HTTPS autorisees, separees par des virgules, sans chemin ni slash final ; a defaut, `FRONTEND_URL` est utilise.
- `API_PUBLIC_URL` : origine publique HTTPS de l'API, necessaire aux URLs des uploads.
- `DATABASE_URL` ou les variables `DATABASE_*`.

Ne pas exposer les anciennes valeurs de secret, les fichiers `.env` ou les identifiants SMTP.

## Reinitialisation du mot de passe

L'artiste demande un reset via `POST /auth/forgot-password` (numero ou email). La demande est journalisee ; l'administrateur genere le lien via `POST /auth/admin/reset-link` et le transmet hors bande. Le jeton expire en une heure, est hashé cote serveur et n'apparait jamais dans les logs. La reponse publique reste identique que le compte existe ou non (anti-enumeration).

La limitation auth est locale au processus : 20 requetes par IP sur 15 minutes. Une deployment multi-instance doit ajouter une limite partagee au reverse proxy. Les JWT existants ne sont pas revoques par un changement de mot de passe : si l'ancienne API a ete exposee, renouveler le secret JWT pour invalider les anciennes sessions.

### Code par SMS (Infobip)

Remplir `INFOBIP_BASE_URL` et `INFOBIP_API_KEY` dans `.env`, puis lancer `npm run infobip:setup` : le script cree l'application 2FA et le modele de SMS, et ecrit leurs ID dans `.env`. Redemarrer ensuite l'API.

`POST /auth/forgot-password` avec `channel: "sms"` envoie un code a 6 chiffres et renvoie un `requestId`. `POST /auth/verify-reset-code` (`requestId`, `code`) renvoie un jeton de 15 minutes pour `POST /auth/reset-password`. Limites : 5 essais par code, un envoi par minute et 3 par jour et par compte. Sans `channel`, sans configuration, sans numero ou si l'envoi echoue, la demande arrive chez l'administrateur comme avant. Le compte admin peut aussi recevoir un code ; sans SMS, il utilise `ADMIN_RESET_PASSWORD`.

Les demandes en cours sont gardees en memoire : un redemarrage oblige a redemander un code, et une deployment multi-instance demanderait un stockage partage.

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

La migration initiale refuse de s'appliquer si l'une des tables applicatives existe deja. Pour une **base existante**, creee avant les migrations, faire une sauvegarde, essayer d'abord sur une copie restauree, puis :

```sh
npm run build
npm run migration:adopt
```

Cette commande enregistre la migration initiale comme deja appliquee, puis execute les suivantes (telephone, email facultatif, codes SMS), sans supprimer de donnees. Elle ne compare pas le reste du schema : si la base a ete modifiee a la main, la comparer d'abord aux entites. Si la migration initiale est deja enregistree, `npm run migration:run` suffit.

`npm run migration:revert` sur la migration initiale supprime les tables et leurs donnees : reserve a une base jetable, pas a une base utilisateur.

## Verification du correctif

```sh
npm run build
npm test
```

Les tests des codes SMS demandent un PostgreSQL et sont ignores sans lui : `TEST_DATABASE_URL=postgresql://... npm test`. Ils n'utilisent qu'un schema a part, supprime a la fin.

Les autres tests utilisent des donnees synthetiques et des repositories simules. Le test HTTP demarre une API isolee sur un port aleatoire, avec de vrais JWT et guards, sans PostgreSQL ni bootstrap admin. Il couvre les reponses publiques, les droits de publication/moderation et les erreurs de validation.

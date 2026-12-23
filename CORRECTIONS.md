# Correctifs Amani — 6 octobre 2026

## Corrections implementees

- Reinitialisation du mot de passe par email SMTP configurable ; aucun jeton ou lien dans les reponses ou logs. Sans configuration email, erreur 503 explicite. Reponses identiques pour compte absent, Google ou a mot de passe.
- Invalidation des anciens jetons de reset exposes, controle du format, expiration et consommation atomique a usage unique. Changer son mot de passe depuis le profil invalide aussi son jeton de reset.
- DTO explicites pour artistes et oeuvres ; secrets exclus par defaut des requetes TypeORM. Email, identifiant Google et reference communautaire exclus des vues publiques.
- Separation profil public/profil personnel ; filtre de moderation cote serveur, y compris sur le detail et le compteur de lecture.
- Acces aux fichiers locaux conditionne a une oeuvre publiee ; controle des chemins et origine des URLs, signatures de fichiers, proprietaire des nouveaux uploads. Les fichiers des autres artistes ne peuvent pas etre revendiques comme fichiers locaux.
- JWT sans secret de secours, secret fort requis en production ; CORS limite aux origines configurees. Compte admin existant preserve au redemarrage, sans promotion automatique d'un compte non admin.
- Synchronisation du schema sur opt-in en developpement uniquement, jamais en production. Baseline TypeORM et commandes CLI ajoutees, aucune execution automatique.
- Limitation des requetes auth par IP et absence de cache des reponses authentifiees.
- Validation des contenus selon leur source, URLs HTTP(S), durees entieres positives, limites des textes, reference communautaire requise pour artistes.
- Correction des 12 erreurs TypeScript des icones. Formulaire reset adapte a l'envoi email avec messages accessibles. Une panne API sur l'accueil ne ressemble plus a une liste vide normale.
- PWA : API, pages et medias sur le reseau, seuls les assets statiques sont caches ; nettoyage des anciens caches API/pages/medias a l'activation du nouveau service worker. Les images d'exploration hero-candidates sont exclues du precache pour limiter les telechargements inutiles.
- Fraunces et Outfit sont integrees localement via Fontsource : memes familles et graisses, sans requete Google Fonts pendant le build.

## Verifications

- Build NestJS reussi avec Node 24.
- Build Next.js de production reussi apres les corrections, y compris compilation du service worker personnalise.
- 19 tests Node passent, dont un test HTTP avec vrais JWT et guards et un controle du transport email simule. Aucune connexion PostgreSQL ni SMTP reel.
- Verification Chrome du formulaire reset : reponse generique sans lien public, erreur SMTP lisible, navigation clavier ; pas de debordement a 320, 768, 1024 et 1440 pixels.
- Inscription artiste : reference communautaire obligatoire. Aucun `pageerror` navigateur dans les parcours verifies. Pas de cache runtime API `cross-origin` ou `apis` observe.
- Page de secours PWA verifiee dans Chrome en coupant le reseau ; l'accueil n'est plus cache et les images hero-candidates ne sont plus prechargees. Le build final reussit avec les polices locales, sans acces Google Fonts.
- Metadonnees TypeORM inspectees hors connexion pour le schema initial ; aucune migration executee.

## Configuration requise

- Node 20+ : le Node 18.8 initial du terminal est trop ancien. Les verifications ont utilise le Node 24 deja installe sur cette machine.
- JWT_SECRET unique ; au moins 32 caracteres en production. Une configuration absente ou utilisant l'ancien exemple connu empeche le demarrage.
- FRONTEND_URL, CORS_ORIGINS et API_PUBLIC_URL adaptes au domaine reel ; HTTPS en production.
- SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER/SMTP_PASSWORD selon le fournisseur. Sans SMTP, la recuperation par email est volontairement indisponible. L'envoi email reel n'a pas ete teste.
- Base existante : comparer/restaurer le schema avant toute adoption de la baseline ; voir backend/README.md. La baseline n'est pas faite pour s'appliquer directement a la base existante.

## Limites et suite du produit

### Photo de profil locale — ajout du 6 octobre 2026

Le champ URL avatar a ete remplace par un bouton de selection dans les deux formulaires de profil. Les images choisies sont decodees et reduites localement, puis conservees dans IndexedDB par compte ; aucun appel API ne transmet la photo. L'original n'est ni deplace ni modifie. Choisir ou retirer une photo est immediat, independamment de l'enregistrement des autres informations du profil.

Verification : build Next.js reussi ; selection d'une image du projet, affichage via une URL blob locale, maintien apres rechargement, refus d'une fausse image sans remplacer la precedente et retrait verifies dans le navigateur. L'image de test a ete retiree. Aucun smartphone physique n'a ete teste. Une photo locale n'est pas publique, ne passe pas d'un appareil a l'autre et disparait si les donnees du site sont effacees.

Aucune migration ni modification de donnees existantes ; aucun demarrage de l'API connectee a la base. Les tests ne remplacent pas une verification de deploiement avec PostgreSQL, SMTP et mobile reel.

Stockage durable R2, quotas, nettoyage d'orphelins, pagination, notifications push, traductions, administration des evenements et demande visiteur vers artiste restent a implementer. La limite auth actuelle est locale au processus ; une limite partagee est necessaire pour plusieurs instances.

Les JWT existants restent valides jusqu'a expiration : si l'ancienne API a ete accessible, renouveler le secret JWT au deploiement. Les copies deja telechargees et les liens chez des fournisseurs tiers ne peuvent pas etre revoques par Amani.

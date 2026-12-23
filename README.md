# Amani

Plateforme de partage artistique pour les musiciens, slameurs et poetes baha'is de RDC.

## Structure

- `backend/` — API NestJS (auth, artistes, oeuvres, evenements)
- `frontend/` — Application Next.js (PWA), 4 ecrans : accueil, profil, publication, evenements
- `mobile/` — Application Flutter (Android d'abord) ; voir `mobile/README.md` et `PLAN-FLUTTER.md`

## Demarrage rapide

Node.js 20 ou plus recent est requis. Consulter `backend/README.md` pour les secrets, SMTP et migrations avant de demarrer.

### 1. Backend

    cd backend
    cp .env.example .env   # DATABASE_*, JWT_SECRET, GOOGLE_CLIENT_ID (optionnel)
    openssl rand -hex 32   # a coller dans JWT_SECRET : l'API refuse de demarrer sans
    npm install
    npm run start:dev      # API sur http://localhost:3001

Necessite une base PostgreSQL (locale ou hebergee, ex. Railway).

### 2. Frontend

    cd frontend
    cp .env.example .env.local
    npm install
    npm run dev             # App sur http://localhost:3000

## Ce qui est deja fonctionnel

- Modele de donnees "oeuvre" generique (musique / slam / poeme) — evolutif sans refonte, voir `backend/src/works/entities/work.entity.ts`
- Deux niveaux de compte : artiste (valide par un admin) et visiteur (inscription legere, requise pour rejoindre un live)
- 4 ecrans frontend connectes a l'API : accueil, profil, publication, evenements
- Selection editoriale hebdomadaire (`isFeatured` sur les oeuvres)
- Auth telephone/mot de passe (email facultatif) + Google Sign-In (JWT)
- Routes : `/connexion`, `/inscription`, `/profil/moi` (profil connecte)
- Espace admin `/admin` — panel (sidebar, artistes, selection editoriale)
- **PWA** : installable (manifest + service worker), page hors-ligne `/offline`

### Installer l'app (PWA)

1. Build de production (le SW n'est pas actif en `next dev`) :

       cd frontend
       npm run build
       npm start

2. Ouvre `http://localhost:3000` (ou ton URL HTTPS en prod).
3. Sur mobile : menu du navigateur → **Ajouter a l'ecran d'accueil** / Installer.
4. Sur Chrome desktop : icone d'installation dans la barre d'adresse.

## Compte admin

Dans `backend/.env` :

    ADMIN_PHONE=0812345678
    ADMIN_EMAIL=ton@email.com   # facultatif
    ADMIN_PASSWORD=motdepassefort
    ADMIN_NAME=Admin Amani

Au demarrage de l'API, le compte est cree uniquement si le numero et l'adresse sont libres. Un administrateur existant garde son mot de passe (un `ADMIN_PHONE` manquant est ajoute a son compte) ; si le numero ou l'adresse appartient a un compte non admin, l'API refuse de demarrer.
Connecte-toi ensuite sur `/profil/moi`, puis ouvre `/admin`.

### Code de verification a l'inscription

En developpement (`SMS_PROVIDER=log`), le code a 6 chiffres s'affiche dans les logs de l'API.
Aucun fournisseur SMS n'est encore branche : voir `backend/README.md`.

### Mot de passe oublie

Si Infobip est configure (voir `backend/README.md`), un code arrive par SMS. Sinon, ou si le SMS
n'arrive pas, une demande faite sur `/mot-de-passe-oublie`
arrive dans `/admin/mots-de-passe`, ou l'admin cree un lien (valable 1 h) et l'envoie par WhatsApp
au numero du compte. Le mot de passe admin se change dans le profil ou par SMS ; s'il est perdu, demarrer une fois l'API avec
`ADMIN_RESET_PASSWORD=true` et le nouveau `ADMIN_PASSWORD`.

## Prochaines etapes suggerees

- Upload reel des fichiers vers Cloudflare R2 (aujourd'hui upload local dans `backend/uploads/`)
- Vraies notifications push pour les rappels d'evenements

Voir `cahier-des-charges-amani.md` pour le detail des decisions produit.

## Application Flutter — plan

Le plan Android d'abord, avec Next.js et NestJS conserves, est dans [PLAN-FLUTTER.md](PLAN-FLUTTER.md). Le projet mobile n'est pas encore cree. La solution definitive des photos reste une decision distincte.

## Photo de profil sur l'appareil

Le champ URL avatar est remplace par un selecteur de photo dans les profils utilisateur et administrateur. La selection enregistre immediatement une miniature dans le navigateur de l'appareil, par compte, sans upload a l'API. Le fichier original reste intact dans la galerie ou les fichiers de l'utilisateur.

Cette photo n'est pas partagee avec les autres utilisateurs et n'est pas synchronisee entre appareils ou adresses du site. Effacer les donnees du site efface la miniature locale, mais pas l'original. Formats acceptes : JPEG, PNG et WebP, jusqu'a 15 Mo. Les photos distantes deja fournies par Google restent le fallback tant qu'aucune photo locale n'a ete choisie ou retiree.

## Correctifs de securite — 6 octobre 2026

Reinitialisation par email, DTO publics, filtrage de moderation et acces aux medias corriges. Les erreurs TypeScript des icones sont resolues ; les schemas ne sont plus synchronises automatiquement en production. Details et verification dans `CORRECTIONS.md`.

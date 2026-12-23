# Suite Amani — où continuer

Document de reprise.  
Objectif : savoir **où on en est** et **quoi faire ensuite**.

Mise a jour du 6 octobre 2026 : correctifs de securite et de compilation dans `CORRECTIONS.md`. Pour l'ordre des nouvelles fonctionnalites, `PROCHAINES-ETAPES.md` fait reference ; terminer d'abord la configuration et la verification de deploiement decrites dans `backend/README.md`.

---

## État actuel (fait)

- Backend NestJS + PostgreSQL (port `3001`)
- Frontend Next.js 14 (port `3000`) — style « paix verdoyante » (forêt / bronze)
- Auth : `/connexion`, `/inscription`, profil `/profil/moi`
- Publication `/publier`, lecture audio, événements `/evenements`
- PWA (production : `npm run build && npm start`)
- **Panel admin** `/admin` :
  - Shell dédié (sidebar, sans TopNav/BottomNav public)
  - `/admin/profil` — profil administrateur
  - `/admin` — vue d’ensemble (compteurs)
  - `/admin/artistes` — validation des demandes + activité récente
  - `/admin/selection` — mise en avant éditoriale
  - Table `activity_logs` — journal (inscription artiste, validation, sélection)

---

## Priorité suivante (hors admin)

1. **Notifications push** — rappels événements
2. **Administration** — événements et signalements
3. **Multilingue** — FR, lingala, swahili

Cloudflare R2, page détail événement, installation PWA sur téléphone et nettoyage des médias restent à planifier, selon `PROCHAINES-ETAPES.md`.

---

## Rappels techniques

| Sujet | Détail |
|--------|--------|
| Admin | `ADMIN_EMAIL` / `ADMIN_PASSWORD` (≥ 8 car.) / `ADMIN_NAME` dans `backend/.env` |
| API URL | `frontend/.env.local` → `NEXT_PUBLIC_API_URL` ; `backend/.env` → `API_PUBLIC_URL` |
| Panel admin | Se connecter en admin → `/admin` |

---

## Phrase de reprise

> Continuer Amani selon `PROCHAINES-ETAPES.md`, après configuration et vérification des correctifs de `CORRECTIONS.md`.

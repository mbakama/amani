# Amani Mobile (Flutter)

Application Android (iOS préparé). Backend partagé avec le web : NestJS.

## Prérequis

- Flutter stable (3.38+ / Dart 3.10+)
- Android SDK + **JDK 17** (installé ici : `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot`)
  - `flutter config --jdk-dir="C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot"`
- API locale : `cd backend && npm run start:dev` (port 3001)

## Lancer

```bash
cd mobile
flutter pub get

# Émulateur Android (hôte = 10.0.2.2)
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3001

# Téléphone sur le même Wi‑Fi (exemple)
flutter run --dart-define=API_BASE_URL=http://192.168.1.23:3001

# Chrome (dev rapide)
flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:3001
```

## Vérifications

```bash
flutter analyze
flutter test
flutter build apk --debug --dart-define=API_BASE_URL=http://10.0.2.2:3001
```

## Lot 1

Accueil branché sur `GET /works` et `GET /works/featured`, états chargement / vide / erreur, nouvel essai.

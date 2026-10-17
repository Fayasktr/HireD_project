# HireD Driver App

Flutter mobile app for HireD drivers (auth, onboarding, trips, earnings).

## Prerequisites

- Flutter SDK (Dart `^3.12.2` per `pubspec.yaml`)
- Android Studio (Android) and/or Xcode (iOS)
- Device or emulator

## Setup

```bash
# open this folder (driver_app/)
flutter pub get
```

### Env

```bash
cp .env.example .env
```

Fill values from team/backend. Required / used keys:

| Key | Notes |
|-----|--------|
| `API_BASE_URL` | Backend base incl. `/api/v1` |
| `SUPPORT_PHONE` | Support dial number (optional; app has fallback) |

`.env` is gitignored. Do not commit secrets.

`.env` is listed under `flutter.assets` — app loads it at startup via `flutter_dotenv`.

### Firebase

- Android package: `com.hired.app`
- Place `android/app/google-services.json` from Firebase console (gitignored)
- `main.dart` calls `Firebase.initializeApp()` before run
- Do not commit `google-services.json` or other Firebase secrets

## Run

```bash
flutter run
```

Optional:

```bash
flutter analyze
flutter test
```

## Folders

```text
lib/
  core/          # network, constants, shared infra
  config/        # theme, routes
  shared/        # cross-feature helpers
  features/
    authentication/
    availability/
    concern/
    earnings/      # wallet
    expenses/
    history/
    home/
    onboardings/
    profile/
    splash/
    trips/
  main.dart
```

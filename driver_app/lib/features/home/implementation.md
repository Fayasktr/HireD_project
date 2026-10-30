# Home shell + verification status

## Scope
- Post-onboarding shell: Home + Profile bottom tabs (no Online toggle).
- Home body: pending-verification status UI (not trip cards) + Check status refresh.
- Profile (Driver Profile layout) → Documents list → Update documents.
- `GET /driver-onboarding/status` via clean architecture + Riverpod.

## Non-goals
- Trip cards, availability toggle, schedule/wallet tabs.
- Edit personal info / vehicle details flows.
- Full logout backend (UI only → sign-up for now).

## Layers
- Domain: `OnboardingStatus`, checklist item entities, repository, use case.
- Data: GET status on existing remote DS + model mapping.
- Presentation: shell, home, profile, documents, update; Riverpod `AsyncNotifier`.

## Checklist
1. Add `flutter_riverpod`; wrap app in `ProviderScope`.
2. Status API + providers.
3. Shell + home pending UI.
4. Profile + documents + update screens.
5. Navigate here after consent submit.
6. `flutter analyze`.

# Onboardings — Document upload + Consent + API submit

## Scope

Local image pick (already done) plus Accept & Submit:

1. Compress each image (`flutter_image_compress`) to a temp file.
2. Per document (DL / Aadhaar upload FRONT+BACK in the same iteration):
   - `POST .../documents/{DriverDocumentType}/upload-url`
   - `PUT` the **File stream** to `uploadUrl` (exact `Content-Type`)
   - `POST .../documents/{DriverDocumentType}/complete`
3. Persist a per-document success flag in secure storage.
4. After all four documents succeed → `POST .../submit`.
5. Set `onboardingCompleted`. Keep `onBoardingToken` after submit.

`onBoardingToken` is saved after register (OTP verify success) and is not
cleared when documents finish uploading.

## Architecture

| Layer | Pieces |
|-------|--------|
| Core | `SecureStorageService`, storage keys, `Unauthorized` / `Conflict` failures |
| Domain | `DriverDocumentType`, upload session entities, `DocumentOnboardingRepository`, `SubmitOnboardingDocumentsUseCase` |
| Data | Remote DS (API + S3 PUT as File), image compressor, repository impl |
| Presentation | Controller upload states, consent row spinner, wired Accept & Submit |
| Auth | Persist `onBoardingToken` after register |

## Resilience

| Case | Handling |
|------|----------|
| Network drop mid-document | Stop loop, snackbar, keep prior document flags; retry skips done docs |
| App killed after 2 docs | Flags stay true; user re-opens flow, re-picks remaining if needed, Accept uploads only missing |
| 401 expired token | `UnauthorizedFailure`, stop; user must re-auth |
| 409 under review | `ConflictFailure`, stop |
| Compress failure | `ValidationFailure` / `ImagePickFailure`, stop that document |
| Partial side failure (FRONT ok, BACK fail) | Document flag stays false; retry re-uploads both sides (API allows replace while `PENDING_ONBOARDING`) |

## Checklist

- [x] Packages: `flutter_secure_storage`, `flutter_image_compress`
- [x] Secure storage keys + service
- [x] Persist token after register; keep after submit (`onboardingCompleted` only)
- [x] Domain + data upload/submit (upload-url → S3 File stream → complete → submit)
- [x] Controller submit + row upload states
- [x] Consent UI loading / success
- [x] Max size aligned to API (10 MiB)
- [x] `flutter analyze` + tests

## State management

Same `ChangeNotifier` controller. Per-document `DocumentUploadPhase` (`idle` / `uploading` / `uploaded` / `failed`) drives `_DocumentRow`.

## Validation

- JPG/JPEG/PNG (compress); content-type matches extension.
- Size ≤ 10 MiB after compress.

# Onboardings — Document upload + Consent

Figma: HireD app › Mobile UI Design › Onboardings › Document onboardings
(nodes `1:544`, `1:647`, `1:770`, `1:870`, `2:124`).

## Scope

Five screens: Driving Licence (1/4), Aadhaar (2/4), PAN (3/4), Police Clearance (4/4) and Consent.
Document images are chosen with `image_picker` (camera or gallery), validated in the domain layer and
held in a flow-scoped controller. Uploading to the backend is **not** part of this task (no API contract).

## Design unification (the 5 Figma frames were inconsistent)

| Widget | Differences in Figma | Unified as |
|--------|----------------------|------------|
| App bar | 4 screens: "Upload Documents" bar; PAN/Police also had a 2nd back chevron; Consent had its own bar | One `OnboardingAppBar` (44px tonal back button + title) |
| Progress | Continuous bar (wrong 12.5% fill) vs 4 segments vs none | `SegmentedStepProgressBar` (4 segments) + `OnboardingStepHeader` |
| Hero badge | 3 different tints / shadows | `OnboardingHero` — `primaryFixed`, 72px, radius 20 |
| Title | 20px/22px, bold/semibold, 3 colours | `AppTextStyles.titleLarge` + `onSurface` |
| "Why we need this" | 4 different fills, 3 title colours | `WhyWeNeedThisCard` |
| Upload slot | dashed SVG stretched/clipped, camera vs upload icon, 2 label sizes | `DocumentUploadSlot` (compact for 2-up, regular for single) + native `DashedBorder` |
| Format note | 3 sizes / placements | `UploadFormatNote` |
| Photo tips | 4 check styles, 2 card fills | `PhotoTipsCard` + `CheckBadge` |
| Trust banner | Aadhaar banner vs PAN tile (with photo thumbnail) | One `EncryptionBanner` (Aadhaar, PAN) |
| CTA | inline vs sticky, 3 label sizes, arrow on one | Existing `PrimaryBottomBar` everywhere |

## Architecture

| Layer | Files |
|-------|-------|
| Domain | `DocumentType`, `DocumentSide`, `DocumentSlot`, `ImagePickSource`, `PickedDocumentImage`, `DocumentImageRules`, `DocumentImageRepository`, `PickDocumentImageUseCase` |
| Data | `DocumentImagePickerDataSource(Impl)` (wraps `ImagePicker`), `PickedDocumentImageModel`, `DocumentImageRepositoryImpl` |
| Presentation | `DocumentOnboardingController` (`ChangeNotifier`), `DocumentOnboardingFlow`, `DocumentUploadScreen`, `ConsentScreen`, widgets |
| DI | `OnboardingInjector.createController()` |
| Core / shared | `AppAssets`, `PermissionFailure` / `ImagePickFailure` / `ValidationFailure`, `DashedBorder`, `SegmentedStepProgressBar`, `CheckBadge` |

## Flow

1. `DocumentOnboardingFlow` owns the controller and shows the Driving Licence step.
2. Tap a slot → bottom sheet (Camera / Gallery) → `controller.pickImage` → use case → repository → data source.
3. Failure (permission, read error, wrong format, > 5 MB) → error snackbar. User cancelling is a silent no-op.
4. `Continue` is enabled when every required side of the document has an image.
5. Step 4 → Consent. `Accept and submit` is enabled when all documents are present and the checkbox is ticked.

## Checklist

- [x] Assets downloaded from Figma into `assets/icons` (+ `flutter_svg`)
- [x] `image_picker` added; domain / data / presentation wired
- [x] Shared widgets (progress, dashed border, check badge)
- [x] 4 upload steps + consent screen
- [x] Entry wired from phone verification success
- [ ] Submit documents to backend (needs API contract)
- [ ] PDF selection (needs `file_picker`; `image_picker` is images only)

## State management

`ChangeNotifier` controller shared by the five screens (passed through constructors) and rendered with
`ListenableBuilder`. No Riverpod in this project yet.

## Validation

- JPG / JPEG / PNG only, max 5 MB (`DocumentImageRules`).
- `flutter analyze` must be clean.

# Authentication — Sign-up + OTP Register

## Scope

Create Account calls `send-otp` (email + phone) to check uniqueness and send OTP. OTP screen calls `register` with full details + OTP. Real `AuthRemoteDataSourceImpl` is wired; `DummyApiDatasource` kept for local/dev swap.

## Architecture

| Layer | Change |
|-------|--------|
| Domain | `sendOtp(email, phone)`, `register(..., otp)`, use cases |
| Data | Real + dummy datasources match API bodies |
| Presentation | Sign-up → send-otp → OTP screen; Verify → register |
| Shared | `AppSnackBar` success/error + close button |

## Flow

1. **Create account** → `POST /driver-auth/send-otp` `{ email, phone }`
   - Conflict (409) → error snackbar
   - Success → navigate to OTP screen (carry name, email, phone, password)
2. **Verify** → `POST /driver-auth/register` `{ name, email, phone, password, otp }`
   - Invalid OTP / duplicate / validation → error snackbar
   - Success → success snackbar (next step later)
3. **Resend** → same `send-otp` with stored email + phone

## Checklist

- [x] `sendOtp` requires email + phone
- [x] `register` includes otp
- [x] Sign-up Create Account → send-otp only
- [x] OTP Verify → register
- [x] Wire `AuthRemoteDataSourceImpl` (keep `DummyApiDatasource`)
- [x] Global snackbar close button
- [x] Navigate to `UPLOAD_DOCUMENTS` after successful register (`DocumentOnboardingFlow`, see `features/onboardings`)

## State management

Local `StatefulWidget` loading flags. No Riverpod yet.

## Validation

- Form validators unchanged.
- API messages surfaced via `AppSnackBar.error` / `.success`.

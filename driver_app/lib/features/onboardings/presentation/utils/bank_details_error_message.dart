import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';

/// Maps domain [Failure]s from bank / passbook flows to driver-facing copy.
String bankDetailsErrorMessage(Failure failure) {
  final raw = failure.message.trim();

  return switch (failure) {
    NetworkFailure() => raw.isEmpty
        ? OnboardingStrings.bankNetworkError
        : (raw == 'No internet connection'
            ? OnboardingStrings.bankNetworkError
            : raw),
    UnauthorizedFailure() => raw.isEmpty
        ? OnboardingStrings.bankSessionExpired
        : OnboardingStrings.bankSessionExpired,
    ConflictFailure() => OnboardingStrings.bankConflictPendingOnly,
    ImagePickFailure() || PermissionFailure() => raw.isEmpty
        ? OnboardingStrings.bankPickFailed
        : raw,
    ValidationFailure() => raw.isEmpty
        ? OnboardingStrings.bankRequiredBeforeContinue
        : raw,
    ServerFailure() => _serverOrFallback(raw),
    NotFoundFailure() => raw.isEmpty
        ? OnboardingStrings.bankSaveFailed
        : raw,
    _ => raw.isEmpty ? OnboardingStrings.bankSaveFailed : raw,
  };
}

String _serverOrFallback(String raw) {
  if (raw.isEmpty || raw == 'Something went wrong') {
    return OnboardingStrings.bankSaveFailed;
  }
  // Prefer backend message when it is already readable.
  return raw;
}

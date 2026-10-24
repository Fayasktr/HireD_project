import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/utils/bank_details_error_message.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('maps network / session / conflict to driver-facing copy', () {
    expect(
      bankDetailsErrorMessage(const NetworkFailure()),
      OnboardingStrings.bankNetworkError,
    );
    expect(
      bankDetailsErrorMessage(const UnauthorizedFailure()),
      OnboardingStrings.bankSessionExpired,
    );
    expect(
      bankDetailsErrorMessage(const ConflictFailure('under review')),
      OnboardingStrings.bankConflictPendingOnly,
    );
  });

  test('keeps readable server validation messages', () {
    expect(
      bankDetailsErrorMessage(
        const ServerFailure('accountNumber must contain 9–18 digits'),
      ),
      'accountNumber must contain 9–18 digits',
    );
  });

  test('falls back when server message is empty or generic', () {
    expect(
      bankDetailsErrorMessage(const ServerFailure()),
      OnboardingStrings.bankSaveFailed,
    );
    expect(
      bankDetailsErrorMessage(const ServerFailure('Something went wrong')),
      OnboardingStrings.bankSaveFailed,
    );
  });
}

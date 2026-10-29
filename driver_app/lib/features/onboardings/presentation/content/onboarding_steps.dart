import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Canonical 1-based onboarding step indices after vehicle + location merge.
///
/// Flow order (do not resurrect a separate operating-location step):
/// 1 OTP → 2 profile photo → 3 vehicle + office zone → 4–7 documents →
/// 8 consent → 9 bank.
class OnboardingSteps {
  OnboardingSteps._();

  static const int total = AppDimensions.onboardingTotalSteps;

  /// Owned by authentication [PhoneVerificationScreen] — listed for numbering.
  static const int otp = 1;
  static const int profilePicture = 2;
  static const int vehicleAndLocation = 3;
  static const int consent = 8;
  static const int bank = 9;

  /// Document steps stay aligned with [DocumentType.step] (licence = 4 … PCC = 7).
  static int document(DocumentType type) => type.step;
}

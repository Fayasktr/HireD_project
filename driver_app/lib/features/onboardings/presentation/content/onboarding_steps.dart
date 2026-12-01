import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Canonical 1-based onboarding step indices.
///
/// Flow order:
/// 1 OTP → 2 profile photo → 3 address → 4 vehicle + office zone →
/// 5–8 documents → 9 consent → 10 bank.
class OnboardingSteps {
  OnboardingSteps._();

  static const int total = AppDimensions.onboardingTotalSteps;

  /// Owned by authentication [PhoneVerificationScreen] — listed for numbering.
  static const int otp = 1;
  static const int profilePicture = 2;
  static const int address = 3;
  static const int vehicleAndLocation = 4;
  static const int consent = 9;
  static const int bank = 10;

  /// Document steps stay aligned with [DocumentType.step]
  /// (licence = 5 … PCC = 8).
  static int document(DocumentType type) => type.step;
}

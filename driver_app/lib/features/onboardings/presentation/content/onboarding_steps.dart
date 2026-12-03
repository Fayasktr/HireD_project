import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Canonical 1-based onboarding step indices.
///
/// Flow order:
/// 1 OTP → 2 profile photo → 3 address → 4 vehicle + office zone →
/// 5 document info + consent → 6–9 documents → 10 bank.
class OnboardingSteps {
  OnboardingSteps._();

  static const int total = AppDimensions.onboardingTotalSteps;

  /// Owned by authentication [PhoneVerificationScreen] — listed for numbering.
  static const int otp = 1;
  static const int profilePicture = 2;
  static const int address = 3;
  static const int vehicleAndLocation = 4;
  static const int documentInfo = 5;

  /// Legacy alias — consent now happens before the document uploads.
  static const int consent = documentInfo;
  static const int bank = 10;

  /// Document steps stay aligned with [DocumentType.step]
  /// (licence = 6 … PCC = 9).
  static int document(DocumentType type) => type.step;
}

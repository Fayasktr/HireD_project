import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Copy for Concern UI (pre-trip + emergency).
class ConcernStrings {
  ConcernStrings._();

  static const String preTripTitle = 'Raise a concern';
  static const String emergencyTitle = 'Report an emergency';

  static const String preTripSubtitle =
      'Tell HireD why you may not be able to perform this trip.';
  static const String emergencySubtitle =
      'Report a serious issue occurring during this trip.';

  static const String selectReason = 'Select a reason';
  static const String descriptionLabel = 'Describe the issue';
  static const String descriptionHint =
      'Share enough detail for HireD to review quickly.';
  static const String descriptionHelper = '10–300 characters';

  static const String submitConcern = 'Submit concern';
  static const String submitEmergency = 'Submit emergency';

  static const String preTripInfoBanner =
      'Submitting a concern does not cancel the trip. You stay assigned until an admin reviews it.';
  static const String emergencyInfoBanner =
      'This alerts HireD operations immediately. Keep yourself safe first.';

  static const String successTitle = 'Concern Sent';
  static const String successSubtitle = 'HireD will review the concern.';
  static const String failureTitle = 'Could not send concern';
  static const String failureSubtitle =
      'Something went wrong. Please try again or contact support.';
  static const String done = 'Done';
  static const String contactSupport = 'Contact Support';

  static const String dialFailed = 'Could not open the phone dialer.';

  /// Fallback when `.env` has no `SUPPORT_PHONE`.
  static const String supportPhoneFallback = '+919847012345';

  /// Configurable support phone (`SUPPORT_PHONE` in `.env`).
  static String get supportPhone {
    if (dotenv.isInitialized) {
      final fromEnv = dotenv.env['SUPPORT_PHONE']?.trim();
      if (fromEnv != null && fromEnv.isNotEmpty) return fromEnv;
    }
    return supportPhoneFallback;
  }

  static const int descriptionMinLength =
      ConcernInputValidator.minDescriptionLength;
  static const int descriptionMaxLength =
      ConcernInputValidator.maxDescriptionLength;

  // Pre-trip reasons
  static const String scheduleConflict = 'Schedule Conflict';
  static const String familyEmergency = 'Family Emergency';
  static const String vehicleIssue = 'Vehicle Issue';
  static const String unableToReachPickup = 'Unable To Reach Pickup Location';
  static const String other = 'Other';

  // Emergency reasons
  static const String accident = 'Accident';
  static const String flatTire = 'Flat Tire';
  static const String vehicleBreakdown = 'Vehicle Breakdown';
  static const String medicalEmergency = 'Medical Emergency';
  static const String policeIssue = 'Police Issue';
}

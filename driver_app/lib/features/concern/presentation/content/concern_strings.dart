/// Copy for Concern Phase 1 UI (pre-trip + emergency).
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
  static const String done = 'Done';
  static const String contactSupport = 'Contact Support';

  static const String dialFailed = 'Could not open the phone dialer.';

  /// Phase 1 placeholder until backend/app config supplies support contact.
  static const String supportPhone = '+919847012345';

  static const int descriptionMinLength = 10;
  static const int descriptionMaxLength = 300;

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

/// High-level driver onboarding application status from the status API.
enum OnboardingDriverStatus {
  pendingOnboarding,
  pendingReview,
  approved,
  rejected,
  unknown;

  static OnboardingDriverStatus fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'PENDING_ONBOARDING':
        return OnboardingDriverStatus.pendingOnboarding;
      case 'PENDING_REVIEW':
        return OnboardingDriverStatus.pendingReview;
      case 'APPROVED':
        return OnboardingDriverStatus.approved;
      case 'REJECTED':
        return OnboardingDriverStatus.rejected;
      default:
        return OnboardingDriverStatus.unknown;
    }
  }

  String get title {
    switch (this) {
      case OnboardingDriverStatus.pendingOnboarding:
        return 'Finish your application';
      case OnboardingDriverStatus.pendingReview:
        return 'Application under review';
      case OnboardingDriverStatus.approved:
        return 'You are verified';
      case OnboardingDriverStatus.rejected:
        return 'Action needed';
      case OnboardingDriverStatus.unknown:
        return 'Verification status';
    }
  }

  String get subtitle {
    switch (this) {
      case OnboardingDriverStatus.pendingOnboarding:
        return 'Complete the remaining steps so HireD can verify your profile.';
      case OnboardingDriverStatus.pendingReview:
        return 'Our team is reviewing your documents. This usually takes '
            '1–2 business days.';
      case OnboardingDriverStatus.approved:
        return 'Your documents are approved. You can start accepting trips.';
      case OnboardingDriverStatus.rejected:
        return 'One or more documents need to be updated before we can '
            'activate your account.';
      case OnboardingDriverStatus.unknown:
        return 'Pull to refresh or tap Check status for the latest update.';
    }
  }
}

/// Account status from `GET /driver/me/personal-info`.
enum DriverAccountStatus {
  pendingOnboarding,
  pendingReview,
  active,
  suspended,
  unknown;

  static DriverAccountStatus fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'PENDING_ONBOARDING':
        return DriverAccountStatus.pendingOnboarding;
      case 'PENDING_REVIEW':
        return DriverAccountStatus.pendingReview;
      case 'ACTIVE':
        return DriverAccountStatus.active;
      case 'SUSPENDED':
        return DriverAccountStatus.suspended;
      default:
        return DriverAccountStatus.unknown;
    }
  }

  String get apiValue => switch (this) {
        DriverAccountStatus.pendingOnboarding => 'PENDING_ONBOARDING',
        DriverAccountStatus.pendingReview => 'PENDING_REVIEW',
        DriverAccountStatus.active => 'ACTIVE',
        DriverAccountStatus.suspended => 'SUSPENDED',
        DriverAccountStatus.unknown => 'UNKNOWN',
      };
}

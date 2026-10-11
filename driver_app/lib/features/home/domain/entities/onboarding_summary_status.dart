/// Top-level `status` from `GET /driver-onboarding/status`.
enum OnboardingSummaryStatus {
  pending,
  rejected,
  approved,
  suspended,
  unknown;

  static OnboardingSummaryStatus fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'PENDING':
        return OnboardingSummaryStatus.pending;
      case 'REJECTED':
        return OnboardingSummaryStatus.rejected;
      case 'APPROVED':
        return OnboardingSummaryStatus.approved;
      case 'SUSPENDED':
        return OnboardingSummaryStatus.suspended;
      default:
        return OnboardingSummaryStatus.unknown;
    }
  }
}

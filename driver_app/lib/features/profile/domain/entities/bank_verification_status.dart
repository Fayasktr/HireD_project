/// Overall bank payout verification from `GET /driver/me/bank`.
///
/// API values are UPPER_SNAKE: `PENDING_REVIEW` | `UNDER_REVIEW` |
/// `APPROVED` | `REJECTED`.
enum BankVerificationStatus {
  pendingReview,
  underReview,
  approved,
  rejected,
  unknown;

  static BankVerificationStatus fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'PENDING_REVIEW':
        return BankVerificationStatus.pendingReview;
      case 'UNDER_REVIEW':
        return BankVerificationStatus.underReview;
      case 'APPROVED':
        return BankVerificationStatus.approved;
      case 'REJECTED':
        return BankVerificationStatus.rejected;
      default:
        return BankVerificationStatus.unknown;
    }
  }

  String get apiValue => switch (this) {
        BankVerificationStatus.pendingReview => 'PENDING_REVIEW',
        BankVerificationStatus.underReview => 'UNDER_REVIEW',
        BankVerificationStatus.approved => 'APPROVED',
        BankVerificationStatus.rejected => 'REJECTED',
        BankVerificationStatus.unknown => 'UNKNOWN',
      };
}

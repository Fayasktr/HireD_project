/// Lifecycle status of a concern after creation / admin review.
enum ConcernStatus {
  pendingReview,
  approved,
  rejected,
}

extension ConcernStatusApiX on ConcernStatus {
  String get apiValue => switch (this) {
    ConcernStatus.pendingReview => 'PENDING_REVIEW',
    ConcernStatus.approved => 'APPROVED',
    ConcernStatus.rejected => 'REJECTED',
  };
}

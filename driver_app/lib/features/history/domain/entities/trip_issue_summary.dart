/// Resolved issue summary shown on History list cards.
enum IssueType {
  concern,
  emergency,
  otpProblem,
  unknown,
}

/// Resolved statuses appear in History; [underReview] is defensive for bad data.
enum IssueStatus {
  declined,
  accepted,
  closedByAdmin,
  underReview,
  unknown,
}

class TripIssueSummary {
  const TripIssueSummary({
    required this.type,
    required this.status,
    this.adminNote,
  });

  final IssueType type;
  final IssueStatus status;
  final String? adminNote;
}

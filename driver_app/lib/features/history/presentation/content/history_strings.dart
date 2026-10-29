/// Copy for Trip history list + details.
class HistoryStrings {
  HistoryStrings._();

  // --- List ---
  static const String title = 'Trip history';
  static const String periodThisMonth = 'This month';

  static const String filterAll = 'All';
  static const String filterCompleted = 'Completed';
  static const String filterIssues = 'Issues';

  static const String detailsAction = 'Details';
  static const String concernPrefix = 'Concern';

  static const String concernStatusDeclined = 'Declined';
  static const String concernStatusUnderReview = 'Under review';
  static const String concernStatusAccepted = 'Accepted';
  static const String concernStatusClosedByHired = 'Closed by HireD';

  static String concernTitle(String statusLabel) =>
      '$concernPrefix · $statusLabel';

  static String payoutCredited(String amount) => 'Payout credited $amount';
  static const String payoutDecidedByHired = 'Payout decided by HireD';
  static const String payoutNone = 'No payout';
  static const String payoutNoneReleased =
      'No payout. You were released from this trip.';

  // --- Outcome badges ---
  static const String outcomeCompleted = 'Completed';
  static const String outcomeClosedByHired = 'Closed by HireD';
  static const String outcomeReleased = 'Released';
  static const String outcomeMissed = 'Missed';
  static const String outcomeCancelled = 'Cancelled';
  static const String outcomeUnknown = 'Closed';

  // --- Issue types ---
  static const String issueTypeConcern = 'Concern';
  static const String issueTypeEmergency = 'Emergency';
  static const String issueTypeOtp = 'OTP problem';
  static const String issueTypeUnknown = 'Issue';

  // --- Details screen ---
  static const String detailsTitle = 'Trip details';
  static const String back = 'Back';
  static String tripCodeLabel(String code) => 'Trip #$code';

  static const String reasonOverline = 'REASON';
  static const String yourMessageOverline = 'YOUR MESSAGE';
  static const String hiredResponseOverline = 'HIRED RESPONSE';

  static const String timelineSent = 'Sent to HireD';
  static const String timelineReviewed = 'Reviewed by HireD';
  static const String timelineConcernDeclined = 'Concern declined';
  static const String timelineConcernReleased = 'Trip released';
  static const String timelineEmergencyDeclined = 'Emergency declined';
  static const String timelineEmergencyClosed = 'Trip closed by HireD';
  static const String timelineOtpDeclined = 'Request declined';
  static const String timelineOtpClosed = 'Trip closed by HireD';
  static const String timelineGenericResolved = 'Resolved by HireD';

  static const String nextStepConcernDeclined =
      'HireD could not reassign this trip. You needed to take it.';
  static const String nextStepConcernAccepted =
      'This trip was taken off your list. There is no payout for it.';
  static const String nextStepEmergencyDeclined =
      'HireD could not close or reassign this trip. You needed to complete it.';
  static const String nextStepEmergencyAcceptedBeforeStart =
      'This trip was taken off your list. There is no payout for it.';
  static const String nextStepEmergencyAcceptedMidTrip =
      'HireD closed this trip after your emergency report.';
  static const String nextStepOtpDeclined =
      'HireD asked you to get the OTP from the customer. The trip was closed with the OTP afterwards.';
  static const String nextStepOtpClosed =
      'HireD closed this trip after checking with the customer.';
  static const String nextStepGeneric =
      'HireD reviewed this report and updated the trip.';

  static const String closureTitleClosedByHired = 'Closed by HireD';
  static const String closureTitleReleased = 'Released from this trip';
  static const String closureTitleMissed = 'Marked as missed';
  static const String closureTitleCancelled = 'Trip cancelled';

  static const String closureDefaultClosedByHired =
      'This trip was not closed by the driver. HireD closed it.';
  static const String closureDefaultReleased =
      'HireD reassigned this trip to another driver.';
  static const String closureDefaultMissed =
      'This trip was not started, so HireD marked it as missed.';
  static const String closureDefaultCancelled = 'This trip was cancelled.';

  static const String routeTitle = 'Route';
  static const String pickupOverline = 'PICKUP';
  static const String dropOverline = 'DROP';
  static String startedAt(String time) => 'Started $time';
  static String closedAt(String time) => 'Closed $time';
  static String scheduledAt(String when) => 'Scheduled $when';
  static String distanceChip(String km) => '$km km';
  static String durationChip(String minutes) => '$minutes min';
  static const String closedWithOtp = 'Closed with OTP';
  static const String closedByHiredAdmin = 'Closed by HireD admin';

  static const String expensesTitle = 'Expenses';
  static const String expensesEmpty = 'No expenses logged.';
  static const String expensesFooter =
      'Expenses are not part of your payout split.';

  static const String expenseFuel = 'Fuel';
  static const String expenseToll = 'Toll';
  static const String expenseParking = 'Parking';
  static const String expenseFood = 'Food';
  static const String expenseAccommodation = 'Accommodation';
  static const String expenseOther = 'Other';

  static const String payoutTitle = 'Payout';
  static const String payoutBadgeCredited = 'Credited';
  static const String payoutBadgeDecided = 'Decided by HireD';
  static const String payoutYourLabel = 'Your payout';
  static String payoutCreditedCaption(String when) =>
      'Credited to wallet on $when';
  static const String payoutDecidedBody =
      'HireD decides the payout for this trip.';
  static const String payoutNoneBody = 'No payout for this trip.';
  static const String payoutNoneReleasedReason =
      'because you were released from it';

  static const String errorTitle = 'Could not load this trip';
  static const String errorBody = 'Check your connection and try again.';
  static const String errorNoInternet = 'No internet connection';
  static const String listErrorTitle = 'Something went wrong';
  static const String listErrorBody = 'Check your connection and try again.';
  static const String listErrorUnauthorized =
      'Your session expired. Please sign in again.';
  static const String tryAgain = 'Try again';
  static const String notFoundTitle = 'This trip is no longer available';
  static const String notFoundBody =
      'It may have been moved or removed.';
  static const String backToHistory = 'Back to history';
  static const String loadMoreError = 'Could not load more';
  static const String loadMoreRetry = 'Retry';

  static const String detailsErrorUnauthorizedTitle = 'Session expired';
  static const String detailsRefreshFailed =
      'Could not refresh. Showing the last loaded details.';
  static const String listRefreshFailed =
      'Could not refresh. Showing your last loaded trips.';
  static const String refreshRetry = 'Retry';
  static const String allCaughtUp = 'You are all caught up';

  // --- Period picker ---
  static const String periodSheetTitle = 'Show trips from';
  static const String periodApply = 'Apply';
  static const String periodLastMonth = 'Last month';
  static const String periodAllTime = 'All time';
  static const List<String> monthNames = <String>[
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  // --- Empty states ---
  static const String emptyAllTitle = 'No past trips yet';
  static const String emptyAllBody =
      'Finished trips and any problems you reported will show up here.';
  static String emptyAllInPeriodTitle(String period) =>
      'No trips in ${period.toLowerCase()}';
  static const String emptyAllInPeriodBody =
      'Try another period, or look at all time.';
  static const String emptyCompletedTitle =
      'No completed trips in this period';
  static const String emptyCompletedBody =
      'Trips you completed with the customer OTP will appear here.';
  static const String emptyIssuesTitle = 'No issues';
  static const String emptyIssuesBody =
      'Trips where you raised a problem or HireD stepped in will appear here.';
  static const String clearFilters = 'Clear filters';

  static const String receiptRetry = 'Retry';
  static const String receiptLoadError = 'Could not load receipt';
}

/// Copy for the Wallet (Earnings) tab.
class EarningsStrings {
  EarningsStrings._();

  static const String screenTitle = 'Wallet';
  static const String autoSettled = 'Auto-settled';
  static const String thisMonthEarnings = 'This month earnings';
  static const String thisMonthCompensation = 'This month compensation';
  static const String currencyCode = 'INR';
  static const String totalEarned = 'Total earned';
  static const String lifetimeTripEarnings = 'Lifetime trip earnings';
  static const String lastCredited = 'Last credited';
  static const String monthSalary = 'Salary';
  static const String monthTripEarnings = 'Trip earnings';
  static const String payrollBadge = 'Payroll';
  static const String onHoldBadge = 'On hold';
  static const String notCreditedBadge = 'Not credited';
  static const String payoutBadge = 'Payout';
  static const String notInWalletBalance = 'Not in wallet';
  static const String agreedShare = 'Agreed share';
  static const String salaryInformationalHint =
      'Salary is paid via payroll and does not add to your withdrawable wallet balance.';
  static const String defaultPayoutTitle = 'Driver payout';
  static const String defaultAdjustmentTitle = 'Adjustment';
  static const String defaultDeductionTitle = 'Deduction';
  static const String shareNotice =
      'Your trip earnings are added here when a trip closes. HireD settles your balance offline.';
  static const String shareNoticeSalaried =
      'Salary is shown for reference and paid via payroll. Trip % earnings credit to this wallet when trips close.';
  static const String shareNoticeCommission =
      'Full trip chart payouts credit here when a trip closes. HireD settles your balance offline.';
  static const String shareNoticeOutsourced =
      'Your agreed trip share credits here when a trip closes. HireD settles your balance offline.';
  static const String transactions = 'Transactions';
  static const String allTransactionsTitle = 'All transactions';
  static const String viewMore = 'View more';
  static const String today = 'Today';
  static const String thisWeek = 'This week';
  static const String thisMonth = 'This month';
  static const String allTime = 'All time';
  static const String custom = 'Custom';
  static const String customRangeHelp = 'Choose a date range';
  static const String customRangeApply = 'Apply';
  static const String customRangeCancel = 'Cancel';
  static const String customRangeStartLabel = 'Start date';
  static const String customRangeEndLabel = 'End date';
  static const String customRangeStartHint = 'Start';
  static const String customRangeEndHint = 'End';
  static const String settlementTitle = 'Offline Settlement Protocol';
  static const String settlementBody =
      'Ledger reconciles every midnight. For statements or manual cash queries, contact dispatch hub.';
  static const String emptyTitle = 'No transactions yet';
  static const String emptyBody =
      'When a trip closes, your earnings show up here.';
  static const String emptyBodySalaried =
      'Trip credits appear when trips close. Your monthly salary is shown above for reference.';
  static const String offlineBannerMessage =
      'Showing saved wallet. Connect to load transactions.';
  static const String offlineEmptyTitle = 'Transactions unavailable offline';
  static const String offlineEmptyBody =
      'Your wallet totals above are from the last sync. Pull to refresh when you are back online.';
  static const String unavailable = 'Not yet';
  static const String errorTitle = 'Could not load wallet';
  static const String errorBody = 'Check your connection and try again.';
  static const String retry = 'Retry';
  static const String disabledTitle = 'Wallet unavailable';
  static const String disabledBody = 'Earnings cannot be viewed right now.';
  static const String loadingLabel = 'Loading wallet';
  static const String loadingTransactionsLabel = 'Loading transactions';
  static const String salaryStatusAccrued = 'Accrued';
  static const String salaryStatusPaid = 'Paid';
  static const String salaryStatusOnHold = 'On hold';

  static String recentCount(int count) => '$count recent';

  static String balanceAfter(String amount) => 'Bal. $amount';

  static String percentOfChart(String percent, String chartAmount) =>
      '$percent% of $chartAmount';
}

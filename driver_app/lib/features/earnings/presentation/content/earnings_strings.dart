/// Copy for the Wallet (Earnings) tab.
class EarningsStrings {
  EarningsStrings._();

  static const String screenTitle = 'Wallet';
  static const String autoSettled = 'Auto-settled';
  static const String thisMonthEarnings = 'This month earnings';
  static const String currencyCode = 'INR';
  static const String totalEarned = 'Total earned';
  static const String lastCredited = 'Last credited';
  static const String shareNotice =
      'Your share is added here automatically when a trip closes. HireD pays out your balance offline.';
  static const String transactions = 'Transactions';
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
      'When a trip closes, your share shows up here.';
  static const String unavailable = 'Not yet';
  static const String errorTitle = 'Could not load wallet';
  static const String errorBody = 'Check your connection and try again.';
  static const String retry = 'Retry';
  static const String disabledTitle = 'Wallet unavailable';
  static const String disabledBody = 'Earnings cannot be viewed right now.';
  static const String loadingLabel = 'Loading wallet';
  static const String loadingTransactionsLabel = 'Loading transactions';

  static String recentCount(int count) => '$count recent';

  static String balanceAfter(String amount) => 'Bal. $amount';
}

import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';

/// Visual states the wallet screen can show before any backend exists.
enum WalletPreviewStatus { loading, empty, error, disabled, loaded }

/// One credited trip share, formatted for display.
class WalletTransactionPreview {
  const WalletTransactionPreview({
    required this.tripLabel,
    required this.routeLabel,
    required this.whenLabel,
    required this.amountLabel,
    required this.balanceLabel,
    this.marksLatest = false,
  });

  final String tripLabel;
  final String routeLabel;
  final String whenLabel;
  final String amountLabel;
  final String balanceLabel;
  final bool marksLatest;
}

/// Month earnings, lifetime total, and the recent credit list.
class WalletSummaryPreview {
  const WalletSummaryPreview({
    required this.monthEarnings,
    required this.totalEarned,
    required this.lastCredited,
    required this.transactions,
  });

  final String monthEarnings;
  final String totalEarned;
  final String lastCredited;
  final List<WalletTransactionPreview> transactions;
}

/// Hard-coded wallet figures. Remove when the earnings API is wired.
class EarningsDummyData {
  EarningsDummyData._();

  /// Change this to preview loading, empty, error, disabled, or loaded.
  static const WalletPreviewStatus status =
      WalletPreviewStatus.loaded; // PHASE1-DUMMY

  static const WalletSummaryPreview loaded = WalletSummaryPreview(
    // PHASE1-DUMMY
    monthEarnings: '₹4,105',
    totalEarned: '₹48,750',
    lastCredited: 'Today, 11:26 AM',
    transactions: [
      WalletTransactionPreview(
        tripLabel: 'Trip #HD-1024',
        routeLabel: 'Marine Drive → Infopark',
        whenLabel: 'Today · 11:26 AM',
        amountLabel: '+₹855',
        balanceLabel: '₹4,105',
        marksLatest: true,
      ),
      WalletTransactionPreview(
        tripLabel: 'Trip #HD-1021',
        routeLabel: 'Vyttila → Infopark',
        whenLabel: 'Yesterday · 7:32 PM',
        amountLabel: '+₹780',
        balanceLabel: '₹3,250',
      ),
      WalletTransactionPreview(
        tripLabel: 'Trip #HD-1018',
        routeLabel: 'Edappally → Fort Kochi',
        whenLabel: '01 Oct · 2:15 PM',
        amountLabel: '+₹1,020',
        balanceLabel: '₹2,470',
      ),
    ],
  );

  static const WalletSummaryPreview empty = WalletSummaryPreview(
    // PHASE1-DUMMY
    monthEarnings: '₹0',
    totalEarned: '₹0',
    lastCredited: EarningsStrings.unavailable,
    transactions: [],
  );
}

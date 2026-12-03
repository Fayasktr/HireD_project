import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';

/// Visual states the wallet screen can show before any backend exists.
enum WalletPreviewStatus { loading, empty, error, disabled, loaded }

/// One ledger line, formatted for display.
class WalletTransactionPreview {
  const WalletTransactionPreview({
    required this.tripLabel,
    required this.routeLabel,
    required this.whenLabel,
    required this.amountLabel,
    required this.balanceLabel,
    this.marksLatest = false,
    this.entryType = WalletEntryType.tripEarning,
    this.badgeLabel,
    this.detailLabel,
    this.showBalanceAfter = true,
    this.isDebit = false,
    this.isHeld = false,
    this.isNotCredited = false,
  });

  final String tripLabel;
  final String routeLabel;
  final String whenLabel;
  final String amountLabel;
  final String balanceLabel;
  final bool marksLatest;
  final WalletEntryType entryType;
  final String? badgeLabel;
  final String? detailLabel;
  final bool showBalanceAfter;
  final bool isDebit;
  final bool isHeld;
  final bool isNotCredited;

  bool get isSalaryLine => entryType.isSalary;
}

/// Month earnings, lifetime total, and the recent credit list.
class WalletSummaryPreview {
  const WalletSummaryPreview({
    required this.monthEarnings,
    required this.totalEarned,
    required this.lastCredited,
    required this.transactions,
    this.driverType,
    this.showSalaryBreakdown = false,
    this.monthSalary,
    this.monthTripEarnings,
    this.monthTotalCompensation,
    this.salaryStatusLabel,
    this.shareNotice = EarningsStrings.shareNotice,
    this.emptyTitle = EarningsStrings.emptyTitle,
    this.emptyBody = EarningsStrings.emptyBody,
    this.heroLabel = EarningsStrings.thisMonthEarnings,
    this.lifetimeLabel = EarningsStrings.totalEarned,
  });

  final String monthEarnings;
  final String totalEarned;
  final String lastCredited;
  final List<WalletTransactionPreview> transactions;
  final WalletDriverType? driverType;
  final bool showSalaryBreakdown;
  final String? monthSalary;
  final String? monthTripEarnings;
  final String? monthTotalCompensation;
  final String? salaryStatusLabel;
  final String shareNotice;
  final String emptyTitle;
  final String emptyBody;
  final String heroLabel;
  final String lifetimeLabel;
}

/// Hard-coded wallet figures for local previews.
class EarningsDummyData {
  EarningsDummyData._();

  static const WalletPreviewStatus status = WalletPreviewStatus.loaded;

  static const WalletSummaryPreview loaded = WalletSummaryPreview(
    monthEarnings: '₹4,105',
    totalEarned: '₹48,750',
    lastCredited: 'Today, 11:26 AM',
    driverType: WalletDriverType.commission,
    shareNotice: EarningsStrings.shareNoticeCommission,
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

  static const WalletSummaryPreview loadedSalaried = WalletSummaryPreview(
    monthEarnings: '₹4,625',
    totalEarned: '₹1,25,000',
    lastCredited: 'Today, 2:30 PM',
    driverType: WalletDriverType.salaried,
    showSalaryBreakdown: true,
    monthSalary: '₹25,000',
    monthTripEarnings: '₹4,625',
    monthTotalCompensation: '₹29,625',
    salaryStatusLabel: EarningsStrings.salaryStatusAccrued,
    shareNotice: EarningsStrings.shareNoticeSalaried,
    emptyBody: EarningsStrings.emptyBodySalaried,
    heroLabel: EarningsStrings.thisMonthCompensation,
    lifetimeLabel: EarningsStrings.lifetimeTripEarnings,
    transactions: [
      WalletTransactionPreview(
        tripLabel: 'November salary',
        routeLabel: EarningsStrings.salaryInformationalHint,
        whenLabel: '01 Nov · Payroll',
        amountLabel: '+₹25,000',
        balanceLabel: '₹4,625',
        marksLatest: true,
        entryType: WalletEntryType.salaryAccrual,
        badgeLabel: EarningsStrings.payrollBadge,
        showBalanceAfter: false,
      ),
      WalletTransactionPreview(
        tripLabel: 'Trip #HD-VC-3368',
        routeLabel: 'Marine Drive → Infopark',
        whenLabel: 'Today · 2:30 PM',
        amountLabel: '+₹463',
        balanceLabel: '₹4,625',
        detailLabel: '25% of ₹1,850',
      ),
    ],
  );

  static const WalletSummaryPreview empty = WalletSummaryPreview(
    monthEarnings: '₹0',
    totalEarned: '₹0',
    lastCredited: EarningsStrings.unavailable,
    transactions: [],
  );
}

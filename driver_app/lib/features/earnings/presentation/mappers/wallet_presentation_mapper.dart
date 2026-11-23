import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_amount_formatter.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_time_formatter.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';

/// Maps a domain wallet snapshot to display models.
class WalletPresentationMapper {
  const WalletPresentationMapper({
    this.amounts = const WalletAmountFormatter(),
    this.times = const WalletTimeFormatter(),
  });

  final WalletAmountFormatter amounts;
  final WalletTimeFormatter times;

  WalletSummaryPreview toPreview({
    required WalletSnapshot snapshot,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final summary = snapshot.summary;
    final salaried = summary.isSalaried;
    final transactions = <WalletTransactionPreview>[];

    for (var i = 0; i < snapshot.transactions.length; i++) {
      transactions.add(
        _toTransactionPreview(
          credit: snapshot.transactions[i],
          marksLatest: i == 0,
          nowUtc: nowUtc,
          utcOffset: utcOffset,
        ),
      );
    }

    return WalletSummaryPreview(
      monthEarnings: amounts.formatRupees(summary.monthEarningsRupees),
      totalEarned: amounts.formatRupees(summary.lifetimeTripEarningsRupees),
      lastCredited: times.formatLastCredited(
        creditedAtUtc: summary.lastCreditedAtUtc,
        nowUtc: nowUtc,
        utcOffset: utcOffset,
      ),
      transactions: transactions,
      driverType: summary.driverType,
      showSalaryBreakdown: salaried,
      monthSalary: salaried
          ? amounts.formatRupees(summary.monthSalaryRupees)
          : null,
      monthTripEarnings: salaried
          ? amounts.formatRupees(summary.monthEarningsRupees)
          : null,
      monthTotalCompensation: salaried
          ? amounts.formatRupees(summary.monthTotalCompensationRupees)
          : null,
      salaryStatusLabel: salaried
          ? _salaryStatusLabel(summary.salary?.status)
          : null,
      shareNotice: _shareNotice(summary.driverType),
      emptyTitle: EarningsStrings.emptyTitle,
      emptyBody: salaried
          ? EarningsStrings.emptyBodySalaried
          : EarningsStrings.emptyBody,
      heroLabel: salaried
          ? EarningsStrings.thisMonthCompensation
          : EarningsStrings.thisMonthEarnings,
      lifetimeLabel: salaried
          ? EarningsStrings.lifetimeTripEarnings
          : EarningsStrings.totalEarned,
    );
  }

  WalletTransactionPreview _toTransactionPreview({
    required WalletTransaction credit,
    required bool marksLatest,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final title = _titleFor(credit);
    final route = _routeFor(credit);
    final amountPrefix = credit.isDebit ? '-' : '+';
    final formattedAmount =
        '$amountPrefix${amounts.formatRupees(credit.amountRupees)}';

    return WalletTransactionPreview(
      tripLabel: title,
      routeLabel: route,
      whenLabel: times.formatTransactionWhen(
        creditedAtUtc: credit.creditedAtUtc,
        nowUtc: nowUtc,
        utcOffset: utcOffset,
      ),
      amountLabel: formattedAmount,
      balanceLabel: amounts.formatRupees(credit.balanceAfterRupees),
      marksLatest: marksLatest,
      entryType: credit.entryType,
      badgeLabel: _badgeFor(credit),
      detailLabel: _detailFor(credit),
      showBalanceAfter: credit.affectsWalletBalance && !credit.isSalaryLine,
      isDebit: credit.isDebit,
      isHeld: credit.isHeldTrip,
    );
  }

  String _titleFor(WalletTransaction credit) {
    final explicit = credit.title?.trim();
    if (explicit != null && explicit.isNotEmpty) return explicit;

    return switch (credit.entryType) {
      WalletEntryType.tripEarning => 'Trip #${credit.tripCode}',
      WalletEntryType.salaryAccrual => EarningsStrings.monthSalary,
      WalletEntryType.payout => EarningsStrings.defaultPayoutTitle,
      WalletEntryType.adjustment => EarningsStrings.defaultAdjustmentTitle,
      WalletEntryType.deduction => EarningsStrings.defaultDeductionTitle,
    };
  }

  String _routeFor(WalletTransaction credit) {
    if (credit.isSalaryLine) {
      return EarningsStrings.salaryInformationalHint;
    }
    return credit.routeLabel;
  }

  String? _badgeFor(WalletTransaction credit) {
    if (credit.isSalaryLine) return EarningsStrings.payrollBadge;
    if (credit.isHeldTrip) return EarningsStrings.onHoldBadge;
    if (credit.entryType == WalletEntryType.payout) {
      return EarningsStrings.payoutBadge;
    }
    return null;
  }

  String? _detailFor(WalletTransaction credit) {
    final payout = credit.payout;
    if (payout == null || credit.entryType != WalletEntryType.tripEarning) {
      return null;
    }

    final percent = payout.applicablePercent;
    final chart = payout.chartAmountRupees;
    if (percent != null && chart != null && percent < 100) {
      final percentLabel = percent == percent.roundToDouble()
          ? percent.toInt().toString()
          : percent.toStringAsFixed(2);
      return EarningsStrings.percentOfChart(
        percentLabel,
        amounts.formatRupees(chart),
      );
    }

    if (payout.outsourcedShareRupees != null) {
      return EarningsStrings.agreedShare;
    }

    return null;
  }

  String _shareNotice(WalletDriverType? type) {
    return switch (type) {
      WalletDriverType.salaried => EarningsStrings.shareNoticeSalaried,
      WalletDriverType.commission => EarningsStrings.shareNoticeCommission,
      WalletDriverType.outsourced => EarningsStrings.shareNoticeOutsourced,
      null => EarningsStrings.shareNotice,
    };
  }

  String? _salaryStatusLabel(WalletSalaryStatus? status) {
    return switch (status) {
      WalletSalaryStatus.accrued => EarningsStrings.salaryStatusAccrued,
      WalletSalaryStatus.paid => EarningsStrings.salaryStatusPaid,
      WalletSalaryStatus.onHold => EarningsStrings.salaryStatusOnHold,
      WalletSalaryStatus.notApplicable || null => null,
    };
  }
}

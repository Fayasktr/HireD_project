import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_amount_formatter.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_time_formatter.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';

/// Maps a domain wallet snapshot to the Phase 1 display models.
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
    final transactions = <WalletTransactionPreview>[];

    for (var i = 0; i < snapshot.transactions.length; i++) {
      final credit = snapshot.transactions[i];
      transactions.add(
        WalletTransactionPreview(
          tripLabel: 'Trip #${credit.tripCode}',
          routeLabel: credit.routeLabel,
          whenLabel: times.formatTransactionWhen(
            creditedAtUtc: credit.creditedAtUtc,
            nowUtc: nowUtc,
            utcOffset: utcOffset,
          ),
          amountLabel: '+${amounts.formatRupees(credit.amountRupees)}',
          balanceLabel: amounts.formatRupees(credit.balanceAfterRupees),
          marksLatest: i == 0,
        ),
      );
    }

    return WalletSummaryPreview(
      monthEarnings: amounts.formatRupees(summary.monthEarningsRupees),
      totalEarned: amounts.formatRupees(summary.totalEarnedRupees),
      lastCredited: times.formatLastCredited(
        creditedAtUtc: summary.lastCreditedAtUtc,
        nowUtc: nowUtc,
        utcOffset: utcOffset,
      ),
      transactions: transactions,
    );
  }
}

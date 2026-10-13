import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';

/// The two wallet reads together: totals and the recent credit list.
class WalletSnapshot {
  const WalletSnapshot({required this.summary, required this.transactions});

  final WalletSummary summary;
  final List<WalletTransaction> transactions;
}

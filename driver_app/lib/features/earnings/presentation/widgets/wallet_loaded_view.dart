import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_settlement_note.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_share_notice.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_summary_card.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transaction_tile.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transactions_header.dart';
import 'package:flutter/material.dart';

/// Success state: summary, share notice, recent credits, settlement note.
class WalletLoadedView extends StatelessWidget {
  const WalletLoadedView({
    super.key,
    required this.summary,
    required this.period,
    required this.periodEarningsLabel,
    required this.onPeriodSelected,
    this.interactionsEnabled = true,
  });

  final WalletSummaryPreview summary;
  final WalletPeriod period;
  final String periodEarningsLabel;
  final ValueChanged<WalletPeriod> onPeriodSelected;
  final bool interactionsEnabled;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        WalletSummaryCard(
          summary: summary,
          periodEarningsLabel: periodEarningsLabel,
        ),
        const SizedBox(height: AppDimensions.space16),
        const WalletShareNotice(),
        const SizedBox(height: AppDimensions.space24),
        WalletTransactionsHeader(
          recentCount: summary.transactions.length,
          period: period,
          periodEnabled: interactionsEnabled,
          onPeriodSelected: onPeriodSelected,
        ),
        const SizedBox(height: AppDimensions.space16),
        for (final transaction in summary.transactions) ...[
          WalletTransactionTile(transaction: transaction),
          const SizedBox(height: AppDimensions.space12),
        ],
        const SizedBox(height: AppDimensions.space12),
        const WalletSettlementNote(),
      ],
    );
  }
}

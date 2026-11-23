import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_settlement_note.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_share_notice.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_summary_card.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transaction_tile.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transactions_header.dart';
import 'package:flutter/material.dart';

/// Success state: summary stays put; only the transactions block swaps.
class WalletLoadedView extends StatelessWidget {
  const WalletLoadedView({
    super.key,
    required this.summary,
    required this.periodLabel,
    required this.onPeriodSelected,
    this.interactionsEnabled = true,
    this.isTransactionsLoading = false,
    this.transactionsErrorMessage,
    this.onRetryTransactions,
    this.onRefresh,
  });

  final WalletSummaryPreview summary;
  final String periodLabel;
  final ValueChanged<WalletPeriod> onPeriodSelected;
  final bool interactionsEnabled;
  final bool isTransactionsLoading;
  final String? transactionsErrorMessage;
  final VoidCallback? onRetryTransactions;
  final Future<void> Function()? onRefresh;

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        WalletSummaryCard(summary: summary),
        const SizedBox(height: AppDimensions.space16),
        WalletShareNotice(message: summary.shareNotice),
        const SizedBox(height: AppDimensions.space24),
        WalletTransactionsHeader(
          recentCount: isTransactionsLoading ? 0 : summary.transactions.length,
          periodLabel: periodLabel,
          periodEnabled: interactionsEnabled,
          onPeriodSelected: onPeriodSelected,
        ),
        const SizedBox(height: AppDimensions.space16),
        ..._transactionsSection(),
        const SizedBox(height: AppDimensions.space12),
        const WalletSettlementNote(),
      ],
    );

    final refresh = onRefresh;
    if (refresh == null) return list;

    return RefreshIndicator(
      color: AppColors.primary,
      backgroundColor: AppColors.surfaceCard,
      onRefresh: refresh,
      child: list,
    );
  }

  List<Widget> _transactionsSection() {
    if (isTransactionsLoading) {
      return [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppDimensions.space24),
          child: Center(
            child: Semantics(
              label: EarningsStrings.loadingTransactionsLabel,
              child: const SizedBox(
                width: AppDimensions.iconLg,
                height: AppDimensions.iconLg,
                child: CircularProgressIndicator(strokeWidth: 2.5),
              ),
            ),
          ),
        ),
      ];
    }

    final error = transactionsErrorMessage;
    if (error != null) {
      return [
        _TransactionsError(
          message: error,
          onRetry: onRetryTransactions,
        ),
      ];
    }

    if (summary.transactions.isEmpty) {
      return [
        _EmptyCopy(title: summary.emptyTitle, body: summary.emptyBody),
        const SizedBox(height: AppDimensions.space24),
      ];
    }

    return [
      for (final transaction in summary.transactions) ...[
        WalletTransactionTile(
          key: ValueKey(
            '${transaction.tripLabel}-${transaction.whenLabel}-'
            '${transaction.amountLabel}',
          ),
          transaction: transaction,
        ),
        const SizedBox(height: AppDimensions.space12),
      ],
    ];
  }
}

class _EmptyCopy extends StatelessWidget {
  const _EmptyCopy({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space24),
      child: Column(
        children: [
          const Icon(
            Icons.receipt_long_outlined,
            color: AppColors.textMuted,
            size: AppDimensions.iconLg,
          ),
          const SizedBox(height: AppDimensions.space12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: AppTextStyles.titleSmall(color: AppColors.textPrimary),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            body,
            textAlign: TextAlign.center,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _TransactionsError extends StatelessWidget {
  const _TransactionsError({required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space24),
      child: Column(
        children: [
          Text(
            message,
            textAlign: TextAlign.center,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          if (onRetry != null) ...[
            const SizedBox(height: AppDimensions.space12),
            TextButton(onPressed: onRetry, child: Text(EarningsStrings.retry)),
          ],
        ],
      ),
    );
  }
}

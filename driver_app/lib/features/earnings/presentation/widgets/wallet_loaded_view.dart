import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_settlement_note.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_share_notice.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_summary_card.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transaction_tile.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transactions_header.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Success state: summary stays put; only the transactions block swaps.
class WalletLoadedView extends StatelessWidget {
  const WalletLoadedView({
    super.key,
    required this.summary,
    this.interactionsEnabled = true,
    this.isTransactionsLoading = false,
    this.showingCachedOffline = false,
    this.transactionsErrorMessage,
    this.onRetryTransactions,
    this.onRefresh,
    this.onViewMore,
  });

  final WalletSummaryPreview summary;
  final bool interactionsEnabled;
  final bool isTransactionsLoading;
  final bool showingCachedOffline;
  final String? transactionsErrorMessage;
  final VoidCallback? onRetryTransactions;
  final Future<void> Function()? onRefresh;
  final VoidCallback? onViewMore;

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
        AppInlineBanner(
          visible: showingCachedOffline,
          message: EarningsStrings.offlineBannerMessage,
          actionLabel: EarningsStrings.retry,
          onAction: onRefresh == null
              ? onRetryTransactions
              : () {
                  onRefresh!();
                },
        ),
        WalletSummaryCard(summary: summary),
        const SizedBox(height: AppDimensions.space16),
        WalletShareNotice(message: summary.shareNotice),
        const SizedBox(height: AppDimensions.space24),
        WalletTransactionsHeader(
          recentCount: isTransactionsLoading
              ? 0
              : (showingCachedOffline && summary.transactions.isEmpty
                  ? 0
                  : summary.transactions.length),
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

    // Offline with saved card only (no ledger rows): calm empty copy.
    if (showingCachedOffline && summary.transactions.isEmpty) {
      return [
        const _EmptyCopy(
          title: EarningsStrings.offlineEmptyTitle,
          body: EarningsStrings.offlineEmptyBody,
        ),
        const SizedBox(height: AppDimensions.space24),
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

    final recent = summary.transactions.take(5).toList(growable: false);
    final showViewMore =
        onViewMore != null &&
        interactionsEnabled &&
        summary.transactions.length > 5;

    return [
      for (final transaction in recent) ...[
        WalletTransactionTile(
          key: ValueKey(
            '${transaction.tripLabel}-${transaction.whenLabel}-'
            '${transaction.amountLabel}',
          ),
          transaction: transaction,
        ),
        const SizedBox(height: AppDimensions.space12),
      ],
      if (showViewMore ||
          (onViewMore != null &&
              interactionsEnabled &&
              summary.transactions.isNotEmpty)) ...[
        Align(
          alignment: Alignment.center,
          child: AppButton(
            label: EarningsStrings.viewMore,
            variant: AppButtonVariant.text,
            compact: true,
            expand: false,
            onPressed: interactionsEnabled ? onViewMore : null,
          ),
        ),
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
            AppButton(
              label: EarningsStrings.retry,
              variant: AppButtonVariant.secondary,
              compact: true,
              expand: false,
              onPressed: onRetry,
            ),
          ],
        ],
      ),
    );
  }
}

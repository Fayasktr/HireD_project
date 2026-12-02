import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/mappers/wallet_presentation_mapper.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_custom_range_dialog.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_period_button.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transaction_tile.dart';
import 'package:driver_app/core/widgets/app_circle_button.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Full wallet ledger with period filters (moved off the Wallet home).
class AllTransactionsScreen extends StatelessWidget {
  const AllTransactionsScreen({
    super.key,
    required this.controller,
    this.mapper = const WalletPresentationMapper(),
    this.nowUtc,
    this.utcOffset,
  });

  final WalletController controller;
  final WalletPresentationMapper mapper;
  final DateTime? nowUtc;
  final Duration? utcOffset;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.space8,
                    AppDimensions.space8,
                    AppDimensions.screenPaddingH,
                    AppDimensions.space8,
                  ),
                  child: Row(
                    children: [
                      AppCircleButton(
                        icon: Icons.arrow_back_ios_new_rounded,
                        tooltip: MaterialLocalizations.of(context)
                            .backButtonTooltip,
                        onPressed: () => Navigator.pop(context),
                      ),
                      const SizedBox(width: AppDimensions.space8),
                      Expanded(
                        child: Text(
                          EarningsStrings.allTransactionsTitle,
                          style: AppTextStyles.titleLarge(
                            color: AppColors.textPrimary,
                          ),
                        ),
                      ),
                      WalletPeriodButton(
                        label: controller.periodLabel,
                        enabled: controller.periodSelectionEnabled,
                        onSelected: (period) =>
                            _onPeriodSelected(context, period),
                      ),
                    ],
                  ),
                ),
                Expanded(child: _body(context)),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _body(BuildContext context) {
    if (controller.isTransactionsLoading && controller.snapshot == null) {
      return const Center(
        child: SizedBox(
          width: AppDimensions.iconLg,
          height: AppDimensions.iconLg,
          child: CircularProgressIndicator(strokeWidth: 2.5),
        ),
      );
    }

    final error = controller.ledgerErrorMessage;
    if (error != null && controller.snapshot == null) {
      return _CenteredMessage(
        message: error,
        onRetry: controller.retryTransactions,
      );
    }

    final preview = _preview();
    final transactions = preview.transactions;

    if (controller.isTransactionsLoading) {
      return const Center(
        child: SizedBox(
          width: AppDimensions.iconLg,
          height: AppDimensions.iconLg,
          child: CircularProgressIndicator(strokeWidth: 2.5),
        ),
      );
    }

    if (error != null) {
      return _CenteredMessage(
        message: error,
        onRetry: controller.retryTransactions,
      );
    }

    if (transactions.isEmpty) {
      return _CenteredMessage(
        message: '${preview.emptyTitle}\n${preview.emptyBody}',
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      itemCount: transactions.length,
      separatorBuilder: (_, _) => const SizedBox(height: AppDimensions.space12),
      itemBuilder: (context, index) {
        final transaction = transactions[index];
        return WalletTransactionTile(
          key: ValueKey(
            '${transaction.tripLabel}-${transaction.whenLabel}-'
            '${transaction.amountLabel}-$index',
          ),
          transaction: transaction,
        );
      },
    );
  }

  Future<void> _onPeriodSelected(
    BuildContext context,
    WalletPeriod period,
  ) async {
    if (period != WalletPeriod.custom) {
      await controller.selectPeriod(period);
      return;
    }

    final clock = nowUtc?.add(utcOffset ?? Duration.zero) ?? DateTime.now();
    final lastSelectable = DateTime(clock.year, clock.month, clock.day);
    final existingStart = controller.customStartLocalDate;
    final existingEnd = controller.customEndLocalDate;
    final initialRange = existingStart != null && existingEnd != null
        ? DateTimeRange(start: existingStart, end: existingEnd)
        : DateTimeRange(
            start: DateTime(clock.year, clock.month),
            end: lastSelectable,
          );

    final range = await showWalletCustomRangeDialog(
      context: context,
      firstDate: DateTime(2020),
      lastDate: lastSelectable,
      initialDateRange: initialRange,
    );

    if (!context.mounted || range == null) return;

    await controller.selectCustomRange(
      startLocalDate: range.start,
      endLocalDate: range.end,
    );
  }

  WalletSummaryPreview _preview() {
    final snapshot = controller.snapshot;
    if (snapshot == null) {
      return const WalletSummaryPreview(
        monthEarnings: '—',
        totalEarned: '—',
        lastCredited: '—',
        transactions: [],
      );
    }

    // Ledger filters must not rewrite the home recent list — map ledger rows.
    return mapper.toPreview(
      snapshot: WalletSnapshot(
        summary: snapshot.summary,
        transactions: controller.ledgerTransactions,
        transactionsError: controller.ledgerErrorMessage,
      ),
      nowUtc: nowUtc ?? DateTime.now().toUtc(),
      utcOffset: utcOffset ?? DateTime.now().timeZoneOffset,
    );
  }
}

class _CenteredMessage extends StatelessWidget {
  const _CenteredMessage({required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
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

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_settlement_note.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_share_notice.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_summary_card.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transactions_header.dart';
import 'package:flutter/material.dart';

/// Empty state: totals with no recent credits.
class WalletEmptyView extends StatelessWidget {
  const WalletEmptyView({
    super.key,
    required this.summary,
    required this.period,
    required this.periodEarningsLabel,
    required this.onPeriodSelected,
  });

  final WalletSummaryPreview summary;
  final WalletPeriod period;
  final String periodEarningsLabel;
  final ValueChanged<WalletPeriod> onPeriodSelected;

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
          periodEnabled: true,
          onPeriodSelected: onPeriodSelected,
        ),
        const SizedBox(height: AppDimensions.space16),
        const _EmptyCopy(),
        const SizedBox(height: AppDimensions.space24),
        const WalletSettlementNote(),
      ],
    );
  }
}

class _EmptyCopy extends StatelessWidget {
  const _EmptyCopy();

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
            EarningsStrings.emptyTitle,
            textAlign: TextAlign.center,
            style: AppTextStyles.titleSmall(color: AppColors.textPrimary),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            EarningsStrings.emptyBody,
            textAlign: TextAlign.center,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

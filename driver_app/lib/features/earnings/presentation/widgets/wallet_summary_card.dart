import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:flutter/material.dart';

/// Purple earnings card: period total, lifetime total, last credit.
class WalletSummaryCard extends StatelessWidget {
  const WalletSummaryCard({
    super.key,
    required this.summary,
    this.periodEarningsLabel = EarningsStrings.thisMonthEarnings,
  });

  final WalletSummaryPreview summary;
  final String periodEarningsLabel;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(AppDimensions.sheetTopRadius),
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              AppColors.primary,
              AppColors.brandAubergine,
              AppColors.primaryDark,
            ],
          ),
        ),
        child: Stack(
          children: [
            const Positioned(
              right: -AppDimensions.space32,
              top: -AppDimensions.space24,
              child: _Ring(diameter: 140),
            ),
            const Positioned(
              right: AppDimensions.space24,
              bottom: -AppDimensions.space32,
              child: _Ring(diameter: 96),
            ),
            Padding(
              padding: const EdgeInsets.all(AppDimensions.space20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _PeriodLabel(label: periodEarningsLabel),
                  const SizedBox(height: AppDimensions.space12),
                  _AmountRow(amount: summary.monthEarnings),
                  const SizedBox(height: AppDimensions.space20),
                  _TotalsRow(summary: summary),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Ring extends StatelessWidget {
  const _Ring({required this.diameter});

  final double diameter;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: diameter,
      height: diameter,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: AppColors.onPrimary.withValues(alpha: 0.14),
          width: 1.5,
        ),
      ),
    );
  }
}

class _PeriodLabel extends StatelessWidget {
  const _PeriodLabel({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.onPrimary.withValues(alpha: 0.16),
            shape: BoxShape.circle,
          ),
          child: const Padding(
            padding: EdgeInsets.all(AppDimensions.space8),
            child: Icon(
              Icons.account_balance_wallet_outlined,
              color: AppColors.onPrimary,
              size: AppDimensions.iconMd,
            ),
          ),
        ),
        const SizedBox(width: AppDimensions.space12),
        Expanded(
          child: Text(
            label,
            style: AppTextStyles.bodyLarge(
              color: AppColors.onPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

class _AmountRow extends StatelessWidget {
  const _AmountRow({required this.amount});

  final String amount;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          amount,
          style: AppTextStyles.displayLarge(color: AppColors.onPrimary),
        ),
        const SizedBox(width: AppDimensions.space8),
        Padding(
          padding: const EdgeInsets.only(top: AppDimensions.space8),
          child: Text(
            EarningsStrings.currencyCode,
            style: AppTextStyles.bodySmall(
              color: AppColors.onPrimary.withValues(alpha: 0.8),
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

class _TotalsRow extends StatelessWidget {
  const _TotalsRow({required this.summary});

  final WalletSummaryPreview summary;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: _Stat(
            label: EarningsStrings.totalEarned,
            value: summary.totalEarned,
          ),
        ),
        const SizedBox(width: AppDimensions.space16),
        Expanded(
          child: _Stat(
            label: EarningsStrings.lastCredited,
            value: summary.lastCredited,
          ),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final muted = AppColors.onPrimary.withValues(alpha: 0.72);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.caption(color: muted)),
        const SizedBox(height: AppDimensions.space4),
        Text(
          value,
          style: AppTextStyles.titleSmall(color: AppColors.onPrimary),
        ),
      ],
    );
  }
}

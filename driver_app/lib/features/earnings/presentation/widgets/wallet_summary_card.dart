import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:flutter/material.dart';

/// Brand earnings card: trip total, or salaried salary + trip breakdown.
class WalletSummaryCard extends StatelessWidget {
  const WalletSummaryCard({super.key, required this.summary});

  final WalletSummaryPreview summary;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: ClipRRect(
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
                child: summary.showSalaryBreakdown
                    ? _SalariedBody(summary: summary)
                    : _TripBody(summary: summary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TripBody extends StatelessWidget {
  const _TripBody({required this.summary});

  final WalletSummaryPreview summary;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _PeriodLabel(label: summary.heroLabel),
        const SizedBox(height: AppDimensions.space12),
        _AmountRow(amount: summary.monthEarnings),
        const SizedBox(height: AppDimensions.space20),
        _TotalsRow(summary: summary),
      ],
    );
  }
}

class _SalariedBody extends StatelessWidget {
  const _SalariedBody({required this.summary});

  final WalletSummaryPreview summary;

  @override
  Widget build(BuildContext context) {
    final compensation =
        summary.monthTotalCompensation ?? summary.monthEarnings;
    final status = summary.salaryStatusLabel;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _PeriodLabel(
          label: summary.heroLabel,
          trailing: status == null ? null : _StatusChip(label: status),
        ),
        const SizedBox(height: AppDimensions.space12),
        _AmountRow(amount: compensation),
        const SizedBox(height: AppDimensions.space16),
        Row(
          children: [
            Expanded(
              child: _BreakdownTile(
                label: EarningsStrings.monthSalary,
                value: summary.monthSalary ?? '₹0',
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: _BreakdownTile(
                label: EarningsStrings.monthTripEarnings,
                value: summary.monthTripEarnings ?? summary.monthEarnings,
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          EarningsStrings.salaryInformationalHint,
          style: AppTextStyles.caption(
            color: AppColors.onPrimary.withValues(alpha: 0.72),
          ),
        ),
        const SizedBox(height: AppDimensions.space16),
        _TotalsRow(summary: summary),
      ],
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
  const _PeriodLabel({required this.label, this.trailing});

  final String label;
  final Widget? trailing;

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
        ?trailing,
      ],
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.onPrimary.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space10,
          vertical: AppDimensions.space4,
        ),
        child: Text(
          label,
          style: AppTextStyles.caption(
            color: AppColors.onPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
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
        Flexible(
          child: Text(
            amount,
            style: AppTextStyles.displayLarge(color: AppColors.onPrimary),
          ),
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

class _BreakdownTile extends StatelessWidget {
  const _BreakdownTile({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.onPrimary.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: AppTextStyles.caption(
                color: AppColors.onPrimary.withValues(alpha: 0.72),
              ),
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppTextStyles.titleSmall(color: AppColors.onPrimary),
            ),
          ],
        ),
      ),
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
            label: summary.lifetimeLabel,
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

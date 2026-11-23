import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:flutter/material.dart';

/// One recent trip credit, salary accrual, payout, or held trip line.
class WalletTransactionTile extends StatelessWidget {
  const WalletTransactionTile({super.key, required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final borderColor = transaction.isHeld || transaction.isSalaryLine
        ? AppColors.warningBorder
        : transaction.isDebit
            ? AppColors.errorBorder
            : AppColors.borderSubtle;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: AppColors.onSurface.withValues(alpha: 0.04),
            blurRadius: AppDimensions.space12,
            offset: const Offset(0, AppDimensions.space4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _LedgerIcon(transaction: transaction),
            const SizedBox(width: AppDimensions.space12),
            Expanded(child: _LedgerDetails(transaction: transaction)),
            const SizedBox(width: AppDimensions.space12),
            _AmountColumn(transaction: transaction),
          ],
        ),
      ),
    );
  }
}

class _LedgerIcon extends StatelessWidget {
  const _LedgerIcon({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final (Color bg, Color fg, IconData icon) = () {
      if (transaction.isSalaryLine) {
        return (AppColors.warningLight, AppColors.warningDark, Icons.payments_outlined);
      }
      if (transaction.isHeld) {
        return (AppColors.warningLight, AppColors.warningDark, Icons.hourglass_top_rounded);
      }
      if (transaction.isDebit) {
        return (AppColors.errorLight, AppColors.errorDark, Icons.south_west_rounded);
      }
      return (AppColors.successLight, AppColors.successDark, Icons.north_east_rounded);
    }();

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space10),
        child: Icon(icon, color: fg, size: AppDimensions.iconMd),
      ),
    );
  }
}

class _LedgerDetails extends StatelessWidget {
  const _LedgerDetails({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final badge = transaction.badgeLabel;
    final detail = transaction.detailLabel;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Flexible(
              child: Text(
                transaction.tripLabel,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.bodyLarge(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            if (badge != null) ...[
              const SizedBox(width: AppDimensions.space8),
              _Badge(
                label: badge,
                emphasize: transaction.isSalaryLine || transaction.isHeld,
              ),
            ],
            if (transaction.marksLatest && badge == null) ...[
              const SizedBox(width: AppDimensions.space8),
              const DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.success,
                  shape: BoxShape.circle,
                ),
                child: SizedBox.square(dimension: AppDimensions.space8),
              ),
            ],
          ],
        ),
        if (transaction.routeLabel.trim().isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            transaction.routeLabel,
            maxLines: transaction.isSalaryLine ? 2 : 1,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ],
        if (detail != null) ...[
          const SizedBox(height: AppDimensions.space2),
          Text(
            detail,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.caption(
              color: AppColors.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
        const SizedBox(height: AppDimensions.space2),
        Text(
          transaction.whenLabel,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
      ],
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({required this.label, required this.emphasize});

  final String label;
  final bool emphasize;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: emphasize ? AppColors.warningLight : AppColors.brandLight,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space2,
        ),
        child: Text(
          label,
          style: AppTextStyles.caption(
            color: emphasize ? AppColors.warningText : AppColors.primary,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

class _AmountColumn extends StatelessWidget {
  const _AmountColumn({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final Color amountColor;
    if (transaction.isDebit) {
      amountColor = AppColors.errorDark;
    } else if (transaction.isSalaryLine || transaction.isHeld) {
      amountColor = AppColors.warningDark;
    } else {
      amountColor = AppColors.successDark;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(
          transaction.amountLabel,
          style: AppTextStyles.titleSmall(color: amountColor),
        ),
        const SizedBox(height: AppDimensions.space4),
        Text(
          transaction.showBalanceAfter
              ? EarningsStrings.balanceAfter(transaction.balanceLabel)
              : EarningsStrings.notInWalletBalance,
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
      ],
    );
  }
}

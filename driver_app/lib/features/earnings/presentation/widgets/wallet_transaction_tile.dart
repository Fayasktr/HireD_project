import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:flutter/material.dart';

/// One recent trip credit.
class WalletTransactionTile extends StatelessWidget {
  const WalletTransactionTile({super.key, required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderSubtle),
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
          children: [
            const _CreditIcon(),
            const SizedBox(width: AppDimensions.space12),
            Expanded(child: _TripDetails(transaction: transaction)),
            const SizedBox(width: AppDimensions.space12),
            _AmountColumn(transaction: transaction),
          ],
        ),
      ),
    );
  }
}

class _CreditIcon extends StatelessWidget {
  const _CreditIcon();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.successLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: const Padding(
        padding: EdgeInsets.all(AppDimensions.space10),
        child: Icon(
          Icons.north_east_rounded,
          color: AppColors.successDark,
          size: AppDimensions.iconMd,
        ),
      ),
    );
  }
}

class _TripDetails extends StatelessWidget {
  const _TripDetails({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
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
            if (transaction.marksLatest) ...[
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
        const SizedBox(height: AppDimensions.space4),
        Text(
          transaction.routeLabel,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
        ),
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

class _AmountColumn extends StatelessWidget {
  const _AmountColumn({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(
          transaction.amountLabel,
          style: AppTextStyles.titleSmall(color: AppColors.successDark),
        ),
        const SizedBox(height: AppDimensions.space4),
        Text(
          EarningsStrings.balanceAfter(transaction.balanceLabel),
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
      ],
    );
  }
}

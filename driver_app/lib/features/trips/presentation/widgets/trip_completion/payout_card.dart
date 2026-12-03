import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:material_ui/material_ui.dart';

/// Dominant payout block on the completion screen: the amount counts up on a
/// brand gradient so it is the first thing the driver sees.
class PayoutHero extends StatelessWidget {
  const PayoutHero({
    super.key,
    required this.amount,
    this.newBalance,
    this.payoutHeld = false,
  });

  final double amount;
  final double? newBalance;
  final bool payoutHeld;

  @override
  Widget build(BuildContext context) {
    if (payoutHeld) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            TripsStrings.yourPayout,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            '₹${amount.toStringAsFixed(0)}',
            style: AppTextStyles.dataMono(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w700,
            ).copyWith(fontSize: 32),
          ),
          const SizedBox(height: AppDimensions.space12),
          Text(
            TripsStrings.payoutHeldSubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          TripsStrings.yourPayout,
          style: AppTextStyles.bodyMedium(
            color: AppColors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: AppDimensions.space4),
        TripCountUpText(
          value: amount,
          style: AppTextStyles.dataMono(
            color: AppColors.successDark,
            fontWeight: FontWeight.w700,
          ).copyWith(fontSize: 36),
        ),
        const SizedBox(height: AppDimensions.space12),
        const TripPill(
          label: TripsStrings.addedToWallet,
          tone: TripPillTone.success,
          icon: Icons.account_balance_wallet_rounded,
        ),
        if (newBalance != null) ...[
          const SizedBox(height: AppDimensions.space12),
          Text(
            '${TripsStrings.newBalanceLabel} ₹${newBalance!.toStringAsFixed(0)}',
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ],
    );
  }
}

/// Light payout summary used inside the trip report.
class PayoutCard extends StatelessWidget {
  const PayoutCard({super.key, required this.amount, this.newBalance});

  final double amount;
  final double? newBalance;

  @override
  Widget build(BuildContext context) {
    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TripSectionHeader(
            icon: Icons.account_balance_wallet_outlined,
            title: TripsStrings.payoutTitle,
            trailing: TripPill(
              label: TripsStrings.creditedBadge,
              tone: TripPillTone.success,
              showDot: true,
              caps: true,
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppDimensions.space16),
            decoration: BoxDecoration(
              color: AppColors.successLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              border: Border.all(color: AppColors.successBorder),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        TripsStrings.yourPayout,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        TripsStrings.creditedToWallet,
                        style: AppTextStyles.caption(
                          color: AppColors.successText,
                        ),
                      ),
                    ],
                  ),
                ),
                Text(
                  '₹${amount.toStringAsFixed(0)}',
                  style: AppTextStyles.titleLarge(
                    color: AppColors.successDark,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
          if (newBalance != null) ...[
            const SizedBox(height: AppDimensions.space12),
            Row(
              children: [
                Expanded(
                  child: Text(
                    TripsStrings.newBalanceLabel,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ),
                Text(
                  '₹${newBalance!.toStringAsFixed(0)}',
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

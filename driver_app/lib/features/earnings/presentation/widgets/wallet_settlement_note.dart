import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Offline payout note at the bottom of the wallet.
class WalletSettlementNote extends StatelessWidget {
  const WalletSettlementNote({super.key});

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space20,
          vertical: AppDimensions.space24,
        ),
        child: Column(
          children: [
            Text(
              EarningsStrings.settlementTitle,
              textAlign: TextAlign.center,
              style: AppTextStyles.titleSmall(color: AppColors.textPrimary),
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              EarningsStrings.settlementBody,
              textAlign: TextAlign.center,
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

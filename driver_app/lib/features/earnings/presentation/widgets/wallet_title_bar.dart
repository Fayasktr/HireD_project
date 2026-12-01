import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Screen title and the auto-settled status pill.
class WalletTitleBar extends StatelessWidget {
  const WalletTitleBar({super.key, required this.showStatus});

  final bool showStatus;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              EarningsStrings.screenTitle,
              style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
            ),
          ),
          if (showStatus) const _AutoSettledPill(),
        ],
      ),
    );
  }
}

class _AutoSettledPill extends StatelessWidget {
  const _AutoSettledPill();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.successLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space8,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.success,
                shape: BoxShape.circle,
              ),
              child: SizedBox.square(dimension: AppDimensions.space8),
            ),
            const SizedBox(width: AppDimensions.space8),
            Text(
              EarningsStrings.autoSettled,
              style: AppTextStyles.chipLabel(color: AppColors.successText),
            ),
          ],
        ),
      ),
    );
  }
}

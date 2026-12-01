import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Error state with a retry action.
class WalletErrorView extends StatelessWidget {
  const WalletErrorView({super.key, required this.onRetry, this.message});

  final VoidCallback onRetry;
  final String? message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.error_outline_rounded,
              color: AppColors.error,
              size: AppDimensions.iconLg,
            ),
            const SizedBox(height: AppDimensions.space16),
            Text(
              EarningsStrings.errorTitle,
              textAlign: TextAlign.center,
              style: AppTextStyles.titleSmall(color: AppColors.textPrimary),
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              message?.isNotEmpty == true
                  ? message!
                  : EarningsStrings.errorBody,
              textAlign: TextAlign.center,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppDimensions.space24),
            FilledButton(
              onPressed: onRetry,
              child: const Text(EarningsStrings.retry),
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Persistent offline strip — never a full-screen takeover.
class AppOfflineBanner extends StatelessWidget {
  const AppOfflineBanner({
    super.key,
    this.message = 'You are offline. Some actions are unavailable.',
  });

  final String message;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.warningLight,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space16,
          vertical: AppDimensions.space12,
        ),
        child: Row(
          children: [
            const Icon(
              Icons.wifi_off_outlined,
              size: AppDimensions.iconSm,
              color: AppColors.warningText,
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                message,
                style: AppTextStyles.bodyMedium(color: AppColors.warningText),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

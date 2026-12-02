import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:material_ui/material_ui.dart';

/// Slim, non-blocking notice shown above content (e.g. "couldn't refresh,
/// showing last loaded data"). Animates in and out via [visible].
class AppInlineBanner extends StatelessWidget {
  const AppInlineBanner({
    super.key,
    required this.visible,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.icon = Icons.wifi_off_rounded,
  });

  final bool visible;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return AnimatedSize(
      duration: AppMotion.base,
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: visible
          ? Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                0,
                AppDimensions.screenPaddingH,
                AppDimensions.space8,
              ),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: AppDimensions.space8,
                ),
                decoration: BoxDecoration(
                  color: AppColors.warningLight,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  border: Border.all(color: AppColors.warningBorder),
                ),
                child: Row(
                  children: [
                    Icon(icon, size: 18, color: AppColors.warningDark),
                    const SizedBox(width: AppDimensions.space8),
                    Expanded(
                      child: Text(
                        message,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.warningText,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                    if (actionLabel != null && onAction != null)
                      TextButton(
                        onPressed: () {
                          AppMotion.tap();
                          onAction!();
                        },
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.warningDark,
                          minimumSize: const Size(0, 32),
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppDimensions.space8,
                          ),
                        ),
                        child: Text(actionLabel!),
                      ),
                  ],
                ),
              ),
            )
          : const SizedBox(width: double.infinity),
    );
  }
}

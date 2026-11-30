import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Confirm dialog before logging out.
Future<bool> showLogoutConfirmationDialog(BuildContext context) async {
  final confirmed = await showDialog<bool>(
    context: context,
    barrierDismissible: true,
    barrierColor: AppColors.overlayScrim,
    builder: (dialogContext) {
      return Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        ),
        backgroundColor: AppColors.surface,
        elevation: 0,
        insetPadding: const EdgeInsets.symmetric(horizontal: 32),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space24,
            vertical: AppDimensions.space24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: const BoxDecoration(
                  color: AppColors.errorLight,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.logout_rounded,
                  color: AppColors.errorText,
                  size: 28,
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              Text(
                'Log out?',
                style: AppTextStyles.titleMedium(),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                'You will need to log in again to see your trips.',
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppDimensions.space24),
              AppButton(
                label: 'Log out',
                variant: AppButtonVariant.destructiveConfirm,
                onPressed: () => Navigator.of(dialogContext).pop(true),
              ),
              const SizedBox(height: AppDimensions.space8),
              AppButton(
                label: 'Cancel',
                variant: AppButtonVariant.text,
                expand: true,
                onPressed: () => Navigator.of(dialogContext).pop(false),
              ),
            ],
          ),
        ),
      );
    },
  );
  return confirmed ?? false;
}
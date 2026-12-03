import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Visual weight for [AppAlertDialog] — drives icon, accent, and confirm color.
enum AppAlertPriority {
  /// Everyday confirmations (verify email, soft prompts).
  normal,

  /// Attention needed, still reversible (leave flow, discard draft).
  medium,

  /// Destructive or irreversible actions (delete, cancel onboarding).
  critical,
}

/// HireD-styled confirmation dialog with cancel + confirm actions.
///
/// Prefer [AppAlertDialog.show] so screens stay consistent.
class AppAlertDialog extends StatelessWidget {
  const AppAlertDialog({
    super.key,
    required this.title,
    required this.description,
    required this.confirmText,
    required this.cancelText,
    required this.onConfirm,
    required this.onCancel,
    this.priority = AppAlertPriority.normal,
    this.icon,
  });

  final String title;
  final String description;
  final String confirmText;
  final String cancelText;
  final VoidCallback onConfirm;
  final VoidCallback onCancel;
  final AppAlertPriority priority;

  /// Optional override for the priority default icon.
  final IconData? icon;

  /// Presents a modal dialog. Returns `true` on confirm, `false` on cancel,
  /// or `null` if dismissed via the barrier (when allowed).
  static Future<bool?> show(
    BuildContext context, {
    required String title,
    required String description,
    required String confirmText,
    required String cancelText,
    VoidCallback? onConfirm,
    VoidCallback? onCancel,
    AppAlertPriority priority = AppAlertPriority.normal,
    IconData? icon,
    bool barrierDismissible = true,
  }) {
    return showDialog<bool>(
      context: context,
      barrierDismissible: barrierDismissible,
      barrierColor: AppColors.modalScrim,
      builder: (dialogContext) {
        return AppAlertDialog(
          title: title,
          description: description,
          confirmText: confirmText,
          cancelText: cancelText,
          priority: priority,
          icon: icon,
          onCancel: () {
            onCancel?.call();
            Navigator.of(dialogContext).pop(false);
          },
          onConfirm: () {
            onConfirm?.call();
            Navigator.of(dialogContext).pop(true);
          },
        );
      },
    );
  }

  _AlertTone get _tone {
    switch (priority) {
      case AppAlertPriority.normal:
        return _AlertTone(
          accent: AppColors.primary,
          iconBackground: AppColors.brandLight,
          icon: icon ?? Icons.info_outline_rounded,
          confirmBackground: AppColors.primary,
          confirmForeground: AppColors.onPrimary,
        );
      case AppAlertPriority.medium:
        return _AlertTone(
          accent: AppColors.warningDark,
          iconBackground: AppColors.warningLight,
          icon: icon ?? Icons.warning_amber_rounded,
          confirmBackground: AppColors.warning,
          confirmForeground: AppColors.onPrimary,
        );
      case AppAlertPriority.critical:
        return _AlertTone(
          accent: AppColors.errorDark,
          iconBackground: AppColors.errorLight,
          icon: icon ?? Icons.error_outline_rounded,
          confirmBackground: AppColors.error,
          confirmForeground: AppColors.onPrimary,
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final tone = _tone;

    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
      ),
      child: Material(
        color: AppColors.surfaceCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          side: BorderSide(color: AppColors.borderDefault),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppDimensions.space20,
            AppDimensions.space20,
            AppDimensions.space20,
            AppDimensions.space16,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: tone.iconBackground,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                  child: SizedBox.square(
                    dimension: 44,
                    child: Icon(
                      tone.icon,
                      color: tone.accent,
                      size: AppDimensions.iconMd,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              Text(
                title,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                description,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: AppDimensions.space24),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: onCancel,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.textPrimary,
                        side: const BorderSide(color: AppColors.borderStrong),
                        padding: const EdgeInsets.symmetric(
                          vertical: AppDimensions.space12,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusMd,
                          ),
                        ),
                      ),
                      child: Text(
                        cancelText,
                        style: AppTextStyles.buttonMedium(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: AppDimensions.space12),
                  Expanded(
                    child: FilledButton(
                      onPressed: onConfirm,
                      style: FilledButton.styleFrom(
                        backgroundColor: tone.confirmBackground,
                        foregroundColor: tone.confirmForeground,
                        padding: const EdgeInsets.symmetric(
                          vertical: AppDimensions.space12,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusMd,
                          ),
                        ),
                      ),
                      child: Text(
                        confirmText,
                        style: AppTextStyles.buttonMedium(
                          color: tone.confirmForeground,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AlertTone {
  const _AlertTone({
    required this.accent,
    required this.iconBackground,
    required this.icon,
    required this.confirmBackground,
    required this.confirmForeground,
  });

  final Color accent;
  final Color iconBackground;
  final IconData icon;
  final Color confirmBackground;
  final Color confirmForeground;
}

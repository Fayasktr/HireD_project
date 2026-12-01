import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

enum AppButtonVariant { primary, secondary, destructiveInline, destructiveConfirm, text }

/// HireD button — primary uses solid brand primary fill.
class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.isLoading = false,
    this.enabled = true,
    this.compact = false,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final bool isLoading;
  final bool enabled;
  final bool compact;
  final bool expand;

  bool get _canPress => enabled && !isLoading && onPressed != null;

  @override
  Widget build(BuildContext context) {
    final height =
        compact ? AppDimensions.buttonHeightCompact : AppDimensions.buttonHeight;
    final radius = BorderRadius.circular(AppDimensions.radiusMd);

    if (variant == AppButtonVariant.text) {
      return TextButton(
        onPressed: _canPress ? onPressed : null,
        style: TextButton.styleFrom(
          foregroundColor: AppColors.textLink,
          disabledForegroundColor: AppColors.buttonDisabledText,
          minimumSize: Size(compact ? 0 : 48, height),
          textStyle: AppTextStyles.buttonMedium(),
        ),
        child: _child(AppColors.textLink),
      );
    }

    if (variant == AppButtonVariant.primary) {
      return _SolidPrimary(
        label: label,
        onPressed: _canPress ? onPressed : null,
        isLoading: isLoading,
        height: height,
        expand: expand,
        radius: radius,
      );
    }

    final isDestructiveConfirm =
        variant == AppButtonVariant.destructiveConfirm;
    final isDestructiveInline = variant == AppButtonVariant.destructiveInline;

    final bg = isDestructiveConfirm
        ? AppColors.errorText
        : AppColors.surface;
    final fg = isDestructiveConfirm
        ? AppColors.onPrimary
        : isDestructiveInline
            ? AppColors.errorText
            : AppColors.textPrimary;
    final border = isDestructiveInline
        ? const BorderSide(color: AppColors.errorText, width: 1.5)
        : isDestructiveConfirm
            ? BorderSide.none
            : const BorderSide(color: AppColors.borderStrong, width: 1.5);

    return Material(
      color: _canPress ? bg : AppColors.buttonDisabledFill,
      borderRadius: radius,
      child: InkWell(
        onTap: _canPress ? onPressed : null,
        borderRadius: radius,
        child: Container(
          height: height,
          width: expand ? double.infinity : null,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: radius,
            border: Border.fromBorderSide(
              _canPress
                  ? border
                  : const BorderSide(color: AppColors.disabledBorder, width: 1.5),
            ),
          ),
          padding: expand
              ? EdgeInsets.zero
              : const EdgeInsets.symmetric(horizontal: AppDimensions.space16),
          child: _child(
            _canPress ? fg : AppColors.buttonDisabledText,
          ),
        ),
      ),
    );
  }

  Widget _child(Color color) {
    if (isLoading) {
      return SizedBox(
        width: AppDimensions.iconSm,
        height: AppDimensions.iconSm,
        child: CircularProgressIndicator(strokeWidth: 2, color: color),
      );
    }
    return Text(label, style: AppTextStyles.buttonLarge(color: color));
  }
}

class _SolidPrimary extends StatelessWidget {
  const _SolidPrimary({
    required this.label,
    required this.onPressed,
    required this.isLoading,
    required this.height,
    required this.expand,
    required this.radius,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final double height;
  final bool expand;
  final BorderRadius radius;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    return Material(
      color: enabled ? AppColors.primary : AppColors.buttonDisabledFill,
      borderRadius: radius,
      child: InkWell(
        onTap: onPressed,
        borderRadius: radius,
        splashColor: AppColors.onPrimary.withValues(alpha: 0.12),
        highlightColor: AppColors.primaryDark.withValues(alpha: 0.18),
        child: Container(
          height: height,
          width: expand ? double.infinity : null,
          alignment: Alignment.center,
          padding: expand
              ? EdgeInsets.zero
              : const EdgeInsets.symmetric(horizontal: AppDimensions.space16),
          child: isLoading
              ? const SizedBox(
                  width: AppDimensions.iconSm,
                  height: AppDimensions.iconSm,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.onPrimary,
                  ),
                )
              : Text(
                  label,
                  style: AppTextStyles.buttonLarge(
                    color: enabled
                        ? AppColors.onPrimary
                        : AppColors.buttonDisabledText,
                  ),
                ),
        ),
      ),
    );
  }
}

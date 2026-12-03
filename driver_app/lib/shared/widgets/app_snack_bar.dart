import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Visual tone for [AppSnackBar].
enum AppSnackBarType {
  /// Positive confirmation (e.g. OTP verified).
  success,

  /// Failure or conflict (e.g. duplicate driver, invalid OTP).
  error,

  /// Neutral / informational notice.
  info,
}

/// Global floating snackbar styled with [AppColors] status tokens.
class AppSnackBar {
  AppSnackBar._();

  /// Shows a snackbar for [message] using [type] colors.
  static void show(
    BuildContext context, {
    required String message,
    AppSnackBarType type = AppSnackBarType.error,
    Duration duration = const Duration(seconds: 4),
  }) {
    final messenger = ScaffoldMessenger.of(context);
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          duration: duration,
          behavior: SnackBarBehavior.floating,
          backgroundColor: Colors.transparent,
          elevation: 0,
          padding: EdgeInsets.zero,
          margin: const EdgeInsets.fromLTRB(
            AppDimensions.screenPaddingH,
            0,
            AppDimensions.screenPaddingH,
            AppDimensions.space16,
          ),
          content: _AppSnackBarContent(
            message: message,
            type: type,
            onClose: messenger.hideCurrentSnackBar,
          ),
        ),
      );
  }

  /// Convenience for [AppSnackBarType.success].
  static void success(BuildContext context, String message) {
    show(context, message: message, type: AppSnackBarType.success);
  }

  /// Convenience for [AppSnackBarType.error].
  static void error(BuildContext context, String message) {
    show(context, message: message, type: AppSnackBarType.error);
  }

  /// Convenience for [AppSnackBarType.info].
  static void info(BuildContext context, String message) {
    show(context, message: message, type: AppSnackBarType.info);
  }
}

class _AppSnackBarContent extends StatelessWidget {
  const _AppSnackBarContent({
    required this.message,
    required this.type,
    required this.onClose,
  });

  final String message;
  final AppSnackBarType type;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final Color backgroundColor;
    final Color borderColor;
    final Color foregroundColor;
    final IconData icon;
    switch (type) {
      case AppSnackBarType.success:
        backgroundColor = AppColors.successLight;
        borderColor = AppColors.successBorder;
        foregroundColor = AppColors.successText;
        icon = Icons.check_circle_outline_rounded;
      case AppSnackBarType.error:
        backgroundColor = AppColors.errorLight;
        borderColor = AppColors.errorBorder;
        foregroundColor = AppColors.errorText;
        icon = Icons.error_outline_rounded;
      case AppSnackBarType.info:
        backgroundColor = AppColors.infoLight;
        borderColor = AppColors.infoBorder;
        foregroundColor = AppColors.infoText;
        icon = Icons.info_outline_rounded;
    }

    return Material(
      color: backgroundColor,
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      child: Container(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.space16,
          AppDimensions.space8,
          AppDimensions.space4,
          AppDimensions.space8,
        ),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          border: Border.all(color: borderColor),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Icon(icon, size: AppDimensions.iconSm, color: foregroundColor),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Text(
                message,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: foregroundColor,
                    ),
              ),
            ),
            IconButton(
              onPressed: onClose,
              tooltip: 'Dismiss',
              visualDensity: VisualDensity.compact,
              padding: EdgeInsets.zero,
              constraints: const BoxConstraints(
                minWidth: AppDimensions.iconMd,
                minHeight: AppDimensions.iconMd,
              ),
              icon: Icon(
                Icons.close_rounded,
                size: AppDimensions.iconSm,
                color: foregroundColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

enum AppStatusTone { success, warning, error, info, neutral }

/// Pill status badge — always a word + optional leading icon.
class AppStatusBadge extends StatelessWidget {
  const AppStatusBadge({
    super.key,
    required this.label,
    this.tone = AppStatusTone.neutral,
    this.icon,
  });

  final String label;
  final AppStatusTone tone;
  final IconData? icon;

  Color get _fg {
    switch (tone) {
      case AppStatusTone.success:
        return AppColors.successText;
      case AppStatusTone.warning:
        return AppColors.warningText;
      case AppStatusTone.error:
        return AppColors.errorText;
      case AppStatusTone.info:
        return AppColors.infoText;
      case AppStatusTone.neutral:
        return AppColors.textSecondary;
    }
  }

  Color get _bg {
    switch (tone) {
      case AppStatusTone.success:
        return AppColors.successLight;
      case AppStatusTone.warning:
        return AppColors.warningLight;
      case AppStatusTone.error:
        return AppColors.errorLight;
      case AppStatusTone.info:
        return AppColors.infoLight;
      case AppStatusTone.neutral:
        return AppColors.surfaceAlt;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 26,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: _bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          // if (icon != null) ...[
          //   Icon(icon, size: AppDimensions.iconXs, color: _fg),
          //   const SizedBox(width: 4),
          // ],
          Text(label, style: AppTextStyles.statusBadge(color: _fg)),
        ],
      ),
    );
  }
}

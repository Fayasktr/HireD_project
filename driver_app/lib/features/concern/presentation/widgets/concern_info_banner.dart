import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';

/// Soft info strip used on concern forms.
class ConcernInfoBanner extends StatelessWidget {
  const ConcernInfoBanner({
    super.key,
    required this.message,
    this.tone = ConcernBannerTone.info,
  });

  final String message;
  final ConcernBannerTone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon) = switch (tone) {
      ConcernBannerTone.info => (
        AppColors.brandLight,
        AppColors.primaryDark,
        Icons.info_outline_rounded,
      ),
      ConcernBannerTone.warning => (
        AppColors.warningLight,
        AppColors.warningText,
        Icons.warning_amber_rounded,
      ),
      ConcernBannerTone.emergency => (
        AppColors.errorLight,
        AppColors.errorText,
        Icons.report_outlined,
      ),
    };

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: fg),
          const SizedBox(width: AppDimensions.space8),
          Expanded(
            child: Text(
              message,
              style: AppTextStyles.bodySmall(color: fg),
            ),
          ),
        ],
      ),
    );
  }
}

enum ConcernBannerTone { info, warning, emergency }

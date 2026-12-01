import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Reassures the driver that the uploaded document is encrypted.
class EncryptionBanner extends StatelessWidget {
  const EncryptionBanner({super.key, this.tag});

  /// Optional compliance badge shown at the end of the banner.
  final String? tag;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Row(
          children: [
            SvgPicture.asset(AppAssets.lock),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                OnboardingStrings.encryptionNote,
                style: AppTextStyles.overline(
                  color: AppColors.onSurfaceVariant,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            if (tag != null) ...[
              const SizedBox(width: AppDimensions.space8),
              Text(
                tag!,
                style: AppTextStyles.overline(
                  color: AppColors.primaryDark,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Centered "JPG, PNG or PDF · Max 5 MB" hint below the upload slots.
class UploadFormatNote extends StatelessWidget {
  const UploadFormatNote({super.key});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        SvgPicture.asset(AppAssets.file),
        const SizedBox(width: AppDimensions.space6),
        Text(
          OnboardingStrings.formatNote,
          style: AppTextStyles.overline(
            color: AppColors.outline,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}

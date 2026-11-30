import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/photo_tips_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/profile_picture_avatar.dart';
import 'package:material_ui/material_ui.dart';

/// Scrollable content for the profile-picture onboarding step.
class ProfilePictureBody extends StatelessWidget {
  const ProfilePictureBody({
    super.key,
    required this.driverName,
    required this.onPickPhoto,
    this.imagePath,
    this.isUploading = false,
  });

  final String driverName;
  final String? imagePath;
  final bool isUploading;
  final VoidCallback onPickPhoto;

  bool get hasImage => imagePath != null && imagePath!.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.space24,
      ),
      children: [
        Text(
          OnboardingStrings.profilePictureTitle,
          style: AppTextStyles.titleLarge(color: AppColors.onSurface),
        ),
        const SizedBox(height: AppDimensions.space6),
        Text(
          OnboardingStrings.profilePictureSubtitle,
          style: AppTextStyles.bodyMedium(color: AppColors.onSurfaceVariant),
        ),
        const SizedBox(height: AppDimensions.space32),
        Center(
          child: Column(
            children: [
              ProfilePictureAvatar(
                driverName: driverName,
                imagePath: imagePath,
                onTap: isUploading ? null : onPickPhoto,
              ),
              const SizedBox(height: AppDimensions.space16),
              TextButton(
                onPressed: isUploading ? null : onPickPhoto,
                child: Text(
                  hasImage
                      ? OnboardingStrings.profilePictureChange
                      : OnboardingStrings.profilePictureTapToAdd,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppDimensions.space32),
        const PhotoTipsCard(tips: OnboardingStrings.profilePictureTips),
      ],
    );
  }
}

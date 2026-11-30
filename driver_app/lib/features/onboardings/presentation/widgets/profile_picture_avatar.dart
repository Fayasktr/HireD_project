import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Circular preview for the onboarding profile selfie.
///
/// Shows the selected image when present; otherwise the first letter of
/// [driverName] (or a default initial).
class ProfilePictureAvatar extends StatelessWidget {
  const ProfilePictureAvatar({
    super.key,
    required this.driverName,
    this.imagePath,
    this.size = 140,
    this.onTap,
  });

  final String driverName;
  final String? imagePath;
  final double size;
  final VoidCallback? onTap;

  /// First letter used when no image is selected.
  static String initialFor(String? name) {
    final trimmed = name?.trim() ?? '';
    if (trimmed.isEmpty) {
      return OnboardingStrings.profilePictureDefaultInitial;
    }
    return trimmed.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final path = imagePath;
    final hasImage = path != null && path.isNotEmpty;

    return Semantics(
      button: onTap != null,
      label: hasImage
          ? OnboardingStrings.profilePictureChange
          : OnboardingStrings.profilePictureTapToAdd,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: Ink(
            width: size,
            height: size,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.brandLight,
              border: Border.all(
                color: AppColors.borderBrand,
                width: 2,
              ),
            ),
            child: ClipOval(
              child: hasImage
                  ? Image.file(
                      File(path),
                      fit: BoxFit.cover,
                      width: size,
                      height: size,
                      errorBuilder: (_, _, _) => _InitialLetter(
                        letter: initialFor(driverName),
                        size: size,
                      ),
                    )
                  : _InitialLetter(
                      letter: initialFor(driverName),
                      size: size,
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

class _InitialLetter extends StatelessWidget {
  const _InitialLetter({required this.letter, required this.size});

  final String letter;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Text(
        letter,
        style: AppTextStyles.displayMedium(
          color: AppColors.primary,
        ).copyWith(fontSize: size * 0.36),
      ),
    );
  }
}

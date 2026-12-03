import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Circular driver avatar — network photo with initials fallback.
///
/// Optional [onEditPhoto] shows a primary edit badge (Profile tab header).
class ProfileAvatar extends StatelessWidget {
  const ProfileAvatar({
    super.key,
    required this.driverName,
    this.profileImageUrl,
    this.size = AppDimensions.iconBadgeSize,
    this.isUploading = false,
    this.onEditPhoto,
  });

  final String driverName;
  final String? profileImageUrl;
  final double size;
  final bool isUploading;
  final VoidCallback? onEditPhoto;

  @override
  Widget build(BuildContext context) {
    final url = profileImageUrl?.trim();
    final hasUrl = url != null && url.isNotEmpty;
    final editBadgeSize = size >= 80 ? 32.0 : 28.0;

    return SizedBox.square(
      dimension: size,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          DecoratedBox(
            decoration: const BoxDecoration(
              color: AppColors.brandLight,
              shape: BoxShape.circle,
            ),
            child: ClipOval(
              child: SizedBox.square(
                dimension: size,
                child: hasUrl
                    ? Image.network(
                        url,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) =>
                            _Initials(driverName, size: size),
                      )
                    : _Initials(driverName, size: size),
              ),
            ),
          ),
          if (isUploading)
            DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.brandDeep.withValues(alpha: 0.45),
                shape: BoxShape.circle,
              ),
              child: Center(
                child: SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.onPrimary,
                  ),
                ),
              ),
            ),
          if (onEditPhoto != null)
            Positioned(
              right: -2,
              bottom: -2,
              child: Semantics(
                button: true,
                label: ProfileStrings.editProfilePhoto,
                child: Material(
                  color: AppColors.primary,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: isUploading ? null : onEditPhoto,
                    child: SizedBox.square(
                      dimension: editBadgeSize,
                      child: Icon(
                        Icons.edit_rounded,
                        size: editBadgeSize * 0.5,
                        color: AppColors.onPrimary,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _Initials extends StatelessWidget {
  const _Initials(this.driverName, {required this.size});

  final String driverName;
  final double size;

  @override
  Widget build(BuildContext context) {
    final style = size >= 80
        ? AppTextStyles.titleLarge(
            color: AppColors.primary,
            fontWeight: FontWeight.w700,
          )
        : AppTextStyles.titleMedium(
            color: AppColors.primary,
            fontWeight: FontWeight.w700,
          );

    return Center(
      child: Text(
        _initialsFor(driverName),
        style: style,
      ),
    );
  }
}

String _initialsFor(String name) {
  final parts = name.trim().split(RegExp(r'\s+'));
  if (parts.isEmpty || parts.first.isEmpty) return 'DR';
  if (parts.length == 1) {
    return parts.first.substring(0, 1).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

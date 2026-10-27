import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_avatar.dart';
import 'package:flutter/material.dart';

/// Profile hub identity card — avatar (with optional edit), name, id, status.
///
/// Contact details live on [PersonalInfoScreen], not here.
class ProfileHeaderCard extends StatelessWidget {
  const ProfileHeaderCard({
    super.key,
    required this.driverName,
    required this.driverId,
    required this.isActive,
    this.profileImageUrl,
    this.isUploadingPhoto = false,
    this.onEditPhoto,
  });

  final String driverName;
  final String driverId;
  final bool isActive;
  final String? profileImageUrl;
  final bool isUploadingPhoto;
  final VoidCallback? onEditPhoto;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space20),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ProfileAvatar(
              driverName: driverName,
              profileImageUrl: profileImageUrl,
              isUploading: isUploadingPhoto,
              onEditPhoto: onEditPhoto,
            ),
            const SizedBox(width: AppDimensions.space16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    driverName,
                    style: AppTextStyles.titleMedium(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: AppDimensions.space8,
                    runSpacing: AppDimensions.space4,
                    children: [
                      Text(
                        '${ProfileStrings.driverIdLabel}: $driverId',
                        style: AppTextStyles.bodySmall(
                          color: AppColors.textMuted,
                        ),
                      ),
                      _AccountStatusChip(isActive: isActive),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AccountStatusChip extends StatelessWidget {
  const _AccountStatusChip({required this.isActive});

  final bool isActive;

  @override
  Widget build(BuildContext context) {
    final bg = isActive ? AppColors.successLight : AppColors.warningLight;
    final fg = isActive ? AppColors.successText : AppColors.warningText;
    final label =
        isActive ? ProfileStrings.activeBadge : ProfileStrings.pendingBadge;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space2,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.circle, size: 6, color: fg),
            const SizedBox(width: AppDimensions.space4),
            Text(
              label,
              style: AppTextStyles.caption(
                color: fg,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

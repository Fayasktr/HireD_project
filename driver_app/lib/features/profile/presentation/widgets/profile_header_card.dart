import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/widgets/driver_account_status_chip.dart';
import 'package:driver_app/features/profile/presentation/widgets/driver_type_chip.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_avatar.dart';
import 'package:material_ui/material_ui.dart';

/// Profile hub identity card — avatar, name, id, account status, driver type.
///
/// Contact / password edits live on [PersonalInfoScreen].
class ProfileHeaderCard extends StatelessWidget {
  const ProfileHeaderCard({
    super.key,
    required this.driverName,
    required this.driverId,
    required this.accountStatus,
    this.driverType,
    this.profileImageUrl,
    this.isUploadingPhoto = false,
    this.onEditPhoto,
  });

  final String driverName;
  final String driverId;
  final DriverAccountStatus accountStatus;
  final DriverType? driverType;
  final String? profileImageUrl;
  final bool isUploadingPhoto;
  final VoidCallback? onEditPhoto;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: AppSurfaceCard(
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
                  Text(
                    '${ProfileStrings.driverIdLabel}: $driverId',
                    style: AppTextStyles.dataMono(
                      color: AppColors.textMuted,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space8),
                  Wrap(
                    spacing: AppDimensions.space8,
                    runSpacing: AppDimensions.space8,
                    children: [
                      DriverAccountStatusChip(status: accountStatus),
                      if (driverType != null)
                        DriverTypeChip(driverType: driverType!),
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

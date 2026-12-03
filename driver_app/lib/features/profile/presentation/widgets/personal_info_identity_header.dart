import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/presentation/widgets/driver_account_status_chip.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_avatar.dart';
import 'package:material_ui/material_ui.dart';

/// Centered identity block for Personal Info — avatar, name, status, driver ID.
class PersonalInfoIdentityHeader extends StatelessWidget {
  const PersonalInfoIdentityHeader({
    super.key,
    required this.fullName,
    required this.driverCode,
    required this.status,
    this.profileImageUrl,
  });

  final String fullName;
  final String driverCode;
  final DriverAccountStatus status;
  final String? profileImageUrl;

  static const double avatarSize = 96;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        ProfileAvatar(
          driverName: fullName,
          profileImageUrl: profileImageUrl,
          size: avatarSize,
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          fullName,
          textAlign: TextAlign.center,
          style: AppTextStyles.titleLarge(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space8),
        DriverAccountStatusChip(status: status),
        const SizedBox(height: AppDimensions.space8),
        Text(
          driverCode,
          style: AppTextStyles.bodySmall(
            color: AppColors.textMuted,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

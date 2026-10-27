import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_avatar.dart';
import 'package:flutter/material.dart';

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
        _PersonalInfoStatusChip(status: status),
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

class _PersonalInfoStatusChip extends StatelessWidget {
  const _PersonalInfoStatusChip({required this.status});

  final DriverAccountStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = switch (status) {
      DriverAccountStatus.active => (
          AppColors.successLight,
          AppColors.successText,
          ProfileStrings.statusActive,
        ),
      DriverAccountStatus.pendingOnboarding => (
          AppColors.warningLight,
          AppColors.warningText,
          ProfileStrings.statusPendingOnboarding,
        ),
      DriverAccountStatus.pendingReview => (
          AppColors.warningLight,
          AppColors.warningText,
          ProfileStrings.statusPendingReview,
        ),
      DriverAccountStatus.suspended => (
          AppColors.errorLight,
          AppColors.errorText,
          ProfileStrings.statusSuspended,
        ),
      DriverAccountStatus.unknown => (
          AppColors.infoLight,
          AppColors.infoText,
          ProfileStrings.statusUnknown,
        ),
    };

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space4,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.circle, size: 6, color: fg),
            const SizedBox(width: AppDimensions.space6),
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

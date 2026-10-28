import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:flutter/material.dart';

/// Account lifecycle pill from Prisma `DriverStatus`
/// (`PENDING_ONBOARDING` | `PENDING_REVIEW` | `ACTIVE` | `SUSPENDED`).
class DriverAccountStatusChip extends StatelessWidget {
  const DriverAccountStatusChip({
    super.key,
    required this.status,
  });

  final DriverAccountStatus status;

  /// Convenience when only the raw API / `/me` string is available.
  factory DriverAccountStatusChip.fromApi(
    String? apiStatus, {
    Key? key,
  }) {
    return DriverAccountStatusChip(
      key: key,
      status: DriverAccountStatus.fromApi(apiStatus),
    );
  }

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

    return Semantics(
      label: label,
      child: DecoratedBox(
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
      ),
    );
  }
}

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Friendly chip for bank payout [BankVerificationStatus].
class BankVerificationStatusChip extends StatelessWidget {
  const BankVerificationStatusChip({
    super.key,
    required this.status,
  });

  final BankVerificationStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = switch (status) {
      BankVerificationStatus.approved => (
          AppColors.successLight,
          AppColors.successText,
          ProfileStrings.bankStatusApproved,
        ),
      BankVerificationStatus.pendingReview => (
          AppColors.warningLight,
          AppColors.warningText,
          ProfileStrings.bankStatusPendingReview,
        ),
      BankVerificationStatus.underReview => (
          AppColors.warningLight,
          AppColors.warningText,
          ProfileStrings.bankStatusUnderReview,
        ),
      BankVerificationStatus.rejected => (
          AppColors.errorLight,
          AppColors.errorText,
          ProfileStrings.bankStatusRejected,
        ),
      BankVerificationStatus.unknown => (
          AppColors.infoLight,
          AppColors.infoText,
          ProfileStrings.bankStatusUnknown,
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
